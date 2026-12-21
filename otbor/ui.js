const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const rub = n => Number(n).toLocaleString('ru-RU') + ' ₽';
const plural = (n, a, b, c) => { const d = n % 100, e = n % 10; return n + ' ' + (d > 10 && d < 20 ? c : e === 1 ? a : e > 1 && e < 5 ? b : c); };
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('otbor:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('otbor:' + k, JSON.stringify(v)); return true; } catch { return false; } }
};
let products = store.get('products', null) || DEMO;
let cart = store.get('cart', []), favs = store.get('favs', []);
const byId = id => products.find(p => p.id === id);

const icon = (d, extra = '') => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const I = {
  search: icon('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>'),
  heart: icon('<path d="M12 20S4 15 4 9.2A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.2C20 15 12 20 12 20Z"/>'),
  bag: icon('<path d="M5 8h14l1 12.5H4L5 8Z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>'),
  menu: icon('<path d="M3 8h18M3 16h18"/>'), close: icon('<path d="m5 5 14 14M19 5 5 19"/>'),
  minus: icon('<path d="M6 12h12"/>'), plus: icon('<path d="M6 12h12M12 6v12"/>')
};

// Фото: свои (ссылка или загруженный файл) отдаём как есть, для Unsplash просим нужный кадр
function src(p, w, crop) {
  if (/^(https?:|data:)/.test(p.photo)) return p.photo;
  const f = crop ? `&crop=focalpoint&fp-x=${crop[0]}&fp-y=${crop[1]}&fp-z=${crop[2]}` : '&crop=entropy';
  return `https://images.unsplash.com/photo-${p.photo}?auto=format&fit=crop&q=75&w=${w}&h=${Math.round(w * 4 / 3)}${crop ? f : ''}${p.extra || ''}`;
}
const img = (p, crop, sizes = '(max-width:700px) 50vw, 33vw', cls = '') =>
  `<img class="${cls}" src="${esc(src(p, 700, crop))}" ${/^(https?:|data:)/.test(p.photo) ? '' : `srcset="${[400, 700, 1100, 1600].map(w => esc(src(p, w, crop)) + ` ${w}w`).join(',')}" sizes="${sizes}"`} alt="${crop ? '' : esc(p.name)}" loading="lazy" decoding="async">`;

const card = (p, sizes) => `<article class="card">
  <a href="#/product/${esc(p.id)}"><div class="pic">${img(p, null, sizes)}${p.crops?.length ? img(p, p.crops[0], sizes, 'detail') : ''}</div>
  <h3>${esc(p.name)}</h3><p>${rub(p.price)}</p></a>
  <button class="fav" data-fav="${esc(p.id)}" aria-pressed="${favs.includes(p.id)}" aria-label="В избранное: ${esc(p.name)}">${I.heart}</button></article>`;

let toastT;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2400); }

let lastFocus;
function openPanel(html, cls, label) {
  const p = $('#panel');
  if (p.inert) lastFocus = document.activeElement;
  p.className = 'on ' + cls; p.innerHTML = html; p.inert = false; p.setAttribute('aria-label', label);
  $('#shade').className = 'on'; document.body.classList.add('lock');
  ($('[autofocus]', p) || $('button', p))?.focus({ preventScroll: true });
}
function closePanel() {
  const p = $('#panel'); if (p.inert) return;
  p.classList.remove('on'); p.inert = true; $('#shade').className = ''; document.body.classList.remove('lock'); lastFocus?.focus?.({ preventScroll: true });
}
const panelHead = t => `<div class="phead"><h2>${t}</h2><button class="ic" data-close aria-label="Закрыть">${I.close}</button></div>`;
