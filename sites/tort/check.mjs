/** Сколько гостей - столько и везде: на кнопке, в каталоге, на странице торта и в заказе */
export default async ({ page, ok }) => {
  const num = s => page.locator(s).first().innerText().then(t => t.replace(/[\u00a0\u202f]/g, ' ').trim());
  await page.goto(page.url().split('#')[0]); await page.waitForTimeout(700);
  const r = page.locator('#gr'); await r.focus(); await page.keyboard.press('End'); await page.waitForTimeout(500); ok(await num('#gN') === '30' && await num('#gK') === '4,5 кг', `ползунок в конце: ${await num('#gN')}, ${await num('#gK')}`);
  await page.keyboard.press('Home'); await page.waitForTimeout(500); ok(await num('#gN') === '6' && await num('#gK') === '1 кг', `ползунок в начале: ${await num('#gN')}, ${await num('#gK')}`);
  for (let i = 0; i < 6; i++) await page.locator('[data-act="plus"]').click(); await page.waitForTimeout(500); ok(await num('#gN') === '12', 'кнопка «плюс»');
  const go = (await num('#heroGo')).replace(/\D/g, ''), it = page.locator('#list .card').first(); ok((await it.locator('.pr').innerText()).replace(/\D/g, '') === go, `на кнопке ${go}, в каталоге ${await it.locator('.pr').innerText()}`); ok(/12 гостей/.test(await num('#res')), 'каталог не сказал, на сколько гостей цены');
  await page.locator('#heroGo').click(); await page.waitForTimeout(800); ok(await page.locator('#item .opt [aria-pressed="true"]').getAttribute('data-v') === '2 кг', 'на странице торта не выбран вес'); ok((await num('#item .ip')).replace(/\D/g, '') === go, 'цена на странице торта не та'); await page.goBack(); await page.waitForTimeout(500);
  // надпись кремом: слова видны на торте и уже стоят в заказе, ничего не вылезает за край
  await page.goto(page.url().split('#')[0]); await page.waitForTimeout(700);
  for (const t of ['Ура', 'Любимой бабушке 80 лет, ура', 'Ж'.repeat(30)]) { await page.fill('#wI', t); await page.waitForTimeout(200); const r = await page.evaluate(() => { const c = document.querySelector('#wC').getBoundingClientRect(), g = document.querySelector('#wG g').getBoundingClientRect(); return { t: [...document.querySelectorAll('#wG text')].map(x => x.textContent).join(' ').replace(/\u00a0/g, ' '), l: (g.left - c.left) / c.width, r: (g.right - c.left) / c.width, y: (g.top - c.top) / c.height, b: (g.bottom - c.top) / c.height }; }); ok(r.t === t && r.l > .22 && r.r < .78 && r.y > .1 && r.b < .65, `надпись «${t.slice(0, 12)}» не помещается на торт: ${JSON.stringify(r)}`); }
  await page.fill('#wI', 'Мише 7 лет'); await page.locator('[data-act="bento"]').click(); await page.waitForTimeout(800); await page.locator('#item .buy .btn').click(); await page.waitForTimeout(900); await page.locator('#item [data-act="cart"]').first().click(); await page.waitForTimeout(600); ok(await page.locator('#order [name="words"]').inputValue() === 'Мише 7 лет', 'надпись не попала в заказ');
  // передумал с весом: в заказе один торт, а не два. Длинная надпись не режется молча
  await page.fill('#order [name="words"]', 'Поздравляем нашу любимую бабулю с юбилеем'); await page.locator('#order button[type=submit]').first().click(); await page.waitForTimeout(300); ok(/Помещается 30/.test(await page.locator('#f-words-err').innerText()), 'длинная надпись ушла без предупреждения');
  await page.evaluate(() => localStorage.clear()); await page.goto(page.url().split('#')[0]); await page.waitForTimeout(700); await page.locator('#list .card > a').first().click(); await page.waitForTimeout(700);
  for (const w of ['2,5 кг', '1 кг']) { await page.locator(`#item [data-v="${w}"]`).click(); await page.waitForTimeout(200); await page.locator('#item .buy .btn').click(); await page.waitForTimeout(900); }
  const cart = await page.evaluate(() => JSON.parse(localStorage.getItem('demo:tort')).cart); ok(cart.length === 1 && cart[0].sel.weight === '1 кг', 'поменял вес, а в заказе два торта: ' + JSON.stringify(cart));
  await page.evaluate(() => localStorage.clear());
};
