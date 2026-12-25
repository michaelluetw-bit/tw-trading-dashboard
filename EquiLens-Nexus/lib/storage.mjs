import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const LOCAL = process.env.EQUITY_DATA_DIR || path.join(ROOT, '.local');
fs.mkdirSync(path.join(LOCAL, 'stocks'), { recursive: true });
export function read(name, fallback) { try { return JSON.parse(fs.readFileSync(path.join(LOCAL, name), 'utf8').replace(/^﻿/, '')); } catch { return fallback; } }
export function write(name, data) {
  const file = path.join(LOCAL, name), dir = path.dirname(file), contents = JSON.stringify(data);
  for (let attempt = 0; ; attempt++) {
    const tmp = `${file}.${process.pid}.${randomUUID()}.tmp`;
    let created = false;
    try {
      fs.mkdirSync(dir, { recursive: true });
      const fd = fs.openSync(tmp, 'wx', 0o600);
      created = true;
      try { fs.writeFileSync(fd, contents, 'utf8'); } finally { fs.closeSync(fd); }
      fs.renameSync(tmp, file);
      return;
    } catch (error) {
      // If a transient directory move removed the temp file, recreate its parent and retry once.
      if (attempt || error.code !== 'ENOENT') throw error;
    } finally {
      if (created) try { fs.unlinkSync(tmp); } catch {}
    }
  }
}
// 個股資料檔名就是股票代號（各市場格式不同，例如 2330、AAPL、BRK.B、7203、005930）
export const STOCK_FILE = /^([A-Za-z0-9][A-Za-z0-9.&\-]{0,15})\.json$/;
export const safeSymbol = id => typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9.&\-]{0,15}$/.test(id) && !id.includes('..');
export function readStocks(ids = null) {
  const allowed = ids ? new Set(ids) : null, raw = {};
  for (const file of fs.readdirSync(path.join(LOCAL, 'stocks'))) { const id = STOCK_FILE.exec(file)?.[1]; if (id && (!allowed || allowed.has(id))) raw[id] = read(`stocks/${file}`, {}); }
  return raw;
}
