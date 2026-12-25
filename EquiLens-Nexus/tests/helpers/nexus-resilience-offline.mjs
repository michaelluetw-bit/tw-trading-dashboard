import fs from 'node:fs';
import path from 'node:path';
import '../../tools/screenshots/clock.mjs';

const dir=process.env.EQUITY_DATA_DIR;
const now=Date.now, epoch=now();
Date.now=()=>epoch+Number(fs.existsSync(path.join(dir,'offset'))?fs.readFileSync(path.join(dir,'offset'),'utf8'):0);
const interval=globalThis.setInterval;
globalThis.setInterval=(fn,ms,...args)=>interval(fn,ms===30000?50:ms,...args);
const fetchOffline=globalThis.fetch;
globalThis.fetch=async (url,opts)=>{
  const u=new URL(String(url?.url||url));
  if(u.hostname==='api.twelvedata.com'&&u.pathname==='/quote'){
    fs.appendFileSync(path.join(dir,'quotes.log'),'quote\n');
    return new Response(JSON.stringify({status:'error',code:429}),{status:429});
  }
  return fetchOffline(url,opts);
};
if(process.env.NEXUS_TEST_FAIL_JOB_WRITE==='1'){
  const open=fs.openSync;
  fs.openSync=function(file,...args){
    if(String(file).startsWith(path.join(dir,'last-job.json.'))){
      throw Object.assign(new Error('fixture denied last-job write'),{code:'EACCES'});
    }
    return open.call(this,file,...args);
  };
}
