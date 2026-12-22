import { esc, raw, head, field, person, sendRow, sentView } from '../ctx.js';
import { dialog } from '../page.js';
import { $, layers, morph } from '../core/ui.js';
import { bindForm } from '../core/forms.js';
import { inquiryText } from '../core/messages.js';
import { brief } from '../core/fields.js';
/**
 * Заявка: секция на странице { s: 'inquiry', title, text } и окно с карточки товара.
 * inquiry: { kinds: [{ id, label, text }], when: true } - что именно хочет человек (посмотреть, рассчитать, перезвонить).
 */
const body = (ctx, pre) => { const q = ctx.cfg.inquiry || {}, k = q.kinds || [];
  return `${k.length > 1 ? `<div class="cs pickone" role="radiogroup">${k.map((x, i) => `<label><input type="radio" name="kind" value="${x.id}"${i ? '' : ' checked'}><span>${esc(x.label)}</span></label>`).join('')}</div>` : ''}${person(ctx, pre)}${q.when ? field('when', ctx.T.when, { attrs: `placeholder="${raw(ctx.T.whenHint)}"`, pre }) : ''}${field('comment', ctx.T.comment, { attrs: `placeholder="${raw(ctx.T.commentHint)}"`, pre })}${sendRow(ctx)}`; };
export const view = (ctx, o) => `<section class="ask1" id="${o.id || 'inquiry'}" aria-labelledby="askT"><div><h2 id="askT">${esc(o.title || ctx.T.askTitle)}</h2><p>${esc(o.text || ctx.T.askText)}</p></div><form class="frm" id="ask">${body(ctx, 'a')}</form></section>`;
export const dialogs = ctx => dialog('inquire', 'side', ctx.T.askTitle);
export function acts(app) {
  const { ctx, cfg } = app, kinds = cfg.inquiry?.kinds || [{ id: 'ask', label: ctx.T.askTitle, text: 'Хочу оставить заявку' }];
  const text = (d, it, name) => inquiryText({ kind: kinds.find(k => k.id === d.kind) || kinds[0], items: it ? [{ ...it, name: name || it.name }] : [], brief: i => brief(i, cfg.fields), data: d, when: d.when });
  app.openInquiry = (it, name) => {
    const d = $('#inquire'); d.innerHTML = head(kinds.length > 1 ? ctx.T.askTitle : kinds[0].label, ctx) + `<p class="about1">${esc(name || it.name)}</p><form class="frm">${body(ctx, 'i')}</form>`;
    bindForm($('form', d), (data, c) => { const s = app.send(text(data, it, name), c); morph(() => { d.innerHTML = head(ctx.T.sentForm, ctx) + sentView(s, ctx); d.scrollTop = 0; }); }); layers.open(d);
  };
  app.bindAsk = () => { const f = $('#ask'); if (f) bindForm(f, (data, c) => { const s = app.send(text(data), c), html = f.innerHTML; f.innerHTML = sentView({ ...s, title: ctx.T.sentForm }, ctx); app.closeForm = () => { f.innerHTML = html; }; }); };
  return {};
}
export const init = app => app.bindAsk();
