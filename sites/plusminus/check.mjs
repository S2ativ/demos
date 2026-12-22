// Путь покупателя: погода -> вещь -> размер -> корзина -> ошибки формы -> текст в мессенджере
export default async ({ page, shot, ok, opened, name, mobile }) => {
  const $ = s => page.locator(s), pause = t => page.waitForTimeout(t), say = async s => (await $(s).innerText()).replace(/\u00a0/g, ' ');
  const settled = async re => { for (let i = 0; i < 40; i++) { if (re.test(await say('#heroGo'))) return true; await pause(150); } return false; };
  await $('.ruler button').last().click(); ok(await settled(/−20/), 'кнопка не обновилась после −20'); await shot('погода-20');
  await $('.ruler button').nth(3).focus(); await page.keyboard.press('Enter'); ok(await settled(/−8/), 'шкала не работает с клавиатуры');
  // линия стоит точно под пальцем, отпустили - погода сменилась
  const s = await $('#stage').boundingBox(), y = s.y + 200; await page.mouse.move(s.x + s.width * .9, y); await page.mouse.down(); await page.mouse.move(s.x + s.width * .7, y, { steps: 4 }); await page.mouse.move(s.x + s.width * .6, y, { steps: 4 }); await pause(700);
  const at = await page.evaluate(() => document.querySelector('#edge').getBoundingClientRect().left + 1.5); ok(Math.abs(at - (s.x + s.width * .6)) < 1.5, `линия не под пальцем: ${at}, палец ${s.x + s.width * .6}`); await shot('линия');
  await page.mouse.move(s.x + s.width * .3, y, { steps: 4 }); await page.mouse.up(); ok(await settled(/−20/), 'перетаскивание не меняет погоду: ' + await say('#heroGo'));
  const r = await $('#ruler').boundingBox(); await page.mouse.move(r.x + r.width * .9, r.y + 72); await page.mouse.down(); await page.mouse.move(r.x + r.width * .5, r.y + 72, { steps: 10 }); await page.mouse.up(); ok(await settled(/ 0°/), 'отметка на шкале не тянется: ' + await say('#heroGo'));
  await pause(150); await $('.ruler button').nth(3).click(); ok(await settled(/−8/), 'возврат на −8');
  ok(/19 вещей/.test(await say('#catN')), 'каталог спрятал вещи: ' + await say('#catN'));
  await $('#heroGo').click(); await pause(900);
  ok(/19 вещей/.test(await say('#catN')) && await $('.card').count() === 19, 'кнопка первого экрана включила фильтр'); ok(await $('.card').first().getAttribute('data-id') === 'ryzhaya', 'подходящее не первым');
  await $('[data-act="only"]').click(); await pause(500); ok(/8 вещей/.test(await say('#catN')), 'фильтр по погоде: ' + await say('#catN')); await $('#res [data-act="reset"]').click(); await pause(500);
  ok(await page.evaluate(() => scrollY > 300), 'кнопка не ведет в каталог'); await shot('каталог');

  await $('.card[data-id="sugrob"] a').click(); await pause(700);
  ok(await $('#item').evaluate(d => d.open), 'карточка не открылась'); ok(page.url().endsWith('#sugrob'), 'нет адреса карточки'); await shot('вещь');
  await $('#gal [data-act="view"]').first().click(); await pause(500); ok(await $('#view').evaluate(d => d.open), 'фото не открылось на весь экран'); await page.keyboard.press('ArrowRight'); await pause(400); ok(/2 из/.test(await say('#view .vwn')), 'фото не листается'); await shot('фото'); await page.goBack(); await pause(500); ok(await $('#item').evaluate(d => d.open) && !await $('#view').evaluate(d => d.open), 'назад из фото закрыл не то');
  await $('#item [data-act="add"]').click(); await pause(600); ok(/размер/.test(await say('#hint')), 'нет подсказки про размер'); await shot('без-размера');
  await $('#opt-size button', ).filter({ hasText: '48' }).click(); await pause(200); ok(await $('#item [data-act="notify"]').count() === 1, 'нет кнопки для отсутствующего размера'); await shot('нет-размера');
  await $('#opt-size button').filter({ hasText: '44' }).click(); await $('#item [data-act="add"]').click(); await pause(900); await shot('добавили');
  await page.goBack(); await pause(700); ok(!await $('#item').evaluate(d => d.open), 'назад не закрывает карточку'); ok(await $('#bagN').innerText() === '1', 'счетчик корзины');
  await $('.card[data-id="polus"] a').click(); await pause(600); await $('#opt-size button').filter({ hasText: '50' }).click(); await $('#item [data-act="add"]').click(); await pause(900);
  await $('#item [data-act="cart"]').click(); await pause(600); await shot('корзина');
  await $('#cart [data-act="qty"][data-q="2"]').first().click(); await pause(200);
  ok(await say('#cart [data-way="courier"]') === await say('#sum .sum div:nth-last-child(2) dd'), 'цена доставки в списке не совпала с итогом: ' + await say('#cart [data-way="courier"]') + ' и ' + await say('#sum .sum div:nth-last-child(2) dd'));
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

  await $('#q').fill('пухавик'); await pause(500); ok(/3 вещи/.test(await say('#catN')), 'поиск с опечаткой: ' + await say('#catN'));
  await $('#q').fill('шуба черная'); await pause(500); ok(/1 вещь/.test(await say('#catN')), 'поиск по цвету: ' + await say('#catN'));
  await $('#q').fill('самовар'); await pause(500); await $('#list').scrollIntoViewIfNeeded(); await shot('ничего'); await $('#list [data-act="reset"]').click(); await pause(500); ok(/19/.test(await say('#catN')), 'сброс');
  await $('#filterBtn').click(); await pause(500); await $('#filters [data-k="type"][data-v="Пальто"]').click(); await $('#filters [data-k="size"][data-v="44"]').click(); await pause(300); await shot('фильтры');
  await $('#filters .ff [data-act="close"]').click(); await pause(500); await shot('отфильтровано'); ok(/2 вещи/.test(await say('#catN')), 'фильтр: ' + await say('#catN'));
  await $('.card .fav').first().click(); await $('.icons [data-act="favs"]').click(); await pause(500); ok(await $('#favs .ln').count() === 1, 'избранное'); await shot('избранное'); await page.goBack(); await pause(400);
  await page.goto(page.url().split('#')[0] + '#moloko'); await page.reload(); await pause(900); ok(await $('#item').evaluate(d => d.open), 'ссылка на вещь не открывает карточку'); ok(!/жарко|холодно/.test(await say('#item')), 'карточка отговаривает'); ok(/Тепло от/.test(await say('.wv')) && await $('.wv .warm b').count() === 0, 'погоду не выбирали, а сайт про нее говорит'); await shot('нет-в-наличии');
};
