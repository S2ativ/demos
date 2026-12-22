/** Картинка для ссылки, 1200x630: фото первого экрана, название и заголовок шрифтом сайта. Вызывает build.mjs. */
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { esc } from '../core/util.js';

export async function og({ root, src, dst, config: c, photos, css }) {
  const o = c.og || {}, key = o.photo, p = photos[key]; if (!p) throw new Error(`Нет фото для превью ссылки: og.photo = ${key}`);
  const file = join(src, 'img', `${key}-${p.sizes.at(-1)}.webp`), b64 = async f => (await readFile(f)).toString('base64');
  const faces = await Promise.all((css.match(/@font-face\{[^}]+\}/g) || []).map(async f => { const u = f.match(/url\(["']?(fonts\/[^"')]+)/)?.[1]; return u ? f.replace(/url\([^)]*\)/, `url(data:font/woff2;base64,${await b64(join(o.fonts || src, u))})`) : ''; }));
  const at = p.at || [.62, .5], ink = c.dark ? '#fff' : '#131416', wash = c.dark ? '14,12,11' : '255,255,255';
  const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><style>${faces.join('')}*{margin:0;--w:${css.match(/--wd:(\d+)/g)?.at(-1).slice(5) || 850};box-sizing:border-box}body{width:1200px;height:630px;position:relative;overflow:hidden;color:${ink};font-family:T,R,sans-serif}
img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${at[0] * 100}% ${at[1] * 80}%}.w{position:absolute;inset:0;background:linear-gradient(90deg,rgba(${wash},.86) 0,rgba(${wash},.55) 34%,rgba(${wash},0) 58%)}
.t{position:absolute;left:56px;top:52px;bottom:46px;width:${o.width || 500}px;display:flex;flex-direction:column;justify-content:space-between}b{font:var(--w) 44px/1 D,R,sans-serif}h1{font:var(--w) ${o.size || 104}px/${o.line || .9} D,R,sans-serif;letter-spacing:-.02em;text-wrap:balance}p{font-size:24px;line-height:1.3}</style>
<img src="data:image/webp;base64,${await b64(file)}"><div class="w"></div><div class="t"><b>${esc(c.name)}</b><h1>${esc(o.title || c.h1)}</h1><p>${esc(o.line2 || c.demo || '')}</p></div>`;
  const dir = join(root, 'base/.cache/og'), cache = join(dir, createHash('sha1').update(html).digest('hex').slice(0, 16) + '.jpg');
  if (!existsSync(cache)) {
    await mkdir(dir, { recursive: true }); const { chromium } = createRequire('/')('playwright'), b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1200, height: 630 } });
    await pg.setContent(html, { waitUntil: 'load' }); await pg.evaluate(async () => { await document.fonts.ready; const h = document.querySelector('h1'), s = getComputedStyle(h), lines = () => Math.round(h.offsetHeight / parseFloat(s.lineHeight)); let k = parseFloat(s.fontSize); while (k > 48 && (h.scrollWidth > h.clientWidth || lines() > 3)) h.style.fontSize = (k -= 2) + 'px'; }); // длинный заголовок широким шрифтом: до трех строк и не на товар
    let q = 88, buf; do { buf = await pg.screenshot({ type: 'jpeg', quality: q }); q -= 8; } while (buf.length > 290e3 && q > 50); // WhatsApp не показывает тяжелые превью
    await writeFile(cache, buf); await b.close();
  }
  await copyFile(cache, join(dst, 'og.jpg'));
}
