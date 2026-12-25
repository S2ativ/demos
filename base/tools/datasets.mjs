/** Наборы товаров, на которых ломаются сайты. Проверка собирает сайт с каждым и смотрит, что все держится. */
const copy = x => JSON.parse(JSON.stringify(x)), site = (s, f) => { const c = copy({ config: s.config, items: s.items }); f(c); if (!c.keep) delete c.config.live; delete c.keep; return c; };
export const datasets = {
  two: s => site(s, c => { c.items = c.items.slice(0, 2); }),
  many: s => site(s, c => { c.items = Array.from({ length: 228 }, (_, i) => { const it = copy(c.items[i % c.items.length]); return { ...it, id: `n${i}`, name: `${it.name} ${i + 1}` }; }); }),
  nophoto: s => site(s, c => c.items.forEach((it, i) => { if (i % 2 === 0) it.photos = []; })),
  noprice: s => site(s, c => c.items.forEach((it, i) => { if (i % 2 === 0) { delete it.price; delete it.old; it.variants?.forEach(v => { delete v.price; delete v.old; }); } })),
  long: s => site(s, c => c.items.forEach((it, i) => { it.name = i % 2 ? 'Электрофотополупроводниковый высокоинтеллектуальный' : it.name + ' с очень длинным названием, которое владелец скопировал из накладной поставщика вместе с артикулом АБВ-1234567890/2024'; })),
  /** Нет вариантов на выбор: ни размера, ни цвета, ни объема */
  nooptions: s => site(s, c => c.items.forEach(it => { if (it.price == null) it.price = it.variants?.find(v => v.price != null)?.price; delete it.variants; })),
  /** Нет поля, по которому первый экран сортирует каталог (температура и подобное) */
  nomatch: s => site(s, c => { const keys = new Set((c.config.scenes || []).flatMap(x => Object.keys(x.match || {}))); keys.forEach(k => { delete c.config.fields[k]; }); c.config.scenes?.forEach(x => { delete x.match; delete x.what; }); c.items.forEach(it => { keys.forEach(k => { delete it.fields?.[k]; it.variants?.forEach(v => { delete v[k]; }); }); }); }),
};
/** Те же товары, но сайт работает иначе: заявка со сравнением и запись. Заодно собираются виды секций, которых нет у этого сайта. Проходится весь путь до сообщения. */
const put = (c, s, o) => { const i = c.page.findIndex(x => x.s === s); if (i < 0) c.page.splice(-1, 0, { s, ...o }); else c.page[i] = { ...c.page[i], ...o }; };
export const goals = {
  inquiry: s => site(s, ({ config: c }) => { c.goal = 'inquiry'; c.compare = 3; delete c.delivery; delete c.promos; c.page = c.page.filter(x => x.s !== 'delivery'); if (c.scenes) { c.scenes = c.scenes.slice(0, 2); c.start = c.land = 0; c.dark = false; put(c, 'hero', { kind: 'split', control: 'line' }); }
    c.inquiry = { when: true, kinds: [{ id: 'see', label: 'Посмотреть', text: 'Хочу посмотреть' }, { id: 'count', label: 'Рассчитать', text: 'Рассчитайте, пожалуйста' }] }; put(c, 'grid', { kind: 'wall', card: 'row' }); put(c, 'inquiry', {}); }),
  booking: s => site(s, ({ config: c, items }) => { c.goal = 'booking'; delete c.delivery; delete c.promos; c.page = c.page.filter(x => x.s !== 'delivery'); c.fields.min = { label: 'Длится', kind: 'number', unit: 'мин' }; items.forEach((it, i) => { delete it.variants; it.price ??= 1000; it.fields = { ...it.fields, min: 30 + i % 4 * 30 }; });
    c.booking = { minutes: 'min', schedule: Object.fromEntries(['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map(d => [d, ['10:00', '20:00']])), masters: [{ id: 'a', name: 'Первый мастер', note: 'пример' }, { id: 'b', name: 'Второй мастер', note: 'пример', off: ['вт'] }] }; if (c.scenes) put(c, 'hero', { control: 'names' }); put(c, 'grid', { kind: 'columns', card: 'tag', cols: 3 }); put(c, 'booking', { sample: true }); })
};
/** Боевой режим на проверочном адресе: контакты и счетчик ненастоящие, наружу ничего не уходит */
export const lives = {
  live: s => site(s, c => { c.keep = true; const k = c.config; Object.assign(k, { channels: ['whatsapp', 'telegram'], live: 'https://shop.example/magazin/', metrika: 12345678, note: '', shop: { type: 'Store', city: 'Казань', hours: 'Mo-Su 10:00-21:00', ...k.shop, seller: 'ИП Проверка, ОГРНИП 000000000000000' } }); k.contacts = { whatsapp: '79000000000', telegram: 'example_shop', phone: '+7 900 000-00-00', address: 'Садовая, 12', hours: k.contacts.hours, map: '' }; })
};
