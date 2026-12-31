import { norm, list } from './util.js';
import { show } from './fields.js';

const EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.", RU = 'йцукенгшщзхъфывапролджэячсмитьбю';
const swap = s => [...s].map(c => { const i = EN.indexOf(c); return i < 0 ? c : RU[i]; }).join('');
const ENDS = /(иями|ями|ами|ого|его|ому|ему|ыми|ими|ая|яя|ое|ее|ые|ие|ый|ий|ой|ую|юю|ых|их|ым|им|ом|ем|ам|ям|ах|ях|ов|ев|ей|а|я|о|е|ы|и|у|ю|ь)$/;
const stem = w => w.length > 4 ? w.replace(ENDS, '') : w;

/** Одна опечатка: лишняя, пропущенная, чужая или переставленная буква */
export function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

export function indexItem(item, fields) {
  const own = Object.fromEntries(Object.entries(fields).filter(([, f]) => f.option).map(([k]) => [k, [...new Set((item.variants || []).filter(v => v.stock !== 0).flatMap(v => list(v[k])))]])); // цвета и размеры в наличии
  const parts = [item.name, item.text, item.keywords, ...Object.values(own).flat(), ...Object.entries(item.fields || {}).filter(([k]) => fields[k] && fields[k].kind !== 'span' && fields[k].find !== false).map(([k, v]) => show(fields[k], v))];
  const split = t => norm(t).split(' ').filter(Boolean), text = new Set(split(item.text)), strong = new Set(split(parts.filter((_, i) => i !== 1).flatMap(list).join(' ')));
  // Описание только помогает: если вещь нашлась по названию или характеристике, случайные упоминания в тексте уже не нужны
  return { name: norm(item.name), words: [...new Set([...strong, ...text])].map(w => ({ w, s: stem(w), weak: !strong.has(w) })) };
}

/** 0 - не подходит, больше - лучше. Все слова запроса должны найтись. */
export function score(ix, query) {
  const q = norm(query); if (!q) return 1;
  const run = (text, base) => {
    let sum = base, loose = false;
    for (const t of text.split(' ')) {
      const st = stem(t);
      let best = 0, firm = false;
      for (const { w, s, weak } of ix.words) {
        const v = w === t ? 5 : w.startsWith(st) ? 4 : st.length > 3 && w.includes(st) ? 2 : t.length > 3 && t[0] === w[0] && (near(st, s) || near(t, w) || (st.length > 4 && near(st, w.slice(0, st.length)))) ? 1 : 0;
        if (v > best) best = v;
        if (v && !weak) firm = true;
      }
      if (!best) return 0;
      if (!firm) loose = true;
      sum += best + (ix.name.includes(st) ? 2 : 0);
    }
    return loose ? sum : sum + 1000;
  };
  return run(q, 1) || (/[a-z]/.test(String(query)) ? run(norm(swap(String(query).toLowerCase())), 0) : 0);
}
