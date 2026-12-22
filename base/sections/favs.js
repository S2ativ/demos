import { esc, raw, inStock, price, shot, head, empty, favBtn } from '../ctx.js';
import { dialog } from '../page.js';
import { $, layers } from '../core/ui.js';
/** Избранное */
export const dialogs = ctx => dialog('favs', 'side', ctx.T.favs);
function paint(app) {
  const { ctx } = app, { T } = ctx, l = app.store.get().favs.map(id => app.cat.get(id)).filter(Boolean);
  $('#favs').innerHTML = head(T.favs, ctx) + (l.length ? `<ul class="lns">${l.map(it => `<li class="ln"><a class="shot" href="${raw(ctx.href(it))}" data-act="open" data-id="${raw(it.id)}">${shot(ctx, it.photos?.[0], it.name, { sizes: '96px' })}</a><div><b>${esc(it.name)}</b><small>${esc(inStock(it) ? ctx.add('note', it) : T.noStock)}</small>${price(it, ctx)}</div>${favBtn(it, true, ctx)}</li>`).join('')}</ul>` : empty(T.favEmpty, T.favEmptyText, ctx));
}
export const badge = app => { if ($('#favs').open) paint(app); };
export const acts = app => ({ favs: () => { paint(app); layers.open($('#favs')); } });
