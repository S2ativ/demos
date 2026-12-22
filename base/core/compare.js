import { show } from './fields.js';
import { money } from './util.js';
/** Таблица сравнения: строки из полей, отмечает различия и лучшее значение (better: 'less' | 'more' в схеме) */
export function compare(items, fields) {
  const rows = [{ key: 'price', label: 'Цена', better: 'less', f: { format: money }, get: i => i.price },
    ...Object.entries(fields).filter(([, f]) => f.spec !== false && !f.option).map(([key, f]) => ({ key, label: f.label, better: f.better, f, get: i => i.fields?.[key] }))];
  return rows.map(r => {
    const raw = items.map(r.get), cells = raw.map(v => show({ kind: 'one', ...r.f }, v) || 'нет данных');
    const nums = raw.filter(v => typeof v === 'number'), best = r.better && nums.length > 1 && new Set(nums).size > 1 ? (r.better === 'less' ? Math.min : Math.max)(...nums) : null;
    return { key: r.key, label: r.label, differs: new Set(cells).size > 1, cells: cells.map((text, i) => ({ text, best: best != null && raw[i] === best })) };
  }).filter(r => r.cells.some(c => c.text !== 'нет данных'));
}
/** Добавить или убрать из списка с ограничением. { ids, full } */
export const toggleLimited = (ids, id, max = 3) => ids.includes(id) ? { ids: ids.filter(x => x !== id) } : ids.length >= max ? { ids, full: true } : { ids: [...ids, id] };
