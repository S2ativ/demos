import { esc as raw, tidy, money, plural, word } from '../../base/core/util.js';
import { signed, specs, show } from '../../base/core/fields.js';
import { hasFrom, inStock, options, priceRange } from '../../base/core/variants.js';
import { picture } from '../../base/core/ui.js';
import { names } from '../../base/core/messenger.js';

const esc = s => tidy(raw(s));
const ico = (d, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">${d}</svg>`;
export const I = {
  heart: ico('<path d="M12 20.5 3.8 12.3a5 5 0 0 1 7.1-7.1L12 6.3l1.1-1.1a5 5 0 0 1 7.1 7.1z"/>'),
  bag: ico('<path d="M4 8h16v13H4zM8 8V7a4 4 0 0 1 8 0v1"/>'), close: ico('<path d="m5 5 14 14M19 5 5 19"/>'),
  search: ico('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5.5 5.5"/>'), filter: ico('<path d="M3 7h18M6 12h12M10 17h4"/>'),
  left: ico('<path d="M20 12H5m7-7-7 7 7 7"/>'), right: ico('<path d="M4 12h15m-7-7 7 7-7 7"/>'), minus: ico('<path d="M5 12h14"/>'), plus: ico('<path d="M5 12h14M12 5v14"/>'),
  copy: ico('<path d="M8 8h12v12H8zM16 8V4H4v12h4"/>')
};
export const deg = t => signed(t) + '°';
export const thing = (cfg, n) => plural(n, ...cfg.what);
const pos = (t, a = 22, b = -28) => (a - t) / (a - b) * 100;                       // тепло слева, холод справа

export const price = it => { const r = priceRange(it); return r ? `<span class="price${it.old ? ' sale' : ''}">${hasFrom(it) ? 'от ' : ''}${money(r[0])}</span>${it.old ? ` <s>${money(it.old)}</s>` : ''}` : '<span class="price">Цена по запросу</span>'; };

export const warmBar = (it, t) => { const w = it.fields.warm; if (!w) return '';
  return `<span class="warm"><i style="left:${pos(w[1])}%;right:${100 - pos(w[0])}%"></i>${t == null ? '' : `<b style="left:${pos(t)}%"></b>`}</span><span class="warmt">${deg(w[1])}<span class="sr"> до </span><u></u>${deg(w[0])}</span>`; };

/** Раскладка плитки: на телефоне одна крупная и четыре половинки, на компьютере крупная и стенка 2x2 */
export function card(it, i, n, { photos, fav, temp }) {
  const k = i % 5, block = Math.floor(i / 5), left = n - block * 5, big = k === 0;
  const cls = [big ? 'big' : '', left < 5 ? 'tail t' + left : block % 2 ? 'flip' : '', inStock(it) ? '' : 'gone'].filter(Boolean).join(' ');
  return `<li class="card ${cls}" data-id="${raw(it.id)}"><a href="#${raw(it.id)}" data-act="open" data-id="${raw(it.id)}">
<span class="shot">${picture(photos, it.photos?.[0], { alt: it.name, sizes: big ? '(min-width:900px) 50vw, 100vw' : '(min-width:900px) 25vw, 50vw', eager: false })}${inStock(it) ? it.badge ? `<em>${esc(it.badge)}</em>` : '' : '<em class="no">Разобрали</em>'}</span>
<span class="cap"><span class="nm">${esc(it.name)}</span><span class="pr">${price(it)}</span>${warmBar(it, temp)}</span></a>
<button class="fav" data-act="fav" data-id="${raw(it.id)}" aria-pressed="${!!fav}" aria-label="В избранное: ${esc(it.name)}">${I.heart}</button></li>`;
}

/** Последняя плитка сетки: ведет дальше, а не оставляет дыру */
const nextTile = (n, t, cfg, colder) => `<li class="next t${n % 5}">${colder ? `<button data-act="temp" data-t="${colder.t}" data-stay><span>${t > colder.t ? 'Похолодало?' : 'Потеплело?'}</span><strong>${deg(colder.t)}</strong><span class="go">${thing(cfg, colder.n)} ${I.right}</span></button>`
  : `<button data-act="ask"><span>Не нашли свое?</span><strong>Спросите</strong><span class="go">Напишите нам ${I.right}</span></button>`}</li>`;

export function grid(list, ctx) {
  const { cfg, temp, next } = ctx;
  if (!list.length) return `<div class="none"><strong>${temp != null ? deg(temp) : '0'}</strong><h3>${ctx.q ? `По запросу «${esc(ctx.q)}» ничего нет` : 'Так не бывает'}</h3><p>${ctx.q ? 'Попробуйте короче: «пальто», «пух», «дождь».' : 'Под все условия сразу не подошла ни одна вещь. Уберите одно.'}</p><button class="btn" data-act="reset">Показать все</button></div>`;
  return `<ul class="grid">${list.map((it, i) => card(it, i, list.length, { ...ctx, fav: ctx.favs?.includes(it.id) })).join('')}${nextTile(list.length, temp, cfg, next)}</ul>`;
}

function hero(cfg, photos, n) {
  const T = cfg.scenes.map(s => s.t), hi = Math.max(...T), lo = Math.min(...T), cur = cfg.scenes.findIndex(s => s.t === cfg.start);
  const at = t => (hi - t) / (hi - lo) * 100;
  const layer = (s, i, cut) => `<div class="sc${i === cur ? ' on' : ''}" data-i="${i}"${i === cur ? '' : ' data-wait'}><div>${picture(photos, s.photo, { cut, sizes: '(min-width:900px) 60vw, 100vw', eager: i === cur })}</div></div>`;
  const lazy = html => html.replace(/ src="/g, ' data-src="').replace(/ srcset="/g, ' data-srcset="');
  return `<section class="hero${cfg.dark ? ' dark' : ''}${cfg.low ? ' low' : ''}" id="hero" style="--bg:${cfg.scenes[cur].bg}" aria-label="${esc(cfg.h1)}">
<div class="stage" id="stage">
<div class="lay back">${cfg.scenes.map((s, i) => i === cur ? layer(s, i) : lazy(layer(s, i))).join('')}</div>
<div class="digits${Math.abs(cfg.start) > 9 ? ' two' : ''}" aria-hidden="true"><span id="digits">${deg(cfg.start)}</span></div>
<div class="lay front" aria-hidden="true">${cfg.scenes.map((s, i) => i === cur ? layer(s, i, true) : lazy(layer(s, i, true))).join('').replace(/alt="[^"]*"/g, 'alt=""')}</div>
</div>
<div class="desk"><h1>${esc(cfg.h1)}</h1>
<div class="ruler" id="ruler" role="group" aria-label="Температура на улице" style="--at:${at(cfg.start)}%"><div class="ticks">${Array.from({ length: hi - lo + 1 }, (_, i) => `<i style="left:${i / (hi - lo) * 100}%"${T.includes(hi - i) ? ' class="m"' : ''}></i>`).join('')}</div><div class="pin" aria-hidden="true"></div>
${cfg.scenes.map((s, i) => `<button data-act="scene" data-i="${i}" aria-pressed="${i === cur}" style="left:${at(s.t)}%" aria-label="${s.t < 0 ? 'Минус ' : s.t > 0 ? 'Плюс ' : ''}${Math.abs(s.t)} ${word(s.t, 'градус', 'градуса', 'градусов')}">${deg(s.t)}</button>`).join('')}</div>
<a class="btn" href="#catalog" data-act="toCatalog" id="heroGo">Смотреть ${thing(cfg, n)} на ${deg(cfg.start)}</a>
<p class="sr" role="status" id="heroSay"></p></div></section>`;
}

const strip = (w, photos) => `<li><button data-act="weather" data-w="${raw(w.id)}" style="--bg:${w.bg}"><span class="wp">${picture(photos, w.photo, { sizes: '(min-width:900px) 34vw, 100vw' })}<b aria-hidden="true" style="--n:${w.word.length}">${esc(w.word)}</b>${picture(photos, w.photo, { cut: true, sizes: '(min-width:900px) 34vw, 100vw' })}</span><span class="wt"><strong><span class="sr">${esc(w.word)}: </span>${esc(w.text)}</strong><span class="go"><span data-count="${raw(w.id)}"></span> ${I.right}</span></span></button></li>`;

/** Образы: раскладки и кадры с несколькими вещами. Не карточка товара, а крупный снимок с одним действием. */
const looks = (cfg, photos) => `<section class="looks" aria-labelledby="lkT"><h2 id="lkT">${esc(cfg.looks.title)}</h2><ul>${cfg.looks.list.map(l => `<li>${picture(photos, l.photo, { alt: l.text, sizes: '(min-width:900px) 40vw, 84vw' })}<div><p>${esc(l.text)}</p><button class="go" data-act="look" data-n="${raw(l.text)}">Спросить ${I.right}</button></div></li>`).join('')}</ul></section>`;

export function page({ config: cfg, items, photos }) {
  const first = items.filter(it => it.fields.warm && cfg.start >= it.fields.warm[0] && cfg.start <= it.fields.warm[1] && inStock(it));
  return `<a class="skip" href="#catalog">Сразу к каталогу</a>
${cfg.demo ? `<p class="demo">${esc(cfg.demo)}</p>` : ''}
<header class="top${cfg.dark ? ' lit' : ''}" id="top"><a class="logo" href="#hero" data-act="home" aria-label="${esc(cfg.name)}, на главную"><span class="pm" aria-hidden="true">±</span><span>${esc(cfg.name)}</span></a>
<nav class="nav" aria-label="Разделы">${cfg.sections.map(s => `<a href="#catalog" data-act="section" data-s="${s.id}">${esc(s.label)}</a>`).join('')}<a href="#fitting">Примерка и доставка</a><a href="#shop">Магазин</a></nav>
<div class="icons"><button data-act="find" aria-label="Поиск">${I.search}</button><button data-act="favs" aria-label="Избранное">${I.heart}<span class="dot" id="favN" hidden></span></button><button data-act="cart" id="bag" aria-label="Корзина">${I.bag}<span class="dot" id="bagN" hidden></span></button></div></header>
<main>${hero(cfg, photos, first.length)}
<section class="cat" id="catalog" tabindex="-1" aria-labelledby="catT"><h2 id="catT"><span id="catN">${thing(cfg, first.length)}</span> <span id="catFor">на ${deg(cfg.start)}</span></h2>
<div class="tools" id="tools"><label class="find">${I.search}<span class="sr">Поиск по каталогу</span><input id="q" type="search" placeholder="Что ищете?" autocomplete="off" enterkeyhint="search"></label><button class="tool" data-act="filters" id="filterBtn">${I.filter}<span>Фильтры</span><span class="dot" id="filN" hidden></span></button></div>
<div class="chips" id="chips"></div>
<div id="list">${grid(first, { cfg, photos, temp: cfg.start, next: null })}</div>
<p class="note">${esc(cfg.note)}</p></section>
${cfg.looks ? looks(cfg, photos) : ''}
${cfg.weather ? `<section class="weather" aria-labelledby="weT"><h2 id="weT">${esc(cfg.weather.title)}</h2><ul>${cfg.weather.list.map(w => strip(w, photos)).join('')}</ul></section>` : ''}
<section class="fit" id="fitting"><h2>${esc(cfg.fitting.title)}</h2><div class="fitb"><p>${esc(cfg.fitting.text)}</p>
<dl>${cfg.delivery.map(d => `<div><dt>${esc(d.label)}</dt><dd><span>${esc(d.time)}</span><b>${d.price ? money(d.price) : 'бесплатно'}</b></dd></div>`).join('')}</dl><p class="small">Сроки и стоимость примерные</p></div></section>
<section class="faq" aria-labelledby="faqT"><h2 id="faqT">Коротко о важном</h2><div>${cfg.faq.map(([q, a]) => `<details><summary>${esc(q)}${I.plus}</summary><p>${esc(a)}</p></details>`).join('')}</div></section></main>
<footer class="foot" id="shop"><div class="fin"><h2>Зайдите померить</h2><p>${esc(cfg.contacts.address)}<br>${esc(cfg.contacts.hours)}</p><div class="fb">${cfg.channels.map(c => `<button class="btn inv" data-act="ask" data-c="${c}">${names[c]}</button>`).join('')}${cfg.contacts.phone ? `<a class="btn inv" href="tel:${raw(cfg.contacts.phone)}">${esc(cfg.contacts.phone)}</a>` : ''}</div></div>
<div class="big" aria-hidden="true">${esc(cfg.name)}</div><p class="legal">${cfg.demo ? esc(cfg.demo) + '. ' : ''}${esc(cfg.note)}. <button data-act="privacy">О персональных данных</button></p></footer>
<dialog class="item" id="item" aria-label="Товар"></dialog><dialog class="side" id="cart" aria-label="Корзина"></dialog><dialog class="side" id="favs" aria-label="Избранное"></dialog><dialog class="side" id="filters" aria-label="Фильтры"></dialog><dialog class="side" id="privacy" aria-label="О персональных данных"></dialog>`;
}

const head = (t, back) => `<div class="sh"><h2>${t}</h2><button data-act="close" aria-label="${back || 'Закрыть'}">${I.close}</button></div>`;

/** Подходит ли вещь к выбранной погоде: живая подсказка в карточке */
export function verdict(it, t) {
  const w = it.fields.warm; if (!w) return '';
  if (t == null) return `Тепло от ${deg(w[0])} до ${deg(w[1])}`;
  if (t < w[0]) return `На ${deg(t)} холодно. Тепло до ${deg(w[0])}`;
  if (t > w[1]) return `На ${deg(t)} будет жарко. Лучше ниже ${deg(w[1])}`;
  return t - w[0] <= 2 ? `На ${deg(t)} тепло, но со свитером` : `На ${deg(t)} в самый раз`;
}

export function itemView(it, { cfg, photos, sel, temp, r, better, fav, inCart, like }) {
  const ph = it.photos?.length ? it.photos : [''], opts = options(it, cfg.fields, sel), ok = temp == null || (temp >= it.fields.warm?.[0] && temp <= it.fields.warm?.[1]);
  return `<div class="iw"><div class="gal n${Math.min(ph.length, 5)}"><div class="gr" id="gal" tabindex="0" aria-label="Фото, ${ph.length}">${ph.map((p, i) => picture(photos, p, { alt: `${it.name}, фото ${i + 1}`, sizes: '(min-width:900px) 34vw, 100vw', eager: i === 0 })).join('')}</div>${ph.length > 1 ? `<span class="cnt" id="galN">1/${ph.length}</span>` : ''}</div>
<div class="ib"><h2>${esc(it.name)}</h2><p class="ip">${r.from ? 'от ' : ''}<span class="price${r.old ? ' sale' : ''}">${r.price == null ? 'Цена по запросу' : money(r.price)}</span>${r.old ? ` <s>${money(r.old)}</s>` : ''}</p>
<div class="wv${ok ? '' : ' bad'}">${warmBar(it, temp)}<p>${verdict(it, temp)}${!ok && better ? `. <a href="#${raw(better.id)}" data-act="swap" data-id="${raw(better.id)}">Посмотрите ${esc(better.name)}</a>` : ''}</p></div>
<p class="tx">${esc(it.text || '')}</p>
${opts.map(o => o.values.length === 1 ? `<p class="one">${esc(o.field.label)}: ${esc(o.values[0].value)}</p>` : `<fieldset class="opt" id="opt-${o.key}"><legend>${esc(o.field.label)}</legend><div>${o.values.map(v => `<button data-act="pick" data-k="${o.key}" data-v="${raw(v.value)}" aria-pressed="${v.on}" class="${v.out ? 'out' : ''}">${esc(show({ ...o.field, kind: 'one' }, v.value))}${v.out ? '<span class="sr">, нет в наличии</span>' : ''}</button>`).join('')}</div></fieldset>`).join('')}
<p class="hint" id="hint" role="status">${r.out && !r.missing.length ? 'Этого размера сейчас нет. Напишем, когда привезут.' : inStock(it) ? r.left === 1 ? 'Остался один' : esc(cfg.sizeHint) : 'Все размеры разобрали. Напишем, когда привезут.'}</p>
<div class="buy">${r.out ? '<button class="btn" data-act="notify">Сообщить, когда появится</button>' : inCart ? `<button class="btn done" data-act="cart">В корзине. Оформить</button>` : `<button class="btn" data-act="add">В корзину</button>`}<button class="fav" data-act="fav" data-id="${raw(it.id)}" aria-pressed="${fav}" aria-label="В избранное">${I.heart}</button></div>
<dl class="sp">${specs(it, cfg.fields).map(s => `<div><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join('')}</dl></div></div>
${like?.length ? `<section class="like"><h3>${temp == null ? 'Похоже по теплу' : `Тоже подойдет на ${deg(temp)}`}</h3><ul>${like.map(x => `<li><a href="#${raw(x.id)}" data-act="swap" data-id="${raw(x.id)}">${picture(photos, x.photos?.[0], { alt: '', sizes: '(min-width:900px) 24vw, 44vw' })}<span>${esc(x.name)}</span>${price(x)}</a></li>`).join('')}</ul></section>` : ''}
<button class="x" data-act="close" aria-label="Закрыть">${I.close}</button>`;
}

const row = (l, photos) => `<li class="ln"><a href="#${raw(l.item.id)}" data-act="open" data-id="${raw(l.item.id)}">${picture(photos, l.item.photos?.[0], { alt: '', sizes: '96px' })}</a><div><b>${esc(l.item.name)}</b><small>${esc(l.label)}</small><span class="price">${money(l.cost)}</span></div>
<div class="qty"><button data-act="qty" data-k="${raw(l.key)}" data-q="${l.qty - 1}" aria-label="${l.qty > 1 ? 'Меньше' : 'Убрать'}">${l.qty > 1 ? I.minus : I.close}</button><span aria-label="Количество">${l.qty}</span><button data-act="qty" data-k="${raw(l.key)}" data-q="${l.qty + 1}" aria-label="Больше"${l.qty >= l.max ? ' disabled' : ''}>${I.plus}</button></div></li>`;

export const cartLines = (lines, photos) => lines.map(l => row(l, photos)).join('');
export const cartSum = t => `${t.promos.map(p => `<div class="promo${p.done ? ' done' : ''}"><span>${esc(p.label)}</span><small>${p.done ? 'Применили' : esc(p.hint)}</small><i><b style="transform:scaleX(${p.share.toFixed(3)})"></b></i></div>`).join('')}
<dl class="sum"><div><dt>Вещи</dt><dd>${money(t.goods)}</dd></div>${t.discount ? `<div class="red"><dt>Скидка</dt><dd>−${money(t.discount)}</dd></div>` : ''}${t.way ? `<div><dt>${esc(t.way.label)}</dt><dd>${t.delivery ? money(t.delivery) : 'бесплатно'}</dd></div>` : ''}<div class="tot"><dt>Итого</dt><dd>${money(t.total)}</dd></div></dl>`;

export function cartView({ lines, totals, cfg, photos, way, temp }) {
  if (!lines.length) return head('Корзина') + `<div class="void"><strong aria-hidden="true">0°</strong><h3>Пока пусто</h3><p>Без куртки прохладно. Начните с того, что подходит к погоде.</p><button class="btn" data-act="toCatalog">${temp == null ? 'К каталогу' : `Что надеть на ${deg(temp)}`}</button></div>`;
  const d = cfg.delivery.find(x => x.id === way);
  return head('Корзина') + `<ul class="lns" id="lns">${cartLines(lines, photos)}</ul>
<form id="order" class="frm"><fieldset class="ways"><legend>Как получить</legend>${cfg.delivery.map(x => `<label><input type="radio" name="way" value="${x.id}"${x.id === way ? ' checked' : ''}><span><b>${esc(x.label)}</b><small>${esc(x.text)}</small></span><em>${x.price ? money(x.price) : '0 ₽'}</em></label>`).join('')}</fieldset>
${field('name', 'Имя', 'name', 'autocomplete="name"')}${field('phone', 'Телефон', 'phone', 'type="tel" inputmode="tel" autocomplete="tel" placeholder="+7 900 000-00-00"')}<div id="addrBox"${d?.address ? '' : ' hidden'}>${field('address', 'Адрес', 'address', 'autocomplete="street-address" placeholder="Город, улица, дом"')}</div>${field('comment', 'Комментарий', '', 'placeholder="Например: захватите еще 46 размер"')}
<div id="sum">${cartSum(totals)}</div>
<div class="send">${cfg.channels.map((c, i) => `<button class="btn${i ? ' line' : ''}" type="submit" value="${c}">${i ? names[c] : 'Отправить в ' + names[c]}</button>`).join('')}</div>${consent}</form>`;
}
const field = (n, label, rule, attrs = '') => `<p class="fl"><label for="f-${n}">${label}</label><input id="f-${n}" name="${n}" ${rule ? `data-rule="${rule}" aria-describedby="f-${n}-err"` : ''} ${attrs}><span class="er" id="f-${n}-err" role="alert"></span></p>`;
export const consent = `<p class="small">Нажимая кнопку, вы соглашаетесь на <button type="button" data-act="privacy">обработку персональных данных</button>. Сайт их не хранит: они уходят только в ваше сообщение магазину.</p>`;

/** После отправки: видно, что именно получит магазин */
export const sentView = (text, c, t = 'Заказ собран') => head(t) + `<div class="sent"><p>Открыли ${names[c]} с готовым текстом. Осталось нажать «Отправить» там.</p><div class="bub">${esc(text).replace(/\n/g, '<br>')}</div>
<button class="btn" data-act="again" data-c="${c}">Открыть ${names[c]} еще раз</button><button class="btn line" data-act="copy">${I.copy}<span>Скопировать текст</span></button><p class="small">Магазин ответит и подтвердит наличие. Оплата после примерки.</p><button class="lnk" data-act="finish">Готово, очистить корзину</button></div>`;

export const favsView = (list, { photos }) => head('Избранное') + (list.length ? `<ul class="lns">${list.map(it => `<li class="ln"><a href="#${raw(it.id)}" data-act="open" data-id="${raw(it.id)}">${picture(photos, it.photos?.[0], { alt: '', sizes: '96px' })}</a><div><b>${esc(it.name)}</b><small>${inStock(it) ? verdict(it) : 'Разобрали'}</small>${price(it)}</div><button class="fav" data-act="fav" data-id="${raw(it.id)}" aria-pressed="true" aria-label="Убрать из избранного: ${esc(it.name)}">${I.heart}</button></li>`).join('')}</ul>`
  : `<div class="void"><h3>Пока ничего</h3><p>Нажмите на сердечко у вещи, и она дождется вас здесь.</p><button class="btn" data-act="toCatalog">К каталогу</button></div>`);

export function filtersView({ facets, state, sorts, total, cfg }) {
  const F = facets.map(f => {
    if (f.type === 'point') return '';
    if (f.type === 'range') return `<fieldset class="fg"><legend>${esc(f.field.label)}</legend><div class="rg">${[0, 1].map(i => `<label><span>${i ? 'до' : 'от'}</span><input inputmode="numeric" data-range="${f.key}" data-i="${i}" value="${f.value[i] ?? ''}" placeholder="${Math.round(i ? f.max : f.min).toLocaleString('ru-RU')}"></label>`).join('')}</div></fieldset>`;
    return `<fieldset class="fg"><legend>${esc(f.field.label)}</legend><div class="cs">${f.options.map(o => `<button data-act="facet" data-k="${f.key}" data-v="${raw(o.value)}" aria-pressed="${o.on}"${o.count || o.on ? '' : ' disabled'}>${esc(o.label)}<sup>${o.count}</sup></button>`).join('')}</div></fieldset>`;
  }).join('');
  return head('Фильтры') + `<div class="fb2" id="fbody"><fieldset class="fg"><legend>На улице</legend><div class="cs">${cfg.scenes.map(s => `<button data-act="temp" data-t="${s.t}" data-stay aria-pressed="${state.filters.warm === s.t}">${deg(s.t)}</button>`).join('')}<button data-act="temp" data-t="" data-stay aria-pressed="${state.filters.warm == null}">Не важно</button></div></fieldset>${F}
<fieldset class="fg"><legend>Порядок</legend><div class="cs">${sorts.map(s => `<button data-act="sort" data-v="${s.id}" aria-pressed="${(state.sort || 'default') === s.id}">${esc(s.label)}</button>`).join('')}</div></fieldset></div>
<div class="ff"><button class="btn line" data-act="reset">Сбросить</button><button class="btn" data-act="close">${total ? `Показать ${thing(cfg, total)}` : 'Ничего не нашли'}</button></div>`;
}

export const chipsView = ({ sections, state, active, all }) => `${sections.length > 1 ? `<button data-act="section" data-s="all" aria-pressed="${!state.section}">Все</button>${sections.map(s => `<button data-act="section" data-s="${s.id}" aria-pressed="${state.section === s.id}">${esc(s.label)}</button>`).join('')}` : ''}${state.filters.warm != null ? `<button class="on" data-act="temp" data-t="" data-stay aria-label="Убрать температуру ${deg(state.filters.warm)}">${deg(state.filters.warm)} ${I.close}</button>` : ''}${active.filter(a => a.key !== 'warm').map(a => `<button class="on" data-act="unfilter" data-k="${a.key}" data-v="${raw(Array.isArray(a.value) ? '' : a.value)}" aria-label="Убрать: ${esc(a.label)}">${esc(a.label)} ${I.close}</button>`).join('')}${state.filters.warm != null || active.length ? `<button class="all" data-act="reset">Показать все ${all}</button>` : ''}`;

export const privacyView = cfg => head('О персональных данных') + `<div class="pv"><p>Имя, телефон и адрес нужны только для этого заказа. Сайт не сохраняет их и не передает: из них собирается текст, который вы сами отправляете магазину в мессенджере.</p><p>На вашем устройстве остаются корзина и избранное, без личных данных.</p><p>Отправляя сообщение, вы разрешаете магазину использовать эти данные, чтобы подтвердить и доставить заказ. Отозвать согласие можно там же, в переписке.</p>${cfg.demo ? '<p>Это демо-версия. У настоящего сайта здесь будет полный текст политики с реквизитами продавца.</p>' : ''}</div>`;
