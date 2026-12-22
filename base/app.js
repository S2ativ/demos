import { createCatalog, toggle } from './core/catalog.js';
import { createStore } from './core/store.js';
import { createCart } from './core/cart.js';
import { validate } from './core/fields.js';
import { loadSheet } from './core/source.js';
import { copyText, openMessenger } from './core/messenger.js';
import { $, $$, act, calm, layers, reveal } from './core/ui.js';
import { makeCtx } from './ctx.js';
/**
 * Запуск сайта. Собирает каталог, корзину и секции, которые есть на странице. Про нишу не знает ничего.
 * Состояние: app.st - раздел, поиск, фильтры, порядок; ctx.scene - что посетитель сам выбрал на первом экране.
 */
export function boot({ sections, addons }) {
  const data = JSON.parse($('#data').textContent), ctx = makeCtx({ ...data, addons }), { cfg } = ctx, mods = Object.values(sections);
  const store = createStore({ cart: [], favs: [], cmp: [] }, { key: `demo:${cfg.id}`, pick: s => ({ cart: s.cart, favs: s.favs, cmp: s.cmp }) });
  const make = list => createCatalog({ items: list, fields: cfg.fields, sections: cfg.sections });
  const app = {
    ctx, cfg, store, sections, cat: make(ctx.items), st: { section: null, q: '', filters: {}, sort: 'default' }, sent: null,
    draw(anim) { ctx.favs = store.get().favs; for (const m of mods) m.draw?.(app, anim); },
    set(patch, anim = true) { app.st = { ...app.st, ...patch }; app.fresh = true; app.draw(anim); },
    toCatalog() { const go = () => { const c = $('#catalog'); c?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); c?.focus({ preventScroll: true }); }; if (layers.size) { layers.closeAll(); setTimeout(go, 120); } else go(); },
    goTo(id) { const go = () => $('#' + id)?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); if (layers.size) { layers.closeAll(); setTimeout(go, 120); } else go(); },
    ask: (text, c = cfg.channels[0]) => openMessenger(c, cfg.contacts[c], text),
    /** Личные данные живут только в памяти страницы и уходят только в текст сообщения */
    send(text, c) { c = cfg.channels.includes(c) ? c : cfg.channels[0]; app.sent = { text, c }; openMessenger(c, cfg.contacts[c], text); return app.sent; }
  };
  app.cart = createCart({ store, catalog: () => app.cat, fields: cfg.fields, promos: cfg.promos, delivery: cfg.delivery });
  const opt = v => v === 'true' ? true : v;

  act(Object.assign({
    close: () => layers.close(), home: () => scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }), toCatalog: () => app.toCatalog(), goTo: el => app.goTo(el.dataset.to),
    section: el => { const nav = el.closest('[data-nav]'); app.set({ section: el.dataset.s === 'all' ? null : el.dataset.s, ...(nav ? { filters: {}, q: '' } : {}) }); if (nav) app.toCatalog(); },
    facet: el => app.set({ filters: toggle(app.st.filters, el.dataset.k, opt(el.dataset.v)) }),
    point: el => app.set({ filters: { ...app.st.filters, [el.dataset.k]: el.dataset.v === '' ? null : +el.dataset.v } }),
    unfilter: el => app.set({ filters: el.dataset.v ? toggle(app.st.filters, el.dataset.k, opt(el.dataset.v)) : { ...app.st.filters, [el.dataset.k]: null } }),
    sort: el => app.set({ sort: el.dataset.v }), reset: () => app.set({ filters: {}, q: '', section: null, sort: 'default' }),
    fav: el => {
      const id = el.dataset.id, f = store.get().favs, on = !f.includes(id); store.set({ favs: on ? [...f, id] : f.filter(x => x !== id) });
      $$(`.fav[data-id="${CSS.escape(id)}"]`).forEach(b => { b.setAttribute('aria-pressed', on); if (on) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } });
    },
    ask: el => app.ask(ctx.T.helloAsk, el.dataset.c), look: el => app.ask(ctx.t('helloLook', { name: el.dataset.n })),
    finish: () => { app.onFinish?.(); app.onFinish = null; layers.size ? layers.closeAll() : app.closeForm?.(); },
    again: el => openMessenger(el.dataset.c, cfg.contacts[el.dataset.c], app.sent.text),
    copy: async el => { const ok = await copyText(app.sent.text), s = $('span', el); s.textContent = ok ? ctx.T.copied : ctx.T.copyFail; setTimeout(() => { if (el.isConnected) s.textContent = ctx.T.copy; }, 2200); }
  }, ...mods.map(m => m.acts?.(app) || {}), ...addons.map(a => a.acts?.(app) || {})));

  // Фото не загрузилось (ссылка из таблицы устарела) - карточка с названием вместо дыры
  document.addEventListener('error', e => { const i = e.target; if (i.tagName === 'IMG' && i.closest('.shot')) { const b = document.createElement('span'); b.className = 'nop'; b.innerHTML = '<b aria-hidden="true"></b>'; b.firstChild.textContent = i.alt; i.replaceWith(b); } }, true);
  // Вниз - шапка тоньше, поиск и фильтры спрятаны. Вверх - все вернулось.
  let y0 = 0; const html = document.documentElement, onScroll = () => { const y = Math.max(0, scrollY); html.classList.toggle('past', y > 6); html.classList.toggle('stuck', ($('#list')?.getBoundingClientRect().top ?? 999) < 130); if (Math.abs(y - y0) > 8 || y < 80) { html.classList.toggle('down', y > y0 && y > 80); y0 = y; } };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  mods.forEach(m => m.init?.(app)); addons.forEach(a => a.init?.(app));
  store.on(() => { ctx.favs = store.get().favs; mods.forEach(m => m.badge?.(app)); }); mods.forEach(m => m.badge?.(app));
  app.draw(); reveal();
  const id = decodeURIComponent(location.hash.slice(1)); if (id && app.cat.get(id) && app.openItem) { history.replaceState(null, '', location.pathname + location.search); app.hero?.stop(); app.openItem(id); }

  if (cfg.sheet) loadSheet({ url: cfg.sheet, fields: cfg.fields, sections: cfg.sections, check: l => validate(l, cfg.fields, cfg.sections) }).then(list => { if (!list) return; const was = new Map(ctx.items.map(i => [String(i.id), i])); app.cat = make(list.map(i => ({ ...i, photos: i.photos?.length ? i.photos : was.get(String(i.id))?.photos || [] }))); app.draw(); mods.forEach(m => m.badge?.(app)); });
  return app;
}
