import { esc, raw, I, inStock, price, timed, wished, shot, favBtn } from '../ctx.js';
import { $, $$, layers, morph } from '../core/ui.js';
import { brief } from '../core/fields.js';
/**
 * Каталог. kind: wall - стена вплотную; columns - на телефоне две колонки со сдвигом, шире - три ровные; shelves - полки по разделам, листаются вбок.
 * price - прайс строками по разделам: название, поля с card: true, цена. Для услуг, фото не нужны.
 * title: 'Цены на работы' - свой заголовок вместо «18 работ с ценами».
 * filters: false убирает кнопку фильтров, если фильтровать нечего.
 * card: plain - подпись под фото; tag - цена ярлыком на фото; row - фото сбоку, текст рядом.
 * Последний неполный ряд закрывает плитка «Не нашли?» (fill): подписи у всех товаров одинаковые, дырок нет ни на какой ширине.
 * tile: true - плитка есть всегда: ряд полный, значит она занимает свой ряд целиком (для «сделаем по вашей картинке»).
 * Крупной на телефоне бывает только вещь, которую можно купить, не чаще одной на 8 (bigs).
 * Показывает по o.step штук (24), остальное по кнопке. Подходящее к выбору с первого экрана стоит первым, спрятать остальное можно только нажатием.
 */
const STEP = 24, opt = ctx => ctx.cfg.page.find(o => o.s === 'grid') || {};
/** Какие размеры есть, одной строкой под ценой: { s: 'grid', range: 'size' } */
const range = (it, ctx, o) => { const f = o.range && ctx.cfg.fields[o.range], v = f ? [...new Set((it.variants || []).filter(x => x.stock !== 0).map(x => String(x[o.range])))].sort((a, b) => f.order.indexOf(a) - f.order.indexOf(b)) : []; return v.length ? `<small class="rng">${esc(f.label)} ${esc(v.length > 1 ? `${v[0]}-${v.at(-1)}` : v[0])}</small>` : ''; };
/** Человек выбрал вариант на первом экране: под ценой пишем, за что она */
const want = (it, ctx) => { const w = wished(it, ctx); return w ? `<small class="rng">${esc(w.label)}</small>` : ''; };
const line = (it, ctx) => { const b = brief(timed(it, ctx), ctx.cfg.fields), ok = inStock(it); return `<li class="card card-line${ok ? '' : ' gone'}" data-id="${raw(it.id)}"><a href="${raw(ctx.href(it))}" data-act="open" data-id="${raw(it.id)}"><span class="cap"><span class="nm">${esc(it.name)}</span>${b || !ok ? `<span class="sm">${esc(ok ? b : ctx.T.noStock)}</span>` : ''}</span><span class="pr">${price(it, ctx)}</span>${I.right}</a></li>`; };
export function card(it, ctx, o, big) {
  const kind = o.card || 'plain', ok = inStock(it), sizes = `(min-width:900px) ${Math.round(100 / (o.cols || 4))}vw, ${big ? 100 : 50}vw`;
  return `<li class="card card-${kind}${big ? ' big' : ''}${ok ? '' : ' gone'}" data-id="${raw(it.id)}"><a href="${raw(ctx.href(it))}" data-act="open" data-id="${raw(it.id)}">
<span class="shot">${shot(ctx, it.photos?.[0], it.name, { sizes })}${ok ? it.badge ? `<em>${esc(it.badge)}</em>` : '' : `<em class="no">${esc(ctx.T.noStock)}</em>`}</span>
<span class="cap"><span class="nm">${esc(it.name)}</span><span class="pr">${price(it, ctx)}</span>${ctx.want ? want(it, ctx) : range(it, ctx, o)}${ctx.add('card', it)}</span></a>${favBtn(it, ctx.favs.includes(String(it.id)), ctx)}</li>`;
}
/** Какие карточки крупные на телефоне: в наличии, с начала ряда, не чаще одной на 8. Лишнюю убираем, чтобы последний ряд был полным. */
export function bigs(items, o) {
  if (o.kind === 'shelves' || o.kind === 'price' || o.big === false || o.card === 'row' || items.length < 4) return new Set();
  const out = []; let cells = 0, since = 8;
  items.forEach((it, i) => { if (since >= 8 && cells % 2 === 0 && inStock(it)) { out.push(i); cells += 2; since = 0; } else { cells++; since++; } });
  if (cells % 2 && out.length) out.pop(); return new Set(out);
}
/** Плитка в конце: закрывает неполный ряд. Сколько колонок свободно, посчитано для каждой ширины сразу (классы z-* прячут ее там, где ряд полный). */
function fill(n, big, ctx, o) {
  const row = o.card === 'row', cols = row ? 2 : o.kind === 'columns' ? 3 : o.cols || 4, left = (cells, c) => (c - cells % c) % c || (o.tile ? c : 0), f = { s: row ? 0 : left(n + big, 2), t: left(row ? n : n + big * 2, row ? 2 : 3), m: left(n, row ? 2 : 3), l: left(n, cols), w: left(n, 4) };
  return Object.values(f).some(Boolean) ? tile(ctx, f) : '';
}
function tile(ctx, f, x) { const c = ctx.cfg.channels[0], T = { ...ctx.T, ...x };
  return `<li class="fill ${Object.entries(f).filter(([, v]) => !v).map(([k]) => 'z-' + k).join(' ')}" style="${Object.entries(f).map(([k, v]) => `--${k}:${v || 1}`).join(';')}"><h3>${esc(T.fillTitle)}</h3><p>${esc(T.fillText)}</p><button class="btn" data-act="askOwn" data-c="${c}">${esc(T.fillGo)}</button></li>`;
}
const nothing = ctx => `<div class="none"><h3>${ctx.q ? esc(ctx.t('nothingFor', { q: ctx.q })) : esc(ctx.T.nothing)}</h3><p>${esc(ctx.q ? ctx.T.nothingHintQ : ctx.T.nothingHint)}</p>${ctx.q ? `<button class="btn" data-act="askQ">${esc(ctx.T.nothingAsk)}</button><button class="lnk" data-act="reset">` : '<button class="btn" data-act="reset">'}${ctx.t('showAll', { n: ctx.items.length })}</button></div>`;
/** plain: обычная сетка вместо полок, когда ищут или фильтруют */
export function list(items, ctx, o, shown = STEP, plain) {
  if (!items.length) return nothing(ctx);
  let k = 0; if (o.kind === 'shelves' && !plain) return ctx.cfg.sections.map(s => [s, items.filter(i => [].concat(i.section || []).includes(s.id))]).filter(([, l]) => l.length).map(([s, l]) => `<section class="shelf" aria-labelledby="sh-${s.id}"><div class="shh"><h3 id="sh-${s.id}">${esc(s.label)}</h3>${l.length > 4 ? `<button class="lnk" data-act="shelf" data-s="${s.id}">${ctx.t('shelfAll', { n: l.length })}</button>` : ''}</div><ul class="rail" tabindex="-1">${l.slice(0, 12).map((it, i) => card(it, ctx, o)).join('')}${l.length < 4 ? tile(ctx, {}, o.fills?.[k++]) : ''}</ul></section>`).join('');
  if (o.kind === 'price') {
    const l = items.slice(0, shown), rest = items.length - shown, ul = l => `<ul class="grid grid-price">${l.map(it => line(it, ctx)).join('')}</ul>`, S = ctx.cfg.sections, seen = new Set(), own = s => l.filter(i => !seen.has(i) && [].concat(i.section || []).includes(s.id) && seen.add(i));
    return `<div class="pgs">${plain || S.length < 2 ? ul(l) : S.map(s => [s, own(s)]).filter(([, l]) => l.length).map(([s, l]) => `<section class="pg" aria-labelledby="pg-${s.id}"><h3 id="pg-${s.id}">${esc(s.label)}</h3>${ul(l)}</section>`).join('')}</div>${rest > 0 ? `<div class="more"><button class="btn line" data-act="more">${ctx.t('more', { n: Math.min(rest, STEP) })}</button></div>` : ''}`;
  }
  const rest = items.length - shown, kind = o.kind === 'shelves' ? 'wall' : o.kind || 'wall', p = { ...o, kind }, l = items.slice(0, shown), b = bigs(l, p);
  return `<ul class="grid grid-${kind}" style="--cols:${o.cols || 4}">${l.map((it, i) => card(it, ctx, p, b.has(i))).join('')}${rest > 0 ? '' : fill(l.length, b.size, ctx, p)}</ul>${rest > 0 ? `<div class="more"><button class="btn line" data-act="more">${ctx.t('more', { n: Math.min(rest, STEP) })}</button></div>` : ''}`;
}

export function view(ctx, o) {
  const { cfg, T } = ctx;
  return `<section class="cat" id="catalog" tabindex="-1" aria-labelledby="catT"><h2 id="catT">${o.title ? `<span id="catN">${esc(o.title)}</span> <span id="catFor"></span>` : `<span id="catN">${ctx.n(ctx.items.length)}</span> <span id="catFor">${esc(T.inShop)}</span>`}</h2>
<div class="tools" id="tools"><label class="find">${I.search}<span class="sr">${esc(T.searchLabel)}</span><input id="q" type="search" placeholder="${raw(T.search)}" autocomplete="off" enterkeyhint="search"></label>${o.filters === false ? '' : `<button class="tool" data-act="filters" id="filterBtn">${I.filter}<span>${esc(T.filters)}</span><span class="dot" id="filN" hidden></span></button>`}</div>
<div class="chips" id="chips"></div><p class="res" id="res">${esc(ctx.want?.text || '')}</p>${o.legend ? `<p class="legend">${o.sign ? '<i aria-hidden="true"></i>' : ''}${esc(o.legend)}${o.kind === 'price' && cfg.note ? `. ${esc(cfg.note)}` : ''}</p>` : ''}
<div id="list">${list(ctx.items, ctx, o)}</div>${cfg.note && !(o.kind === 'price' && o.legend) ? `<p class="note">${esc(cfg.note)}</p>` : ''}</section>`;
}

const fits = (app, s) => { const ok = new Set(app.cat.query({ filters: s.match }).items); return i => ok.has(i); };
export const byScene = (app, l) => { const s = app.ctx.scene; if (!s?.match || app.st.sort !== 'default' || app.st.q) return l; const f = fits(app, s); return [...l].sort((a, b) => inStock(b) - inStock(a) || f(b) - f(a)); };
export { fits };

let shown = STEP; const key = app => `shown:${app.cfg.id}`;
export function draw(app, anim) {
  const { ctx, cat, st } = app, o = opt(ctx), paint = () => {
    ctx.q = st.q; const fresh = app.fresh; if (app.fresh) { shown = STEP; app.fresh = false; try { sessionStorage.removeItem(key(app)); } catch { /* нет */ } }
    const s = ctx.scene, r = cat.query(st), act = cat.active(st), mk = s?.match && Object.keys(s.match)[0], only = mk && st.filters[mk] != null && String([].concat(st.filters[mk])) === String([].concat(s.match[mk])), chips = act.filter(a => !(only && a.key === mk)), some = act.length > 0 || !!st.q || !!st.section;
    const own = o.title && !some; $('#catN').textContent = own ? o.title : ctx.n(r.total); $('#catFor').textContent = own ? '' : only && act.length === [].concat(s.match[mk]).length ? s.what : some ? ctx.T.found : ctx.T.inShop;
    $('#list').innerHTML = list(byScene(app, r.items), ctx, o, shown, some || st.sort !== 'default' || !!s?.match);
    $('#chips').innerHTML = `${s?.match ? `<button data-act="only" aria-pressed="${!!only}">${esc(only ? s.what : ctx.t('only', { what: s.what }))}${only ? ' ' + I.close : ''}</button>` : ''}${cat.sections.length > 1 ? `<button data-act="section" data-s="all" aria-pressed="${!st.section}">${esc(ctx.T.all)}</button>${cat.sections.map(x => `<button data-act="section" data-s="${x.id}" aria-pressed="${st.section === x.id}">${esc(x.label)}</button>`).join('')}` : ''}${chips.map(a => `<button class="on" data-act="unfilter" data-k="${a.key}" data-v="${raw(Array.isArray(a.value) || cat.fields[a.key].kind === 'span' ? '' : a.value)}" aria-label="Убрать: ${esc(a.label)}">${esc(a.label)} ${I.close}</button>`).join('')}`;
    $('#res').innerHTML = some && r.total ? `<button data-act="reset">${ctx.t('showAll', { n: cat.items.length })}</button>` : s?.match && st.sort === 'default' ? esc(ctx.t('sortedFor', { what: s.what })) : esc(ctx.want?.text || '');
    if ($('#filN')) { $('#filN').hidden = !chips.length; $('#filN').textContent = chips.length; } if ($('#q').value !== st.q) $('#q').value = st.q;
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
