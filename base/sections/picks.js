import { esc, raw, I } from '../ctx.js';
import { $$, picture } from '../core/ui.js';
/**
 * Подборка { s: 'picks', kind, title, list }. На телефоне лента вбок, на компьютере ряд.
 * tiles: [{ photo, text, match: { поле: значение } }] - ведет в каталог с фильтром;  looks: [{ photo, text, note: цена и размеры }] - крупный снимок и «Спросить» (раскладки, готовые наборы).
 */
export const view = (ctx, o) => `<section class="picks picks-${o.kind || 'tiles'}" id="${o.id || 'picks'}"><h2>${esc(o.title)}</h2><ul class="rail">${o.list.map(x => { const img = picture(ctx.photos, x.photo, { alt: o.kind === 'looks' ? x.text : '', sizes: '(min-width:900px) 34vw, 72vw' });
  return o.kind === 'looks' ? `<li><span class="shot">${img}</span><div class="wt"><strong>${esc(x.text)}</strong>${x.note ? `<span>${esc(x.note)}</span>` : ''}<button class="go lnk" data-act="look" data-n="${raw(x.text)}">${esc(ctx.T.look)} ${I.right}</button></div></li>`
    : `<li><button data-act="picks" data-m="${raw(JSON.stringify(x.match))}"><span class="shot">${img}</span><span class="wt"><strong>${esc(x.text)}</strong><span class="go"><span data-count></span> ${I.right}</span></span></button></li>`; }).join('')}</ul></section>`;
export const draw = app => { for (const b of $$('[data-act="picks"]')) b.querySelector('[data-count]').textContent = app.ctx.n(app.cat.query({ filters: JSON.parse(b.dataset.m) }).total); };
export const acts = app => ({ picks: el => { app.set({ section: null, q: '', filters: JSON.parse(el.dataset.m) }, false); app.toCatalog(); } });
