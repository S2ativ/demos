#!/usr/bin/env node
/**
 * Проверка демо в браузере: node base/tools/check.mjs <сайт> [--shots <папка>] [--url <адрес>] [--only path|sizes|widths|data|goals|live] [--css <стили>]
 * path  - телефон, компьютер, 320 px и телефон без движения: ошибки, чужие адреса, битые фото, мелкие кнопки, контраст, noindex, превью ссылки и весь путь до сообщения (walk.mjs)
 * sizes - 320, 390, 768, 844x390, 1024, 1440, 1920: нет прокрутки вбок, кнопка первого экрана видна, подписи читаются на фото, при прокрутке ничего не наезжает, карточка не выше экрана, фото не растянуто
 * widths - 20 ширин от 320 до 1920, включая 1200 и 1280: слова не рвутся, в каталоге нет дырок, меню не прилипло к названию, между секциями нет пустот, крупно показано только то, что можно купить,
 *         на заголовки не ложится тень, миниатюра и кадр первого экрана из одного снимка, в карточке и на странице товара одно и то же фото
 * data  - 2 товара, 228, нет фото, нет цены, длинные названия, нет вариантов, нет поля первого экрана (datasets.mjs)
 * goals - тот же сайт с заявкой, сравнением и записью: весь путь, чтобы готовые секции не ломались, пока ими никто не пользуется
 * live  - тот же сайт в боевом режиме: нет метки и noindex, есть canonical, sitemap, robots, разметка и страница каждого товара, цель Метрики уходит без данных покупателя. И наоборот: в демо Метрики нет
 * --css подмешивает стили: так видно, что проверка ловит поломку
 * Свои шаги сайта: sites/<имя>/check.mjs, export default async ({ page, shot, ok, mobile }) => {}
 */
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, serve } from './serve.mjs';
import { walk, text } from './walk.mjs';
import { datasets, goals, lives } from './datasets.mjs';
import { spawnSync } from 'node:child_process';
const { chromium } = createRequire('/')('playwright');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const site = process.argv[2], shots = arg('--shots') || join(root, 'base/.cache/shots', site), bad = [];
await mkdir(shots, { recursive: true });
const srv = arg('--url') ? null : await serve(), adr = s => `http://127.0.0.1:${s.address().port}`, real = (await import(pathToFileURL(join(root, 'sites', site, 'site.js')))).config.live, mounts = [];
/** Боевая сборка живет по адресу из настроек, поэтому и проверяется на отдельном сервере по этому же пути */
const mount = async (dir, live) => { const s = await serve(0, { dir, mount: new URL(live).pathname }); mounts.push(s); return adr(s) + new URL(live).pathname; };
const url = arg('--url') || (real ? await mount(join(root, 'live', site), real) : `${adr(srv)}/${site}/`), lab0 = srv && adr(srv) + '/base/.cache/lab/';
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
    if (!bg) continue; const s = getComputedStyle(e); let c = rgb(s.color), o = 1, fade = false; for (let q = e; q && q !== root; q = q.parentElement) { o *= +getComputedStyle(q).opacity; fade ||= q.getAnimations().some(a => a.playState === 'running'); } if (fade && o < 1) continue; /* кадр посреди плавной смены, следующий снимок поймает готовый */ c = c.slice(0, 3).map((v, i) => v * o + bg[i] * (1 - o));
    const a = lum(c), z = lum(bg.slice(0, 3)), k = (Math.max(a, z) + .05) / (Math.min(a, z) + .05), big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.6 && +s.fontWeight >= 700);
    if (k < (big ? 3 : 4.5)) out.push(`контраст ${k.toFixed(2)}: ${n.textContent.trim().slice(0, 40)}`); }
  return [...new Set(out)];
};

const open = async (name, width, height, mobile, { calm, scale = 1, at = url } = {}) => {
  const ctx = await b.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: scale, reducedMotion: calm ? 'reduce' : 'no-preference', locale: 'ru-RU', permissions: ['clipboard-read', 'clipboard-write'] });
  const opened = [], counted = []; await ctx.route(/mc\.yandex/, r => { counted.push(r.request().url()); return r.fulfill({ contentType: 'text/javascript', body: '' }); }); await ctx.route(/wa\.me|t\.me|vk\.me|vk\.com|max\.ru/, r => { opened.push(r.request().url()); return r.fulfill({ body: 'ok' }); });
  const page = await ctx.newPage(), say = t => bad.push(`${name}: ${t}`), host = new URL(at).host, inLive = await (async () => !!(real && at === url) || at.includes('/magazin/'))(); ctx.on('page', p => p.waitForLoadState().then(() => p.close()).catch(() => {}));
  page.on('console', m => ['error', 'warning'].includes(m.type()) && !/GL Driver Message/.test(m.text()) && say('консоль: ' + m.text())); page.on('pageerror', e => say('ошибка: ' + e.message));
  page.on('request', r => { const u = new URL(r.url()); if (/^http/.test(u.protocol) && u.host !== host && !/wa\.me|t\.me|vk\.me|vk\.com|max\.ru/.test(u.host) && !(inLive && u.host === 'mc.yandex.ru')) say('чужой адрес: ' + u.href); });
  page.setDefaultTimeout(6000); page.setDefaultNavigationTimeout(30000); await page.addInitScript(helpers); await page.goto(at, { waitUntil: 'load' }); if (arg('--css')) await page.addStyleTag({ content: arg('--css') }); await page.waitForTimeout(500);
  const look = async at => { for (const t of await page.evaluate(audit)) say(`${at}: ${t}`); };
  return { ctx, page, say, opened, counted, look, shot: async (t, full) => { await page.screenshot({ path: join(shots, `${name}-${t}.png`) }); if (!full) await look(t); }, guard: async f => { try { await f(); } catch (e) { say('ПУТЬ прерван: ' + e.message.split('\n').slice(0, 4).join(' ')); await page.screenshot({ path: join(shots, `${name}-fail.png`) }).catch(() => {}); } await ctx.close(); } };
};
const scroll = (page, y) => page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);

/* ---- путь покупателя ---- */
const path = ([name, w, h, mobile]) => async () => {
  const o = await open(name, w, h, mobile, { calm: name === 'calm', scale: name === 'small' ? 1 : 2 }), { page, ctx, say, shot, look } = o;
  await o.guard(async () => {
    if (!real && !await page.locator('meta[name=robots][content*=noindex]').count()) say('нет noindex'); if (real && await page.locator('meta[name=robots][content*=noindex], .demo').count()) say('в боевом режиме остались noindex или метка демо');
    if (!real && await page.evaluate(() => /mc\.yandex|canonical"|ld\+json/.test(document.documentElement.innerHTML))) say('в демо попало боевое: Метрика, canonical или разметка');
    for (const m of ['og:title', 'og:description', 'og:image']) if (!await page.locator(`meta[property="${m}"]`).count()) say('нет ' + m);
    if (name === 'desktop') { const r = await ctx.request.get(new URL('og.jpg', url).href), t = r.ok() ? await r.body() : null; if (!t || t.length > 300e3) say('нет картинки для ссылки или она тяжелее 300 КБ'); }
    await shot('0'); await page.waitForTimeout(name === 'calm' ? 300 : 3600); await shot('1');
    const H = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += h * .8) { await scroll(page, y); await page.waitForTimeout(60); }
    await page.waitForTimeout(300); await look('вся страница'); await scroll(page, 0);
    const kegl = await page.evaluate(() => [...new Set([...document.querySelectorAll('body *')].filter(e => !e.matches('h1,.cont h2') && !e.closest('svg') && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && e.getClientRects().length).map(e => getComputedStyle(e).fontSize))]); if (kegl.length > 8) say('размеров текста больше восьми: ' + kegl.join(' '));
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
  const go = document.querySelector('#heroGo'), r = go ? R(go) : { top: -1 }, y = r.top + r.height / 2; if (!document.querySelector('dialog[open]') && r.top > R(top).bottom && r.bottom < innerHeight) for (const x of [.1, .5, .9]) { const e = document.elementFromPoint(r.left + r.width * x, y); if (e && !go.contains(e)) out.push('кнопку первого экрана что-то закрывает: ' + (e.className || e.tagName)); }
  for (const c of $('#list .card')) if (R(c).height > innerHeight) { out.push(`карточка выше экрана: ${Math.round(R(c).height)} из ${innerHeight}`); break; }
  if (innerWidth < 700) for (const c of $('#list .card.big')) if (R(c).height > innerHeight / 2 + 1) { out.push(`крупная карточка больше половины экрана: ${Math.round(R(c).height)}`); break; }
  // выбор варианта виден сразу и целиком: закрепленная кнопка его не закрывает
  const it = document.querySelector('#item[open], .paged #item'), buy = it?.querySelector('.buy'); if (buy && innerWidth < 900 && !it.scrollTop && !(it.matches('div') && scrollY)) for (const o of $('.opt', it)) if (R(o).bottom > Math.min(R(buy).top, innerHeight) + 1) out.push(`выбор «${o.querySelector('legend').textContent}» не виден сразу: ${Math.round(R(o).bottom)}, кнопка на ${Math.round(R(buy).top)}`);
  out.push(...window.holes());
  const P = document.querySelector('#data').dataset.src ? {} : JSON.parse(document.querySelector('#data').textContent).photos; for (const i of $('.shot img')) { const n = (i.getAttribute('src') || '').match(/img\/(.+?)-\d+\.webp/)?.[1], p = P[n]; if (!p) continue; const q = R(i), k = Math.max(q.width / p.w, q.height / p.h); if (k > 1.03) out.push(`фото ${n} растянуто в ${k.toFixed(2)} раза`); }
  return [...new Set(out)];
};
/** Функции, которые нужны на странице в нескольких проверках: подмешиваются при открытии */
const helpers = () => {
  // буфер обмена у параллельных окон общий, поэтому каждая страница помнит скопированное сама
  window.copied = ''; try { navigator.clipboard.writeText = async t => { window.copied = t; }; } catch { /* нет доступа */ } const ex = document.execCommand.bind(document); document.execCommand = (c, ...a) => { if (c === 'copy') { window.copied = document.activeElement?.value || String(getSelection()); return true; } return ex(c, ...a); };
  const R = e => e.getBoundingClientRect(), seen = e => { const r = R(e); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.sr,[aria-hidden=true]'); };
  // каждый ряд каталога заполнен до края, между рядами нет пустот
  window.holes = () => { const out = []; for (const g of document.querySelectorAll('#list .grid')) { const s = getComputedStyle(g), b = R(g), l = b.left + parseFloat(s.paddingLeft), r = b.right - parseFloat(s.paddingRight), li = [...g.children].filter(seen).map(e => { const q = R(e), m = parseFloat(getComputedStyle(e).marginTop) || 0; return { l: q.left, r: q.right, w: q.width, t: Math.round(q.top - m), b: q.bottom + (parseFloat(getComputedStyle(e).marginBottom) || 0), fill: e.matches('.fill'), e }; });
    const rows = []; for (const x of li.sort((a, b) => a.t - b.t || a.l - b.l)) { const q = rows.at(-1); if (q && Math.abs(q[0].t - x.t) < 3) q.push(x); else rows.push([x]); }
    rows.forEach((c, i) => { const w = c.reduce((n, x) => n + x.w, 0) + (c.length - 1) * parseFloat(s.columnGap); if (Math.abs(c[0].l - l) > 2 || Math.abs(w - (r - l)) > 3) { if (!(g.nextElementSibling?.matches('.more') && i === rows.length - 1)) out.push(`дырка в ряду ${i + 1} каталога: занято ${Math.round(w)} из ${Math.round(r - l)}`); } if (i && c[0].t - Math.max(...rows[i - 1].map(x => x.b)) > parseFloat(s.rowGap) + 3) out.push('пустота между рядами каталога'); });
    for (const x of li) if (!x.fill) { const h = R(x.e).height - [...x.e.querySelectorAll('.shot,.cap')].reduce((n, e) => Math.max(n, R(e).bottom), 0) + R(x.e).top; if (h > x.w * .4) { out.push('пустота под карточкой каталога'); break; } } } return [...new Set(out)]; };
  window.words = () => { const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while (n = w.nextNode()) { const e = n.parentElement; if (!n.data.trim() || !seen(e) || e.closest('script,style,.nop')) continue; for (const m of n.data.matchAll(/[а-яёa-z0-9]{2,}/gi)) { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); if (new Set([...g.getClientRects()].filter(r => r.width > 0).map(r => Math.round(r.top / 4))).size > 1 && R(e).height > 1) out.push(`слово разорвано: ${m[0]}`); } } return [...new Set(out)]; };
  window.gaps = max => { const y = [], add = (a, b, t) => b > a && y.push([a + scrollY, b + scrollY, t]); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while (n = w.nextNode()) if (n.data.trim() && R(n.parentElement).width > 2 && getComputedStyle(n.parentElement).visibility !== 'hidden' && !n.parentElement.closest('.sr,script,style,dialog,.top,.demo')) { const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect(); add(r.top, r.bottom, n.data.trim().slice(0, 24)); }
    for (const e of document.querySelectorAll('img,canvas,input,textarea,button,section,footer')) { const r = R(e); if (r.width < 2) continue; if (e.matches('section,footer')) { const c = getComputedStyle(e).backgroundColor; if (!/, 0\)|transparent/.test(c)) { add(r.top - 1, r.top + 1, 'край цветной полосы'); add(r.bottom - 1, r.bottom + 1, 'край цветной полосы'); } } else add(r.top, r.bottom, e.alt || e.tagName); }
    y.sort((a, b) => a[0] - b[0]); const out = []; let low = y[0]?.[1] || 0, was = y[0]?.[2]; for (const [a, b, t] of y) { if (a - low > max) out.push(`пустота ${Math.round(a - low)} между «${was}» и «${t}»`); if (b > low) { low = b; was = t; } } return out; };
  window.nears = () => { const l = document.querySelector('.top .logo'), out = []; if (l) for (const e of document.querySelectorAll('.top .nav a,.top .icons button')) if (seen(e)) { const a = document.createRange(); a.selectNodeContents(e); const q = (e.querySelector('svg') || a).getBoundingClientRect(), b = R(l), d = Math.max(q.left - b.right, b.left - q.right); if (d < (innerWidth < 400 ? 16 : 28)) out.push(`в шапке ${Math.round(d)} px между названием и «${(e.textContent || e.getAttribute('aria-label')).trim()}»`); } return out; };
};
/** Тень на тексте: у чистой буквы есть точки ровно того цвета, что задан стилем. Накрыло тенью - таких точек нет */
async function shaded(page, say, at) {
  const list = await page.evaluate(() => [...document.querySelectorAll('.hero h1,main h2,main h3')].flatMap(e => { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), out = []; let n; while (n = w.nextNode()) for (const m of n.data.matchAll(/[а-яёa-z]{3,}/gi)) { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); const r = g.getBoundingClientRect(), s = getComputedStyle(n.parentElement), cx = document.createElement('canvas').getContext('2d'); cx.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; const q = cx.measureText('х'), up = q.fontBoundingBoxAscent, xh = q.actualBoundingBoxAscent; /* полосы внутри строчных букв: у каждого шрифта они на своей высоте */ if (r.width > 2 && r.top > 0 && r.bottom < innerHeight && parseFloat(s.fontSize) >= 24) out.push({ t: m[0], x: r.left, y: r.top, w: r.width, h: r.height, xh, f: [up - xh * .85, up - xh * .45], c: s.color.match(/[\d.]+/g).slice(0, 3).map(Number) }); } return out; }));
  const top = await page.evaluate(() => document.querySelector('.top').getBoundingClientRect().bottom), l = list.filter(o => o.y > top || !at.startsWith('прокрутка')); if (!l.length) return; const png = (await page.screenshot()).toString('base64');
  for (const t of await page.evaluate(async ({ png, l }) => { const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }), k = im.width / innerWidth, bad = []; g.drawImage(im, 0, 0);
    for (const o of l) for (const f of o.f) { const d = g.getImageData(o.x * k, (o.y + f) * k, Math.max(1, o.w * k), Math.max(1, o.xh * .3 * k)).data; let q = 1e9; for (let i = 0; i < d.length; i += 4) q = Math.min(q, Math.max(...o.c.map((v, j) => Math.abs(v - d[i + j])))); if (q > 22) { bad.push(`«${o.t}»: буквы не своего цвета, разница ${Math.round(q)}`); break; } } return bad; }, { png, l })) say(`${at}: тень на заголовке ${t}`);
}
/** То, что находил только критик: цена без знака рубля, срезанные хвосты букв под заголовком, страница шире экрана */
const small = () => { const R = e => e.getBoundingClientRect(), out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), cx = document.createElement('canvas').getContext('2d'); let n;
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`страница шире экрана: ${document.documentElement.scrollWidth}`);
  while (n = w.nextNode()) { const e = n.parentElement; if (R(e).width < 2 || getComputedStyle(e).visibility === 'hidden' || e.closest('script,style')) continue; for (const m of n.data.matchAll(/\d\s₽/g)) { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); if (new Set([...g.getClientRects()].map(r => Math.round(r.top / 4))).size > 1) out.push(`знак ₽ оторван от цены: ${n.data.trim().slice(0, 40)}`); } }
  for (const h of document.querySelectorAll('main h2')) { const x = h.nextElementSibling, s = getComputedStyle(h); if (!x || R(h).height < 4 || /, 0\)|transparent/.test(getComputedStyle(x).backgroundColor)) continue; const g = document.createRange(); g.selectNodeContents(h); const b = Math.max(...[...g.getClientRects()].map(r => r.bottom)), q = parseFloat(s.fontSize); cx.font = `${s.fontWeight} ${q}px ${s.fontFamily}`; const m = cx.measureText('уфд'), low = b - m.fontBoundingBoxDescent + m.actualBoundingBoxDescent; const was = x.style.cssText; x.style.cssText += ';position:relative;top:0;transform:none;transition:none'; const top = R(x).top; x.style.cssText = was; /* прилипшая панель при прокрутке законно проходит над заголовком, меряем ее родное место */ if (low > top + 1) out.push(`у заголовка «${h.textContent.trim().slice(0, 24)}» срезаны хвосты букв`); }
  return [...new Set(out)]; };
/** Закрепленный крестик не ложится на слова страницы товара */
const cross = () => { const x = document.querySelector('#item .x')?.getBoundingClientRect(), ib = document.querySelector('#item .ib'), out = []; if (!x || !ib || getComputedStyle(document.querySelector('#item'), '::before').position === 'sticky') return out; /* у услуги без фото под крестиком сплошная полоса */ const w = document.createTreeWalker(ib, NodeFilter.SHOW_TEXT); let n; while (n = w.nextNode()) { if (!n.data.trim() || n.parentElement.closest('.sr,button,.btn')) continue; const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) if (r.width > 2 && r.right > x.left + 8 && r.left < x.right - 8) { out.push(`крестик закроет слова «${n.data.trim().slice(0, 30)}»`); break; } } return out; };
const WIDTHS = [320, 344, 360, 390, 414, 480, 560, 600, 700, 768, 820, 899, 1024, 1100, 1200, 1280, 1366, 1440, 1536, 1680, 1920];
const widths = list => async () => {
  const o = await open('ширины', list[0], 900, false, { calm: true }), { page, say } = o; await o.guard(async () => {
    await page.evaluate(() => document.querySelectorAll('img[loading=lazy]').forEach(i => { i.loading = 'eager'; }));
    for (const w of list) { await page.setViewportSize({ width: w, height: w < 700 ? 844 : 860 }); await page.waitForTimeout(350); await scroll(page, 0); await page.waitForTimeout(250);
      for (const x of await page.evaluate(m => [...words(), ...holes(), ...nears(), ...gaps(m)], w < 900 ? 130 : 170)) say(`${w}: ${x}`); for (const x of await page.evaluate(small)) say(`${w}: ${x}`);
      const chip = page.locator('#catalog .chips [data-act="section"]').nth(1); if (await chip.count()) { await chip.evaluate(e => e.click()); await page.waitForTimeout(250); for (const x of [...await page.evaluate(() => [...words(), ...holes()]), ...await page.evaluate(small)]) say(`${w}, выбран раздел: ${x}`); await page.locator('#catalog .chips [data-s="all"]').first().evaluate(e => e.click()); await page.waitForTimeout(200); } await shaded(page, say, `${w}: первый экран`);
      for (const h of await page.locator('main h2').all()) { await h.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(40); await shaded(page, say, `прокрутка ${w}`); }
      if (await page.locator('#list .big.gone').count()) say(`${w}: крупно показана вещь, которой нет в наличии`); }
    for (const w of list.filter(w => [320, 390, 1200, 1280].includes(w))) { await page.setViewportSize({ width: w, height: 844 }); const n = Math.min(24, await page.locator('#list .card > a').count()); for (let i = 1; i < n; i++) { await page.locator('#list .card > a').nth(i).evaluate(e => e.click()); await page.waitForFunction(() => document.querySelector('#item').open, null, { timeout: 4000 }); await page.waitForTimeout(150); for (const x of await page.evaluate(() => words())) say(`${w}, товар ${i + 1}: ${x}`); await page.goBack(); await page.waitForTimeout(120); } }
    for (const w of list.slice(0, 2)) { await page.setViewportSize({ width: w, height: 844 }); await scroll(page, 0); await page.locator('#list .card > a').first().evaluate(e => e.click()); await page.waitForTimeout(500); for (const x of [...await page.evaluate(() => words()), ...await page.evaluate(cross), ...await page.evaluate(small)]) say(`${w}, товар: ${x}`); await page.goBack(); await page.waitForTimeout(300); }
    const { items, photos } = await page.evaluate(() => JSON.parse(document.querySelector('#data').textContent)), conf = JSON.parse(readFileSync(join(root, 'sites', site, 'photos.json'), 'utf8')).photos;
    for (const [k, p] of Object.entries(conf)) if (p.mode === 'hero') { if (p.m) say(`кадр ${k}: на телефоне другой снимок`); for (const x of 'dmt') if (!photos[`${k}-${x}`]) say(`кадр ${k}: нет вида ${x}`); }
    for (const i of items.slice(0, list[0] < 400 ? 24 : 0)) if (i.photos?.length) { const f = u => u?.split('/').pop().replace(/-\d+\.webp$/, ''), a = f(await page.locator(`#list .card[data-id="${i.id}"] img`).first().getAttribute('src').catch(() => null)); if (a && a !== i.photos[0]) say(`${i.id}: в каталоге фото ${a}, на странице товара первое ${i.photos[0]}`); }
  }); };
const size = ([w, h, mobile]) => async () => {
  const o = await open(`${w}x${h}`, w, h, mobile), { page, say } = o;
  await o.guard(async () => {
    const look = async t => { for (const x of await page.evaluate(layout)) say(`${t}: ${x}`); }, r = await page.evaluate(() => { const r = document.querySelector('#heroGo').getBoundingClientRect(); return [r.top, r.bottom, innerHeight]; });
    if (r[0] < 0 || r[1] > r[2]) say(`кнопка первого экрана не видна: ${Math.round(r[1])} из ${r[2]}`);
    await page.waitForTimeout(4200); const n = await page.locator('[data-act="scene"]').count();
    for (let i = 0; i < Math.max(1, n); i++) { if (n > 1) { await page.locator('[data-act="scene"]').nth(i).click(); await page.waitForTimeout(1500); } await readable(page, say, `кадр ${i}`); await shaded(page, say, `кадр ${i}`); await look(`кадр ${i}`); if (i === n - 1 || !n) await page.screenshot({ path: join(shots, `size-${w}x${h}.png`) }); }
    for (let y = 40; y < h * 2.4; y += Math.round(h / 7)) { await scroll(page, y); await page.waitForTimeout(330); await look(`прокрутка ${y}`); }
    const jitter = await page.evaluate(async () => { // отпустили страницу - она стоит: шапка и список не дергаются сами
      const wait = t => new Promise(r => setTimeout(r, t)), top = document.querySelector('.top'); for (let y = scrollY, i = 0; i < 6; i++) { y -= [90, -40, 60, -120, 30, 80][i]; scrollTo({ top: y, behavior: 'instant' }); await wait(420); const a = scrollY, h = top.offsetHeight; for (let k = 0; k < 6; k++) { await wait(60); if (Math.abs(scrollY - a) > .5 || top.offsetHeight !== h) return `шапка дергается сама на прокрутке ${Math.round(a)}`; } } });
    if (jitter) say(jitter); await scroll(page, 0);
    await page.locator('#list .card > a').first().click(); await page.waitForTimeout(600); await look('товар'); await page.screenshot({ path: join(shots, `size-${w}x${h}-item.png`) });
  });
};

/* ---- наборы данных ---- */
const data = (set, [w, h, mobile]) => async () => {
  const o = await open(`${set} ${w}`, w, h, mobile, { at: `${lab0}${set}/${site}/`, calm: true }), { page, say, opened } = o, ok = (c, t) => c || say(t);
  await o.guard(async () => {
    const { config: C, items } = await page.evaluate(() => JSON.parse(document.querySelector('#data').textContent)), cards = () => page.locator('#list .card').count(), shelves = C.page.find(x => x.s === 'grid').kind === 'shelves'; await o.look('страница'); for (const x of await page.evaluate(layout)) say(x);
    await page.locator('#catalog').scrollIntoViewIfNeeded(); await page.locator('#list').evaluate(e => e.scrollIntoView({ behavior: 'instant' })); await page.waitForTimeout(400); await page.screenshot({ path: join(shots, `data-${set}-${w}.png`) });
    if (shelves) { await page.locator('#q').fill(items[0].name.split(' ')[0]); await page.waitForTimeout(400); ok(await cards() > 0 && await cards() <= 24, 'поиск на полках'); await page.locator('#res [data-act="reset"]').click(); await page.waitForTimeout(300); }
    else { ok(await cards() === Math.min(24, items.length), `сразу показано ${await cards()}`); if (items.length > 24) { await page.locator('[data-act="more"]').click(); await page.waitForTimeout(300); ok(await cards() === 48, '«Показать еще» не добавило'); const far = page.locator('#list .card > a').nth(40); await far.click(); await page.waitForTimeout(300); const y = await page.evaluate(() => scrollY); await page.goBack(); await page.waitForTimeout(400); ok(Math.abs(await page.evaluate(() => scrollY) - y) < 4 && await cards() === 48, 'после товара список вернулся не на то место'); } }
    await scroll(page, 0); await page.locator('#list .card > a').first().click(); await page.waitForTimeout(400); await o.look('товар'); for (const x of await page.evaluate(layout)) say('товар: ' + x); await page.screenshot({ path: join(shots, `data-${set}-${w}-item.png`) });
    for (const k of await page.locator('#item .opt').all()) { const b = k.locator('button:not(.out)').first(); if (await b.count()) { const v = await b.getAttribute('data-v'), key = await b.getAttribute('data-k'); await page.locator(`#opt-${key} button[data-v="${v}"]`).click(); } }
    const b = page.locator('#item .buy .btn'), act = await b.getAttribute('data-act'); await b.click(); await page.waitForTimeout(500);
    if (act === 'add') { await b.click(); await page.waitForTimeout(400); ok(await page.locator('#cart .ln').count() === 1, 'не попало в корзину'); await o.look('корзина'); } else if (['askPrice', 'notify'].includes(act)) ok((decodeURIComponent(opened.at(-1) || '') + await page.evaluate(() => window.copied || '')).includes(items[0].name.slice(0, 20)), 'вопрос о товаре не ушел'); if (set === 'noprice') ok(act === 'askPrice', 'у товара без цены кнопка ' + act);
  });
};

/* ---- боевой режим ---- */
/** Сайт целиком глазами поисковика: каждая страница открывается, у каждой свой адрес, заголовок и разметка */
async function files(base) {
  const say = t => bad.push('live: ' + t), get = async p => { const r = await fetch(new URL(p, base)); return { ok: r.ok, t: await r.text() }; }, live = lives.live({ config: { page: [], contacts: {} }, items: [] }).config.live, near = u => u.replace(live, base), un = s => s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n));
  const { items } = JSON.parse((await get('data.json')).t), map = [...(await get('sitemap.xml')).t.matchAll(/<loc>([^<]+)/g)].map(m => m[1]), rob = (await get('robots.txt')).t, titles = new Set();
  if (map.length !== items.length + 1 || map[0] !== live) say(`в sitemap ${map.length} адресов, а страниц ${items.length + 1}`); if (!rob.includes(`Sitemap: ${live}sitemap.xml`) || /Disallow: \//.test(rob)) say('robots.txt закрывает сайт или не знает про sitemap');
  for (const [i, u] of map.entries()) {
    const { ok, t } = await get(near(u)); if (!ok) { say('страница из sitemap не открывается: ' + u); continue; } const it = items[i - 1], one = r => un(t.match(r)?.[1] || ''), title = one(/<title>([^<]+)/);
    if (/noindex|class="demo"|Демо-версия|Пример, заменим/.test(t)) say(u + ': осталось демо'); if (one(/rel="canonical" href="([^"]+)/) !== u || one(/og:url" content="([^"]+)/) !== u) say(u + ': canonical не совпал с адресом'); if (titles.has(title)) say(u + ': заголовок повторяется'); titles.add(title); if ((t.match(/<h1/g) || []).length !== 1) say(u + ': должен быть один h1');
    if ((t.match(/12345678,'init'/g) || []).length !== 1 || !/webvisor:false/.test(t)) say(u + ': счетчик'); const pic = one(/og:image" content="([^"]+)/); if (!pic.startsWith(live)) say(u + ': картинка для ссылки');
    let g; try { g = JSON.parse(t.match(/ld\+json">(.+?)<\/script>/)[1])['@graph']; } catch { say(u + ': разметка не читается'); continue; } if (/aggregateRating|"review"/i.test(JSON.stringify(g))) say(u + ': в разметке отзывы');
    if (!it) { if (!g[0].name || !g[0].address || g.find(x => x['@type'] === 'ItemList')?.numberOfItems !== items.length) say('разметка магазина неполная'); continue; }
    const p = g[0], pr = [it.price, ...(it.variants || []).map(v => v.price)].filter(v => v != null); if (p.name !== it.name || !p.description || (pr.length && !p.offers?.availability) || (pr.length && ![p.offers.price, p.offers.lowPrice].includes(Math.min(...(it.variants?.every(v => v.price != null) ? it.variants.map(v => v.price) : pr))))) say(u + ': разметка товара не совпала с товаром'); for (const x of p.image || []) if (!(await fetch(near(x), { method: 'HEAD' })).ok) say(u + ': нет фото ' + x);
    if (!t.includes('<h1') || !un(t).replace(/\u00a0/g, ' ').includes(it.name)) say(u + ': без скриптов страница пустая');
  }
}
const goalSent = async (page, want, say, at) => { const q = await page.evaluate(() => JSON.stringify([...(window.ym?.a || [])].map(a => [...a]))); if ((q.match(/order_sent/g) || []).length !== want) say(`${at}: цель «заказ отправлен» ушла ${(q.match(/order_sent/g) || []).length} раз вместо ${want}`); if (/Анна|123-45|89001234567|Баумана|text=/.test(decodeURIComponent(q))) say(`${at}: в Метрику попали данные покупателя: ${q}`); };
const live = (base, [w, h, mobile]) => async () => {
  const name = `live ${w}`, o = await open(name, w, h, mobile, { at: base }), { page, say, opened, counted } = o, ok = (c, t) => c || say('ПУТЬ: ' + t), $ = s => page.locator(s), items = await page.evaluate(() => JSON.parse(document.querySelector('#data').textContent).items), goal = await page.evaluate(() => JSON.parse(document.querySelector('#data').textContent).config.goal || 'cart');
  await o.guard(async () => {
    const y0 = await page.evaluate(() => { window.same = 1; const a = document.querySelector('.foot nav a:not([data-act])'); a?.click(); return !!a; }); await page.waitForTimeout(900); if (y0) ok(await page.evaluate(() => window.same === 1 && scrollY > 100), 'ссылка внутри страницы перезагрузила сайт'); await scroll(page, 0);
    await walk({ ...o, ok, mobile, name });
    /* сразу со страницы товара: выбрать, заказать, вернуться */
    const it = items.find(i => i.stock !== 0 && i.price != null && (i.variants || []).some(v => v.stock !== 0) && i.photos?.length > 1) || items.find(i => i.stock !== 0 && i.price != null); await page.evaluate(() => localStorage.clear()); await page.goto(base + it.id + '/', { waitUntil: 'load' }); await page.waitForTimeout(700);
    await o.shot('страница-товара'); for (const x of await page.evaluate(layout)) say('страница товара: ' + x); ok(await $('#item h1').innerText() && (await page.title()).startsWith(it.name), 'страница товара без названия');
    for (const k of await $('#item .opt').all()) await k.locator('button:not(.out)').first().click(); const n = opened.length; await $('#item [data-act="askItem"]').click(); await page.waitForTimeout(300); ok(opened.length === n + 1 && opened.at(-1).startsWith('https://wa.me/79000000000'), 'вопрос не ушел на номер магазина'); await goalSent(page, 0, say, 'вопрос');
    if (goal === 'cart') { await $('#item .buy .btn').click(); await page.waitForTimeout(900); await $('#item [data-act="cart"]').click(); await page.waitForTimeout(500); await $('#f-name').fill('Анна'); await $('#f-phone').pressSequentially('89001234567'); if (await $('#f-address').isVisible()) await $('#f-address').fill('Казань, Баумана, 5'); for (const f of await $('#order select[data-rule]').all()) await f.selectOption({ index: 2 }); await $('#order button[type=submit]').first().click(); await page.waitForTimeout(700); ok(opened.length === n + 2, 'заказ со страницы товара'); await goalSent(page, 1, say, 'заказ'); await o.shot('заказ'); await $('#cart [data-act="close"]').click(); await page.waitForTimeout(500);
      ok(await $('#bagN').innerText() === '1', 'корзина на странице товара'); await page.goto(base); await page.waitForTimeout(500); ok(await $('#bagN').innerText() === '1', 'корзина не общая для страниц'); await page.goto(base + items.at(-1).id + '/'); await page.waitForTimeout(400); }
    await $('#item .back').click(); await page.waitForURL(u => u.pathname === new URL(base).pathname); await page.waitForTimeout(900); ok(await page.evaluate(() => { const r = document.querySelector('#catT').getBoundingClientRect(); return r.top > 0 && r.top < innerHeight / 2; }), 'из товара в каталог'); 
    await page.goto(base + it.id + '/'); await page.waitForTimeout(400); const find = $('.icons [data-act="find"]'); if (await find.isVisible()) { await find.click(); await page.waitForTimeout(1200); ok(await page.evaluate(() => document.activeElement.id === 'q'), 'поиск со страницы товара'); } /* с телефоном в шапке поиска на узком экране нет */ ok(counted.length > 3, 'счетчик не загружается');
  });
};

const jobs = [];
if (do1('path')) jobs.push(...[['phone', 390, 844, true], ['desktop', 1440, 900, false], ['small', 320, 640, true], ['calm', 390, 844, true]].map(path));
if (do1('sizes')) jobs.push(...[[320, 640, true], [390, 844, true], [768, 1024, true], [844, 390, true], [1024, 768, false], [1366, 768, false], [1440, 900, false], [1920, 1080, false]].map(size));
if (do1('widths')) for (let i = 0; i < 4; i++) jobs.push(widths(WIDTHS.filter((_, k) => k % 4 === i)));
const lab = set => { const r = spawnSync(process.execPath, [join(root, 'base/tools/build.mjs'), site, '--data', set, '--out', join(root, 'base/.cache/lab', set)], { encoding: 'utf8' }); if (r.status) bad.push(`набор ${set} не собрался: ${r.stderr.slice(-300)}`); return !r.status; };
const goal = (set, [w, h, mobile]) => async () => { const at = `${lab0}${set}/${site}/`, name = `${set} ${w}`, o = await open(name, w, h, mobile, { at }); await o.guard(async () => { await o.page.waitForTimeout(3200); await o.look('страница'); await readable(o.page, o.say, 'первый экран'); await shaded(o.page, o.say, 'первый экран'); for (const x of await o.page.evaluate(() => words())) o.say(x); for (const x of await o.page.evaluate(layout)) o.say(x); await walk({ ...o, ok: (c, t) => c || o.say('ПУТЬ: ' + t), mobile, name }); }); };
if (do1('live') && srv && lab('live')) { const base = await mount(join(root, 'base/.cache/lab/live', site), 'https://shop.example/magazin/'); jobs.push(live(base, [390, 844, true]), live(base, [1440, 900, false]), () => files(base)); }
if (do1('goals') && srv) for (const set of Object.keys(goals)) if (lab(set)) jobs.push(goal(set, [390, 844, true]), goal(set, [1440, 900, false]));
if (do1('data') && srv) { for (const set of Object.keys(datasets)) { if (lab(set)) jobs.push(data(set, [390, 844, true]), data(set, [1440, 900, false])); } }
await Promise.all(Array.from({ length: 4 }, async () => { for (let j; j = jobs.shift();) await j(); }));
await b.close(); srv?.close(); mounts.forEach(s => s.close());
console.log(bad.length ? [...new Set(bad)].join('\n') : 'Все проверки прошли'); console.log('Скриншоты: ' + shots); process.exit(bad.length ? 1 : 0);
