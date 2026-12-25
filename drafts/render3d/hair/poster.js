// Запасные картинки волос (нет WebGL, уменьшение движения): снимаем те же живые волосы с сайта. Сервер на 8123, потом NODE_PATH=$(npm root -g) node drafts/render3d/hair/poster.js
const { chromium } = require('playwright'), { execFileSync } = require('child_process'), D = __dirname + '/../../../sites/pryad/';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 900, height: 1350 } });
  await p.goto('http://127.0.0.1:8123/pryad/'); await p.waitForTimeout(2500); await p.mouse.click(450, 1340); await p.waitForTimeout(2500); const ids = await p.evaluate(() => JSON.parse(document.querySelector('#data').textContent).config.shades.map(s => s.id));
  await p.evaluate(() => { const h = document.querySelector('#hrs'); h.style.cssText = 'position:fixed;inset:0;width:900px;height:1350px;z-index:9999;margin:0'; document.body.append(h); for (const e of [...document.body.children]) if (e !== h) e.style.cssText += ';position:absolute;opacity:0'; for (const e of [document.documentElement, document.body]) e.style.background = 'none'; });
  for (const [i, id] of ids.entries()) { await p.evaluate(i => document.querySelectorAll('.hrw button')[i].click(), i); await p.mouse.move(380 + i, 612); await p.waitForTimeout(3600); await p.mouse.move(378, 610); await p.waitForTimeout(900); await p.screenshot({ path: `/tmp/p-${id}.png`, omitBackground: true }); execFileSync('convert', [`/tmp/p-${id}.png`, '-quality', '78', D + `fx/${id}.webp`]); }
  await b.close();
})();
