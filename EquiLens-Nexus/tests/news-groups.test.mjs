import test from 'node:test';
import assert from 'node:assert/strict';
import {groupHeadlines} from '../public/news-groups.js';
test('one article retains each stock review index, ignores tracking, preserves distinct article IDs',()=>{
 const rows=[{url:'https://news.cnyes.com/news/id/1',stockId:'2330'}, {url:'https://news.cnyes.com/news/id/1?utm_source=x',stockId:'2454'}, {url:'https://news.cnyes.com/news/id/1',stockId:'2330'}, {url:'https://news.cnyes.com/news/id/2',stockId:'2330'}];
 const before=JSON.stringify(rows), groups=groupHeadlines(rows);
 assert.equal(groups.length,2);assert.deepEqual(groups[0].stocks.map(x=>[x.stockId,x.index]),[['2330',0],['2454',1]]);assert.equal(JSON.stringify(rows),before);
});
