import { esc } from '../../base/ctx.js';
/** Идея сайта: ростомер. Ведут отметку по дверному косяку, сразу видно, сколько курток впору. Рост не хранится. */
const A = 95, B = 141, NAMES = { 100: 'в 4 года', 110: 'в 5 лет', 120: 'в 7 лет', 130: 'в 9 лет' };
export default {
  view: ctx => `<section class="grow" id="height"><div class="gwt"><h2>Какой рост?</h2><p class="gwn"><output id="gwN" for="gw">110</output> см</p><p id="gwS" role="status"></p><button class="btn" data-act="grow">Показать</button><p class="small">Размер берем с запасом, чтобы хватило на всю зиму</p></div>
<div class="gwr"><div class="gwl" aria-hidden="true">${Array.from({ length: B - A }, (_, i) => A + i).map(h => `<i class="${h % 10 ? h % 5 ? '' : 'm' : 'l'}" style="--h:${(h - A) / (B - A)}">${h % 10 ? '' : `<b>${h}</b>`}${NAMES[h] ? `<em>${esc(NAMES[h])}</em>` : ''}</i>`).join('')}<span id="gwP"></span></div><input id="gw" type="range" min="96" max="138" value="110" aria-label="Рост ребенка, сантиметров"></div></section>`,
  init(app) {
    const $ = s => document.querySelector(s), i = $('#gw'), sizes = app.cfg.fields.size.order, fit = () => sizes.find(s => +s >= +i.value + 2) || sizes.at(-1);
    const draw = () => { const n = app.cat.query({ filters: { size: [fit()] } }).total; $('#gwN').textContent = i.value; $('#gwP').style.setProperty('--h', (i.value - A) / (B - A)); $('#gwS').textContent = `Размер ${fit()}. На него ${app.ctx.n(n)}`; };
    i.addEventListener('input', draw); draw(); this.fit = fit;
  },
  acts(app) { return { grow: () => { app.set({ filters: { size: [this.fit()] }, section: null, q: '' }, false); app.toCatalog(); } }; }
};
