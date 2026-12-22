/** Источники фото и шрифтов: sites/<имя>/ФОТО.md пишется при сборке из photos.json, руками не править. */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
export async function credits(src) {
  const { photos } = JSON.parse(await readFile(join(src, 'photos.json'), 'utf8')), by = new Map(), add = (s, n) => s && by.set(s, [...(by.get(s) || []), n]);
  for (const [n, p] of Object.entries(photos)) { add(p.src, n + (p.m ? ' (компьютер)' : '')); add(p.m, n + ' (телефон)'); }
  const link = s => s.replace(/^pexels:(\d+)$/, 'https://www.pexels.com/photo/$1/').replace(/^unsplash:(.+)$/, 'https://unsplash.com/photos/$1'), key = s => +(s.match(/\d+/)?.[0] || 0), own = [...by.keys()].some(s => !/^(pexels|unsplash):/.test(s));
  const fonts = (await readdir(join(src, 'fonts'))).filter(f => f.startsWith('OFL-')).map(f => f.slice(4, -4)).join(', ');
  await writeFile(join(src, 'ФОТО.md'), `# Фото и шрифты\n\nФайл пишет сборка из photos.json.\n\nФото с Pexels: лицензия https://www.pexels.com/license/, можно использовать бесплатно, в том числе в коммерческих сайтах. Кадры обрезаны, у части продлен фон.${own ? ' Путь к файлу вместо ссылки - снимок из самого репозитория, права на него у владельца магазина.' : ''}\n\n| Источник | Где стоит |\n| --- | --- |\n${[...by].sort((a, b) => key(a[0]) - key(b[0]) || a[0].localeCompare(b[0])).map(([s, n]) => `| ${link(s)} | ${n.join(', ')} |`).join('\n')}\n\nШрифты: ${fonts}. Лицензия SIL OFL, тексты в папке \`fonts\`.\n`);
}
