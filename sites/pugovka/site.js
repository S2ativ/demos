import { items, SIZES } from './items.js';
export { items };
const lamp = (label, photo, color, tone) => ({ label, photo, color, lamp: .5, sun: .6, go: 'Выбрать куртку', what: `цвет: ${label.toLowerCase()}` , ...(tone && { match: { tone } }) });

export const config = {
  id: 'pugovka', trial: true,                                    // пробный сайт: publish.mjs не пустит его в main
  title: 'Пуговка - куртки детям на рост 98-140',
  description: 'Детские пуховики и куртки. Отметьте рост ребенка, покажем, что будет впору и на вырост.',
  color: '#57331b',
  icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#ffc936"/><g fill="#1b1a38"><circle cx="11" cy="11" r="3"/><circle cx="21" cy="11" r="3"/><circle cx="11" cy="21" r="3"/><circle cx="21" cy="21" r="3"/></g></svg>',
  preload: ['fonts/display.woff2', 'fonts/text.woff2'],
  demo: 'Демо-версия, s2web, не официальный сайт',
  og: { photo: 'h-raspberry-d', dark: true },
  // Боевой сайт: впишите адрес, например 'https://site.ru/'. Пусто - демо. Номер счетчика Метрики и данные продавца в демо не попадают
  live: '', metrika: '', shop: { type: 'ClothingStore', city: 'Казань', hours: '', seller: '' },
  note: 'Цены, размеры и наличие примерные',
  name: 'пуговка',
  h1: 'Куртки, чтобы гулять до темноты', dark: true, tint: [.09, .07, .06],
  what: ['куртка', 'куртки', 'курток'],
  contacts: { whatsapp: '', telegram: '', phone: '', address: 'Детская, 8 (адрес примерный)', hours: 'Каждый день с 10 до 20', map: '' },

  sections: [{ id: 'winter', label: 'На мороз' }, { id: 'frost', label: 'На первый снег' }, { id: 'autumn', label: 'На осень' }],
  fields: {
    size: { label: 'Рост', kind: 'many', option: true, filter: true, order: SIZES },
    tone: { label: 'Цвет', kind: 'one', filter: true },
    cold: { label: 'Тепло', kind: 'one' },
    stuff: { label: 'Из чего', kind: 'one' }
  },
  optionHint: 'Размер - это рост. На вырост берите на 6 см больше.',

  start: 0, land: 1, alt: 'Детская куртка в свете лампы', scenesLabel: 'Цвет куртки', wake: .85,
  scenes: [lamp('Малиновый', 'h-raspberry', '#c8173f', 'Красный'), lamp('Шоколадный', 'h-mocha', '#8f675c', 'Коричневый'), lamp('Красный', 'h-red', '#b01f2c', 'Красный'), lamp('Бордовый', 'h-wine', '#5e2430', 'Красный')],
  facts: ['Казань', 'Курьер завтра', 'Обмен 30 дней, если вырос'],
  near: ['Курьер завтра, 300 ₽. От 10 000 ₽ бесплатно', 'Привезем два размера, оставите один', 'Обмен 30 дней, если вырос'],

  page: [
    { s: 'hero', kind: 'poster', control: 'swatch', text: 'Детям на рост от 98 до 140 см' },
    { s: 'idea', id: 'height', nav: 'Подобрать по росту' },
    { s: 'grid', kind: 'shelves', card: 'plain' },
    { s: 'picks', kind: 'looks', title: 'Собрали целиком', list: [{ photo: 'l-suede', text: 'Дубленка с рюкзаком' }, { photo: 'l-grey-fur', text: 'Шубка, юбка и сумка' }, { photo: 'l-red-set', text: 'Пуховик и шапка-мишка' }, { photo: 'l-fur', text: 'Черная шубка' }, { photo: 'l-beige-fur', text: 'Бежевая шубка' }] },
    { s: 'reviews' },
    { s: 'delivery', nav: 'Доставка', title: 'Привезем два размера', text: 'Дети растут быстрее, чем едет посылка. Померяйте оба, второй курьер заберет.' },
    { s: 'faq' },
    { s: 'contacts', title: 'Приходите вместе' },
    { s: 'foot' }
  ],
  texts: { choose: 'Сначала выберите рост', chosenOut: 'На этот рост сейчас нет. Напишем, когда привезут.', askItem: 'Спросить про эту куртку', inShop: 'на вешалках', sortedFor: 'Сначала {what}', alsoFits: 'Похожий {what}', cartEmptyText: 'Начните с роста, дальше останутся только подходящие.', nothingHintQ: 'Попробуйте короче: «мех», «красный».', nothingHint: 'На такой рост с этими условиями ничего нет. Уберите одно из них.', noStock: 'Разошлись' },
  reviews: { sample: true, list: [
    { text: 'Взяли 116 на рост 111. Рукав подвернули, на вторую зиму как раз.', name: 'Регина', what: 'Серая парка, 116' },
    { text: 'Сын сам застегивает кнопки. Для садика это главное.', name: 'Марат', what: 'Красный пуховик, 104' },
    { text: 'Привезли два размера, один вернули сразу курьеру. Удобно.', name: 'Света', what: 'Синий пуховик, 122' }] },
  promos: [{ type: 'nth', n: 2, percent: 10, label: 'Вторая куртка на 10% дешевле' }, { type: 'free-delivery', from: 10000, ways: ['courier'], label: 'Бесплатная доставка от 10 000 ₽' }],
  delivery: [
    { id: 'courier', label: 'Курьер', time: 'завтра', price: 300, address: true, text: 'Два размера на выбор, подождет 15 минут' },
    { id: 'pickup', label: 'Забрать в магазине', time: 'сегодня', price: 0, text: 'Отложим до вечера' },
    { id: 'post', label: 'По России', time: '3-7 дней', price: 450, address: true, text: 'До пункта выдачи' }
  ],
  faq: [
    ['Какой размер взять?', 'Измерьте рост у стены без обуви и прибавьте 6 см. Рост 110 - берите 116, хватит на всю зиму.'],
    ['Можно стирать дома?', 'Да, при 30 градусах с двумя теннисными мячами. Мех перед стиркой отстегните.'],
    ['Вырос за месяц', 'Обменяем на размер больше в течение 30 дней, если бирка на месте.']
  ]
};
