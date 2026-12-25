import { esc, raw, I } from '../ctx.js';
import { $ } from '../core/ui.js';
/** Шапка. kind: line - название слева, center - название по центру. nav берется из разделов и из секций, у которых есть nav: 'Доставка'. */
export const links = ctx => { const { cfg } = ctx; return (cfg.sections.length > 1 ? cfg.sections.map(s => `<a href="#catalog" data-act="section" data-nav data-s="${s.id}">${esc(s.label)}</a>`).join('') : '') + cfg.page.filter(o => o.nav).map(o => `<a href="#${o.id || o.s}">${esc(o.nav)}</a>`).join(''); };
export const logo = cfg => `${cfg.sign ? `<span class="sign" aria-hidden="true">${cfg.sign}</span>` : ''}<span>${esc(cfg.name)}</span>`;
/** Сайт с записью или заявкой: кнопка в шапке ведет к форме. На телефоне появляется, когда кнопка первого экрана ушла вверх */
const go = (cfg, T) => { const s = cfg.page.find(o => o.s === { booking: 'booking', inquiry: 'inquiry' }[cfg.goal]); return s ? `<button class="tgo" data-act="goTo" data-to="${s.id || s.s}">${esc(T.topGo)}</button>` : ''; };
/** Телефон в шапке там, где запись и заявка: на широком экране номером, на узком значком вместо поиска */
const tel = cfg => cfg.goal !== 'cart' && cfg.contacts.phone ? `<a class="tph" href="tel:${raw(cfg.contacts.phone.replace(/[^+\d]/g, ''))}" aria-label="${raw(cfg.contacts.phone)}">${I.phone}<span>${esc(cfg.contacts.phone)}</span></a>` : '';
export function view(ctx, o) {
  const { cfg, T } = ctx, cart = cfg.goal === 'cart';
  return `<header class="top top-${o.kind || 'line'}${cfg.dark && !ctx.page ? ' lit' : ''}" id="top"><a class="logo" href="${ctx.page ? './' : '#hero'}" data-act="home" aria-label="${raw(cfg.name)}, на главную">${logo(cfg)}</a>
<nav class="nav" aria-label="${esc(T.nav)}">${links(ctx)}</nav>
<div class="icons"><button data-act="find" aria-label="${esc(T.search)}">${I.search}</button>${cfg.favs === false ? '' : `<button data-act="favs" aria-label="${esc(T.favs)}">${I.heart}<span class="dot" id="favN" hidden></span></button>`}${cart ? `<button data-act="cart" id="bag" aria-label="${esc(T.cart)}">${I.bag}<span class="dot" id="bagN" hidden></span></button>` : ''}</div>${tel(cfg)}${go(cfg, T)}</header>`;
}
export function badge(app) {
  const f = app.store.get().favs.length, n = app.cart.count(), b = $('#bagN'); if ($('#favN')) { $('#favN').hidden = !f; $('#favN').textContent = f; }
  if (b) { b.hidden = !n; b.textContent = n; $('#bag').setAttribute('aria-label', app.ctx.T.cart + (n ? `, ${app.ctx.n(n)}` : '')); }
}
