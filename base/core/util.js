export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
/** Короткие слова не остаются в конце строки */
export const tidy = s => s.replace(/(^|[\s(«\u00a0])([А-Яа-яЁё]{1,2}|для|при|без|под|над|или|что|как) (?=\S)/g, '$1$2\u00a0').replace(/ - /g, '\u00a0- ').replace(/(\d) (?=\d{3}|₽)/g, '$1\u00a0').replace(/(\d) (?=[а-я]{2,8}(?:[\s.,)]|$))/gi, '$1\u00a0');
export const NB = '\u00a0', MINUS = '\u2212';

/** 12900 -> "12 900 ₽" (неразрывные пробелы) */
export const money = (n, cur = '₽') => Number(n).toLocaleString('ru-RU').replace(/[\s\u202f]/g, NB) + NB + cur;
export const num = n => Number(n).toLocaleString('ru-RU').replace(/[\s\u202f]/g, NB).replace('-', MINUS);
/** plural(5, 'вещь', 'вещи', 'вещей') -> "5 вещей" */
export const word = (n, a, b, c) => { const d = Math.abs(n) % 100, e = d % 10; return d > 10 && d < 20 ? c : e === 1 ? a : e > 1 && e < 5 ? b : c; };
export const plural = (n, a, b, c) => num(n) + NB + word(n, a, b, c);

/** Приведение текста к виду для поиска: регистр, ё, знаки */
export const norm = s => String(s ?? '').toLowerCase().replace(/ё/g, 'е').normalize('NFD').replace(/(?!\u0306)[\u0300-\u036f]/g, '').normalize('NFC')
  .replace(/[^a-zа-я0-9+.,-]+/g, ' ').trim();

export const list = v => v == null || v === '' ? [] : Array.isArray(v) ? v : [v];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const phoneDigits = s => { let d = String(s ?? '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '8') d = '7' + d.slice(1); if (d.length === 10) d = '7' + d; return d; };
/** Интернет медленный: включена экономия трафика, связь 2G или 3G, либо первая картинка из fx/ шла дольше 2,5 секунд. Safari про связь не говорит, поэтому смотрим и на картинку */
export const slowNet = () => { const c = navigator.connection; return !!(c?.saveData || /2g|3g/.test(c?.effectiveType || '') || performance.getEntriesByType('resource').some(r => /\/fx\//.test(r.name) && r.transferSize !== 0 && r.responseEnd - r.startTime > 2500)); };
