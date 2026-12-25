import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { normalizeReportSettings } from '../lib/report.mjs';

// Run the production timer callback; replace only its clock, input state and paid generation.
const source = fs.readFileSync(new URL('../server.mjs', import.meta.url), 'utf8');
const end = source.indexOf('\ncompactReplay(today());');
const scheduler = source.slice(source.lastIndexOf('setInterval(()=>{', end), end);
const date = '2026-11-11';
function run(overrides = {}) {
  const generated = [];
  let tick;
  const state = {
    normalizeReportSettings, settings: { report: { auto: true, time: '16:30' } },
    reportBusy: false, llmConfigured: () => true,
    clock: () => ({ date, weekday: 3, hm: '17:21' }),
    reportDates: () => [], replayToday: () => null,
    market: () => ({ stocks: [{ asOf: date, price: 100 }] }),
    reportAttempt: { date: '', n: 0, at: 0 },
    generateDaily: async d => { generated.push(d); },
    setInterval: fn => { tick = fn; return { unref() {} }; },
    console, t: s => s, ...overrides,
  };
  vm.runInNewContext(scheduler, state);
  tick();
  return { generated, state, tick };
}

test('current daily prices trigger the report without time-machine records', () => {
  const { generated, state, tick } = run();
  assert.deepEqual(generated, [date]);
  assert.equal(state.reportAttempt.n, 1);
  tick();
  assert.equal(generated.length, 1, 'the existing retry delay prevents a duplicate');
});

test('current intraday records still trigger the report without daily prices', () => {
  assert.deepEqual(run({ replayToday: () => ({ date }), market: () => ({ stocks: [] }) }).generated, [date]);
});

test('old, empty or invalid daily prices cannot trigger a report', () => {
  for (const stock of [null, { asOf: '2026-11-10', price: 100 }, { asOf: date, price: 0 }, { asOf: date, price: NaN }, { asOf: date, price: Infinity }]) {
    assert.deepEqual(run({ replayToday: () => ({ date: '2026-11-10' }), market: () => ({ stocks: stock ? [stock] : [] }) }).generated, []);
  }
});

test('schedule, completion and retry limits remain enforced with daily data', () => {
  for (const override of [
    { settings: { report: { auto: false } } }, { reportBusy: true },
    { llmConfigured: () => false }, { reportDates: () => [date] },
    { clock: () => ({ date, weekday: 3, hm: '16:29' }) },
    { clock: () => ({ date, weekday: 6, hm: '17:21' }) },
    { reportAttempt: { date, n: 3, at: 0 } },
  ]) assert.deepEqual(run(override).generated, []);
});
