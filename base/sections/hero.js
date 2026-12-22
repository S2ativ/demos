import { esc, raw, I, longest } from '../ctx.js';
import { $, $$, calm, picture } from '../core/ui.js';
import { clamp } from '../core/util.js';
import { createScene, WIDE } from '../core/scene.js';
/**
 * Первый экран с живой сценой. Не знает, что показывает: погода, цвета, комплектации, до и после - это просто кадры.
 * kind: full - фото на весь экран, текст слева; split - текст и фото рядом, на телефоне текст сверху; poster - вещь в темноте или на своем фоне, снимок без края переходит в цвет сайта (theme.css: --stage).
 * kind: idea - без сцены и света: первый экран рисует своя идея сайта (idea.js, функция hero). Для слабых фото: они стоят как есть, держат экран цвет, шрифт и польза. Главная кнопка внутри с id="heroGo".
 * control: scale - шкала с отметкой; names - названия; swatch - цвета; line - одна линия между двумя кадрами (до и после).
 * scenes: [{ photo, label, say, go, match, what, color, snow, rain, fog, sun, veil, pane, lamp }]
 *   label - подпись на кнопке, say - то же для чтения вслух, go - текст главной кнопки, match - что показать первым в каталоге { поле: значение }, what - как это назвать («на -8°»).
 */
export function view(ctx, o) {
  if (o.kind === 'idea') return `<section class="hero hero-idea" id="hero" data-kind="idea" data-ctl="idea" aria-label="${raw(ctx.cfg.h1)}">${ctx.add('hero', o)}</section>`;
  const { cfg, photos } = ctx, kind = o.kind || 'full', ctl = o.control || 'names', S = cfg.scenes, N = S.length, cur = cfg.start || 0, f = S[cur].photo, step = 8;
  const src = k => photos[k].sizes.map(x => `img/${k}-${x}.webp ${x}w`).join(', '), big = photos[f + '-d'], at = k => (photos[k].at || [.5, .5]).map(v => v * 100 + '%').join(' ');
  const btn = (s, i) => `<button data-act="scene" data-i="${i}" aria-pressed="${ctl !== 'line' && i === cur}" aria-label="${raw(s.say || s.label)}"${s.color ? ` style="--c:${s.color}"` : ''}>${ctl === 'scale' || o.thumbs ? picture(photos, s.photo + '-t', { sizes: '72px', eager: true }).replace(' fetchpriority="high"', '') : ''}${ctl === 'swatch' ? '<i></i>' : ''}<span>${esc(s.label)}</span></button>`;
  const ctrl = N < 2 ? '' : `<div class="ctl ctl-${ctl}" id="ctl" role="group" aria-label="${esc(cfg.scenesLabel || cfg.h1)}" style="--at:${(cur + .5) / N * 100}%;--n:${N}">${S.map(btn).join('')}${ctl === 'scale' ? `<div class="ticks" aria-hidden="true">${Array.from({ length: (N - 1) * step + 1 }, (_, i) => `<i style="left:${(i / step + .5) / N * 100}%"${i % step ? '' : ' class="m"'}></i>`).join('')}</div><div class="pin" aria-hidden="true"></div>` : ''}</div>`;
  return `<section class="hero hero-${kind}${cfg.dark ? ' dark' : ''}" id="hero" data-kind="${kind}" data-ctl="${ctl}" aria-label="${raw(cfg.h1)}">
<div class="stage" id="stage"><picture><source media="${WIDE[kind]}" srcset="${src(f + '-d')}" sizes="100vw"><img class="poster" src="img/${f}-m-${photos[f + '-m'].sizes[0]}.webp" srcset="${src(f + '-m')}" sizes="100vw" alt="${raw(cfg.alt)}" fetchpriority="high" width="${big.w}" height="${big.h}" style="object-position:${at(f + '-m')}"></picture>
<div class="flat" aria-hidden="true"></div><canvas aria-hidden="true"></canvas><div class="edge" id="edge" aria-hidden="true"><i>${I.drag}</i></div></div>
<div class="desk"><h1 style="--lw:${longest(cfg.h1)}">${esc(cfg.h1)}</h1>${o.text ? `<p class="lead">${esc(o.text)}</p>` : ''}
<div class="act">${ctrl}<a class="btn" href="#catalog" data-act="heroGo" id="heroGo">${esc(S[cur].go || ctx.T.toCatalog)}</a></div>
${cfg.facts.length ? `<p class="facts">${cfg.facts.map(x => `<span>${esc(x)}</span>`).join('')}</p>` : ''}<p class="sr" role="status" id="heroSay"></p></div></section>`;
}

export const acts = app => ({
  scene: el => app.hero.go(+el.dataset.i, true),
  heroGo: () => { const s = app.hero.now; if (s.match) { app.ctx.scene = s; app.draw(false); } app.toCatalog(); }
});

export function init(app) {
  if ($('#hero').dataset.kind === 'idea') { app.hero = { go() {}, stop() {}, now: {} }; return; }
  const { cfg, photos } = app.ctx, root = $('#hero'), stage = $('#stage'), ctl = $('#ctl'), edge = $('#edge'), S = cfg.scenes, N = S.length, kind = root.dataset.kind, scale = root.dataset.ctl === 'scale', line = root.dataset.ctl === 'line' && N === 2;
  const land = cfg.land ?? cfg.start ?? 0; let cur = calm() ? land : cfg.start || 0, raf = 0, busy = false, X0 = .5, turn = 0;   // turn: кто последний начал движение, тот и ведет линию
  const view = createScene({ stage, photos, scenes: S, tint: cfg.tint, wide: WIDE[kind], aim: kind === 'split' ? .5 : kind === 'poster' ? .72 : .66, wake: cfg.wake });

  const pin = p => { ctl?.style.setProperty('--at', (p + .5) / N * 100 + '%'); if (!line) { const k = Math.round(p); $$('[data-act="scene"]').forEach((b, i) => b.setAttribute('aria-pressed', i === k)); } };
  /** Сцены a (слева) и b (справа), линия на x */
  function wipe(a, b, x, p) { edge.style.transform = `translate3d(${x * stage.clientWidth}px,0,0)`; edge.classList.toggle('on', x > .001 && x < .999); view.set({ a, b, x }); pin(p); }
  const rest = () => { if (line) return wipe(0, 1, X0, 1 - X0); view.set({ a: cur, b: cur, x: 1 }); edge.classList.remove('on'); pin(cur); };
  function settle(byUser) {
    rest(); busy = false; if (line) return; const s = S[cur]; if (s.go) $('#heroGo').textContent = s.go;
    [cur - 1, cur + 1].forEach(i => S[i] && view.need(i)); if (!byUser) return;
    if (s.match) { app.ctx.scene = s; for (const k of Object.keys(s.match)) if (app.st.filters[k] != null) app.st = { ...app.st, filters: { ...app.st.filters, [k]: s.match[k] } }; app.draw($('#list').getBoundingClientRect().top < innerHeight); } // плавная смена списка на миг глушит касания, поэтому только когда список виден
    $('#heroSay').textContent = (s.say || s.label) + (s.match ? `. ${app.ctx.n(app.cat.query({ filters: s.match }).total)}` : '');
  }
  function run(from, to, ms, step, done) {
    cancelAnimationFrame(raf); if (calm() || !ms) { step(to); done?.(); return; }
    const t0 = performance.now(), e = k => k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
    raf = requestAnimationFrame(function f(now) { const k = clamp((now - t0) / ms, 0, 1); step(from + (to - from) * e(k)); if (k < 1) raf = requestAnimationFrame(f); else done?.(); });
  }
  const slideLine = (x, ms, done) => run(X0, x, ms, v => { X0 = v; rest(); }, done);
  async function to(i, ms, byUser) {
    if (line) { busy = true; return slideLine(i ? .06 : .94, ms, () => { busy = false; }); }
    if (i === cur) return settle(byUser); const was = cur, cold = i > cur, a = Math.min(i, cur), b = Math.max(i, cur); busy = true; cur = i; const my = ++turn;
    await Promise.all([view.need(was), view.need(i)]); if (my !== turn) return;
    run(0, 1, ms, k => wipe(a, b, cold ? 1 - k : k, was + (i - was) * k), () => settle(byUser));
  }
  const go = (i, byUser) => { stop(); if (busy) { cancelAnimationFrame(raf); rest(); } to(i, 900, byUser); };

  /* палец на фото: линия ровно под ним. Свет в это время ходит сам, за мышью идет только мышь */
  let d = null, block = 0;
  const X = e => clamp((e.clientX - stage.getBoundingClientRect().left) / stage.clientWidth, 0, 1), Y = e => clamp((e.clientY - stage.getBoundingClientRect().top) / stage.clientHeight, 0, 1);
  stage.addEventListener('pointermove', e => { if (!d && !busy && e.pointerType === 'mouse') view.light(X(e), Y(e)); });
  if (N > 1) stage.addEventListener('pointerdown', e => { if (e.button) return; stop(); turn++; if (busy) { cancelAnimationFrame(raf); settle(); } d = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  stage.addEventListener('pointermove', e => {
    if (!d || d.id !== e.pointerId) return;
    if (!d.on) {
      const dx = e.clientX - d.x; if (Math.abs(dx) < 7) return; const i = line ? 1 : cur + (dx < 0 ? 1 : -1); if (!S[i]) return;
      Object.assign(d, { on: true, i, cold: i > cur, t0: performance.now(), from: line ? X0 : i > cur ? 1 : 0 }); view.need(i); stage.setPointerCapture?.(d.id); root.classList.add('drag'); busy = true; tick();
    }
    d.fx = X(e); d.v = (d.v || 0) * .7 + (e.movementX || 0) * .3;
  });
  function tick() { // первые мгновения линия догоняет палец от края, дальше стоит точно под ним
    if (!d?.on) return; const k = Math.min(1, (performance.now() - d.t0) / 160); d.at = d.from + ((d.fx ?? d.from) - d.from) * (1 - (1 - k) ** 3);
    if (line) { X0 = clamp(d.at, .02, .98); rest(); } else wipe(Math.min(cur, d.i), Math.max(cur, d.i), d.at, cur + (d.i - cur) * (d.cold ? 1 - d.at : d.at)); raf = requestAnimationFrame(tick);
  }
  const up = e => {
    if (!d || d.id !== e.pointerId) return; const g = d; d = null; root.classList.remove('drag'); if (!g.on) return; cancelAnimationFrame(raf); block = performance.now(); if (line) { busy = false; return; }
    const done = g.cold ? 1 - g.at : g.at, yes = e.type !== 'pointercancel' && (done > .4 || (g.cold ? -g.v : g.v) > 5), a = Math.min(cur, g.i), b = Math.max(cur, g.i), was = cur, i = g.i; if (yes) cur = i;
    run(g.at, yes === g.cold ? 0 : 1, 380, x => wipe(a, b, x, was + (i - was) * (g.cold ? 1 - x : x)), () => settle(true));
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('dragstart', e => e.preventDefault());

  /* палец на шкале: отметка под ним, кадр меняется в той же доле */
  if (scale) {
    let r = null; const part = p => { const a = Math.min(Math.floor(p), N - 2); wipe(a, a + 1, 1 - (p - a), p); return a; };
    ctl.addEventListener('pointerdown', e => { if (!e.button) { stop(); turn++; r = { id: e.pointerId, x: e.clientX }; } });
    ctl.addEventListener('pointermove', e => { if (!r || r.id !== e.pointerId) return; if (!r.on) { if (Math.abs(e.clientX - r.x) < 6) return; r.on = true; cancelAnimationFrame(raf); busy = true; ctl.setPointerCapture?.(r.id); } const b = ctl.getBoundingClientRect(); r.p = clamp((e.clientX - b.left) / b.width * N - .5, 0, N - 1); const a = part(r.p); view.need(a); view.need(a + 1); });
    const rup = e => { if (!r || r.id !== e.pointerId) return; const g = r; r = null; if (!g.on) return; block = performance.now(); cur = Math.round(g.p); run(g.p, cur, 240, part, () => settle(true)); };
    ctl.addEventListener('pointerup', rup); ctl.addEventListener('pointercancel', rup); ctl.addEventListener('dragstart', e => e.preventDefault());
    ctl.addEventListener('click', e => { if (performance.now() - block < 90) { e.stopPropagation(); e.preventDefault(); } }, true);
  }

  /* один показ, останавливается от первого касания */
  let auto = N > 1;
  function stop() { auto = false; root.classList.remove('hello'); }
  ['pointerdown', 'keydown'].forEach(n => root.addEventListener(n, () => { auto = false; }, { passive: true, capture: true }));
  const idle = () => { const all = () => S.forEach((_, i) => view.need(i)); 'requestIdleCallback' in window ? requestIdleCallback(all, { timeout: 4000 }) : setTimeout(all, 1500); };
  (async () => {
    rest(); await view.need(cur); if (line) await view.need(1); if (calm()) { settle(); return idle(); }
    const b = line ? 1 : land; await Promise.race([Promise.all([view.need(b), new Promise(f => setTimeout(f, 1500))]), new Promise(f => setTimeout(f, 6000))]);
    if (auto && (line || b !== cur) && scrollY < 80 && !document.hidden) { root.classList.add('hello'); if (line) { slideLine(.24, 1200, () => auto && slideLine(.5, 1200)); } else await to(b, 2400); root.classList.remove('hello'); }
    idle();
  })();

  app.hero = { go, stop, get now() { return S[cur]; } };
}
