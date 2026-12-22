import { esc, raw } from './ctx.js';
/** Страница из секций. Порядок и вид задает сайт: page: [{ s: 'hero', kind: 'full' }, { s: 'grid', kind: 'wall', card: 'plain' }, ...] */
export const page = (ctx, sections) => {
  const { cfg } = ctx, list = cfg.page, view = o => o.s === 'idea' ? ctx.addons.map(a => a.view?.(ctx, o) || '').join('') : sections[o.s].view(ctx, o);
  return `<a class="skip" href="#catalog">${esc(ctx.T.skip)}</a>
${cfg.demo ? `<p class="demo">${esc(cfg.demo)}</p>` : ''}
${sections.top.view(ctx, list.find(o => o.s === 'top') || {})}
<main>${list.filter(o => !['top', 'foot'].includes(o.s)).map(view).join('\n')}</main>
${list.filter(o => o.s === 'foot').map(view).join('')}
${Object.values(sections).map(m => m.dialogs?.(ctx) || '').join('')}`;
};
export const dialog = (id, cls, label) => `<dialog class="${cls}" id="${id}" aria-label="${raw(label)}"></dialog>`;
