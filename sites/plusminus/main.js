import { createCatalog, toggle } from '../../base/core/catalog.js';
import { createStore } from '../../base/core/store.js';
import { createCart } from '../../base/core/cart.js';
import { validate } from '../../base/core/fields.js';
import { loadSheet } from '../../base/core/source.js';
import { inStock, preselect, resolve } from '../../base/core/variants.js';
import { orderText } from '../../base/core/messages.js';
import { copyText, openMessenger } from '../../base/core/messenger.js';
import { bindForm } from '../../base/core/forms.js';
import { $, $$, act, calm, fly, gallery, layers, morph, reveal, toast } from '../../base/core/ui.js';
import { plural } from '../../base/core/util.js';
import * as V from './page.js';
import { initHero } from './hero.js';

const { config: cfg, items, photos } = JSON.parse($('#data').textContent);
const store = createStore({ cart: [], favs: [] }, { key: `demo:${cfg.id}`, pick: s => ({ cart: s.cart, favs: s.favs }) });
const make = list => createCatalog({ items: list, fields: cfg.fields, sections: cfg.sections });
let cat = make(items);
const cart = createCart({ store, catalog: () => cat, fields: cfg.fields, promos: cfg.promos, delivery: cfg.delivery });

let st = { section: null, q: '', filters: { warm: cfg.start }, sort: 'default' };
let temp = cfg.start;                    // погода, выбранная на первом экране: подсказки в карточках помнят ее, даже если фильтр снят
let way = cfg.delivery[0].id, form = {}; // данные покупателя живут только в памяти страницы
let cur = null, sel = {}, sent = null;

/* ---------- каталог ---------- */
const at = t => cat.query({ ...st, q: '', section: null, filters: { warm: t } }).total;
/** Куда вести из последней плитки: на соседнюю холодную сцену, с самой холодной - на теплую */
const nextScene = () => { const i = cfg.scenes.findIndex(s => s.t === st.filters.warm); if (i < 0) return null; const s = cfg.scenes[i + 1] || cfg.scenes[0]; const q = f => cat.query({ ...st, q: '', section: null, filters: { warm: f } }).items, now = new Set(q(st.filters.warm).map(x => x.id)), it = q(s.t).find(x => !now.has(x.id)); return { t: s.t, n: at(s.t), photo: it?.photos[0] }; };

function draw(anim) {
  const paint = () => {
    const r = cat.query(st), only = Object.entries(st.filters).every(([k, v]) => k === 'warm' || !v || !v.length) && !st.q;
    $('#catN').textContent = V.thing(cfg, r.total);
    $('#catFor').textContent = st.filters.warm != null ? `на ${V.deg(st.filters.warm)}` : only && !st.section ? 'в магазине' : 'нашлось';
    $('#list').innerHTML = V.grid(r.items, { cfg, photos, temp: st.filters.warm, q: st.q, favs: store.get().favs, next: only ? nextScene() : null });
    const active = cat.active(st);
    $('#chips').innerHTML = V.chipsView({ sections: cat.sections, state: st, active, all: cat.items.length });
    const n = active.filter(a => a.key !== 'warm').length; $('#filN').hidden = !n; $('#filN').textContent = n;
    if ($('#q').value !== st.q) $('#q').value = st.q;
    for (const s of $$('[data-count]')) s.textContent = V.thing(cfg, cat.query({ filters: { weather: [s.dataset.count] } }).total);
  };
  if (anim && !layers.size) morph(paint, { before: () => document.documentElement.classList.add('vt-list'), done: () => document.documentElement.classList.remove('vt-list') }); else paint();
}
const setState = (patch, anim = true) => { st = { ...st, ...patch }; draw(anim); if ($('#filters').open) drawFilters(); };
const toCatalog = () => { const go = () => { const c = $('#catalog'); c.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); c.focus({ preventScroll: true }); }; if (layers.size) { layers.closeAll(); setTimeout(go, 120); } else go(); };

function drawFilters() {
  const d = $('#filters'), y = $('#fbody')?.scrollTop || 0, f = document.activeElement?.dataset;
  d.innerHTML = V.filtersView({ facets: cat.facets(st), state: st, sorts: cat.sorts, total: cat.query(st).total, cfg });
  $('#fbody').scrollTop = y;
  if (f?.act) $$(`[data-act="${f.act}"]`, d).find(b => b.dataset.k === f.k && b.dataset.v === f.v && b.dataset.t === f.t)?.focus({ preventScroll: true });
}

/* ---------- карточка ---------- */
const fits = (it, t) => it.fields.warm && t >= it.fields.warm[0] && t <= it.fields.warm[1];
function drawItem(keepScroll) {
  const it = cur, d = $('#item'), t = temp, near = cat.items.filter(x => x.id !== it.id && inStock(x) && fits(x, t));
  const dist = x => Math.abs((x.fields.warm?.[0] ?? 0) - (it.fields.warm?.[0] ?? 0)) + (x.section[0] === it.section[0] ? 0 : 50) + (x.fields.type === it.fields.type ? 0 : 6);
  const pool = [...near].sort((a, b) => dist(a) - dist(b)), y = d.scrollTop, gx = $('#gal')?.scrollLeft;
  d.innerHTML = V.itemView(it, { cfg, photos, sel, temp: t, r: resolve(it, cfg.fields, sel), better: pool[0], fav: store.get().favs.includes(it.id), inCart: Object.keys(sel).length > 0 && cart.has(it.id, sel), like: (fits(it, t) ? pool : cat.items.filter(x => x.id !== it.id && inStock(x)).sort((a, b) => dist(a) - dist(b))).slice(0, 4) });
  if (keepScroll) { d.scrollTop = y; $('#gal').scrollLeft = gx; } else d.scrollTop = 0;
  gallery($('#gal'), (i, n) => { if ($('#galN')) $('#galN').textContent = `${i + 1}/${n}`; });
}
function openItem(id, from) {
  const it = cat.get(id); if (!it) return;
  cur = it; sel = preselect(it, cfg.fields);
  const d = $('#item'), src = from?.querySelector?.('.shot img, img');
  const same = s => $$('#list .card').find(c => c.dataset.id === String(cur?.id))?.querySelector('.shot img');
  if (d.open) { morph(() => { drawItem(); layers.replaceHash('#' + id); }); return; }
  morph(() => { drawItem(); layers.open(d, { hash: '#' + id, leave: shut => {
    const back = same(); const vis = back && (r => r.bottom > 0 && r.top < innerHeight)(back.getBoundingClientRect());
    const img = $('#gal img');
    morph(shut, { before: () => { if (vis && img) img.style.viewTransitionName = 'shot'; }, after: () => { if (img) img.style.viewTransitionName = ''; if (vis) back.style.viewTransitionName = 'shot'; }, done: () => { if (back) back.style.viewTransitionName = ''; } });
  } }); }, { before: () => src && (src.style.viewTransitionName = 'shot'), after: () => { if (src) { src.style.viewTransitionName = ''; $('#gal img').style.viewTransitionName = 'shot'; } }, done: () => { const g = $('#gal img'); if (g) g.style.viewTransitionName = ''; } });
}

/* ---------- корзина ---------- */
const needAddr = () => cfg.delivery.find(d => d.id === way)?.address;
function drawCart() {
  const d = $('#cart'), y = d.scrollTop;
  if (sent) { d.innerHTML = V.sentView(sent.text, sent.c); return; }
  d.innerHTML = V.cartView({ lines: cart.lines(), totals: cart.totals(way), cfg, photos, way, temp });
  d.scrollTop = y;
  const f = $('#order'); if (!f) return;
  for (const [k, v] of Object.entries(form)) if (f.elements[k] && k !== 'way') f.elements[k].value = v;
  f.addEventListener('input', e => {
    if (e.target.name === 'way') { way = e.target.value; $('#addrBox').hidden = !needAddr(); $('#sum').innerHTML = V.cartSum(cart.totals(way)); }
    else form[e.target.name] = e.target.value;
  });
  bindForm(f, (data, c) => {
    if (!needAddr()) delete data.address;
    const text = orderText({ lines: cart.lines(), totals: cart.totals(way), data, hello: 'Здравствуйте! Хочу заказать с сайта:' });
    c = cfg.channels.includes(c) ? c : cfg.channels[0];
    sent = { text, c }; openMessenger(c, cfg.contacts[c], text);
    morph(() => { drawCart(); $('#cart').scrollTop = 0; }, { before: () => document.documentElement.classList.add('vt-sent'), done: () => document.documentElement.classList.remove('vt-sent') });
    $('#cart [data-act="close"]')?.focus();
  });
}
function openCart() { drawCart(); layers.open($('#cart'), { onClose: () => { if (sent) sent = null; } }); }
function refreshLines() { // меняем только список и суммы, чтобы не сбить ввод в форме
  const ls = cart.lines(); if (!ls.length || !$('#lns')) return drawCart();
  $('#lns').innerHTML = V.cartLines(ls, photos); $('#sum').innerHTML = V.cartSum(cart.totals(way));
}
const badge = () => { const n = cart.count(), f = store.get().favs.length; $('#bagN').hidden = !n; $('#bagN').textContent = n; $('#bag').setAttribute('aria-label', n ? `Корзина, ${V.thing(cfg, n)}` : 'Корзина'); $('#favN').hidden = !f; $('#favN').textContent = f; };

const drawFavs = () => { $('#favs').innerHTML = V.favsView(store.get().favs.map(id => cat.get(id)).filter(Boolean), { photos }); };
const ask = (text, c = cfg.channels[0]) => openMessenger(c, cfg.contacts[c], text);
const askSize = () => { const o = $('.opt'), h = $('#hint'); h.textContent = 'Сначала выберите размер'; h.classList.add('warn'); o?.classList.remove('shake'); void o?.offsetWidth; o?.classList.add('shake'); o?.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); o?.querySelector('button:not(.out)')?.focus({ preventScroll: true }); };

act({
  open: (el) => openItem(el.dataset.id, el), swap: el => openItem(el.dataset.id),
  close: () => layers.close(), home: () => scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }),
  toCatalog, scene: el => hero.go(+el.dataset.i, true),
  temp: el => { const v = el.dataset.t === '' ? null : +el.dataset.t; if (v != null) { temp = v; hero.set(v); } setState({ filters: { ...st.filters, warm: v } }); if (el.closest('.next')) toCatalog(); },
  section: el => { setState({ section: el.dataset.s === 'all' ? null : el.dataset.s, ...(el.closest('.nav') ? { filters: {}, q: '' } : {}) }); if (el.closest('.nav')) toCatalog(); },
  weather: el => { setState({ section: null, q: '', filters: { weather: [el.dataset.w] } }, false); toCatalog(); },
  find: () => { toCatalog(); $('#q').focus({ preventScroll: true }); },
  filters: () => { drawFilters(); layers.open($('#filters')); },
  facet: el => setState({ filters: toggle(st.filters, el.dataset.k, el.dataset.v === 'true' ? true : el.dataset.v) }),
  unfilter: el => setState({ filters: el.dataset.v ? toggle(st.filters, el.dataset.k, el.dataset.v === 'true' ? true : el.dataset.v) : { ...st.filters, [el.dataset.k]: null } }),
  sort: el => setState({ sort: el.dataset.v }), reset: () => setState({ filters: {}, q: '', section: null, sort: 'default' }),
  fav: el => {
    const id = el.dataset.id, f = store.get().favs, on = !f.includes(id); store.set({ favs: on ? [...f, id] : f.filter(x => x !== id) });
    $$(`.fav[data-id="${CSS.escape(id)}"]`).forEach(b => { b.setAttribute('aria-pressed', on); if (on) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } });
    if ($('#favs').open) drawFavs();
  },
  favs: () => { drawFavs(); layers.open($('#favs')); },
  pick: el => { sel = { ...sel, [el.dataset.k]: el.dataset.v }; drawItem(true); $(`#opt-${el.dataset.k} [aria-pressed="true"]`)?.focus({ preventScroll: true }); },
  add: async el => {
    const r = resolve(cur, cfg.fields, sel); if (r.missing.length) return askSize();
    if (!cart.add(cur.id, sel)) return toast('Больше нет в наличии');
    drawItem(true); const g = $('#gal'), img = g.children[Math.round(g.scrollLeft / Math.max(1, g.clientWidth))] || g.children[0];
    $('#item .buy .btn').focus({ preventScroll: true });
    await fly(innerWidth < 900 ? img : g.children[0], $('#item .buy .btn')); toast('Добавили. Меряйте дома');
  },
  notify: () => { const v = Object.values(sel).join(', '); ask(`Здравствуйте! Напишите, пожалуйста, когда появится: ${cur.name}${v ? `, ${v}` : ''}.`); },
  cart: openCart,
  qty: el => { const k = el.dataset.k; cart.setQty(k, +el.dataset.q); refreshLines(); $$('#lns [data-act="qty"]').find(b => b.dataset.k === k && !b.disabled)?.focus({ preventScroll: true }); },
  again: el => openMessenger(el.dataset.c, cfg.contacts[el.dataset.c], sent.text),
  copy: async el => { const ok = await copyText(sent.text); $('span', el).textContent = ok ? 'Скопировали' : 'Не вышло, выделите текст выше'; setTimeout(() => { if (el.isConnected) $('span', el).textContent = 'Скопировать текст'; }, 2200); },
  finish: () => { cart.clear(); sent = null; layers.closeAll(); toast('Спасибо! Тепло одевайтесь'); },
  look: el => ask(`Здравствуйте! Понравился образ с сайта: ${el.dataset.n}. Что есть в наличии?`),
  ask: el => ask('Здравствуйте! Подскажите, пожалуйста, по верхней одежде.', el.dataset.c),
  privacy: () => { $('#privacy').innerHTML = V.privacyView(cfg); layers.open($('#privacy')); }
});

let qt; $('#q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => setState({ q: e.target.value.trim(), filters: e.target.value.trim() ? { ...st.filters, warm: null } : st.filters }, false), 140); });
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
$('#filters').addEventListener('change', e => { const { range, i } = e.target.dataset; if (!range) return; const v = [...(st.filters[range] || [null, null])], n = e.target.value.replace(/\D/g, ''); v[i] = n ? +n : null; setState({ filters: { ...st.filters, [range]: v[0] == null && v[1] == null ? null : v } }); });

/* ---------- старт ---------- */
const hero = initHero(cfg, { photos,
  count: t => at(t), label: n => V.thing(cfg, n), deg: V.deg,
  // Каталог следует за погодой, пока посетитель сам не настроил фильтры
  onSettle: (t, byUser) => { const follow = st.filters.warm === temp || byUser; temp = t; if (follow) { st = { ...st, filters: { ...st.filters, warm: t } }; draw(); } }
});
store.on(badge); badge(); draw(); reveal();
const openFromHash = () => { const id = decodeURIComponent(location.hash.slice(1)); if (id && cat.get(id)) { history.replaceState(null, '', location.pathname + location.search); hero.stop(); openItem(id); } };
openFromHash();
new IntersectionObserver(([e]) => document.documentElement.classList.toggle('past', !e.isIntersecting), { rootMargin: '-60px 0px 0px' }).observe($('#hero'));

if (cfg.sheet) loadSheet({ url: cfg.sheet, fields: cfg.fields, sections: cfg.sections, check: l => validate(l, cfg.fields, cfg.sections) }).then(list => { if (!list) return; const was = new Map(items.map(i => [String(i.id), i])); cat = make(list.map(i => ({ ...i, photos: i.photos?.length ? i.photos : was.get(String(i.id))?.photos || [] }))); draw(); badge(); });
