import { esc } from '../ctx.js';
import { links, logo } from './top.js';
/** Подвал: название, ссылки (на телефоне это и есть меню), оговорки */
export const view = ctx => { const { cfg, T } = ctx; return `<footer class="foot"><p class="wordmark" aria-hidden="true">${logo(cfg)}</p><nav aria-label="${esc(T.nav)}">${links(ctx)}</nav><p class="legal">${cfg.demo ? esc(cfg.demo) + '. ' : ''}${cfg.shop?.seller ? esc(cfg.shop.seller) + '. ' : ''}${cfg.note ? esc(cfg.note) + '. ' : ''}<button data-act="privacy">${esc(T.privacy)}</button></p></footer>`; };
