#!/usr/bin/env node
/**
 * Сборка демо: node base/tools/build.mjs <сайт ...>  (--all - все, --out <папка> - не в корень)
 * sites/<имя>/site.js экспортирует { config, items, page } ; main.js и style.css рядом или в папке config.from.
 * Результат - самостоятельная папка /<имя>/ со своей копией кода, шрифтов и фото.
 */
import { build } from 'esbuild';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validate } from '../core/fields.js';
import { esc } from '../core/util.js';
import { og } from './og.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2), oi = args.indexOf('--out'), out = oi < 0 ? root : resolve(args.splice(oi, 2)[1]);
const protectedDirs = ['jardin', 'toys', 'erzi', 'avipro', 'otbor', 'sivun', 'gojordan', 'maksim-group', 'tokshop', 'urban-coffee', 'base', 'sites'];
const names = args.includes('--all') ? (await readdir(join(root, 'sites'))).filter(n => existsSync(join(root, 'sites', n, 'site.js'))) : args;
if (!names.length) { console.error('Укажи сайт: node base/tools/build.mjs plusminus'); process.exit(1); }

for (const name of names) {
  if (out === root && protectedDirs.includes(name)) throw new Error(`Папку ${name} трогать нельзя: ссылка уже у клиента`);
  const src = join(root, 'sites', name), dst = join(out, name);
  const { config, items, page } = await import(pathToFileURL(join(src, 'site.js')));
  const own = join(src, config.from || '.');
  const photos = JSON.parse(await readFile(join(src, 'img/photos.json'), 'utf8'));
  const errors = validate(items, config.fields, config.sections);
  for (const it of items) for (const p of it.photos || []) if (!photos[p] && !/^https?:/.test(p)) errors.push(`«${it.name}»: нет фото ${p}`);
  if (errors.length) { console.error(`${name}:\n  ` + errors.join('\n  ')); process.exit(1); }

  const js = await build({ entryPoints: [join(own, 'main.js')], bundle: true, minify: true, format: 'esm', target: ['es2020', 'safari14'], write: false, legalComments: 'none' });
  const css = await build({ entryPoints: [join(own, 'style.css')], bundle: true, minify: true, target: ['safari14', 'chrome90'], external: ['fonts/*', 'img/*'], write: false });
  const J = js.outputFiles[0].text, C = css.outputFiles[0].text;
  const data = JSON.stringify({ config, items, photos }).replace(/</g, '\\u003c');
  const ver = createHash('sha1').update(J + C + data).digest('hex').slice(0, 8);
  const url = config.url || `https://s2ativ.github.io/demos/${name}/`;                  // мессенджерам нужен полный адрес картинки
  const html = page({ config, items, photos });
  // Подсказка браузеру, что важнее всего на первом экране
  const doc = `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta name="format-detection" content="telephone=no">
<title>${esc(config.title)}</title><meta name="description" content="${esc(config.description)}">
<meta property="og:type" content="website"><meta property="og:locale" content="ru_RU"><meta property="og:url" content="${esc(url)}"><meta property="og:site_name" content="${esc(config.name)}"><meta property="og:title" content="${esc(config.title)}"><meta property="og:description" content="${esc(config.description)}"><meta property="og:image" content="${esc(url)}og.jpg?v=${ver}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${config.color}">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(config.icon)}">
${(config.preload || []).map(f => `<link rel="preload" href="${f}" as="font" type="font/woff2" crossorigin>`).join('')}
<style>${C}</style></head><body>${html}
<script type="application/json" id="data">${data}</script><script type="module" src="app.js?v=${ver}"></script></body></html>`;
  await rm(dst, { recursive: true, force: true }); await mkdir(dst, { recursive: true });
  await Promise.all([writeFile(join(dst, 'index.html'), doc), writeFile(join(dst, 'app.js'), J),
    cp(join(own, 'fonts'), join(dst, 'fonts'), { recursive: true }),
    cp(join(src, 'img'), join(dst, 'img'), { recursive: true, filter: f => !f.endsWith('photos.json') })]);
  await og({ root, src, dst, config, photos, css: C });
  console.log(`${name}: ${items.length} позиций, html ${(doc.length / 1024).toFixed(0)} КБ, js ${(J.length / 1024).toFixed(0)} КБ`);
}
