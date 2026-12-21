const F = { cat: '', size: '', min: '', max: '', sort: 'new', q: '' };
const count = () => cart.reduce((s, i) => s + i.qty, 0), total = () => cart.reduce((s, i) => s + i.qty * (byId(i.id)?.price || 0), 0);

function chrome() {
  $('#top').innerHTML = `<button class="ic only-m" data-menu aria-label="Меню">${I.menu}</button>
  <nav class="only-d"><a href="#/catalog">Каталог</a><a href="#/catalog/outer">Куртки и пальто</a><a href="#/catalog/shoes">Обувь</a><a href="#/catalog/watches">Часы</a></nav>
  <a class="logo" href="#/">${SHOP.name}</a>
  <div class="icons"><button class="ic" data-search aria-label="Поиск">${I.search}</button><a class="ic only-d" href="#/favorites" aria-label="Избранное">${I.heart}<i id="fc"></i></a><button class="ic" data-cart aria-label="Корзина">${I.bag}<i id="cc"></i></button></div>`;
  $('#foot').innerHTML = `<div class="fgrid"><p class="flogo">${SHOP.name}</p>
  <div><h2>Каталог</h2>${Object.entries(CATS).map(([k, v]) => `<a href="#/catalog/${k}">${v}</a>`).join('')}</div>
  <div><h2>Контакты</h2><a href="${wa('Здравствуйте! Хочу спросить о товаре.')}" target="_blank" rel="noopener">WhatsApp</a><a href="${SHOP.instagram}" target="_blank" rel="noopener">Instagram</a></div>
  <div><h2>Магазин</h2><a href="#/favorites">Избранное</a><a href="#/checkout">Оформить заказ</a><a href="#/admin">Управление товарами</a></div></div>
  <p class="fine">Демонстрационный сайт. Товары, цены и фотографии приведены для примера. Фото: Unsplash.</p>`;
  badges();
}
const wa = t => `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(t)}`;
function badges() { $('#cc').textContent = count() || ''; $('#fc').textContent = favs.length || ''; }

function home() {
  const hits = products.filter(p => p.hit).slice(0, 5), fresh = products.filter(p => p.fresh).slice(0, 8);
  const heroP = { photo: '1619603364904-c0498317e145' }, big = `https://images.unsplash.com/photo-${heroP.photo}?auto=format&q=80&w=`;
  return `<section class="hero"><img src="${big}1400" srcset="${big}900 900w,${big}1400 1400w,${big}2200 2200w" sizes="(max-width:800px) 100vw, 60vw" alt="Мужчина в пальто цвета кэмел и водолазке" fetchpriority="high">
  <div class="htext"><h1>СТИЛЬ.<br>КОТОРЫЙ<br>ГОВОРИТ<br>ЗА ТЕБЯ</h1><p>Личный отбор. Без компромиссов в качестве.</p><a class="btn" href="#/catalog">Смотреть коллекцию</a></div></section>
  <section class="sec"><div class="bar"><h2>Популярное</h2><a class="link" href="#/catalog">Весь каталог</a></div><div class="edit">${hits.map((p, i) => card(p, i ? undefined : '(max-width:700px) 100vw, 50vw')).join('')}</div></section>
  <section class="cats"><div class="cimg">${Object.keys(CATS).map((k, i) => { const p = products.find(x => x.cat === k); return p ? `<div data-ci="${k}" class="${i ? '' : 'on'}">${img(p, null, '45vw')}</div>` : ''; }).join('')}</div>
  <nav aria-label="Категории">${Object.entries(CATS).map(([k, v]) => `<a href="#/catalog/${k}" data-c="${k}">${v}</a>`).join('')}</nav></section>
  <section class="sec"><div class="bar"><h2>Новые поступления</h2></div><div class="rail" tabindex="0" aria-label="Новые поступления">${fresh.map(p => card(p, '(max-width:700px) 70vw, 25vw')).join('')}</div></section>
  <section class="phil"><img src="https://images.unsplash.com/photo-1505022610485-0249ba5b3675?auto=format&q=75&w=1800" loading="lazy" alt="Твидовый пиджак и джинсовая рубашка крупным планом">
  <div><h2>Сначала ткань, потом всё остальное</h2><p>Мы выбираем вещи так, как выбирали бы себе: смотрим на материал, шов и посадку. Логотип не аргумент.</p><p>Поэтому каталог небольшой. Каждая вещь в нём сочетается с остальными, и собрать гардероб можно без лишних покупок.</p></div></section>`;
}

function filtered() {
  const q = F.q.toLowerCase();
  const r = products.filter(p => (!F.cat || p.cat === F.cat) && (!F.size || p.sizes.includes(F.size)) && (!F.min || p.price >= +F.min) && (!F.max || p.price <= +F.max) && (!q || (p.name + ' ' + CATS[p.cat]).toLowerCase().includes(q)));
  return r.sort({ new: (a, b) => b.fresh - a.fresh, hit: (a, b) => b.hit - a.hit, up: (a, b) => a.price - b.price, down: (a, b) => b.price - a.price }[F.sort]);
}
function catalog() {
  const sizes = [...new Set(products.filter(p => !F.cat || p.cat === F.cat).flatMap(p => p.sizes))];
  if (!sizes.includes(F.size)) F.size = '';
  return `<section class="page"><h1>${F.cat ? CATS[F.cat] : 'Каталог'}</h1>
  <nav class="tabs" aria-label="Категория"><a href="#/catalog" ${F.cat ? '' : 'aria-current="page"'}>Все</a>${Object.entries(CATS).map(([k, v]) => `<a href="#/catalog/${k}" ${F.cat === k ? 'aria-current="page"' : ''}>${v}</a>`).join('')}</nav>
  <details class="filters" ${innerWidth > 800 ? 'open' : ''}><summary>Фильтры и сортировка</summary><form id="filters">
  ${sizes.length ? `<label>Размер<select name="size"><option value="">Любой</option>${sizes.map(s => `<option ${s === F.size ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>` : ''}
  <label>Цена от, ₽<input name="min" type="number" min="0" inputmode="numeric" value="${esc(F.min)}" placeholder="0"></label>
  <label>Цена до, ₽<input name="max" type="number" min="0" inputmode="numeric" value="${esc(F.max)}" placeholder="50 000"></label>
  <label>Сортировка<select name="sort">${Object.entries({ new: 'Сначала новинки', hit: 'Сначала популярные', up: 'Сначала дешевле', down: 'Сначала дороже' }).map(([k, v]) => `<option value="${k}" ${F.sort === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
  <button type="button" class="link" data-clear>Сбросить</button></form></details><div id="list"></div></section>`;
}
function list() {
  const r = filtered(), el = $('#list'); if (!el) return;
  el.innerHTML = r.length ? `<p class="note">${plural(r.length, 'товар', 'товара', 'товаров')}</p><div class="grid">${r.map(p => card(p)).join('')}</div>` : `<div class="empty"><h2>Ничего не подошло</h2><p>Попробуйте другой размер или диапазон цен.</p><button class="btn" data-clear>Сбросить фильтры</button></div>`;
}

let pick = { size: '', qty: 1 };
function product(id) {
  const p = byId(id); if (!p) return missing();
  pick = { size: '', qty: 1 };
  const sim = [...products.filter(x => x.cat === p.cat && x.id !== id), ...products.filter(x => x.cat !== p.cat && x.hit)].slice(0, 4);
  return `<section class="prod"><div class="gal">${[null, ...(p.crops || [])].map(c => `<div class="pic">${img(p, c, '(max-width:800px) 90vw, 55vw')}</div>`).join('')}</div>
  <div class="info"><a class="crumb" href="#/catalog/${p.cat}">${CATS[p.cat]}</a><h1>${esc(p.name)}</h1><p class="price">${rub(p.price)}</p><p class="desc">${esc(p.text)}</p>
  ${p.sizes.length ? `<fieldset><legend>Размер</legend><div class="sizes">${p.sizes.map(s => `<label><input type="radio" name="size" value="${esc(s)}"><span>${esc(s)}</span></label>`).join('')}</div><p class="err" role="alert"></p></fieldset>` : ''}
  <div class="buy"><div class="qty"><button data-q="-1" aria-label="Меньше">${I.minus}</button><output id="qty">1</output><button data-q="1" aria-label="Больше">${I.plus}</button></div>
  <button class="btn" data-add="${esc(id)}">Добавить в корзину</button><button class="ic fav2" data-fav="${esc(id)}" aria-pressed="${favs.includes(id)}" aria-label="В избранное">${I.heart}</button></div></div></section>
  <section class="sec"><div class="bar"><h2>Похожие товары</h2></div><div class="grid four">${sim.map(x => card(x, '(max-width:700px) 50vw, 25vw')).join('')}</div></section>`;
}
const lines = () => cart.map((i, n) => { const p = byId(i.id); return p ? `<div class="line"><a class="th" href="#/product/${esc(p.id)}">${img(p, null, '90px')}</a><div><a href="#/product/${esc(p.id)}">${esc(p.name)}</a>${i.size ? `<span>Размер ${esc(i.size)}</span>` : ''}
  <div class="lrow"><div class="qty"><button data-cq="${n},-1" aria-label="Меньше">${I.minus}</button><output>${i.qty}</output><button data-cq="${n},1" aria-label="Больше">${I.plus}</button></div><b>${rub(p.price * i.qty)}</b></div><button class="link" data-rm="${n}">Удалить</button></div></div>` : ''; }).join('');
function cartPanel() {
  openPanel(panelHead('Корзина') + (cart.length ? `<div class="scroll">${lines()}</div><div class="sum"><p><span>Итого</span><b>${rub(total())}</b></p><a class="btn wide" href="#/checkout">Оформить заказ</a></div>` : `<div class="empty"><p>В корзине пока пусто.</p><a class="btn" href="#/catalog">Перейти в каталог</a></div>`), 'side', 'Корзина');
}
function checkout() {
  if (!cart.length) return `<section class="page empty"><h1>Корзина пуста</h1><p>Добавьте вещи, и здесь появится оформление заказа.</p><a class="btn" href="#/catalog">Перейти в каталог</a></section>`;
  return `<section class="page check"><div><h1>Оформление заказа</h1><form id="order" class="form">
  <label>Имя<input name="name" required autocomplete="given-name"></label><label>Телефон<input name="phone" type="tel" required autocomplete="tel" placeholder="+7" pattern="[0-9+() \\-]{10,20}" title="Номер телефона, минимум 10 цифр"></label>
  <label>Город<input name="city" required autocomplete="address-level2"></label><label>Адрес доставки<input name="addr" required autocomplete="street-address"></label>
  <label>Комментарий<textarea name="note" rows="3"></textarea></label><button class="btn wide">Отправить заказ в WhatsApp</button><p class="note">Откроется WhatsApp с готовым текстом заказа. Сайт не сохраняет ваши данные.</p></form></div>
  <aside><h2>Ваш заказ</h2>${lines()}<div class="sum"><p><span>Итого</span><b>${rub(total())}</b></p></div></aside></section>`;
}
const favorites = () => { const r = products.filter(p => favs.includes(p.id)); return `<section class="page ${r.length ? '' : 'empty'}"><h1>Избранное</h1>${r.length ? `<div class="grid">${r.map(p => card(p)).join('')}</div>` : `<p>Нажмите на сердце у товара, и он сохранится здесь.</p><a class="btn" href="#/catalog">Перейти в каталог</a>`}</section>`; };
const missing = () => `<section class="page empty"><h1>Такой страницы нет</h1><a class="btn" href="#/catalog">Перейти в каталог</a></section>`;

const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
const reveal = () => $$('.pic:not(.seen),.phil>div').forEach(e => io.observe(e));

function render() {
  const [r = '', a = ''] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  document.body.dataset.page = r || 'home';
  if (r === 'catalog') F.cat = CATS[a] ? a : '';
  $('#app').innerHTML = !r ? home() : r === 'catalog' ? catalog() : r === 'product' ? product(a) : r === 'checkout' ? checkout() : r === 'favorites' ? favorites() : r === 'admin' ? adminView() : missing();
  if (r === 'catalog') list();
  reveal(); badges(); scrolled();
}
const scrolled = () => $('#top').classList.toggle('solid', scrollY > 40 || document.body.dataset.page !== 'home');
const saveCart = () => { store.set('cart', cart); badges(); if ($('#panel.on [data-cq], #panel.on .sum')) cartPanel(); };
const keepOrder = () => { if (document.body.dataset.page !== 'checkout') return; const f = $('#order'), d = f && Object.fromEntries(new FormData(f)); render(); if (d && $('#order')) for (const k in d) $('#order').elements[k].value = d[k]; };

addEventListener('hashchange', () => { closePanel(); render(); scrollTo({ top: 0, behavior: 'instant' }); $('#app').focus({ preventScroll: true }); });
addEventListener('scroll', scrolled, { passive: true });
addEventListener('keydown', e => {
  if (e.key === 'Escape') closePanel();
  if (e.key === 'Tab' && !$('#panel').inert) { const f = $$('a,button,input,select,textarea', $('#panel')), a = f[0], z = f.at(-1); if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
});
addEventListener('click', e => {
  const t = e.target.closest('button,a,#shade'); if (!t) return; const d = t.dataset;
  if (t.id === 'shade' || 'close' in d) closePanel();
  else if (t.matches('#panel a') && t.hash === location.hash) closePanel();
  else if ('cart' in d) cartPanel();
  else if ('menu' in d) openPanel(panelHead('Меню') + `<nav class="mnav"><a href="#/">Главная</a><a href="#/catalog">Весь каталог</a>${Object.entries(CATS).map(([k, v]) => `<a href="#/catalog/${k}">${v}</a>`).join('')}<a href="#/favorites">Избранное${favs.length ? ' (' + favs.length + ')' : ''}</a></nav>`, 'side left', 'Меню');
  else if ('search' in d) openPanel(`<div class="phead"><input id="q" type="search" autofocus placeholder="Что ищете? Например, пальто" aria-label="Поиск товаров"><button class="ic" data-close aria-label="Закрыть">${I.close}</button></div><div id="found" class="found"></div>`, 'topp', 'Поиск');
  else if ('fav' in d) { const on = !favs.includes(d.fav); favs = on ? [...favs, d.fav] : favs.filter(x => x !== d.fav); store.set('favs', favs); $$('[data-fav]').filter(b => b.dataset.fav === d.fav).forEach(b => b.setAttribute('aria-pressed', on)); badges(); toast(on ? 'Добавлено в избранное' : 'Убрано из избранного'); if (document.body.dataset.page === 'favorites') render(); }
  else if ('q' in d) { pick.qty = Math.min(20, Math.max(1, pick.qty + +d.q)); $('#qty').textContent = pick.qty; }
  else if ('add' in d) {
    if (byId(d.add).sizes.length && !pick.size) { $('.info .err').textContent = 'Выберите размер.'; $('.sizes input').focus(); return; }
    const i = cart.find(x => x.id === d.add && x.size === pick.size); i ? i.qty += pick.qty : cart.push({ id: d.add, size: pick.size, qty: pick.qty }); saveCart(); cartPanel();
  }
  else if ('cq' in d) { const [n, s] = d.cq.split(',').map(Number); cart[n].qty += s; if (cart[n].qty < 1) cart.splice(n, 1); saveCart(); keepOrder(); }
  else if ('rm' in d) { cart.splice(+d.rm, 1); saveCart(); cart.length || $('#panel.on') && cartPanel(); keepOrder(); }
  else if ('clear' in d) { Object.assign(F, { size: '', min: '', max: '', sort: 'new' }); render(); }
  else if ('edit' in d) editPanel(d.edit);
  else if ('del' in d) { if (d.sure) { products = products.filter(p => p.id !== d.del); cart = cart.filter(i => i.id !== d.del); store.set('cart', cart); saveProducts(); render(); toast('Товар удалён'); } else { d.sure = 1; t.textContent = 'Точно удалить?'; setTimeout(() => { delete d.sure; t.textContent = 'Удалить'; }, 3000); } }
  else if ('reset' in d) { products = DEMO; try { localStorage.removeItem('otbor:products'); } catch {} render(); toast('Исходные товары возвращены'); }
});
addEventListener('input', e => {
  if (e.target.closest('#filters')) { F[e.target.name] = e.target.value; list(); reveal(); }
  if (e.target.name === 'size' && e.target.type === 'radio') { pick.size = e.target.value; $('.info .err').textContent = ''; }
  if (e.target.id === 'q') { const q = e.target.value.trim().toLowerCase(), r = q ? products.filter(p => (p.name + ' ' + CATS[p.cat] + ' ' + p.text).toLowerCase().includes(q)).slice(0, 8) : [];
    $('#found').innerHTML = !q ? '' : r.length ? r.map(p => `<a href="#/product/${esc(p.id)}"><div class="th">${img(p, null, '80px')}</div><span>${esc(p.name)}<b>${rub(p.price)}</b></span></a>`).join('') : '<p>Ничего не нашлось. Попробуйте другое слово.</p>'; }
});
addEventListener('mouseover', e => { const c = e.target.closest?.('[data-c]'); if (c) $$('[data-ci]').forEach(x => x.classList.toggle('on', x.dataset.ci === c.dataset.c)); });
addEventListener('submit', e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'edit') saveEdit(f);
  if (f.id === 'order') { const d = Object.fromEntries(new FormData(f));
    const t = ['Здравствуйте! Хочу оформить заказ.', '', ...cart.map((i, n) => { const p = byId(i.id); return `${n + 1}. ${p.name}${i.size ? ', размер ' + i.size : ''}, ${i.qty} шт. - ${rub(p.price * i.qty)}`; }), '', 'Итого: ' + rub(total()), '', 'Имя: ' + d.name, 'Телефон: ' + d.phone, 'Город: ' + d.city, 'Адрес: ' + d.addr, d.note ? 'Комментарий: ' + d.note : ''].join('\n').trim();
    window.open(wa(t), '_blank', 'noopener'); }
});
cart = cart.filter(i => byId(i.id)); chrome(); render();
