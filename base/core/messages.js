import { money, NB } from './util.js';
const join = a => a.filter(x => x != null && x !== false).join('\n').replace(/[\u00a0\u202f]/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
const person = d => [d.name && `Имя: ${d.name}`, d.phone && `Телефон: ${d.phone}`, d.address && `Адрес: ${d.address}`, d.comment && `Комментарий: ${d.comment}`];

/** Текст заказа из корзины */
export const orderText = ({ lines, totals, data = {}, extra = [], hello = 'Здравствуйте! Хочу заказать:', prepay }) => join([
  hello, '',
  ...lines.map((l, i) => `${i + 1}. ${l.item.name}${l.label ? ', ' + l.label : ''}${l.qty > 1 ? ` x ${l.qty}` : ''} - ${money(l.cost)}${l.note ? `\n   ${l.note}` : ''}`), '',
  totals.discount > 0 && `Скидка: ${money(totals.discount)}`,
  totals.way && `${totals.way.label}: ${totals.delivery == null ? 'стоимость уточнить' : totals.delivery ? money(totals.delivery) : 'бесплатно'}`,
  `Итого: ${money(totals.total)}`, prepay && `Предоплата: ${money(prepay)}`, '', ...extra.map(([k, v]) => v && `${k}: ${v}`), ...person(data)]);

/** Заявка на дорогую вещь: kind { label: 'Хочу записаться на тест-драйв' }, items - одна или несколько позиций */
export const inquiryText = ({ kind, items = [], brief, data = {}, when, extra = [], note }) => join([
  `Здравствуйте! ${kind.text || kind.label}.`, '',
  ...items.map((it, i) => `${items.length > 1 ? i + 1 + '. ' : ''}${it.name}${brief?.(it) ? ` (${brief(it)})` : ''}${it.price != null ? ` - ${it.from ? 'от ' : ''}${money(it.price)}` : ''}`), '',
  when && `Удобное время: ${when}`, ...extra.map(([k, v]) => v && `${k}: ${v}`), note, ...person(data)]);

/** Запись на услугу. Это заявка: время подтверждает владелец. */
export const bookingText = ({ services, master, when, data = {}, note, time, extra = [] }) => {
  const total = services.reduce((s, x) => s + (x.price || 0), 0), from = services.some(s => s.from);
  return join([
    'Здравствуйте! Хочу записаться:', '',
    ...services.map(s => `- ${s.name}${s.price != null ? `, ${s.from ? 'от ' : ''}${money(s.price)}` : ''}`),
    services.length > 1 && total > 0 && `Вместе: ${from ? 'от ' : ''}${money(total)}`, '',
    note, time && `Займет примерно: ${time}`, `Мастер: ${master || 'любой свободный'}`, when && `Когда удобно: ${when}`, '', ...extra.map(([k, v]) => v && `${k}: ${v}`), ...person(data), '', 'Подтвердите, пожалуйста, время.']);
};
export { NB };
