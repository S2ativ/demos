import { $, $$, calm } from '../../base/core/ui.js';
import { clamp } from '../../base/core/util.js';
/**
 * Первый экран: температура и кадр. Слои: фон - цифра - вырезанная фигура.
 * Управление: кнопки шкалы, перетаскивание по шкале и по фото. Один раз сам показывает, что градусы меняются.
 */
export function initHero(cfg, { count, label, deg, name, onSettle }) {
  const root = $('#hero'), stage = $('#stage'), ruler = $('#ruler'), S = cfg.scenes, hi = S[0].t, lo = S.at(-1).t;
  let t = cfg.start, scene = S.findIndex(s => s.t === cfg.start), raf = 0, shown = scene, z = 1;
  const near = v => S.reduce((b, s, i) => Math.abs(s.t - v) < Math.abs(S[b].t - v) ? i : b, 0);
  const wait = i => Promise.all($$(`[data-i="${i}"] img`, stage).map(img => { if (img.dataset.src) { img.sizes = img.sizes; img.srcset = img.dataset.srcset; img.src = img.dataset.src; delete img.dataset.src; } return img.decode?.().catch(() => {}); }));

  function paint(v) { // только цифра и риска
    const r = Math.round(v); $('#digits').textContent = deg(r); $('#digits').parentNode.classList.toggle('two', Math.abs(r) > 9); ruler.style.setProperty('--at', (hi - v) / (hi - lo) * 100 + '%');
  }
  function show(i) {
    if (i === shown) return;
    const cold = S[i].t < S[shown].t; shown = i; z++;
    root.style.setProperty('--bg', S[i].bg);
    wait(i);
    for (const el of $$('.sc', stage)) {
      const on = +el.dataset.i === i;
      if (on) { el.style.zIndex = z; el.classList.remove('up', 'down', 'on'); el.classList.add(cold ? 'down' : 'up'); void el.offsetWidth; el.classList.add('on'); el.addEventListener('transitionend', () => { if (shown === i) $$('.sc.on', el.parentNode).forEach(x => x !== el && x.classList.remove('on')); }, { once: true }); }
    }
    $$('[data-act="scene"]', ruler).forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  }
  function settle(byUser) {
    const s = S[scene], n = count(s.t); $('#heroGo').textContent = `Смотреть ${label(n)} на ${deg(s.t)}`;
    if (byUser) $('#heroSay').textContent = `${deg(s.t)}. ${name(s.item) || ''}. Подходит ${label(n)}`;
    onSettle(s.t, byUser);
  }
  function glide(to, ms, done) {
    cancelAnimationFrame(raf); const from = t, t0 = performance.now();
    if (calm() || !ms) { t = to; paint(t); show(near(t)); done?.(); return; }
    const step = now => { const k = Math.min(1, (now - t0) / ms), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; t = from + (to - from) * e; paint(t); show(near(t)); if (k < 1) raf = requestAnimationFrame(step); else done?.(); };
    raf = requestAnimationFrame(step);
  }
  function go(i, byUser) { stop(); scene = i; glide(S[i].t, 520, () => settle(byUser)); }

  /* перетаскивание */
  let drag = null;
  const move = x => clamp(drag.t - (x - drag.x) / drag.r.width * (hi - lo), lo, hi);
  const down = abs => e => {
    if (e.button) return; const r = ruler.getBoundingClientRect();
    drag = { x: e.clientX, y: e.clientY, t, abs, id: e.pointerId, on: false, r };
  };
  const onMove = e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) { if (Math.abs(e.clientX - drag.x) < 6) return; drag.on = true; stop(); ruler.classList.add('drag'); try { drag.el.setPointerCapture(drag.id); } catch { /* уже отпустили */ } }
    t = drag.abs ? clamp(hi - (e.clientX - drag.r.left) / drag.r.width * (hi - lo), lo, hi) : move(e.clientX);
    paint(t); show(near(t));
  };
  const up = e => { if (!drag) return; const was = drag.on; drag = null; ruler.classList.remove('drag'); if (was) { scene = near(t); glide(S[scene].t, 260, () => settle(true)); block = performance.now(); } };
  let block = 0;
  for (const [el, abs] of [[ruler, true], [stage, false]]) {
    el.addEventListener('pointerdown', e => { down(abs)(e); if (drag) drag.el = el; });
    el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  ruler.addEventListener('click', e => { if (performance.now() - block < 80) { e.stopPropagation(); e.preventDefault(); } }, true);
  stage.addEventListener('dragstart', e => e.preventDefault());

  /* Один показ: из +8 в -8. Прерывается любым касанием, прокруткой, скрытием вкладки. */
  let auto = true;
  function stop() { auto = false; ruler.classList.remove('hello'); }
  const quit = () => { if (auto && raf) { cancelAnimationFrame(raf); stop(); scene = near(t); glide(S[scene].t, 200, () => settle()); } stop(); };
  ['pointerdown', 'wheel', 'keydown'].forEach(n => root.addEventListener(n, () => { if (auto) quit(); }, { passive: true, capture: true }));
  (async () => {
    await wait(scene); root.classList.add('ready');
    if (calm() || cfg.land === cfg.start) { if (calm() && cfg.land !== cfg.start) { await wait(near(cfg.land)); if (auto) { scene = near(cfg.land); glide(cfg.land, 0, () => settle()); } } return rest(); }
    const a = near(cfg.start), b = near(cfg.land), path = S.map((_, i) => i).filter(i => i > Math.min(a, b) - 1 && i <= Math.max(a, b));
    const ok = await Promise.race([Promise.all([...path.map(wait), new Promise(r => setTimeout(r, 1100))]).then(() => true), new Promise(r => setTimeout(() => r(false), 6000))]);
    if (ok && auto && scrollY < 80 && !document.hidden) { ruler.classList.add('hello'); scene = b; glide(cfg.land, 2000, () => { if (auto) { settle(); ruler.classList.remove('hello'); auto = false; } }); }
    rest();
  })();
  function rest() { const run = () => S.forEach((_, i) => wait(i)); 'requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 4000 }) : setTimeout(run, 1500); }

  return { go, stop, set(v) { const i = near(v); if (S[i].t === v) { stop(); cancelAnimationFrame(raf); scene = i; t = v; paint(v); show(i); const n = count(v); $('#heroGo').textContent = `Смотреть ${label(n)} на ${deg(v)}`; } } };
}
