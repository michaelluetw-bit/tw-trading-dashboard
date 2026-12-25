import test from 'node:test';
import assert from 'node:assert/strict';

test('合併三個來源並按發布時間排列，各來源失敗時保留其他新聞', async () => {
  const { latestNews } = await import('../lib/briefing.mjs?multi-source-test');
  const now = Date.parse('2026-11-09T15:30:00+08:00');
  let rssCalls = 0;
  const fetcher = async () => ({ items: { data: [{ newsId: 1, title: '鉅亨文章', publishAt: now / 1000 - 120, categoryName: '台股新聞' }] } });
  const rssFetcher = async id => {
    rssCalls++;
    if (id === 'ltn') return [{ title: '自由財經文章', link: 'https://ec.ltn.com.tw/a', date: new Date(now - 1000).toISOString(), source: '自由財經' }];
    return [{ title: '科技新報文章', link: 'https://technews.tw/a', date: new Date(now - 60000).toISOString(), source: '科技新報' }];
  };
  const first = await latestNews({ now, fetcher, rssFetcher });
  assert.deepEqual(first.items.map(x => x.title), ['自由財經文章', '科技新報文章', '鉅亨文章']);
  assert.deepEqual(first.sources.map(x => x.id), ['cnyes', 'technews', 'ltn']);
  assert.equal(first.items[0].section, 'ltn');
  await latestNews({ now: now + 61000, fetcher, rssFetcher });
  assert.equal(rssCalls, 2, 'RSS 來源在五分鐘內沿用上次結果');
  const failed = await latestNews({ now: now + 301000, fetcher, rssFetcher: async id => id === 'ltn' ? Promise.reject(Error('offline')) : rssFetcher(id) });
  assert.match(failed.error, /自由財經/);
  assert.equal(failed.sources.find(x => x.id === 'ltn').fetchedAt, now);
  assert.ok(failed.items.some(x => x.title === '自由財經文章'));
  assert.ok(failed.items.some(x => x.title === '科技新報文章'));
});
