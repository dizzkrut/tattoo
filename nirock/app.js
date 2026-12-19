// Поведение сайта: дракон, работы, эскизы, запись. Данные общие с кабинетом (store.js).
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- Дракон ---------- */
liveDragon($('#beast'), {
  onCalm: () => { $('#hint').textContent = 'Приручён'; $('#hint').classList.add('done'); },
});

/* ---------- Работы ---------- */
const FIRST = 9;            // сколько работ видно сразу
let filter = 'all';
let opened = false;         // нажали «Показать ещё»
let shown = DATA.works;
let current = 0;

function renderWorks() {
  $('#filters').innerHTML = [{ id: 'all', name: 'Все' }, ...DATA.filters].map((f) =>
    `<button type="button" class="chip" data-f="${f.id}" aria-pressed="${f.id === filter}">${f.name}</button>`).join('');
  shown = DATA.works.filter((w) => filter === 'all' || w.group === filter);
  const cut = filter === 'all' && !opened;
  $('#grid').innerHTML = shown.slice(0, cut ? FIRST : undefined).map((w, i) => {
    const big = filter === 'all' && i === 0;
    return `<li${big ? ' class="big"' : ''}><button type="button" class="work" data-i="${i}">
      <img src="img/s/${w.img}.webp" srcset="img/s/${w.img}.webp 460w, img/${w.img}.webp 760w" sizes="${big ? '(max-width: 700px) 100vw, 50vw' : '(max-width: 700px) 50vw, 25vw'}" width="760" height="950" loading="lazy" alt="${esc(w.name)}"><span aria-hidden="true">${esc(w.name)}</span></button></li>`;
  }).join('');
  $('#more').innerHTML = cut ? `<button type="button" class="btn line">Показать ещё ${shown.length - FIRST}</button>` : '';
}
$('#filters').addEventListener('click', (e) => {
  const b = e.target.closest('[data-f]');
  if (!b) return;
  filter = b.dataset.f;
  renderWorks();
  $(`[data-f="${filter}"]`).focus({ preventScroll: true });
});
$('#more').addEventListener('click', (e) => {
  if (!e.target.closest('button')) return;
  opened = true;
  renderWorks();
  $(`[data-i="${FIRST}"]`).focus({ preventScroll: true });
});

const viewer = $('#viewer');
function showWork(i) {
  current = (i + shown.length) % shown.length;
  const w = shown[current];
  $('#vImg').src = `img/${w.img}.webp`;
  $('#vImg').alt = w.name;
  $('#vName').textContent = w.name;
  $('#vNote').textContent = w.note || '';
}
$('#grid').addEventListener('click', (e) => {
  const b = e.target.closest('.work');
  if (b) { showWork(+b.dataset.i); viewer.showModal(); }
});
viewer.addEventListener('click', (e) => {
  const act = e.target.closest('[data-v]')?.dataset.v;
  if (act === 'prev') showWork(current - 1);
  else if (act === 'next') showWork(current + 1);
  else if (act === 'close' || e.target === viewer) viewer.close();
  else if (act === 'like') {
    viewer.close();
    $('#idea').value = `В духе работы «${shown[current].name}»`;
    want('Новая работа');
  }
});
viewer.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') showWork(current - 1);
  if (e.key === 'ArrowRight') showWork(current + 1);
});
let swipeX = 0;
viewer.addEventListener('touchstart', (e) => { swipeX = e.touches[0].clientX; }, { passive: true });
viewer.addEventListener('touchend', (e) => {
  const d = e.changedTouches[0].clientX - swipeX;
  if (Math.abs(d) > 50) showWork(current + (d < 0 ? 1 : -1));
});

/* ---------- Запись ---------- */
const form = { what: DATA.what[0], zone: '', size: '', date: '', sketch: '' };
const now = new Date();
let view = { y: now.getFullYear(), m: now.getMonth() };
let sent = null;            // отправленная заявка
const LISTS = { what: DATA.what, zone: DATA.zones, size: DATA.sizes };
const isTattoo = () => !['Обучение', 'Место в студии'].includes(form.what);
const sketchOf = (id) => Store.get().sketches.find((s) => s.id === id);

function want(what, sketch = '') {
  Object.assign(form, { what, sketch });
  sent = null;
  renderForm();
  renderInks();
  $('#book').scrollIntoView();
}

function message() {
  const name = $('#name').value.trim();
  const idea = $('#idea').value.trim();
  const sketch = sketchOf(form.sketch);
  const rows = ['Здравствуйте, Николь!' + (name ? ` Меня зовут ${name}.` : ''), form.what + (sketch ? `: «${sketch.name}»` : '')];
  if (isTattoo()) {
    if (form.zone) rows.push(`Место: ${form.zone.toLowerCase()}`);
    if (form.size) rows.push(`Размер: ${form.size}`);
    if (form.date) rows.push(`Удобный день: ${nice(form.date)}`);
  }
  if (idea) rows.push(`Идея: ${idea}`);
  return rows.join('\n');
}

function renderSlip() {
  $('#slip').innerHTML = sent
    ? `<h3>Заявка готова</h3><pre>${esc(sent.text)}</pre><p>${sent.copied ? 'Текст скопирован. Вставьте его в Директ.' : 'Скопируйте этот текст и отправьте в Директ.'}</p>
       <a class="btn" href="admin.html#${sent.id}">Посмотреть, что видит Николь</a>
       <a class="btn line" href="https://ig.me/m/${DATA.ig}" target="_blank" rel="noopener">Открыть Директ</a>
       <button type="button" class="btn line" id="again">Новая заявка</button>`
    : `<h3>Ваша заявка</h3><pre>${esc(message())}</pre><button type="submit" class="btn">Отправить заявку</button>`;
}
function renderMonth() {
  const today = Store.today();
  $('#monthName').textContent = `${MONTHS[view.m]} ${view.y}`;
  $('#month').innerHTML = monthGrid(view.y, view.m, (date, d) => {
    const off = date <= today || Store.dayState(date) !== 'free';
    return `<button type="button" class="day" data-day="${date}" aria-label="${nice(date)}${off ? ', недоступно' : ''}" aria-pressed="${form.date === date}"${off ? ' disabled' : ''}>${d}</button>`;
  });
  $('[data-step="-1"]').disabled = view.y === now.getFullYear() && view.m === now.getMonth();
}
function renderForm() {
  for (const box of $$('[data-pick]')) {
    const key = box.dataset.pick;
    box.innerHTML = LISTS[key].filter((v) => v !== 'Место в студии' || Store.get().place).map((v) =>
      `<button type="button" class="chip" data-val="${v}" aria-pressed="${form[key] === v}">${v}</button>`).join('');
  }
  $('#tattooOnly').hidden = !isTattoo();
  renderMonth();
  renderSlip();
}
$('#form').addEventListener('click', (e) => {
  const chip = e.target.closest('[data-val]');
  const day = e.target.closest('[data-day]');
  const step = e.target.closest('[data-step]');
  if (e.target.id === 'again') {
    sent = null;
    Object.assign(form, { date: '', sketch: '' });
    $('#idea').value = '';
    renderForm();
  } else if (chip) {
    const key = chip.parentElement.dataset.pick;
    const val = chip.dataset.val;
    form[key] = form[key] === val && key !== 'what' ? '' : val;
    if (key === 'what' && val !== 'Свободный эскиз') { form.sketch = ''; renderInks(); }
    sent = null;
    renderForm();
    $(`[data-pick="${key}"] [data-val="${val}"]`).focus({ preventScroll: true });
  } else if (day) {
    const date = day.dataset.day;
    form.date = form.date === date ? '' : date;
    sent = null;
    renderMonth();
    renderSlip();
    $(`[data-day="${date}"]`).focus({ preventScroll: true });
  } else if (step) {
    const d = new Date(view.y, view.m + +step.dataset.step, 1);
    view = { y: d.getFullYear(), m: d.getMonth() };
    renderMonth();
  }
});
$('#form').addEventListener('input', () => {
  sent = null;
  if ($('#name').value.trim()) { $('#nameErr').textContent = ''; $('#name').removeAttribute('aria-invalid'); }
  renderSlip();
});
$('#form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (sent) return;
  const name = $('#name').value.trim();
  if (!name) {
    $('#nameErr').textContent = 'Напишите имя, чтобы Николь знала, как к вам обратиться';
    $('#name').setAttribute('aria-invalid', 'true');
    $('#name').focus();
    return;
  }
  const text = message();
  const id = Store.uid();
  const tattoo = isTattoo();
  sent = { id, text, copied: false };
  Store.update((s) => {
    s.requests.unshift({
      id, name, what: form.what, sketch: form.sketch, idea: $('#idea').value.trim(), status: 'new', created: Store.today(), time: '',
      zone: tattoo ? form.zone : '', size: tattoo ? form.size : '', date: tattoo ? form.date : '',
    });
    const sk = s.sketches.find((x) => x.id === form.sketch);
    if (sk) sk.state = 'hold';      // эскиз сразу уходит в бронь
  });
  sent.copied = await copyText(text);
  renderSlip();
  renderInks();
  $('#slip').scrollIntoView({ block: 'nearest' });
});

/* ---------- Эскизы и место в студии ---------- */
function renderInks() {
  $('#inkList').innerHTML = Store.get().sketches.filter((s) => s.state !== 'done').map((s) => {
    const on = form.sketch === s.id;
    const button = s.state === 'free'
      ? `<button type="button" class="chip" data-sk="${s.id}" aria-pressed="${on}">${on ? 'Выбран' : 'Забрать'}</button>`
      : '<button type="button" class="chip" disabled>В брони</button>';
    return `<li class="${s.state === 'free' ? '' : 'gone'}"><div class="pic"><img src="${esc(sketchSrc(s))}" loading="lazy" alt="Эскиз: ${esc(s.name)}"></div>
      <h3>${esc(s.name)}</h3><span>${esc(s.size || '')}</span>${button}</li>`;
  }).join('') || '<li>Все эскизы разобрали. Скоро будут новые.</li>';
}
$('#inkList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sk]');
  if (b) want('Свободный эскиз', b.dataset.sk);
});
for (const b of $$('[data-want]')) b.addEventListener('click', () => want(b.dataset.want));

// Всё, что зависит от кабинета. Вызывается и при изменениях в соседней вкладке
function renderShared() {
  const { place } = Store.get();
  $('#place').hidden = !place;
  if (!place && form.what === 'Место в студии') form.what = DATA.what[0];
  if (!sent && form.sketch && sketchOf(form.sketch)?.state !== 'free') form.sketch = '';
  if (!sent && form.date && Store.dayState(form.date) !== 'free') form.date = '';
  renderInks();
  renderForm();
}
renderWorks();
renderShared();
Store.onChange(renderShared);
