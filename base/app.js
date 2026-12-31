import { createCatalog, toggle } from './core/catalog.js';
import { createStore } from './core/store.js';
import { createCart } from './core/cart.js';
import { validate } from './core/fields.js';
import { loadSheet } from './core/source.js';
import { copyText, openMessenger, pasted } from './core/messenger.js';
import { $, $$, act, calm, layers, reveal, toast } from './core/ui.js';
import { head, makeCtx, sentView } from './ctx.js';
import { dialog, HOME } from './page.js';
/**
 * Запуск сайта. Собирает каталог, корзину и секции, которые есть на странице. Про нишу не знает ничего.
 * Состояние: app.st - раздел, поиск, фильтры, порядок; ctx.scene - что посетитель сам выбрал на первом экране.
 * Страница товара (боевой режим) - тот же код без первого экрана и каталога: данные лежат рядом в data.json, за каталогом человек уходит на главную.
 */
export async function boot({ sections, addons }) {
  const el = $('#data'), data = el.dataset.src ? await (await fetch(el.dataset.src)).json() : JSON.parse(el.textContent), ctx = makeCtx({ ...data, addons }), { cfg } = ctx, paged = ctx.page = $('main').dataset.item || null, mods = Object.entries(sections).filter(([k]) => !paged || !HOME.includes(k)).map(([, m]) => m), goKey = `go:${cfg.id}`;
  const leave = (want, hash = want ? '' : '#catalog') => { try { if (want) sessionStorage.setItem(goKey, JSON.stringify(want)); } catch { /* приватный режим */ } location.href = document.baseURI.split('#')[0] + hash; };
  const store = createStore({ cart: [], favs: [], cmp: [] }, { key: `demo:${cfg.id}`, pick: s => ({ cart: s.cart, favs: s.favs, cmp: s.cmp }) });
  const make = list => createCatalog({ items: list, fields: cfg.fields, sections: cfg.sections });
  const app = {
    ctx, cfg, store, sections, cat: make(ctx.items), st: { section: null, q: '', filters: {}, sort: 'default' }, sent: null, said: {},
    draw(anim) { ctx.favs = store.get().favs; for (const m of mods) m.draw?.(app, anim); },
    set(patch, anim = true) { app.st = { ...app.st, ...patch }; app.fresh = true; app.draw(anim); },
    /** Выбор с первого экрана (начальный - wish в site.js): app.wish({ weight: '2 кг' }, 'Цены на 12 гостей'). Каталог показывает цену этого варианта, страница товара открывается с ним. */
    wish(values, text) { ctx.want = values && { values, text }; app.draw(false); },
    toCatalog() { if (paged) return leave(); const go = () => { const c = $('#catalog'); c?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); c?.focus({ preventScroll: true }); }; if (layers.size) { layers.closeAll(); setTimeout(go, 120); } else go(); },
    goTo(id) { if (paged && !$('#' + id)) return leave(null, '#' + id); const go = () => { /* «Назад» возвращает туда, откуда прыгнули, а не уводит с сайта */ if (!history.state?.spot) history.pushState({ depth: 0, spot: 1 }, ''); $('#' + id)?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); }; if (layers.size) { layers.closeAll(); setTimeout(go, 120); } else go(); },
    /** Вопрос магазину. В ВК и MAX текст надо вставить самому, поэтому он остается на экране, а не гаснет в подсказке */
    ask(text, c = cfg.channels[0]) {
      openMessenger(c, cfg.contacts[c], text); if (!pasted(c)) return; app.sent = { text, c };   // дальше окно с текстом
      let d = $('#told'); if (!d) { document.body.insertAdjacentHTML('beforeend', dialog('told', 'side', ctx.T.askReady)); d = $('#told'); }
      d.innerHTML = head(ctx.T.askReady, ctx) + sentView({ text, c, note: ctx.T.askNote, act: 'close' }, ctx); layers.open(d); d.scrollTop = 0;
    },
    /** Личные данные живут только в памяти страницы и уходят только в текст сообщения */
    send(text, c) { c = cfg.channels.includes(c) ? c : cfg.channels[0]; app.sent = { text, c }; app.track('order_sent'); openMessenger(c, cfg.contacts[c], text); return app.sent; }
  };
  /** Метрика есть только в боевом режиме. В нее уходит одно имя цели, без текста и данных покупателя. */
  app.track = goal => { if (cfg.metrika) globalThis.ym?.(cfg.metrika, 'reachGoal', goal); };
  app.seen = it => { if (cfg.metrika) globalThis.ym?.(cfg.metrika, 'hit', new URL(ctx.href(it), document.baseURI).href, { title: it.name }); };
  app.cart = createCart({ store, catalog: () => app.cat, fields: cfg.fields, promos: cfg.promos, delivery: cfg.delivery, single: cfg.single });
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
    ask: el => app.ask(ctx.T.helloAsk, el.dataset.c), askOwn: () => app.ask(ctx.T.helloOwn || ctx.T.helloAsk), askQ: () => app.ask(app.st.q ? ctx.t('helloQ', { q: app.st.q }) : ctx.T.helloAsk), look: el => app.ask(ctx.t('helloLook', { name: el.dataset.n })),
    edit: () => app.onEdit?.(),
    finish: () => { app.onFinish?.(); app.onFinish = null; layers.size ? layers.closeAll() : app.closeForm?.(); },
    again: el => openMessenger(el.dataset.c, cfg.contacts[el.dataset.c], app.sent.text),
    copy: async el => { const ok = await copyText(app.sent.text), s = $('span', el); s.textContent = ok ? ctx.T.copied : ctx.T.copyFail; setTimeout(() => { if (el.isConnected) s.textContent = ctx.T.copy; }, 2200); }
  }, ...mods.map(m => m.acts?.(app) || {}), ...addons.map(a => a.acts?.(app) || {}),
    paged && { home: () => leave(null, ''), find: () => leave({ find: 1 }), section: el => leave({ section: el.dataset.s, filters: {}, q: '' }) }));
  // Ссылки внутри страницы: в боевом режиме адреса считаются от главной, поэтому без этого страница бы перезагружалась
  if (cfg.live) document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]:not([data-act])'), t = a && $(a.getAttribute('href')); if (t) { e.preventDefault(); t.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); t.focus({ preventScroll: true }); } });

  // Фото не загрузилось (ссылка из таблицы устарела) - карточка с названием вместо дыры
  document.addEventListener('error', e => { const i = e.target; if (i.tagName === 'IMG' && i.closest('.shot')) { const b = document.createElement('span'); b.className = 'nop'; b.innerHTML = '<b aria-hidden="true"></b>'; b.firstChild.textContent = i.alt; i.replaceWith(b); } }, true);
  // Вниз - шапка тоньше, поиск и фильтры спрятаны. Вверх - все вернулось.
  let y0 = 0; const html = document.documentElement, onScroll = () => { const y = Math.max(0, scrollY); html.classList.toggle('past', y > 6); html.classList.toggle('stuck', ($('#list')?.getBoundingClientRect().top ?? 999) < 190); if (Math.abs(y - y0) > 8 || y < 80) { html.classList.toggle('down', y > y0 && y > 80); y0 = y; } };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  mods.forEach(m => m.init?.(app)); addons.forEach(a => (!paged || !a.view) && a.init?.(app));
  // Вернулись назад или открыли вторую вкладку: корзина и избранное берутся заново, а не из старой памяти
  addEventListener('storage', () => store.sync()); addEventListener('pageshow', e => { if (e.persisted) store.sync(); });
  store.on(() => { ctx.favs = store.get().favs; mods.forEach(m => m.badge?.(app)); }); mods.forEach(m => m.badge?.(app));
  app.draw(); reveal();
  const id = decodeURIComponent(location.hash.slice(1)); if (id && app.cat.get(id) && app.openItem) { history.replaceState(null, '', location.pathname + location.search); app.hero?.stop(); app.openItem(id); }
  try { const want = !paged && JSON.parse(sessionStorage.getItem(goKey)); if (want) { sessionStorage.removeItem(goKey); const { find, ...st } = want; if (Object.keys(st).length) app.set(st, false); app.toCatalog(); if (find) $('#q')?.focus({ preventScroll: true }); } } catch { /* приватный режим */ }

  if (cfg.sheet) loadSheet({ url: cfg.sheet, fields: cfg.fields, sections: cfg.sections, check: l => validate(l, cfg.fields, cfg.sections) }).then(list => { if (!list) return; const was = new Map(ctx.items.map(i => [String(i.id), i])); app.cat = make(list.map(i => ({ ...i, photos: i.photos?.length ? i.photos : was.get(String(i.id))?.photos || [] }))); app.draw(); if (paged) app.showPage(); mods.forEach(m => m.badge?.(app)); });
  return app;
}
