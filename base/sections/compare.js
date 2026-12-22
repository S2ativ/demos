import { esc, raw, I, price, shot, head } from '../ctx.js';
import { dialog } from '../page.js';
import { $, layers, toast } from '../core/ui.js';
import { compare, toggleLimited } from '../core/compare.js';
/** Сравнение до cfg.compare позиций: плашка внизу и таблица. Лучшее значение отмечается у полей с better: 'less' | 'more'. */
export const dialogs = ctx => `<div class="cmpb" id="cmpb" hidden></div>${dialog('compare', 'wide', ctx.T.compareTitle)}`;
const ids = app => (app.store.get().cmp || []).filter(id => app.cat.get(id)); let only = false;
export function badge(app) { const n = ids(app).length, b = $('#cmpb'); b.hidden = !n; b.innerHTML = n ? `<button class="btn" data-act="compare">${app.ctx.t('compareN', { n })}</button><button data-act="cmpClear" aria-label="${esc(app.ctx.T.reset)}">${I.close}</button>` : ''; }
function paint(app) {
  const { ctx, cfg } = app, { T } = ctx, l = ids(app).map(id => app.cat.get(id)); if (!l.length) return layers.close();
  $('#compare').innerHTML = head(T.compareTitle, ctx) + `<div class="cmpw"><table><thead><tr><td>${l.length > 1 ? `<label class="chk"><input type="checkbox" id="cmpOnly"${only ? ' checked' : ''}>${esc(T.diff)}</label>` : ''}</td>${l.map(it => `<th scope="col"><a class="shot" href="${raw(ctx.href(it))}" data-act="open" data-id="${raw(it.id)}">${shot(ctx, it.photos?.[0], it.name, { sizes: '33vw' })}</a><b>${esc(it.name)}</b>${price(it, ctx)}<button class="lnk" data-act="cmp" data-id="${raw(it.id)}">${esc(T.compareRemove)}</button></th>`).join('')}</tr></thead>
<tbody>${compare(l, cfg.fields).filter(r => r.key !== 'price' && (!only || r.differs)).map(r => `<tr><th scope="row">${esc(r.label)}</th>${r.cells.map(c => `<td${c.best ? ' class="best"' : ''}>${esc(c.text)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
export const acts = app => ({
  cmp: el => { const r = toggleLimited(ids(app), el.dataset.id, app.cfg.compare || 3); if (r.full) return toast(app.ctx.t('compareFull', { n: app.cfg.compare || 3 })); app.store.set({ cmp: r.ids }); if ($('#compare').open) paint(app); else toast(r.ids.includes(el.dataset.id) ? app.ctx.t('compareN', { n: r.ids.length }) : app.ctx.T.compareRemove); },
  compare: () => { paint(app); layers.open($('#compare')); }, cmpClear: () => app.store.set({ cmp: [] })
});
export const init = app => $('#compare').addEventListener('change', e => { if (e.target.id === 'cmpOnly') { only = e.target.checked; paint(app); } });
