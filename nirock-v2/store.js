// Общее хранилище сайта и кабинета. В демо данные лежат в браузере (localStorage),
// в рабочей версии эти же функции будут обращаться к серверу.
const Store = (() => {
  const KEY = 'nirock-demo-2';   // свой ключ: старая и новая версия лежат на одном адресе
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const shift = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  const today = () => iso(new Date());
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // Начальное состояние: примеры из content.json, даты считаются от сегодняшнего дня
  const fresh = () => ({
    requests: DATA.samples.map(({ ago, dateIn, ...r }) => ({
      ...r, id: uid(), sample: true, created: shift(-ago), date: dateIn === undefined ? '' : shift(dateIn),
    })),
    days: { [shift(2)]: 'off', [shift(7)]: 'off', [shift(8)]: 'off' },
    sketches: DATA.sketches.map((s) => ({ ...s, state: 'free' })),
    shoots: DATA.shoots.map((s) => ({ ...s, id: uid(), sample: true })),
    masters: DATA.masters.map((m) => ({ ...m, id: uid() })),
    guests: DATA.guests.map((g) => ({ name: g.name, id: uid(), from: shift(g.fromIn), to: shift(g.toIn) })),
    memo: { ...DATA.memo },
    place: true,      // есть свободное место в студии
    told: {},         // какие напоминания уже отправлены
  });

  let state = null;
  const load = () => {
    try { state = JSON.parse(localStorage.getItem(KEY)); } catch { state = null; }
    if (!state || !Array.isArray(state.shoots)) state = fresh();
    return state;
  };
  const get = () => state || load();
  // Возвращает false, если память браузера закончилась
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } };
  const update = (fn) => { get(); fn(state); return save(); };
  const reset = () => { state = fresh(); save(); };
  // Изменения, сделанные в другой вкладке
  const onChange = (fn) => addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { load(); fn(); } });

  // free: свободно, busy: есть сеанс, off: выходной
  const dayState = (date) => {
    const s = get();
    if (s.requests.some((r) => r.status === 'booked' && r.date === date)) return 'busy';
    return s.days[date] || 'free';
  };
  get(); save();
  return { get, update, reset, onChange, iso, shift, today, dayState, uid };
})();

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MONTHS_OF = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WEEK = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const nice = (d) => (d ? `${+d.slice(8)} ${MONTHS_OF[+d.slice(5, 7) - 1]}` : '');
const sketchSrc = (s) => s.src || `img/ink/${s.id}.webp`;

// Сетка месяца: общая для записи на сайте и календаря в кабинете
function monthGrid(year, month, cell) {
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;   // неделя с понедельника
  const count = new Date(year, month + 1, 0).getDate();
  let html = WEEK.map((d) => `<small>${d}</small>`).join('') + '<i></i>'.repeat(lead);
  for (let d = 1; d <= count; d++) html += cell(Store.iso(new Date(year, month, d)), d);
  return html;
}

// Копирование текста. Если браузер не дал, возвращаем false и просим скопировать руками
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

// Уменьшаем фото перед сохранением: в память браузера помещается немного. Общая для сайта и кабинета
async function shrink(file, side = 700) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .8);
}
