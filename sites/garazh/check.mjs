/** Каждый признак показывает свою деталь и цену, выбранный уже вписан в заявку */
export default async ({ page, ok }) => {
  await page.goto(page.url().split('#')[0]); await page.waitForTimeout(900);
  const b = page.locator('.whb button'), n = await b.count(), C = await page.evaluate(() => JSON.parse(document.querySelector('#data').textContent));
  for (let i = 0; i < n; i++) { await b.nth(i).click(); await page.waitForTimeout(500); await page.locator('#whi > div:not(.no)').waitFor(); const t = (await page.locator('#whi > div:not(.no)').innerText()).replace(/[\u00a0\u202f]/g, ' '), s = C.config.signs[i], it = C.items.find(x => x.id === s.item), p = Math.min(...(it.variants || [it]).map(v => v.price)); ok(t.includes(s.name) && t.replace(/\s/g, '').includes(String(p)), `«${s.label}»: ${t.slice(0, 60)}, а работа стоит ${p}`); }
  await page.locator('#heroGo').click(); await page.waitForTimeout(1600); ok(await page.locator('#ask [name="what"]').inputValue() === C.config.signs[n - 1].label, 'признак не вписался в заявку');
};
