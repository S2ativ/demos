#!/usr/bin/env node
/**
 * Экраны для критика: node base/tools/shots.mjs <сайт> <папка> [--url <адрес>] [--only 390,1280,1440] [--part hero|page|item|cart|form]
 * Снимает не общую картинку, а каждый экран в полном размере: телефон 390x844, ноутбук 1280x800, компьютер 1440x900.
 * На каждой ширине: все состояния первого экрана, страница сверху вниз по экрану, две страницы товара целиком, выбор размера, корзина и оформление.
 * Первый экран снят живым, остальное без движения, чтобы в кадр не попала середина анимации.
 * Имена по порядку: 390-01-первый-1.png, 390-10-страница-3.png, 390-30-товар-1.png, 390-40-корзина-2.png, 390-50-форма-1.png
 */
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { serve } from './serve.mjs';
const { chromium } = createRequire('/')('playwright'), arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const [site, dir] = process.argv.slice(2); if (!site || !dir) { console.error('node base/tools/shots.mjs <сайт> <папка>'); process.exit(1); }
await mkdir(dir, { recursive: true }); const part = arg('--part'), on = p => !part || part === p, want = arg('--only')?.split(',');
const srv = arg('--url') ? null : await serve(), url = arg('--url') || `http://127.0.0.1:${srv.address().port}/${site}/`, b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
/** Все видимые картинки догрузились: иначе критик видит пустые рамки, которых у человека нет */
const full = p => p.waitForFunction(() => [...document.images].every(i => { const r = i.getBoundingClientRect(); return r.bottom < 0 || r.top > innerHeight || !r.width || (i.complete && i.naturalWidth); }), null, { timeout: 5000 }).catch(() => {}).then(() => p.evaluate(() => Promise.race([Promise.all([...document.images].filter(i => i.complete && i.naturalWidth && i.getBoundingClientRect().width).map(i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 4000))]))).then(() => p.waitForTimeout(300));
const run = async ([w, h]) => {
  const phone = w < 700, open = [], pad = n => String(n).padStart(2, '0');
  const start = async live => { const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone, locale: 'ru-RU' }); open.push(ctx); await ctx.route(/wa\.me|t\.me|vk\.me|vk\.com|max\.ru/, r => r.fulfill({ body: 'ok' })); const p = await ctx.newPage(); await p.emulateMedia({ reducedMotion: live ? 'no-preference' : 'reduce' }); p.setDefaultTimeout(8000); await p.goto(url); await p.evaluate(() => document.querySelector('#stage')?.setAttribute('data-sharp', 1)); return p; }, shot = (p, n, t, k) => p.screenshot({ path: join(dir, `${w}-${pad(n + k)}-${t}-${k}.png`) });
  const jobs = [];
  if (on('hero')) jobs.push(async () => { const p = await start(1); await p.waitForTimeout(8500); let k = 1; await shot(p, 0, 'первый', k++); const pick = await p.locator('[data-act="scene"]').count() ? '[data-act="scene"]' : '#hero [role="group"] button', s = p.locator(pick), n = await s.count(), cur = n ? await p.evaluate(q => [...document.querySelectorAll(q)].findIndex(x => x.getAttribute('aria-pressed') === 'true'), pick) : -1;
    for (let i = 0; i < n; i++) if (i !== cur) { await s.nth(i).click(); await p.waitForTimeout(2200); await shot(p, 0, 'первый', k++); }
    const r = p.locator('#hero input[type=range]'); if (await r.count()) for (const key of ['Home', 'End']) { await r.focus(); await p.keyboard.press(key); await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(1800); await shot(p, 0, 'первый', k++); } });
  if (on('page')) jobs.push(async () => { const p = await start(); await p.waitForTimeout(1200); const step = h - (phone ? 90 : 110); let y = step, k = 1; await p.evaluate(() => document.querySelectorAll('img[loading=lazy]').forEach(e => { e.loading = 'eager'; }));
    for (; k < 20; k++, y += step) { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(450); await p.waitForFunction(() => [...document.images].every(i => i.complete), null, { timeout: 5000 }).catch(() => {}); await p.evaluate(() => Promise.race([Promise.all([...document.images].map(i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 4000))])); await p.waitForTimeout(150); await shot(p, 9, 'страница', k); if (await p.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 2)) break; } });
  if (on('item') || on('cart')) jobs.push(async () => { const p = await start(); await p.waitForTimeout(800); const c = p.locator('#list .card > a'), total = await c.count(); let k = 1, m = 1;
    for (const i of [0, Math.min(total - 1, 3)]) { await c.nth(i).click(); await p.waitForTimeout(900); await full(p); await shot(p, 29, 'товар', k++); await p.evaluate(() => { const d = document.querySelector('#item'); d.scrollTo(0, d.scrollHeight); }); await p.waitForTimeout(700); await full(p); await shot(p, 29, 'товар', k++); await p.evaluate(() => document.querySelector('#item').scrollTo(0, 0));
      if (i === 0) for (const o of await p.locator('#item .opt').all()) { const x = o.locator('button:not(.out)').first(); if (await x.count()) await x.click(); }
      if (i === 0) { await p.waitForTimeout(300); const buy = p.locator('#item .buy .btn'); if (await buy.getAttribute('data-act') === 'add') { await buy.click(); await p.waitForTimeout(1300); await shot(p, 29, 'товар', k++); } } await p.keyboard.press('Escape'); await p.waitForTimeout(600); }
    if (await p.locator('#bag').count()) { await p.locator('#bag').click(); await p.waitForTimeout(900); for (let i = 0; i < 6; i++) { await shot(p, 39, 'корзина', m++); if (await p.evaluate(() => { const d = document.querySelector('#cart'), e = [d, ...d.querySelectorAll('*')].find(x => x.scrollHeight > x.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(x).overflowY)); if (!e) return true; const was = e.scrollTop; e.scrollBy(0, e.clientHeight * .85); return e.scrollTop === was; })) break; await p.waitForTimeout(300); } } });
  // запись и заявка: выбранная услуга, день, время, пустая отправка с ошибками
  if (on('form')) jobs.push(async () => { const p = await start(); await p.waitForTimeout(800); let k = 1; const box = p.locator('#book form, form#ask').first(); if (!await box.count()) return; await box.scrollIntoViewIfNeeded(); const first = async s => { const x = p.locator(s).first(); if (await x.count()) { await x.click(); await p.waitForTimeout(350); } };
    if (await p.locator('#book').count()) { await first('#book .rows button'); await first('#book [data-f^="opt:"]'); await p.locator('#book [data-f="day"]:enabled').nth(1).click(); await p.waitForTimeout(350); await first('#book [data-f="time"]'); }
    await p.evaluate(() => (document.querySelector('#book') || document.querySelector('.ask1')).scrollIntoView({ behavior: 'instant' })); await p.waitForTimeout(400); for (let i = 0; i < (phone ? 3 : 2); i++) { await shot(p, 49, 'форма', k++); await p.evaluate(h => scrollBy({ top: h, behavior: 'instant' }), h - 110); await p.waitForTimeout(300); }
    await p.locator('#book button[type=submit], #ask button[type=submit]').first().click(); await p.waitForTimeout(700); await shot(p, 49, 'форма', k++); });
  await Promise.all(jobs.map(j => j())); await Promise.all(open.map(c => c.close()));
};
const err = []; await Promise.all([[390, 844], [1280, 800], [1440, 900]].filter(([w]) => !want || want.includes(String(w))).map(s => run(s).catch(e => err.push(`${s[0]}: ${e.message.split('\n')[0]}`))));
await b.close(); srv?.close(); if (err.length) { console.error(err.join('\n')); process.exit(1); } console.log('Экраны: ' + dir); process.exit(0);
