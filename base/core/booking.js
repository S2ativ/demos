/** Запись: дни и время по графику. Это пожелание клиента, занятость сайт не знает и не обещает. */
const DAY = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'], MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const min = t => { const [h, m = 0] = String(t).split(':').map(Number); return h * 60 + m; };
const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const duration = m => [m >= 60 && `${Math.floor(m / 60)} ч`, m % 60 && `${m % 60} мин`].filter(Boolean).join(' ');

/** schedule: { пн: ['10:00', '20:00'], вс: null }; off - выходные мастера ['вт'], closed - праздники ['1 января'] */
export function days({ schedule, off = [], closed = [], count = 14, now = new Date(), lead = 60, length = 60 }) {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), wd = DAY[d.getDay()];
    const open = off.includes(wd) || closed.includes(`${d.getDate()} ${MON[d.getMonth()]}`) ? null : schedule[wd];
    const slots = open ? times({ open, from: i ? 0 : now.getHours() * 60 + now.getMinutes() + lead, length }) : [];
    return { date: d, id: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, wd, day: d.getDate(), month: MON[d.getMonth()], label: i === 0 ? 'сегодня' : i === 1 ? 'завтра' : `${wd}, ${d.getDate()} ${MON[d.getMonth()]}`, slots, closed: !slots.length };
  });
}
/** Время начала с шагом step, услуга длиной length должна закончиться до закрытия */
export function times({ open, from = 0, length = 60, step = 30 }) {
  const out = []; for (let t = min(open[0]); t + length <= min(open[1]); t += step) if (t >= from) out.push(hm(t));
  return out;
}
export const parts = slots => [['Утром', '00:00', '12:00'], ['Днем', '12:00', '17:00'], ['Вечером', '17:00', '24:00']]
  .map(([label, a, b]) => ({ label, slots: slots.filter(s => s >= a && s < b) })).filter(p => p.slots.length);

/** Кто из мастеров делает все выбранные услуги */
export const mastersFor = (masters, services) => masters.filter(m => services.every(s => !m.services || m.services.includes(s.id)));
