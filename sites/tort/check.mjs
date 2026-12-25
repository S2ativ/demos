/** Сколько гостей - столько и везде: на кнопке, в каталоге, на странице торта и в заказе */
export default async ({ page, ok }) => {
  const num = s => page.locator(s).first().innerText().then(t => t.replace(/[\u00a0\u202f]/g, ' ').trim());
  await page.goto(page.url().split('#')[0]); await page.waitForTimeout(700);
  const r = page.locator('#gr'); await r.focus(); await page.keyboard.press('End'); await page.waitForTimeout(500); ok(await num('#gN') === '30' && await num('#gK') === '4,5 кг', `ползунок в конце: ${await num('#gN')}, ${await num('#gK')}`);
  await page.keyboard.press('Home'); await page.waitForTimeout(500); ok(await num('#gN') === '6' && await num('#gK') === '1 кг', `ползунок в начале: ${await num('#gN')}, ${await num('#gK')}`);
  for (let i = 0; i < 6; i++) await page.locator('[data-act="plus"]').click(); await page.waitForTimeout(500); ok(await num('#gN') === '12', 'кнопка «плюс»');
  const go = (await num('#heroGo')).replace(/\D/g, ''), it = page.locator('#list .card').first(); ok((await it.locator('.pr').innerText()).replace(/\D/g, '') === go, `на кнопке ${go}, в каталоге ${await it.locator('.pr').innerText()}`); ok(/12 гостей/.test(await num('#res')), 'каталог не сказал, на сколько гостей цены');
  await page.locator('#heroGo').click(); await page.waitForTimeout(800); ok(await page.locator('#item .opt [aria-pressed="true"]').getAttribute('data-v') === '2 кг', 'на странице торта не выбран вес'); ok((await num('#item .ip')).replace(/\D/g, '') === go, 'цена на странице торта не та'); await page.goBack(); await page.waitForTimeout(500);
};
