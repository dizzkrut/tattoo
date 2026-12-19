// Поведение сайта: язык, стена стикеров, работы, эскизы, маршрут, форма.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const params = new URLSearchParams(location.search);

/* ---------- Язык ---------- */
const readLang = () => { try { return localStorage.getItem('pruttsev-lang'); } catch { return null; } };
const guess = /^(ru|kk|uk|be|ky|uz)/i.test(navigator.language || 'ru') ? 'ru' : 'en';
let lang = ['ru', 'en'].find((l) => l === params.get('lang')) || readLang() || guess;
const L = (pair) => (Array.isArray(pair) ? pair[lang === 'en' ? 1 : 0] || pair[0] : pair);
const U = (key, vars = {}) => L(DATA.ui[key]).replace(/\{(\w+)\}/g, (_, k) => vars[k]);

// Откуда пришёл посетитель: метка из рекламной ссылки (?utm_source=...)
let source = params.get('utm_source') || '';
try {
  if (source) sessionStorage.setItem('pruttsev-src', source);
  else source = sessionStorage.getItem('pruttsev-src') || '';
} catch { /* без хранилища просто не запоминаем */ }
source = source.slice(0, 40) || 'site';

/* ---------- Что выбрано в форме ---------- */
const form = { what: 0, zone: -1, size: -1, city: 0, date: '', sketch: '', ref: '' };
const now = new Date();
let view = { y: now.getFullYear(), m: now.getMonth() };

/* ---------- Стена ---------- */
const wall = $('#wall');
const layer = $('#stickers');
const phone = matchMedia('(max-width: 640px)');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// x, y в процентах стены; w в vw; r в градусах. Второй набор для телефона.
const PLACES = {
  wide: [
    ['cartridge', 4, 34, 4.2, -14], ['anxiety', 6.5, 55, 9.5, -6], ['extinguisher', 69, 46, 8, 11],
    ['robot', 85, 49, 21, 7], ['machine', 67, 72, 13, -8], ['crown', 92, 14, 9, 9],
    ['van', 90, 80, 15, -4], ['mobile', 97.5, 36, 8, 4],
  ],
  slim: [
    ['machine', 25, 24, 38, -9], ['robot', 73, 23, 43, 8], ['extinguisher', 87, 54, 16, 10], ['crown', 48, 12, 15, -8],
  ],
};
const SLAPS = ['crown', 'cartridge', 'unicycle', 'tag', 'mobile', 'machine', 'van', 'anxiety', 'extinguisher', 'poet'];
let slapIndex = 0;
let topZ = 1;

function addSticker(html, x, y, w, r, delay = 0, cls = '') {
  const el = document.createElement('div');
  el.className = 'stk slap ' + cls;
  el.style.cssText = `--x:${x}%;--y:${y}%;--w:${w}vw;--r:${r}deg;--d:${delay}s;z-index:${++topZ}`;
  el.innerHTML = html;
  // по таймеру, а не по событию: в фоновой вкладке анимация стоит, и стикеры остались бы невидимыми
  setTimeout(() => el.classList.remove('slap'), delay * 1000 + 500);
  layer.append(el);
  while (layer.children.length > 45) layer.firstElementChild.remove();
  return el;
}
const picture = (name) => `<img src="img/st/${name}.webp" alt="" draggable="false">`;

function fillWall() {
  layer.innerHTML = '';
  PLACES[phone.matches ? 'slim' : 'wide'].forEach(([n, x, y, w, r], i) => addSticker(picture(n), x, y, w, r, calm ? 0 : 0.25 + i * 0.09));
}
phone.addEventListener('change', fillWall);
fillWall();

// Перетаскивание: запоминаем, где взяли стикер, и двигаем в процентах стены
let held = null;
layer.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.stk');
  if (!el) return;
  const box = wall.getBoundingClientRect();
  held = { el, box, dx: e.clientX - box.left - parseFloat(el.style.getPropertyValue('--x')) / 100 * box.width, dy: e.clientY - box.top - parseFloat(el.style.getPropertyValue('--y')) / 100 * box.height };
  el.setPointerCapture(e.pointerId);
  el.style.zIndex = ++topZ;
  el.classList.add('held');
});
layer.addEventListener('pointermove', (e) => {
  if (!held) return;
  held.el.style.setProperty('--x', (e.clientX - held.box.left - held.dx) / held.box.width * 100 + '%');
  held.el.style.setProperty('--y', (e.clientY - held.box.top - held.dy) / held.box.height * 100 + '%');
});
const drop = () => { if (held) { held.el.classList.remove('held'); held = null; } };
layer.addEventListener('pointerup', drop);
layer.addEventListener('pointercancel', drop);

// Нажатие на пустую стену лепит новый стикер
wall.addEventListener('click', (e) => {
  if (e.target.closest('.stk, a, button')) return;
  const box = wall.getBoundingClientRect();
  const name = SLAPS[slapIndex++ % SLAPS.length];
  addSticker(picture(name), (e.clientX - box.left) / box.width * 100, (e.clientY - box.top) / box.height * 100, phone.matches ? 24 : 10, Math.round(Math.random() * 36 - 18));
});

addEventListener('scroll', () => $('#top').classList.toggle('solid', scrollY > innerHeight * 0.6), { passive: true });

/* ---------- Работы и просмотр ---------- */
let filter = 'all';
let shown = DATA.works;
let current = 0;

function renderWorks() {
  $('#filters').innerHTML = [{ id: 'all', name: DATA.ui.all }, ...DATA.filters].map((f) =>
    `<button type="button" class="chip-btn" data-f="${f.id}" aria-pressed="${f.id === filter}">${esc(L(f.name))}</button>`).join('');
  shown = DATA.works.filter((w) => filter === 'all' || w.group === filter);
  $('#grid').innerHTML = shown.map((w, i) => `<li><button type="button" class="work" data-i="${i}" style="--r:${[-1.2, 0.8, -0.5, 1.3, 0.4][i % 5]}deg">
    <img src="img/s/${w.img}.webp" srcset="img/s/${w.img}.webp 460w, img/${w.img}.webp 760w" sizes="(max-width: 640px) 50vw, (max-width: 1000px) 33vw, 25vw" width="460" height="575" loading="lazy" alt="${esc(L(w.name))}">
    <span>${esc(L(w.name))}${w.note ? `<small>${esc(L(w.note))}</small>` : ''}</span></button></li>`).join('');
}
$('#filters').addEventListener('click', (e) => {
  const b = e.target.closest('[data-f]');
  if (!b) return;
  filter = b.dataset.f;
  renderWorks();
  $(`[data-f="${filter}"]`).focus({ preventScroll: true });
});

const viewer = $('#viewer');
function showWork(i) {
  current = (i + shown.length) % shown.length;
  const w = shown[current];
  $('#vImg').src = `img/${w.img}.webp`;
  $('#vImg').alt = L(w.name);
  $('#vName').textContent = L(w.name) + (w.note ? ` (${L(w.note)})` : '');
}
$('#grid').addEventListener('click', (e) => {
  const b = e.target.closest('.work');
  if (b) { showWork(+b.dataset.i); viewer.showModal(); }
});
viewer.addEventListener('click', (e) => {
  const act = e.target.closest('[data-v]')?.dataset.v;
  if (act === 'prev') showWork(current - 1);
  else if (act === 'next') showWork(current + 1);
  else if (act === 'close' || (!act && !e.target.closest('.v-box'))) viewer.close();
  else if (act === 'like') {
    form.ref = shown[current].img;
    viewer.close();
    renderForm();
    $('#book').scrollIntoView();
  }
});
viewer.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') showWork(current - 1);
  if (e.key === 'ArrowRight') showWork(current + 1);
});
let swipeX = null;
viewer.addEventListener('touchstart', (e) => { swipeX = e.touches[0].clientX; }, { passive: true });
viewer.addEventListener('touchend', (e) => {
  const d = e.changedTouches[0].clientX - swipeX;
  if (Math.abs(d) > 50) showWork(current + (d < 0 ? 1 : -1));
});

/* ---------- Эскизы ---------- */
function renderSketches() {
  const st = Store.get().sketches;
  if (st[form.sketch] && st[form.sketch] !== 'free') form.sketch = '';
  $('#skGrid').innerHTML = DATA.sketches.map((s, i) => {
    const state = st[s.id] || 'free';
    const on = form.sketch === s.id;
    const button = state === 'free'
      ? `<button type="button" class="chip-btn" data-sk="${s.id}" aria-pressed="${on}" aria-label="${esc(U('pick') + ': ' + L(s.name))}">${esc(U(on ? 'picked' : 'pick'))}</button>`
      : `<button type="button" class="chip-btn" disabled>${esc(U(state))}</button>`;
    return `<li class="sk${on ? ' on' : ''}${state !== 'free' ? ' gone' : ''}" style="--r:${[-4, 3, 6, -3, 2, -2][i % 6]}deg">
      <div class="sk-pic"><img src="img/st/${s.id}.webp" loading="lazy" alt="${esc(L(s.name))}"></div><strong>${esc(L(s.name))}</strong>${button}</li>`;
  }).join('');
}
$('#skGrid').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sk]');
  if (!b) return;
  form.sketch = form.sketch === b.dataset.sk ? '' : b.dataset.sk;
  form.what = form.sketch ? 1 : 0;
  renderSketches();
  renderForm();
  $(`[data-sk="${b.dataset.sk}"]`).focus({ preventScroll: true });
});

/* ---------- Маршрут и статус ---------- */
function renderTour() {
  const s = Store.get();
  const t = Store.today();
  const here = L(Store.cityOn(t));
  $('#status').textContent = `${U('now')}: ${here}, ${U(s.open ? 'open' : 'closed')}`;
  $('#status').classList.toggle('off', !s.open);
  $('#homeLine').textContent = U('homeLine', { city: here });
  $('#closedNote').textContent = s.open ? '' : U('closedNote');
  $('#stops').innerHTML = [...s.tour].sort((a, b) => a.from.localeCompare(b.from)).map((c) => {
    const st = c.to < t ? 'past' : c.from <= t ? 'here' : 'soon';
    return `<li class="stop ${st}"><b><i>${esc(L(c.city))}</i></b><time>${fmt(c.from)} – ${fmt(c.to)}</time><em>${esc(U(st))}</em></li>`;
  }).join('');
}
$('#invite').addEventListener('click', () => { form.city = 2; renderForm(); });

/* ---------- Форма ---------- */
function renderCalendar() {
  const first = view.y === now.getFullYear() && view.m === now.getMonth();
  const arrow = (d, path, off) => `<button type="button" data-step="${d}" aria-label="${esc(U(d < 0 ? 'prev' : 'next'))}"${off ? ' disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`;
  $('#cal').innerHTML = `<div class="cal-head">${arrow(-1, 'M15 4l-8 8 8 8', first)}<span>${U('months').split(',')[view.m]} ${view.y}</span>${arrow(1, 'M9 4l8 8-8 8')}</div>
    <div class="cal-grid">${U('days').split(',').map((d) => `<small>${d}</small>`).join('')}${monthGrid(view.y, view.m, (date, d) =>
      `<button type="button"${date > Store.today() && Store.dayState(date) !== 'free' ? ' class="taken"' : ''} data-date="${date}" aria-pressed="${form.date === date}"${date <= Store.today() || Store.dayState(date) !== 'free' ? ' disabled' : ''}>${d}</button>`)}</div>`;
  $('#calNote').textContent = form.date ? U('inCity', { city: L(Store.cityOn(form.date)) }) : L(DATA.t.fDateHint);
}
$('#cal').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.step) {
    const d = new Date(view.y, view.m + +b.dataset.step, 1);
    view = { y: d.getFullYear(), m: d.getMonth() };
  } else {
    form.date = form.date === b.dataset.date ? '' : b.dataset.date;
    if (form.date) {                                        // город подставляется по маршруту
      const i = DATA.form.city.findIndex((c) => c[0] === Store.cityOn(form.date)[0]);
      form.city = i < 0 ? 2 : i;
    }
  }
  const focus = b.dataset.step ? `[data-step="${b.dataset.step}"]` : `[data-date="${b.dataset.date}"]`;
  renderForm();
  $(focus, $('#cal'))?.focus({ preventScroll: true });
});

const findWork = (id) => DATA.works.find((w) => w.img === id);
const findSketch = (id) => DATA.sketches.find((s) => s.id === id);

function message() {
  const name = $('#name').value.trim() || `(${U('namePh')})`;
  const pick = (key) => (form[key] < 0 ? '' : L(DATA.form[key][form[key]]));
  const line = (label, value) => (value ? `${label}: ${value}` : '');
  return [
    U('mHi', { name }),
    line(L(DATA.t.fWhat), pick('what')),
    line(U('mSketch'), form.sketch && L(findSketch(form.sketch).name)),
    line(U('mRef'), form.ref && L(findWork(form.ref).name)),
    line(L(DATA.t.fZone), pick('zone')),
    line(L(DATA.t.fSize), pick('size')),
    line(L(DATA.t.fCity), pick('city')),
    line(L(DATA.t.fDate), form.date && `${fmt(form.date)}.${form.date.slice(0, 4)}`),
    line(L(DATA.t.fIdea), $('#idea').value.trim()),
    U('mFrom'),
  ].filter(Boolean).join('\n');
}

function renderForm() {
  $$('[data-opts]').forEach((box) => {
    const key = box.dataset.opts;
    box.innerHTML = DATA.form[key].map((o, i) =>
      `<label><input type="radio" name="${key}" value="${i}"${form[key] === i ? ' checked' : ''}><span class="o">${esc(L(o))}</span></label>`).join('');
  });
  renderCalendar();
  const chosen = [form.sketch && [`img/st/${form.sketch}.webp`, findSketch(form.sketch).name, 'sketch'], form.ref && [`img/s/${form.ref}.webp`, findWork(form.ref).name, 'ref']].filter(Boolean);
  $('#picked').hidden = !chosen.length;
  $('#picked').innerHTML = chosen.map(([src, name, key]) => `<img src="${src}" alt=""><span>${esc(L(name))}</span><button type="button" data-drop="${key}">${lang === 'en' ? 'Remove' : 'Убрать'}</button>`).join('');
  $('#msg').textContent = message();
}
$('#picked').addEventListener('click', (e) => {
  const key = e.target.dataset.drop;
  if (!key) return;
  form[key] = '';
  renderSketches();
  renderForm();
});
$('#form').addEventListener('change', (e) => {
  if (e.target.type === 'radio') form[e.target.name] = +e.target.value;
  $('#msg').textContent = message();
});
$('#form').addEventListener('input', () => {
  if ($('#name').value.trim()) { $('#nameErr').textContent = ''; $('#name').removeAttribute('aria-invalid'); }
  $('#msg').textContent = message();
});

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

// На телефоне чат открываем в этой же вкладке: новая осталась бы пустой (about:blank)
// после перехода в приложение. На компьютере сайт остаётся открытым, чат в новой вкладке.
const touch = matchMedia('(pointer: coarse)').matches;
function openChat(url) {
  if (touch) location.href = url;
  else window.open(url, '_blank', 'noopener');
}

$('#form').addEventListener('submit', (e) => {
  e.preventDefault();
  const via = e.submitter?.dataset.via || 'tg';
  const name = $('#name').value.trim();
  if (!name) {
    $('#nameErr').textContent = U('nameErr');
    $('#name').setAttribute('aria-invalid', 'true');
    $('#name').focus();
    return;
  }
  const text = message();
  const ru = (key) => (form[key] < 0 ? '' : DATA.form[key][form[key]][0]);   // в кабинет всегда пишем по-русски
  Store.update((s) => s.requests.unshift({
    id: Store.uid(), name, what: ru('what'), zone: ru('zone'), size: ru('size'), city: ru('city'),
    sketch: form.sketch, ref: form.ref, date: form.date, idea: $('#idea').value.trim(),
    source, via, status: 'new', created: Store.today(),
  }));
  // подписанный стикер прилипает к стене на первом экране
  addSticker(`<b>Hello</b><small>i’m</small><span class="who">${esc(name)}</span>`, phone.matches ? 50 : 46, phone.matches ? 42 : 55, phone.matches ? 42 : 14, -6, 0, 'hello');

  if (via === 'tg') {
    $('#doneNote').textContent = U('opened');
    openChat(`${DATA.telegram}?text=${encodeURIComponent(text)}`);
  } else {
    const url = via === 'wa' ? DATA.whatsapp : DATA.direct;
    const copying = copy(text).then((ok) => { $('#doneNote').textContent = ok ? U('copied') : text; });
    // на телефоне ждём, пока текст скопируется, иначе переход оборвёт копирование
    if (touch) copying.then(() => openChat(url));
    else openChat(url);
  }
});

/* ---------- Общая перерисовка ---------- */
function setLang(next) {
  lang = next;
  document.documentElement.lang = lang;
  $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === lang));
  $('#name').placeholder = U('namePh');
  $('#name').setAttribute('aria-label', L(DATA.t.fName));
  $('#idea').placeholder = U('ideaPh');
  $$('[data-v]').forEach((b) => { if (b.dataset.v === 'like') b.textContent = U('like'); else b.setAttribute('aria-label', U(b.dataset.v)); });
  renderWorks();
  renderSketches();
  renderTour();
  renderForm();
}
$$('[data-lang]').forEach((b) => b.addEventListener('click', () => {
  try { localStorage.setItem('pruttsev-lang', b.dataset.lang); } catch { /* не запомнится, но сработает */ }
  setLang(b.dataset.lang);
}));
Store.onChange(() => { renderSketches(); renderTour(); renderForm(); });
setLang(lang);
