/** Каждый оттенок меняет кнопку и цену, запись открывается с нужной услугой и пожеланием */
export default async ({ page, ok }) => {
  await page.goto(page.url().split('#')[0]); await page.waitForTimeout(900);
  const b = page.locator('[data-act="shade"]'), n = await b.count(), S = await page.evaluate(() => JSON.parse(document.querySelector('#data').textContent).config.shades);
  for (let i = 0; i < n; i++) { await b.nth(i).click(); await page.waitForTimeout(150); ok((await page.locator('#heroGo').innerText()).includes(S[i].to), `кнопка не сменилась на «${S[i].name}»`); }
  await page.locator('#heroGo').click(); await page.waitForTimeout(1600); ok(await page.locator('#book .rows [aria-pressed="true"]').count() >= 1, 'услуга для оттенка не выбрана в записи');
  // длина ножницами: каждая остановка меняет цены, строка с ценой открывает запись с этой же длиной
  await page.goto(page.url().split('#')[0]); await page.waitForTimeout(900);
  const D = await page.evaluate(() => { const d = JSON.parse(document.querySelector('#data').textContent); return { stops: d.config.cut.stops, items: d.items }; }), num = t => t.replace(/\D/g, '');
  for (let i = 0; i < D.stops.length; i++) { await page.locator('[data-act="stop"]').nth(i).click(); await page.waitForTimeout(900); const row = page.locator('[data-act="cutBook"]').first(), id = await row.getAttribute('data-id'), want = D.items.find(x => x.id === id).variants.find(v => v.len === D.stops[i].v).price; ok(num(await row.locator('[data-p]').innerText()) === String(want), `длина «${D.stops[i].v}»: цена ${await row.locator('[data-p]').innerText()}, а в прайсе ${want}`); }
  await page.locator('[data-act="cutBook"]').first().click(); await page.waitForTimeout(1500); ok((await page.locator('#book [data-f^="opt:"][aria-pressed="true"]').first().innerText()).includes(D.stops.at(-1).v), 'длина с ножниц не попала в запись');
};
