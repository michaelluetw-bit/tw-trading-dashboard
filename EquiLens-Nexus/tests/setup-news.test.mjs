import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.document = { addEventListener() {} };
let instance = 0;
async function renderNewsRow(news) {
  const { initSetup, systemSettings } = await import(`../public/setup.js?news-test=${instance++}`);
  const cfg = {
    config: { market: 'TW', language: 'zh-TW', providers: { prefer: {} } },
    market: { id: 'TW', local: [], upColor: 'red' },
    markets: [], providers: [], capabilities: { marketNews: null }, capabilityLabels: {},
    remote: { tunnel: 'off', publicUrl: '', pocketHosts: [], contact: '', access: { hosts: [], teamDomain: '', aud: '', ready: false } },
    llm: { provider: 'openai', providers: [{ id: 'openai', suggested: [] }] }, secretBackend: 'file',
  };
  let rendered;
  const ready = new Promise(resolve => { rendered = resolve; });
  initSetup({
    api: async path => {
      if (path === 'config') return cfg;
      if (path === 'monitor' && news) return { news };
      throw new Error('讀取失敗');
    },
    esc: value => String(value), state: () => ({ groups: [], stocks: [] }),
    page: () => 'settings', redraw: rendered, toast: () => {},
  });
  systemSettings();
  await ready;
  return systemSettings().match(/<li class="[^"]+"><span>[^<]+<\/span>新聞推播.*?<\/li>/)?.[0];
}

test('免費新聞來源可用時，設定頁應顯示新聞推播可用', async () => {
  const row = await renderNewsRow({ capable: true, sources: ['cnyes', 'technews', 'ltn'] });
  assert.match(row, /<li class="ok">/);
  assert.match(row, /鉅亨網/);
  assert.match(row, /科技新報/);
  assert.match(row, /自由財經/);
});

test('沒有新聞來源時，設定頁應顯示不可用', async () => {
  const row = await renderNewsRow({ capable: false, sources: [] });
  assert.match(row, /<li class="no">/);
});

test('新聞狀態暫時讀取失敗時，設定頁仍可開啟並顯示狀態未確認', async () => {
  const row = await renderNewsRow(null);
  assert.match(row, /狀態未確認/);
});
