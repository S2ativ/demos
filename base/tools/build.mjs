#!/usr/bin/env node
/**
 * Сборка демо: node base/tools/build.mjs <сайт ...>  (--all - все, --out <папка> - не в корень, --data <набор> - с проверочными товарами)
 * Указан live (адрес настоящего сайта, см. live.mjs) - боевая сборка в /live/<имя>/, готовая для хостинга. Демо в /<имя>/ при этом не меняется.
 * В sites/<имя>/ лежат только настройки: site.js (config, items), theme.css, fonts, photos.json и, если есть, idea.js со своей идеей.
 * Код и стили берутся из base: ровно те секции, что названы в config.page, плюс окна, которые нужны для goal.
 * Результат - самостоятельная папка /<имя>/ со своей копией кода, шрифтов и фото.
 */
import { build } from 'esbuild';
import { cp, mkdir, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validate } from '../core/fields.js';
import { esc } from '../core/util.js';
import { og, ogItems } from './og.mjs';
import { itemData, itemUrl, metrika, prepare, robots, shopData, sitemap } from './live.mjs';
import { credits } from './credits.mjs';
import { makeCtx } from '../ctx.js';
import { itemPage, page } from '../page.js';
import { price } from '../ctx.js';
import { datasets, goals, lives } from './datasets.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2), oi = args.indexOf('--out'), out = oi < 0 ? root : resolve(args.splice(oi, 2)[1]);
const di = args.indexOf('--data'), data0 = di < 0 ? null : args.splice(di, 2)[1];          // проверочный набор товаров, см. datasets.mjs
const protectedDirs = ['jardin', 'toys', 'erzi', 'avipro', 'otbor', 'sivun', 'gojordan', 'maksim-group', 'tokshop', 'urban-coffee', 'base', 'sites'];
const names = args.includes('--all') ? (await readdir(join(root, 'sites'))).filter(n => existsSync(join(root, 'sites', n, 'site.js'))) : args;
if (!names.length) { console.error('Укажи сайт: node base/tools/build.mjs plusminus'); process.exit(1); }

for (const name of names) {
  if (out === root && protectedDirs.includes(name)) throw new Error(`Папку ${name} трогать нельзя: ссылка уже у клиента`);
  const src = join(root, 'sites', name), own = await import(pathToFileURL(join(root, 'sites', name, 'site.js')));
  const { config, items, errors: stop, notes } = prepare(data0 ? { ...datasets, ...goals, ...lives }[data0](own) : own), live = config.live, dst = join(live && out === root ? join(root, 'live') : out, name);
  if (stop.length) { console.error(`${name}, боевой режим:\n  ` + stop.join('\n  ')); process.exit(1); }
  const windows = { cart: ['cart'], inquiry: ['inquiry'], booking: ['booking'] }[config.goal || 'cart'];
  const parts = [...new Set(['top', ...config.page.map(o => o.s).filter(s => s !== 'idea'), 'item', ...windows, 'favs', 'filters', 'privacy', ...(config.compare ? ['compare'] : [])])];
  const more = [...(config.addons || []).map(a => join(root, 'base/addons', a)), ...(existsSync(join(src, 'idea.js')) ? [join(src, 'idea')] : [])], at = p => JSON.stringify(p);
  const sections = Object.fromEntries(await Promise.all(parts.map(async s => [s, await import(pathToFileURL(join(root, 'base/sections', s + '.js')))]))), addons = await Promise.all(more.map(async a => (await import(pathToFileURL(a + '.js'))).default));
  const entry = `import{boot}from${at(join(root, 'base/app.js'))};\n${parts.map((s, i) => `import*as s${i} from${at(join(root, 'base/sections', s + '.js'))};`).join('\n')}\n${more.map((a, i) => `import a${i} from${at(a + '.js')};`).join('\n')}\nboot({sections:{${parts.map((s, i) => `${s}:s${i}`)}},addons:[${more.map((_, i) => 'a' + i)}]});`;
  const styles = [join(root, 'base/core/base.css'), join(root, 'base/theme.css'), join(root, 'base/core/viewer.css'), ...parts.map(s => join(root, 'base/sections', s + '.css')), ...more.map(a => a + '.css'), join(src, 'theme.css')].filter(f => existsSync(f)).map(f => `@import ${at(f)};`).join('\n');
  const photos = JSON.parse(await readFile(join(src, 'img/photos.json'), 'utf8'));
  const errors = validate(items, config.fields, config.sections);
  for (const it of items) for (const p of it.photos || []) if (!photos[p] && !/^https?:/.test(p)) errors.push(`«${it.name}»: нет фото ${p}`);
  if (errors.length) { console.error(`${name}:\n  ` + errors.join('\n  ')); process.exit(1); }

  const js = await build({ stdin: { contents: entry, resolveDir: root }, bundle: true, minify: true, format: 'esm', target: ['es2020', 'safari14'], write: false, legalComments: 'none' });
  const css = await build({ stdin: { contents: styles, resolveDir: root, loader: 'css' }, bundle: true, minify: true, target: ['safari14', 'chrome90'], external: ['fonts/*', 'img/*'], write: false });
  const J = js.outputFiles[0].text, C = css.outputFiles[0].text;
  const data = JSON.stringify({ config, items, photos }).replace(/</g, '\\u003c');
  const ver = createHash('sha1').update(J + C + data).digest('hex').slice(0, 8);
  const url = live || config.url || `https://s2ativ.github.io/demos/${name}/`;                  // мессенджерам нужен полный адрес картинки
  const ctx = makeCtx({ config, items, photos, addons }), html = page(ctx, sections);
  /** Заголовок страницы. В боевом режиме адреса считаются от главной (base), чтобы страницы товаров брали те же фото и шрифты. */
  const head = (o = {}) => { const title = esc(o.title || config.title), text = esc(o.text || config.description), at = o.url || url, pic = `${o.pic || url}og.jpg?v=${ver}`; return `<!doctype html>
<html lang="ru"${live ? ' class="live"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
${live ? `<base href="${new URL(live).pathname}"><link rel="canonical" href="${esc(at)}"><meta name="referrer" content="strict-origin-when-cross-origin">` : '<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">'}<meta name="format-detection" content="telephone=no">
<title>${title}</title><meta name="description" content="${text}">
<meta property="og:type" content="website"><meta property="og:locale" content="ru_RU"><meta property="og:url" content="${esc(at)}"><meta property="og:site_name" content="${esc(config.name)}"><meta property="og:title" content="${title}"><meta property="og:description" content="${text}"><meta property="og:image" content="${esc(pic)}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${config.color}">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(config.icon)}">
${(config.preload || []).map(f => `<link rel="preload" href="${f}" as="font" type="font/woff2" crossorigin>`).join('')}`; }, script = `<script type="module" fetchpriority="high" src="app.js?v=${ver}"></script>`;
  const doc = `${head()}
<style>${C}</style>${live ? shopData(config, items) : ''}</head><body>${html}
<script type="application/json" id="data">${data}</script>${live ? metrika(config.metrika) : ''}${script}</body></html>`;
  await rm(dst, { recursive: true, force: true }); await mkdir(dst, { recursive: true });
  await Promise.all([writeFile(join(dst, 'index.html'), doc), writeFile(join(dst, 'app.js'), J),
    cp(join(src, 'fonts'), join(dst, 'fonts'), { recursive: true }),
    data0 ? symlink(join(src, 'img'), join(dst, 'img')) : cp(join(src, 'img'), join(dst, 'img'), { recursive: true, filter: f => !f.endsWith('photos.json') })]);
  if (existsSync(join(src, 'fx'))) await (data0 ? symlink(join(src, 'fx'), join(dst, 'fx')) : cp(join(src, 'fx'), join(dst, 'fx'), { recursive: true }));   // кадры и карты своей идеи: их готовит не photo.py
  if (live) {
    const plain = s => s.replace(/<s>.*<\/s>/, '').replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)), tail = config.facts?.length ? '. ' + config.facts.join(', ') : '', has = data0 ? {} : await ogItems({ root, src, dst, config, items, photos, css: C });
    await Promise.all([writeFile(join(dst, 'style.css'), C), writeFile(join(dst, 'data.json'), JSON.stringify({ config, items, photos })), writeFile(join(dst, 'sitemap.xml'), sitemap(config, items)), writeFile(join(dst, 'robots.txt'), robots(config)), ...items.map(async it => {
      const c = makeCtx({ config, items, photos, addons }); c.page = String(it.id); await mkdir(join(dst, c.page), { recursive: true });
      await writeFile(join(dst, c.page, 'index.html'), `${head({ title: `${it.name}, ${plain(price(it, c))} - ${config.name}`, text: (it.text ? it.text.replace(/\.$/, '') : it.name) + tail, url: itemUrl(config, it), pic: has[it.id] ? itemUrl(config, it) : url })}
<link rel="stylesheet" href="style.css?v=${ver}">${itemData(config, it, photos)}</head><body class="paged">${itemPage(c, sections, sections.item.still(it, c))}
<script type="application/json" id="data" data-src="data.json?v=${ver}"></script>${metrika(config.metrika)}${script}</body></html>`); })]);
    console.log(`Боевая сборка: ${dst}\nСтраниц товаров: ${items.length}. Выложить содержимое папки на ${live}${notes.map(n => '\n- ' + n).join('')}`);
  }
  if (!data0) await credits(src);
  if (!data0) await og({ root, src, dst, config, photos, css: C });
  console.log(`${name}: ${items.length} позиций, html ${(doc.length / 1024).toFixed(0)} КБ, js ${(J.length / 1024).toFixed(0)} КБ`);
}
