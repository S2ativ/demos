import { esc, raw, shot, mark, price } from '../ctx.js';
import { line } from '../core/pick.js';
import { money } from '../core/util.js';
import { $$, calm } from '../core/ui.js';
/**
 * Работы { s: 'works', title, text }. works: { sample, list: [{ before, after, text, note }, { photo, text, note }] }. names: ['Лопнула', 'Целая'] - свои подписи пары.
 * Есть before и after - линию тянут пальцем, один раз она двигается сама. Пара снимается с одного места: разные ракурсы показывай двумя обычными фото.
 * «До» из чужих или затемненных снимков не делаем: это обман. Нет настоящей пары - обычные фото.
 */
/** it: 'id' - под работой ссылка на услугу или товар с ценой. want: { len: 'Ниже лопаток' } - цена именно такой работы, как на фото */
const same = (ctx, x) => { const it = x.it && ctx.items.find(i => i.id === x.it); return it ? `<a class="wit" href="${raw(ctx.href(it))}" data-act="open" data-id="${raw(it.id)}"><span>${esc(it.name)}</span>${x.want ? `<span class="price">${money(line(it, ctx.cfg.fields, x.want).price)}</span>` : price(it, ctx)}</a>` : ''; };
const nm = (ctx, x) => x.names || [ctx.T.before, ctx.T.after];
const pair = (ctx, x) => `<div class="ba" style="--x:50%">${shot(ctx, x.after, `${x.text}: ${nm(ctx, x)[1]}`, { sizes: '(min-width:900px) 48vw, 100vw' })}<div class="b4">${shot(ctx, x.before, `${x.text}: ${nm(ctx, x)[0]}`, { sizes: '(min-width:900px) 48vw, 100vw' })}</div><span class="l">${esc(nm(ctx, x)[0])}</span><span class="r">${esc(nm(ctx, x)[1])}</span><i><svg viewBox="0 0 40 20" aria-hidden="true"><path d="m13 4-7 6 7 6M27 4l7 6-7 6" fill="none" stroke="currentColor" stroke-width="2.6"/></svg></i><input type="range" min="0" max="100" value="50" aria-label="${esc(x.text)}: ${esc(ctx.T.slide)}"></div>`;
export const view = (ctx, o) => { const w = ctx.cfg.works; return w?.list?.length ? `<section class="works" id="${o.id || 'works'}"><h2>${esc(o.title || ctx.T.works)}</h2>${o.text ? `<p class="lead">${esc(o.text)}</p>` : ''}${mark(w.sample, ctx)}<ul class="${w.list.some(x => x.before) ? `pairs${w.list.length % 3 ? '' : ' n3'}` : 'rail'}">${w.list.map(x => `<li>${x.before ? pair(ctx, x) : `<span class="shot">${shot(ctx, x.photo, x.text, { sizes: '(min-width:900px) 30vw, 76vw' })}</span>`}<p>${esc(x.text)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</p>${same(ctx, x)}</li>`).join('')}</ul></section>` : ''; };
export function init() {
  for (const f of $$('.works .ba')) {
    const r = f.querySelector('input'), set = v => { v = Math.max(0, Math.min(100, v)); f.style.setProperty('--x', v + '%'); r.value = v; }; let mine = false;
    const move = e => { const b = f.getBoundingClientRect(); set((e.clientX - b.left) / b.width * 100); };
    f.addEventListener('pointerdown', e => { mine = true; f.setPointerCapture(e.pointerId); move(e); }); f.addEventListener('pointermove', e => { if (f.hasPointerCapture(e.pointerId)) move(e); }); r.addEventListener('input', () => { mine = true; set(+r.value); });
    if (!calm()) new IntersectionObserver(([e], io) => { if (!e.isIntersecting) return; io.disconnect(); const t0 = performance.now(); requestAnimationFrame(function go(t) { if (mine) return; const k = Math.min(1, Math.max(0, (t - t0) / 1900)); set(92 - 42 * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(go); }); }, { threshold: .4 }).observe(f);
  }
}
