// Общее хранилище сайта и кабинета. В демо данные лежат в браузере (localStorage),
// в рабочей версии эти же функции будут обращаться к серверу.
const Store = (() => {
  const KEY = 'pruttsev-demo-1';
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const shift = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // Начальное состояние берём из content.json
  const fresh = () => ({
    open: true,
    home: DATA.home,
    tour: DATA.tour.map((s) => ({ ...s, id: uid() })),
    sketches: {},                       // id эскиза -> free | hold | done
    days: {},                           // дата -> busy | off
    requests: DATA.samples.map(({ ago, dateIn, ...r }) => ({
      ...r, id: uid(), sample: true, created: shift(-ago), date: dateIn ? shift(dateIn) : '',
    })),
  });

  let state = null;
  const load = () => {
    try { state = JSON.parse(localStorage.getItem(KEY)); } catch { state = null; }
    if (!state || !Array.isArray(state.tour)) { state = fresh(); }
    return state;
  };
  const get = () => state || load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* приватный режим: работаем без сохранения */ } };
  const update = (fn) => { load(); fn(state); save(); };
  const reset = () => { state = fresh(); save(); };
  // Изменения из другой вкладки или из окна предпросмотра
  const onChange = (fn) => addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { load(); fn(); } });

  const stopOn = (date) => get().tour.find((s) => s.from <= date && date <= s.to);
  const cityOn = (date) => (stopOn(date) || { city: get().home }).city;
  // busy: день занят (вручную или записью), off: выходной
  const dayState = (date) => {
    const s = get();
    if (s.days[date]) return s.days[date];
    return s.requests.some((r) => r.status === 'booked' && r.date === date) ? 'busy' : 'free';
  };

  return { get, load, update, reset, onChange, iso, today, stopOn, cityOn, dayState, uid };
})();

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (d) => `${d.slice(8)}.${d.slice(5, 7)}`;

// Сетка месяца: общая для формы на сайте и календаря в кабинете
function monthGrid(year, month, cell) {
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;   // неделя с понедельника
  const count = new Date(year, month + 1, 0).getDate();
  let html = '<i></i>'.repeat(lead);
  for (let d = 1; d <= count; d++) html += cell(Store.iso(new Date(year, month, d)), d);
  return html;
}
