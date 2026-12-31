/** Каждый признак показывает свою деталь и цену, выбранный уже вписан в заявку */
export default async ({ page, ok }) => {
  await page.goto(page.url().split('#')[0]); await page.waitForTimeout(900);
  const b = page.locator('.whb button'), n = await b.count(), C = await page.evaluate(() => JSON.parse(document.querySelector('#data').textContent));
  for (let i = 0; i < n; i++) { await b.nth(i).click(); await page.waitForTimeout(500); await page.locator('#whi > div:not(.no)').waitFor(); const t = (await page.locator('#whi > div:not(.no)').innerText()).replace(/[\u00a0\u202f]/g, ' '), s = C.config.signs[i], it = C.items.find(x => x.id === s.item), p = Math.min(...(it.variants || [it]).map(v => v.price)); ok(t.includes(s.name) && t.replace(/\s/g, '').includes(String(p)), `«${s.label}»: ${t.slice(0, 60)}, а работа стоит ${p}`); }
  await page.locator('#heroGo').click(); await page.waitForTimeout(1600); ok(await page.locator('#ask [name="what"]').inputValue() === C.config.signs[n - 1].label, 'признак не вписался в заявку');
  // признак стоит в заявке и без большой кнопки, а новый заменяет старый
  await page.goto(page.url().split('#')[0]); await page.waitForTimeout(900); const what = page.locator('#ask [name="what"]'); await b.nth(3).click(); ok(await what.inputValue() === C.config.signs[3].label, 'признак не дошел до заявки сам'); await b.nth(5).click(); ok(await what.inputValue() === C.config.signs[5].label, 'в заявке остался прежний признак: ' + await what.inputValue());
  await page.locator('#ask [name="auto"]').fill('Kia Rio, 2017'); await page.locator('#ask [name="name"]').fill('Анна'); await page.locator('#ask button[type=submit]').first().click(); await page.waitForTimeout(800); const t = (await page.locator('#ask .bub').innerText()).replace(/[\u00a0\u202f]/g, ' '); ok(/На сайте смотрели/.test(t) && /₽/.test(t), 'в заявке нет работы и цены: ' + t);
  await page.locator('#ask [data-act="edit"]').click(); await page.waitForTimeout(300); ok(await page.locator('#ask [name="auto"]').inputValue() === 'Kia Rio, 2017', '«Изменить» стерло заявку');
};
