import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('atomic storage recreates a removed data directory and leaves no temp files', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-store-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const old = process.env.EQUITY_DATA_DIR;
  process.env.EQUITY_DATA_DIR = dir;
  let storage;
  try { storage = await import('../lib/storage.mjs'); }
  finally { if (old === undefined) delete process.env.EQUITY_DATA_DIR; else process.env.EQUITY_DATA_DIR = old; }
  fs.rmSync(dir, {recursive:true, force:true});
  storage.write('last-job.json', {running:false});
  storage.write('reports/fixture.json', {date:'2026-11-25'});
  assert.deepEqual(storage.read('last-job.json'), {running:false});
  assert.deepEqual(storage.read('reports/fixture.json'), {date:'2026-11-25'});
  assert.deepEqual(fs.readdirSync(dir).sort(), ['last-job.json','reports']);
  assert.deepEqual(fs.readdirSync(path.join(dir,'reports')), ['fixture.json']);
});

test('Twelve Data keeps a quote request within its real credit budget', async t => {
  const {default: provider} = await import('../lib/providers/twelvedata.mjs');
  const originalFetch = globalThis.fetch;
  t.after(() => {globalThis.fetch = originalFetch;});
  const controller = new AbortController();
  const batches=[];
  globalThis.fetch = async url => {
    const u = new URL(url);
    assert.equal(u.hostname,'api.twelvedata.com');
    batches.push(u.searchParams.get('symbol').split(','));
    controller.abort();
    return new Response('{}');
  };
  await assert.rejects(provider.snapshot(['AAA','BBB','CCC'], {
    key:'dummy-offline',perMinute:2,market:{id:'US',lot:1,tz:'UTC'},signal:controller.signal,
  }), /已停止更新/);
  assert.deepEqual(batches,[['AAA','BBB']]);
});

test('the real server entry point backs off blocked closing quotes and stays up after a failed scheduled job write', async t => {
  const {spawn} = await import('node:child_process');
  const {once} = await import('node:events');
  const {setTimeout:wait} = await import('node:timers/promises');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-server-resilience-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const save=(name,data)=>fs.writeFileSync(path.join(dir,name),JSON.stringify(data));
  save('config.json',{version:1,setupDone:true,market:'TW',providers:{enabled:['twelvedata'],prefer:{snapshot:'twelvedata',daily:'twelvedata'}}});
  save('settings.json',{autoUpdate:true,updateTime:'19:30',monitor:false,daytrade:{enabled:false},news:{enabled:false}});
  save('universe.json',[{id:'2330',name:'示意個股',market:'上市'}]);
  save('groups.json',{version:1,groups:[{id:'a',name:'A',stockIds:['2330']}],stockMetadata:[]});
  const child=spawn(process.execPath,['--import','./tests/helpers/nexus-resilience-offline.mjs','server.mjs'],{
    cwd:new URL('../',import.meta.url),
    env:{...process.env,PORT:'4388',EQUITY_DATA_DIR:dir,TWELVEDATA_API_KEY:'offline-test',DEMO_TIME:'2026-11-25T21:10:00+08:00',NEXUS_TEST_FAIL_JOB_WRITE:'1'},
    stdio:['ignore','pipe','pipe'],
  });
  let output='';
  child.stdout.on('data',x=>output+=x);
  child.stderr.on('data',x=>output+=x);
  const exited=once(child,'exit');
  try{
    const until=async fn=>{
      for(let i=0;i<100&&child.exitCode===null;i++){if(fn())return;await wait(25);}
      assert.fail(output||'fixture timeout');
    };
    const quoteLog=path.join(dir,'quotes.log');
    const calls=()=>fs.existsSync(quoteLog)?fs.readFileSync(quoteLog,'utf8').trim().split('\n').length:0;
    await until(()=>output.includes('ready:')&&output.includes('額度或頻率限制')&&output.includes('fixture denied last-job write'));
    const base='http://127.0.0.1:4388/api/';
    const get=async segment=>{
      const r=await fetch(base+segment);
      assert.equal(r.status,200);
      return r.json();
    };
    assert.equal((await get('health')).app,'equilens-nexus');
    const job=(await get('job')).job;
    assert.equal(job.running,false);
    assert.match(job.message,/fixture denied/);
    assert.equal((await get('grouprank?date=2026-11-25')).record,null);
    assert.equal(calls(),1);
    save('offset',6*60e3);
    await wait(200);
    assert.equal(calls(),1,'the 5-minute local retry must not resend a blocked remote snapshot');
    save('offset',32*60e3);
    await until(()=>calls()===2);
    assert.equal((await get('health')).ok,true);
  }finally{child.kill();await exited;}
});
