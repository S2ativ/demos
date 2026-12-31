import { esc, raw, longest, I, inStock, money, price, shot, favBtn, timed, wished } from '../ctx.js';
import { dialog } from '../page.js';
import { $, $$, calm, fly, gallery, layers, morph, picture, toast } from '../core/ui.js';
import { openViewer } from '../core/viewer.js';
import { options, preselect, resolve } from '../core/variants.js';
import { show, specs } from '../core/fields.js';
/**
 * Страница товара. Кнопка зависит от goal сайта: cart - в корзину, inquiry - заявка, booking - запись. Нет цены - «узнать цену», нет в наличии - «сообщить».
 * Телефон: сначала выбор варианта, потом описание. Фото ровно такой высоты, чтобы выбор был виден сразу и целиком, над закрепленной кнопкой.
 * В боевом режиме та же разметка работает отдельной страницей (ctx.page).
 * Нет фото и cfg.bare: true (услуги) - страница без пустой рамки, на компьютере узкая панель справа.
 * fields.<поле>.notes: { '1 кг': 'Хватит на 6 гостей' } - подсказка к выбранному варианту.
 * near: ['Доставка завтра', ...] - строки доверия рядом с кнопкой, у товара могут быть свои. Фото целиком и не крупнее исходника, по нажатию на весь экран.
 */
export const dialogs = ctx => (ctx.page ? '' : dialog('item', 'item', 'Карточка')) + dialog('view', 'view', ctx.T.viewer);

/** Кнопки выбора ровными рядами, чтобы одна не висела отдельно: до трех коротких слов - в ряд, семь и больше размеров - в два ряда, восемь весов - по четыре */
const grid = v => { const max = Math.max(...v.map(x => x.length)), n = v.length === 4 ? (max <= 6 ? 4 : 2) : v.length > 4 && v.length % 4 === 0 && max > 3 && max <= 6 ? 4 : v.length === 3 && max <= 14 ? 3 : v.length === 2 && max > 8 && max <= 20 ? 2 : max <= 3 && v.length > 5 ? Math.ceil(v.length / 2) : v.length > 1 && v.length <= 3 && max <= 8 ? v.length : 0; return n ? ` class="even${max > 8 ? ' long' : ''}" style="--n:${n}"` : ''; };
export function render(it, ctx, { sel, r, inCart, like, fits }) {
  const { cfg, T, photos } = ctx, ph = it.photos?.length ? it.photos : [], bare = !ph.length && cfg.bare, opts = options(it, cfg.fields, sel), low = s => s.charAt(0).toLowerCase() + s.slice(1), ok = inStock(it);
  /* цены вариантов разные - пишем их сразу на кнопках */
  const mine = k => v => Object.entries(sel).every(([q, x]) => q === k || v[q] == null || String(v[q]) === String(x)), cost = (o, val) => { const l = (it.variants || []).filter(v => v.price != null && v.stock !== 0 && mine(o.key)(v)); return new Set(l.map(v => v.price)).size > 1 && opts.length === 1 ? `<small>${it.from ? T.from + ' ' : ''}${money(l.find(v => String(v[o.key]) === String(val))?.price ?? it.price)}</small>` : ''; };
  const main = r.out ? ['notify', T.notify] : r.price == null ? ['askPrice', T.askPrice] : cfg.goal === 'inquiry' ? ['inquire', T.inquire] : cfg.goal === 'booking' ? ['book', T.book] : inCart ? ['cart', T.inCart] : ['add', T.add], H = ctx.page ? 'h1' : 'h2', extra = ctx.add('item', it);
  return `${ctx.page ? `<a class="lnk back" href="#catalog" data-act="toCatalog">${I.left}${esc(T.toCatalog)}</a>` : ''}<div class="iw${bare ? ' bare' : ''}">${bare ? '' : `<div class="gal n${Math.min(ph.length, 5)}"><div class="gr" id="gal" aria-label="Фото, ${ph.length}">${ph.length ? ph.map((p, i) => `<button class="shot" data-act="view" data-i="${i}" aria-label="${ctx.t('openPhoto', { n: i + 1 })}" style="--w:${photos[p]?.w || 1200}px;--r:${photos[p] ? (photos[p].w / photos[p].h).toFixed(4) : .75}">${picture(photos, p, { alt: `${it.name}, ${ctx.t('photo', { n: i + 1 })}`, sizes: '(min-width:900px) 34vw, 100vw', eager: i === 0 })}</button>`).join('') : `<div class="shot none1" style="--r:.75">${shot(ctx, '', it.name)}</div>`}</div>${ph.length > 1 ? `<span class="cnt" id="galN">1/${ph.length}</span>` : ''}</div>`}
<div class="ib"><${H}${ctx.page ? '' : ' tabindex="-1" autofocus'} class="ttl${it.name.length > 40 || it.name.split(/[\s-]+/).some(w => w.length > 13) ? ' lh' : ''}" style="--lw:${longest(it.name)}">${esc(it.name)}</${H}><p class="ip">${r.price != null && (r.from || it.from) ? T.from + ' ' : ''}<span class="price${r.old ? ' sale' : ''}">${r.price == null ? esc(T.noPrice) : money(r.price)}</span>${r.old ? ` <s>${money(r.old)}</s>` : ''}</p>
${extra ? `<div class="ex">${extra}</div>` : ''}${it.text ? `<p class="tx">${esc(it.text)}</p>` : ''}
${opts.map(o => o.values.length === 1 ? `<p class="one">${esc(o.field.label)}: ${esc(o.values[0].value)}</p>` : `<fieldset class="opt" id="opt-${o.key}"><legend>${esc(o.field.label)}</legend><div${grid(o.values.map(v => String(v.value)))}>${o.values.map(v => `<button data-act="pick" data-k="${o.key}" data-v="${raw(v.value)}" aria-pressed="${v.on}" class="${v.out ? 'out' : ''}">${esc(show({ ...o.field, kind: 'one' }, v.value))}${v.out ? `<span class="sr">, ${low(T.noStock)}</span>` : cost(o, v.value)}</button>`).join('')}</div></fieldset>`).join('')}
<p class="hint${ok && inCart && main[0] === 'cart' ? ' done' : ''}" id="hint" role="status">${esc(!ok ? T.allOut : r.out && !r.missing.length ? T.chosenOut : inCart && main[0] === 'cart' ? T.added : r.left === 1 ? T.lastOne : opts.map(o => o.field.notes?.[sel[o.key]]).find(Boolean) || (opts.some(o => o.values.length > 1) ? cfg.optionHint || '' : ''))}</p>
<div class="buy${cfg.favs === false ? ' solo' : ''}"><button class="btn${main[0] === 'cart' ? ' done' : ''}" data-act="${main[0]}">${esc(main[1])}</button>${cfg.favs === false ? '' : favBtn(it, ctx.favs.includes(String(it.id)), ctx)}</div>
<ul class="near">${(it.near || cfg.near || []).map(x => `<li>${I.check}<span>${esc(x)}</span></li>`).join('')}<li><button class="lnk" data-act="askItem">${esc(T.askItem)}</button></li>${cfg.compare ? `<li><button class="lnk" data-act="cmp" data-id="${raw(it.id)}">${esc(T.compare)}</button></li>` : ''}</ul>
<dl class="sp">${specs(timed(it, ctx, r.variant?.minutes), cfg.fields).map(s => `<div><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join('')}</dl></div></div>
${like?.length ? `<section class="like"><h3>${esc(fits ? ctx.t('alsoFits', { what: ctx.scene.what }) : T.similar)}</h3><ul>${like.map(x => `<li><a href="${raw(ctx.href(x))}" data-act="swap" data-id="${raw(x.id)}">${cfg.bare && !x.photos?.length ? '' : `<span class="shot">${shot(ctx, x.photos?.[0], '', { sizes: '(min-width:900px) 24vw, 44vw' })}</span>`}<span>${esc(x.name)}</span><span>${price(x, ctx)}${wished(x, ctx)?.label ? ` <small class="wl">${esc(wished(x, ctx).label)}</small>` : ''}</span></a></li>`).join('')}</ul></section>` : ''}
${ctx.page ? '' : `<button class="x" data-act="close" aria-label="${esc(T.close)}">${I.close}</button>`}`;
}

/** Похожие: тот же раздел, потом общие значения полей */
export function similar(it, items, fields) {
  const far = x => (String(x.section) === String(it.section) ? 0 : 50) + Object.entries(fields).filter(([, f]) => !f.option && ['one', 'many', 'span'].includes(f.kind)).reduce((s, [k, f]) => { const a = [].concat(it.fields?.[k] ?? []), b = [].concat(x.fields?.[k] ?? []); return s + (f.kind === 'span' ? Math.abs((a[0] ?? 0) - (b[0] ?? 0)) / 2 : a.some(v => b.includes(v)) ? 0 : 3); }, 0);
  return items.filter(x => x.id !== it.id && inStock(x)).map(x => [far(x), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
/** У услуг рядом с тормозами не показываем двигатель: если в разделе есть хотя бы две другие, хватит их */
const mates = (it, l, cfg) => { const own = l.filter(x => String(x.section) === String(it.section)); return cfg.bare && own.length > 1 ? own : l; };
/** Готовая разметка для отдельной страницы товара, ее пишет сборка */
export const still = (it, ctx) => { const sel = preselect(it, ctx.cfg.fields, ctx.want?.values); return render(it, ctx, { sel, r: resolve(it, ctx.cfg.fields, sel), like: mates(it, similar(it, ctx.items, ctx.cfg.fields), ctx.cfg).slice(0, 4) }); };

export function acts(app) {
  const { ctx, cfg } = app, { T } = ctx; let cur = null, sel = {}, gal = null, ix = 0, ph = 0;
  /** Сколько места остается фото, если выбор варианта (а при большом экране и блок под ним) должен встать над закрепленной кнопкой */
  function fit(again) {
    const d = $('#item'), g = $('#gal'), f = g?.firstElementChild, buy = $('.buy', d); if (!f || !buy) return; g.classList.remove('fit', 'full'); if (innerWidth >= 900 || (innerHeight <= 500 && innerWidth > innerHeight)) return;
    const y = e => e.getBoundingClientRect(), H = innerHeight, r = +f.style.getPropertyValue('--r') || .75, top = y(g).top + (ctx.page ? scrollY : d.scrollTop), room = e => H - top - (y(e).bottom - y(g).bottom) - buy.offsetHeight - 6;
    if (!again || !ph) { const o = $('.opt ~ .hint:not(:empty)', d) || [...d.querySelectorAll('.opt')].at(-1) || $('.ip', d), x = $('.ex', d), a = x ? room(x) : 0; ph = Math.round(Math.max(H * .13, Math.min(a > H * .46 ? a : room(o), innerWidth / r, H * (f.matches('.none1') ? .26 : .74)))); }
    g.style.setProperty('--ph', ph + 'px'); g.classList.add('fit'); if (f.matches('.none1') || ph * r > innerWidth * .82) g.classList.add('full');
  }
  function draw(keep) {
    const it = cur, d = $('#item'), y = d.scrollTop, gx = $('#gal')?.scrollLeft, s = ctx.scene, ok = s?.match && new Set(app.cat.query({ filters: s.match }).items), fits = !!ok && ok.has(it);
    const near = mates(it, similar(it, app.cat.items, cfg.fields), cfg);
    d.innerHTML = render(it, ctx, { sel, r: resolve(it, cfg.fields, sel), inCart: app.cart.has(it.id, sel), like: (fits ? near.filter(x => ok.has(x)) : near).slice(0, 4), fits });
    const L = cfg.lineField, w = L && app.lineWords?.(it), max = L && (it[L.name] || L.tight); if (w) $('#hint').insertAdjacentHTML('afterend', `<p class="hint mark1">${esc(ctx.t(w.length > max ? 'lineLong' : 'lineMark', { text: w, n: max }))}</p>`);
    fit(keep); d.classList.toggle('slim', !!cfg.bare && !it.photos?.length); if (keep) { d.scrollTop = y; if ($('#gal')) $('#gal').scrollLeft = gx; } else { d.scrollTop = 0; ix = 0; }
    gal = $('#gal') && gallery($('#gal'), (i, n) => { ix = i; if ($('#galN')) $('#galN').textContent = `${i + 1}/${n}`; });
  }
  const card = () => $$('#list .card').find(c => c.dataset.id === String(cur?.id))?.querySelector('.shot img'), name = (e, v) => { if (e) e.style.viewTransitionName = v; };
  // Фото уехало вверх - под крестиком появляется полоска фона, и он не ложится на кнопки и слова
  const box = $('#item'); if (box && !ctx.page) box.addEventListener('scroll', () => box.classList.toggle('deep', box.scrollTop > ($('.gal', box)?.offsetHeight || 0) - 60), { passive: true });
  addEventListener('resize', () => { if (cur && (ctx.page || $('#item').open)) fit(); });
  app.showPage = () => { cur = app.cat.get(ctx.page) || ctx.items.find(i => String(i.id) === ctx.page); sel = preselect(cur, cfg.fields, ctx.want?.values); draw(); };
  app.openItem = (id, from) => {
    const it = app.cat.get(id); if (!it) return; if (ctx.page) { location.href = ctx.href(it); return; } cur = it; app.seen?.(it); sel = preselect(it, cfg.fields, ctx.want?.values);
    const d = $('#item'), src = from?.querySelector?.('.shot img, img');
    if (d.open) return morph(() => { draw(); layers.replaceHash(ctx.href(it)); });
    morph(() => { draw(); layers.open(d, { hash: ctx.href(it), leave: shut => {
      const back = card(), vis = back && (r => r.bottom > 0 && r.top < innerHeight)(back.getBoundingClientRect()), img = $('#gal img');
      morph(shut, { before: () => vis && name(img, 'shot'), after: () => { name(img, ''); if (vis) name(back, 'shot'); }, done: () => name(back, '') });
    } }); d.scrollTop = 0; fit(); }, { before: () => name(src, 'shot'), after: () => { if (src) { name(src, ''); name($('#gal img'), 'shot'); } }, done: () => name($('#gal img'), '') });
  };
  const chosen = () => cur.name + (Object.values(sel).length ? ', ' + Object.values(sel).join(', ') : '');
  /** Не выбран вариант: подсказка, легкая тряска и фокус на нужный выбор */
  const need = keys => { const f = cfg.fields[keys[0]], o = $('#opt-' + keys[0]), h = $('#hint'); h.textContent = f.ask || ctx.t('choose', { field: f.label.toLowerCase() }); h.classList.add('warn'); o?.classList.remove('shake'); void o?.offsetWidth; o?.classList.add('shake'); o?.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); o?.querySelector('button:not(.out)')?.focus({ preventScroll: true }); };
  const ready = () => { const r = resolve(cur, cfg.fields, sel); if (r.missing.length) need(r.missing); return !r.missing.length; };
  return {
    open: el => app.openItem(el.dataset.id, el), swap: el => app.openItem(el.dataset.id),
    pick: el => { sel = { ...sel, [el.dataset.k]: el.dataset.v }; draw(true); $(`#opt-${el.dataset.k} [aria-pressed="true"]`)?.focus({ preventScroll: true }); },
    add: async () => {
      if (!ready()) return; const put = app.cart.add(cur.id, sel); if (!put) return toast(T.noMore); app.placeWords?.(); if (put === 'swap') toast(T.swapped);
      draw(true); const g = $$('#gal img'), b = $('#item .buy .btn'), img = g[ix] || g[0];
      b.focus({ preventScroll: true }); await fly(innerWidth < 900 ? img : g[0], b);
    },
    inquire: () => ready() && app.openInquiry?.(cur, chosen(), resolve(cur, cfg.fields, sel).price), book: () => ready() && app.addService?.(cur, sel),
    notify: () => app.ask(ctx.t('helloNotify', { name: chosen() })), askPrice: () => app.ask(ctx.t('helloPrice', { name: chosen() })), askItem: () => app.ask(ctx.t('helloItem', { name: chosen() })),
    view: el => { const P = ctx.photos; openViewer($('#view'), { at: +el.dataset.i, icons: I, label: T.viewer, words: T, srcs: cur.photos.map((p, i) => ({ src: P[p] ? `img/${p}-${P[p].sizes.at(-1)}.webp` : p, w: P[p]?.w, h: P[p]?.h, alt: `${cur.name}, ${ctx.t('photo', { n: i + 1 })}` })), onMove: i => { const g = $('#gal'); if (innerWidth < 900) gal.go(i, true); else g.children[i]?.scrollIntoView({ block: 'nearest' }); } }); }
  };
}
export const init = app => { if (app.ctx.page) app.showPage(); };
