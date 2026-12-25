import test from 'node:test';
import assert from 'node:assert/strict';

const elements = Object.fromEntries(['#ix-brokers', '#ix-holders', '#ix-warrants'].map(id => [id, { innerHTML: '' }]));
globalThis.document = { hidden: false, addEventListener() {}, querySelector: s => elements[s] || null, getElementById: () => null };
const timer = globalThis.setInterval; globalThis.setInterval = () => 0;
const { initLive, fillDetailExtras } = await import('../public/live.js');
globalThis.setInterval = timer;

test('大戶資料失敗時提供該股 ToAlpha 原站連結，並標明定義不同', async () => {
  initLive({ api: async path => { if (path === 'monitor') return { news: { enabled: false }, radar: {} }; throw Error('查無資料'); } });
  await fillDetailExtras('2330', () => '2330');
  assert.match(elements['#ix-holders'].innerHTML, /https:\/\/toalpha\.tw\/stock\/2330\/holders/);
  assert.match(elements['#ix-holders'].innerHTML, /大戶定義不同/);
  assert.doesNotMatch(elements['#ix-brokers'].innerHTML, /toalpha/);
  assert.doesNotMatch(elements['#ix-warrants'].innerHTML, /toalpha/);
});
