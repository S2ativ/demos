#!/usr/bin/env node
/**
 * Публикация: node base/tools/publish.mjs <сайт> "что нового"
 * Прогоняет проверку, и только если она прошла, переносит в main базу, сайт, команду /demo, CLAUDE.md и README.md. Черновики и чужие папки не переносит.
 * В конце ждет, пока GitHub Pages обновится, и проверяет живой адрес.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './serve.mjs';
const [site, note] = process.argv.slice(2), git = (a, cwd = root) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();
if (!site || !note || !existsSync(join(root, 'sites', site, 'site.js'))) { console.error('node base/tools/publish.mjs <сайт> "что нового"'); process.exit(1); }
if ((await import(join(root, 'sites', site, 'site.js'))).config.trial) { console.error('Это пробный сайт (trial: true), в main он не попадает'); process.exit(1); }
if ((await import(join(root, 'sites', site, 'site.js'))).config.live) { console.error('Включен боевой режим (live). В main лежат демо. Боевую папку live/' + site + ' выложи на хостинг клиента, а для демо очисти live'); process.exit(1); }
if (git(['status', '--porcelain'])) { console.error('Сначала закоммить изменения'); process.exit(1); }
const node = a => spawnSync(process.execPath, a, { cwd: root, stdio: 'inherit' }).status;
if (node(['base/tools/check.mjs', site])) { console.error('Проверка не прошла, в main не вливаю'); process.exit(1); }
const paths = ['base', `sites/${site}`, site, '.claude/skills/demo', 'CLAUDE.md', 'README.md', '.gitignore'], wt = join(root, 'base/.cache/main');
git(['fetch', '-q', 'origin', 'main']); rmSync(wt, { recursive: true, force: true }); git(['worktree', 'prune']); git(['worktree', 'add', '-q', '--detach', wt, 'origin/main']);
try {
  const head = git(['rev-parse', 'HEAD']); for (const p of paths) git(['rm', '-rq', '--ignore-unmatch', p], wt); git(['checkout', head, '--', ...paths], wt); git(['add', '-A'], wt);
  const alien = git(['-c', 'core.quotepath=off', 'diff', '--cached', '--name-only'], wt).split('\n').filter(f => f && !paths.some(p => f === p || f.startsWith(p + '/'))); if (alien.length) throw new Error('Чужие файлы: ' + alien.slice(0, 5));
  if (git(['diff', '--cached', '--name-only'], wt)) { git(['commit', '-qm', note + '\n\n' + git(['log', '-1', '--format=%(trailers)'])], wt); git(['push', '-q', 'origin', 'HEAD:main'], wt); console.log('В main: ' + git(['log', '-1', '--format=%h %s'], wt)); } else console.log('В main все уже есть');
} finally { git(['worktree', 'remove', '--force', wt]); }
git(['fetch', '-q', 'origin', 'main']); git(['merge', '-q', '--no-edit', 'origin/main']);
const url = `https://s2ativ.github.io/demos/${site}/`, want = readFileSync(join(root, site, 'index.html'), 'utf8');
for (let i = 0; i < 40; i++) { const t = await fetch(url + '?' + Date.now()).then(r => r.text()).catch(() => ''); if (t === want) { console.log('Обновилось: ' + url); process.exit(0); } await new Promise(r => setTimeout(r, 5000)); }
console.log('Pages еще не обновились: ' + url); process.exit(2);
