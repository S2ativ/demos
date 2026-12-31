import { itemData, prepare, robots, sitemap } from '../tools/live.mjs';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createCatalog, toggle } from '../core/catalog.js';
import { validate, specs, brief } from '../core/fields.js';
import { near } from '../core/search.js';
import { options, resolve, priceRange, preselect } from '../core/variants.js';
import { createStore } from '../core/store.js';
import { createCart } from '../core/cart.js';
import { orderText, inquiryText, bookingText } from '../core/messages.js';
import { links, pasted } from '../core/messenger.js';
import { rules, formatPhone } from '../core/forms.js';
import { days, times, mastersFor, duration } from '../core/booking.js';
import { shared, line, missing } from '../core/pick.js';
import { dayList } from '../sections/cart.js';
import { price, wished } from '../ctx.js';
import { compare, toggleLimited } from '../core/compare.js';
import { parseCSV, rowsToItems, sheetUrl } from '../core/source.js';

const wear = { size: { label: 'Размер', kind: 'many', option: true, filter: true }, color: { label: 'Цвет', kind: 'one', option: true, filter: true }, warm: { label: 'Тепло при', kind: 'span', unit: '°', sign: true, filter: true }, cloth: { label: 'Ткань', kind: 'one', filter: true, card: true } };
const coats = [
  { id: 1, name: 'Пальто «Мост»', section: ['w'], price: 20000, fields: { warm: [-5, 7], cloth: 'Шерсть' }, variants: [{ size: '42', color: 'Серый' }, { size: '44', color: 'Серый', stock: 0 }, { size: '44', color: 'Черный', price: 22000, stock: 1 }] },
  { id: 2, name: 'Пуховик короткий', section: ['w', 'm'], price: 15000, old: 18000, fields: { warm: [-15, -2], cloth: 'Нейлон' }, variants: [{ size: '44', color: 'Черный' }] },
  { id: 3, name: 'Плащ', section: ['m'], price: 9000, stock: 0, fields: { warm: [5, 17], cloth: 'Хлопок' } }
];
const cars = { year: { label: 'Год', kind: 'number', plain: true, filter: true, sort: ['Сначала новее'], card: true, better: 'more' }, km: { label: 'Пробег', kind: 'number', unit: 'км', filter: true, card: true, better: 'less' }, gear: { label: 'Коробка', kind: 'one', filter: true }, credit: { label: 'Можно в кредит', kind: 'flag', filter: true } };
const garage = [{ id: 'a', name: 'BMW 320d', price: 3e6, fields: { year: 2019, km: 80000, gear: 'Автомат', credit: true } }, { id: 'b', name: 'Audi Q5', price: 4e6, fields: { year: 2021, km: 40000, gear: 'Робот' } }];

test('фильтры строятся из полей любой ниши', () => {
  const c = createCatalog({ items: garage, fields: cars });
  assert.deepEqual(c.facets({}).map(f => [f.key, f.type]), [['price', 'range'], ['year', 'range'], ['km', 'range'], ['gear', 'options'], ['credit', 'options']]);
  assert.deepEqual(c.query({ filters: { km: [null, 50000] } }).items.map(i => i.id), ['b']);
  assert.deepEqual(c.query({ filters: { credit: true } }).items.map(i => i.id), ['a']);
  assert.deepEqual(c.query({ sort: 'year-desc' }).items.map(i => i.id), ['b', 'a']);
  assert.equal(brief(garage[0], cars), '2019, 80\u00a0000\u00a0км');
  assert.equal(specs(garage[1], cars).length, 3);
});
test('отрезок: точка внутри, проданное в конце, счетчики без своего фильтра', () => {
  const c = createCatalog({ items: coats, fields: wear });
  assert.deepEqual(c.query({ filters: { warm: -3 } }).items.map(i => i.id), [1, 2]);
  assert.deepEqual(c.query({ sort: 'price-asc' }).items.map(i => i.id), [2, 1, 3]);
  const size = c.facets({ filters: { size: ['42'] } }).find(f => f.key === 'size');
  assert.deepEqual(size.options.map(o => [o.value, o.count, o.on]), [['42', 1, true], ['44', 2, false]]);
  assert.equal(c.query({ filters: { size: ['44'], color: ['Серый'] } }).total, 0 + 1); // размер и цвет есть, но в разных вариантах - позицию не прячем
  assert.deepEqual(toggle({ size: ['42'] }, 'size', '42').size, []);
});
test('поиск: ё, окончания, опечатка, раскладка', () => {
  const c = createCatalog({ items: coats, fields: wear }), f = q => c.query({ q }).items.map(i => i.id);
  assert.deepEqual(f('пуховики'), [2]); assert.deepEqual(f('пухавик'), [2]); assert.deepEqual(f('gfkmnj'), [1]); assert.deepEqual(f('шерсть пальто'), [1]); assert.deepEqual(f('самовар'), []);
  assert.ok(near('плащ', 'палщ'));
});
test('варианты: наличие, цена, автовыбор', () => {
  assert.deepEqual(priceRange(coats[0]), [20000, 22000]);
  const o = options(coats[0], wear, { color: 'Серый' }).find(x => x.key === 'size');
  assert.deepEqual(o.values.map(v => [v.value, v.out]), [['42', false], ['44', true]]);
  assert.equal(resolve(coats[0], wear, { size: '44', color: 'Черный' }).price, 22000);
  assert.deepEqual(resolve(coats[0], wear, { size: '44' }).missing, ['color']);
  assert.equal(resolve(coats[0], wear, { size: '44', color: 'Серый' }).out, true);
  assert.deepEqual(preselect(coats[1], wear), { size: '44', color: 'Черный' });
});
test('корзина: остаток, акции, доставка, текст', () => {
  const c = createCatalog({ items: coats, fields: wear }), store = createStore({});
  const cart = createCart({ store, catalog: () => c, fields: wear, promos: [{ type: 'free-delivery', from: 30000, ways: ['c'] }, { type: 'nth', n: 2, percent: 10 }], delivery: [{ id: 'c', label: 'Курьер', price: 400 }] });
  assert.equal(cart.add(1, { size: '44', color: 'Черный' }), true);
  assert.equal(cart.add(1, { color: 'Черный', size: '44' }), false); // остался один
  assert.equal(cart.totals('c').delivery, 400);
  cart.add(2, { size: '44', color: 'Черный' });
  const t = cart.totals('c');
  assert.deepEqual([t.goods, t.discount, t.delivery, t.total, cart.count()], [37000, 1500, 0, 35500, 2]);
  const text = orderText({ lines: cart.lines(), totals: t, data: { name: 'Анна', phone: '+7 900 000-00-00' } });
  assert.match(text, /1\. Пальто «Мост», размер 44, цвет черный - 22 000 ₽/); assert.match(text, /Скидка: 1 500 ₽/); assert.match(text, /Курьер: бесплатно/); assert.match(text, /Имя: Анна/);
  cart.setQty(cart.lines()[0].key, 0); assert.equal(cart.count(), 1);
  store.set({ cart: [{ id: 'gone', sel: {}, qty: 1 }] }); assert.equal(cart.count(), 0);
});
test('заявка и запись', () => {
  assert.match(inquiryText({ kind: { label: 'Хочу записаться на тест-драйв' }, items: [garage[0]], brief: i => brief(i, cars), data: { name: 'Олег' }, when: 'завтра, 12:00' }), /BMW 320d \(2019, 80 000 км\) - 3 000 000 ₽[\s\S]*Удобное время: завтра, 12:00/);
  assert.match(bookingText({ services: [{ name: 'Стрижка', price: 1500 }, { name: 'Цвет', price: 6000, from: true }], when: 'завтра' }), /Вместе: от 7 500 ₽[\s\S]*Подтвердите/);
  const sch = { пн: ['10:00', '20:00'], вт: ['10:00', '20:00'], ср: ['10:00', '20:00'], чт: ['10:00', '20:00'], пт: ['10:00', '20:00'], сб: ['11:00', '18:00'], вс: null };
  const d = days({ schedule: sch, off: ['вт'], now: new Date(2026, 11, 21, 18, 10), length: 90 }); // понедельник, вечер
  assert.equal(d[0].closed, true); assert.equal(d[1].closed, true); assert.equal(d[2].slots[0], '10:00'); assert.equal(d[6].closed, true);
  assert.deepEqual(times({ open: ['10:00', '12:00'], length: 60 }), ['10:00', '10:30', '11:00']);
  assert.equal(mastersFor([{ id: 1, services: ['x'] }, { id: 2 }], [{ id: 'y' }]).length, 1);
});
test('сравнение', () => {
  const r = compare(garage, cars);
  assert.equal(r.find(x => x.key === 'km').cells[1].best, true); assert.equal(r.find(x => x.key === 'price').cells[0].best, true);
  assert.equal(toggleLimited([1, 2, 3], 4).full, true);
});
test('телефон, ссылки', () => {
  assert.equal(rules.phone('8 900 123-45-67'), ''); assert.match(rules.phone('900'), /не хватает/);
  assert.equal(formatPhone('89001234567'), '+7 900 123-45-67'); assert.equal(formatPhone('+375291234567'), '+375291234567');
  assert.equal(links.whatsapp('8 (900) 123-45-67', 'а б'), 'https://wa.me/79001234567?text=%D0%B0%20%D0%B1');
  assert.match(links.telegram('@shop', 'x'), /t\.me\/shop\?text=x/); assert.match(links.telegram('', 'x'), /share\/url/);
});
test('таблица: варианты по строкам, отрезок, скрытие, ошибки', () => {
  const csv = 'id;Название;Раздел;Цена;Размер;Цвет;Тепло при;Ткань;Остаток;Показывать\r\n1;"Пальто ""Мост""";Женское;20 000 ₽;42, 44;Серый;−5 .. 7;Шерсть;;\r\n1;;;22000;46;Серый;;;0;\r\n9;Скрытое;;1;;;;;;нет\r\n';
  const it = rowsToItems(parseCSV(csv), wear, [{ id: 'w', label: 'Женское' }]);
  assert.equal(it.length, 1); assert.equal(it[0].name, 'Пальто "Мост"'); assert.deepEqual(it[0].section, ['w']); assert.deepEqual(it[0].fields.warm, [-5, 7]);
  assert.equal(it[0].variants.length, 3); assert.equal(it[0].variants[2].stock, 0); assert.deepEqual(priceRange(it[0]), [20000, 22000]);
  assert.match(sheetUrl('https://docs.google.com/spreadsheets/d/e/2PACX-abc/pubhtml'), /2PACX-abc\/pub\?gid=0&single=true&output=csv/);
  assert.equal(validate(coats, wear).length, 0); assert.equal(validate([{ id: 1, name: 'x', fields: { zzz: 1 } }], wear).length, 1);
});

const files = d => readdirSync(new URL('../' + d, import.meta.url)).filter(f => /\.(js|css)$/.test(f)).map(f => (d ? d + '/' : '') + f), read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('боевой режим: чего не хватает, говорит до сборки, а в демо ничего боевого нет', () => {
  const site = (config, items = [{ id: 'a-1', name: 'Вещь', price: 100 }]) => ({ config: { page: [{ s: 'reviews' }, { s: 'grid' }], channels: ['whatsapp'], contacts: { whatsapp: '79001234567', address: 'Садовая, 1' }, reviews: { sample: true, list: [{}] }, demo: 'Демо', ...config }, items });
  const d = prepare(site({ live: '', metrika: 12345678, shop: { seller: 'x' } })); assert.equal(d.config.demo, 'Демо'); assert.ok(!('metrika' in d.config) && !('live' in d.config) && !('shop' in d.config) && d.config.reviews);
  const l = prepare(site({ live: 'https://a.ru/', metrika: '12345678' })); assert.deepEqual(l.errors, []); assert.equal(l.config.demo, ''); assert.equal(l.config.metrika, 12345678); assert.ok(!l.config.reviews && l.config.page.length === 1, 'придуманные отзывы не попадают на боевой сайт');
  for (const bad of [{ live: 'a.ru' }, { live: 'https://a.ru/x' }, { live: 'https://a.ru/', contacts: {} }, { live: 'https://a.ru/', metrika: 'код' }, { live: 'https://a.ru/', contacts: { whatsapp: '7', address: 'Садовая (адрес примерный)' } }]) assert.ok(prepare(site(bad)).errors.length, JSON.stringify(bad));
  assert.equal(prepare(site({ live: 'https://a.ru/' }, ['A', 'a', 'вещь', 'img', '../x'].map(id => ({ id, name: id })))).errors.length, 4);
  const it = { id: 'a-1', name: '</script><b>', variants: [{ price: 5 }, { price: 7, stock: 0 }] }, t = itemData(l.config, it, {}), g = JSON.parse(t.match(/>(.*)<\/script>$/)[1])['@graph'][0]; assert.deepEqual([g.offers.lowPrice, g.offers.highPrice, g.offers.availability], [5, 7, 'https://schema.org/InStock']); assert.equal(t.split('</script>').length, 2);
  assert.match(sitemap(l.config, l.items), /<loc>https:\/\/a\.ru\/a-1\/<\/loc>/); assert.match(robots(l.config), /Sitemap: https:\/\/a\.ru\/sitemap\.xml/);
});
test('ВК и MAX: ссылка на чат, текст человек вставляет сам', () => {
  assert.equal(links.vk('https://vk.com/salon_kzn', 'текст'), 'https://vk.me/salon_kzn'); assert.equal(links.vk('@salon_kzn', ''), 'https://vk.me/salon_kzn'); assert.equal(links.vk('', ''), 'https://vk.com/im');
  assert.equal(links.max('salon', ''), 'https://max.ru/salon'); assert.deepEqual(['vk', 'max', 'whatsapp', 'telegram'].map(pasted), [true, true, false, false]);
});
const hair = { len: { label: 'Длина', kind: 'one', option: true, order: ['Короткие', 'Длинные'] } };
const cut = { id: 'c', name: 'Стрижка', price: 1500, variants: [{ len: 'Короткие', price: 1500, minutes: 45 }, { len: 'Длинные', price: 2100, minutes: 75 }] }, brow = { id: 'b', name: 'Брови', price: 700 }, dye = { id: 'd', name: 'Сложное окрашивание', price: 7000, from: true };
test('набор услуг: общий вариант один на всех, цена и время своего варианта, «от» не теряется', () => {
  assert.deepEqual(shared([cut, brow], hair).map(x => [x.key, x.values]), [['len', ['Короткие', 'Длинные']]]); assert.deepEqual(missing([cut, brow], hair), ['len']); assert.deepEqual(missing([brow], hair), []);
  const l = line(cut, hair, { len: 'Длинные' }); assert.deepEqual([l.name, l.price, l.from, l.minutes], ['Стрижка, длинные', 2100, false, 75]); assert.equal(line(cut, hair).from, true); assert.equal(line(dye, hair).from, true);
  assert.deepEqual([90, 60, 45].map(duration), ['1 ч 30 мин', '1 ч', '45 мин']);
});
test('выбор с первого экрана: каталог показывает цену этого варианта', () => {
  const ctx = want => ({ cfg: { fields: hair }, T: { from: 'от', noPrice: 'по запросу' }, want }), txt = h => h.replace(/<[^>]+>/g, '').replace(/\u00a0|\u202f/g, ' ');
  assert.match(txt(price(cut, ctx())), /^от 1 500/); assert.match(txt(price(cut, ctx({ values: { len: 'Длинные' } }))), /^2 100/); assert.equal(wished(cut, ctx({ values: { len: 'Длинные' } })).label, 'Длинные');
  assert.equal(wished(brow, ctx({ values: { len: 'Длинные' } })), null); assert.equal(wished(cut, ctx({ values: { len: 'Средние' } })), null); assert.match(txt(price(dye, ctx({ values: { len: 'Длинные' } }))), /^от 7 000/);
});
test('день заказа: не раньше срока, выходные пропущены', () => {
  const l = dayList({ from: 3, count: 7, off: ['вс'] }, new Date(2026, 11, 25, 23, 50)).map(x => x[0]); assert.equal(l[0], 'пн, 28 декабря'); assert.equal(l.length, 6); assert.ok(!l.some(x => x.startsWith('вс')));
});

test('база не знает нишу: ни одного слова про одежду, цветы или машины', () => {
  for (const f of [...files(''), ...files('core'), ...files('sections')]) { const m = read(f).match(/[^\n]{0,30}(одежд|куртк|пальто|пухов|шуб|свитер|помер[и]|меряйте|примерк|надеть|жарко|холодно|погод[аыу]|градус|букет|цветок|пробег)[^\n]{0,20}/i); if (m && !(f === 'core/fields.js' || f === 'core/booking.js' || f === 'sections/hero.js' && /погода, цвета/.test(m[0]))) assert.fail(`${f}: ${m[0]}`); }
});
test('размер текста берется только из восьми ступеней', () => {
  for (const f of [...files(''), ...files('core'), ...files('sections'), ...files('addons')].filter(f => f.endsWith('.css'))) for (const m of read(f).matchAll(/font-size:([^;}]+)|font:([^;}]+)/g)) { const v = m[1] || m[2]; assert.ok(/var\(--t[1-8]\)|inherit/.test(v) || (f === 'sections/hero.css' && /^min\(/.test(v)), `${f}: ${m[0]}`); }
});

test('корзина: одна позиция - один вариант, надпись не режется молча', () => {
  let st = { cart: [] }; const store = { get: () => st, set: p => { st = { ...st, ...p }; } }, F = { weight: { label: 'Вес', kind: 'one', option: true } }, it = { id: 'a', name: 'А', price: 1, fields: {}, variants: [{ weight: '1 кг', price: 100 }, { weight: '2 кг', price: 200 }] };
  const cart = createCart({ store, catalog: () => new Map([['a', it]]), fields: F, single: true });
  assert.equal(cart.add('a', { weight: '2 кг' }), true); assert.equal(cart.add('a', { weight: '1 кг' }), 'swap'); assert.equal(cart.lines().length, 1); assert.equal(cart.lines()[0].price, 100);
  assert.equal(rules.short('Мише 7 лет', { dataset: { max: 30 } }), ''); assert.match(rules.short('Ж'.repeat(31), { dataset: { max: 30 } }), /30 знаков с пробелами, а здесь 31/);
});
