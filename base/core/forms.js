import { phoneDigits } from './util.js';
/** Правила: возвращают текст ошибки или '' */
export const rules = {
  name: v => v.trim().length < 2 ? 'Напишите, как к вам обращаться' : '',
  phone: v => { const d = phoneDigits(v); return !d ? 'Нужен телефон: вдруг не увидите ответ в чате' : d.length < 11 ? 'В номере не хватает цифр' : d.length > 13 ? 'В номере лишние цифры' : ''; },
  /** Телефон по желанию: пусто можно, а недописанный номер - нет */
  phoneMaybe: v => phoneDigits(v) ? rules.phone(v) : '',
  need: (v, el) => v.trim() ? '' : el?.dataset.say || 'Заполните это поле',
  /** Место ограничено (надпись): лишнее не режем молча, а говорим, сколько убрать */
  short: (v, el) => { const n = v.trim().length, m = +el?.dataset.max || 0; return m && n > m ? `Помещается ${m} знаков с пробелами, а здесь ${n}. Сократите, пожалуйста` : ''; },
  address: v => v.trim().length < 6 ? 'Напишите улицу и дом' : ''
};

/** +7 900 000-00-00 по мере ввода. Чужие коды стран не трогает. */
export function formatPhone(v) {
  const plus = v.trim().startsWith('+'); let d = v.replace(/\D/g, ''); if (!d) return plus ? '+' : '';
  if (plus && d[0] !== '7') return '+' + d.slice(0, 13);
  if (d[0] === '8' || d[0] === '7') d = d.slice(1);
  d = d.slice(0, 10);
  return '+7' + (d ? ' ' + d.slice(0, 3) : '') + (d.length > 3 ? ' ' + d.slice(3, 6) : '') + (d.length > 6 ? '-' + d.slice(6, 8) : '') + (d.length > 8 ? '-' + d.slice(8, 10) : '');
}

/**
 * Проверка формы. Поля с data-rule="name|phone|phoneMaybe|address|need"; ошибка пишется в элемент с id = <id поля>-err, для need слова берутся из data-say.
 * lack() - чего не хватает кроме полей: возвращает место на странице, куда прокрутить, или ничего.
 * Ничего никуда не отправляет и не сохраняет.
 */
export function bindForm(form, onOk, lack) {
  const check = el => {
    const hid = el.closest('[hidden]'), msg = hid ? '' : rules[el.dataset.rule](el.value, el), box = document.getElementById(`${el.id}-err`);
    el.setAttribute('aria-invalid', !!msg); if (box) box.textContent = msg; return !msg;
  };
  const els = () => [...form.querySelectorAll('[data-rule]')];
  form.noValidate = true;
  form.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset?.rule?.startsWith('phone') && el.selectionStart === el.value.length && e.inputType !== 'deleteContentBackward') el.value = formatPhone(el.value);
    if (el.getAttribute('aria-invalid') === 'true') check(el);
  });
  form.addEventListener('focusout', e => { if (e.target.dataset?.rule && e.target.value.trim()) check(e.target); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const no = lack?.(), bad = els().filter(el => !check(el)); if (no) { no.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (bad.length) { bad[0].focus(); bad[0].scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    onOk(Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()])), e.submitter?.value);
  });
}
