// Фото маленького торта для каталога: тот же торт и та же надпись кремом, что в секции «Напишем кремом». node drafts/render3d/bento.mjs, сначала соберите tort и запустите сервер на 8123
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 1100 }, reducedMotion: 'reduce' });
await p.goto('http://127.0.0.1:8123/tort/'); await p.waitForTimeout(800); await p.fill('#wI', 'Люблю'); await p.waitForTimeout(400);
await p.evaluate(() => { const c = document.querySelector('#wC'), d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#ffc4cf'; c.style.cssText = 'position:absolute;left:130px;top:130px;width:700px;margin:0'; d.append(c); document.body.append(d); }); await p.waitForTimeout(500);
await p.screenshot({ path: new URL('../../sites/tort/src/bento.jpg', import.meta.url).pathname, type: 'jpeg', quality: 97, clip: { x: 0, y: 0, width: 960, height: 960 } }); await b.close();
