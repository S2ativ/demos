import { esc } from '../../base/ctx.js';
/** Идея сайта: открытка. Человек пишет здесь, видит свой текст от руки, и он сам попадает в заказ. Нигде не хранится. */
const START = 'Просто так, без повода';
export default {
  view: (ctx, o) => `<section class="note7" id="${o.id}"><div class="n7t"><h2>Подпишем открытку от руки</h2><label for="n7">Ваши слова</label><textarea id="n7" rows="3" maxlength="140" placeholder="${esc(START)}"></textarea><p class="small" id="n7s" role="status">Бесплатно к любому букету</p><button class="btn" data-act="toCatalog">Выбрать букет</button></div><div class="n7c" aria-hidden="true"><p id="n7p">${esc(START)}</p></div></section>`,
  init(app) {
    const i = document.querySelector('#n7'), p = document.querySelector('#n7p'), s = document.querySelector('#n7s'), said = s.textContent;
    i.addEventListener('input', () => { const v = i.value.trim(); p.textContent = v || START; p.dataset.long = v.length > 60 ? 2 : v.length > 28 ? 1 : 0; app.form.card = i.value; s.textContent = v ? 'Добавим к заказу. Поправить можно в корзине' : said; });
  }
};
