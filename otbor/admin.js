// Панель управления. Изменения хранятся в этом браузере.
const saveProducts = () => { const ok = store.set('products', products); if (!ok) toast('Не хватило места. Возьмите фото поменьше'); return ok; };
function adminView() {
  return `<section class="page admin"><div class="bar"><h1>Товары</h1><button class="btn" data-edit="">Добавить товар</button></div>
  <p class="note">Это демо: изменения видны только в этом браузере. <button class="link" data-reset>Вернуть исходные товары</button></p>
  <div class="rows">${products.map(p => `<div class="row"><div class="th">${img(p, null, '70px')}</div><div><b>${esc(p.name)}</b><span>${esc(CATS[p.cat])}, ${rub(p.price)}</span></div>
  <div class="acts"><button class="link" data-edit="${esc(p.id)}">Изменить</button><button class="link" data-del="${esc(p.id)}">Удалить</button></div></div>`).join('')}</div></section>`;
}
function editPanel(id) {
  const p = byId(id) || { cat: 'outer', sizes: S.cloth, photo: '' }, own = /^(https?:|data:)/.test(p.photo);
  openPanel(panelHead(id ? 'Изменить товар' : 'Новый товар') + `<form id="edit" class="form" data-id="${esc(id)}">
  <label>Название<input name="name" required value="${esc(p.name)}"></label>
  <label>Цена, ₽<input name="price" type="number" min="1" required inputmode="numeric" value="${esc(p.price)}"></label>
  <label>Категория<select name="cat">${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${k === p.cat ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
  <label>Размеры через запятую<input name="sizes" value="${esc((p.sizes || []).join(', '))}" placeholder="Пусто, если размер один"></label>
  <label>Описание<textarea name="text" rows="4">${esc(p.text)}</textarea></label>
  <label>Фото с устройства<input name="file" type="file" accept="image/*"></label>
  <label>Или ссылка на фото<input name="url" type="url" placeholder="https://" value="${own && !p.photo.startsWith('data:') ? esc(p.photo) : ''}"></label>
  <label class="chk"><input type="checkbox" name="hit" ${p.hit ? 'checked' : ''}> Показывать в популярных</label>
  <label class="chk"><input type="checkbox" name="fresh" ${p.fresh ? 'checked' : ''}> Показывать в новых поступлениях</label>
  <p class="err" role="alert"></p><button class="btn wide">Сохранить</button></form>`, 'side', 'Товар');
}
const shrink = file => new Promise((ok, no) => {
  const i = new Image(); i.onerror = no;
  i.onload = () => { const k = Math.min(1, 900 / i.width), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(i.src); ok(c.toDataURL('image/jpeg', .8)); };
  i.src = URL.createObjectURL(file);
});
async function saveEdit(f) {
  const d = new FormData(f), old = byId(f.dataset.id), file = d.get('file'), err = $('.err', f);
  let photo = d.get('url').trim() || old?.photo || '';
  if (file?.size) { try { photo = await shrink(file); } catch { err.textContent = 'Файл не открылся. Выберите фото JPG или PNG.'; return; } }
  if (!photo) { err.textContent = 'Добавьте фото: файл или ссылку.'; return; }
  const p = { ...old, id: old?.id || 'p' + Date.now(), name: d.get('name').trim(), price: +d.get('price'), cat: d.get('cat'), text: d.get('text').trim(), photo,
    sizes: d.get('sizes').split(',').map(s => s.trim()).filter(Boolean), hit: d.has('hit'), fresh: d.has('fresh') };
  if (photo !== old?.photo) { p.crops = []; p.extra = ''; }
  const before = products; products = old ? products.map(x => x.id === p.id ? p : x) : [p, ...products];
  if (!saveProducts()) { products = before; return; }
  closePanel(); render(); toast('Товар сохранён');
}
