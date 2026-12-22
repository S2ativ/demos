#!/usr/bin/env node
/**
 * Проверка демо в браузере: node base/tools/check.mjs <сайт> [--shots <папка>] [--url <адрес>]
 * Общая часть: ошибки консоли, чужие адреса, битые фото, вылет за ширину, кнопки меньше 44px, контраст, noindex.
 * Если есть sites/<имя>/check.mjs, проходит путь клиента: export default async ({ page, shot, ok, mobile }) => {}
 */
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, serve } from './serve.mjs';
const { chromium } = createRequire('/')('playwright');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const site = process.argv[2], shots = arg('--shots') || join(root, 'base/.cache/shots', site), bad = [];
await mkdir(shots, { recursive: true });
const srv = arg('--url') ? null : await serve(), url = arg('--url') || `http://127.0.0.1:${srv.address().port}/${site}/`;
const own = join(root, 'sites', site, 'check.mjs'), walk = existsSync(own) ? (await import(pathToFileURL(own))).default : null;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

const audit = () => {
  const out = [], vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && +s.opacity > 0; };
  const root = [...document.querySelectorAll('dialog[open]')].at(-1) || document.body, name = e => (e.getAttribute('aria-label') || e.textContent || e.id || e.tagName).trim().slice(0, 40);
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`страница шире экрана: ${document.documentElement.scrollWidth}`);
  for (const e of root.querySelectorAll('a[href],button,input,select,summary')) { if (!vis(e) || e.closest('.sr,.skip')) continue; const r = e.getBoundingClientRect(), p = e.closest('label')?.getBoundingClientRect(); if (Math.max(r.height, p?.height || 0) < 43.5 || Math.max(r.width, p?.width || 0) < 43.5) out.push(`мелкая кнопка ${Math.round(r.width)}x${Math.round(r.height)}: ${name(e)}`); if (!name(e)) out.push('кнопка без имени'); }
  for (const i of root.querySelectorAll('img')) if (vis(i) && i.complete && i.getAttribute('src') && !i.naturalWidth) out.push('битое фото: ' + i.src);
  const rgb = c => c.match(/[\d.]+/g).map(Number), lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while (n = w.nextNode()) { const e = n.parentElement; if (!n.textContent.trim() || !vis(e) || e.closest('[aria-hidden=true],.sr,:disabled,script,style')) continue;
    let p = e, bg = null; while (p) { const s = getComputedStyle(p); if (s.backgroundImage !== 'none' || p.matches('.stage,.lay')) { bg = 0; break; } const c = rgb(s.backgroundColor); if (c.length < 4 || c[3] === 1) { bg = c; break; } p = p.parentElement; }
    if (!bg) continue; const s = getComputedStyle(e); let c = rgb(s.color), o = 1; for (let q = e; q && q !== root; q = q.parentElement) o *= +getComputedStyle(q).opacity; c = c.slice(0, 3).map((v, i) => v * o + bg[i] * (1 - o));
    const a = lum(c), z = lum(bg.slice(0, 3)), k = (Math.max(a, z) + .05) / (Math.min(a, z) + .05), big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.6 && +s.fontWeight >= 700);
    if (k < (big ? 3 : 4.5)) out.push(`контраст ${k.toFixed(2)}: ${n.textContent.trim().slice(0, 40)}`); }
  return [...new Set(out)];
};

await Promise.all([['phone', 390, 844, true], ['desktop', 1440, 900, false], ['small', 320, 640, true], ['calm', 390, 844, true]].map(async ([name, width, height, mobile]) => {
  const ctx = await b.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: name === 'small' ? 1 : 2, reducedMotion: name === 'calm' ? 'reduce' : 'no-preference', locale: 'ru-RU', permissions: ['clipboard-read', 'clipboard-write'] });
  const opened = []; await ctx.route(/wa\.me|t\.me/, r => { opened.push(r.request().url()); return r.fulfill({ body: 'ok' }); });
  const page = await ctx.newPage(), say = t => bad.push(`${name}: ${t}`), host = new URL(url).host;
  page.on('console', m => ['error', 'warning'].includes(m.type()) && !/GL Driver Message/.test(m.text()) && say('консоль: ' + m.text())); page.on('pageerror', e => say('ошибка: ' + e.message));
  page.on('request', r => { const u = new URL(r.url()); if (/^http/.test(u.protocol) && u.host !== host && !/wa\.me|t\.me/.test(u.host)) say('чужой адрес: ' + u.href); });
  page.setDefaultTimeout(6000);
  const look = async at => { for (const t of await page.evaluate(audit)) say(`${at}: ${t}`); };
  const shot = async t => { await page.screenshot({ path: join(shots, `${name}-${t}.png`) }); await look(t); };
  try {
    await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(500);
    if (!await page.locator('meta[name=robots][content*=noindex]').count()) say('нет noindex');
    for (const m of ['og:title', 'og:description', 'og:image']) if (!await page.locator(`meta[property="${m}"]`).count()) say('нет ' + m);
    if (name === 'desktop') { const r = await ctx.request.get(new URL('og.jpg', url).href), t = r.ok() ? await r.body() : null; if (!t || t.length > 300e3) say('нет картинки для ссылки или она тяжелее 300 КБ'); }
    await shot('0'); await page.waitForTimeout(name === 'calm' ? 300 : 3600); await shot('1');
    const H = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += height * .8) { await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await page.waitForTimeout(60); }
    await page.waitForTimeout(300); await look('вся страница'); await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    if (walk) await walk({ page, ctx, shot, opened, mobile, name, ok: (c, t) => c || say('ПУТЬ: ' + t) });
  } catch (e) { say('ПУТЬ прерван: ' + e.message.split('\n').slice(0, 4).join(' ')); await page.screenshot({ path: join(shots, `${name}-fail.png`) }).catch(() => {}); }
  await ctx.close();
}));
await b.close(); srv?.close();
console.log(bad.length ? [...new Set(bad)].join('\n') : 'Все проверки прошли'); console.log('Скриншоты: ' + shots); process.exit(bad.length ? 1 : 0);
