// Путь покупателя: погода -> вещь -> размер -> корзина -> ошибки формы -> текст в мессенджере
export default async ({ page, shot, ok, opened, name, mobile }) => {
  const $ = s => page.locator(s), pause = t => page.waitForTimeout(t);
  await $('.ruler button').last().click(); await pause(900);
  ok(/−20/.test(await $('#heroGo').innerText()), 'кнопка не обновилась после −20');
  await $('.ruler button').nth(3).focus(); await page.keyboard.press('Enter'); await pause(900);
  ok(/−8/.test(await $('#heroGo').innerText()), 'шкала не работает с клавиатуры');
  // перетаскивание по фото
  const s = await $('#stage').boundingBox(); await page.mouse.move(s.x + s.width * .3, s.y + 300); await page.mouse.down(); await page.mouse.move(s.x + s.width * .9, s.y + 300, { steps: 8 }); await page.mouse.up(); await pause(700);
  ok(/−20/.test(await $('#heroGo').innerText()), 'перетаскивание не меняет погоду: ' + await $('#heroGo').innerText());
  await $('.ruler button').nth(3).click(); await pause(700);
  await $('#heroGo').click(); await pause(900);
  ok(await page.evaluate(() => scrollY > 300), 'кнопка не ведет в каталог'); await shot('каталог');

  await $('.card[data-id="sugrob"] a').click(); await pause(700);
  ok(await $('#item').evaluate(d => d.open), 'карточка не открылась'); ok(page.url().endsWith('#sugrob'), 'нет адреса карточки'); await shot('вещь');
  await $('#item [data-act="add"]').click(); await pause(600); ok(/размер/.test(await $('#hint').innerText()), 'нет подсказки про размер'); await shot('без-размера');
  await $('#opt-size button', ).filter({ hasText: '48' }).click(); await pause(200); ok(await $('#item [data-act="notify"]').count() === 1, 'нет кнопки для отсутствующего размера'); await shot('нет-размера');
  await $('#opt-size button').filter({ hasText: '44' }).click(); await $('#item [data-act="add"]').click(); await pause(900); await shot('добавили');
  await page.goBack(); await pause(700); ok(!await $('#item').evaluate(d => d.open), 'назад не закрывает карточку'); ok(await $('#bagN').innerText() === '1', 'счетчик корзины');
  await $('.card[data-id="polus"] a').click(); await pause(600); await $('#opt-size button').filter({ hasText: '50' }).click(); await $('#item [data-act="add"]').click(); await pause(900);
  await $('#item [data-act="cart"]').click(); await pause(600); await shot('корзина');
  await $('#cart [data-act="qty"][data-q="2"]').first().click(); await pause(200);
  await $('#order button[type=submit]').first().click(); await pause(500); ok(await $('#order [aria-invalid=true]').count() === 3, 'ошибки формы'); await shot('ошибки');
  await $('#f-name').fill('Анна'); await $('#f-phone').pressSequentially('89001234567'); ok(await $('#f-phone').inputValue() === '+7 900 123-45-67', 'телефон не форматируется'); await $('#f-address').fill('Казань, Баумана, 5');
  const pop = page.context().waitForEvent('page'); await $('#order button[type=submit]').first().click(); await (await pop).close(); await pause(700); await shot('отправили');
  const u = opened.at(-1) || '', t = decodeURIComponent(u.split('text=')[1] || '');
  ok(u.startsWith('https://wa.me/'), 'не открылся WhatsApp'); ok(/Сугроб», размер 44/.test(t) && /Итого: /.test(t) && /Имя: Анна/.test(t) && /Баумана/.test(t) && /Скидка/.test(t), 'текст заказа: ' + t);
  if (name === 'phone') console.log('\n' + t + '\n');
  await $('#cart [data-act="copy"]').click(); await pause(200); ok((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, '') === t, 'копирование не совпало');
  const saved = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage })); ok(!/Анна|900|Баумана/.test(saved), 'личные данные сохранились: ' + saved);
  await $('#cart [data-act="finish"]').click(); await pause(600); ok(await $('#bagN').isHidden(), 'корзина не очистилась');
  await $('#bag').click(); await pause(500); await shot('пустая-корзина'); await page.keyboard.press('Escape'); await pause(500); ok(!await $('#cart').evaluate(d => d.open), 'Escape не закрывает');

  await $('#q').fill('пухавик'); await pause(500); ok(/2 вещи/.test(await $('#catN').innerText()), 'поиск с опечаткой: ' + await $('#catN').innerText());
  await $('#q').fill('самовар'); await pause(500); await $('#list').scrollIntoViewIfNeeded(); await shot('ничего'); await $('#list [data-act="reset"]').click(); await pause(500); ok(/19/.test(await $('#catN').innerText()), 'сброс');
  await $('#filterBtn').click(); await pause(500); await $('#filters [data-k="type"][data-v="Пальто"]').click(); await $('#filters [data-k="size"][data-v="44"]').click(); await pause(300); await shot('фильтры');
  await $('#filters .ff [data-act="close"]').click(); await pause(500); await shot('отфильтровано'); ok(/2 вещи/.test(await $('#catN').innerText()), 'фильтр: ' + await $('#catN').innerText());
  await $('.card .fav').first().click(); await $('.icons [data-act="favs"]').click(); await pause(500); ok(await $('#favs .ln').count() === 1, 'избранное'); await shot('избранное'); await page.goBack(); await pause(400);
  await page.goto(page.url().split('#')[0] + '#moloko'); await page.reload(); await pause(900); ok(await $('#item').evaluate(d => d.open), 'ссылка на вещь не открывает карточку'); await shot('разобрали');
};
