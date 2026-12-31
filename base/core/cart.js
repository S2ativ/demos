import { resolve, optionKeys } from './variants.js';
import { show } from './fields.js';
import { list, money } from './util.js';

const keyOf = (id, sel) => id + (Object.keys(sel).length ? '|' + Object.keys(sel).sort().map(k => `${k}=${sel[k]}`).join('|') : '');

/** Корзина хранит только id, выбор и количество. Цены всегда берутся из каталога заново. */
/** «размер малый», но «XL» и «42» как есть */
const low = s => /^[А-ЯЁ][а-яё]+$/.test(s) ? s.toLowerCase() : s;
/** single: одна позиция - один вариант: выбрали другой вес, прежний заменяется, а не ложится рядом. add тогда возвращает 'swap' */
export function createCart({ store, catalog, fields, promos = [], delivery = [], single = false }) {
  const rows = () => store.get().cart || [];
  const lines = () => rows().map(r => {
    const item = catalog().get(r.id); if (!item) return null;                 // позицию сняли с продажи
    const v = resolve(item, fields, r.sel); if (v.out || v.missing.length || v.price == null) return null;
    const label = optionKeys(item, fields).map(k => r.sel[k] != null && `${fields[k].short || fields[k].label.toLowerCase()} ${low(show({ ...fields[k], kind: 'one' }, r.sel[k]))}`).filter(Boolean).join(', ');
    const qty = v.left != null ? Math.min(r.qty, v.left) : r.qty;
    return { key: keyOf(r.id, r.sel), item, sel: r.sel, variant: v.variant, qty, max: v.left ?? 99, price: v.price, old: v.old, cost: v.price * qty, label };
  }).filter(Boolean);

  return {
    lines,
    count: () => lines().reduce((s, l) => s + l.qty, 0),
    has: (id, sel) => rows().some(r => String(r.id) === String(id) && (!sel || keyOf(r.id, r.sel) === keyOf(id, sel))),
    /** false, если больше нет в наличии */
    add(id, sel = {}, qty = 1) {
      const key = keyOf(id, sel), own = r => single && String(r.id) === String(id) && keyOf(r.id, r.sel) !== key, swap = rows().some(own), all = rows().filter(r => !own(r)).map(r => ({ ...r })), it = all.find(r => keyOf(r.id, r.sel) === key);
      const left = resolve(catalog().get(id), fields, sel).left ?? 99;
      if ((it?.qty || 0) + qty > left) return false;
      if (it) it.qty += qty; else all.push({ id, sel, qty });
      store.set({ cart: all }); return swap ? 'swap' : true;
    },
    setQty(key, qty) {
      store.set({ cart: rows().map(r => keyOf(r.id, r.sel) === key ? { ...r, qty: Math.min(qty, lines().find(l => l.key === key)?.max ?? 99) } : r).filter(r => r.qty > 0) });
    },
    clear: () => store.set({ cart: [] }),
    totals(deliveryId) {
      const ls = lines(), goods = ls.reduce((s, l) => s + l.cost, 0);
      const pr = promos.map(p => ({ ...p, ...applyPromo(p, ls, goods) }));
      const discount = Math.min(goods, pr.reduce((s, p) => s + (p.discount || 0), 0));
      const way = delivery.find(d => d.id === deliveryId) || null;
      const free = pr.some(p => p.freeDelivery && (!p.ways || p.ways.includes(way?.id)));
      const ship = way ? (free ? 0 : way.price ?? null) : null;               // null - цену назовет магазин
      return { goods, discount, delivery: ship, free, way, total: goods - discount + (ship || 0), promos: pr };
    }
  };
}

/**
 * Акции:
 *  { type: 'free-delivery', from: 15000, ways: ['courier'] }  бесплатная доставка от суммы
 *  { type: 'percent', from: 20000, percent: 10 }              скидка от суммы
 *  { type: 'nth', n: 2, percent: 50, section: 'hats' }        каждая n-я вещь дешевле (скидка на самую недорогую)
 *  { type: 'sets', sets: [{ where: { vol: 10 }, qty: 3 }], gift: 'доставка', freeDelivery: true }  набор вариантов
 * Возвращает done, share (0..1 для полоски), hint - что осталось сделать.
 */
export function applyPromo(p, lines, goods) {
  const ok = l => (!p.section || list(l.item.section).includes(p.section)) && (!p.skipSale || !l.old);
  const units = lines.filter(ok).flatMap(l => Array(l.qty).fill(l.price)).sort((a, b) => b - a);
  const base = units.reduce((a, b) => a + b, 0);
  if (p.type === 'free-delivery') { const done = goods >= p.from; return { done, share: Math.min(1, goods / p.from), freeDelivery: done, hint: done ? '' : `Еще ${money(p.from - goods)}` }; }
  if (p.type === 'percent') { const done = goods >= p.from; return { done, share: Math.min(1, goods / p.from), discount: done ? Math.round(base * p.percent / 100) : 0, hint: done ? '' : `Еще ${money(p.from - goods)}` }; }
  if (p.type === 'nth') {
    const k = Math.floor(units.length / p.n), sum = units.slice(units.length - k).reduce((a, b) => a + b, 0);
    return { done: k > 0, share: Math.min(1, units.length / p.n), discount: Math.round(sum * p.percent / 100), hint: k ? '' : p.n - units.length === 1 ? 'Нужна еще одна вещь' : `Нужно еще ${p.n - units.length}` };
  }
  if (p.type === 'sets') {
    const st = p.sets.map(s => ({ ...s, have: lines.filter(l => Object.entries(s.where).every(([k, v]) => String(l.sel[k]) === String(v))).reduce((a, l) => a + l.qty, 0) }));
    const share = Math.max(...st.map(s => Math.min(1, s.have / s.qty)));
    return { done: share >= 1, share, freeDelivery: share >= 1 && !!p.freeDelivery, sets: st, hint: '' };
  }
  return { done: false, share: 0 };
}
