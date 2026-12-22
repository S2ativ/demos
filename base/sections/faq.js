import { esc, I } from '../ctx.js';
/** Вопросы. faq: [['Вопрос', 'Ответ'], ...] */
export const view = (ctx, o) => `<section class="faq" id="${o.id || 'faq'}"><h2>${esc(o.title || ctx.T.faq)}</h2><div>${ctx.cfg.faq.map(([q, a]) => `<details><summary>${esc(q)}${I.plus}</summary><p>${esc(a)}</p></details>`).join('')}</div></section>`;
