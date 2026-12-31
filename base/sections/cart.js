import { esc, raw, I, money, shot, head, empty, field, person, sendRow, sentView } from '../ctx.js';
import { dialog } from '../page.js';
import { $, $$, layers, morph, toast } from '../core/ui.js';
import { bindForm } from '../core/forms.js';
import { orderText } from '../core/messages.js';
import { days } from '../core/booking.js';
/** Корзина и форма заказа. orderFields: [{ name, label, hint, area }] - свои поля сайта, попадают в текст заказа.
 * prepay: .5 - доля предоплаты, сумма видна под итогом.
 * lineField: { name: 'words', label: 'Надпись, до {n} знаков', one: 'Надпись на торте, до {n} знаков', say: 'Надпись', hint, tight: 30, many } - поле у каждой вещи свое. У товара свой предел: words: 15. Уходит в сообщение строкой под этой вещью.
 * Слова, вписанные заранее (app.form.words), достаются вещи без надписи, которую положили последней.
 * list: ['с 10 до 12', ...] - выбор из списка, need: 'Выберите время' делает его обязательным. tight: 30 - место ограничено, лишнее не режется молча.
 * days: { from: 3, count: 21, off: ['вс'] } - выбор дня списком, раньше чем через from дней выбрать нельзя. */
const ANY = Object.fromEntries(['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map(d => [d, ['00:00', '24:00']]));
export const dayList = (x, now) => days({ schedule: ANY, off: x.off, count: x.from + x.count, now }).slice(x.from).filter(d => !d.closed).map(d => [d.label, d.label]);
export const dialogs = ctx => dialog('cart', 'side', ctx.T.cart);
const lines = (ls, ctx) => ls.map(l => `<li class="ln"><a class="shot" href="${raw(ctx.href(l.item))}" data-act="open" data-id="${raw(l.item.id)}">${shot(ctx, l.item.photos?.[0], l.item.name, { sizes: '96px' })}</a><div><b>${esc(l.item.name)}</b><small>${esc(l.label)}</small><span class="price">${money(l.cost)}</span></div>
<div class="qty"><button data-act="qty" data-k="${raw(l.key)}" data-q="${l.qty - 1}" aria-label="${l.qty > 1 ? 'Меньше' : 'Убрать'}">${I.minus}</button><span aria-label="Количество">${l.qty}</span><button data-act="qty" data-k="${raw(l.key)}" data-q="${l.qty + 1}" aria-label="Больше"${l.qty >= l.max ? ' disabled' : ''}>${I.plus}</button></div></li>`).join('');
const cost = (p, T) => p == null ? T.byDeal : p ? money(p) : T.free;
const sum = (t, T, pre) => `${t.promos.map(p => `<div class="promo${p.done ? ' done' : ''}"><span>${esc(p.label)}</span><small>${p.done ? esc(T.promoDone) : esc(p.hint)}</small><i><b style="transform:scaleX(${p.share.toFixed(3)})"></b></i></div>`).join('')}
<dl class="sum"><div><dt>${esc(T.goods)}</dt><dd>${money(t.goods)}</dd></div>${t.discount ? `<div class="red"><dt>${esc(T.discount)}</dt><dd>−${money(t.discount)}</dd></div>` : ''}${t.way ? `<div class="wayc"><dt>${esc(t.way.label)}</dt><dd>${cost(t.delivery, T)}</dd></div>` : ''}<div class="tot"><dt>${esc(T.total)}</dt><dd>${money(t.total)}</dd></div>${pre ? `<div><dt>${esc(T.prepay)}</dt><dd>${money(Math.round(t.total * pre))}</dd></div>` : ''}</dl>`;

export function acts(app) {
  const { ctx, cfg, cart } = app, { T } = ctx, ways = cfg.delivery || []; const form = app.form = {}; let way = ways[0]?.id, sent = null;  // form живет только в памяти, дополнение может заранее вписать свое поле
  const now = () => ways.find(d => d.id === way), ship = id => cost(cart.totals(id).delivery, T);           // цена доставки сразу с учетом акций
  const L = cfg.lineField, own = l => `${L.name}:${cfg.single ? l.item.id : l.key}`, fits = l => (l.item[L.name] || L.tight) * l.qty, seen = {};
  /** Вписанное на странице заранее кладем одной вещи, а не всем сразу */
  const place = ls => { const v = form[L.name]; if (!v || !v.trim() || seen.v === v) return; const free = ls.filter(l => !form[own(l)]?.trim()).at(-1), was = ls.find(l => own(l) === seen.k && form[seen.k] === seen.v), to = was || free || (ls.length === 1 ? ls[0] : null); if (!to) return; seen.k = own(to); seen.v = form[seen.k] = v; };
  const marks = ls => { place(ls); return ls.map(l => field(own(l), (ls.length > 1 ? `${l.item.name}: ${L.label.charAt(0).toLowerCase() + L.label.slice(1)}` : L.one || L.label).replace('{n}', fits(l)), { rule: 'short', attrs: `placeholder="${raw(l.qty > 1 && L.many || L.hint || '')}" value="${raw(form[own(l)] || '')}" data-max="${fits(l)}" maxlength="${fits(l) * 3}"` })).join(''); };
  /** Слова достаются вещи, которую только что положили. lineWords - что будет написано на этой вещи */
  app.placeWords = () => { if (L) place(cart.lines()); }; app.lineWords = it => { const l = cart.lines().find(x => x.item.id === it.id), v = form[L.name]?.trim(); return l && form[own(l)]?.trim() || (v && seen.v !== form[L.name] ? v : ''); };
  const drawn = ls => ls.map(l => own(l) + l.qty).join();
  let last = '';
  function draw() {
    const d = $('#cart'), y = d.scrollTop, ls = cart.lines();
    if (sent) { d.innerHTML = head(T.sent, ctx) + sentView({ ...sent, finish: T.finish, edit: true }, ctx); return; }
    if (!ls.length) { d.innerHTML = head(T.cart, ctx) + empty(T.cartEmpty, T.cartEmptyText, ctx); return; }
    d.innerHTML = head(T.cart, ctx) + `<ul class="lns" id="lns">${lines(ls, ctx)}</ul><form id="order" class="frm">
${ways.length ? `<fieldset class="ways"><legend>${esc(T.how)}</legend>${ways.map(x => `<label><input type="radio" name="way" value="${x.id}"${x.id === way ? ' checked' : ''}><span><b>${esc(x.label)}</b><small>${esc(x.text || x.time)}</small></span><em data-way="${x.id}">${ship(x.id)}</em></label>`).join('')}</fieldset>` : ''}
${(cfg.orderFields || []).map(f => f.days ? field(f.name, f.label, { rule: 'need', attrs: `data-say="${raw(T.pickDay)}"`, list: [['', T.pickDay], ...dayList(f.days)] }) : f.list ? field(f.name, f.label, { ...(f.need && { rule: 'need' }), attrs: `data-say="${raw(f.need || '')}"`, list: [['', f.hint || T.pickOne], ...f.list.map(v => [v, v])] }) : f.tight ? field(f.name, f.label, { rule: 'short', attrs: `placeholder="${raw(f.hint || '')}" data-max="${f.tight}" maxlength="${f.tight * 3}"` }) : field(f.name, f.label, { attrs: `placeholder="${raw(f.hint || '')}" maxlength="${f.max || 300}"`, area: f.area })).join('')}${L ? `<div id="lw">${last = drawn(ls), marks(ls)}</div>` : ''}${ctx.add('order')}
${person(ctx)}<div id="addrBox"${now()?.address ? '' : ' hidden'}>${field('address', T.address, { rule: 'address', attrs: `autocomplete="street-address" placeholder="${raw(T.addressHint)}"` })}</div>${field('comment', T.comment, { attrs: `placeholder="${raw(T.commentHint)}"` })}
<div id="sum">${sum(cart.totals(way), T, cfg.prepay)}</div>${sendRow(ctx)}</form>`;
    d.scrollTop = y; const f = $('#order');
    for (const [k, v] of Object.entries(form)) if (f.elements[k]) f.elements[k].value = v;
    f.addEventListener('input', e => { if (e.target.name === 'way') { way = e.target.value; $('#addrBox').hidden = !now()?.address; $('#sum').innerHTML = sum(cart.totals(way), T, cfg.prepay); } else form[e.target.name] = e.target.value; });
    bindForm(f, (data, c) => {
      if (!now()?.address) delete data.address;
      sent = app.send(orderText({ lines: cart.lines().map(l => L && data[own(l)] ? { ...l, note: `${L.say || L.label}: ${data[own(l)]}` } : l), totals: cart.totals(way), data, extra: (cfg.orderFields || []).map(x => [x.say || x.label, data[x.name]]), hello: T.helloOrder, prepay: cfg.prepay && Math.round(cart.totals(way).total * cfg.prepay) }), c); app.onFinish = () => { cart.clear(); toast(T.bye); }; app.onEdit = () => { sent = null; app.onFinish = null; draw(); $('#cart').scrollTop = 0; };
      morph(() => { draw(); $('#cart').scrollTop = 0; }); $('#cart [data-act="close"]')?.focus();
    });
  }
  const refresh = () => { const ls = cart.lines(); if (!ls.length || !$('#lns')) return draw(); $('#lns').innerHTML = lines(ls, ctx); if (L && drawn(ls) !== last) { last = drawn(ls); $('#lw').innerHTML = marks(ls); } $('#sum').innerHTML = sum(cart.totals(way), T, cfg.prepay); for (const e of $$('[data-way]')) e.textContent = ship(e.dataset.way); }; // список и суммы, ввод в форме не сбивается
  return {
    cart: () => { draw(); layers.open($('#cart'), { onClose: () => { sent = null; } }); },
    qty: el => { const k = el.dataset.k, l = cart.lines().find(x => x.key === k); cart.setQty(k, +el.dataset.q); refresh(); if (+el.dataset.q < 1 && l) toast(ctx.t('gone', { name: l.item.name }), T.undo, () => { cart.add(l.item.id, l.sel, l.qty); refresh(); }); $$('#lns [data-act="qty"]').find(b => b.dataset.k === k && !b.disabled)?.focus({ preventScroll: true }); }
  };
}
