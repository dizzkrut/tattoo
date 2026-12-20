// Общее хранилище сайта и кабинета. В демо данные лежат в браузере (localStorage),
// в рабочей версии эти же функции будут обращаться к серверу.
const Store = (() => {
  const KEY = 'sonyash-demo-2';
  const DAYS = 28;                       // на сколько дней вперёд открыта запись
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const add = (date, n) => { const d = new Date(`${date}T12:00`); d.setDate(d.getDate() + n); return iso(d); };
  const today = () => iso(new Date());
  const shift = (n) => add(today(), n);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const items = (ids) => ids.map((id) => ({ id, look: DATA.points[id]?.looks[0] }));

  // Начальное состояние: примеры из content.json, даты считаются от сегодняшнего дня
  function fresh() {
    const s = { prices: {}, closed: {}, visits: [], clients: [], told: {}, sketchFree: true, checkDays: 14 };
    for (const [id, p] of Object.entries(DATA.prices)) s.prices[id] = p.price;
    for (let i = 0; i < DAYS; i++) {
      const date = shift(i);
      const monday = new Date(`${date}T12:00`).getDay() === 1;
      DATA.times.forEach((t, j) => { if (monday || (i * 7 + j * 3) % 4 === 0) s.closed[`${date} ${t}`] = true; });
    }
    for (const { day, ago, now, later, ...v } of DATA.samples) {
      s.visits.push({ ...v, id: uid(), now: items(now), later: items(later), date: shift(day), created: shift(-ago), sample: true });
    }
    // Клиенты появляются из принятых записей, от старых к новым
    [...s.visits].sort((a, b) => a.date.localeCompare(b.date)).forEach((v) => {
      if (v.status === 'done') finish(s, v);
      if (v.status === 'booked') join(s, v);
    });
    return s;
  }

  // Находит клиента по контакту или заводит нового, добавляет ему планы из записи
  function join(s, v) {
    let c = s.clients.find((x) => x.contact.toLowerCase() === v.contact.toLowerCase());
    if (!c) {
      c = { id: uid(), name: v.name, contact: v.contact, note: v.kind === 'pierce' ? v.note : '', done: [], plan: [], sample: v.sample };
      s.clients.push(c);
    }
    for (const it of v.later) if (![...c.done, ...c.plan].some((x) => x.id === it.id)) c.plan.push(it);
    v.client = c.id;
    return c;
  }
  // Визит прошёл: проколы переезжают из планов в готовые
  function finish(s, v) {
    const c = join(s, v);
    for (const it of v.now) {
      c.plan = c.plan.filter((x) => x.id !== it.id);
      if (!c.done.some((x) => x.id === it.id)) c.done.push({ ...it, date: v.date });
    }
    v.status = 'done';
  }

  let state = null;
  const load = () => {
    try { state = JSON.parse(localStorage.getItem(KEY)); } catch { state = null; }
    if (!state || !Array.isArray(state.visits) || !state.prices) state = fresh();
    return state;
  };
  const get = () => state || load();
  // Возвращает false, если браузер не дал записать
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } };
  const update = (fn) => { get(); fn(state); return save(); };
  const reset = () => { state = fresh(); save(); };
  // Изменения, сделанные в другой вкладке
  const onChange = (fn) => addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { load(); fn(); } });

  const visitAt = (date, time) => get().visits.find((v) => v.date === date && v.time === time && v.status !== 'declined');
  const past = (date, time) => new Date(`${date}T${time}`) <= new Date();
  const freeTimes = (date) => DATA.times.filter((t) => !past(date, t) && !get().closed[`${date} ${t}`] && !visitAt(date, t));
  const price = (id) => get().prices[id] ?? DATA.prices[id].price;

  get();
  save();
  return { DAYS, get, update, reset, onChange, add, shift, today, uid, join, finish, visitAt, past, freeTimes, price };
})();

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')}\u00a0₸`;
const priceText = (id) => {
  const n = Store.price(id);
  return n ? (DATA.prices[id].from ? 'от\u00a0' : '') + money(n) : 'бесплатно';
};
const plural = (n, one, few, many) => {
  const m = n % 100;
  const k = n % 10;
  if (m > 10 && m < 20) return many;
  return k === 1 ? one : k > 1 && k < 5 ? few : many;
};
const MONTHS_OF = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WEEK = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const weekday = (d) => WEEK[new Date(`${d}T12:00`).getDay()];
const nice = (d) => `${+d.slice(8)} ${MONTHS_OF[+d.slice(5, 7) - 1]}`;
const KINDS = { pierce: 'Пирсинг', tattoo: 'Тату', care: 'Осмотр и уход' };

// Описание прокола по id: и для точек уха, и для остальных
const pierceOf = (id) => DATA.points[id] || DATA.others.find((o) => o.id === id);
// «мочка, первый» в перечислении читается плохо, поэтому номер мочки убираем, а одинаковые складываем
const names = (list) => {
  const count = new Map();
  for (const i of list) {
    const n = pierceOf(i.id).name.split(',')[0].toLowerCase();
    count.set(n, (count.get(n) || 0) + 1);
  }
  return [...count].map(([n, k]) => (k > 1 ? `${n} (${k})` : n)).join(', ');
};
const sumOf = (list, withBase) => list.reduce((s, i) => {
  const p = pierceOf(i.id);
  return s + Store.price(p.row) + (withBase ? Store.price(p.base) * (p.times || 1) : 0);
}, 0);

// Копирование текста. Если браузер не дал, возвращаем false и просим скопировать руками
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* пробуем старый способ ниже */ }
  const box = document.createElement('textarea');
  const back = document.activeElement;
  box.value = text;
  box.readOnly = true;
  box.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px';
  (document.querySelector('dialog[open]') || document.body).append(box);
  box.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  box.remove();
  back?.focus({ preventScroll: true });
  return ok;
}
