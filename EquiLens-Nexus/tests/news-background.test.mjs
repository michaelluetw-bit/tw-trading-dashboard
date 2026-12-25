import test from 'node:test';
import assert from 'node:assert/strict';

const timers = [];
const notices = [];
globalThis.document = { hidden: true, addEventListener() {}, getElementById() { return null; }, querySelector() { return null; } };
globalThis.localStorage = { getItem: key => key === 'nexus.notify' ? '1' : null };
globalThis.Notification = class {
  static permission = 'granted';
  constructor(title, options) { notices.push({ title, ...options }); }
};
const realSetInterval = globalThis.setInterval;
globalThis.setInterval = (fn, ms) => { if (ms === 10000) timers.push(fn); return 0; };
const { initLive } = await import('../public/live.js');
globalThis.setInterval = realSetInterval;

test('已啟用電腦通知時，背景分頁仍接收新的新聞提醒', async () => {
  let reads = 0;
  initLive({
    api: async path => {
      if (path === 'monitor') return { news: { enabled: true }, radar: {} };
      if (path.startsWith('alerts?')) {
        reads++;
        return reads === 1
          ? { date: '2026-11-09', latest: 1, alerts: [] }
          : { date: '2026-11-09', latest: 2, alerts: [{ seq: 2, type: 'news', name: '測試公司', stockId: '2330', detail: '新的新聞', source: '鉅亨網', quiet: false }] };
      }
      throw new Error(`Unexpected request: ${path}`);
    },
    page: () => 'home', toast() {}, redraw() {},
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(reads, 1);
  for (const timer of timers) await timer();
  assert.equal(reads, 2);
  assert.equal(notices.length, 1);
  assert.match(notices[0].body, /新的新聞/);
});
