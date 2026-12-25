import test from 'node:test';
import assert from 'node:assert/strict';

test('最新新聞依發布時間排序、去重，失敗時保留上次成功結果', async () => {
  const { latestNews } = await import('../lib/briefing.mjs?latest-news-test');
  assert.equal(typeof latestNews, 'function');
  const now = Date.parse('2026-11-09T12:40:00+08:00');
  const rssFetcher = async () => [];
  let calls = 0;
  const fetcher = async url => {
    calls++;
    assert.match(url, /api\.cnyes\.com\/media\/api\/v1\/newslist\/category\/headline/);
    return { items: { data: [
      { newsId: 1, title: '〈美股盤後〉較早文章', categoryName: '美股雷達', publishAt: now / 1000 - 120 },
      { newsId: 2, title: '最新台股文章', categoryName: '台股新聞', publishAt: now / 1000 - 10 },
      { newsId: 2, title: '重複文章', categoryName: '台股新聞', publishAt: now / 1000 - 10 },
      { newsId: 3, title: '未來文章', publishAt: now / 1000 + 30 },
    ] } };
  };
  const first = await latestNews({ now, fetcher, rssFetcher });
  assert.deepEqual(first.items.map(item => item.id), [2, 1]);
  assert.equal(first.fetchedAt, now);
  assert.equal((await latestNews({ now: now + 30000, fetcher, rssFetcher })).items.length, 2);
  assert.equal(calls, 1);
  const failed = await latestNews({ now: now + 61000, rssFetcher, fetcher: async () => { throw new Error('offline'); } });
  assert.equal(failed.stale, true);
  assert.equal(failed.fetchedAt, now);
  assert.match(failed.error, /鉅亨網/);
  assert.deepEqual(failed.items.map(item => item.id), [2, 1]);
});

test('首次讀取失敗時清楚回報錯誤', async () => {
  const { latestNews } = await import('../lib/briefing.mjs?latest-news-empty');
  assert.equal(typeof latestNews, 'function');
  const result = await latestNews({ fetcher: async () => { throw new Error('offline'); }, rssFetcher: async () => { throw new Error('offline'); } });
  assert.deepEqual(result.items, []);
  assert.match(result.error, /鉅亨網/);
});
