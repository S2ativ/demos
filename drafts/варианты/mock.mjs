import { readFileSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module';
const { chromium } = createRequire('/')('playwright'); const D = '/home/user/demos/plusminus/', V = 'file://' + process.cwd() + '/';
const html = readFileSync(D + 'index.html', 'utf8'), header = html.match(/<header[\s\S]*?<\/header>/)[0];
const base = (html.match(/<style>([\s\S]*?)<\/style>/)?.[1] || '').replaceAll('url(fonts', `url(file://${D}fonts`).replaceAll('url("fonts', `url("file://${D}fonts`);
const S = [15, 8, 0, -8, -20], deg = t => (t > 0 ? '+' : t < 0 ? '−' : '') + Math.abs(t) + '°', at = t => (15 - t) / 35 * 100, n = { 15: '5 вещей', '-8': '8 вещей' };
const F = { 15: 'h15', 8: 'h8', 0: 'h0', '-8': 'h-8', '-20': 'h-20' };
const ruler = (t, pin = t, th) => `<div class="ruler" style="--at:${at(pin)}%">${th ? `<div class="th">${S.map(s => `<img class="${s === t ? 'on' : ''}" style="left:${at(s)}%" src="file://${D}img/${F[s]}-480.webp">`).join('')}</div>` : ''}<div class="ticks">${Array.from({ length: 36 }, (_, i) => `<i style="left:${i / 35 * 100}%"${S.includes(15 - i) ? ' class="m"' : ''}></i>`).join('')}</div><div class="pin"></div>${S.map(s => `<button aria-pressed="${s === t}" style="left:${at(s)}%">${deg(s)}</button>`).join('')}</div>`;
const desk = (t, pin, th) => `<div class="desk"><h1>Верхняя одежда на&nbsp;любую погоду</h1>${ruler(t, pin, th)}<a class="btn">Смотреть ${n[t]} на ${deg(t)}</a></div>`;
const css = `.hero{position:relative;height:calc(100vh - 30px)!important;min-height:0;max-height:none;background:var(--bg)}.ph{position:absolute;overflow:hidden;inset:0}.ph img{position:absolute;max-width:none;width:var(--w);left:var(--x);top:var(--y)}.num{position:absolute;font:var(--wt,850) var(--fs)/.7 D;letter-spacing:-.035em;white-space:nowrap;color:var(--c);left:var(--nx);top:var(--ny)}.desk{z-index:3}
.c .ruler{margin-top:calc(var(--thh) + 8px)}.th{position:absolute;left:0;right:0;bottom:calc(100% + 8px);height:var(--thh)}.th img{position:absolute;bottom:0;width:var(--thw);height:calc(var(--thh) - 12px);object-fit:cover;object-position:50% 25%;transform:translateX(-50%)}.th img:first-child{transform:none}.th img:last-child{transform:translateX(-100%)}.th img.on{height:var(--thh)}
.wipe{clip-path:inset(0 calc(100% - var(--cut)) 0 0)}.edge{position:absolute;top:0;bottom:0;width:3px;margin-left:-1.5px;background:#fff;left:var(--cut);z-index:2}
@media(max-width:899px){.hero{display:block}.desk{position:absolute;left:0;right:0;bottom:0}.a .ph,.b .ph{bottom:auto;height:var(--ph)}.a .desk,.b .desk{background:var(--bg);top:var(--ph)}
.b .desk{grid-template-columns:auto 1fr;align-content:end;column-gap:16px}.b .num{position:static;grid-row:1;align-self:center;padding:4px 0}.b .desk h1{font-size:37px;align-self:center}.b .ruler,.b .btn{grid-column:1/-1}
.c .desk{color:#fff;padding-top:0}.c .desk h1{font-size:clamp(44px,12.6vw,54px)}.c .btn{background:#fff;color:var(--ink)}.c .scrim{position:absolute;inset:48% 0 0;background:linear-gradient(#33271c00,#33271cb8 34%,#33271cf2 66%,#33271c)}.c .ruler,.c .ruler *{color:#fff}}
@media(min-width:900px){.hero{height:calc(100vh - 30px)}.a .desk{width:490px;bottom:32px;gap:14px}.a .desk h1{font-size:60px}.b .desk{left:auto;right:56px;width:600px;bottom:34px;gap:16px}.b .desk h1{font-size:62px}.b .num{position:static}
.c .desk{width:520px;top:96px;bottom:34px;align-content:space-between;gap:0}.c .desk h1{font-size:min(8.6vw,14.4vh);line-height:.86;width:4.5em}}
`;
const im = (f, x, y, w, c = '') => `<img class="${c}" src="${V}${f}" style="--x:${x}px;--y:${y}px;--w:${w}px">`;
const two = (f, c, num, x, y, w) => `<div class="ph">${im(f, x, y, w)}${num}${im(c, x, y, w)}</div>`;
const num = (t, c, fs, x, y, wt = 850) => `<span class="num" style="--c:${c};--fs:${fs}px;--nx:${x}px;--ny:${y}px;--wt:${wt}">${deg(t)}</span>`;
const X = JSON.parse(readFileSync('cfg.json')); // координаты сцен
const scenes = {
  a8: m => { const k = X.a8[+m]; return ['a', k.bg, two(k.f + '.jpg', k.f + '-c.webp', num(-8, k.c, ...k.n), ...k.p) + desk(-8), k.ph]; },
  a15: m => { const k = X.a15[+m]; return ['a', k.bg, two(k.f + '.jpg', k.f + '-c.webp', num(15, k.c, ...k.n), ...k.p) + desk(15), k.ph]; },
  b8: m => { const k = X.b8[+m]; return ['b', k.bg, `<div class="ph">${im(k.f + '.jpg', ...k.p)}</div>` + desk(-8).replace('<h1', num(-8, k.c, ...k.n) + '<h1'), k.ph]; },
  b15: m => { const k = X.b15[+m]; return ['b', k.bg, `<div class="ph">${im(k.f + '.jpg', ...k.p)}</div>` + desk(15).replace('<h1', num(15, k.c, ...k.n) + '<h1'), k.ph]; },
  c8: m => { const k = X.c8[+m]; return ['c', '#fff', `<div class="ph">${im(k.f, ...k.p)}</div><div class="scrim"></div>` + desk(-8, -8, 1)]; },
  cw: m => { const k = X.c8[+m], q = X.cw[+m]; return ['c', '#fff', `<div class="ph">${im(k.f, ...k.p)}</div><div class="ph wipe" style="--cut:${q.cut}px">${im(q.f, ...q.p)}</div><div class="edge" style="--cut:${q.cut}px"></div><div class="scrim"></div>` + desk(15, q.pin, 1)]; }
};
const b = await chromium.launch(), want = process.argv[2]?.split(',') || Object.keys(scenes);
await Promise.all([[1440, 900], [390, 844]].map(async ([w, h], m) => { const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.argv[3] || 1) });
  for (const s of want) { const [c, bg, body, ph] = scenes[s](m); writeFileSync(`m-${s}-${m}.html`, `<!doctype html><html lang=ru><meta charset=utf-8><style>${base}</style><style>${css}</style><body><p class="demo">Демо-версия, s2web, не официальный сайт</p>${header}<section class="hero ${c}" style="--bg:${bg};--ph:${ph || 0}px;--thh:${m ? 62 : 96}px;--thw:${m ? 42 : 68}px">${body}</section></body></html>`);
    await p.goto(`${V}m-${s}-${m}.html`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150); await p.screenshot({ path: `s-${s}-${m ? 'm' : 'd'}.png` }); } }));
await b.close();
