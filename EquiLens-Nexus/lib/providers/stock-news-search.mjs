// Personal headline reader fallback; no article body is fetched.
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { addDays, DataError } from './common.mjs';
const parser = new XMLParser({ ignoreAttributes: true, parseTagValue: false });
const clean = s => typeof s === 'string' ? s.replace(/<[^>]*>/g, '').trim() : '';
export function parseStockNews(xml, { id, cutoff, now = Date.now() }) {
  if (Buffer.byteLength(xml) > 1024 * 1024 || /<!\s*(DOCTYPE|ENTITY)/i.test(xml) || XMLValidator.validate(xml) !== true) throw new DataError('新聞搜尋回應格式錯誤');
  const channel = parser.parse(xml)?.rss?.channel;
  if (!channel || typeof channel !== 'object') throw new DataError('新聞搜尋回應格式錯誤');
  const items = channel.item == null ? [] : Array.isArray(channel.item) ? channel.item : [channel.item];
  const rows = [];
  for (const item of items.slice(0,100)) {
    const time = Date.parse(item.pubDate), title = clean(item.title).slice(0,500);
    if (!title || !Number.isFinite(time) || time > now) continue;
    const date = new Date(time + 8*3600e3).toISOString().replace('T',' ').slice(0,19);
    if (date.slice(0,10) < addDays(cutoff,-2) || date.slice(0,10) > cutoff) continue;
    let url; try { url = new URL(item.link); } catch { continue; }
    if (url.protocol !== 'https:' || url.hostname !== 'news.google.com' || url.username || url.password || url.port || !url.pathname.startsWith('/rss/articles/')) continue;
    rows.push({ stock_id:id, title, date, link:url.href, source:`${clean(item.source) || 'Google 新聞'} · Google 新聞搜尋` });
  }
  return [...new Map(rows.map(r=>[r.link,r])).values()].sort((a,b)=>b.date.localeCompare(a.date));
}
export async function stockNewsSearch(id, { name, cutoff, signal, fetcher = fetch } = {}) {
  const term = clean(name || id).replace(/["\\]/g,' ').slice(0,80);
  const url = new URL('https://news.google.com/rss/search');
  url.search = new URLSearchParams({q:`"${term}" after:${addDays(cutoff,-3)} before:${addDays(cutoff,1)}`,hl:'zh-TW',gl:'TW',ceid:'TW:zh-Hant'});
  const response = await fetcher(url,{redirect:'error',signal:AbortSignal.any([AbortSignal.timeout(20000),...(signal?[signal]:[])])});
  if (!response.ok || !response.body) throw new DataError('新聞搜尋暫時無法連線，請稍後重試');
  const chunks=[];let size=0;
  for await (const chunk of response.body) { size+=chunk.length; if(size>1024*1024) throw new DataError('新聞搜尋回應過大');chunks.push(chunk); }
  return parseStockNews(Buffer.concat(chunks).toString('utf8'),{id,cutoff});
}
