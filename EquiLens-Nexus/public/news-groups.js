// Group presentation only; retain original indexes for stock-specific reviews.
export function groupHeadlines(rows) {
  const groups = new Map();
  rows.forEach((row, index) => {
    let key;
    try {
      const url = new URL(row.url);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
      url.hash = '';
      for (const name of [...url.searchParams.keys()]) if (/^utm_/i.test(name) || ['fbclid','gclid'].includes(name)) url.searchParams.delete(name);
      url.searchParams.sort();
      key = url.href;
    } catch { key = row.title ? JSON.stringify([row.source, row.title, String(row.date).slice(0,10)]) : `row:${index}`; }
    if (!groups.has(key)) groups.set(key, {...row, stocks: []});
    const group = groups.get(key);
    if (!group.stocks.some(s => s.stockId === row.stockId)) group.stocks.push({stockId: row.stockId, name: row.name, index});
  });
  return [...groups.values()];
}
