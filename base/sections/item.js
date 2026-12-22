import { esc, raw, I, inStock, money, price, shot, favBtn } from '../ctx.js';
import { dialog } from '../page.js';
import { $, $$, calm, fly, gallery, layers, morph, picture, toast } from '../core/ui.js';
import { openViewer } from '../core/viewer.js';
import { options, preselect, resolve } from '../core/variants.js';
import { show, specs } from '../core/fields.js';
/**
 * Страница товара. Кнопка зависит от goal сайта: cart - в корзину, inquiry - заявка, booking - запись. Нет цены - «узнать цену», нет в наличии - «сообщить».
 * near: ['Доставка завтра', ...] - строки доверия рядом с кнопкой. Фото целиком и не крупнее исходника, по нажатию на весь экран.
 */
export const dialogs = ctx => dialog('item', 'item', 'Карточка') + dialog('view', 'view', ctx.T.viewer);

export function render(it, ctx, { sel, r, inCart, like, fits }) {
  const { cfg, T, photos } = ctx, ph = it.photos?.length ? it.photos : [], opts = options(it, cfg.fields, sel), low = s => s.charAt(0).toLowerCase() + s.slice(1), ok = inStock(it);
  const main = r.out ? ['notify', T.notify] : r.price == null ? ['askPrice', T.askPrice] : cfg.goal === 'inquiry' ? ['inquire', T.inquire] : cfg.goal === 'booking' ? ['book', T.book] : inCart ? ['cart', T.inCart] : ['add', T.add];
  return `<div class="iw"><div class="gal n${Math.min(ph.length, 5)}"><div class="gr" id="gal" aria-label="Фото, ${ph.length}">${ph.length ? ph.map((p, i) => `<button class="shot" data-act="view" data-i="${i}" aria-label="${ctx.t('openPhoto', { n: i + 1 })}" style="--w:${photos[p]?.w || 1200}px;--r:${photos[p] ? (photos[p].w / photos[p].h).toFixed(4) : .75}">${picture(photos, p, { alt: `${it.name}, ${ctx.t('photo', { n: i + 1 })}`, sizes: '(min-width:900px) 34vw, 100vw', eager: i === 0 })}</button>`).join('') : `<div class="shot none1">${shot(ctx, '', it.name)}</div>`}</div>${ph.length > 1 ? `<span class="cnt" id="galN">1/${ph.length}</span>` : ''}</div>
<div class="ib"><h2 tabindex="-1" autofocus${it.name.length > 40 || it.name.split(/[\s-]+/).some(w => w.length > 13) ? ' class="lh"' : ''}>${esc(it.name)}</h2><p class="ip">${r.from ? T.from + ' ' : ''}<span class="price${r.old ? ' sale' : ''}">${r.price == null ? esc(T.noPrice) : money(r.price)}</span>${r.old ? ` <s>${money(r.old)}</s>` : ''}</p>
${ctx.add('item', it)}${it.text ? `<p class="tx">${esc(it.text)}</p>` : ''}
${opts.map(o => o.values.length === 1 ? `<p class="one">${esc(o.field.label)}: ${esc(o.values[0].value)}</p>` : `<fieldset class="opt" id="opt-${o.key}"><legend>${esc(o.field.label)}</legend><div>${o.values.map(v => `<button data-act="pick" data-k="${o.key}" data-v="${raw(v.value)}" aria-pressed="${v.on}" class="${v.out ? 'out' : ''}">${esc(show({ ...o.field, kind: 'one' }, v.value))}${v.out ? `<span class="sr">, ${low(T.noStock)}</span>` : ''}</button>`).join('')}</div></fieldset>`).join('')}
<p class="hint" id="hint" role="status">${esc(!ok ? T.allOut : r.out && !r.missing.length ? T.chosenOut : r.left === 1 ? T.lastOne : opts.some(o => o.values.length > 1) ? cfg.optionHint || '' : '')}</p>
<div class="buy"><button class="btn${main[0] === 'cart' ? ' done' : ''}" data-act="${main[0]}">${esc(main[1])}</button>${favBtn(it, ctx.favs.includes(String(it.id)), ctx)}</div>
<ul class="near">${(cfg.near || []).map(x => `<li>${I.check}<span>${esc(x)}</span></li>`).join('')}<li><button class="lnk" data-act="askItem">${esc(T.askItem)}</button></li>${cfg.compare ? `<li><button class="lnk" data-act="cmp" data-id="${raw(it.id)}">${esc(T.compare)}</button></li>` : ''}</ul>
<dl class="sp">${specs(it, cfg.fields).map(s => `<div><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join('')}</dl></div></div>
${like?.length ? `<section class="like"><h3>${esc(fits ? ctx.t('alsoFits', { what: ctx.scene.what }) : T.similar)}</h3><ul>${like.map(x => `<li><a href="#${raw(x.id)}" data-act="swap" data-id="${raw(x.id)}"><span class="shot">${shot(ctx, x.photos?.[0], '', { sizes: '(min-width:900px) 24vw, 44vw' })}</span><span>${esc(x.name)}</span>${price(x, ctx)}</a></li>`).join('')}</ul></section>` : ''}
<button class="x" data-act="close" aria-label="${esc(T.close)}">${I.close}</button>`;
}

export function acts(app) {
  const { ctx, cfg } = app, { T } = ctx; let cur = null, sel = {};
  /** Похожие: тот же раздел, потом общие значения полей */
  const far = x => (String(x.section) === String(cur.section) ? 0 : 50) + Object.entries(cfg.fields).filter(([, f]) => !f.option && ['one', 'many', 'span'].includes(f.kind)).reduce((s, [k, f]) => { const a = [].concat(cur.fields?.[k] ?? []), b = [].concat(x.fields?.[k] ?? []); return s + (f.kind === 'span' ? Math.abs((a[0] ?? 0) - (b[0] ?? 0)) / 2 : a.some(v => b.includes(v)) ? 0 : 3); }, 0);
  function draw(keep) {
    const it = cur, d = $('#item'), y = d.scrollTop, gx = $('#gal')?.scrollLeft, s = ctx.scene, ok = s?.match && new Set(app.cat.query({ filters: s.match }).items), fits = !!ok && ok.has(it);
    const near = app.cat.items.filter(x => x.id !== it.id && inStock(x)).map(x => [far(x), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    d.innerHTML = render(it, ctx, { sel, r: resolve(it, cfg.fields, sel), inCart: app.cart.has(it.id, sel), like: (fits ? near.filter(x => ok.has(x)) : near).slice(0, 4), fits });
    if (keep) { d.scrollTop = y; $('#gal').scrollLeft = gx; } else d.scrollTop = 0;
    gallery($('#gal'), (i, n) => { if ($('#galN')) $('#galN').textContent = `${i + 1}/${n}`; });
  }
  const card = () => $$('#list .card').find(c => c.dataset.id === String(cur?.id))?.querySelector('.shot img'), name = (e, v) => { if (e) e.style.viewTransitionName = v; };
  app.openItem = (id, from) => {
    const it = app.cat.get(id); if (!it) return; cur = it; sel = preselect(it, cfg.fields);
    const d = $('#item'), src = from?.querySelector?.('.shot img, img');
    if (d.open) return morph(() => { draw(); layers.replaceHash('#' + id); });
    morph(() => { draw(); layers.open(d, { hash: '#' + id, leave: shut => {
      const back = card(), vis = back && (r => r.bottom > 0 && r.top < innerHeight)(back.getBoundingClientRect()), img = $('#gal img');
      morph(shut, { before: () => vis && name(img, 'shot'), after: () => { name(img, ''); if (vis) name(back, 'shot'); }, done: () => name(back, '') });
    } }); }, { before: () => name(src, 'shot'), after: () => { if (src) { name(src, ''); name($('#gal img'), 'shot'); } }, done: () => name($('#gal img'), '') });
  };
  const chosen = () => cur.name + (Object.values(sel).length ? ', ' + Object.values(sel).join(', ') : '');
  /** Не выбран вариант: подсказка, легкая тряска и фокус на нужный выбор */
  const need = keys => { const f = cfg.fields[keys[0]], o = $('#opt-' + keys[0]), h = $('#hint'); h.textContent = ctx.t('choose', { field: f.label.toLowerCase() }); h.classList.add('warn'); o?.classList.remove('shake'); void o?.offsetWidth; o?.classList.add('shake'); o?.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); o?.querySelector('button:not(.out)')?.focus({ preventScroll: true }); };
  const ready = () => { const r = resolve(cur, cfg.fields, sel); if (r.missing.length) need(r.missing); return !r.missing.length; };
  return {
    open: el => app.openItem(el.dataset.id, el), swap: el => app.openItem(el.dataset.id),
    pick: el => { sel = { ...sel, [el.dataset.k]: el.dataset.v }; draw(true); $(`#opt-${el.dataset.k} [aria-pressed="true"]`)?.focus({ preventScroll: true }); },
    add: async () => {
      if (!ready()) return; if (!app.cart.add(cur.id, sel)) return toast(T.noMore);
      draw(true); const g = $$('#gal img'), b = $('#item .buy .btn'), img = g[Math.round($('#gal').scrollLeft / Math.max(1, $('#gal').clientWidth))] || g[0];
      b.focus({ preventScroll: true }); await fly(innerWidth < 900 ? img : g[0], b); toast(T.added);
    },
    inquire: () => ready() && app.openInquiry?.(cur, chosen()), book: () => app.addService?.(cur),
    notify: () => app.ask(ctx.t('helloNotify', { name: chosen() })), askPrice: () => app.ask(ctx.t('helloPrice', { name: chosen() })), askItem: () => app.ask(ctx.t('helloItem', { name: chosen() })),
    view: el => { const P = ctx.photos; openViewer($('#view'), { at: +el.dataset.i, icons: I, label: T.viewer, words: T, srcs: cur.photos.map((p, i) => ({ src: P[p] ? `img/${p}-${P[p].sizes.at(-1)}.webp` : p, w: P[p]?.w, h: P[p]?.h, alt: `${cur.name}, ${ctx.t('photo', { n: i + 1 })}` })), onMove: i => { const g = $('#gal'); if (innerWidth < 900) g.scrollTo({ left: g.clientWidth * i, behavior: 'instant' }); else g.children[i]?.scrollIntoView({ block: 'nearest' }); } }); }
  };
}
