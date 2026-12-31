import { esc } from './util.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Делегирование: act({ open: (el, e) => ... }) ловит клики по [data-act="open"] */
export function act(map, root = document) {
  root.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el?.tagName === 'A' && (e.ctrlKey || e.metaKey || e.shiftKey)) return; const f = el && map[el.dataset.act]; if (f) { if (el.tagName === 'A') e.preventDefault(); f(el, e); } });
}

/** Плавная смена экрана. mark() расставляет view-transition-name до и после, cleanup убирает. */
export function morph(update, { before, after, done } = {}) {
  if (!document.startViewTransition || calm()) { update(); done?.(); return; }
  before?.();
  const t = document.startViewTransition(() => { update(); after?.(); });
  t.finished.catch(() => {}).then(() => done?.());
  t.ready.catch(() => {});
}

/**
 * Слои поверх страницы на <dialog>: товар, корзина, фильтры.
 * Кнопка "Назад" на телефоне закрывает слой, а не уводит с сайта. У слоя может быть адрес (#...).
 */
export const layers = (() => {
  const st = []; let bound = false;
  const sync = depth => { while (st.length > depth) { const l = st.pop(); const shut = () => { l.d.close(); l.onClose?.(); }; l.leave ? l.leave(shut) : shut(); } document.documentElement.classList.toggle('locked', st.length > 0); };
  const bind = () => { if (bound) return; bound = true; addEventListener('popstate', e => sync(e.state?.depth || 0)); };
  return {
    get size() { return st.length; },
    top: () => st.at(-1)?.d,
    open(d, { hash, onClose, leave } = {}) {
      bind();
      if (st.some(l => l.d === d)) return;
      st.push({ d, onClose, leave }); history.pushState({ depth: st.length }, '', hash || location.href);
      d.showModal(); document.documentElement.classList.add('locked');
      if (!d.dataset.bound) {
        d.dataset.bound = 1;
        d.addEventListener('cancel', e => { e.preventDefault(); this.close(); });
        d.addEventListener('click', e => { if (e.target === d) this.close(); });
      }
    },
    replaceHash: hash => history.replaceState(history.state, '', hash),
    close: () => st.length && history.back(),
    closeAll: () => st.length && history.go(-st.length)
  };
})();

/** <img> из списка подготовленных фото. Подходит и имя из photos.json, и обычная ссылка (фото из таблицы). */
export function picture(photos, name, { sizes = '100vw', alt = '', cls = '', eager, cut, base = 'img/' } = {}) {
  const p = photos[name], a = `alt="${esc(alt)}" class="${cls}" ${eager ? 'fetchpriority="high" decoding="sync"' : 'loading="lazy" decoding="async"'}`;
  if (!p) return `<img src="${esc(/^(https?:|data:|\/)/.test(name || '') ? name : base + (name || ''))}" ${a}>`;
  const ws = cut ? p.cut : p.sizes, n = cut ? name + '-cut' : name, w = cut && p.cw ? p.cw : p.w, h = cut && p.ch ? p.ch : p.h;
  return `<img src="${base}${n}-${ws[Math.min(1, ws.length - 1)]}.webp" srcset="${ws.map(x => `${base}${n}-${x}.webp ${x}w`).join(', ')}" sizes="${sizes}" width="${w}" height="${h}" ${a}${cut ? '' : ` style="background-color:${p.color}"`}>`;
}

/** Фото улетает в корзину. from - картинка, to - значок. */
export function fly(from, to) {
  if (calm() || !from || !to || !from.animate) return Promise.resolve();
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), c = from.cloneNode();
  if (!a.width || !b.width) return Promise.resolve();
  c.removeAttribute('loading'); c.removeAttribute('id');
  c.style.cssText = `position:fixed;z-index:99;left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;object-fit:cover;pointer-events:none;margin:0;transform-origin:0 0`;
  (layers.top() || document.body).append(c);
  const s = Math.max(.04, b.width / a.width), dx = b.left - a.left, dy = b.top - a.top;
  return c.animate([{ transform: 'none' }, { transform: `translate(${dx * .35}px,${dy * .2 + 30}px) scale(${(1 + s) / 2.6})`, offset: .45 }, { transform: `translate(${dx}px,${dy}px) scale(${s})`, opacity: .6 }],
    { duration: 620, easing: 'cubic-bezier(.5,0,.2,1)' }).finished.catch(() => {}).then(() => c.remove());
}

let tt;
/** Короткое сообщение. Живет в элементе с role="status". go и undo - кнопка «Вернуть», тогда оно висит дольше. */
export function toast(text, go, undo) {
  let t = $('#toast'); if (!t) { t = Object.assign(document.createElement('div'), { id: 'toast' }); t.setAttribute('role', 'status'); }
  (layers.top() || document.body).append(t); t.textContent = text; t.classList.toggle('acts', !!go); if (go) { const b = document.createElement('button'); b.type = 'button'; b.textContent = go; b.onclick = () => { t.classList.remove('on'); undo(); }; t.append(b); } t.classList.remove('on'); void t.offsetWidth; t.classList.add('on');
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), go ? 6000 : 2600);
}

/** Появление блоков при прокрутке: элементы с [data-in] получают класс in */
export function reveal(root = document) {
  const els = $$('[data-in]:not(.in)', root);
  if (calm() || !('IntersectionObserver' in window)) return els.forEach(e => e.classList.add('in'));
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  els.forEach(e => io.observe(e));
}

/** Лента фото со scroll-snap: счетчик и стрелки. onMove(i) */
export function gallery(box, onMove) {
  const n = box.children.length, at = k => box.children[k].offsetLeft - box.children[0].offsetLeft; let i = 0;   // фото бывают уже экрана, тогда рядом видно следующее
  const upd = () => { const x = box.scrollLeft, k = x > 2 && x >= box.scrollWidth - box.clientWidth - 2 ? n - 1 : [...box.children].reduce((b, _, j) => Math.abs(at(j) - x) < Math.abs(at(b) - x) ? j : b, 0); if (k !== i) { i = k; onMove?.(i, n); } };
  box.addEventListener('scroll', () => requestAnimationFrame(upd), { passive: true });
  return { go: (k, fast) => box.scrollTo({ left: at(Math.max(0, Math.min(n - 1, k))), behavior: fast || calm() ? 'instant' : 'smooth' }) };
}
