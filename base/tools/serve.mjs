#!/usr/bin/env node
// Локальный просмотр всего репозитория, как на GitHub Pages: node base/tools/serve.mjs [порт]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
/** dir и mount: показать одну папку по адресу mount, так проверяется боевая сборка */
export const serve = (port = 0, { dir = root, mount = '/' } = {}) => new Promise(ok => { const s = createServer(async (q, r) => {
  let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/')) p += 'index.html'; if (!p.startsWith(mount)) { r.writeHead(404); return r.end('404'); }
  try { const b = await readFile(join(dir, p.slice(mount.length))); r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end('404'); }
}).listen(port, '127.0.0.1', () => ok(s)); });
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = await serve(+process.argv[2] || 8080); console.log('http://127.0.0.1:' + s.address().port); }
