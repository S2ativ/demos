import { phoneDigits } from './util.js';
/**
 * Ссылка с готовым текстом. to - телефон для WhatsApp, имя для Telegram.
 * Если контакт не указан (эталоны, проверка), откроется выбор собеседника.
 */
export const links = {
  whatsapp: (to, text) => `https://wa.me/${to ? phoneDigits(to) : ''}?text=${encodeURIComponent(text)}`,
  telegram: (to, text) => to ? `https://t.me/${/^[+\d\s()-]+$/.test(to) ? '+' + phoneDigits(to) : String(to).replace(/^@|^https?:\/\/t\.me\//, '')}?text=${encodeURIComponent(text)}`
    : `https://t.me/share/url?url=${encodeURIComponent(' ')}&text=${encodeURIComponent(text)}`
};
export const names = { whatsapp: 'WhatsApp', telegram: 'Telegram' };

/** Вызывать только из обработчика нажатия, иначе браузер заблокирует окно */
export function openMessenger(type, to, text) {
  const url = links[type](to, text);
  const w = window.open(url, '_blank');
  if (w) w.opener = null; else location.href = url;                            // встроенный браузер Instagram и VK
  return url;
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* старый WebView, http */ }
  const t = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
  t.style.cssText = 'position:fixed;top:0;opacity:0';
  (document.querySelector('dialog[open]') || document.body).append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* нет */ }
  t.remove(); return ok;
}
