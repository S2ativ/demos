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
  const at = p.at || [.62, .5], ink = c.dark ? '#fff' : '#131416', wash = c.dark ? c.color.match(/\w\w/g).map(h => parseInt(h, 16)) : '255,255,255';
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

/** Боевой режим: своя картинка для ссылки на каждый товар. Фото целиком справа, название слева. */
export async function ogItems({ root, src, dst, config: c, items, photos, css }) {
  const b64 = async f => (await readFile(f)).toString('base64'), dir = join(root, 'base/.cache/og'), has = {}; await mkdir(dir, { recursive: true }); let b, pg;
  const faces = (await Promise.all((css.match(/@font-face\{[^}]+\}/g) || []).map(async f => { const u = f.match(/url\(["']?(fonts\/[^"')]+)/)?.[1]; return u ? f.replace(/url\([^)]*\)/, `url(data:font/woff2;base64,${await b64(join(src, u))})`) : ''; }))).join('');
  for (const it of items) { const k = it.photos?.[0], p = photos[k]; if (!p) continue;
    const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><style>${faces}*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;display:flex;background:#fff;color:#131416}div{flex:1;min-width:0;padding:52px 40px 46px 56px;display:flex;flex-direction:column;justify-content:space-between}img{height:630px;width:auto;max-width:640px;object-fit:cover}h1,b{font:${css.match(/--wd:(\d+)/g)?.at(-1).slice(5) || 850} 68px/1.02 D,R,sans-serif;text-wrap:balance}b{font-size:38px}</style><div><b>${esc(c.name)}</b><h1>${esc(it.name)}</h1></div><img src="data:image/webp;base64,${await b64(join(src, 'img', `${k}-${p.sizes.find(s => s >= 800) || p.sizes.at(-1)}.webp`))}">`;
    const file = join(dir, createHash('sha1').update(html).digest('hex').slice(0, 16) + '.jpg');
    if (!existsSync(file)) { if (!b) { b = await createRequire('/')('playwright').chromium.launch(); pg = await b.newPage({ viewport: { width: 1200, height: 630 } }); }
      await pg.setContent(html, { waitUntil: 'load' }); await pg.evaluate(async () => { await document.fonts.ready; const h = document.querySelector('h1'); let k = 68; while (k > 34 && (h.scrollWidth > h.clientWidth || h.offsetHeight > 400)) h.style.fontSize = (k -= 2) + 'px'; }); await writeFile(file, await pg.screenshot({ type: 'jpeg', quality: 82 })); }
    await mkdir(join(dst, String(it.id)), { recursive: true }); await copyFile(file, join(dst, String(it.id), 'og.jpg')); has[it.id] = true; }
  await b?.close(); return has;
}
