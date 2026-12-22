import { esc, money } from '../../base/ctx.js';
import { picture } from '../../base/core/ui.js';
/**
 * Идея сайта и его первый экран: ростомер. Ведут отметку по линейке, рядом куртка на этот рост и сколько таких есть.
 * Один раз отметка поднимается сама и останавливается от первого касания. Рост не хранится.
 */
const A = 84, B = 144, NAMES = { 90: '2 года', 100: '4 года', 110: '5 лет', 120: '7 лет', 130: '9 лет', 140: '10 лет' }, FROM = 100, TO = 116;
const at = v => (v - A) / (B - A);
export default {
  hero: (o, ctx) => { const { cfg, items, photos } = ctx, top = cfg.top.map(t => [t, items.find(i => String(i.id) === t.id)]).filter(([, i]) => i); return `<div class="gwt"><h1>${esc(cfg.h1)}</h1><p class="lead">Отметьте рост ребенка на линейке</p>
<div class="gwo"><p id="gwS"><b>Размер 122</b><span></span></p><button class="btn" data-act="grow" id="heroGo">Показать куртки</button><p class="sr" role="status" id="gwV"></p></div><p class="facts">${cfg.facts.map(x => `<span>${esc(x)}</span>`).join('')}</p></div>
<div class="gwr" id="gwR"><div class="gwl" aria-hidden="true">${Array.from({ length: B - A - 1 }, (_, i) => A + 1 + i).map(h => `<i class="${h % 10 ? h % 5 ? '' : 'm' : 'l'}" style="--h:${at(h)}">${h % 10 ? '' : `<b>${h}</b>`}${NAMES[h] ? `<em>${esc(NAMES[h])}</em>` : ''}</i>`).join('')}<span id="gwP" style="--h:${at(TO)}"><b id="gwN">${TO}</b></span></div><input id="gw" type="range" min="92" max="134" value="${TO}" aria-label="Рост ребенка, сантиметров"></div>
<div class="gwf" id="gwF">${top.map(([t, i], k) => `<a href="#${esc(i.id)}" data-act="open" data-id="${esc(i.id)}" data-to="${t.to}"${k === 1 ? ' class="on"' : ''}>${photos['top-' + i.id] ? picture(photos, 'top-' + i.id, { alt: i.name, sizes: '(min-width:900px) 40vw, 75vw', eager: true }) : ''}<span>${esc(i.name)}${i.price ? `, ${money(i.price)}` : ''}</span></a>`).join('')}</div>`; },
  init(app) {
    if (!document.querySelector('#gw')) return; // отдельная страница товара: первого экрана нет
    const $ = s => document.querySelector(s), i = $('#gw'), r = $('#gwR'), sizes = app.cfg.fields.size.order.filter(s => app.ctx.items.some(i => i.variants?.some(v => String(v.size) === s)) || !app.ctx.items.some(i => i.variants)), fit = () => sizes.find(s => +s >= Math.round(i.value) + 4) || sizes.at(-1), pics = [...document.querySelectorAll('#gwF a')];
    const draw = v => { const s = fit(), n = app.cat.query({ filters: { size: [s] } }).total || app.ctx.items.length, on = pics.find(p => +p.dataset.to >= +s) || pics.at(-1); $('#gwN').textContent = i.value; $('#gwP').style.setProperty('--h', at(v ?? +i.value)); document.querySelectorAll('.gwl .l').forEach((e, k) => e.classList.toggle('near', Math.abs(90 + k * 10 - i.value) < 5 && Math.abs(90 + k * 10 - i.value) > 0 || +i.value === 90 + k * 10)); $('#gwS b').textContent = `Размер ${s}`; $('#gwS span').textContent = 'с запасом 4-8 см'; $('#heroGo').textContent = `Показать ${app.ctx.n(n)}`; pics.forEach(p => { p.classList.toggle('on', p === on); p.tabIndex = p === on ? 0 : -1; }); };
    const put = v => { v = Math.min(+i.max, Math.max(+i.min, v)); i.value = Math.round(v); draw(v); };
    let auto = true, id = null, y0 = 0; const stop = () => { auto = false; };
    i.addEventListener('input', () => { stop(); draw(); }); i.addEventListener('change', () => { $('#gwV').textContent = `Рост ${i.value}, размер ${fit()}`; });
    const y = e => { const b = r.getBoundingClientRect(); put(A + (1 - (e.clientY - b.top) / b.height) * (B - A)); };   // отметка точно под пальцем
    r.addEventListener('pointerdown', e => { if (e.button) return; stop(); id = e.pointerId; y0 = e.clientY; r.setPointerCapture?.(id); y(e); });
    r.addEventListener('pointermove', e => { if (e.pointerId === id) y(e); }); const end = e => { if (e.pointerId !== id) return; id = null; draw(); $('#gwV').textContent = `Рост ${i.value}, размер ${fit()}`; };
    r.addEventListener('pointerup', end); r.addEventListener('pointercancel', end); addEventListener('pointerdown', stop, { once: true, passive: true, capture: true }); addEventListener('keydown', stop, { once: true });
    draw(); this.fit = fit;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches && scrollY < 80) { put(FROM); const t0 = performance.now() + 900; requestAnimationFrame(function f(t) { if (!auto) return; const k = Math.min(1, Math.max(0, (t - t0) / 1500)); if (k) put(FROM + (TO - FROM) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(f); }); }
  },
  acts(app) { return { grow: () => { const filters = { size: [this.fit()] }; app.set({ filters: app.cat.query({ filters }).total ? filters : {}, section: null, q: '' }, false); app.toCatalog(); } }; }
};
