import { items } from './items.js';
import { page } from './page.js';
export { items, page };

export const config = {
  id: 'plusminus',
  title: 'Плюс-минус - верхняя одежда на любую погоду',
  description: 'Плащи, пальто, дубленки и пуховики. Выберите температуру на улице и посмотрите, в чем будет тепло.',
  color: '#ffffff',
  icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#e8391d"/><path d="M7 11h18M16 4v14M7 25h18" stroke="#fff" stroke-width="5"/></svg>',
  preload: ['fonts/display.woff2', 'fonts/text.woff2'],
  demo: 'Демо-версия, s2web, не официальный сайт',            // пустая строка убирает метку
  note: 'Цены, наличие и температуры примерные',
  name: 'плюс-минус',
  h1: 'Верхняя одежда на любую погоду',
  what: ['вещь', 'вещи', 'вещей'],

  // Куда уходит заказ. Пусто - откроется выбор собеседника. У клиента: whatsapp: '79001234567', telegram: 'name'
  contacts: { whatsapp: '', telegram: '', phone: '', address: 'Садовая, 12 (адрес примерный)', hours: 'Каждый день с 10 до 21', map: '' },
  channels: ['whatsapp', 'telegram'],
  sheet: '',                                                   // ссылка на опубликованную Google-таблицу

  sections: [{ id: 'w', label: 'Женское' }, { id: 'm', label: 'Мужское' }],
  fields: {
    size: { label: 'Размер', kind: 'many', option: true, filter: true, order: ['40', '42', '44', '46', '48', '50', '52', '54', '56'] },
    color: { label: 'Цвет', kind: 'one', option: true, auto: true, filter: true },
    type: { label: 'Что ищете', kind: 'one', filter: true, spec: false, order: ['Плащи', 'Куртки', 'Пальто', 'Дубленки', 'Пуховики', 'Шубы'] },
    warm: { label: 'Тепло при', kind: 'span', unit: '°', sign: true, filter: true, spec: false },
    weather: { label: 'Погода', kind: 'many', filter: true, order: ['дождь', 'ветер', 'снег', 'сухо'] },
    cloth: { label: 'Из чего', kind: 'one' },
    length: { label: 'Длина', kind: 'one', filter: true }
  },
  sizeHint: 'Размеры российские. Сомневаетесь между двумя - берите больший, под низ наденете свитер.',

  // Первый экран. photo - кадр с вырезанной фигурой; либо cut + bg - вещь без модели на ровном цвете
  // Первый экран. photo: кадры <имя>-d и <имя>-m, thumb: снимок на шкале. snow, rain, fog - погода в сцене, sun - теплота света, veil - светлая дымка под текстом
  start: 15, land: -8, alt: 'Человек в верхней одежде на улице',
  scenes: [
    { t: 15, photo: 's15', thumb: 't15', rain: .55, sun: .3, focus: [.5, .7] },
    { t: 8, photo: 's8', thumb: 't8', sun: .6, focus: [.5, .4] },
    { t: 0, photo: 's0', thumb: 't0', fog: .35, sun: .5, veil: .8, focus: [.7, .3] },
    { t: -8, photo: 's-8', thumb: 't-8', snow: .4, sun: .35, focus: [.4, .35] },
    { t: -20, photo: 's-20', thumb: 't-20', snow: 1, fog: .5, sun: .1, veil: .75, focus: [.5, .4] }
  ],
  weather: {
    title: 'Градусы - еще не все',
    list: [
      { id: 'дождь', photo: 'w-rain', text: 'Не промокнет' },
      { id: 'ветер', photo: 'w-wind', text: 'Не продует' },
      { id: 'снег', photo: 'w-snow', text: 'Можно и в сугроб' }
    ]
  },

  promos: [
    { type: 'nth', n: 2, percent: 15, label: 'Вторая вещь на 15% дешевле' },
    { type: 'free-delivery', from: 20000, ways: ['courier', 'post'], label: 'Бесплатная доставка от 20 000 ₽' }
  ],
  delivery: [
    { id: 'courier', label: 'Курьер с примеркой', time: 'завтра', price: 400, address: true, text: 'Привезет до трех размеров, подождет 20 минут' },
    { id: 'pickup', label: 'Забрать в магазине', time: 'сегодня', price: 0, text: 'Отложим на сутки' },
    { id: 'post', label: 'Отправка по России', time: '2-6 дней', price: 600, address: true, text: 'СДЭК, примерка в пункте выдачи' }
  ],
  fitting: { title: 'Привезем три размера. Оставите один.', text: 'Меряйте дома, с вашими свитерами и у вашего зеркала. Не подошло ничего - платите только за дорогу курьера.' },
  faq: [
    ['Как понять, на какую погоду вещь?', 'У каждой вещи есть шкала: от какой до какой температуры в ней тепло, если вы просто идете по улице. Мерзнете сильнее других - сдвиньте шкалу градусов на пять.'],
    ['Не подошло. Что делать?', 'Вернуть или обменять можно 14 дней, если вещь не носили и бирка на месте.'],
    ['Когда платить?', 'После примерки: картой или наличными. При отправке по России - в пункте выдачи.'],
    ['Нет моего размера', 'Нажмите на него в карточке и напишите нам. Скажем, когда привезут.']
  ]
};
