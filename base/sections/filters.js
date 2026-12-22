import { esc, raw, head } from '../ctx.js';
import { dialog } from '../page.js';
import { $, $$, layers } from '../core/ui.js';
import { show } from '../core/fields.js';
/** Фильтры строятся из полей с filter: true. Поле kind: span с points: [15, 8, 0] дает кнопки «подходит для этого значения», ask - вопрос над ними. */
export const dialogs = ctx => dialog('filters', 'side', ctx.T.filters);
function paint(app) {
  const { ctx, st, cat } = app, { T } = ctx, d = $('#filters'), y = $('#fbody')?.scrollTop || 0, f = document.activeElement?.dataset, total = cat.query(st).total;
  const group = (t, body) => `<fieldset class="fg"><legend>${esc(t)}</legend>${body}</fieldset>`, btn = (a, on, label, off) => `<button ${a} aria-pressed="${on}"${off ? ' disabled' : ''}>${label}</button>`;
  d.innerHTML = head(T.filters, ctx) + `<div class="fb2" id="fbody">${cat.facets(st).sort((a, b) => (b.type === 'point') - (a.type === 'point')).map(x => {
    if (x.type === 'point') return x.field.points ? group(x.field.ask || x.field.label, `<div class="cs">${x.field.points.map(p => btn(`data-act="point" data-k="${x.key}" data-v="${p}"`, x.value === p, esc(show({ ...x.field, kind: 'number' }, p)))).join('')}${btn(`data-act="point" data-k="${x.key}" data-v=""`, x.value == null, esc(T.any))}</div>`) : '';
    if (x.type === 'range') return group(x.field.label, `<div class="rg">${[0, 1].map(i => `<label><span>${i ? T.till : T.from}</span><input inputmode="numeric" data-range="${x.key}" data-i="${i}" value="${x.value[i] ?? ''}" placeholder="${Math.round(i ? x.max : x.min).toLocaleString('ru-RU')}"></label>`).join('')}</div>`);
    return group(x.field.label, `<div class="cs">${x.options.map(o => btn(`data-act="facet" data-k="${x.key}" data-v="${raw(o.value)}"`, o.on, `${esc(o.label)}<sup>${o.count}</sup>`, !o.count && !o.on)).join('')}</div>`);
  }).join('')}${group(T.order, `<div class="cs">${cat.sorts.map(s => btn(`data-act="sort" data-v="${s.id}"`, (st.sort || 'default') === s.id, esc(s.label))).join('')}</div>`)}</div>
<div class="ff"><button class="btn line" data-act="reset">${esc(T.reset)}</button><button class="btn" data-act="close">${total ? ctx.t('show', { n: ctx.n(total) }) : esc(T.showNone)}</button></div>`;
  $('#fbody').scrollTop = y; if (f?.act) $$(`[data-act="${f.act}"]`, d).find(b => b.dataset.k === f.k && b.dataset.v === f.v)?.focus({ preventScroll: true });
}
export const draw = app => { if ($('#filters').open) paint(app); };
export const acts = app => ({ filters: () => { paint(app); layers.open($('#filters')); } });
export const init = app => $('#filters').addEventListener('change', e => { const { range, i } = e.target.dataset; if (!range) return; const v = [...(app.st.filters[range] || [null, null])], n = e.target.value.replace(/\D/g, ''); v[i] = n ? +n : null; app.set({ filters: { ...app.st.filters, [range]: v[0] == null && v[1] == null ? null : v } }); });
