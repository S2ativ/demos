import { duration } from './booking.js';
import { list, num, NB, MINUS } from './util.js';
/**
 * Поля карточки. Ядро не знает, что продается: все, что есть у позиции, описано здесь, в схеме сайта.
 *
 * fields: {
 *   size: { label: 'Размер', kind: 'many', option: true, filter: true },
 *   year: { label: 'Год', kind: 'number', filter: true, sort: ['Сначала новее', 'Сначала старше'] },
 *   warm: { label: 'Тепло при', kind: 'span', unit: '°', filter: true },
 * }
 * kind: one     одно значение (кузов, ткань)          number  число (пробег, длительность в минутах)
 *       many    несколько значений (размеры, сезоны)   span    отрезок [от, до], фильтр - точка внутри него (рост, температура)
 *       flag    да/нет (торг, в кредит)                text    текст, только показываем
 * option  - из этого поля покупатель выбирает вариант (размер, цвет, объем)
 * filter  - показывать в фильтрах; sort - [подпись по убыванию, подпись по возрастанию]
 * spec    - false, если не нужно в характеристиках; card - показывать в карточке
 * order   - порядок значений; format(v) - свой вид значения; labels - подписи значений { fwd: 'Передний' }
 */
export const signed = n => (n > 0 ? '+' : n < 0 ? MINUS : '') + Math.abs(n);

export function show(field, v) {
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return '';
  if (field.time) return duration(+v);
  const u = field.unit ? (/^[°%]/.test(field.unit) ? '' : NB) + field.unit : '';
  const n = x => field.sign ? signed(x) : field.plain ? String(x) : num(x);
  switch (field.kind) {
    case 'number': return n(v) + u;
    case 'span': return `от ${n(v[0])} до ${n(v[1])}${u}`;
    case 'flag': return v ? 'да' : 'нет';
    default: return list(v).map(x => field.labels?.[x] ?? x).join(', ') + u;
  }
}

/** Характеристики для карточки товара: [{key, label, value}] - пустые поля пропускаются */
export const specs = (item, fields) => Object.entries(fields)
  .filter(([k, f]) => f.spec !== false && !f.option)
  .map(([key, f]) => ({ key, label: f.label, value: show(f, item.fields?.[key]) }))
  .filter(s => s.value);

/** Короткая строка под названием: поля с card: true */
export const brief = (item, fields, sep = ', ') => Object.entries(fields)
  .filter(([, f]) => f.card).map(([k, f]) => show(f, item.fields?.[k])).filter(Boolean).join(sep);

/** Проверка данных при сборке: опечатка в поле не должна дойти до клиента */
export function validate(items, fields, sections = []) {
  const err = [], ids = new Set();
  for (const it of items) {
    const at = `«${it.name || it.id}»`;
    if (!it.id || !it.name) err.push(`${at}: нет id или названия`);
    if (ids.has(it.id)) err.push(`${at}: id ${it.id} повторяется`);
    ids.add(it.id);
    if (it.price != null && !(it.price >= 0)) err.push(`${at}: цена не число`);
    if (it.old && it.old <= it.price) err.push(`${at}: старая цена не больше новой`);
    if (sections.length) for (const s of list(it.section)) if (!sections.some(x => x.id === s)) err.push(`${at}: нет раздела ${s}`);
    for (const [k, v] of Object.entries(it.fields || {})) {
      const f = fields[k];
      if (!f) { err.push(`${at}: поле ${k} не описано в схеме`); continue; }
      if (f.kind === 'number' && v != null && typeof v !== 'number') err.push(`${at}: ${k} должно быть числом`);
      if (f.kind === 'span' && !(Array.isArray(v) && v.length === 2 && v[0] <= v[1])) err.push(`${at}: ${k} должно быть [от, до]`);
    }
    for (const v of it.variants || []) for (const k of Object.keys(v))
      if (!['price', 'old', 'stock', 'photo', 'minutes'].includes(k) && !fields[k]?.option) err.push(`${at}: в варианте поле ${k} без option`);
  }
  return err;
}
