import { esc, raw, shot, mark } from '../ctx.js';
/**
 * Мастера { s: 'team', title, text }. team: { sample, list: [{ id, name, note, text, photo }] }. Нет данных - секции нет.
 * Без фото карточка держится на имени и словах, пустых рамок и силуэтов нет. Есть запись - кнопка сразу выбирает этого мастера (id как в booking.masters).
 */
export const view = (ctx, o) => { const t = ctx.cfg.team, book = ctx.cfg.goal === 'booking'; return t?.list?.length ? `<section class="team" id="${o.id || 'team'}"><h2>${esc(o.title || ctx.T.team)}</h2>${o.text ? `<p class="lead">${esc(o.text)}</p>` : ''}${mark(t.sample, ctx)}<ul${t.list.some(x => x.photo) ? '' : ' class="nophoto"'}>${t.list.map(x => `<li>${x.photo ? `<span class="shot">${shot(ctx, x.photo, x.name, { sizes: '(min-width:900px) 30vw, 70vw' })}</span>` : ''}<h3>${esc(x.name)}</h3>${x.note ? `<p class="tn">${esc(x.note)}</p>` : ''}${x.text ? `<p>${esc(x.text)}</p>` : ''}${book && x.id ? `<button class="btn line" data-act="bookTo" data-id="${raw(x.id)}" aria-label="${esc(ctx.T.bookTo)}: ${esc(x.name)}">${esc(ctx.T.bookTo)}</button>` : ''}</li>`).join('')}</ul></section>` : ''; };
