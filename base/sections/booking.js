import { esc, raw, money, shot, mark, field, person, sendRow, sentView } from '../ctx.js';
import { $ } from '../core/ui.js';
import { bindForm } from '../core/forms.js';
import { bookingText } from '../core/messages.js';
import { days, duration, mastersFor, parts } from '../core/booking.js';
/**
 * Запись { s: 'booking' }: услуги -> к кому -> день -> время -> имя и телефон. Услуги - это позиции каталога.
 * booking: { minutes: 'time' (поле с длительностью), schedule: { пн: ['10:00', '20:00'], ... }, masters: [{ id, name, note, photo, services, off, sample }], days: 14 }
 * Занятость сайт не знает: это пожелание, время подтверждает владелец.
 */
export const view = (ctx, o) => `<section class="book" id="${o.id || 'booking'}" aria-labelledby="bookT"><h2 id="bookT">${esc(o.title || ctx.T.bookTitle)}</h2>${mark(o.sample, ctx)}<div id="book"></div></section>`;
export function init(app) {
  const { ctx, cfg } = app, { T } = ctx, b = cfg.booking, box = $('#book'), min = it => it.fields?.[b.minutes] || 60; let s = { ids: [], who: '', day: '', time: '' }, form = {};
  const picked = () => s.ids.map(id => app.cat.get(id)).filter(Boolean), chip = (act, v, on, label, off) => `<button type="button" data-act="bk" data-f="${act}" data-v="${raw(v)}" aria-pressed="${on}"${off ? ' disabled' : ''}>${label}</button>`;
  function draw() {
    const sv = picked(), len = sv.reduce((n, i) => n + min(i), 0) || 60, ms = mastersFor(b.masters || [], sv), m = ms.find(x => x.id === s.who), ds = days({ schedule: b.schedule, off: m?.off, count: b.days || 14, length: len }), day = ds.find(d => d.id === s.day && !d.closed); if (day && !day.slots.includes(s.time)) s.time = '';
    const part = (t, body) => `<fieldset class="fg"><legend>${esc(t)}</legend>${body}</fieldset>`;
    box.innerHTML = `<form class="frm bkf">${part(T.bookWhat, `<div class="cs">${app.cat.items.map(i => chip('ids', i.id, s.ids.includes(String(i.id)), `${esc(i.name)}<small>${i.price != null ? money(i.price) : ''}${i.fields?.[b.minutes] ? `, ${duration(min(i))}` : ''}</small>`)).join('')}</div>`)}
${ms.length ? part(T.bookWho, `<div class="cs who">${chip('who', '', !m, esc(T.bookAny))}${ms.map(x => chip('who', x.id, m === x, `${x.photo ? shot(ctx, x.photo, '', { sizes: '64px' }) : ''}<span>${esc(x.name)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</span>`)).join('')}</div>`) : ''}
${part(T.bookDay, `<div class="cs dayz">${ds.map(d => chip('day', d.id, d.id === s.day, `<small>${d.wd}</small><b>${d.day}</b>`, d.closed)).join('')}</div>`)}
${day ? parts(day.slots).map(p => part(p.label, `<div class="cs">${p.slots.map(t => chip('time', t, t === s.time, t)).join('')}</div>`)).join('') : ''}
<p class="bks" role="status">${sv.length ? esc(ctx.t('bookSum', { sum: money(sv.reduce((n, i) => n + (i.price || 0), 0)), time: duration(len) })) : esc(T.bookPick)}</p>${person(ctx, 'b')}${field('comment', T.comment, { pre: 'b' })}<p class="small">${esc(T.bookNote)}</p>${sendRow(ctx)}</form>`;
    const f = $('form', box); for (const [k, v] of Object.entries(form)) if (f.elements[k]) f.elements[k].value = v; f.addEventListener('input', e => { form[e.target.name] = e.target.value; });
    bindForm(f, (data, c) => { if (!sv.length || !day || !s.time) { const h = $('.bks', box); h.textContent = T.bookPick; h.classList.add('warn'); h.scrollIntoView({ block: 'center' }); return; }
      const r = app.send(bookingText({ services: sv, master: m?.name, when: `${day.label}, ${s.time}`, data }), c); box.innerHTML = sentView({ ...r, title: T.sentBook }, ctx); app.closeForm = () => { s = { ids: [], who: '', day: '', time: '' }; draw(); }; });
  }
  app.bk = el => { const { f, v } = el.dataset; s = { ...s, [f]: f === 'ids' ? (s.ids.includes(v) ? s.ids.filter(x => x !== v) : [...s.ids, v]) : v }; draw(); [...box.querySelectorAll('[data-act="bk"]')].find(x => x.dataset.f === f && x.dataset.v === v)?.focus({ preventScroll: true }); };
  app.addService = it => { if (!s.ids.includes(String(it.id))) s.ids.push(String(it.id)); draw(); app.goTo(box.parentElement.id); };
  draw();
}
export const acts = app => ({ bk: el => app.bk(el) });
