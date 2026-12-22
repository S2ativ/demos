import { list, money } from './util.js';
import { show } from './fields.js';
import { indexItem, score } from './search.js';
import { priceRange, inStock } from './variants.js';

/** Все значения поля у позиции: и общие, и из вариантов (только те, что в наличии) */
export function values(item, key, field) {
  if (field.option && item.variants) return [...new Set(item.variants.filter(v => v.stock !== 0).flatMap(v => list(v[key])))];
  const v = item.fields?.[key];
  return field.kind === 'flag' ? (v ? [true] : []) : field.kind === 'span' ? v : list(v);
}

const isRange = f => f.kind === 'number';
export const isEmpty = v => v == null || v === '' || v === false || (Array.isArray(v) && (!v.length || v.every(x => x == null)));

function pass(item, key, field, want) {
  if (isEmpty(want)) return true;
  const have = values(item, key, field);
  if (field.kind === 'span') return !!have && want >= have[0] && want <= have[1];
  if (isRange(field)) { const [a, b] = want; return have.length > 0 && (a == null || have[0] >= a) && (b == null || have[0] <= b); }
  if (field.kind === 'flag') return have.length > 0;
  return list(want).some(w => have.some(h => String(h) === String(w)));
}

/**
 * Каталог поверх любых позиций.
 * query({ section, q, filters, sort, stock }) -> { items, facets, total }
 * filters: { size: ['44'], year: [2018, null], warm: -8, price: [null, 20000] }
 */
export function createCatalog({ items, fields, sections = [], sorts = [], cur }) {
  const all = { price: { label: 'Цена', kind: 'number', filter: true, format: v => money(v, cur) }, ...fields };
  const withPrice = items.map((it, i) => { const p = priceRange(it); return { it, i, ix: indexItem(it, fields), row: { ...it, fields: { ...it.fields, price: p?.[0] } } }; });
  const byId = new Map(items.map(it => [String(it.id), it]));

  const sortList = [
    { id: 'default', label: 'Как в магазине' },
    ...sorts,
    ...(items.some(i => priceRange(i)) ? [{ id: 'price-asc', label: 'Сначала дешевле', key: 'price', dir: 1 }, { id: 'price-desc', label: 'Сначала дороже', key: 'price', dir: -1 }] : []),
    ...Object.entries(fields).filter(([, f]) => f.sort).flatMap(([key, f]) => f.sort.map((label, i) => label && { id: `${key}-${i ? 'asc' : 'desc'}`, label, key, dir: i ? 1 : -1 })).filter(Boolean)
  ];

  const inSection = (it, s) => !s || s === 'all' || list(it.section).includes(s);

  function match({ section, q, filters = {}, stock }, skip) {
    const found = withPrice.map(r => ({ ...r, sc: score(r.ix, q) })), firm = q && found.some(r => r.sc >= 1000);
    return found.filter(r => r.sc && (!firm || r.sc >= 1000) && inSection(r.it, section) && (!stock || inStock(r.it))
        && Object.entries(filters).every(([k, v]) => k === skip || !all[k] || pass(r.row, k, all[k], v)));
  }

  function facets(state) {
    return Object.entries(all).filter(([, f]) => f.filter).map(([key, field]) => {
      const rows = match(state, key), sel = state.filters?.[key];
      if (field.kind === 'span') {
        const v = rows.map(r => values(r.row, key, field)).filter(Boolean);
        return v.length ? { key, field, type: 'point', min: Math.min(...v.map(x => x[0])), max: Math.max(...v.map(x => x[1])), value: sel ?? null } : null;
      }
      if (isRange(field)) {
        const v = rows.map(r => r.row.fields[key]).filter(x => x != null);
        return v.length && Math.min(...v) < Math.max(...v) ? { key, field, type: 'range', min: Math.min(...v), max: Math.max(...v), value: sel || [null, null] } : null;
      }
      const cnt = new Map();
      for (const r of rows) for (const v of values(r.row, key, field)) cnt.set(v, (cnt.get(v) || 0) + 1);
      for (const s of list(sel)) if (![...cnt.keys()].some(k => String(k) === String(s))) cnt.set(s, 0); // выбранное не пропадает
      if (cnt.size < 2 && isEmpty(sel) && field.kind !== 'flag') return null;                          // фильтр из одного значения бесполезен
      if (!cnt.size) return null;
      const order = field.order || [];
      const options = [...cnt].map(([value, count]) => ({ value, count, label: field.kind === 'flag' ? field.label : show({ ...field, kind: 'one' }, value), on: list(sel).some(s => String(s) === String(value)) }))
        .sort((a, b) => (order.indexOf(a.value) + 1 || 999) - (order.indexOf(b.value) + 1 || 999) || String(a.value).localeCompare(String(b.value), 'ru', { numeric: true }));
      return { key, field, type: 'options', options };
    }).filter(Boolean);
  }

  function query(state = {}) {
    const s = sortList.find(x => x.id === state.sort);
    const rows = match(state);
    rows.sort((a, b) => {
      const st = inStock(b.it) - inStock(a.it); if (st) return st;                // проданное всегда в конце
      if (s?.compare) return s.compare(a.it, b.it) || a.i - b.i;
      if (s?.key) { const x = a.row.fields[s.key], y = b.row.fields[s.key]; return (x == null) - (y == null) || (x - y) * s.dir || a.i - b.i; }
      return state.q ? b.sc - a.sc || a.i - b.i : a.i - b.i;
    });
    return { items: rows.map(r => r.it), total: rows.length };
  }

  /** Выбранные фильтры словами: [{ key, value, label }] */
  const active = (state) => Object.entries(state.filters || {}).filter(([k, v]) => all[k] && !isEmpty(v)).flatMap(([key, v]) => {
    const f = all[key];
    if (f.kind === 'flag') return [{ key, value: true, label: f.label }];
    if (f.kind === 'span') return [{ key, value: v, label: `${f.label} ${show({ ...f, kind: 'number' }, v)}` }];
    if (isRange(f)) return [{ key, value: v, label: [v[0] != null && `от ${show(f, v[0])}`, v[1] != null && `до ${show(f, v[1])}`].filter(Boolean).join(' ') }];
    return list(v).map(value => ({ key, value, label: show({ ...f, kind: 'one' }, value) }));
  });

  const sectionList = sections.map(s => ({ ...s, count: items.filter(i => inSection(i, s.id)).length })).filter(s => s.count);
  return { items, fields: all, sorts: sortList, sections: sectionList, get: id => byId.get(String(id)), query, facets, active };
}

/** Включить или выключить значение в фильтре, вернуть новые filters */
export function toggle(filters, key, value) {
  const now = list(filters[key]), has = now.some(v => String(v) === String(value));
  return { ...filters, [key]: value === true ? (filters[key] ? null : true) : has ? now.filter(v => String(v) !== String(value)) : [...now, value] };
}
