import { $, $$, layers } from './ui.js';
import { clamp, esc } from './util.js';
/**
 * Просмотр фото на весь экран: листание, увеличение двумя пальцами, двойным касанием, колесом и щелчком.
 * openViewer(dialog, { srcs: [{ src, w, h, alt }], at: 0, icons, onMove(i) }). Закрывается кнопкой, Escape, "Назад" и смахиванием вниз.
 */
export function openViewer(d, { srcs, at = 0, icons = {}, onMove, label = 'Фото', words = {} }) {
  const n = srcs.length; let i = clamp(at, 0, n - 1), z = 1, x = 0, y = 0, off = 0, drop = 0;
  d.innerHTML = `<div class="vw" data-vw><div class="vwt">${srcs.map((s, k) => `<figure><img ${k === i ? '' : 'data-'}src="${esc(s.src)}" width="${s.w || ''}" height="${s.h || ''}" alt="${esc(s.alt || '')}" draggable="false"></figure>`).join('')}</div></div>
<p class="vwn" role="status" aria-label="${esc(label)}"></p>${n > 1 ? `<button class="vwb l" data-step="-1" aria-label="${words.prev || 'Предыдущее фото'}">${icons.left || '‹'}</button><button class="vwb r" data-step="1" aria-label="${words.next || 'Следующее фото'}">${icons.right || '›'}</button>` : ''}<button class="vwx" data-shut aria-label="${words.closePhoto || 'Закрыть фото'}">${icons.close || '×'}</button>`;
  const box = $('[data-vw]', d), track = $('.vwt', d), figs = $$('figure', d), img = () => $('img', figs[i]);
  const load = k => { const m = figs[k] && $('img', figs[k]); if (m?.dataset.src) { m.src = m.dataset.src; delete m.dataset.src; } };
  const W = () => box.clientWidth, H = () => box.clientHeight;
  /** Дальше края увеличенного фото не утащить */
  const bound = () => { const m = img(), mx = Math.max(0, (m.offsetWidth * z - W()) / 2), my = Math.max(0, (m.offsetHeight * z - H()) / 2); x = clamp(x, -mx, mx); y = clamp(y, -my, my); };
  const paint = smooth => { d.classList.toggle('mv', !smooth); track.style.transform = `translate3d(${-i * W() + off}px,${drop}px,0)`; img().style.transform = z > 1 ? `translate3d(${x}px,${y}px,0) scale(${z})` : ''; d.classList.toggle('zoom', z > 1); d.style.setProperty('--fade', 1 - Math.min(.7, Math.abs(drop) / 400)); };
  const go = k => { img().style.transform = ''; i = clamp(k, 0, n - 1); z = 1; x = y = off = drop = 0; [i, i + 1, i - 1].forEach(load); $('.vwn', d).textContent = n > 1 ? `${i + 1} из ${n}` : ''; const [a, b] = $$('.vwb', d); if (a) { a.disabled = !i; b.disabled = i === n - 1; } paint(true); onMove?.(i); };
  const zoomAt = (k, cx, cy) => { const r = box.getBoundingClientRect(), px = cx - r.left - W() / 2, py = cy - r.top - H() / 2, was = z; z = clamp(k, 1, 4); x = px - (px - x) * z / was; y = py - (py - y) * z / was; if (z === 1) x = y = 0; };

  const pts = new Map(); let g = null, tap = 0, moved = false;
  const dist = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  box.onpointerdown = e => { if (e.button) return; box.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 1) moved = false; else moved = true; g = pts.size === 2 ? { ...dist(), z } : { sx: e.clientX, sy: e.clientY, x, y, t: performance.now() }; };
  box.onpointermove = e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) { const p = dist(); if (g.d) { zoomAt(g.z * p.d / g.d, p.x, p.y); x += p.x - g.x; y += p.y - g.y; g.x = p.x; g.y = p.y; bound(); off = drop = 0; paint(); } return; }
    const dx = e.clientX - g.sx, dy = e.clientY - g.sy; if (!moved && Math.hypot(dx, dy) < 7) return;
    if (!moved) { moved = true; g.dir = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; }
    if (z > 1) { x = g.x + dx; y = g.y + dy; bound(); } else if (g.dir === 'x') off = (i === 0 && dx > 0) || (i === n - 1 && dx < 0) ? dx * .3 : dx; else drop = dy;
    paint();
  };
  const up = e => {
    if (!pts.delete(e.pointerId)) return;
    if (pts.size) { const [p] = pts.values(); g = { sx: p.x, sy: p.y, x, y, t: 0 }; return; }
    if (moved) {
      if (z > 1) return paint(true);
      const v = off / Math.max(1, performance.now() - g.t); if (Math.abs(drop) > 110) return layers.close();
      return go(Math.abs(off) > W() * .22 || Math.abs(v) > .45 ? i - Math.sign(off) : i);
    }
    if (e.type === 'pointercancel') return; const now = performance.now(), touch = e.pointerType !== 'mouse';
    if (!touch || now - tap < 320) { zoomAt(z > 1 ? 1 : 2.4, e.clientX, e.clientY); bound(); paint(true); tap = 0; } else tap = now;
  };
  box.onpointerup = box.onpointercancel = up;
  box.onwheel = e => { e.preventDefault(); zoomAt(z * Math.exp(-e.deltaY / 400), e.clientX, e.clientY); bound(); paint(); };
  d.onclick = e => { const b = e.target.closest('[data-step],[data-shut]'); if (b) b.dataset.step ? go(i + +b.dataset.step) : layers.close(); };
  d.onkeydown = e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); go(i + s); } if (e.key === '+' || e.key === '=') { zoomAt(z * 1.5, W() / 2, H() / 2); bound(); paint(true); } if (e.key === '-') { zoomAt(z / 1.5, W() / 2, H() / 2); bound(); paint(true); } };
  const re = () => { bound(); paint(); }; addEventListener('resize', re);
  layers.open(d, { onClose: () => { removeEventListener('resize', re); d.innerHTML = ''; d.style.removeProperty('--fade'); } }); go(i); $('[data-shut]', d).focus();
}
