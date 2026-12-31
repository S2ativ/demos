import { esc, money } from '../../base/ctx.js';
import { word, slowNet } from '../../base/core/util.js';
import { kg, need } from './items.js';
/**
 * Идея сайта и его первый экран: сколько гостей - такой торт. На каждое число свой кадр 3D-сцены (fx/06.webp ... fx/30.webp): торт растет и режется ровно на столько кусков.
 * Вес, граммы на гостя и цена считаются из каталога. Выбранное число уходит ниже: все торты показывают цену на столько же гостей.
 * Один раз число растет само. Уменьшение движения: сразу готовый торт, ползунок работает.
 */
const pad = n => String(n).padStart(2, '0');
const calc = (cfg, items, n) => { const w = need(n), it = items.find(x => x.id === cfg.guests.item) || items[0], v = it.variants?.find(x => x.weight === kg(w)); return { w, name: it.name, in: [].concat(it.fields?.inside || []).join(', '), go: v?.price ? `Заказать за ${money(v.price)}` : 'Заказать торт', each: Math.round(w * 1000 / n / 10) * 10 }; };
/* Надпись кремом. Верх торта на картинке - круг, снятый под углом: RX - его радиус, KY - во сколько раз он сплюснут */
const CX = 750, CY = 536, RX = 372, KY = .822, MAX = 30;
let meter; const wide = t => { meter ||= document.createElement('canvas').getContext('2d'); meter.font = '100px H'; return meter.measureText(t).width / 100; };
/** Разбивка на строки, при которой буквы выходят самыми крупными и вся надпись остается в круге */
function lay(text) {
  const ws = text.replace(/(\d+) (?=[а-яё])/gi, '$1\u00a0').split(' '), LH = /[a-z]/i.test(text) ? 1.42 : 1.2; let best = { size: 0 };
  for (let mask = 0; mask < 1 << Math.min(ws.length - 1, 9); mask++) {
    const L = [[ws[0]]]; ws.slice(1).forEach((w, i) => mask >> i & 1 ? L.push([w]) : L[L.length - 1].push(w)); if (L.length > 4) continue;
    const ls = L.map(x => x.join(' ')), W = ls.map(wide), fit = z => W.every((w, i) => { const y = Math.abs((i - (ls.length - 1) / 2) * LH * z) + z * .42; return y < RX && w * z / 2 < Math.sqrt(RX * RX - y * y); });
    let a = 0, b = 230; for (let k = 0; k < 14; k++) { const z = (a + b) / 2; fit(z) ? a = z : b = z; } if (a > best.size + .5) best = { size: a, ls, W, LH };
  }
  return best;
}
export default {
  view: (ctx, o) => { const { cfg, items } = ctx, C = cfg.cream, it = items.find(x => x.id === C.item); return `<section class="wr" id="${o.id}"><div class="wt"><h2>${esc(C.title)}</h2><label for="wI">${esc(C.label)}</label><input id="wI" maxlength="90" placeholder="${esc(C.start)}" autocomplete="off" enterkeyhint="done"><p id="wS" role="status">${esc(C.free)}</p><div class="wb"><button class="btn" data-act="toCatalog">Выбрать торт</button>${it ? `<button class="lnk" data-act="bento">${esc(C.go)} ${money(it.price)}</button>` : ''}</div></div>
<div class="wc" id="wC"><img src="fx/words.webp" alt="Маленький торт с кремовой каймой, сверху место под надпись" width="1500" height="1393" loading="lazy"><svg viewBox="0 0 1500 1393" aria-hidden="true"><defs><filter id="wF" x="-8%" y="-25%" width="116%" height="150%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="4.5" result="b"/><feDiffuseLighting in="b" surfaceScale="5" diffuseConstant="1.15" lighting-color="${C.color}" result="d"><feDistantLight azimuth="235" elevation="52"/></feDiffuseLighting><feSpecularLighting in="b" surfaceScale="6" specularConstant=".55" specularExponent="22" lighting-color="#fff" result="g"><feDistantLight azimuth="235" elevation="50"/></feSpecularLighting><feFlood flood-color="${C.color}"/><feComposite in2="d" operator="arithmetic" k2=".42" k3=".66" result="d"/><feComposite in="d" in2="g" operator="arithmetic" k2="1" k3=".7" result="c"/><feComposite in="c" in2="SourceAlpha" operator="in" result="c"/><feOffset in="SourceAlpha" dx="7" dy="8"/><feGaussianBlur stdDeviation="6"/><feColorMatrix values="0 0 0 0 .42 0 0 0 0 .1 0 0 0 0 .13 0 0 0 .42 0" result="s"/><feMerge><feMergeNode in="s"/><feMergeNode in="c"/></feMerge></filter></defs><g id="wG" filter="url(#wF)"></g></svg></div></section>`; },
  hero: (o, ctx) => { const { cfg, items } = ctx, G = cfg.guests, n = G.start, c = calc(cfg, items, n); return `<div class="hh"><p class="kind">${esc(cfg.kind)}</p><h1>${esc(cfg.h1)}</h1></div>
<div class="ck" id="ck"><img class="on" src="fx/${pad(n)}.webp" alt="Торт, разрезанный по числу гостей" width="1240" height="980" fetchpriority="high"><img alt="" width="1240" height="980" hidden></div>
<div class="gs"><p class="gt"><b>${esc(c.name)}</b>${esc(c.in.toLowerCase())}</p><label class="gn" for="gr"><b id="gN">${n}</b> <span id="gW">${word(n, ...G.names)}</span></label>
<div class="rl" style="--p:${((n - G.min) / (G.max - G.min) * 100).toFixed(2)}%"><button data-act="less" aria-label="На гостя меньше">−</button><input id="gr" type="range" min="${G.min}" max="${G.max}" value="${n}" aria-label="Сколько гостей"><button data-act="plus" aria-label="На гостя больше">+</button></div>
<p class="gi" role="status"><b id="gK">${kg(c.w)}</b><span id="gE">по ${c.each} г каждому</span></p>
<div class="gb"><button class="btn" id="heroGo" data-act="cake">${c.go}</button><button class="lnk" data-act="all">Все торты</button></div><p class="facts">${cfg.facts.map(x => `<span>${esc(x)}</span>`).join('')}</p></div>`; },
  init(app) { this.cream(app); this.first(app); },
  /** Надпись: пишется сама один раз, когда торт на экране. Человек начал писать - дальше только его слова, они же попадают в заказ */
  cream(app) {
    const i = document.querySelector('#wI'), g = document.querySelector('#wG'), st = document.querySelector('#wS'), C = app.cfg.cream; if (!i) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let mine = false;
    const put = (text, k = 1) => { const { size, ls, W, LH } = lay(text.replace(/\s+/g, ' ')), all = W.reduce((a, b) => a + b, 0); let left = k * all;
      g.innerHTML = `<g transform="translate(${CX} ${CY}) scale(1 ${KY})" font-size="${size.toFixed(1)}" text-anchor="middle">${ls.map((t, n) => { const y = (n - (ls.length - 1) / 2) * LH * size + size * .3, part = Math.max(0, Math.min(1, left / W[n])), w = W[n] * size; left -= W[n]; return part ? `${part < 1 ? `<clipPath id="wP"><rect x="${(-w / 2 - 20).toFixed(1)}" y="${(y - size * 1.3).toFixed(1)}" width="${((w + 40) * part).toFixed(1)}" height="${(size * 2).toFixed(1)}"/></clipPath>` : ''}<text y="${y.toFixed(1)}"${part < 1 ? ' clip-path="url(#wP)"' : ''}>${esc(t)}</text>` : ''; }).join('')}</g>`; };
    const say = () => { const v = i.value.trim(), over = v.length > MAX; put(v.slice(0, MAX) || C.start); if (app.form) app.form.words = i.value; st.classList.toggle('over', over); st.textContent = over ? `Помещается ${MAX} знаков с пробелами, а здесь ${v.length}. Сократите, пожалуйста` : v.length > C.small ? `${v.length} из ${MAX}. На большой торт поместится, на бенто до ${C.small}` : v ? `${app.cart.count() ? C.full : C.done}. ${v.length} из ${MAX}` : C.free; };
    i.addEventListener('input', () => { mine = true; say(); }); i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } });
    const ready = document.fonts.load('100px H', 'Аа').catch(() => 0); if (calm) { ready.then(say); return; }
    const io = new IntersectionObserver(es => { if (!es.some(e => e.isIntersecting)) return; io.disconnect(); ready.then(() => { if (mine) return; const t0 = performance.now() + 250; requestAnimationFrame(function go(t) { if (mine) return; const k = Math.min(1, Math.max(0, (t - t0) / 1900)); put(C.start, k); if (k < 1) requestAnimationFrame(go); }); }); }, { threshold: .45 }); io.observe(document.querySelector('#wC'));
  },
  first(app) {
    const $ = s => document.querySelector(s), box = $('#ck'), r = $('#gr'); if (!box) return;
    const { cfg } = app, G = cfg.guests, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, F = {}, [a, b] = box.querySelectorAll('img');
    let n = G.start, mine = false, top = a, back = b;
    const load = i => F[i] ||= (() => { const m = new Image(); m.src = `fx/${pad(i)}.webp`; return m.decode().then(() => { F[i] = m; return m; }, () => null); })();
    /** Кадр еще едет - пока показываем ближайший готовый: торт растет сразу, а не через секунду */
    const face = i => { let m = F[i]; if (!m || m.then) { load(i)?.then?.(() => n === i && face(i)); m = null; for (let d = 1; d < 30 && !m; d++) for (const q of [F[i - d], F[i + d]]) if (!m && q && !q.then) m = q; if (!m) return; } if (top.src === m.src) return; back.src = m.src; back.hidden = false; back.classList.add('on'); top.classList.remove('on'); [top, back] = [back, top]; };
    const show = i => { n = i; const c = calc(cfg, app.cat.items, i); $('#gN').textContent = i; $('#gW').textContent = word(i, ...G.names); $('#gK').textContent = kg(c.w); $('#gE').textContent = `по ${c.each} г каждому`; $('#heroGo').textContent = c.go; r.value = i; const end = i >= G.max, al = $('.gb .lnk'); $('.rl [data-act="less"]').disabled = i <= G.min; $('.rl [data-act="plus"]').disabled = end; al.textContent = end ? `Больше ${G.max}?` : 'Все торты'; al.dataset.act = end ? 'many' : 'all'; r.parentElement.style.setProperty('--p', (i - G.min) / (G.max - G.min) * 100 + '%'); face(i); };
    const wish = () => app.wish({ weight: kg(need(n)) }, `Цены на ${n} ${word(n, 'гостя', 'гостей', 'гостей')}, торт ${kg(need(n))}`);
    this.set = (i, now) => { i = Math.max(G.min, Math.min(G.max, i)); mine = true; if (app.form) app.form.guests = String(i); if (i !== n || now) show(i); clearTimeout(this.t); this.t = setTimeout(wish, now ? 0 : 160); };
    this.n = () => n; this.wish = () => { clearTimeout(this.t); wish(); };
    r.addEventListener('input', () => this.set(+r.value));
    // пальцем или мышью вбок прямо по торту
    let id = null, x0 = 0, n0 = 0, on = false;
    box.addEventListener('pointerdown', e => { if (!e.button) { id = e.pointerId; x0 = e.clientX; n0 = n; on = false; } });
    box.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const d = e.clientX - x0; if (!on && Math.abs(d) < 8) return; if (!on) { on = true; box.setPointerCapture?.(id); } this.set(n0 + Math.round(d / box.clientWidth * 30)); });
    for (const t of ['pointerup', 'pointercancel']) box.addEventListener(t, () => { id = null; });
    const all = Array.from({ length: G.max - G.min + 1 }, (_, i) => G.min + i), first = all.filter(i => i <= G.start);
    F[G.start] = null; Promise.all(first.map(i => { delete F[i]; return load(i); })).then(() => {
      if (!calm && !mine && scrollY < 200) { const t0 = performance.now() + 300; let last = 0; requestAnimationFrame(function go(t) { if (mine) return; const k = Math.min(1, Math.max(0, (t - t0) / 1900)), i = Math.round(G.min + (G.start - G.min) * (1 - (1 - k) ** 2)); if (i !== last) { last = i; show(i); } if (k < 1) requestAnimationFrame(go); }); }
      if (slowNet()) all.filter(i => i % 4 === 2).reduce((p, i) => p.then(() => load(i)), Promise.resolve()); else all.forEach(load);   // медленный интернет: только каждый четвертый, остальные по нажатию
    });
  },
  acts(app) { return {
    less: () => this.set(this.n() - 1), plus: () => this.set(this.n() + 1),
    many: () => app.ask(app.cfg.guests.more), cake: () => { if (app.form) app.form.guests = String(this.n()); this.wish(); app.openItem(app.cat.get(app.cfg.guests.item) ? app.cfg.guests.item : app.cat.items[0].id); },
    all: () => { this.wish(); app.toCatalog(); },
    bento: () => app.openItem(app.cfg.cream.item)
  }; }
};
