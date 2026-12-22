/** Наборы товаров, на которых ломаются сайты. Проверка собирает сайт с каждым и смотрит, что все держится. */
const copy = x => JSON.parse(JSON.stringify(x)), site = (s, f) => { const c = copy({ config: s.config, items: s.items }); f(c); return c; };
export const datasets = {
  two: s => site(s, c => { c.items = c.items.slice(0, 2); }),
  many: s => site(s, c => { c.items = Array.from({ length: 228 }, (_, i) => { const it = copy(c.items[i % c.items.length]); return { ...it, id: `n${i}`, name: `${it.name} ${i + 1}` }; }); }),
  nophoto: s => site(s, c => c.items.forEach((it, i) => { if (i % 2 === 0) it.photos = []; })),
  noprice: s => site(s, c => c.items.forEach((it, i) => { if (i % 2 === 0) { delete it.price; delete it.old; it.variants?.forEach(v => { delete v.price; delete v.old; }); } })),
  long: s => site(s, c => c.items.forEach((it, i) => { it.name = i % 2 ? 'Электрофотополупроводниковый высокоинтеллектуальный' : it.name + ' с очень длинным названием, которое владелец скопировал из накладной поставщика вместе с артикулом АБВ-1234567890/2024'; })),
  /** Нет вариантов на выбор: ни размера, ни цвета, ни объема */
  nooptions: s => site(s, c => c.items.forEach(it => { if (it.price == null) it.price = it.variants?.find(v => v.price != null)?.price; delete it.variants; })),
  /** Нет поля, по которому первый экран сортирует каталог (температура и подобное) */
  nomatch: s => site(s, c => { const keys = new Set((c.config.scenes || []).flatMap(x => Object.keys(x.match || {}))); keys.forEach(k => { delete c.config.fields[k]; }); c.config.scenes?.forEach(x => { delete x.match; delete x.what; }); c.items.forEach(it => { keys.forEach(k => { delete it.fields?.[k]; it.variants?.forEach(v => { delete v[k]; }); }); }); })
};
