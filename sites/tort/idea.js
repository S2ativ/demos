import { esc, money } from '../../base/ctx.js';
import { word } from '../../base/core/util.js';
import { kg, need } from './items.js';
/**
 * Идея сайта и его первый экран: сколько гостей - такой торт. На каждое число свой кадр 3D-сцены (fx/06.webp ... fx/30.webp): торт растет и режется ровно на столько кусков.
 * Вес, граммы на гостя и цена считаются из каталога. Выбранное число уходит ниже: все торты показывают цену на столько же гостей.
 * Один раз число растет само. Уменьшение движения: сразу готовый торт, ползунок работает.
 */
const pad = n => String(n).padStart(2, '0');
const calc = (cfg, items, n) => { const w = need(n), it = items.find(x => x.id === cfg.guests.item) || items[0], v = it.variants?.find(x => x.weight === kg(w)); return { w, name: it.name, in: [].concat(it.fields?.inside || []).join(', '), go: v?.price ? `Заказать за ${money(v.price)}` : 'Заказать торт', each: Math.round(w * 1000 / n / 10) * 10 }; };
export default {
  hero: (o, ctx) => { const { cfg, items } = ctx, G = cfg.guests, n = G.start, c = calc(cfg, items, n); return `<div class="hh"><p class="kind">${esc(cfg.kind)}</p><h1>${esc(cfg.h1)}</h1></div>
<div class="ck" id="ck"><img class="on" src="fx/${pad(n)}.webp" alt="Торт, разрезанный по числу гостей" width="1240" height="980" fetchpriority="high"><img alt="" width="1240" height="980" hidden></div>
<div class="gs"><p class="gt"><b>${esc(c.name)}</b>${esc(c.in.toLowerCase())}</p><label class="gn" for="gr"><b id="gN">${n}</b> <span id="gW">${word(n, ...G.names)}</span></label>
<div class="rl" style="--p:${((n - G.min) / (G.max - G.min) * 100).toFixed(2)}%"><button data-act="less" aria-label="На гостя меньше">−</button><input id="gr" type="range" min="${G.min}" max="${G.max}" value="${n}" aria-label="Сколько гостей"><button data-act="plus" aria-label="На гостя больше">+</button></div>
<p class="gi" role="status"><b id="gK">${kg(c.w)}</b><span id="gE">по ${c.each} г каждому</span></p>
<div class="gb"><button class="btn" id="heroGo" data-act="cake">${c.go}</button><button class="lnk" data-act="all">Все торты</button></div><p class="facts">${cfg.facts.map(x => `<span>${esc(x)}</span>`).join('')}</p></div>`; },
  init(app) {
    const $ = s => document.querySelector(s), box = $('#ck'), r = $('#gr'); if (!box) return;
    const { cfg } = app, G = cfg.guests, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, F = {}, [a, b] = box.querySelectorAll('img');
    let n = G.start, mine = false, top = a, back = b;
    const load = i => F[i] ||= (() => { const m = new Image(); m.src = `fx/${pad(i)}.webp`; return m.decode().then(() => { F[i] = m; return m; }, () => null); })();
    const face = i => { const m = F[i]; if (!m || m.then) { load(i)?.then?.(() => n === i && face(i)); return; } if (top.src === m.src) return; back.src = m.src; back.hidden = false; back.classList.add('on'); top.classList.remove('on'); [top, back] = [back, top]; };
    const show = i => { n = i; const c = calc(cfg, app.cat.items, i); $('#gN').textContent = i; $('#gW').textContent = word(i, ...G.names); $('#gK').textContent = kg(c.w); $('#gE').textContent = `по ${c.each} г каждому`; $('#heroGo').textContent = c.go; r.value = i; const end = i >= G.max, al = $('.gb .lnk'); $('.rl [data-act="less"]').disabled = i <= G.min; $('.rl [data-act="plus"]').disabled = end; al.textContent = end ? `Больше ${G.max}?` : 'Все торты'; al.dataset.act = end ? 'ask' : 'all'; r.parentElement.style.setProperty('--p', (i - G.min) / (G.max - G.min) * 100 + '%'); face(i); };
    const wish = () => app.wish({ weight: kg(need(n)) }, `Цены на ${n} ${word(n, 'гостя', 'гостей', 'гостей')}, торт ${kg(need(n))}`);
    this.set = (i, now) => { i = Math.max(G.min, Math.min(G.max, i)); mine = true; if (i !== n || now) show(i); clearTimeout(this.t); this.t = setTimeout(wish, now ? 0 : 160); };
    this.n = () => n; this.wish = () => { clearTimeout(this.t); wish(); };
    r.addEventListener('input', () => this.set(+r.value));
    // пальцем или мышью вбок прямо по торту
    let id = null, x0 = 0, n0 = 0, on = false;
    box.addEventListener('pointerdown', e => { if (!e.button) { id = e.pointerId; x0 = e.clientX; n0 = n; on = false; } });
    box.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const d = e.clientX - x0; if (!on && Math.abs(d) < 8) return; if (!on) { on = true; box.setPointerCapture?.(id); } this.set(n0 + Math.round(d / box.clientWidth * 30)); });
    for (const t of ['pointerup', 'pointercancel']) box.addEventListener(t, () => { id = null; });
    const all = Array.from({ length: G.max - G.min + 1 }, (_, i) => G.min + i), first = all.filter(i => i <= G.start);
    F[G.start] = null; Promise.all(first.map(i => { delete F[i]; return load(i); })).then(() => {
      if (!calm && !mine && scrollY < 200) { const t0 = performance.now() + 300; let last = 0; requestAnimationFrame(function go(t) { if (mine) return; const k = Math.min(1, Math.max(0, (t - t0) / 1900)), i = Math.round(G.min + (G.start - G.min) * (1 - (1 - k) ** 2)); if (i !== last) { last = i; show(i); } if (k < 1) requestAnimationFrame(go); }); }
      all.forEach(load);
    });
  },
  acts(app) { return {
    less: () => this.set(this.n() - 1), plus: () => this.set(this.n() + 1),
    cake: () => { this.wish(); app.openItem(app.cat.get(app.cfg.guests.item) ? app.cfg.guests.item : app.cat.items[0].id); },
    all: () => { this.wish(); app.toCatalog(); }
  }; }
};
