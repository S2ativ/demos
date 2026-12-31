import { esc, raw, I, head, field, person, sendRow, sentView } from '../ctx.js';
import { dialog } from '../page.js';
import { $, layers, morph } from '../core/ui.js';
import { bindForm } from '../core/forms.js';
import { inquiryText } from '../core/messages.js';
import { brief } from '../core/fields.js';
/**
 * Заявка: секция на странице { s: 'inquiry', title, text } и окно с карточки товара.
 * inquiry: { kinds: [{ id, label, text }], when: true } - что именно хочет человек (посмотреть, рассчитать, перезвонить).
 * inquiry.fields: [{ name: 'car', label: 'Машина', hint: 'Kia Rio, 2017', need: 'Без марки не назовем цену' }] - свои вопросы ниши, они первые. note - строка под формой: например, что фото можно прислать в тот же чат.
 * withItem: 'Что еще беспокоит, если есть' - работа уже выбрана в прайсе: вопрос по желанию и с другой подписью.
 * points: ['Отвечаем с 9 до 20'] - строки рядом с формой, там же телефон.
 * phone: 'maybe' - телефон по желанию: ответ придет в мессенджер, номер нужен, только если удобнее звонок.
 * comment: false убирает общий комментарий, если свои вопросы его заменяют.
 * app.said - что человек уже сказал сайту (на первом экране или в другой форме): второй раз не спрашиваем. Живет только в памяти страницы.
 */
const body = (ctx, pre, it) => { const q = ctx.cfg.inquiry || {}, k = q.kinds || [];
  return `${k.length > 1 ? `<div class="cs pickone" role="radiogroup">${k.map((x, i) => `<label><input type="radio" name="kind" value="${x.id}"${i ? '' : ' checked'}><span>${esc(x.label)}</span></label>`).join('')}</div>` : ''}${(q.fields || []).map(f => it && f.withItem ? { ...f, label: f.withItem, need: '' } : f).map(f => field(f.name, f.label, { rule: f.need ? 'need' : f.rule, area: f.area, attrs: `${f.need ? `data-say="${raw(f.need)}" ` : ''}placeholder="${raw(f.hint || '')}" maxlength="${f.max || 200}"`, pre })).join('')}${person(ctx, pre, q.phone === 'maybe')}${q.when ? field('when', ctx.T.when, { attrs: `placeholder="${raw(ctx.T.whenHint)}"`, pre }) : ''}${q.comment === false ? '' : field('comment', ctx.T.comment, { attrs: `placeholder="${raw(ctx.T.commentHint)}"`, pre })}${q.note ? `<p class="qn">${esc(q.note)}</p>` : ''}${sendRow(ctx)}`; };
export const view = (ctx, o) => `<section class="ask1" id="${o.id || 'inquiry'}" aria-labelledby="askT"><div><h2 id="askT">${esc(o.title || ctx.T.askTitle)}</h2><p>${esc(o.text || ctx.T.askText)}</p>${o.points ? `<ul class="near">${o.points.map(x => `<li>${I.check}<span>${esc(x)}</span></li>`).join('')}</ul>` : ''}${ctx.cfg.contacts.phone ? `<a class="lnk big" href="tel:${raw(ctx.cfg.contacts.phone.replace(/[^+\d]/g, ''))}">${esc(ctx.cfg.contacts.phone)}</a>` : ''}</div><form class="frm" id="ask">${body(ctx, 'a')}</form></section>`;
export const dialogs = ctx => dialog('inquire', 'side', ctx.T.askTitle);
export function acts(app) {
  const { ctx, cfg } = app, q = cfg.inquiry || {}, kinds = q.kinds || [{ id: 'ask', label: ctx.T.askTitle, text: 'Хочу оставить заявку' }], own = (q.fields || []).map(f => f.name);
  /** Что показал первый экран вместе с ответом: работа и цена. Уходит в сообщение, пока сам ответ не стерли */
  const seen = d => { const l = app.toldLine; return l && String(d[l.k] || '').startsWith(l.x) ? l.line : ''; };
  const text = (d, it) => inquiryText({ kind: kinds.find(k => k.id === d.kind) || kinds[0], items: it ? [it] : [], brief: i => brief(i, cfg.fields), extra: (q.fields || []).map(f => [f.label, d[f.name]]), note: it ? '' : seen(d), data: d, when: d.when });
  /** Свои вопросы ниши и имя переносятся между формами */
  const keep = f => { for (const [k, v] of Object.entries(app.said)) if (f.elements[k] && !f.elements[k].value) f.elements[k].value = v; f.addEventListener('input', e => { if ([...own, 'name', 'phone', 'when'].includes(e.target.name)) app.said[e.target.name] = e.target.value; }); };
  /** Сайт вписывает ответ за человека. Что человек написал сам, не стираем: дописываем рядом. Прошлую подсказку сайта меняем на новую */
  const told = {};
  app.tell = (v, line) => { app.toldLine = line ? { k: Object.keys(v)[0], x: Object.values(v)[0], line } : null; const f = $('#ask'); for (const [k, x] of Object.entries(v)) { const e = f?.elements?.[k], was = (e?.value ?? app.said[k] ?? '').trim(), mine = told[k] && was.startsWith(told[k]) ? was.slice(told[k].length).replace(/^[.,\s]+/, '') : was, next = !mine || mine === x ? x : `${x}. ${mine}`; told[k] = x; app.said[k] = next; if (e) e.value = next; } };
  app.openInquiry = (it, name, price) => {
    const d = $('#inquire'), put = () => { d.innerHTML = head(kinds.length > 1 ? ctx.T.askTitle : kinds[0].label, ctx) + `<p class="about1">${esc(name || it.name)}</p><form class="frm">${body(ctx, 'i', it)}</form>`; keep($('form', d)); bindForm($('form', d), (data, c) => { const s = app.send(text(data, { ...it, name: name || it.name, price: price ?? it.price }), c); morph(() => { d.innerHTML = head(ctx.T.sentForm, ctx) + sentView({ ...s, edit: true }, ctx); d.scrollTop = 0; }); app.onEdit = put; }); d.scrollTop = 0; }; put(); layers.open(d);
  };
  app.bindAsk = () => { const f = $('#ask'); if (!f) return; keep(f); bindForm(f, (data, c) => { const s = app.send(text(data), c), html = f.innerHTML; f.innerHTML = sentView({ ...s, title: ctx.T.sentForm, edit: true }, ctx); app.onEdit = () => { f.innerHTML = html; for (const [k, v] of Object.entries(data)) if (f.elements[k]) f.elements[k].value = v; f.scrollIntoView({ block: 'start', behavior: 'instant' }); }; f.scrollIntoView({ block: 'start', behavior: 'instant' }); app.closeForm = () => { f.innerHTML = `<p class="small again">${esc(ctx.T.askAgain)}</p>${html}`; f.scrollIntoView({ block: 'start', behavior: 'instant' }); }; }); };
  return {};
}
export const init = app => app.bindAsk();
