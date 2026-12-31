import { esc, money, I } from '../../base/ctx.js';
import { show } from '../../base/core/fields.js';
/**
 * Идея сайта и его первый экран: примерка оттенка. Волосы посчитаны заранее (направление, тени и доля длины каждой пряди лежат в fx/a.webp и fx/b.webp),
 * а цвет, блик и движение считает браузер: краска стекает от корней, блик идет за пальцем или мышью.
 * Нет WebGL или включено уменьшение движения - готовые картинки fx/<оттенок>.webp, все кнопки работают.
 * Ниже по странице те же волосы стригут: линию тянут до своей длины, отрезанное падает, цены меняются под эту длину (view).
 */
const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x,-p.y)*.5+.5;gl_Position=vec4(p,0,1);}';
const FS = `precision highp float;varying vec2 v;uniform sampler2D A,B;uniform vec2 lp,fit;uniform vec3 c0,c1;uniform float f,tm,gh,gg;uniform vec2 ct;uniform vec3 fl;
vec3 lin(vec3 c){return c*c;}float rf(float x){return x>.80?1.60-x:x<.20?.40-x:x;}
void main(){vec2 q=vec2(1.-(1.-v.x)*fit.x,v.y*fit.y);float k=smoothstep(.05,1.,q.y);q.x+=k*(.010*sin(tm*.9-q.y*4.2)+.004*sin(tm*1.7+q.y*9.));q.y+=k*.003*sin(tm*1.1+q.x*5.);
float w=1.;if(ct.y>0.){float sx=q.x+.05*sin(q.y*3.),r1=texture2D(A,vec2(rf(sx)*.5,.31)).r-.35,r2=texture2D(A,vec2(rf(sx*.9+.05)*.5,.52)).r-.35,rag=(r1+r2)*.034+.006*sin(q.x*17.+.6),e=ct.x+rag,sf=.030;
float u=fl.z;vec2 p=vec2(q.x+u*(.05*sin(q.y*8.+2.)+.03),q.y-u*u*.62);bool dn=u<1.&&p.y>fl.x+rag&&p.y<fl.y+rag;
if(q.y<e)w=clamp((e-q.y)/sf+(r2+.35)*1.2,0.,1.);else if(dn){w=(1.-smoothstep(.35,1.,u))*clamp((p.y-fl.x-rag)/sf+.35,0.,1.)*clamp((fl.y+rag-p.y)/sf+.2,0.,1.);q=p;}else if(q.y<gh+rag)w=gg;else discard;}
if(q.x<.006)discard;q=min(q*vec2(.985,1.),vec2(.999));q.y=max(q.y,0.);
float al=texture2D(A,vec2(.5+q.x*.5,q.y)).r,d=texture2D(A,vec2(q.x*.5,q.y)).r;if(al<.01)discard;
float x=clamp(q.x,.003,.997);float tx=texture2D(B,vec2(x/3.,q.y)).r*2.-1.,tz=(texture2D(B,vec2((x+1.)/3.,q.y)).r-.5)/1.25,t=texture2D(B,vec2((x+2.)/3.,q.y)).r;
vec3 L=normalize(vec3(lp.x-q.x,(q.y-lp.y)*1.5,.62)),T=normalize(vec3(tx,-sqrt(max(0.,1.-tx*tx-tz*tz)),tz));
float sl=dot(T,L),cl=sqrt(max(0.,1.-sl*sl)),j=(d-.35)*.16,h=(asin(clamp(sl,-1.,1.))+asin(clamp(T.z,-1.,1.)))*.5;
float n=sin(q.x*31.+sin(q.y*7.)*2.)*.5+.25*sin(q.x*83.)+(d-.35)*1.3,fr=f*1.5-.22+.045*n,mx=smoothstep(fr+.015,fr-.015,t),wet=exp(-pow((t-fr+.02)/.035,2.))*step(.001,f)*step(f,.999);vec3 c=mix(lin(c0),lin(c1),mx),s=max(c,vec3(.002));float mc=max(s.r,max(s.g,s.b));
float ed=smoothstep(.35,.95,al),dk=1.-smoothstep(.05,.45,mc),R=exp(-pow((h+.05+j*mix(1.1,.75,dk))/mix(.17,.082,dk),2.))*mix(.35,1.,ed)*(1.+.35*dk),R2=exp(-pow((h-.05)/.46,2.)),g=.45+1.1*smoothstep(.10,.70,d);
float dd=pow(d,1.15)*2.2;
vec3 tn=s/mc,sat=vec3(1.-min(tn.r,min(tn.g,tn.b))),hc=mix(tn,mix(vec3(1.,.97,.93),vec3(1.,.80,.50),sat),.14+.24*mc);vec3 o=c*dd*(.20+.80*cl*(.45+.55*max(0.,L.z))+mix(.75,.50,dk)*R2)+hc*R*g*pow(d,mix(1.2,2.8,dk))*(1.+.9*dk)*(.05+.38*mc)+mix(tn,vec3(1.,.96,.9),.55)*exp(-pow((h+.05+j*3.8)/.030,2.))*pow(d,2.6)*ed*(.12+.45*mc);
o+=mix(vec3(1.),tn,.35)*wet*d*.55;float l=max(o.r,max(o.g,o.b)),m=l*(2.51*l+.03)/(l*(2.43*l+.59)+.14);o=mix(o*m/max(l,.0001),m*mix(vec3(1.),vec3(1.,.82,.55),sat),smoothstep(.6,1.6,l)*.32);o=pow(clamp(o,0.,1.),vec3(1./2.2));al*=w;gl_FragColor=vec4(o*al,al);}`;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const from = (it, T) => { const p = it.variants ? Math.min(...it.variants.map(v => v.price)) : it.price; return `${T.from} ${money(p)}`; };
const mins = m => show({ kind: 'number', time: true }, m);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, ease = k => k * k * (3 - 2 * k);
/** Картинка оттенка: телефону своя, вдвое легче */
const pic = id => `fx/${id}${innerWidth < 900 ? '-m' : ''}.webp`;
/** Насколько четко рисуем, одно на оба холста: слабый телефон сам опускает четкость, а если и так медленно - остается обычная картинка */
const Q = { k: 1, off: false, lock: false, on: new Set() };
let MAPS; const maps = () => MAPS ||= Promise.all(['a', 'b'].map(async n => { const m = new Image(); m.src = `fx/${n}.webp`; await m.decode(); return m; }));

/** Живые волосы на холсте cv внутри box. Возвращает paint(цвет) и, если нужен срез, cut(докуда), drop(от, до). Не вышло запустить - null, остается картинка im. */
function strands({ box, cv, im, base, color, tick, flip, onQuit }) {
  const gl = calm() || Q.off ? null : cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' }); if (!(gl?.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision > 0)) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null; gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const at = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['lp', 'fit', 'c0', 'c1', 'f', 'tm', 'ct', 'gh', 'gg', 'fl'].map(n => [n, gl.getUniformLocation(pr, n)]));
  let c0 = hex(base || color), c1 = hex(color), f = base ? 0 : 1, t0 = 0, run = false, live = false, seen = true, last = 0, touch = 0, lp = [.3, .3], want = [.3, .3], tm = 0, img = null, fed = 0, fy = 1, ct = 0, gh = 0, gg = 0, fall = null, was = 0, gaps = [], prev = 0;
  /** Карты уменьшаем под холст сами: тонкие волосы без этого рябят */
  const feed = s => { if (!img || Math.abs(s - fed) < .08) return; fed = s; img.forEach((m, i) => { let src = m; if (!i && s < .95) { let w = m.width, h = m.height, was = m; while (w > m.width * s * 1.01) { const nw = Math.max(Math.round(m.width * s / 2) * 2, Math.round(w / 4) * 2), nh = Math.round(m.height * nw / m.width), c = Object.assign(document.createElement('canvas'), { width: nw, height: nh }), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(was, 0, 0, nw, nh); was = c; w = nw; h = nh; } src = was; } gl.activeTexture(gl.TEXTURE0 + i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, src); }); };
  /** Холст не больше 0,8 млн точек: волосы тонкие, но слабому телефону этого хватает */
  const size = () => { const b = box.getBoundingClientRect(); if (!b.width) return; const k = Q.k * Math.min(devicePixelRatio || 1, 2, Math.sqrt(8e5 / (b.width * b.height || 1)) * (innerWidth > 700 ? 1.5 : 1)); if (Math.abs(cv.width - b.width * k) < 2 && Math.abs(cv.height - b.height * k) < 2) return; cv.width = Math.round(b.width * k); cv.height = Math.round(b.height * k); gl.viewport(0, 0, cv.width, cv.height); const w = Math.max(b.width, b.height / 1.5); fy = b.height / (w * 1.5); gl.uniform2f(U.fit, b.width / w, fy); feed(Math.min(1, w * k / 1100)); };
  /** Раз в 45 кадров или полторы секунды смотрим, сколько длится кадр. Медленно - уменьшаем холст. Не помогло, значит, дело не в нем (экономия заряда держит 30 кадров) - возвращаем как было. Совсем медленно - картинка вместо живых волос */
  const watch = now => {
    const d = now - was; was = now; if (Q.off || !seen || document.hidden || d > 400) { gaps = []; return; } gaps.push(d); if (gaps.length < 45 && (gaps.length < 10 || gaps.reduce((a, b) => a + b) < 1500)) return;
    const mid = gaps.sort((a, b) => a - b)[gaps.length >> 1]; gaps = []; const next = Q.k > .7 ? .7 : Q.k > .5 ? .5 : 0;
    if (mid < 24 || (mid < 45 && (Q.lock || !next))) { prev = 0; return; }
    if (prev && mid > prev * .88 && mid < 45) { Q.k = 1; Q.lock = true; prev = 0; } else if (next) { prev = mid; Q.k = next; } else { Q.off = true; Q.on.forEach(f => f.quit()); return; }
    Q.on.forEach(f => f.size());
  };
  const quit = () => { live = false; cv.classList.remove('on'); im.classList.remove('off'); onQuit?.(); };
  const frame = now => { if (!live) return; watch(now); if (!live) return; requestAnimationFrame(frame); const more = tick?.(now); if (!seen || document.hidden || (now - last < 30 && !run && !fall && !more)) return; const dt = Math.min(60, now - last); last = now; tm += dt / 1000;
    if (run) { f = Math.min(1, Math.max(0, (now - t0) / 1700)); if (f >= 1) run = false; }
    const u = fall ? Math.min(1, (now - fall.t) / 1250) : 1; if (u >= 1) fall = null;
    if (now - touch > 2600) want = [.42 + .34 * Math.sin(tm * .42), .34 + .22 * Math.sin(tm * .31 + 1)]; lp = lp.map((v, i) => v + (want[i] - v) * Math.min(1, dt * .006));
    gl.uniform2f(U.lp, ...lp); gl.uniform3fv(U.c0, c0); gl.uniform3fv(U.c1, c1); gl.uniform1f(U.f, f >= 1 ? 2 : ease(f)); gl.uniform1f(U.tm, tm); gl.uniform2f(U.ct, ct * fy, ct ? 1 : 0); gl.uniform1f(U.gh, gh * fy); gl.uniform1f(U.gg, gg); gl.uniform3f(U.fl, (fall?.a || 0) * fy, (fall?.b || 0) * fy, u);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); if (!cv.classList.contains('on')) { cv.classList.add('on'); setTimeout(() => im.classList.add('off'), 400); } };
  const look = e => { const b = box.getBoundingClientRect(); if (e.clientY > b.bottom) return; touch = performance.now(); const x = (e.clientX - b.left) / b.width; want = [flip?.() ? 1 - x : x, (e.clientY - b.top) / b.height * .75]; };
  box.addEventListener('pointermove', look); box.addEventListener('pointerdown', look);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); quit(); }); Q.on.add({ size, quit });
  return {
    get live() { return live; },
    /** Краска стекает от корней: старый цвет c0, новый c1, f - докуда дошла */
    paint(c, wait = 0) { const now = f >= 1 ? c1 : c0.map((v, k) => v + (c1[k] - v) * Math.min(1, f * 1.1)); c0 = now; c1 = hex(c); f = 0; t0 = performance.now() + wait; run = true; },
    /** y - докуда волосы, ghost - докуда бледный след прежней длины, hard - насколько он заметен */
    cut: (y, ghost = 1.2, hard = .08) => { ct = y; gh = ghost; gg = hard; }, drop: (a, b) => { fall = { a, b, t: performance.now() }; },
    start: () => maps().then(l => {
      img = l; l.forEach((m, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.uniform1i(gl.getUniformLocation(pr, 'AB'[i]), i); });
      size(); new ResizeObserver(size).observe(box); new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(box); if (Q.off) return quit(); live = true; if (base) { f = 0; run = true; t0 = performance.now() + 500; } requestAnimationFrame(frame);
    })
  };
}

const LINE = '<svg viewBox="0 0 48 48" width="30" height="30" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><g class="s1"><circle cx="37" cy="14" r="5.5"/><path d="M32 17 6 32"/></g><g class="s2"><circle cx="37" cy="34" r="5.500"/><path d="M32 31 6 16"/></g></svg>';
export default {
  hero: (o, ctx) => { const { cfg, items, T } = ctx, s0 = cfg.shades[0]; return `<div class="hrs" id="hrs"><picture>${`<img class="hrp" id="hrp" src="fx/${s0.id}.webp" srcset="fx/${s0.id}-m.webp 640w, fx/${s0.id}.webp 900w" sizes="(max-width:899px) 40vw, 900px" alt="Длинные волосы, оттенок ${esc(s0.name.toLowerCase())}" width="1100" height="1650" fetchpriority="high">`}</picture><canvas id="hrc" aria-hidden="true"></canvas></div>
<div class="hrt"><p class="kind">${esc(cfg.kind)}</p><h1>${esc(cfg.h1)}</h1><div class="hrw" role="group" aria-label="Оттенок">${cfg.shades.map((s, i) => `<button data-act="shade" data-i="${i}" aria-pressed="${!i}"><i style="--c:${s.dot || s.c}"></i><span>${esc(s.name)}</span></button>`).join('')}</div>
<p class="hrl" id="hrl" role="status">${cfg.shades.map((s, i) => { const it = (items.find(x => x.id === s.it) || items[0]); return `<span${i ? ' hidden' : ''}><b>${esc(it.name)}</b> ${from(it, T)}</span>`; }).join('')}</p>
<button class="btn" id="heroGo" data-act="shadeBook">Хочу такой цвет</button><p class="facts" id="hrf">${cfg.facts.map(x => `<span>${esc(`Цена за длину ${cfg.cut.stops[0].v.toLowerCase()}. ${s0.fact || x}`)}</span>`).join('')}</p></div>`; },

  /** Секция «длина»: волосы свисают из-под первого экрана, линия с ножницами отрезает лишнее, справа цены на эту длину */
  view: (ctx, o) => { const { cfg, items } = ctx, C = cfg.cut, s0 = cfg.shades[0], n = C.start, F = cfg.fields[C.field], list = C.items.map(id => items.find(i => i.id === id)).filter(i => i?.variants); if (!list.length) return ''; const v = (it, k) => it.variants.find(x => x[C.field] === C.stops[k].v) || it.variants[0];
    return `<section class="cut" id="${o.id || 'cut'}" aria-labelledby="cutT"><div class="cuh" id="cuh" style="--y:${C.stops[n].y}"><img class="hrp" id="cup" src="fx/${s0.id}.webp" srcset="fx/${s0.id}-m.webp 640w, fx/${s0.id}.webp 900w" sizes="(max-width:899px) 40vw, 900px" alt="" width="1100" height="1650" loading="lazy"><canvas id="cuc" aria-hidden="true"></canvas>
<div class="cus" role="group" aria-label="${esc(F.label)}">${C.stops.map((s, i) => `<button data-act="stop" data-i="${i}" aria-pressed="${i === n}" style="--s:${s.y}">${esc(s.v)}</button>`).join('')}</div><div class="cul" id="cul"><span>${LINE}</span></div></div>
<div class="cut1"><h2 id="cutT">${esc(C.title)}</h2><p class="cuq">${esc(C.text)}</p><p class="cun" role="status">Цены на длину <b id="cuN">${esc(C.stops[n].v.toLowerCase())}</b></p><ul class="cup1">${list.map(it => `<li><button data-act="cutBook" data-id="${esc(it.id)}"><span>${esc(it.name)}<small data-m>${mins(v(it, n).minutes)}</small></span><b data-p>${money(v(it, n).price)}</b><i>${I.right}</i></button></li>`).join('')}</ul></div></section>`; },

  init(app) {
    const $ = s => document.querySelector(s), box = $('#hrs'), im = $('#hrp'), S = app.cfg.shades; let cur = 0, job = null, own = false; if (!box) return;
    const still = () => { im.srcset = im.src = pic(S[cur].id); im.alt = `Длинные волосы, оттенок ${S[cur].name.toLowerCase()}`; };
    const main = strands({ box, cv: $('#hrc'), im, base: app.cfg.base, color: S[0].c, onQuit: still });
    /** Цена под кнопкой - за ту длину, которую человек выбрал ножницами. Пока не выбирал - за самую короткую */
    const fact = i => { $('#hrf').innerHTML = `<span>${esc(`Цена за длину ${(this.long?.v || app.cfg.cut.stops[0].v).toLowerCase()}. ${S[i].fact || app.cfg.facts[0]}`)}</span>`; };
    this.relong = () => { [...$('#hrl').children].forEach((e, k) => { const it = app.ctx.items.find(x => x.id === S[k].it), v = it?.variants?.find(x => x.len === this.long?.v); if (v) e.innerHTML = `<b>${esc(it.name)}</b> ${money(v.price)}`; }); fact(cur); };
    const say = i => { document.querySelectorAll('.hrw button').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); [...$('#hrl').children].forEach((e, k) => { e.hidden = k !== i; }); /* пока сайт сам показывает оттенки, кнопка не прыгает */ if (own) $('#heroGo').textContent = `Хочу ${S[i].to} цвет`; fact(i); $('#hero').style.setProperty('--hb', S[i].bg); };
    this.pick = i => { if (i === cur) { if (own) say(i); return; } cur = i; say(i); this.paint?.(S[i]); if (main?.live) main.paint(S[i].c); else still(); };
    this.cur = () => S[cur];
    const stop = () => { own = true; clearTimeout(job); job = null; }; addEventListener('pointerdown', stop, { once: true, passive: true, capture: true }); addEventListener('keydown', stop, { once: true });
    const ends = () => main?.cut(innerWidth < 900 && innerWidth < innerHeight ? 1 - .085 * Math.max(1, 1.18 * box.clientWidth / box.clientHeight) : 0, 0, 0); ends(); addEventListener('resize', ends, { passive: true });   // на телефоне видны концы волос: пряди разной длины, а не ровный край
    main?.start().then(() => { const show = n => { if (own) return; job = setTimeout(() => { if (own || scrollY > 200) return; this.pick(n % S.length); if (n < 2) show(n + 1); else job = setTimeout(() => this.pick(0), 3600); }, 3600); }; show(1); }, () => {});   // один раз показывает два оттенка и возвращается к первому
    this.scissors(app, $);
  },

  scissors(app, $) {
    const box = $('#cuh'), line = $('#cul'); if (!box) return; const C = app.cfg.cut, Y = C.stops.map(s => s.y), im = $('#cup'), key = C.field, items = app.ctx.items, FULL = 1.2;
    let at = C.start, y = Y[at], was = y, go = null, mine = false, id = null, moved = false;
    const place = v => { y = v; box.style.setProperty('--y', v.toFixed(4)); };
    /** Плавный ход линии. tick вызывает кадр волос, без WebGL линия просто переезжает */
    const tick = now => { if (!go) return false; const k = Math.min(1, Math.max(0, (now - go.t) / go.ms)); place(go.a + (go.b - go.a) * ease(k)); h.cut(y, 1.2, go.ghost ? .2 : .08); if (k >= 1) { const g = go; go = null; g.end?.(); } return true; };
    const still = () => { im.srcset = im.src = pic(this.cur().id); go = null; place(Y[at]); };
    let h = null, col; const wake = () => { col = this.cur().c; h = strands({ box, cv: $('#cuc'), im, color: col, tick, flip: () => innerWidth > innerHeight, onQuit: still }); return h?.start(); };
    const word = i => { at = i; box.querySelectorAll('.cus button').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); $('#cuN').textContent = C.stops[i].v.toLowerCase(); document.querySelectorAll('.cup1 button').forEach(b => { const it = items.find(x => String(x.id) === b.dataset.id), v = it.variants.find(x => x[key] === C.stops[i].v); if (!v) return; $('[data-p]') && (b.querySelector('[data-p]').textContent = money(v.price)); b.querySelector('[data-m]').textContent = mins(v.minutes); b.classList.remove('new'); void b.offsetWidth; b.classList.add('new'); }); };
    /** Режем: линия доезжает до отметки, все, что ниже, падает. Стало длиннее - волосы отрастают */
    const snip = (i, ms = 260) => { const b = Y[i], long = was; if (i !== at) word(i); const done = () => { h?.cut(b); if (long > b + .02) { h?.drop(b, Math.min(long, 1)); line.classList.remove('snip'); void line.offsetWidth; line.classList.add('snip'); } was = b; }; if (h?.live) go = { a: y, b, t: performance.now(), ms, ghost: long > b ? long : 0, end: done }; else { place(b); was = b; } };
    this.stop = i => { mine = true; go = null; snip(i, 420); wish(); };
    const wish = () => { this.long = C.stops[at]; this.relong?.(); app.wish({ [key]: C.stops[at].v }, `Цены на длину ${C.stops[at].v.toLowerCase()}`); };
    this.len = () => ({ [key]: C.stops[at].v });
    this.paint = s => { if (h?.live) h.paint(s.c); else { im.loading = 'eager'; im.srcset = im.src = pic(s.id); } };
    const near = v => Y.reduce((n, q, i) => Math.abs(q - v) < Math.abs(Y[n] - v) ? i : n, 0), pos = e => { const b = box.getBoundingClientRect(); return Math.min(.97, Math.max(.2, (e.clientY - b.top) / b.height)); };
    line.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); mine = true; moved = false; go = null; id = e.pointerId; line.setPointerCapture?.(id); line.classList.add('drag'); });
    line.addEventListener('pointermove', e => { if (e.pointerId !== id) return; moved = true; place(pos(e)); h?.cut(y, 1.2, was > y ? .2 : .08); if (y > was) was = y; const i = near(y); if (i !== at) word(i); });
    for (const t of ['pointerup', 'pointercancel']) line.addEventListener(t, e => { if (e.pointerId !== id) return; id = null; line.classList.remove('drag'); snip(near(y)); if (moved) wish(); });
    // второй холст включаем, только когда до ножниц почти долистали: слабому телефону два сразу тяжело
    new IntersectionObserver((l, o) => { if (!l[0].isIntersecting) return; o.disconnect(); wake()?.then(() => { if (!h.live) return; if (this.cur().c !== col) h.paint(this.cur().c); if (mine) { h.cut(y); was = y; return; }
      was = FULL; place(Y.at(-1)); h.cut(FULL);
      new IntersectionObserver((l, o) => { if (!l[0].isIntersecting) return; o.disconnect(); setTimeout(() => { if (mine) return; place(1); go = { a: 1, b: Y[C.start], t: performance.now(), ms: 1500, ghost: FULL, end: () => { h.cut(Y[C.start]); h.drop(Y[C.start], 1); was = Y[C.start]; line.classList.add('snip'); } }; }, 350); }, { threshold: .55 }).observe(box);
    }, () => {}); }, { rootMargin: '700px 0px' }).observe(box);
  },
  acts(app) { /* выбранный цвет идет в запись с любой кнопки, лишь бы услуга была про цвет */ const tag = () => app.tagFor?.(app.ctx.items.filter(i => [].concat(i.section).includes('color')).map(i => i.id), `Цвет с сайта: ${(this.cur?.() || app.cfg.shades[0]).name.toLowerCase()}`); return {
    shade: el => { this.pick(+el.dataset.i); tag(); }, stop: el => this.stop(+el.dataset.i),
    cutBook: el => { app.addService(app.cat.get(el.dataset.id) || app.ctx.items.find(i => i.id === el.dataset.id), this.len?.() || {}); },
    shadeBook: () => { const s = this.cur?.() || app.cfg.shades[0]; tag(); app.addService(app.cat.get(s.it) || app.cat.items[0], this.long ? this.len() : {}); }
  }; }
};
