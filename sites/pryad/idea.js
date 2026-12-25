import { esc, money } from '../../base/ctx.js';
/**
 * Идея сайта и его первый экран: примерка оттенка. Волосы посчитаны заранее (направление, тени и доля длины каждой пряди лежат в fx/a.webp и fx/b.webp),
 * а цвет, блик и движение считает браузер: краска стекает от корней, блик идет за пальцем или мышью.
 * Нет WebGL или включено уменьшение движения - готовые картинки fx/<оттенок>.webp, все кнопки работают.
 */
const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x,-p.y)*.5+.5;gl_Position=vec4(p,0,1);}';
const FS = `precision highp float;varying vec2 v;uniform sampler2D A,B;uniform vec2 lp,fit;uniform vec3 c0,c1;uniform float f,tm;
vec3 lin(vec3 c){return c*c;}
void main(){vec2 q=vec2(1.-(1.-v.x)*fit.x,v.y*fit.y);float k=smoothstep(.05,1.,q.y);q.x+=k*(.010*sin(tm*.9-q.y*4.2)+.004*sin(tm*1.7+q.y*9.));q.y+=k*.003*sin(tm*1.1+q.x*5.);
if(q.x<.006)discard;q=min(q*vec2(.985,1.),vec2(.999));q.y=max(q.y,0.);
float al=texture2D(A,vec2(.5+q.x*.5,q.y)).r,d=texture2D(A,vec2(q.x*.5,q.y)).r;if(al<.01)discard;
float x=clamp(q.x,.003,.997);float tx=texture2D(B,vec2(x/3.,q.y)).r*2.-1.,tz=(texture2D(B,vec2((x+1.)/3.,q.y)).r-.5)/1.25,t=texture2D(B,vec2((x+2.)/3.,q.y)).r;
vec3 L=normalize(vec3(lp.x-q.x,(q.y-lp.y)*1.5,.62)),T=normalize(vec3(tx,-sqrt(max(0.,1.-tx*tx-tz*tz)),tz));
float sl=dot(T,L),cl=sqrt(max(0.,1.-sl*sl)),j=(d-.35)*.16,h=(asin(clamp(sl,-1.,1.))+asin(clamp(T.z,-1.,1.)))*.5;
float R=exp(-pow((h+.06+j*3.4)/.11,2.)),R2=exp(-pow((h-.06+j*2.0)/.30,2.)),g=.55+.9*smoothstep(.12,.62,d);
float n=sin(q.x*31.+sin(q.y*7.)*2.)*.5+.25*sin(q.x*83.)+(d-.35)*1.3,fr=f*1.5-.22+.045*n,mx=smoothstep(fr+.015,fr-.015,t),wet=exp(-pow((t-fr+.02)/.035,2.))*step(.001,f)*step(f,.999);
vec3 c=mix(lin(c0),lin(c1),mx),s=max(c,vec3(.002));float dd=pow(d,1.15)*2.2;
vec3 tn=s/max(s.r,max(s.g,s.b));vec3 o=c*dd*(.22+.95*cl*(.45+.55*max(0.,L.z)))+pow(s,vec3(.8))*R2*dd*.40+mix(vec3(1.,.97,.93),pow(tn,vec3(.85)),.72)*R*g*pow(d,1.3)*(.07+.24*sqrt(max(s.r,max(s.g,s.b))))+vec3(1.,.95,.87)*exp(-pow((h+.05+j*3.8)/.034,2.))*pow(d,2.4)*.36;
o+=mix(vec3(1.),tn,.35)*wet*d*.55;float l=max(o.r,max(o.g,o.b)),m=l*(2.51*l+.03)/(l*(2.43*l+.59)+.14);o=mix(o*m/max(l,.0001),vec3(m),smoothstep(.6,1.6,l)*.32);o=pow(clamp(o,0.,1.),vec3(1./2.2));gl_FragColor=vec4(o*al,al);}`;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const from = (it, T) => { const p = it.variants ? Math.min(...it.variants.map(v => v.price)) : it.price; return `${T.from} ${money(p)}`; };
export default {
  hero: (o, ctx) => { const { cfg, items, T } = ctx, s0 = cfg.shades[0]; return `<div class="hrs" id="hrs"><picture>${`<img class="hrp" id="hrp" src="fx/${s0.id}.webp" alt="Длинные волосы, оттенок ${esc(s0.name.toLowerCase())}" width="1100" height="1650" fetchpriority="high">`}</picture><canvas id="hrc" aria-hidden="true"></canvas></div>
<div class="hrt"><p class="kind">${esc(cfg.kind)}</p><h1>${esc(cfg.h1)}</h1><div class="hrw" role="group" aria-label="Оттенок">${cfg.shades.map((s, i) => `<button data-act="shade" data-i="${i}" aria-pressed="${!i}"><i style="--c:${s.dot || s.c}"></i><span>${esc(s.name)}</span></button>`).join('')}</div>
<p class="hrl" id="hrl" role="status">${cfg.shades.map((s, i) => { const it = (items.find(x => x.id === s.it) || items[0]); return `<span${i ? ' hidden' : ''}><b>${esc(it.name)}</b> ${from(it, T)}</span>`; }).join('')}</p>
<button class="btn" id="heroGo" data-act="shadeBook">Хочу ${esc(s0.to)} цвет</button><p class="facts">${cfg.facts.map(x => `<span>${esc(x)}</span>`).join('')}</p></div>`; },
  init(app) {
    const $ = s => document.querySelector(s), box = $('#hrs'), cv = $('#hrc'), im = $('#hrp'), S = app.cfg.shades; if (!box) return;
    let cur = 0, c0 = hex(app.cfg.base), c1 = hex(S[0].c), f = 1, t0 = 0, run = false, live = false, seen = true, last = 0, touch = 0, lp = [.3, .3], want = [.3, .3], job = null, tm = 0;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, gl = calm ? null : cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' }), hi = gl?.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision > 0;
    const say = i => { document.querySelectorAll('.hrw button').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); [...$('#hrl').children].forEach((e, k) => { e.hidden = k !== i; }); $('#heroGo').textContent = `Хочу ${S[i].to} цвет`; document.querySelector('#hero').style.setProperty('--hb', S[i].bg); };
    /** Краска стекает от корней: старый цвет c0, новый c1, f - докуда дошла */
    this.pick = (i, slow) => { if (i === cur && f >= 1 && run) return; const now = f >= 1 ? c1 : c0.map((v, k) => v + (c1[k] - v) * Math.min(1, f * 1.1)); cur = i; say(i); if (live) { c0 = now; c1 = hex(S[i].c); f = 0; t0 = performance.now() + (slow || 0); run = true; } else { im.src = `fx/${S[i].id}.webp`; im.alt = `Длинные волосы, оттенок ${S[i].name.toLowerCase()}`; } };
    this.cur = () => S[cur];
    const stop = () => { clearTimeout(job); job = null; }; addEventListener('pointerdown', stop, { once: true, passive: true, capture: true }); addEventListener('keydown', stop, { once: true });
    if (!gl || !hi) return;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return; gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const at = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const U = Object.fromEntries(['lp', 'fit', 'c0', 'c1', 'f', 'tm'].map(n => [n, gl.getUniformLocation(pr, n)]));
    /** Карты уменьшаем под холст сами: тонкие волосы без этого рябят */
    let maps = null, fed = 0; const feed = s => { if (!maps || Math.abs(s - fed) < .08) return; fed = s; maps.forEach((m, i) => { let src = m; if (!i && s < .95) { let w = m.width, h = m.height, was = m; while (w > m.width * s * 1.01) { const nw = Math.max(Math.round(m.width * s / 2) * 2, Math.round(w / 4) * 2), nh = Math.round(m.height * nw / m.width), c = Object.assign(document.createElement('canvas'), { width: nw, height: nh }), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(was, 0, 0, nw, nh); was = c; w = nw; h = nh; } src = was; } gl.activeTexture(gl.TEXTURE0 + i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, src); }); };
    /** Холст не больше 0,8 млн точек: волосы тонкие, но слабому телефону этого хватает */
    const size = () => { const b = box.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(8e5 / (b.width * b.height || 1)) * (b.width > 700 ? 1.5 : 1)); if (Math.abs(cv.width - b.width * k) < 2 && Math.abs(cv.height - b.height * k) < 2) return; cv.width = Math.round(b.width * k); cv.height = Math.round(b.height * k); gl.viewport(0, 0, cv.width, cv.height); const w = Math.max(b.width, b.height / 1.5); gl.uniform2f(U.fit, b.width / w, b.height / (w * 1.5)); feed(Math.min(1, w * k / 1100)); };
    const frame = now => { if (!live) return; requestAnimationFrame(frame); if (!seen || document.hidden || (now - last < 30 && !run)) return; const dt = Math.min(60, now - last); last = now; tm += dt / 1000;
      if (run) { f = Math.min(1, Math.max(0, (now - t0) / 1700)); if (f >= 1) run = false; }
      if (now - touch > 2600) want = [.42 + .34 * Math.sin(tm * .42), .34 + .22 * Math.sin(tm * .31 + 1)]; lp = lp.map((v, i) => v + (want[i] - v) * Math.min(1, dt * .006));
      gl.uniform2f(U.lp, ...lp); gl.uniform3fv(U.c0, c0); gl.uniform3fv(U.c1, c1); gl.uniform1f(U.f, f >= 1 ? 2 : f * f * (3 - 2 * f)); gl.uniform1f(U.tm, tm); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); if (!cv.classList.contains('on')) { cv.classList.add('on'); setTimeout(() => im.classList.add('off'), 400); } };
    const look = e => { const b = box.getBoundingClientRect(); if (e.clientY > b.bottom) return; touch = performance.now(); want = [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height * .75]; };
    box.addEventListener('pointermove', look); box.addEventListener('pointerdown', look);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); live = false; cv.classList.remove('on'); im.classList.remove('off'); });
    Promise.all(['a', 'b'].map(async n => { const m = new Image(); m.src = `fx/${n}.webp`; await m.decode(); return m; })).then(l => {
      maps = l; l.forEach((m, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.uniform1i(gl.getUniformLocation(pr, 'AB'[i]), i); });
      size(); new ResizeObserver(size).observe(box); new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(box); live = true; c0 = hex(app.cfg.base); c1 = hex(S[0].c); f = 0; run = true; t0 = performance.now() + 500; requestAnimationFrame(frame);
      const show = n => { job = setTimeout(() => { if (scrollY > 200) return; this.pick(n % S.length); if (n < 3) show(n + 1); else job = setTimeout(() => this.pick(0), 3600); }, 3600); }; show(1);   // один раз показывает три оттенка и возвращается к первому
    }).catch(() => {});
  },
  acts(app) { return {
    shade: el => this.pick(+el.dataset.i),
    shadeBook: () => { const s = this.cur?.() || app.cfg.shades[0]; app.addService(app.cat.get(s.it) || app.cat.items[0], {}, `Хочу ${s.to} оттенок`); }
  }; }
};
