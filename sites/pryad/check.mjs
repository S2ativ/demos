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
  // цвет с первого экрана не теряется, с какой бы кнопки ни записались. Виды окрашивания не складываются, «Назад» возвращает к ножницам
  await page.goto(page.url().split('#')[0]); await page.waitForTimeout(900); await b.nth(1).click(); await page.locator('[data-act="cutBook"][data-id="ton"]').click(); await page.waitForTimeout(1500);
  const sum = () => page.locator('#book .bks').innerText(); ok(/вишня/i.test(await sum()), 'цвет с первого экрана потерялся: ' + await sum());
  await page.locator('#book [data-f="ids"][data-v="osvet"]').click(); ok(await page.locator('#book .rows [aria-pressed="true"]').count() === 1, 'отметились два окрашивания сразу');
  await page.locator('#book [data-f="day"]:enabled').nth(1).click(); await page.locator('#book [data-f="time"]').first().click(); await page.locator('#b-name').fill('Анна'); await page.locator('#b-phone').pressSequentially('89001234567'); await page.locator('#book button[type=submit]').first().click(); await page.waitForTimeout(300); ok((await page.locator('#b-before-err').innerText()).length > 5, 'не спросили, чем красились раньше');
  await page.locator('#b-before').fill('Черной краской летом'); await page.locator('#book button[type=submit]').first().click(); await page.waitForTimeout(800); const t = (await page.locator('#book .bub').innerText()).replace(/[\u00a0\u202f]/g, ' '); ok(/вишня/i.test(t) && /Черной краской/.test(t), 'в сообщении нет цвета или прошлой краски: ' + t);
  await page.locator('#book [data-act="edit"]').click(); await page.waitForTimeout(400); ok(await page.locator('#b-name').inputValue() === 'Анна' && await page.locator('#book [data-f="time"][aria-pressed="true"]').count() === 1, '«Изменить» стерло запись');
  await page.goBack(); await page.waitForTimeout(700); ok(await page.locator('#cuh').count() === 1 && page.url().startsWith('http'), '«Назад» увело с сайта');
};
