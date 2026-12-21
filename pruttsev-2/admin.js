// Кабинет мастера (демо). Все изменения идут через Store, сайт подхватывает их сразу.
const $ = (s, r = document) => r.querySelector(s);
const panel = $('#panel');
const TABS = { requests: 'Заявки', calendar: 'Календарь', tour: 'Маршрут', sketches: 'Эскизы', ads: 'Реклама' };
const STATUS = { new: 'Новые', talk: 'Обсуждаем', booked: 'Записаны', done: 'Готово' };
const SOURCES = { reels: 'Reels', instagram: 'Шапка профиля', reklama: 'Реклама', site: 'Без метки' };
const MONTHS = DATA.ui.months[0].split(',');
const now = new Date();
let tab = 'requests';
let view = { y: now.getFullYear(), m: now.getMonth() };
let label = '';

const options = (list, value) => Object.entries(list).map(([k, v]) => `<option value="${k}"${k === value ? ' selected' : ''}>${v}</option>`).join('');
const sourceName = (s) => SOURCES[s] || s;

/* ---------- Заявки ---------- */
function card(r) {
  const img = r.sketch ? `img/st/${r.sketch}.webp` : r.ref ? `img/s/${r.ref}.webp` : '';
  return `<article class="req" data-id="${r.id}">
    <header><small>Hello, i’m</small><b>${esc(r.name)}</b></header>
    <div class="row">${img ? `<img src="${esc(img)}" alt="">` : ''}<dl><dd>${[r.what, r.zone, r.size, r.city].filter(Boolean).map(esc).join('<br>')}</dd></dl></div>
    ${r.idea ? `<p class="idea">«${esc(r.idea)}»</p>` : ''}
    <p class="meta">${fmt(r.created)}, ${esc(sourceName(r.source))}${r.sample ? ', пример' : ''}</p>
    <label>Статус<select data-set="status">${options(STATUS, r.status)}</select></label>
    <label>День сеанса<input type="date" data-set="date" value="${esc(r.date)}"></label>
  </article>`;
}
function requests() {
  const list = Store.get().requests;
  return `<h2>Заявки</h2><p class="lead">Сюда попадают все заявки из формы на сайте, в какой бы мессенджер клиент их ни отправил. Поставьте статус «Записаны» и день, и дата закроется в календаре.</p>
    <div class="cols">${Object.entries(STATUS).map(([k, name]) => {
      const items = list.filter((r) => r.status === k);
      return `<section><h3>${name}: ${items.length}</h3>${items.map(card).join('') || '<p class="empty">Пусто</p>'}</section>`;
    }).join('')}</div>`;
}

/* ---------- Календарь ---------- */
const DAY = { free: '', busy: 'занято', off: 'выходной' };
function calendar() {
  const s = Store.get();
  const t = Store.today();
  return `<h2>Календарь</h2><p class="lead">Нажмите на день: свободно, занято, выходной. Закрытые дни клиент на сайте выбрать не сможет.</p>
    <div class="cal-head">
      <button type="button" class="sq" data-step="-1" aria-label="Предыдущий месяц"><svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></svg></button>
      <b>${MONTHS[view.m]} ${view.y}</b>
      <button type="button" class="sq" data-step="1" aria-label="Следующий месяц"><svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8"/></svg></button>
    </div>
    <div class="month">${DATA.ui.days[0].split(',').map((d) => `<small>${d}</small>`).join('')}${monthGrid(view.y, view.m, (date, d) => {
      const st = Store.dayState(date);
      const who = s.requests.filter((r) => r.status === 'booked' && r.date === date).map((r) => r.name).join(', ');
      return `<button type="button" class="day ${st}${date === t ? ' today' : ''}" data-day="${date}"${date < t ? ' disabled' : ''}><b>${d}</b><span>${esc(who || DAY[st])}</span><span class="tag">${esc(Store.cityOn(date)[0])}</span></button>`;
    })}</div>`;
}

/* ---------- Маршрут ---------- */
function tour() {
  const s = Store.get();
  const rows = [...s.tour].sort((a, b) => b.from.localeCompare(a.from));
  return `<h2>Маршрут</h2><p class="lead">Добавьте город и даты, и они появятся на сайте, в календаре и в форме записи. Между поездками сайт показывает «Сейчас: ${esc(s.home[0])}».</p>
    <label class="switch"><input type="checkbox" id="open"${s.open ? ' checked' : ''}> Запись открыта</label>
    <p style="margin-bottom:18px"><button type="button" class="btn" id="addStop">Добавить город</button></p>
    ${rows.map((c) => `<div class="stop" data-stop="${c.id}">
      <label>Город<input type="text" data-k="ru" maxlength="30" value="${esc(c.city[0])}"></label>
      <label>По-английски<input type="text" data-k="en" maxlength="30" value="${esc(c.city[1])}"></label>
      <label>С<input type="date" data-k="from" value="${c.from}"></label>
      <label>По<input type="date" data-k="to" value="${c.to}"></label>
      <button type="button" class="sq" data-del aria-label="Убрать город ${esc(c.city[0])}"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></svg></button>
    </div>`).join('')}`;
}

/* ---------- Эскизы ---------- */
function sketches() {
  const st = Store.get().sketches;
  return `<h2>Эскизы</h2><p class="lead">Забили или забронировали эскиз? Поменяйте статус, и на сайте его больше нельзя будет выбрать.</p>
    <div class="sks">${DATA.sketches.map((s) => `<div class="skc"><img src="img/st/${s.id}.webp" alt=""><strong>${esc(s.name[0])}</strong>
      <select data-sk="${s.id}" aria-label="Статус: ${esc(s.name[0])}">${options({ free: 'Свободен', hold: 'Забронирован', done: 'Уже забит' }, st[s.id] || 'free')}</select></div>`).join('')}</div>`;
}

/* ---------- Реклама ---------- */
const adLink = () => {
  const clean = label.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  const url = new URL('index.html', location.href);
  url.searchParams.set('utm_source', clean || 'reels');
  return decodeURI(url.href);
};
function ads() {
  const count = {};
  Store.get().requests.forEach((r) => { (count[r.source] ||= { all: 0, won: 0 }).all++; if (r.status === 'booked' || r.status === 'done') count[r.source].won++; });
  const rows = Object.entries(count).sort((a, b) => b[1].all - a[1].all);
  const max = Math.max(1, ...rows.map(([, c]) => c.all));
  return `<h2>Реклама</h2><p class="lead">Видно, какая реклама приводит людей, а какая только тратит бюджет. Для каждого объявления делаете свою ссылку, дальше сайт считает сам.</p>
    <div class="src">${rows.map(([s, c]) => `<span>${esc(sourceName(s))}</span><i style="width:${c.all / max * 100}%"></i><b>${c.all} / ${c.won}</b>`).join('') || '<span>Заявок пока нет</span>'}</div>
    <p class="lead">Справа: сколько заявок пришло и сколько из них записались. Сейчас в расчёте есть заявки-примеры.</p>
    <div class="maker"><label for="adName"><b>Ссылка для нового объявления</b></label>
      <div class="line"><input type="text" id="adName" placeholder="Например: рилс огнетушитель" maxlength="40" value="${esc(label)}"><button type="button" class="btn" id="copyLink">Скопировать</button></div>
      <output id="adLink">${esc(adLink())}</output><p role="status" id="copied"></p></div>`;
}

/* ---------- Отрисовка ---------- */
const VIEWS = { requests, calendar, tour, sketches, ads };
function render() {
  const fresh = Store.get().requests.filter((r) => r.status === 'new').length;
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, v]) =>
    `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === tab}">${v}${k === 'requests' && fresh ? `<span class="count">${fresh}</span>` : ''}</button>`).join('');
  panel.innerHTML = VIEWS[tab]();
}
const change = (fn) => { Store.update(fn); render(); };

$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  tab = b.dataset.tab;
  render();
  $(`[data-tab="${tab}"]`).focus();
});

panel.addEventListener('change', (e) => {
  const el = e.target;
  const req = el.closest('.req');
  const stop = el.closest('[data-stop]');
  if (req && el.dataset.set) {
    change((s) => { s.requests.find((r) => r.id === req.dataset.id)[el.dataset.set] = el.value; });
  } else if (el.id === 'open') {
    change((s) => { s.open = el.checked; });
  } else if (stop) {
    change((s) => {
      const c = s.tour.find((x) => x.id === stop.dataset.stop);
      const k = el.dataset.k;
      if (k === 'ru' || k === 'en') c.city[k === 'ru' ? 0 : 1] = el.value.trim() || c.city[k === 'ru' ? 0 : 1];
      else if (el.value) c[k] = el.value;
      // новый город: английское название берём из прошлых поездок, иначе оставляем как написано
      if (k === 'ru' && c.city[1] === 'New city') c.city[1] = (s.tour.find((x) => x !== c && x.city[0] === c.city[0]) || { city: ['', c.city[0]] }).city[1];
      if (c.to < c.from) c.to = c.from;      // конец не раньше начала
    });
  } else if (el.dataset.sk) {
    change((s) => { s.sketches[el.dataset.sk] = el.value; });
  }
});

panel.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.step) {
    const d = new Date(view.y, view.m + +b.dataset.step, 1);
    view = { y: d.getFullYear(), m: d.getMonth() };
    render();
  } else if (b.dataset.day) {
    const next = { free: 'busy', busy: 'off', off: 'free' }[Store.dayState(b.dataset.day)];
    change((s) => { if (next === 'free') delete s.days[b.dataset.day]; else s.days[b.dataset.day] = next; });
    $(`[data-day="${b.dataset.day}"]`).focus();
  } else if (b.id === 'addStop') {
    const from = Store.today();
    change((s) => s.tour.push({ id: Store.uid(), city: ['Новый город', 'New city'], country: '', from, to: from }));
  } else if ('del' in b.dataset) {
    const id = b.closest('[data-stop]').dataset.stop;
    change((s) => { s.tour = s.tour.filter((c) => c.id !== id); });
  } else if (b.id === 'copyLink') {
    try { await navigator.clipboard.writeText(adLink()); $('#copied').textContent = 'Скопировано'; } catch { $('#copied').textContent = 'Не получилось скопировать, выделите ссылку вручную'; }
  }
});
panel.addEventListener('input', (e) => {
  if (e.target.id === 'adName') { label = e.target.value; $('#adLink').textContent = adLink(); }
});

$('#reset').addEventListener('click', () => { if (confirm('Вернуть демо к начальному виду? Ваши тестовые заявки пропадут.')) { Store.reset(); render(); } });
document.querySelector('.jump').addEventListener('click', (e) => {
  const id = e.target.dataset.go;
  if (!id) return;
  // прокручиваем только сам предпросмотр, без страницы кабинета
  const site = $('#site').contentWindow;
  const y = site.document.getElementById(id).getBoundingClientRect().top + site.scrollY - 58;
  site.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
});
Store.onChange(render);
Store.update(() => {});   // сохранить начальное состояние, чтобы сайт и кабинет видели одно и то же
render();
