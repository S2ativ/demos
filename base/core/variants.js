import { list } from './util.js';
/**
 * Варианты одной позиции. variants: [{ size: '44', color: 'Черный', price: 12000, stock: 2 }]
 * Нет price в варианте - берется общая. stock: 0 - нет в наличии, undefined - есть.
 */
export const optionKeys = (item, fields) => Object.keys(fields).filter(k => fields[k].option && item.variants?.some(v => v[k] != null));
export const inStock = item => item.stock === 0 ? false : item.variants?.length ? item.variants.some(v => v.stock !== 0) : true;

export function priceRange(item) {
  const p = (item.variants || []).map(v => v.price).filter(x => x != null);
  if (item.price != null && (!p.length || item.variants.some(v => v.price == null))) p.push(item.price);
  return p.length ? [Math.min(...p), Math.max(...p)] : null;
}
export const hasFrom = item => { const r = priceRange(item); return !!r && r[0] !== r[1]; };

/** Кнопки выбора: какие значения есть, что выбрано, чего нет в наличии при текущем выборе */
export function options(item, fields, sel = {}) {
  const keys = optionKeys(item, fields);
  return keys.map(key => {
    const vals = [...new Set(item.variants.map(v => v[key]).filter(x => x != null))];
    const order = fields[key].order;
    if (order) vals.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    return { key, field: fields[key], values: vals.map(value => ({
      value, on: String(sel[key]) === String(value),
      out: !item.variants.some(v => v.stock !== 0 && v[key] === value && keys.every(k => k === key || sel[k] == null || v[k] == null || String(v[k]) === String(sel[k]))) })) };
  });
}

/** Вариант по полному выбору. { variant, missing: ['size'], price, old, out } */
export function resolve(item, fields, sel = {}) {
  const keys = optionKeys(item, fields);
  const missing = keys.filter(k => sel[k] == null);
  const variant = missing.length ? null : item.variants?.find(v => keys.every(k => v[k] == null || String(v[k]) === String(sel[k])));
  const part = item.variants?.filter(v => keys.every(k => sel[k] == null || String(v[k]) === String(sel[k]))) || [];
  const prices = part.map(v => v.price ?? item.price).filter(x => x != null);
  return {
    variant, missing,
    price: variant ? variant.price ?? item.price : prices.length ? Math.min(...prices) : item.price,
    from: !variant && new Set(prices).size > 1,
    old: variant ? variant.old ?? (variant.price == null || variant.price === item.price ? item.old : undefined) : item.old,
    out: !inStock(item) || (keys.length > 0 && !missing.length && (!variant || variant.stock === 0)),
    left: variant?.stock
  };
}

/** Если у опции одно значение, выбираем его сами */
export const preselect = (item, fields, want = {}) => Object.fromEntries(options(item, fields).map(o => {
  const ok = o.values.filter(v => !v.out), w = list(want[o.key]).find(x => ok.some(v => String(v.value) === String(x)));
  return [o.key, w ?? (o.values.length === 1 || o.field.auto ? ok[0]?.value : undefined)];
}).filter(([, v]) => v != null));
