import { phoneDigits } from './util.js';
/**
 * Ссылка с готовым текстом. to - телефон для WhatsApp, имя для Telegram.
 * Если контакт не указан (эталоны, проверка), откроется выбор собеседника.
 */
export const links = {
  whatsapp: (to, text) => `https://wa.me/${to ? phoneDigits(to) : ''}?text=${encodeURIComponent(text)}`,
  telegram: (to, text) => to ? `https://t.me/${/^[+\d\s()-]+$/.test(to) ? '+' + phoneDigits(to) : String(to).replace(/^@|^https?:\/\/t\.me\//, '')}?text=${encodeURIComponent(text)}`
    : `https://t.me/share/url?url=${encodeURIComponent(' ')}&text=${encodeURIComponent(text)}`,
  vk: to => to ? `https://vk.me/${String(to).replace(/^@|^https?:\/\/(m\.)?(vk\.(com|ru|me))\/(im\?sel=-?)?/, '')}` : 'https://vk.com/im',
  max: to => /^https?:/.test(to || '') ? to : `https://max.ru/${String(to || '').replace(/^@/, '')}`
};
export const names = { whatsapp: 'WhatsApp', telegram: 'Telegram', vk: 'ВК', max: 'MAX' };
/** Сюда нельзя передать готовый текст ссылкой: он копируется, человек вставляет его в чат сам */
export const pasted = c => c === 'vk' || c === 'max';

/** Вызывать только из обработчика нажатия, иначе браузер заблокирует окно */
export function openMessenger(type, to, text) {
  const url = links[type](to, text); if (pasted(type)) { copyNow(text); navigator.clipboard?.writeText(text).catch(() => {}); }
  const w = window.open(url, '_blank');
  if (w) w.opener = null; else location.href = url;                            // встроенный браузер Instagram и VK
  return url;
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* старый WebView, http */ }
  return copyNow(text);
}
/** Копирует сразу, без ожидания: после открытия другого приложения будет поздно */
export function copyNow(text) {
  const was = document.activeElement;
  const t = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
  t.style.cssText = 'position:fixed;top:0;opacity:0';
  (document.querySelector('dialog[open]') || document.body).append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* нет */ }
  t.remove(); was?.focus?.({ preventScroll: true }); return ok;
}
