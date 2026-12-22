import { esc, money } from '../ctx.js';
/** Доставка { s: 'delivery', title, text }: способы и цены берутся из delivery сайта, те же, что в корзине */
export const view = (ctx, o) => `<section class="ship" id="${o.id || 'delivery'}"><h2>${esc(o.title)}</h2><div class="shipb">${o.text ? `<p>${esc(o.text)}</p>` : ''}
<dl>${ctx.cfg.delivery.map(d => `<div><dt>${esc(d.label)}</dt><dd><span>${esc(d.time)}</span><b>${d.price ? money(d.price) : esc(ctx.T.free)}</b></dd></div>`).join('')}</dl><p class="small">${(ctx.cfg.promos || []).filter(p => p.type === 'free-delivery').map(p => esc(p.label) + '. ').join('')}${ctx.cfg.live && !ctx.cfg.texts?.approx ? '' : esc(ctx.T.approx)}</p></div></section>`;
