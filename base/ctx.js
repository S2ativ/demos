import { esc as raw, tidy, money, plural } from './core/util.js';
import { hasFrom, inStock, preselect, priceRange, resolve } from './core/variants.js';
import { picture } from './core/ui.js';
import { names, pasted } from './core/messenger.js';
import { texts } from './texts.js';
import { I } from './icons.js';
/**
 * Общее для сборки страницы и для браузера: настройки, слова, фото, дополнения.
 * Дополнение (base/addons/* или своя идея сайта idea.js) - объект с любыми из функций:
 *   card(it, ctx) - строка в карточке каталога;  item(it, ctx) - блок в карточке товара;  note(it, ctx) - подпись в избранном;
 *   hero(o, ctx) - первый экран на своей идее { s: 'hero', kind: 'idea' };
 *   view(ctx, o) - секция на странице { s: 'idea' };  acts(app) - действия по нажатию;  init(app) - запуск в браузере, в том числе на отдельной странице товара, где первого экрана нет.
 */
export { I, raw, money, names, inStock };
export const esc = s => tidy(raw(s));
/** Длина самого длинного слова: по ней стили подгоняют крупный заголовок (--lw), чтобы слово не рвалось */
export const longest = s => Math.max(...esc(s).replace(/&nbsp;/g, '\u00a0').split(' ').map(w => w.length));

export function makeCtx({ config, items, photos, addons = [] }) {
  const T = { ...texts, ...config.texts }, cfg = { goal: 'cart', what: ['товар', 'товара', 'товаров'], channels: ['whatsapp', 'telegram'], contacts: {}, sections: [], fields: {}, facts: [], ...config };
  hushed = !!cfg.live; const own = new Set(items.map(i => String(i.id)));
  const ctx = {
    cfg, items, photos, T, addons, scene: null, favs: [], want: cfg.wish || null, q: '', page: null,                    // page: товар, если это его отдельная страница (боевой режим)
    t: (k, v = {}) => String(T[k] ?? '').replace(/\{(\w+)\}/g, (_, x) => v[x] ?? ''),
    /** Адрес товара: в демо #id, в боевом режиме своя страница */
    href: it => cfg.live && own.has(String(it.id)) ? `${it.id}/` : `#${it.id}`,
    n: n => plural(n, ...cfg.what),
    add: (hook, ...a) => addons.map(x => x[hook]?.(...a, ctx) || '').join('')
  };
  return ctx;
}

/** Что человек уже выбрал на первом экране (app.wish): вариант с этим значением или ничего */
export const wished = (it, ctx) => { const w = ctx.want?.values; if (!w || !it.variants?.length) return null; const sel = preselect(it, ctx.cfg.fields, w), r = resolve(it, ctx.cfg.fields, sel); return r.variant && !r.out && r.price != null ? { price: r.price, old: r.old, label: Object.keys(w).map(k => sel[k]).filter(Boolean).join(', '), minutes: r.variant.minutes } : null; };
/** Время услуги для выбранного варианта: длинные волосы красят дольше, и в прайсе это видно вместе с ценой */
export const timed = (it, ctx, m = wished(it, ctx)?.minutes) => { const k = m != null && Object.keys(ctx.cfg.fields).find(k => ctx.cfg.fields[k].time); return k ? { ...it, fields: { ...it.fields, [k]: m } } : it; };
export const price = (it, ctx) => { const w = wished(it, ctx), r = priceRange(it); return w ? `<span class="price${w.old ? ' sale' : ''}">${money(w.price)}</span>${w.old ? ` <s>${money(w.old)}</s>` : ''}` : r ? `<span class="price${it.old ? ' sale' : ''}">${hasFrom(it) || it.from ? ctx.T.from + ' ' : ''}${money(r[0])}</span>${it.old ? ` <s>${money(it.old)}</s>` : ''}` : `<span class="price ask">${esc(ctx.T.noPrice)}</span>`; };

/** Фото или, если его нет, спокойная карточка с названием. Пустых рамок не бывает. */
export const shot = (ctx, name, title, o = {}) => name && (ctx.photos[name] || /^(https?:|data:|\/)/.test(name)) ? picture(ctx.photos, name, { alt: title, ...o }) : nophoto(title, ctx);
export const nophoto = (title, ctx) => `<span class="nop"><b aria-hidden="true">${esc(title)}</b><small>${esc(ctx.T.noPhoto)}</small></span>`;

export const favBtn = (it, on, ctx) => ctx.cfg.favs === false ? '' : `<button class="fav" data-act="fav" data-id="${raw(it.id)}" aria-pressed="${!!on}" aria-label="${esc(ctx.T.toFav)}: ${esc(it.name)}">${I.heart}</button>`;
export const head = (title, ctx) => `<div class="sh"><h2>${esc(title)}</h2><button data-act="close" aria-label="${esc(ctx.T.close)}">${I.close}</button></div>`;
export const empty = (title, text, ctx) => `<div class="void"><h3>${esc(title)}</h3><p>${esc(text)}</p><button class="btn" data-act="toCatalog">${esc(ctx.T.toCatalog)}</button></div>`;

/* ---- форма ---- */
/** hush: в боевом режиме поля и текст сообщения закрыты от Метрики, даже если вебвизор включат в ее настройках */
let hushed = false; const hush = c => hushed ? c : '';
export const field = (n, label, { rule, attrs = '', pre = 'f', area, list } = {}) => { const id = `${pre}-${n}`, a = `id="${id}"${hush(' class="ym-disable-keys ym-hide-content"')} name="${n}" ${rule ? `data-rule="${rule}" aria-describedby="${id}-err"` : ''} ${attrs}`; return `<p class="fl"><label for="${id}">${esc(label)}</label>${list ? `<select ${a}>${list.map(([v, t]) => `<option value="${raw(v)}">${esc(t)}</option>`).join('')}</select>` : area ? `<textarea ${a} rows="3"></textarea>` : `<input ${a}>`}<span class="er" id="${id}-err" role="alert"></span></p>`; };
export const person = (ctx, pre, maybe) => field('name', ctx.T.name, { rule: 'name', attrs: 'autocomplete="name"', pre }) + field('phone', maybe ? ctx.T.phoneMaybe : ctx.T.phone, { rule: maybe ? 'phoneMaybe' : 'phone', attrs: 'type="tel" inputmode="tel" autocomplete="tel" placeholder="+7 900 000-00-00"', pre });
export const sendRow = ctx => `<div class="send">${ctx.cfg.channels.map((c, i) => `<button class="btn${i ? ' line' : ''}" type="submit" value="${c}">${i ? ctx.t('sendAlso', { to: names[c] }) : ctx.t('send', { to: names[c] })}</button>`).join('')}</div>${ctx.T.payNote ? `<p class="small pay">${esc(ctx.T.payNote)}</p>` : ''}<p class="small">${esc(ctx.T.consent).replace(/\{link\}(\.?)/, (_, d) => `<span class="nw"><button type="button" data-act="privacy">${esc(ctx.T.consentLink)}</button>${d}</span>`)}</p>`;
/** После отправки видно, что именно получит магазин */
export const sentView = ({ text, c, title, finish, note, act = 'finish', edit }, ctx) => `<div class="sent">${title ? `<h2>${esc(title)}</h2>` : ''}<p>${esc(ctx.t(pasted(c) ? 'sentPaste' : 'sentText', { to: names[c] }))}</p><div class="bub${hush(' ym-hide-content')}">${esc(text).replace(/\n/g, '<br>')}</div>
<button class="btn" data-act="again" data-c="${c}">${ctx.t('again', { to: names[c] })}</button><button class="btn line" data-act="copy">${I.copy}<span>${esc(ctx.T.copy)}</span></button><p class="small">${esc(note ?? ctx.T.sentNote)}</p><div class="sfin"><button class="lnk" data-act="${act}">${esc(finish || ctx.T.done)}</button>${edit ? `<button class="lnk" data-act="edit">${esc(ctx.T.edit)}</button>` : ''}</div></div>`;
export const mark = (sample, ctx) => sample && ctx.cfg.demo ? `<p class="mark">${esc(sample === true ? ctx.T.sample : sample)}</p>` : '';
