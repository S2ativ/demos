import { esc } from '../ctx.js';
import { signed } from '../core/fields.js';
/**
 * Температура: от какой до какой в вещи тепло. Нужна только одежде, подключается в site.js: addons: ['warm'].
 * Поле warm: { kind: 'span', unit: '°', sign: true, filter: true, spec: false, points: [15, 8, 0, -8, -20], ask: 'На улице' }.
 * Кадры первого экрана с match: { warm: -8 } двигают отметку в карточках. Пока погоду не выбрали, сайт просто пишет, при какой тепло. Отговаривать нельзя.
 */
export const deg = t => signed(t) + '°';
const pos = (t, a = 22, b = -28) => (a - t) / (a - b) * 100;                       // тепло слева, холод справа
const bar = (it, t) => { const w = it.fields.warm; return `<span class="warm"><i style="left:${pos(w[1])}%;right:${100 - pos(w[0])}%"></i>${t == null ? '' : `<b style="left:${pos(t)}%"></b>`}</span><span class="warmt">${deg(w[1])}<span class="sr"> до </span><u></u>${deg(w[0])}</span>`; };
const now = ctx => ctx.scene?.match?.warm, warm = w => `Тепло от ${deg(w[0])} до ${deg(w[1])}`;
export default {
  card: (it, ctx) => it.fields.warm ? bar(it, now(ctx)) : '',
  item: (it, ctx) => { const w = it.fields.warm, t = now(ctx); return w ? `<div class="wv">${bar(it, t)}<p>${esc(t == null || t < w[0] || t > w[1] ? warm(w) : `На ${deg(t)} в самый раз`)}</p></div>` : ''; },
  note: it => it.fields.warm ? warm(it.fields.warm) : ''
};
/** Кадр первого экрана из температуры: weather(-8, { photo: 's-8', snow: .4 }) */
export const weather = (t, s) => ({ label: deg(t), say: `${t < 0 ? 'Минус ' : t > 0 ? 'Плюс ' : ''}${Math.abs(t)}`, go: `Что надеть на ${deg(t)}`, what: `на ${deg(t)}`, match: { warm: t }, ...s });
