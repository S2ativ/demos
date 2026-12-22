import { esc, raw } from './ctx.js';
/** Страница из секций. Порядок и вид задает сайт: page: [{ s: 'hero', kind: 'full' }, { s: 'grid', kind: 'wall', card: 'plain' }, ...] */
/** Чего нет на отдельной странице товара: там сам товар, похожие, доставка и контакты */
export const HOME = ['hero', 'grid', 'filters', 'picks'];
const KEEP = ['item', 'delivery', 'contacts'];
export const itemPage = (ctx, sections, still) => {
  const { cfg } = ctx, form = cfg.goal === 'booking' ? ['booking'] : [], show = o => [...KEEP, ...form].includes(o.s) && sections[o.s];
  return `<a class="skip" href="#item">${esc(ctx.T.skipItem)}</a>
${sections.top.view(ctx, cfg.page.find(o => o.s === 'top') || {})}
<main data-item="${raw(ctx.page)}"><div id="item" tabindex="-1">${still}</div>${cfg.page.filter(show).map(o => sections[o.s].view(ctx, o)).join('\n')}</main>
${sections.foot ? sections.foot.view(ctx, {}) : ''}
${Object.entries(sections).filter(([k]) => !HOME.includes(k)).map(([, m]) => m.dialogs?.(ctx) || '').join('')}`;
};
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
