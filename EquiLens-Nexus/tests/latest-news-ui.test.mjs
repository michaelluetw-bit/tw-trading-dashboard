import test from 'node:test';
import assert from 'node:assert/strict';

const timers = [], clicks = [], newsElement = { innerHTML: '' };
globalThis.document = { hidden: false, addEventListener(type, fn) { if (type === 'click') clicks.push(fn); }, getElementById(id) { return id === 'brief-news' ? newsElement : null; } };
const realInterval = globalThis.setInterval, realFetch = globalThis.fetch, realNow = Date.now;
let now = Date.parse('2026-11-09T12:40:00+08:00'), reads = 0;
Date.now = () => now;
globalThis.setInterval = (fn, ms) => { if (ms === 10000) timers.push(fn); return 0; };
globalThis.fetch = async url => {
  if (url.includes('/news') || url.includes('/latest-news')) {
    reads++;
    return new Response(JSON.stringify({ items: [
      { id: 1, title: '最新台股文章', summary: '', category: '台股新聞', section: 'tw', publisher: '鉅亨網', must: false, time: now - 1000, url: 'https://news.cnyes.com/news/id/1', tw: [], us: [] },
      { id: 2, title: '自由財經文章', summary: '', category: '自由財經', section: 'ltn', publisher: '自由財經', must: false, time: now - 2000, url: 'https://ec.ltn.com.tw/a', tw: [], us: [] },
    ], checkedAt: now, fetchedAt: now, sources: [{ id: 'cnyes', title: '鉅亨網', url: 'https://news.cnyes.com', fetchedAt: now }, { id: 'ltn', title: '自由財經', url: 'https://ec.ltn.com.tw', fetchedAt: now }], source: { title: '鉅亨網', url: 'https://news.cnyes.com' } }));
  }
  return new Response('{}');
};
const ui = await import('../public/briefing.js');
globalThis.setInterval = realInterval;

test.after(() => { globalThis.fetch = realFetch; Date.now = realNow; });

test('首頁顯示最新新聞並在畫面開啟時自動更新', async () => {
  ui.initBriefing({ esc: x => String(x ?? ''), state: () => ({ stocks: [] }), toast() {} });
  ui.mountBriefing();
  await new Promise(resolve => setImmediate(resolve));
  assert.match(newsElement.innerHTML, /最新新聞/);
  assert.match(newsElement.innerHTML, /最新台股文章/);
  assert.match(newsElement.innerHTML, /data-brief-section="ltn"/);
  assert.match(newsElement.innerHTML, /自由財經文章/);
  assert.doesNotMatch(newsElement.innerHTML, /上一期/);
  assert.equal(reads, 1);
  now += 61000;
  for (const timer of timers) timer();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(reads, 2);
  for (const click of clicks) click({ target: { closest: () => ({ dataset: { briefSection: 'ltn' } }) } });
  assert.match(newsElement.innerHTML, /自由財經文章/);
  assert.doesNotMatch(newsElement.innerHTML, /最新台股文章/);
});
