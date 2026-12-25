import { optionKeys, resolve } from './variants.js';
/**
 * Набор услуг для записи. У услуг бывают общие варианты (длина волос, класс машины): выбирают один раз на все.
 * line - услуга с выбранным вариантом и своей ценой, так она и попадает в сообщение.
 */
export const shared = (list, fields) => [...new Set(list.flatMap(i => optionKeys(i, fields)))].map(key => { const o = fields[key].order, v = [...new Set(list.flatMap(i => (i.variants || []).map(x => x[key]).filter(x => x != null)))]; return { key, field: fields[key], values: o ? v.sort((a, b) => o.indexOf(a) - o.indexOf(b)) : v }; }).filter(x => x.values.length > 1);
export function line(it, fields, opt = {}) {
  const keys = optionKeys(it, fields), sel = Object.fromEntries(keys.filter(k => opt[k] != null).map(k => [k, opt[k]])), r = resolve(it, fields, sel), v = keys.map(k => sel[k]).filter(Boolean);
  return { id: it.id, name: [it.name, ...v.map(x => /^[А-ЯЁA-Z][а-яёa-z]/.test(x) ? x[0].toLowerCase() + x.slice(1) : x)].join(', '), price: r.price, from: !!(it.from || r.from), minutes: r.variant?.minutes };
}
export const missing = (list, fields, opt = {}) => shared(list, fields).filter(x => opt[x.key] == null).map(x => x.key);
