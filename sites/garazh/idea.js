import { esc, money } from '../../base/ctx.js';
import { priceRange } from '../../base/core/variants.js';
import { slowNet } from '../../base/core/util.js';
/**
 * Идея сайта и его первый экран: колесо разбирается на детали. 37 кадров 3D-сцены (fx/d-*.webp для большого экрана, fx/m-*.webp для телефона),
 * палец или мышь по картинке двигает разборку, выбранный признак подсвечивает виноватую деталь: остальное сереет, деталь по маске fx/mask-<деталь>.webp остается цветной, и картинка приближается к ней.
 * Один раз колесо разбирается само. Уменьшение движения: сразу последний кадр, кнопки работают.
 */
const N = 36, pad = n => String(n).padStart(2, '0');
const priceOf = (it, T) => { const r = priceRange(it); return r ? `${T.from} ${money(r[0])}` : esc(T.noPrice); };
export default {
  hero: (o, ctx) => { const { cfg, items } = ctx, S = cfg.signs; return `<div class="hh"><p class="kind">${esc(cfg.kind)}</p><h1>${esc(cfg.h1)}</h1></div><div class="whs" id="whs"><picture><source media="(max-width:899px)" srcset="fx/m-00.webp"><img id="whp" src="fx/d-00.webp" alt="Колесо с тормозом, пружиной и амортизатором" width="1280" height="1074" fetchpriority="high"></picture><canvas id="whc" aria-hidden="true"></canvas><span class="tag3" id="whd" aria-hidden="true" hidden></span><label class="sr" for="whr">Разобрать колесо</label><input id="whr" type="range" min="0" max="${N}" value="0"></div>
<div class="wht">
<div class="whb" role="group" aria-label="Что беспокоит">${S.map((s, i) => `<button data-act="sign" data-i="${i}" aria-pressed="${!i}">${esc(s.label)}</button>`).join('')}</div>
<div class="whi" id="whi" role="status">${S.map((s, i) => { const it = items.find(x => x.id === s.item) || items[0]; return `<div${i ? ' class="no" inert' : ''}><p class="whn"><b>${esc(s.name)}</b><span>${priceOf(it, ctx.T)}</span><small>${esc(s.unit)}</small></p><p>${esc(s.text)}</p></div>`; }).join('')}</div>
<div class="whg"><button class="btn" id="heroGo" data-act="signGo">Записаться</button><button class="lnk" data-act="toCatalog">Все цены</button></div><p class="facts">${cfg.facts.map(x => `<span>${esc(x)}</span>`).join('')}</p></div>`; },
  init(app) {
    const $ = s => document.querySelector(s), box = $('#whs'), cv = $('#whc'), im = $('#whp'), rng = $('#whr'), dot = $('#whd'), S = app.cfg.signs, pins = app.cfg.pins; if (!box) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, k = innerWidth < 900 ? 'm' : 'd', F = [], M = {}, C = {}, B = {}, L = [], g = cv.getContext('2d');
    let said = false, pos = 0, goal = 0, sel = 0, glow = 0, raf = 0, V = { z: 1, x: 0, y: 0 }, mine = false, t = 0, from = 0, long = 0, bw = 0;
    const load = (n, src) => { const i = new Image(); i.src = src; return i.decode().then(() => i, () => null); }, frame = n => load(n, `fx/${n === N ? 'd' : k}-${pad(n)}.webp`).then(i => { F[n] = i; return i; });
    const near = p => { for (let d = 0; d <= N; d++) { if (F[p - d]) return F[p - d]; if (F[p + d]) return F[p + d]; } };
    let R = 1; const size = () => { const W = box.clientWidth, H = box.clientHeight; if (!W) return; R = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1.7e6 / (W * H))); const w = Math.round(W * R), h = Math.round(H * R); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };
    /** Где в рамке стоит сама картинка: она вписана целиком, на телефоне прижата к низу */
    const spot = () => { const W = box.clientWidth, H = box.clientHeight, s = Math.min(W / 1280, H / 1074), w = 1280 * s, h = 1074 * s; return { x: (W - w) / 2, y: (H - h) * (k === 'm' ? 1 : .62), w, h, W, H }; };
    /** Куда смотрим: собрано - все целиком, выбран признак - его деталь крупно и посередине рамки */
    const mid = k === 'm' ? [.47, .55] : [.5, .53];
    const aim = () => { const n = S[sel].part, p = app.cfg.look?.[n] || pins[n], z = pos >= N && goal === N ? app.cfg.zoom[n] || 1 : 1, o = spot(); return z > 1 ? { z, x: (mid[0] * o.W - o.x) / o.w - p[0] * z, y: (mid[1] * o.H - o.y) / o.h - p[1] * z } : { z: 1, x: 0, y: 0 }; };
    const at = p => { const o = spot(); return [o.x + (V.x + p[0] * V.z) * o.w, o.y + (V.y + p[1] * V.z) * o.h]; };
    const layer = (f, fn) => { const c = document.createElement('canvas'); c.width = f.naturalWidth; c.height = f.naturalHeight; fn(c.getContext('2d'), c.width, c.height); return c; };
    /** Серая копия последнего кадра и цветная деталь. Держим в памяти три последние детали, больше телефону тяжело. Стальную деталь красим рыжим, рыжая остается как есть */
    const grey = f => C.grey ||= layer(f, (x, w, h) => { x.drawImage(f, 0, 0, w, h); x.globalCompositeOperation = 'saturation'; x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; x.globalAlpha = .42; x.fillStyle = '#d6dbde'; x.fillRect(0, 0, w, h); x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; x.drawImage(f, 0, 0, w, h); });
    /** Где на маске сама деталь: красим только этот кусок, а не весь кадр */
    const spotOf = n => { if (B[n]) return B[n]; const c = document.createElement('canvas'), W = c.width = 160, H = c.height = 134, x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(M[n], 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data; let l = W, t = H, r = 0, b = 0; for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) if (d[(y * W + i) * 4 + 3] > 8) { l = Math.min(l, i); r = Math.max(r, i + 1); t = Math.min(t, y); b = Math.max(b, y + 1); } l = Math.max(0, l - 1); t = Math.max(0, t - 1); return B[n] = { x: l / W, y: t / H, w: (Math.min(W, r + 1) - l) / W, h: (Math.min(H, b + 1) - t) / H }; };
    const lit = (f, n) => { const old = L.find(l => l.n === n); if (old) return old; const b = spotOf(n), W = f.naturalWidth, H = f.naturalHeight, c = document.createElement('canvas'), x = c.getContext('2d'), w = c.width = Math.round(b.w * W), h = c.height = Math.round(b.h * H), put = i => x.drawImage(i, -b.x * W, -b.y * H, W, H), a = app.cfg.tint[n]; put(f);
      if (a === 0) { x.globalCompositeOperation = 'saturation'; x.fillStyle = '#888'; x.fillRect(0, 0, w, h); }   // колесо и так без цвета: убираем красный отсвет соседних деталей
      if (a) for (const [how, k, color] of [['color', a, '#ff4a12'], ['screen', .3, '#ff5a2a'], ['overlay', .55, '#ff5a2a']]) { x.globalCompositeOperation = how; x.globalAlpha = k; x.fillStyle = color; x.fillRect(0, 0, w, h); }
      x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; put(M[n]); const o = { n, c, b }; L.push(o); if (L.length > 3) L.shift(); return o; };
    /** Кадр, а в разобранном виде серое все и поверх в полном цвете одна деталь. К краям рамки серое сходит на нет: взгляд остается на детали */
    const paint = () => { const f = near(Math.round(pos)); if (!f) return; const o = spot(), w = 1280, h = 1074, n = S[sel].part, q = pos > N - .5 && M[n] && F[N] ? glow : 0; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); const put = () => g.setTransform(V.z * o.w * R / w, 0, 0, V.z * o.h * R / h, (o.x + V.x * o.w) * R, (o.y + V.y * o.h) * R); put(); g.imageSmoothingQuality = 'high';
      if (q) g.drawImage(grey(F[N]), 0, 0, w, h); if (q < 1) { g.globalAlpha = 1 - q; g.drawImage(f, 0, 0, w, h); }
      const p = at(pins[n]), T = S[sel]; if (q) { g.globalAlpha = q; g.setTransform(o.W * .64 * R, 0, 0, o.H * .62 * R, p[0] * R, p[1] * R); g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; const v = g.createRadialGradient(0, 0, .3, 0, 0, 1), a = 1 - q; [[0, 1], [.35, .86], [.7, .32], [1, 0]].forEach(([t, k]) => v.addColorStop(t, `rgba(0,0,0,${k + (1 - k) * a})`)); g.fillStyle = v; g.fillRect(-9, -9, 18, 18); g.globalCompositeOperation = 'source-over'; put(); g.globalAlpha = q; const D = lit(F[N], n); g.drawImage(D.c, D.b.x * w, D.b.y * h, D.b.w * w, D.b.h * h); } g.globalAlpha = 1;
      dot.hidden = q < .6 || V.z < 1.05; if (dot.textContent !== T.tag) dot.textContent = T.tag; dot.style.left = p[0] + 'px'; dot.style.top = p[1] + 'px'; rng.value = Math.round(pos); if (!cv.classList.contains('on')) { cv.classList.add('on'); im.classList.add('off'); } };
    const step = now => { const a = Math.min(1, (now - t) / (long || 1)); pos = from + (goal - from) * (a < .5 ? 4 * a ** 3 : 1 - (-2 * a + 2) ** 3 / 2); if (a >= 1) pos = goal; const on = pos >= N && goal === N; glow += ((on ? 1 : 0) - glow) * .14; if (Math.abs(glow - (on ? 1 : 0)) < .01) glow = on ? 1 : 0; const T = aim(), e = calm ? 1 : .11; let far = 0; for (const k in T) { V[k] += (T[k] - V[k]) * e; far = Math.max(far, Math.abs(T[k] - V[k])); } if (far < .0008) Object.assign(V, T); paint(); raf = a < 1 || (glow > 0 && glow < 1) || far >= .0008 ? requestAnimationFrame(step) : 0; };
    const run = (to, ms) => { goal = to; from = pos; t = performance.now(); long = calm ? 1 : ms; if (!raf) raf = requestAnimationFrame(step); };
    /** Что выбрали: признак, деталь, текст. Если колесо еще собрано, сначала разбираем */
    this.pick = i => { mine = said = true; sel = i; this.tell(); document.querySelectorAll('.whb button').forEach((b, n) => { b.setAttribute('aria-pressed', n === i); if (n === i) { const r = b.parentElement; r.scrollTo?.({ left: b.offsetLeft - r.clientWidth / 2 + b.offsetWidth / 2, behavior: calm ? 'auto' : 'smooth' }); } }); [...$('#whi').children].forEach((e, n) => { e.classList.toggle('no', n !== i); e.inert = n !== i; }); glow = pos >= N ? .25 : 0; run(N, pos >= N ? 1 : 900); };
    this.cur = () => S[sel]; this.said = () => said;
    /** Признак сразу стоит в заявке, с какой бы кнопки ее ни открыли. Выбрали другой - меняется */
    this.tell = () => { const s = S[sel], it = app.ctx.items.find(x => x.id === s.item); app.tell({ what: s.label }, it && app.ctx.t('seenAt', { name: it.name.toLowerCase(), sum: priceOf(it, app.ctx.T) })); };
    /** Крупный последний кадр догружаем в конце: вблизи деталь остается резкой */
    const sharp = () => load(0, 'fx/big.webp').then(i => { if (!i) return; F[N] = i; C.grey = null; L.length = 0; if (!raf) paint(); });
    const ready = Promise.all([frame(N), frame(0), ...S.map(s => load(0, `fx/mask-${s.part}.webp`).then(m => { M[s.part] = m; }))]);
    if (calm) { ready.then(() => { size(); pos = goal = N; glow = 1; Object.assign(V, aim()); paint(); sharp(); }); } else {
      const rest = d => Promise.all(Array.from({ length: N }, (_, n) => n).filter(n => n % d === 0 && !F[n]).map(frame));
      // медленный интернет: разбираем по каждому шестому кадру, остальное не качаем
      const go = () => { size(); setTimeout(() => { if (!mine && scrollY < 200) run(N, 2300); }, 350); };
      ready.then(() => { if (slowNet()) return rest(6).then(go); return rest(4).then(() => rest(2)).then(() => { go(); return rest(1); }).then(sharp); });
    }
    // палец вбок разбирает и собирает, короткое касание выбирает ближайшую деталь
    let id = null, x0 = 0, p0 = 0, moved = false;
    box.addEventListener('pointerdown', e => { if (e.button) return; id = e.pointerId; x0 = e.clientX; p0 = pos; moved = false; bw = box.clientWidth; });
    box.addEventListener('pointermove', e => { if (e.pointerId !== id || !F[2]) return; const d = e.clientX - x0; if (!moved && Math.abs(d) < 8) return; if (!moved) { moved = mine = true; box.setPointerCapture?.(id); box.classList.add('drag'); } cancelAnimationFrame(raf); raf = 0; goal = pos = Math.max(0, Math.min(N, p0 - d / bw * N * 1.5)); glow = 0; for (const k in V) V[k] += ((k === 'z' ? 1 : 0) - V[k]) * .25; paint(); });
    const end = e => { if (e.pointerId !== id) return; id = null; box.classList.remove('drag'); if (moved) { run(pos > N * .45 ? N : 0, 500); return; } if (e.type !== 'pointerup') return; const b = box.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; if (pos < N) return this.pick(sel); const n = S.map((s, i) => { const p = at(pins[s.part]); return [Math.hypot(p[0] - x, p[1] - y), i]; }).sort((a, b) => a[0] - b[0])[0]; if (n[0] < box.clientWidth * .2) this.pick(n[1]); };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    addEventListener('resize', () => { size(); Object.assign(V, aim()); paint(); });
    rng.addEventListener('input', () => { mine = true; cancelAnimationFrame(raf); raf = 0; goal = pos = +rng.value; glow = 0; run(pos, 1); });
  },
  acts(app) { return {
    sign: el => this.pick(+el.dataset.i),
    signGo: () => { this.tell?.(); app.goTo('inquiry'); }   // нажал под подсвеченным признаком - значит, про него
  }; }
};
