/**
 * Путь покупателя, одинаковый для любого сайта из базы. Все берет из данных страницы: какие есть кадры, товары, варианты, способы доставки.
 * Свои шаги (идея сайта, дополнения) - в sites/<имя>/check.mjs.
 */
export const text = async (page, s) => ((await page.locator(s).first().innerText()) || '').replace(/[\u00a0\u202f]/g, ' ').trim();
export async function walk({ page, shot, ok, opened, mobile, name }) {
  const $ = s => page.locator(s), pause = t => page.waitForTimeout(t), say = s => text(page, s), { config: C, items } = await page.evaluate(() => JSON.parse(document.querySelector('#data').textContent));
  const total = items.length, count = async () => +(await say('#catN')).replace(/\D/g, ''), alive = i => i.stock !== 0 && (!i.variants || i.variants.some(v => v.stock !== 0)), goal = C.goal || 'cart', S = C.scenes || [], isOpen = id => $(id).evaluate(d => d.open), msg = () => decodeURIComponent((opened.at(-1) || '').split('text=')[1] || '');

  /* первый экран */
  const line = await $('#hero').getAttribute('data-ctl') === 'line', on = i => page.waitForFunction(i => document.querySelectorAll('[data-act="scene"]')[i]?.getAttribute('aria-pressed') === 'true', i, { timeout: 5000 }).then(() => true, () => false);
  if (S.length > 1 && !line) {
    for (const i of [S.length - 1, 0]) { await $('[data-act="scene"]').nth(i).click(); ok(await on(i), `кадр ${i} не включается кнопкой`); await pause(name === 'calm' ? 100 : 1100); if (S[i].go) ok(await say('#heroGo') === S[i].go.replace(/\u00a0/g, ' '), `текст кнопки не сменился: ${await say('#heroGo')}`); await shot(`кадр-${i}`); }
    await $('[data-act="scene"]').nth(1).focus(); await page.keyboard.press('Enter'); ok(await on(1), 'кадр не включается с клавиатуры'); await pause(1000);
  }
  if (S.length > 1) { // линия точно под пальцем, отпустили - кадр сменился
    const b = await $('#stage').boundingBox(), y = b.y + b.height * .4, x = k => b.x + b.width * k; await page.mouse.move(x(.9), y); await page.mouse.down(); await page.mouse.move(x(.7), y, { steps: 4 }); await page.mouse.move(x(.6), y, { steps: 4 });
    const read = () => page.evaluate(() => document.querySelector('#edge').getBoundingClientRect().left + 1.5); let at; for (let i = 0; i < 12; i++) { await pause(250); at = await read(); if (Math.abs(at - x(.6)) < 1.6) break; } ok(Math.abs(at - x(.6)) < 1.6, `линия не под пальцем: ${Math.round(at)} вместо ${Math.round(x(.6))}`); await shot('линия'); await page.mouse.move(x(.25), y, { steps: 4 }); await page.mouse.up(); if (!line) ok(await on(Math.min(2, S.length - 1)), 'палец на фото не меняет кадр'); await pause(900);
  }
  ok(await count() === total, `каталог спрятал товары: ${await count()} из ${total}`);
  const idea = await $('#hero').getAttribute('data-ctl') === 'idea'; if (idea) for (let was = '', k = 0; k < 14; k++) { await pause(350); const t = await say('#heroGo') + await $('#hero').innerText(); if (t === was && k > 3) break; was = t; }   // первый экран сам показывает прием, ждем конца
  const said = +(await say('#heroGo')).replace(/\D/g, '');
  await $('#heroGo').click(); await pause(1000); ok(await page.evaluate(() => { const r = document.querySelector('#catT').getBoundingClientRect(), t = document.querySelector('#top').getBoundingClientRect(); return r.top >= t.bottom - 6 && r.top < innerHeight / 2; }), 'кнопка первого экрана не показала каталог или шапка накрыла заголовок');
  if (idea && said) { ok(await count() === said, `кнопка обещала ${said}, показано ${await count()}`); await shot('подобрано'); const r = $('#res [data-act="reset"]'); if (await r.count()) { await r.click(); await pause(400); } }   // кнопка идеи сама говорит, сколько покажет
  ok(await count() === total, 'кнопка первого экрана спрятала товары'); await shot('каталог');
  if (await $('[data-act="only"]').count()) { await $('[data-act="only"]').click(); await pause(400); const n = await count(); ok(n > 0 && n < total, `фильтр по кадру: ${n} из ${total}`); await $('#res [data-act="reset"]').click(); await pause(400); ok(await count() === total, 'сброс фильтра по кадру'); }

  /* товар: лучше такой, где есть что выбирать и чего нет в наличии */
  const opts = i => Object.entries(C.fields).filter(([k, f]) => f.option && new Set((i.variants || []).map(v => v[k]).filter(v => v != null)).size > 1).map(([k]) => k), seen = await page.evaluate(() => [...document.querySelectorAll('#list .card')].map(c => c.dataset.id));
  const good = items.filter(i => alive(i) && seen.includes(String(i.id)) && (i.price != null || i.variants?.some(v => v.price != null))), it = good.find(i => opts(i).length && i.variants.some(v => v.stock === 0)) || good.find(i => opts(i).length) || good[0], keys = opts(it), way = i => (i.variants || []).find(v => v.stock !== 0), open = async i => { await $(`#list .card[data-id="${i.id}"] > a`).first().click(); await pause(650); };
  const pickAll = async i => { for (const k of opts(i)) { await $(`#opt-${k} button[data-v="${way(i)[k]}"]`).click(); await pause(120); } };
  await open(it); ok(await isOpen('#item'), 'карточка не открылась'); ok(decodeURIComponent(page.url()).endsWith(C.live ? `/${it.id}/` : '#' + it.id), 'у карточки нет адреса'); await shot('товар');
  if (it.photos?.length) {
    await $('#gal [data-act="view"]').first().click(); await pause(500); ok(await isOpen('#view'), 'фото не открылось на весь экран'); if (it.photos.length > 1) { await page.keyboard.press('ArrowRight'); await pause(400); ok(/^2 /.test(await say('#view .vwn')), 'фото не листается'); }
    const w = () => page.evaluate(() => Math.max(...[...document.querySelectorAll('#view img')].map(i => i.getBoundingClientRect().width))), a = await w(); if (mobile) for (let t = 0; t < 3 && await w() <= a * 1.5; t++) { await pause(500); await page.touchscreen.tap(150, 260); await page.touchscreen.tap(150, 260); await pause(500); } // на загруженной машине касания доходят с опозданием, человек тоже повторил бы
    else await page.mouse.click(500, 400); await pause(400); ok(await w() > a * 1.5, 'фото не увеличивается'); await shot('фото'); await page.goBack(); await pause(500); ok(await isOpen('#item') && !await isOpen('#view'), '«Назад» из фото закрыло не то');
  }
  const main = '#item .buy .btn'; if (keys.length && goal !== 'booking') { await $(main).click(); await pause(500); ok((await say('#hint')).length > 5, 'нет подсказки, что выбрать'); }
  const gone = keys.length === 1 && it.variants.find(v => v.stock === 0); if (gone) { await $(`#opt-${keys[0]} button[data-v="${gone[keys[0]]}"]`).click(); await pause(200); ok(await $('#item [data-act="notify"]').count() === 1, 'нет кнопки «сообщить» у отсутствующего варианта'); await shot('нет-варианта'); }
  await pickAll(it); await $('#item [data-act="askItem"]').click(); await pause(300); ok(msg().includes(it.name), 'вопрос про товар без названия: ' + msg());

  const fill = async (p, addr) => { await $(`#${p}-name`).fill('Анна'); await $(`#${p}-phone`).pressSequentially('89001234567'); ok(await $(`#${p}-phone`).inputValue() === '+7 900 123-45-67', 'телефон не форматируется'); if (addr) await $(`#${p}-address`).fill('Казань, Баумана, 5'); };
  const submit = async f => { const n = opened.length; await $(`${f} button[type=submit]`).first().click(); await pause(900); ok(opened.length === n + 1 && opened.at(-1).startsWith('https://wa.me/'), 'не открылся мессенджер'); };
  if (goal === 'cart') {
    await $(main).click(); await pause(900); await page.goBack(); await pause(700); ok(!await isOpen('#item'), '«Назад» не закрыло карточку'); ok(await say('#bagN') === '1', 'счетчик корзины'); const two = good.find(i => i !== it); if (two) { await open(two); await pickAll(two); await $(main).click(); await pause(900); await $('#item [data-act="cart"]').click(); } else await $('#bag').click(); await pause(600); await shot('корзина');
    if (C.delivery?.length) for (const w of C.delivery) { await $(`#order input[value="${w.id}"]`).check(); await pause(80); ok(await say(`#cart [data-way="${w.id}"]`) === await say('#sum .wayc dd'), `цена «${w.label}» в списке не совпала с итогом`); }
    const plus = $('#cart [data-act="qty"][data-q="2"]'); if (await plus.count() && await plus.first().isEnabled()) { await plus.first().click(); await pause(200); if (C.delivery?.length) for (const w of C.delivery) { await $(`#order input[value="${w.id}"]`).check(); ok(await say(`#cart [data-way="${w.id}"]`) === await say('#sum .wayc dd'), `после смены количества цена «${w.label}» не совпала с итогом`); } }
    const addr = C.delivery?.find(w => w.address); if (addr) await $(`#order input[value="${addr.id}"]`).check();
    await $('#order button[type=submit]').first().click(); await pause(400); ok(await $('#order [aria-invalid=true]').count() === (addr ? 3 : 2), 'ошибки формы'); await shot('ошибки'); for (const f of C.orderFields || []) await $(`#f-${f.name}`).fill('Проверка ' + f.name); await fill('f', addr); await submit('#order'); await shot('отправили'); const t = msg();
    ok(t.includes(it.name) && /Итого: /.test(t) && /Имя: Анна/.test(t) && (!addr || /Баумана/.test(t)) && (C.orderFields || []).every(f => t.includes('Проверка ' + f.name)), 'текст заказа: ' + t); if (name === 'phone') console.log('\n' + t + '\n');
    await $('#cart [data-act="copy"]').click(); await pause(200); ok((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, '') === t, 'скопировалось не то');
    await $('#cart [data-act="finish"]').click(); await pause(600); ok(await $('#bagN').isHidden(), 'корзина не очистилась'); await $('#bag').click(); await pause(450); await shot('пустая-корзина'); await page.keyboard.press('Escape'); await pause(450); ok(!await isOpen('#cart'), 'Escape не закрывает');
  } else if (goal === 'inquiry') {
    await $(main).click(); await pause(600); ok(await isOpen('#inquire'), 'заявка не открылась'); await $('#inquire button[type=submit]').first().click(); await pause(300); ok(await $('#inquire [aria-invalid=true]').count() === 2, 'ошибки заявки'); await shot('заявка'); await fill('i'); await submit('#inquire'); ok(msg().includes(it.name) && /Анна/.test(msg()), 'текст заявки: ' + msg()); await shot('заявка-собрана'); await $('#inquire [data-act="finish"]').click(); await pause(700);
  } else {
    await $(main).click(); await pause(900); ok(!await isOpen('#item'), 'карточка не закрылась перед записью'); await $('#book [data-f="day"]:enabled').nth(1).click(); await $('#book [data-f="time"]').first().click(); await shot('запись'); await fill('b'); await submit('#book'); ok(msg().includes(it.name) && /Когда удобно/.test(msg()), 'текст записи: ' + msg()); await shot('запись-собрана'); await $('#book [data-act="finish"]').click(); await pause(300);
  }
  const saved = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage })); ok(!/Анна|123-45|Баумана|Проверка/.test(saved), 'личные данные сохранились: ' + saved);
  if (C.compare) { for (const i of good.slice(0, 2)) { await open(i); await $('#item [data-act="cmp"]').click(); await pause(200); await page.goBack(); await pause(600); } await $('#cmpb [data-act="compare"]').click(); await pause(500); ok(await $('#compare thead th').count() === 2, 'сравнение'); await shot('сравнение'); await page.goBack(); await pause(400); await $('[data-act="cmpClear"]').click(); }

  /* поиск с опечаткой, пусто, фильтры, избранное */
  const word = it.name.match(/[а-яё]{5,}/gi)?.sort((a, b) => b.length - a.length)[0]; if (word) { const typo = word.slice(0, 2) + word[3] + word[2] + word.slice(4); await $('#q').fill(typo.toLowerCase()); await pause(450); ok(await $(`#list .card[data-id="${it.id}"]`).count() === 1 || await count() > 20, `поиск не простил опечатку «${typo}»`); }
  await page.evaluate(() => { document.querySelector('#list').scrollIntoView({ behavior: 'instant' }); scrollBy({ top: 900, behavior: 'instant' }); }); await pause(200); await $('#q').evaluate(e => { e.value = 'щъщъ'; e.dispatchEvent(new Event('input', { bubbles: true })); }); await pause(450); ok(await $('#list').evaluate(e => { const y = e.getBoundingClientRect().top; return y > 0 && y < innerHeight; }), 'искали из середины списка, а результат остался за экраном'); ok(await $('#list .none').count() === 1, 'нет экрана «ничего не нашлось»'); await shot('ничего'); await $('#list [data-act="reset"]').click(); await pause(450); ok(await count() === total, 'сброс поиска');
  await $('#filterBtn').click(); await pause(500); const f = $('#filters [data-act="facet"]:enabled'); if (await f.count()) { const n = +(await f.first().locator('sup').innerText()); await f.first().click(); await pause(300); await shot('фильтры'); await $('#filters .ff [data-act="close"]').click(); await pause(500); ok(await count() === n, `фильтр обещал ${n}, показал ${await count()}`); await $('#res [data-act="reset"]').click(); await pause(400); } else await page.goBack();
  await $('#list .card .fav').first().click(); await $('.icons [data-act="favs"]').click(); await pause(500); ok(await $('#favs .ln').count() === 1, 'избранное'); await shot('избранное'); await page.goBack(); await pause(400);

  /* прямая ссылка: человек ничего не выбирал, карточка говорит нейтрально */
  const last = items.at(-1); await page.goto(page.url().split('#')[0] + '#' + encodeURIComponent(last.id)); await page.reload(); await pause(900); ok(await isOpen('#item') && (await say('#item .ttl')).length > 0, 'прямая ссылка не открывает карточку'); await shot('прямая-ссылка');
  await page.keyboard.press('Escape'); await pause(500); ok(await count() === total && !await $('[data-act="only"]').count(), 'после прямой ссылки каталог уже отфильтрован');
}
