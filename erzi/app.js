(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const WA = 'https://wa.me/79676050606';
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const wa = list => {
  const t = list.length > 1 ? list.slice(0, -1).join(', ') + ' и ' + list.at(-1) : list[0];
  return t ? `Здравствуйте! Хочу записаться на ${t}.` : 'Здравствуйте! Хочу записаться.';
};

// Кнопки записи: WhatsApp открывается с готовым текстом
const chips = $('#chips');
$$('.card').forEach(c => {
  const s = c.dataset.s, name = $('h3', c).textContent, b = $('.btn', c);
  b.href = WA + '?text=' + encodeURIComponent(wa([s])); b.target = '_blank'; b.rel = 'noopener';
  b.setAttribute('aria-label', 'Записаться: ' + name);
  const l = document.createElement('label'), i = document.createElement('input'), t = document.createElement('span');
  i.type = 'checkbox'; i.value = s; t.textContent = name; l.append(i, t); chips.append(l);
});
const sync = () => {
  const m = wa($$('input:checked', chips).map(i => i.value));
  $('#msg').textContent = m; $('#go').href = WA + '?text=' + encodeURIComponent(m);
};
chips.addEventListener('change', sync); sync();

// До и после
$$('.ba').forEach(f => {
  const n = f.dataset.a, cap = $('figcaption', f).textContent, im = document.createElement('div');
  im.className = 'im';
  im.innerHTML = `<img src="img/${n}.webp" loading="lazy" alt="${cap}: после" draggable="false"><img class="b4" src="img/${n}0.webp" loading="lazy" alt="${cap}: до" draggable="false"><span class="l">До</span><span class="r">После</span><i></i><input type="range" min="0" max="100" value="50" aria-label="${cap}: сравнить до и после">`;
  f.prepend(im);
  const r = $('input', im), set = v => { v = Math.max(0, Math.min(100, v)); f.style.setProperty('--x', v + '%'); r.value = v; };
  let touched = false;
  const move = e => { const b = im.getBoundingClientRect(); set((e.clientX - b.left) / b.width * 100); };
  im.addEventListener('pointerdown', e => { touched = true; im.setPointerCapture(e.pointerId); move(e); });
  im.addEventListener('pointermove', e => { if (im.hasPointerCapture(e.pointerId)) move(e); });
  r.addEventListener('input', () => { touched = true; set(+r.value); });
  f.reveal = () => { // один раз показывает, что линия двигается
    if (calm) return;
    const t0 = performance.now();
    const go = t => { if (touched) return; const k = Math.min(1, (t - t0) / 2200), e = 1 - (1 - k) ** 3; set(96 - 46 * e); if (k < 1) requestAnimationFrame(go); };
    requestAnimationFrame(go);
  };
});

// Свет включается при прокрутке
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { io.unobserve(e.target); e.target.classList.add('lit'); e.target.reveal?.(); }
}), { threshold: .22 });
$$('.card,.ba').forEach(e => io.observe(e));
new IntersectionObserver(([e]) => $('#bar').classList.toggle('up', !e.isIntersecting), { threshold: .35 }).observe($('#hero'));
$$('.why li').forEach(l => l.addEventListener('pointermove', e => {
  const b = l.getBoundingClientRect(); l.style.setProperty('--mx', e.clientX - b.left + 'px'); l.style.setProperty('--my', e.clientY - b.top + 'px');
}));

// Первый экран: 9 рядов ламп, каждый ряд света хранится отдельной картинкой
const hero = $('#hero'), cv = $('#light'), poster = $('#poster'), N = 9;
const pm = matchMedia('(max-aspect-ratio:1/1)');
const plain = () => { cv.classList.remove('on'); const p = poster.parentNode; p.querySelector('source').srcset = 'img/hm-full.jpg'; poster.src = 'img/hd-full.jpg'; };
const gl = calm ? null : cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
if (!gl || gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) < N + 1) { plain(); return; }
cv.addEventListener('webglcontextlost', plain);

const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
const pr = gl.createProgram();
gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x,-p.y)*.5+.5;gl_Position=vec4(p,0,1);}'));
let sum = ''; for (let i = 0; i < N; i++) sum += `s=texture2D(t${i + 1},u).r;c+=s*s*4.*w[${i}]*vec3(.98,1.,.99);`;
gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 u;uniform float w[${N}];uniform sampler2D ${Array.from({ length: N + 1 }, (_, i) => 't' + i)};
void main(){vec3 c=texture2D(t0,u).rgb;c=c*c*4.;float s;${sum}c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));
c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/160.;gl_FragColor=vec4(c,1.);}`));
gl.linkProgram(pr);
if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { plain(); return; }
gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p');
const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
const W = gl.getUniformLocation(pr, 'w'), tex = Array.from({ length: N + 1 }, (_, i) => { gl.uniform1i(gl.getUniformLocation(pr, 't' + i), i); return gl.createTexture(); });

const w = new Float32Array(N);
let ready = false, t0 = 0, px = -1, last = 0, seen = true, job = 0;
const load = async () => {
  const id = ++job, k = pm.matches ? 'hm' : 'hd';
  try {
    const im = await Promise.all(tex.map(async (_, i) => { const m = new Image(); m.src = `img/${k}-${i}.webp`; await m.decode(); return m; }));
    if (id !== job) return;
    cv.width = im[0].naturalWidth; cv.height = im[0].naturalHeight; gl.viewport(0, 0, cv.width, cv.height);
    im.forEach((m, i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, m);
      for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    });
    if (!ready) { ready = true; t0 = performance.now(); requestAnimationFrame(frame); }
  } catch { plain(); }
};
const flick = k => k < 0 ? 0 : k < .06 ? 1.2 : k < .13 ? .1 : k < .18 ? .7 : k < .25 ? .2 : 1 + .5 * Math.exp(-(k - .25) * 5);
const frame = t => {
  requestAnimationFrame(frame);
  if (!seen || document.hidden) return;
  const a = (t - t0) / 1000;
  for (let i = 0; i < N; i++) {
    let g;
    if (a < 3.2) g = flick(a - .25 - i * .17), w[i] = g; // лампы загораются от багажника к капоту
    else {
      const on = px >= 0 && t - last < 3500;
      const c = on ? (1 - px) * (N + 1) - 1 : (N / 2 - .5) + Math.sin((a - 3.2) * .5) * 5.5;
      const q = Math.exp(-((i - c) ** 2) / (on ? 2.2 : 5));
      g = on ? .1 + 1.75 * q : .5 + .85 * q;
      w[i] += (g - w[i]) * .09;
    }
  }
  gl.uniform1fv(W, w); gl.drawArrays(gl.TRIANGLES, 0, 3); cv.classList.add('on');
};
hero.addEventListener('pointermove', e => { px = e.clientX / innerWidth; last = performance.now(); if (last - t0 > 5000) $('.hint').classList.add('off'); });
hero.addEventListener('pointerdown', e => { px = e.clientX / innerWidth; last = performance.now(); });
new IntersectionObserver(([e]) => seen = e.isIntersecting).observe(hero);
pm.addEventListener('change', load);
load();
})();
