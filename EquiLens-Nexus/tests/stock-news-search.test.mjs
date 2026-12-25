import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStockNews} from '../lib/providers/stock-news-search.mjs';
const item=(date,link='https://news.google.com/rss/articles/test')=>`<item><title>台燿新聞</title><link>${link}</link><pubDate>${date}</pubDate><source>媒體</source></item>`;
const opts={id:'6274',cutoff:'2026-11-09',now:Date.parse('2026-11-09T10:00:00Z')};
test('search retains only Taiwan three-calendar-day window and safe links',()=>{
 const xml='<rss><channel>'+item('Fri, 06 Nov 2026 16:00:00 GMT')+item('Fri, 06 Nov 2026 15:59:59 GMT')+item('Mon, 09 Nov 2026 11:00:00 GMT')+item('Sun, 08 Nov 2026 16:00:00 GMT','javascript:alert(1)')+'</channel></rss>';
 const rows=parseStockNews(xml,opts);assert.equal(rows.length,1);assert.equal(rows[0].date,'2026-11-07 00:00:00');assert.equal(rows[0].stock_id,'6274');
});
test('empty is valid; malformed and DTD are errors',()=>{assert.deepEqual(parseStockNews('<rss><channel><title>News</title></channel></rss>',opts),[]);assert.throws(()=>parseStockNews('<html/>',opts));assert.throws(()=>parseStockNews('<!DOCTYPE rss><rss><channel/></rss>',opts));});
