import { list } from './util.js';
/** CSV с кавычками, переносами внутри ячеек, запятой или точкой с запятой */
export function parseCSV(text) {
  text = text.replace(/^\ufeff/, '');
  const head = text.slice(0, text.search(/\r?\n|$/)), sep = (head.match(/;/g) || []).length > (head.match(/,/g) || []).length ? ';' : ',';
  const rows = [[]]; let cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === sep) { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); }
    else cell += c;
  }
  rows.at(-1).push(cell);
  return rows.filter(r => r.some(x => x.trim()));
}

const number = s => { const t = String(s).replace(/[\s\u00a0\u202f₽]|руб\.?/gi, '').replace(',', '.').replace(/\u2212/g, '-'); return t && !isNaN(t) ? Number(t) : null; };
const no = /^(0|нет|-|false)$/i;

/**
 * Таблица -> позиции. Одна строка - одна позиция или один вариант: строки с одинаковым id склеиваются.
 * Колонки: id, Название, Раздел, Цена, Старая цена, Фото, Описание, Метка, Остаток, остальное - по подписи поля из схемы.
 * Списки пишутся через запятую, отрезок - "-15 .. -2". Скрыть строку: колонка "Показывать" = нет.
 */
const COL = { id: 'id', 'название': 'name', 'раздел': 'section', 'цена': 'price', 'старая цена': 'old', 'фото': 'photos', 'описание': 'text', 'метка': 'badge', 'остаток': 'stock', 'показывать': 'visible' };
export function rowsToItems(rows, fields, sections = []) {
  const byLabel = Object.fromEntries(Object.entries(fields).flatMap(([k, f]) => [[f.label.toLowerCase(), k], [k.toLowerCase(), k]]));
  const secId = s => sections.find(x => x.id === s || x.label.toLowerCase() === s.toLowerCase())?.id ?? s;
  const cols = rows[0].map(h => { const t = h.trim().toLowerCase(); return COL[t] ? { own: COL[t] } : { field: byLabel[t] }; });
  const split = s => String(s).split(/[,;\n]/).map(x => x.trim()).filter(Boolean);
  const map = new Map();
  for (const r of rows.slice(1)) {
    const o = { fields: {} };
    cols.forEach((c, i) => { const v = (r[i] ?? '').trim(); if (v) { if (c.own) o[c.own] = v; else if (c.field) o.fields[c.field] = v; } });
    if (!o.id && !o.name) continue;
    if (o.visible && no.test(o.visible)) continue;
    const id = o.id || o.name, price = number(o.price), old = number(o.old), stock = o.stock == null ? undefined : no.test(o.stock) ? 0 : number(o.stock) ?? undefined;
    const opts = [[]], fixed = {};
    for (const [k, v] of Object.entries(o.fields)) {
      const f = fields[k];
      if (f.option) { const vals = split(v); opts.splice(0, opts.length, ...opts.flatMap(x => vals.map(y => [...x, [k, y]]))); }
      else fixed[k] = f.kind === 'number' ? number(v) : f.kind === 'span' ? (v.replace(/\u2212/g, '-').match(/-?\d+([.,]\d+)?/g) || []).slice(0, 2).map(number) : f.kind === 'flag' ? !no.test(v) : f.kind === 'many' ? split(v) : v;
    }
    const variants = opts[0].length ? opts.map(x => ({ ...Object.fromEntries(x), ...(price != null && { price }), ...(stock != null && { stock }) })) : [];
    const was = map.get(id);
    if (was) { was.variants.push(...variants); Object.assign(was.fields, fixed); continue; }
    map.set(id, { id, name: o.name || id, section: list(o.section && split(o.section).map(secId)), price: price ?? undefined, old: old ?? undefined, photos: o.photos ? split(o.photos) : [], text: o.text, badge: o.badge, fields: fixed, variants, ...(variants.length ? {} : { stock }) });
  }
  return [...map.values()].map(it => { if (!it.variants.length) delete it.variants; else if (it.variants.every(v => v.price === it.variants[0].price)) it.variants.forEach(v => delete v.price); return it; });
}

/** Ссылка на таблицу в любом виде -> адрес CSV. Таблицу нужно опубликовать: Файл - Поделиться - Опубликовать в интернете. */
export function sheetUrl(u) {
  if (/output=csv|format=csv|\.csv(\?|$)/.test(u)) return u;
  const pub = u.match(/\/d\/e\/([\w-]+)/), id = u.match(/\/d\/([\w-]+)/), gid = u.match(/gid=(\d+)/)?.[1] || 0;
  return pub ? `https://docs.google.com/spreadsheets/d/e/${pub[1]}/pub?gid=${gid}&single=true&output=csv` : id ? `https://docs.google.com/spreadsheets/d/${id[1]}/export?format=csv&gid=${gid}` : u;
}

/**
 * Свежие позиции из таблицы. Сайт сразу показывает запасную копию из сборки, а таблица подменяет ее, если ответила.
 * Нет ответа, пусто или ошибка в данных -> null, остается копия.
 */
export async function loadSheet({ url, fields, sections, timeout = 4000, check }) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), timeout);
  try {
    const r = await fetch(sheetUrl(url), { signal: c.signal, credentials: 'omit' });
    const text = await r.text();
    if (!r.ok || /^\s*</.test(text)) return null;                              // страница входа вместо таблицы
    const items = rowsToItems(parseCSV(text), fields, sections);
    return items.length && !check?.(items)?.length ? items : null;
  } catch { return null; } finally { clearTimeout(t); }
}
