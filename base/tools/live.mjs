/**
 * Боевой режим. Включается одной настройкой в site.js: live: 'https://адрес-сайта/'. Пусто - обычное демо.
 * Убирает метку демо, noindex и придуманные блоки (sample: true). Добавляет canonical, sitemap.xml, robots.txt, разметку магазина и товаров,
 * страницу каждого товара и Яндекс Метрику, если указан metrika. Чего не хватает для настоящего сайта, говорит до сборки.
 *   metrika: 12345678                      - номер счетчика, цель «заказ отправлен» - order_sent
 *   shop: { type: 'ClothingStore', city: 'Казань', hours: 'Mo-Su 10:00-21:00', seller: 'ИП Иванов И. И., ОГРНИП 000' }
 */
import { inStock, priceRange } from '../core/variants.js';
import { phoneDigits } from '../core/util.js';
import { links } from '../core/messenger.js';
export const GOAL = 'order_sent';
const RESERVED = ['img', 'fonts'];

/** Демо: боевые настройки в страницу не попадают. Боевой: { config, errors, notes } */
export function prepare(site) {
  const { live, metrika, shop, ...config } = site.config, items = site.items; if (!live) return { config, items, errors: [], notes: [] };
  const errors = [], notes = [], c = { ...config, demo: '', live, shop: shop || {} }, say = t => JSON.stringify(t ?? '').match(/пример[а-я]*/i)?.[0];
  let u; try { u = new URL(live); } catch { /* ниже */ } if (u?.protocol !== 'https:' || u.search || u.hash || !u.pathname.endsWith('/')) errors.push('live: нужен полный адрес с https:// и косой чертой в конце, например https://site.ru/');
  else if (u.pathname !== '/') notes.push(`robots.txt поисковики читают только в корне домена: перенесите его в ${u.origin}/robots.txt`);
  if (metrika) { if (/^\d{5,12}$/.test(metrika)) c.metrika = +metrika; else errors.push('metrika: нужен номер счетчика, только цифры'); } else notes.push('Метрика не подключена: не указан metrika');
  for (const k of c.channels || ['whatsapp', 'telegram']) if (!c.contacts?.[k]) errors.push(`contacts.${k} пустой: заказ некому отправить. Впишите контакт или уберите ${k} из channels`);
  if (say(c.contacts)) errors.push('contacts: осталось слово «примерный»'); if (!c.contacts?.address) notes.push('нет адреса магазина в contacts.address');
  for (const k of ['reviews', 'about']) if (c[k]?.sample) { delete c[k]; c.page = c.page.filter(o => o.s !== k); notes.push(`${k}: это пример, на боевой сайт не попал`); }
  if (c.page.some(o => o.sample) || c.booking?.masters?.some(m => m.sample)) errors.push('в page или booking остался sample: true: впишите настоящие данные');
  if (say([c.note, c.texts, c.delivery, c.faq])) notes.push('в note, texts, delivery или faq осталось слово «примерные»: проверьте, что это правда');
  if (!c.shop.seller) notes.push('нет shop.seller: по закону на сайте нужны название продавца и ОГРН или ОГРНИП'); if (c.sheet) notes.push('цены из таблицы видны на сайте сразу, а разметка для поиска обновится только после новой сборки');
  const seen = new Set(); for (const it of items) { const id = String(it.id); if (!/^[a-z\d][a-z\d_-]*$/i.test(id) || RESERVED.includes(id.toLowerCase())) errors.push(`«${it.name}»: id «${id}» не годится для адреса страницы, нужны латинские буквы, цифры и дефис`); else if (seen.has(id.toLowerCase())) errors.push(`«${it.name}»: такой адрес страницы уже есть, ${id}`); seen.add(id.toLowerCase()); }
  return { config: c, items, errors, notes };
}

const clean = o => Array.isArray(o) ? o.map(clean) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length)).map(([k, v]) => [k, clean(v)])) : o;
const json = o => `<script type="application/ld+json">${JSON.stringify(clean({ '@context': 'https://schema.org', ...o })).replace(/</g, '\\u003c')}</script>`;
const big = (c, photos, p) => photos[p] ? `${c.live}img/${p}-${photos[p].sizes.at(-1)}.webp` : /^https?:/.test(p) ? p : null;
export const itemUrl = (c, it) => `${c.live}${it.id}/`;

/** Только то, что магазин сам о себе написал. Оценок и отзывов в разметке нет: свои отзывы поисковики не принимают. */
export const shopData = (c, items) => { const s = c.shop, k = c.contacts, id = c.live + '#shop'; return json({ '@graph': [
  { '@type': s.type || 'Store', '@id': id, name: c.name, legalName: s.seller?.split(',')[0], description: c.description, url: c.live, image: c.live + 'og.jpg', telephone: k.phone || k.whatsapp ? '+' + phoneDigits(k.phone || k.whatsapp) : null, address: k.address ? { '@type': 'PostalAddress', streetAddress: k.address, addressLocality: s.city, addressCountry: s.country || 'RU' } : null, openingHours: s.hours, hasMap: k.map, sameAs: k.telegram && !/^[+\d\s()-]+$/.test(k.telegram) ? [links.telegram(k.telegram, '').split('?')[0]] : null },
  { '@type': 'WebSite', '@id': c.live + '#site', name: c.name, url: c.live, inLanguage: 'ru', publisher: { '@id': id } },
  { '@type': 'ItemList', numberOfItems: items.length, itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, url: itemUrl(c, it), name: it.name })) }] }); };

export const itemData = (c, it, photos) => { const r = priceRange(it), url = itemUrl(c, it), offer = { priceCurrency: 'RUB', url, availability: `https://schema.org/${inStock(it) ? 'InStock' : 'OutOfStock'}`, seller: { '@id': c.live + '#shop' } }, img = (it.photos || []).map(p => big(c, photos, p)).filter(Boolean), service = c.goal === 'booking';
  const color = [].concat(it.fields?.color ?? [], ...(it.variants || []).map(v => v.color ?? [])), one = new Set(color).size === 1 ? color[0] : null;
  return json({ '@graph': [
    { '@type': service ? 'Service' : 'Product', '@id': url + '#item', name: it.name, description: it.text || `${it.name}. ${c.name}`, url, image: img, ...(service ? { provider: { '@id': c.live + '#shop' } } : { sku: String(it.id), color: one }), offers: r && (r[0] === r[1] ? { '@type': 'Offer', price: r[0], ...offer } : { '@type': 'AggregateOffer', lowPrice: r[0], highPrice: r[1], offerCount: it.variants.length, ...offer }) },
    { '@type': c.shop.type || 'Store', '@id': c.live + '#shop', name: c.name, url: c.live, image: c.live + 'og.jpg', telephone: c.contacts.phone || c.contacts.whatsapp ? '+' + phoneDigits(c.contacts.phone || c.contacts.whatsapp) : null, address: c.contacts.address ? { '@type': 'PostalAddress', streetAddress: c.contacts.address, addressLocality: c.shop.city, addressCountry: c.shop.country || 'RU' } : null },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: c.name, item: c.live }, { '@type': 'ListItem', position: 2, name: it.name, item: url }] }] }); };

const xml = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const sitemap = (c, items) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[c.live, ...items.map(it => itemUrl(c, it))].map(u => `<url><loc>${xml(u)}</loc></url>`).join('\n')}\n</urlset>\n`;
export const robots = c => `User-agent: *\nAllow: /\n\nSitemap: ${c.live}sitemap.xml\n`;

/** Счетчик. Вебвизор, карта кликов и сбор ссылок выключены: в ссылке на мессенджер лежит текст заказа с именем и телефоном. */
export const metrika = id => id ? `<script>(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,'script','https://mc.yandex.ru/metrika/tag.js','ym');ym(${id},'init',{webvisor:false,clickmap:false,trackLinks:false,accurateTrackBounce:true})</script><noscript><img src="https://mc.yandex.ru/watch/${id}" style="position:absolute;left:-9999px" alt=""></noscript>` : '';
