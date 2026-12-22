#!/usr/bin/env node
/**
 * Проверка демо в браузере: node base/tools/check.mjs <сайт> [--shots <папка>] [--url <адрес>] [--only path|sizes|data|goals] [--css <стили>]
 * path  - телефон, компьютер, 320 px и телефон без движения: ошибки, чужие адреса, битые фото, мелкие кнопки, контраст, noindex, превью ссылки и весь путь до сообщения (walk.mjs)
 * sizes - 320, 390, 768, 844x390, 1024, 1440, 1920: нет прокрутки вбок, кнопка первого экрана видна, подписи читаются на фото, при прокрутке ничего не наезжает, карточка не выше экрана, фото не растянуто
 * data  - 2 товара, 228, нет фото, нет цены, длинные названия, нет вариантов, нет поля первого экрана (datasets.mjs)
 * goals - тот же сайт с заявкой, сравнением и записью: весь путь, чтобы готовые секции не ломались, пока ими никто не пользуется
 * --css подмешивает стили: так видно, что проверка ловит поломку
 * Свои шаги сайта: sites/<имя>/check.mjs, export default async ({ page, shot, ok, mobile }) => {}
 */
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, serve } from './serve.mjs';
import { walk, text } from './walk.mjs';
import { datasets, goals } from './datasets.mjs';
import { spawnSync } from 'node:child_process';
const { chromium } = createRequire('/')('playwright');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const site = process.argv[2], shots = arg('--shots') || join(root, 'base/.cache/shots', site), bad = [];
await mkdir(shots, { recursive: true });
const srv = arg('--url') ? null : await serve(), url = arg('--url') || `http://127.0.0.1:${srv.address().port}/${site}/`;
const own = join(root, 'sites', site, 'check.mjs'), mine = existsSync(own) ? (await import(pathToFileURL(own))).default : null;
const only = arg('--only'), do1 = k => !only || only === k;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

const audit = () => {
  const out = [], vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && +s.opacity > 0; };
  const root = [...document.querySelectorAll('dialog[open]')].at(-1) || document.body, name = e => (e.getAttribute('aria-label') || e.textContent || e.id || e.tagName).trim().slice(0, 40);
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`страница шире экрана: ${document.documentElement.scrollWidth}`);
  for (const e of root.querySelectorAll('a[href],button,input,select,summary')) { if (!vis(e) || e.closest('.sr,.skip')) continue; const r = e.getBoundingClientRect(), p = e.closest('label')?.getBoundingClientRect(); if (Math.max(r.height, p?.height || 0) < 43.5 || Math.max(r.width, p?.width || 0) < 39.5) out.push(`мелкая кнопка ${Math.round(r.width)}x${Math.round(r.height)}: ${name(e)}`); if (!name(e)) out.push('кнопка без имени'); }
  for (const i of root.querySelectorAll('img')) if (vis(i) && i.complete && i.getAttribute('src') && !i.naturalWidth) out.push('битое фото: ' + i.src);
  for (const b of root.querySelectorAll('.btn,.tool,.chips button,.opt button,h1,h2')) { if (!vis(b)) continue; const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); let n; while (n = w.nextNode()) for (const m of n.data.matchAll(/[а-яёa-z]{3,}/gi)) { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); if (new Set([...g.getClientRects()].map(r => Math.round(r.top))).size > 1 && m[0].length < 16) out.push(`слово разорвано: ${m[0]}`); } }
  const rgb = c => c.match(/[\d.]+/g).map(Number), lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while (n = w.nextNode()) { const e = n.parentElement; if (!n.textContent.trim() || !vis(e) || e.closest('[aria-hidden=true],.sr,:disabled,script,style')) continue;
    let p = e, bg = null; while (p) { const s = getComputedStyle(p); if (s.backgroundImage !== 'none' || p.matches('.stage,.hero-poster') || (p.matches('.hero-full .desk') && s.position === 'absolute') || (p.matches('.top') && rgb(s.backgroundColor)[3] === 0)) { bg = 0; break; } const c = rgb(s.backgroundColor); if (c.length < 4 || c[3] === 1) { bg = c; break; } p = p.parentElement; }
    if (!bg) continue; const s = getComputedStyle(e); let c = rgb(s.color), o = 1; for (let q = e; q && q !== root; q = q.parentElement) o *= +getComputedStyle(q).opacity; c = c.slice(0, 3).map((v, i) => v * o + bg[i] * (1 - o));
    const a = lum(c), z = lum(bg.slice(0, 3)), k = (Math.max(a, z) + .05) / (Math.min(a, z) + .05), big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.6 && +s.fontWeight >= 700);
    if (k < (big ? 3 : 4.5)) out.push(`контраст ${k.toFixed(2)}: ${n.textContent.trim().slice(0, 40)}`); }
  return [...new Set(out)];
};

const open = async (name, width, height, mobile, { calm, scale = 1, at = url } = {}) => {
  const ctx = await b.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: scale, reducedMotion: calm ? 'reduce' : 'no-preference', locale: 'ru-RU', permissions: ['clipboard-read', 'clipboard-write'] });
  const opened = []; await ctx.route(/wa\.me|t\.me/, r => { opened.push(r.request().url()); return r.fulfill({ body: 'ok' }); });
  const page = await ctx.newPage(), say = t => bad.push(`${name}: ${t}`), host = new URL(url).host; ctx.on('page', p => p.waitForLoadState().then(() => p.close()).catch(() => {}));
  page.on('console', m => ['error', 'warning'].includes(m.type()) && !/GL Driver Message/.test(m.text()) && say('консоль: ' + m.text())); page.on('pageerror', e => say('ошибка: ' + e.message));
  page.on('request', r => { const u = new URL(r.url()); if (/^http/.test(u.protocol) && u.host !== host && !/wa\.me|t\.me/.test(u.host)) say('чужой адрес: ' + u.href); });
  page.setDefaultTimeout(6000); page.setDefaultNavigationTimeout(30000); await page.goto(at, { waitUntil: 'load' }); if (arg('--css')) await page.addStyleTag({ content: arg('--css') }); await page.waitForTimeout(500);
  const look = async at => { for (const t of await page.evaluate(audit)) say(`${at}: ${t}`); };
  return { ctx, page, say, opened, look, shot: async (t, full) => { await page.screenshot({ path: join(shots, `${name}-${t}.png`) }); if (!full) await look(t); }, guard: async f => { try { await f(); } catch (e) { say('ПУТЬ прерван: ' + e.message.split('\n').slice(0, 4).join(' ')); await page.screenshot({ path: join(shots, `${name}-fail.png`) }).catch(() => {}); } await ctx.close(); } };
};
const scroll = (page, y) => page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);

/* ---- путь покупателя ---- */
const path = ([name, w, h, mobile]) => async () => {
  const o = await open(name, w, h, mobile, { calm: name === 'calm', scale: name === 'small' ? 1 : 2 }), { page, ctx, say, shot, look } = o;
  await o.guard(async () => {
    if (!await page.locator('meta[name=robots][content*=noindex]').count()) say('нет noindex');
    for (const m of ['og:title', 'og:description', 'og:image']) if (!await page.locator(`meta[property="${m}"]`).count()) say('нет ' + m);
    if (name === 'desktop') { const r = await ctx.request.get(new URL('og.jpg', url).href), t = r.ok() ? await r.body() : null; if (!t || t.length > 300e3) say('нет картинки для ссылки или она тяжелее 300 КБ'); }
    await shot('0'); await page.waitForTimeout(name === 'calm' ? 300 : 3600); await shot('1');
    const H = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += h * .8) { await scroll(page, y); await page.waitForTimeout(60); }
    await page.waitForTimeout(300); await look('вся страница'); await scroll(page, 0);
    const kegl = await page.evaluate(() => [...new Set([...document.querySelectorAll('body *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && e.getClientRects().length).map(e => getComputedStyle(e).fontSize))]); if (kegl.length > 8) say('размеров текста больше восьми: ' + kegl.join(' '));
    const ok = (c, t) => c || say('ПУТЬ: ' + t); if (mine) { await mine({ ...o, ok, mobile, name, text }); await page.goto(url); await page.waitForTimeout(500); }
    await walk({ ...o, ok, mobile, name });
  });
};

/* ---- размеры ---- */
/** Насколько текст поверх фото отличается от точек под ним: прячем текст, снимаем экран, сравниваем цвета */
async function readable(page, say, at) {
  const list = await page.evaluate(() => { const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while (n = w.nextNode()) { const e = n.parentElement; if (!n.data.trim() || !e.closest('.hero,.top') || e.closest('.sr,[aria-hidden=true],.btn')) continue; const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect(), s = getComputedStyle(e); if (e.getBoundingClientRect().width < 3) continue; const op = (e.closest('button') ? +getComputedStyle(e.closest('button')).opacity : 1); if (r.width < 2 || r.bottom < 0 || r.top > innerHeight || r.right > innerWidth + 1) continue; out.push({ t: n.data.trim().slice(0, 30), x: r.left, y: r.top, w: r.width, h: r.height, c: s.color.match(/[\d.]+/g).slice(0, 3).map(Number), op, big: parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.6 && +s.fontWeight >= 700) }); }
    const st = document.createElement('style'); st.id = 'hide'; st.textContent = '.hero *,.top *{color:transparent!important;-webkit-text-fill-color:transparent!important;transition:none!important}'; document.head.append(st); return out; }); await page.waitForTimeout(200);
  const png = (await page.screenshot()).toString('base64');
  const res = await page.evaluate(async ({ png, list }) => { document.querySelector('#hide').remove(); const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const k = im.width / innerWidth, L = c => { const [r, g, b] = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
    return list.map(o => { const d = g.getImageData(Math.max(0, o.x * k), Math.max(0, o.y * k), Math.max(1, o.w * k), Math.max(1, o.h * k)).data, q = []; for (let i = 0; i < d.length; i += 4 * 7) { const p = [d[i], d[i + 1], d[i + 2]], a = L(o.c.map((v, j) => v * o.op + p[j] * (1 - o.op))), z = L(p); q.push((Math.max(a, z) + .05) / (Math.min(a, z) + .05)); } q.sort((a, b) => a - b); return { ...o, k: q[Math.floor(q.length * .12)] }; }); }, { png, list });
  for (const r of res) if (r.k < (r.big ? 3 : 4.5)) say(`${at}: «${r.t}» плохо читается на фото, контраст ${r.k.toFixed(1)}`);
}
const layout = () => { // что на что наехало и что не влезло прямо сейчас
  const out = [], R = e => e.getBoundingClientRect(), T = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, hit = (a, b, d = 2) => a.left < b.right - d && b.left < a.right - d && a.top < b.bottom - d && b.top < a.bottom - d, $ = (s, r = document) => [...r.querySelectorAll(s)].filter(e => { const r = R(e); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden'; });
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`прокрутка вбок: ${document.documentElement.scrollWidth}`);
  const top = document.querySelector('.top'), solid = !/rgba\(.*, 0\)|transparent/.test(getComputedStyle(top).backgroundColor), head = $('.logo,.nav a,.icons button', top); head.forEach((a, i) => head.slice(i + 1).forEach(b => hit(R(a), R(b)) && out.push('в шапке одно наехало на другое')));
  if (!solid) for (const a of $('.hero h1,.hero .btn,.hero .ctl,.hero .lead')) for (const b of head) if (hit(T(a), R(b), 4)) out.push(`первый экран наезжает на шапку: ${a.className || 'заголовок'}`);
  const hero = $('.hero .desk h1,.hero .desk .btn,.hero .desk .ctl,.hero .desk .facts,.hero .desk .lead'); hero.forEach((a, i) => hero.slice(i + 1).forEach(b => hit(R(a), R(b), 4) && out.push(`на первом экране накладка: ${a.className || 'заголовок'} и ${b.className}`)));
  const go = document.querySelector('#heroGo'), r = R(go), y = r.top + r.height / 2; if (r.top > R(top).bottom && r.bottom < innerHeight) for (const x of [.1, .5, .9]) { const e = document.elementFromPoint(r.left + r.width * x, y); if (e && !go.contains(e)) out.push('кнопку первого экрана что-то закрывает: ' + (e.className || e.tagName)); }
  for (const c of $('#list .card')) if (R(c).height > innerHeight) { out.push(`карточка выше экрана: ${Math.round(R(c).height)} из ${innerHeight}`); break; }
  if (innerWidth < 700) for (const c of $('#list .card.big')) if (R(c).height > innerHeight / 2 + 1) { out.push(`крупная карточка больше половины экрана: ${Math.round(R(c).height)}`); break; }
  const P = JSON.parse(document.querySelector('#data').textContent).photos; for (const i of $('.shot img')) { const n = (i.getAttribute('src') || '').match(/img\/(.+?)-\d+\.webp/)?.[1], p = P[n]; if (!p) continue; const q = R(i), k = Math.max(q.width / p.w, q.height / p.h); if (k > 1.03) out.push(`фото ${n} растянуто в ${k.toFixed(2)} раза`); }
  return [...new Set(out)];
};
const size = ([w, h, mobile]) => async () => {
  const o = await open(`${w}x${h}`, w, h, mobile), { page, say } = o;
  await o.guard(async () => {
    const look = async t => { for (const x of await page.evaluate(layout)) say(`${t}: ${x}`); }, r = await page.evaluate(() => { const r = document.querySelector('#heroGo').getBoundingClientRect(); return [r.top, r.bottom, innerHeight]; });
    if (r[0] < 0 || r[1] > r[2]) say(`кнопка первого экрана не видна: ${Math.round(r[1])} из ${r[2]}`);
    await page.waitForTimeout(4200); const n = await page.locator('[data-act="scene"]').count();
    for (let i = 0; i < Math.max(1, n); i++) { if (n > 1) { await page.locator('[data-act="scene"]').nth(i).click(); await page.waitForTimeout(1500); } await readable(page, say, `кадр ${i}`); await look(`кадр ${i}`); if (i === n - 1 || !n) await page.screenshot({ path: join(shots, `size-${w}x${h}.png`) }); }
    for (let y = 40; y < h * 2.4; y += Math.round(h / 7)) { await scroll(page, y); await page.waitForTimeout(330); await look(`прокрутка ${y}`); }
    const jitter = await page.evaluate(async () => { // отпустили страницу - она стоит: шапка и список не дергаются сами
      const wait = t => new Promise(r => setTimeout(r, t)), top = document.querySelector('.top'); for (let y = scrollY, i = 0; i < 6; i++) { y -= [90, -40, 60, -120, 30, 80][i]; scrollTo({ top: y, behavior: 'instant' }); await wait(420); const a = scrollY, h = top.offsetHeight; for (let k = 0; k < 6; k++) { await wait(60); if (Math.abs(scrollY - a) > .5 || top.offsetHeight !== h) return `шапка дергается сама на прокрутке ${Math.round(a)}`; } } });
    if (jitter) say(jitter); await scroll(page, 0);
    await page.locator('#list .card > a').first().click(); await page.waitForTimeout(600); await look('товар'); await page.screenshot({ path: join(shots, `size-${w}x${h}-item.png`) });
  });
};

/* ---- наборы данных ---- */
const data = (set, [w, h, mobile]) => async () => {
  const o = await open(`${set} ${w}`, w, h, mobile, { at: new URL(`../base/.cache/lab/${set}/${site}/`, url).href, calm: true }), { page, say, opened } = o, ok = (c, t) => c || say(t);
  await o.guard(async () => {
    const { config: C, items } = await page.evaluate(() => JSON.parse(document.querySelector('#data').textContent)), cards = () => page.locator('#list .card').count(), shelves = C.page.find(x => x.s === 'grid').kind === 'shelves'; await o.look('страница'); for (const x of await page.evaluate(layout)) say(x);
    await page.locator('#catalog').scrollIntoViewIfNeeded(); await page.locator('#list').evaluate(e => e.scrollIntoView({ behavior: 'instant' })); await page.waitForTimeout(400); await page.screenshot({ path: join(shots, `data-${set}-${w}.png`) });
    if (shelves) { await page.locator('#q').fill(items[0].name.split(' ')[0]); await page.waitForTimeout(400); ok(await cards() > 0 && await cards() <= 24, 'поиск на полках'); await page.locator('#res [data-act="reset"]').click(); await page.waitForTimeout(300); }
    else { ok(await cards() === Math.min(24, items.length), `сразу показано ${await cards()}`); if (items.length > 24) { await page.locator('[data-act="more"]').click(); await page.waitForTimeout(300); ok(await cards() === 48, '«Показать еще» не добавило'); const far = page.locator('#list .card > a').nth(40); await far.click(); await page.waitForTimeout(300); const y = await page.evaluate(() => scrollY); await page.goBack(); await page.waitForTimeout(400); ok(Math.abs(await page.evaluate(() => scrollY) - y) < 4 && await cards() === 48, 'после товара список вернулся не на то место'); } }
    await scroll(page, 0); await page.locator('#list .card > a').first().click(); await page.waitForTimeout(400); await o.look('товар'); await page.screenshot({ path: join(shots, `data-${set}-${w}-item.png`) });
    for (const k of await page.locator('#item .opt').all()) { const b = k.locator('button:not(.out)').first(); if (await b.count()) { const v = await b.getAttribute('data-v'), key = await b.getAttribute('data-k'); await page.locator(`#opt-${key} button[data-v="${v}"]`).click(); } }
    const b = page.locator('#item .buy .btn'), act = await b.getAttribute('data-act'); await b.click(); await page.waitForTimeout(500);
    if (act === 'add') { await b.click(); await page.waitForTimeout(400); ok(await page.locator('#cart .ln').count() === 1, 'не попало в корзину'); await o.look('корзина'); } else if (['askPrice', 'notify'].includes(act)) ok(decodeURIComponent(opened.at(-1) || '').includes(items[0].name.slice(0, 20)), 'вопрос о товаре не ушел'); if (set === 'noprice') ok(act === 'askPrice', 'у товара без цены кнопка ' + act);
  });
};

const jobs = [];
if (do1('path')) jobs.push(...[['phone', 390, 844, true], ['desktop', 1440, 900, false], ['small', 320, 640, true], ['calm', 390, 844, true]].map(path));
if (do1('sizes')) jobs.push(...[[320, 640, true], [390, 844, true], [768, 1024, true], [844, 390, true], [1024, 768, false], [1366, 768, false], [1440, 900, false], [1920, 1080, false]].map(size));
const lab = set => { const r = spawnSync(process.execPath, [join(root, 'base/tools/build.mjs'), site, '--data', set, '--out', join(root, 'base/.cache/lab', set)], { encoding: 'utf8' }); if (r.status) bad.push(`набор ${set} не собрался: ${r.stderr.slice(-300)}`); return !r.status; };
const goal = (set, [w, h, mobile]) => async () => { const at = new URL(`../base/.cache/lab/${set}/${site}/`, url).href, name = `${set} ${w}`, o = await open(name, w, h, mobile, { at }); await o.guard(async () => { await o.page.waitForTimeout(3200); await o.look('страница'); await readable(o.page, o.say, 'первый экран'); for (const x of await o.page.evaluate(layout)) o.say(x); await walk({ ...o, ok: (c, t) => c || o.say('ПУТЬ: ' + t), mobile, name }); }); };
if (do1('goals') && srv) for (const set of Object.keys(goals)) if (lab(set)) jobs.push(goal(set, [390, 844, true]), goal(set, [1440, 900, false]));
if (do1('data') && srv) { for (const set of Object.keys(datasets)) { if (lab(set)) jobs.push(data(set, [390, 844, true]), data(set, [1440, 900, false])); } }
await Promise.all(Array.from({ length: 4 }, async () => { for (let j; j = jobs.shift();) await j(); }));
await b.close(); srv?.close();
console.log(bad.length ? [...new Set(bad)].join('\n') : 'Все проверки прошли'); console.log('Скриншоты: ' + shots); process.exit(bad.length ? 1 : 0);
