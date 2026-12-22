/** Только свое: температура. Остальной путь проверяет base/tools/walk.mjs */
export default async ({ page, ok }) => {
  const t = await page.evaluate(() => { document.querySelector('#list .card > a').click(); return new Promise(r => setTimeout(() => r({ all: document.querySelector('#item').innerText, wv: document.querySelector('.wv p').innerText, mark: document.querySelectorAll('.wv .warm b').length }), 600)); });
  ok(/^Тепло от/.test(t.wv) && !t.mark, 'погоду не выбирали, а карточка про нее говорит: ' + t.wv); ok(!/жарко|холодно|не подойдет/i.test(t.all), 'карточка отговаривает покупать');
};
