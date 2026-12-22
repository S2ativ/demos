import { esc, raw, I, inStock, price, shot, favBtn } from '../ctx.js';
import { $, $$, layers, morph } from '../core/ui.js';
/**
 * Каталог. kind: wall - стена вплотную; columns - на телефоне две колонки со сдвигом, шире - три ровные, последний товар дополняет ряд своим описанием; shelves - полки по разделам, листаются вбок.
 * card: plain - подпись под фото; tag - цена ярлыком на фото; row - фото сбоку, текст рядом.
 * Показывает по o.step штук (24), остальное по кнопке. Подходящее к выбору с первого экрана стоит первым, спрятать остальное можно только нажатием.
 */
const STEP = 24, opt = ctx => ctx.cfg.page.find(o => o.s === 'grid') || {};
export function card(it, i, n, ctx, o, last) {
  const kind = o.card || 'plain', big = o.kind !== 'shelves' && o.big !== false && kind !== 'row' && i % 9 === 0 && n > 3, ok = inStock(it), sizes = `(min-width:900px) ${Math.round(100 / (o.cols || 4))}vw, ${big ? 100 : 50}vw`;
  return `<li class="card card-${kind}${big ? ' big' : ''}${ok ? '' : ' gone'}" data-id="${raw(it.id)}"><a href="${raw(ctx.href(it))}" data-act="open" data-id="${raw(it.id)}">
<span class="shot">${shot(ctx, it.photos?.[0], it.name, { sizes })}${ok ? it.badge ? `<em>${esc(it.badge)}</em>` : '' : `<em class="no">${esc(ctx.T.noStock)}</em>`}</span>
<span class="cap"><span class="nm">${esc(it.name)}</span><span class="pr">${price(it, ctx)}</span>${ctx.add('card', it)}${last && it.text ? `<span class="last1">${esc(it.text)}</span>` : ''}</span></a>${favBtn(it, ctx.favs.includes(String(it.id)), ctx)}</li>`;
}
const nothing = ctx => `<div class="none"><h3>${ctx.q ? esc(ctx.t('nothingFor', { q: ctx.q })) : esc(ctx.T.nothing)}</h3><p>${esc(ctx.q ? ctx.T.nothingHintQ : ctx.T.nothingHint)}</p><button class="btn" data-act="reset">${ctx.t('showAll', { n: ctx.items.length })}</button></div>`;
/** plain: обычная сетка вместо полок, когда ищут или фильтруют */
export function list(items, ctx, o, shown = STEP, plain) {
  if (!items.length) return nothing(ctx);
  if (o.kind === 'shelves' && !plain) return ctx.cfg.sections.map(s => [s, items.filter(i => [].concat(i.section || []).includes(s.id))]).filter(([, l]) => l.length).map(([s, l]) => `<section class="shelf" aria-labelledby="sh-${s.id}"><div class="shh"><h3 id="sh-${s.id}">${esc(s.label)}</h3>${l.length > 4 ? `<button class="lnk" data-act="shelf" data-s="${s.id}">${ctx.t('shelfAll', { n: l.length })}</button>` : ''}</div><ul class="rail" tabindex="-1">${l.slice(0, 12).map((it, i) => card(it, i, l.length, ctx, o)).join('')}</ul></section>`).join('');
  const rest = items.length - shown, kind = o.kind === 'shelves' ? 'wall' : o.kind || 'wall';
  return `<ul class="grid grid-${kind}" style="--cols:${o.cols || 4}">${items.slice(0, shown).map((it, i, l) => card(it, i, items.length, ctx, o, kind === 'columns' && i === l.length - 1)).join('')}</ul>${rest > 0 ? `<div class="more"><button class="btn line" data-act="more">${ctx.t('more', { n: Math.min(rest, STEP) })}</button></div>` : ''}`;
}

export function view(ctx, o) {
  const { cfg, T } = ctx;
  return `<section class="cat" id="catalog" tabindex="-1" aria-labelledby="catT"><h2 id="catT"><span id="catN">${ctx.n(ctx.items.length)}</span> <span id="catFor">${esc(T.inShop)}</span></h2>
<div class="tools" id="tools"><label class="find">${I.search}<span class="sr">${esc(T.searchLabel)}</span><input id="q" type="search" placeholder="${raw(T.search)}" autocomplete="off" enterkeyhint="search"></label><button class="tool" data-act="filters" id="filterBtn">${I.filter}<span>${esc(T.filters)}</span><span class="dot" id="filN" hidden></span></button></div>
<div class="chips" id="chips"></div><p class="res" id="res"></p>
<div id="list">${list(ctx.items, ctx, o)}</div>${cfg.note ? `<p class="note">${esc(cfg.note)}</p>` : ''}</section>`;
}

const fits = (app, s) => { const ok = new Set(app.cat.query({ filters: s.match }).items); return i => ok.has(i); };
export const byScene = (app, l) => { const s = app.ctx.scene; if (!s?.match || app.st.sort !== 'default' || app.st.q) return l; const f = fits(app, s); return [...l].sort((a, b) => inStock(b) - inStock(a) || f(b) - f(a)); };
export { fits };

let shown = STEP; const key = app => `shown:${app.cfg.id}`;
export function draw(app, anim) {
  const { ctx, cat, st } = app, o = opt(ctx), paint = () => {
    ctx.q = st.q; const fresh = app.fresh; if (app.fresh) { shown = STEP; app.fresh = false; try { sessionStorage.removeItem(key(app)); } catch { /* нет */ } }
    const s = ctx.scene, r = cat.query(st), act = cat.active(st), mk = s?.match && Object.keys(s.match)[0], only = mk && st.filters[mk] != null && String([].concat(st.filters[mk])) === String([].concat(s.match[mk])), chips = act.filter(a => !(only && a.key === mk)), some = act.length > 0 || !!st.q || !!st.section;
    $('#catN').textContent = ctx.n(r.total); $('#catFor').textContent = only && act.length === [].concat(s.match[mk]).length ? s.what : some ? ctx.T.found : ctx.T.inShop;
    $('#list').innerHTML = list(byScene(app, r.items), ctx, o, shown, some || st.sort !== 'default' || !!s?.match);
    $('#chips').innerHTML = `${s?.match ? `<button data-act="only" aria-pressed="${!!only}">${esc(only ? s.what : ctx.t('only', { what: s.what }))}${only ? ' ' + I.close : ''}</button>` : ''}${cat.sections.length > 1 ? `<button data-act="section" data-s="all" aria-pressed="${!st.section}">${esc(ctx.T.all)}</button>${cat.sections.map(x => `<button data-act="section" data-s="${x.id}" aria-pressed="${st.section === x.id}">${esc(x.label)}</button>`).join('')}` : ''}${chips.map(a => `<button class="on" data-act="unfilter" data-k="${a.key}" data-v="${raw(Array.isArray(a.value) || cat.fields[a.key].kind === 'span' ? '' : a.value)}" aria-label="Убрать: ${esc(a.label)}">${esc(a.label)} ${I.close}</button>`).join('')}`;
    $('#res').innerHTML = some && r.total ? `<button data-act="reset">${ctx.t('showAll', { n: cat.items.length })}</button>` : s?.match && st.sort === 'default' ? esc(ctx.t('sortedFor', { what: s.what })) : '';
    $('#filN').hidden = !chips.length; $('#filN').textContent = chips.length; if ($('#q').value !== st.q) $('#q').value = st.q;
    if (fresh && $('#list').getBoundingClientRect().top < 0) $('#catalog').scrollIntoView({ behavior: 'instant' });   // искали из середины списка: он стал другим, показываем его начало
  };
  const cls = document.documentElement.classList;
  if (anim && !layers.size) morph(paint, { before: () => cls.add('vt-list'), done: () => cls.remove('vt-list') }); else paint();
}
export const acts = app => ({
  find: () => { app.toCatalog(); $('#q').focus({ preventScroll: true }); },
  only: () => { const m = app.ctx.scene.match, k = Object.keys(m)[0], v = [].concat(m[k]), arr = app.cat.fields[k].kind !== 'span'; app.set({ filters: { ...app.st.filters, [k]: app.st.filters[k] != null ? null : arr ? v : v[0] } }); },
  shelf: el => { app.set({ section: el.dataset.s }); app.toCatalog(); },
  more: () => { const was = shown; shown += STEP; try { sessionStorage.setItem(key(app), shown); } catch { /* нет */ } app.draw(false); $$('#list .card > a')[was]?.focus({ preventScroll: true }); }
});
export function init(app) {
  try { shown = +sessionStorage.getItem(key(app)) || STEP; } catch { /* приватный режим */ }
  let qt; const q = $('#q'); q.addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => app.set({ q: e.target.value.trim() }, false), 140); });
  q.addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
}
