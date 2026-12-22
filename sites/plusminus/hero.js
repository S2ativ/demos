import { $, $$, calm } from '../../base/core/ui.js';
import { clamp } from '../../base/core/util.js';
import { createScene } from '../../base/core/scene.js';
/**
 * Первый экран: погода и вещь. Линия делит кадр: слева теплее, справа холоднее.
 * Палец на фото ведет линию, палец на шкале ведет отметку, кнопки шкалы работают с клавиатуры.
 * Один раз линия проходит сама, чтобы было понятно, что погоду можно менять.
 */
export function initHero(cfg, { photos, count, label, deg, onSettle }) {
  const root = $('#hero'), stage = $('#stage'), ruler = $('#ruler'), edge = $('#edge'), S = cfg.scenes, N = S.length;
  const idx = t => S.reduce((b, s, i) => Math.abs(s.t - t) < Math.abs(S[b].t - t) ? i : b, 0);
  let cur = calm() ? idx(cfg.land) : idx(cfg.start), raf = 0, busy = false;
  const view = createScene({ stage, photos, scenes: S, tint: cfg.tint });

  const pin = p => { ruler.style.setProperty('--at', (p + .5) / N * 100 + '%'); const k = Math.round(p); $$('[data-act="scene"]', ruler).forEach((b, i) => b.setAttribute('aria-pressed', i === k)); };
  /** Сцены a (слева) и b (справа), линия на x */
  function wipe(a, b, x, p) { const on = x > .001 && x < .999; edge.style.transform = `translate3d(${x * stage.clientWidth}px,0,0)`; edge.classList.toggle('on', on); view.set({ a, b, x }); pin(p); if (on) view.light(x, .42, 500); }
  const rest = () => { view.set({ a: cur, b: cur, x: 1 }); edge.classList.remove('on'); pin(cur); };
  function settle(byUser) {
    rest(); busy = false; const s = S[cur], n = count(s.t); $('#heroGo').textContent = `Смотреть ${label(n)} на ${deg(s.t)}`;
    if (byUser) $('#heroSay').textContent = `${deg(s.t)}. Подходит ${label(n)}`;
    onSettle(s.t, byUser); [cur - 1, cur + 1].forEach(i => S[i] && view.need(i));
  }
  function run(from, to, ms, step, done) {
    cancelAnimationFrame(raf); if (calm() || !ms) { step(to); done?.(); return; }
    const t0 = performance.now(), f = now => { const k = Math.min(1, (now - t0) / ms), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; step(from + (to - from) * e); if (k < 1) raf = requestAnimationFrame(f); else done?.(); };
    raf = requestAnimationFrame(f);
  }
  /** Перейти к сцене: холод приходит справа, тепло слева */
  async function to(i, ms, byUser) {
    if (i === cur) return settle(byUser); const was = cur, cold = i > cur, a = Math.min(i, cur), b = Math.max(i, cur); busy = true; cur = i;
    await Promise.all([view.need(was), view.need(i)]); if (cur !== i) return;
    run(0, 1, ms, k => wipe(a, b, cold ? 1 - k : k, was + (i - was) * k), () => settle(byUser));
  }
  const go = (i, byUser) => { stop(); if (busy) { cancelAnimationFrame(raf); rest(); } to(i, 900, byUser); };

  /* палец на фото: линия ровно под ним */
  let d = null, block = 0;
  const X = e => clamp((e.clientX - stage.getBoundingClientRect().left) / stage.clientWidth, 0, 1), Y = e => clamp((e.clientY - stage.getBoundingClientRect().top) / stage.clientHeight, 0, 1);
  stage.addEventListener('pointermove', e => { if (!d && !busy && e.pointerType === 'mouse') view.light(X(e), Y(e)); });
  stage.addEventListener('pointerdown', e => { if (e.button) return; stop(); if (busy) { cancelAnimationFrame(raf); settle(); } d = { id: e.pointerId, x: e.clientX, y: e.clientY }; view.light(X(e), Y(e), 4000); });
  stage.addEventListener('pointermove', e => {
    if (!d || d.id !== e.pointerId) return;
    if (!d.on) {
      const dx = e.clientX - d.x; if (Math.abs(dx) < 7) return; const i = cur + (dx < 0 ? 1 : -1); if (!S[i]) return;
      Object.assign(d, { on: true, i, cold: i > cur, t0: performance.now(), from: i > cur ? 1 : 0 }); view.need(i); stage.setPointerCapture?.(d.id); root.classList.add('drag'); busy = true; tick();
    }
    d.fx = X(e); d.v = (d.v || 0) * .7 + (e.movementX || 0) * .3;
  });
  function tick() { // первые мгновения линия догоняет палец от края, дальше стоит точно под ним
    if (!d?.on) return; const k = Math.min(1, (performance.now() - d.t0) / 160); d.at = d.from + ((d.fx ?? d.from) - d.from) * (1 - (1 - k) ** 3);
    wipe(Math.min(cur, d.i), Math.max(cur, d.i), d.at, cur + (d.i - cur) * (d.cold ? 1 - d.at : d.at)); raf = requestAnimationFrame(tick);
  }
  const up = e => {
    if (!d || d.id !== e.pointerId) return; const g = d; d = null; root.classList.remove('drag'); if (!g.on) return; cancelAnimationFrame(raf); block = performance.now();
    const done = g.cold ? 1 - g.at : g.at, yes = e.type !== 'pointercancel' && (done > .4 || (g.cold ? -g.v : g.v) > 5), a = Math.min(cur, g.i), b = Math.max(cur, g.i), was = cur, i = g.i; if (yes) cur = i;
    run(g.at, yes === g.cold ? 0 : 1, 380, x => wipe(a, b, x, was + (i - was) * (g.cold ? 1 - x : x)), () => settle(true));
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('dragstart', e => e.preventDefault());

  /* палец на шкале: отметка под ним, кадр меняется в той же доле */
  let r = null;
  const slide = e => { const b = ruler.getBoundingClientRect(), p = clamp((e.clientX - b.left) / b.width * N - .5, 0, N - 1), a = Math.min(Math.floor(p), N - 2); r.p = p; view.need(a); view.need(a + 1); wipe(a, a + 1, 1 - (p - a), p); };
  ruler.addEventListener('pointerdown', e => { if (!e.button) { stop(); r = { id: e.pointerId, x: e.clientX }; } });
  ruler.addEventListener('pointermove', e => { if (!r || r.id !== e.pointerId) return; if (!r.on) { if (Math.abs(e.clientX - r.x) < 6) return; r.on = true; cancelAnimationFrame(raf); busy = true; ruler.setPointerCapture?.(r.id); } slide(e); });
  const rup = e => { if (!r || r.id !== e.pointerId) return; const g = r; r = null; if (!g.on) return; block = performance.now(); cur = Math.round(g.p); run(g.p, cur, 240, p => { const a = Math.min(Math.floor(p), N - 2); wipe(a, a + 1, 1 - (p - a), p); }, () => settle(true)); };
  ruler.addEventListener('pointerup', rup); ruler.addEventListener('pointercancel', rup);
  ruler.addEventListener('click', e => { if (performance.now() - block < 90) { e.stopPropagation(); e.preventDefault(); } }, true);

  /* один показ */
  let auto = true;
  function stop() { auto = false; root.classList.remove('hello'); }
  ['pointerdown', 'keydown'].forEach(n => root.addEventListener(n, () => { auto = false; }, { passive: true, capture: true }));
  (async () => {
    rest(); await view.need(cur); if (calm()) { settle(); return idle(); }
    const b = idx(cfg.land); await Promise.race([Promise.all([view.need(b), new Promise(f => setTimeout(f, 1500))]), new Promise(f => setTimeout(f, 6000))]);
    if (auto && b !== cur && scrollY < 80 && !document.hidden) { root.classList.add('hello'); await to(b, 2400); root.classList.remove('hello'); }
    idle();
  })();
  function idle() { const all = () => S.forEach((_, i) => view.need(i)); 'requestIdleCallback' in window ? requestIdleCallback(all, { timeout: 4000 }) : setTimeout(all, 1500); }

  return { go, stop, set(v) { const i = idx(v); if (S[i].t !== v) return; stop(); cancelAnimationFrame(raf); cur = i; view.need(i).then(() => { rest(); }); $('#heroGo').textContent = `Смотреть ${label(count(v))} на ${deg(v)}`; pin(i); } };
}
