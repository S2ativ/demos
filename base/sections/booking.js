import { esc, raw, money, shot, mark, field, person, sendRow, sentView, I } from '../ctx.js';
import { $ } from '../core/ui.js';
import { bindForm } from '../core/forms.js';
import { bookingText } from '../core/messages.js';
import { days, duration, mastersFor, parts } from '../core/booking.js';
import { line, missing, shared } from '../core/pick.js';
/**
 * Запись { s: 'booking' }: услуги -> вариант (общий на все) -> к кому -> день -> время -> имя и телефон. Услуги - это позиции каталога.
 * booking: { minutes: 'time' (поле с длительностью), schedule: { пн: ['10:00', '20:00'], ... }, masters: [{ id, name, note, photo, services, off }], days: 14 }
 * На телефоне не простыня: услуги одного раздела, остальные за кнопками разделов. Следующий шаг появляется, когда сделан прошлый.
 * Услуги делают разные мастера - выбор мастера не исчезает молча, а сайт говорит, что запишет подряд.
 * closedNote: '1-8 января не работаем' - строка под днями. hint у услуги - подсказка в поле пожеланий.
 * app.addService(услуга, вариант, 'Цвет: блонд') - строка попадает в сообщение, пока выбрана эта услуга.
 * Занятость сайт не знает: это пожелание, время подтверждает владелец.
 */
const FEW = 6;
export const view = (ctx, o) => `<section class="book" id="${o.id || 'booking'}" aria-labelledby="bookT"><div class="bkh"><h2 id="bookT">${esc(o.title || ctx.T.bookTitle)}</h2>${o.text ? `<p>${esc(o.text)}</p>` : ''}${mark(o.sample, ctx)}</div><div id="book"></div></section>`;
export function init(app) {
  const { ctx, cfg } = app, { T } = ctx, b = cfg.booking, box = $('#book'), F = cfg.fields, all = () => app.cat.items, many = all().length > FEW && cfg.sections.length > 1, first = many ? cfg.sections[0].id : null, blank = () => ({ ids: [], opt: {}, who: '', day: '', time: '', sec: first, tag: null, late: '' }); let s = blank(), form = {};
  const min = (it, l) => l?.minutes ?? it.fields?.[b.minutes] ?? 60, picked = () => s.ids.map(id => app.cat.get(id)).filter(Boolean), lines = l => l.map(i => line(i, F, s.opt));
  const btn = (f, v, on, label, off, cls = '') => `<button type="button" data-act="bk" data-f="${f}" data-v="${raw(v)}" aria-pressed="${on}"${cls ? ` class="${cls}"` : ''}${off ? ' disabled' : ''}>${label}</button>`, part = (t, body, k = '') => `<fieldset class="fg ${k}"><legend>${esc(t)}</legend>${body}</fieldset>`, cost = l => l.price == null ? '' : `${l.from ? T.from + ' ' : ''}${money(l.price)}`;
  const askFor = k => F[k].ask || ctx.t('choose', { field: F[k].label.toLowerCase() }), on = d => /\d/.test(d.label) ? d.label : `${d.label}, ${d.day} ${d.month}`;
  /** Цена всего набора с этим вариантом - прямо на кнопке */
  const pay = (sv, opt) => { const l = sv.map(i => line(i, F, opt)); return l.length && l.every(x => x.price != null) ? `<small>${l.length > 1 ? T.bookTogether + ' ' : ''}${l.some(x => x.from) ? T.from + ' ' : ''}${money(l.reduce((n, x) => n + x.price, 0))}</small>` : ''; };
  const lost0 = sv => { const l = missing(sv, F, s.opt); return l.length ? askFor(l[0]) : ''; };
  function draw() {
    const sv = picked(), ls = lines(sv), len = sv.reduce((n, i, k) => n + min(i, ls[k]), 0) || 60, opts = shared(sv, F), can = mastersFor(b.masters || [], sv), split = !can.length && (b.masters || []).length > 0, m = can.find(x => x.id === s.who), ds = days({ schedule: b.schedule, off: m?.off, closed: b.closed, count: b.days || 14, length: len }), day = ds.find(d => d.id === s.day && !d.closed); if (s.time && !day?.slots.includes(s.time)) { s.late = s.time; s.time = ''; } if (s.time) s.late = ''; if (s.tag && !s.ids.includes(s.tag.id)) s.tag = null;
    const other = s.who && sv.length && !m ? (b.masters || []).find(x => x.id === s.who) : null, step = !sv.length ? '' : lost0(sv) || (!day ? T.bookDay1 : !s.time ? T.bookTime1 : '');
    const here = all().filter(i => !many || [].concat(i.section || []).includes(s.sec)), away = sv.filter(i => !here.includes(i)), sum = ls.reduce((n, l) => n + (l.price || 0), 0), some = ls.some(l => l.from), lost = missing(sv, F, s.opt);
    box.innerHTML = `<form class="frm bkf"><div class="bkl">${part(T.bookWhat, `${many ? `<div class="cs secs">${cfg.sections.map(x => btn('sec', x.id, x.id === s.sec, esc(x.label))).join('')}</div>` : ''}<div class="rows">${here.map(i => { const l = line(i, F, s.opt), on = s.ids.includes(String(i.id)); return btn('ids', i.id, on, `<span class="tick">${I.check}</span><span>${esc(i.name)}<small>${duration(min(i, l))}</small></span><b>${cost(l)}</b>`); }).join('')}</div>${away.length ? `<div class="cs away">${away.map(i => btn('ids', i.id, true, `${esc(i.name)}<span class="sr">, ${esc(T.bookDrop)}</span>${I.close}`)).join('')}</div>` : ''}`)}
${opts.map(x => part(x.field.label, `<div class="cs">${x.values.map(v => btn('opt:' + x.key, v, String(s.opt[x.key]) === String(v), `<span>${esc(v)}${pay(sv, { ...s.opt, [x.key]: v })}</span>`)).join('')}</div>`, 'opts')).join('')}
${other ? `<p class="bkm" role="status">${esc(ctx.t('bookNotHim', { name: other.name }))}${can.length === 1 ? ' ' + esc(ctx.t('bookOnly', { name: can[0].name })) + '.' : ''}</p>` : ''}${split ? `<p class="bkm" role="status">${esc(T.bookMany)}</p>` : can.length === 1 && sv.length ? part(T.bookWho, `<p>${esc(ctx.t('bookOnly', { name: can[0].name }))}${can[0].note ? `, ${esc(can[0].note)}` : ''}</p>`) : can.length ? part(T.bookWho, `<div class="cs who">${btn('who', '', !m, esc(T.bookAny))}${can.map(x => btn('who', x.id, m === x, `${x.photo ? shot(ctx, x.photo, '', { sizes: '64px' }) : ''}<span>${esc(x.name)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</span>`)).join('')}</div>`) : ''}
${part(T.bookDay, `<div class="cs dayz">${ds.map((d, i) => btn('day', d.id, d.id === s.day, `<small>${d.wd}${!i || d.day === 1 ? ', ' + d.month.slice(0, 3) : ''}</small><b>${d.day}</b>`, d.closed)).join('')}</div>${b.closedNote ? `<small class="cln">${esc(b.closedNote)}</small>` : ''}`)}
${day ? `<p class="tmh">${esc(T.bookTime)}</p>${s.late ? `<p class="bkm late" role="alert">${esc(ctx.t('bookShort', { time: s.late, len: duration(len) }))}</p>` : ''}` + parts(day.slots).map(p => part(p.label, `<div class="cs tms">${p.slots.map(t => btn('time', t, t === s.time, t)).join('')}</div>`,  'tm')).join('') : ''}</div>
<div class="bkr"><p class="bks" role="status">${sv.length ? `${ls.map(l => `<small>${esc(l.name)}</small>`).join('')}${esc(ctx.t(sv.length > 1 ? 'bookSum' : 'bookOne', { sum: `${some ? T.from + ' ' : ''}${money(sum)}`, time: duration(len) }))}${s.time ? `<span>${esc(`${on(day)}, ${s.time}`)}</span>` : ''}${s.tag ? `<small>${esc(s.tag.text)}</small>` : ''}${step ? `<small class="left">${esc(step)}</small>` : ''}` : esc(T.bookPick)}</p>${s.time ? `<p class="small">${esc(T.bookNote)}</p>` : ''}
${(s.time && !lost.length) || Object.values(form).some(Boolean) ? `<div class="bkp">${person(ctx, 'b')}${field('comment', T.comment, { pre: 'b', attrs: `placeholder="${raw(sv.find(i => i.hint)?.hint || T.commentHint)}"` })}${sendRow(ctx)}</div>` : ''}</div></form>`;
    const f = $('form', box); for (const [k, v] of Object.entries(form)) if (f.elements[k]) f.elements[k].value = v; f.addEventListener('input', e => { form[e.target.name] = e.target.value; });
    const hurt = t => { const h = $('.bks', box); h.textContent = t; h.classList.add('warn'); return h; };
    /* не выбрано важное: говорим об этом сразу, вместе с ошибками имени и телефона */
    const lack = () => { if (!sv.length || !day || !s.time) return hurt(step || T.bookPick); const no = missing(sv, F, s.opt); if (!no.length) return null; const e = $('.opts', box), t = askFor(no[0]); e.classList.add('warn'); if (!$('.er', e)) e.insertAdjacentHTML('beforeend', `<span class="er" role="alert">${esc(t)}</span>`); return e; };
    bindForm(f, (data, c) => {
      const r = app.send(bookingText({ services: ls, master: split ? T.bookManyMsg : m?.name, when: `${on(day)}, ${s.time}`, data, note: s.tag?.text, time: duration(len) }), c); box.innerHTML = sentView({ ...r, title: T.sentBook }, ctx); app.goTo(box.parentElement.id); app.closeForm = () => { s = blank(); form = {}; draw(); }; }, lack);
  }
  app.bk = el => { const { f, v } = el.dataset; s = { ...s, ...(f.startsWith('opt:') ? { opt: { ...s.opt, [f.slice(4)]: v } } : { [f]: f === 'ids' ? (s.ids.includes(v) ? s.ids.filter(x => x !== v) : [...s.ids, v]) : v }) }; const y = el.getBoundingClientRect().top, x = el.parentElement.scrollLeft; draw(); const e = [...box.querySelectorAll('[data-act="bk"]')].find(q => q.dataset.f === f && q.dataset.v === v); if (e) { e.parentElement.scrollLeft = x; e.focus({ preventScroll: true }); scrollBy({ top: e.getBoundingClientRect().top - y, behavior: 'instant' }); } };
  /** Со страницы услуги, с первого экрана или от мастера: выбранное уже отмечено */
  app.addService = (it, sel = {}, tag) => { if (tag && it) s.tag = { id: String(it.id), text: tag }; if (it) { if (!s.ids.includes(String(it.id))) s.ids = [...s.ids, String(it.id)]; if (many) s.sec = [].concat(it.section || [])[0] || s.sec; } s.opt = { ...s.opt, ...sel }; draw(); app.goTo(box.parentElement.id); };
  app.bookTo = id => { const m = (b.masters || []).find(x => x.id === id); s.who = id; s.ids = s.ids.filter(i => !m?.services || m.services.includes(i)); /* раздел, где у мастера больше всего работ: к колористу приходят за цветом, а не за укладкой */ const n = {}; for (const i of all()) if (m?.services?.includes(String(i.id))) { const x = [].concat(i.section || [])[0]; n[x] = (n[x] || 0) + 1; } const top = Object.keys(n).sort((a, q) => n[q] - n[a])[0]; if (many && top) s.sec = top; draw(); app.goTo(box.parentElement.id); };
  draw();
}
export const acts = app => ({ bk: el => app.bk(el), bookTo: el => app.bookTo?.(el.dataset.id) });
