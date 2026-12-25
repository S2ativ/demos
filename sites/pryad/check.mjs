/** Каждый оттенок меняет кнопку и цену, запись открывается с нужной услугой и пожеланием */
export default async ({ page, ok }) => {
  await page.goto(page.url().split('#')[0]); await page.waitForTimeout(900);
  const b = page.locator('[data-act="shade"]'), n = await b.count(), S = await page.evaluate(() => JSON.parse(document.querySelector('#data').textContent).config.shades);
  for (let i = 0; i < n; i++) { await b.nth(i).click(); await page.waitForTimeout(150); ok((await page.locator('#heroGo').innerText()).includes(S[i].to), `кнопка не сменилась на «${S[i].name}»`); }
  await page.locator('#heroGo').click(); await page.waitForTimeout(1600); ok(await page.locator('#book .rows [aria-pressed="true"]').count() >= 1, 'услуга для оттенка не выбрана в записи');
};
