// Поведение сайта: дракон, работы, эскизы, запись. Данные общие с кабинетом (store.js).
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- Дракон и линия от его хвоста ---------- */
const line = brushLine($('#top'), () => {
  const m = $('#top').getBoundingClientRect();
  const b = $('#beast').getBoundingClientRect();
  return { x: b.left - m.left + b.width * .961, y: b.top - m.top + b.height * .628 };
}, lineRoute);

// Путь линии мимо фото. Она прячется за снимками и показывается только там, где нет подписей:
// справа от подписи крупной работы и в пустом углу под левой маленькой
function lineRoute(section, wide) {
  const W = $('#top').getBoundingClientRect().width;
  const box = (el) => el.getBoundingClientRect();
  if (section.id === 'hero') return null;
  const h = box($('h2', section));
  const top = box(section).top, low = box(section).bottom;
  const list = $('.shots', section);
  if (section.id === 'book') {     // конец пути: линия подчёркивает «Записаться»
    return [[W * (wide ? .3 : .5), top + 20], [Math.min(W * .94, h.right + (wide ? 96 : 52)), h.top + h.height * .35], [h.right + (wide ? 44 : 8), h.bottom + (wide ? 22 : 10)], [h.right - h.width * .3, h.bottom + (wide ? 28 : 16)], [h.left, h.bottom + (wide ? 20 : 12)]];
  }
  if (!list) {
    // На телефоне линия идёт по правому краю, между разделами уходит влево. На компьютере держится между колонками
    if (!wide) return [[W * .55, top + 26], [W * .94, h.top + 30], [W * .965, h.top + (low - h.top) * .4], [W * .955, h.top + (low - h.top) * .7], [W * .94, low - 110], [W * .2, low - 14]];
    const mid = [];
    if (section.id === 'about') { const f = box($('.facts', section)); mid.push([W * .61, h.top + 40], [W * .6, f.top], [W * .5, low - 60]); }
    if (section.id === 'cover') for (const t of $$('.tale', section)) { const r = box(t); mid.push([W * .54, r.top + r.height * .1], [W * .5, r.top + r.height * .5], [W * .47, r.bottom + 10]); }
    if (section.id === 'inks') mid.push([W * .9, h.top + 40], [W * .975, h.bottom + 120], [W * .97, low - 120], [W * .6, low - 24]);
    if (section.id === 'studio') mid.push([W * .47, h.top], [W * .455, low - 160]);
    return mid;
  }
  const side = wide ? .56 : .955;
  const way = section.id === 'works'
    ? [[W * (wide ? .64 : .74), h.top + 10], [W * (wide ? .62 : .95), box($('.tabs', section)).top + 30]]
    : [[W * (wide ? .47 : .72), h.top - 20], [W * (wide ? .54 : .95), h.top + h.height * .7]];
  const step = !wide ? 3 : list.classList.contains('duo') ? 4 : 5;
  const shots = $$('.shot', list);
  for (let i = 0; i < shots.length; i += step) {
    const big = box($('img', shots[i])), text = box($('strong', shots[i]));
    way.push([big.right - big.width * .08, big.top + big.height * .25], [big.right - big.width * .14, big.top + big.height * .7], [W * side, text.top + 22]);
    const left = shots[i + step - (step === 5 ? 3 : 2)], next = shots[i + step - (step === 5 ? 2 : 1)];
    if (!left || !next) {      // последняя работа без пары: держимся правого края, мимо её подписи
      if (left && !wide) way.push([W * .965, box(left).bottom]);
      continue;
    }
    const pic = box($('img', next)), gap = box(left);
    way.push([pic.left + pic.width * .62, pic.top + pic.height * .3], [pic.left + pic.width * .2, Math.max(gap.bottom + 14, pic.bottom - pic.height * .1)], [gap.left + gap.width * .3, Math.max(gap.bottom, pic.bottom) + 16]);
  }
  const end = box(section).bottom;
  way.push([W * (wide ? .3 : .12), end - (wide ? 90 : 60)]);
  return way;
}
heroDragon($('#hero'), $('#beast'), {
  onDrawn: () => line.start(),
  onCalm: () => { $('#hint').textContent = 'Приручён'; $('#hint').classList.add('done'); },
});

/* ---------- Работы ---------- */
const FIRST = 7;            // сколько работ видно сразу
let filter = 'all';
let opened = false;         // нажали «Показать ещё»
let shown = [];             // что листаем в просмотре
let current = 0;
const MAIN = DATA.works.filter((w) => w.group !== 'anime');
const ANIME = DATA.works.filter((w) => w.group === 'anime');

const shot = (w) => `<li class="shot"><button type="button" data-work="${w.img}">
  <img class="fade" src="img/s/${w.img}.webp" srcset="img/s/${w.img}.webp 460w, img/${w.img}.webp 760w" sizes="(max-width: 700px) 100vw, 50vw" width="760" height="950" loading="lazy" alt="Татуировка: ${esc(w.name)}">
  <strong>${esc(w.name)}</strong>${w.note ? `<em>${esc(w.note)}</em>` : ''}</button></li>`;

function renderWorks() {
  $('#filters').innerHTML = [{ id: 'all', name: 'Все' }, ...DATA.filters].map((f) => (f.id === 'anime'
    ? `<a href="#anime">${f.name}</a>`
    : `<button type="button" data-f="${f.id}" aria-pressed="${f.id === filter}">${f.name}</button>`)).join('');
  const list = MAIN.filter((w) => filter === 'all' || w.group === filter);
  const cut = filter === 'all' && !opened;
  $('#grid').innerHTML = list.slice(0, cut ? FIRST : undefined).map(shot).join('');
  $('#more').innerHTML = cut ? `<button type="button" class="btn line">Показать ещё ${list.length - FIRST}</button>` : '';
}
$('#animeGrid').innerHTML = ANIME.map(shot).join('');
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
  $$('#grid button')[FIRST].focus({ preventScroll: true });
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
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-work]');
  if (!b) return;
  const group = b.closest('#animeGrid') ? ANIME : MAIN.filter((w) => filter === 'all' || w.group === filter);
  shown = group;
  showWork(group.findIndex((w) => w.img === b.dataset.work));
  viewer.showModal();
});
viewer.addEventListener('click', (e) => {
  const act = e.target.closest('[data-v]')?.dataset.v;
  if (act === 'prev') showWork(current - 1);
  else if (act === 'next') showWork(current + 1);
  else if (act === 'close' || e.target === viewer) viewer.close();
  else if (act === 'like') {
    viewer.close();
    // Понравившаяся работа сразу становится фото-примером в заявке
    const src = `img/s/${shown[current].img}.webp`;
    if (!form.photos.includes(src)) form.photos = [src, ...form.photos].slice(0, MAX_PHOTOS);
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

/* ---------- Шторка «было и стало» ---------- */
$('#swap input').addEventListener('input', (e) => $('#swap').style.setProperty('--x', `${e.target.value}%`));

/* ---------- Запись: три шага ---------- */
const MAX_PHOTOS = 3;
const DAYS_STEP = 8;        // сколько свободных дней показываем за раз
const form = { what: DATA.what[0], zone: '', size: '', date: '', sketch: '', photos: [] };
const LISTS = { what: DATA.what, zone: DATA.zones, size: DATA.sizes };
let step = 1;
let daysShown = DAYS_STEP;
let sent = null;            // номер отправленной заявки
const isTattoo = () => !['Обучение', 'Место в студии'].includes(form.what);
// Рисунки тушью красим в цвет текста, загруженные фото эскизов (на белом листе) переворачиваем в негатив
const inkPic = (s) => (s.src
  ? `<img src="${esc(s.src)}" loading="lazy" alt="Эскиз: ${esc(s.name)}">`
  : `<span class="tint" role="img" aria-label="Эскиз: ${esc(s.name)}" style="--ink-pic:url(${esc(sketchSrc(s))})"></span>`);
const sketchOf = (id) => Store.get().sketches.find((s) => s.id === id);

// Пришли из другого раздела: «Хочу перекрыть», «Забрать эскиз», «Хочу в таком духе»
function want(what, sketch = '') {
  Object.assign(form, { what, sketch });
  sent = null;
  step = 1;
  renderForm();
  renderInks();
  $('#book').scrollIntoView();
}

// Ближайшие дни, в которые у Николь свободно. Занятые просто не показываем
function freeDays(count) {
  const list = [];
  for (let i = 1; i < 120 && list.length < count; i++) if (Store.dayState(Store.shift(i)) === 'free') list.push(Store.shift(i));
  return list;
}
const weekday = (date) => WEEK[(new Date(`${date}T12:00`).getDay() + 6) % 7];

function renderPhotos() {
  const sketch = sketchOf(form.sketch);
  $('#photoLab').innerHTML = isTattoo()
    ? (sketch ? 'Эскиз уже приложен <small>можно добавить свои фото</small>' : `Что вам нравится <small>до ${MAX_PHOTOS} фото: тату, рисунок, кадр из аниме</small>`)
    : `${form.what === 'Обучение' ? 'Ваши рисунки' : 'Ваши работы'} <small>по желанию, до ${MAX_PHOTOS} фото</small>`;
  $('#pics').innerHTML = (sketch ? `<div class="ink">${inkPic(sketch)}</div>` : '')
    + form.photos.map((src, i) => `<div><img src="${esc(src)}" alt="Фото-пример ${i + 1}"><button type="button" data-drop="${i}" aria-label="Убрать фото ${i + 1}"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>`).join('');
  $('#drop').hidden = form.photos.length >= MAX_PHOTOS;
  $('#dropText').textContent = form.photos.length ? 'Добавить ещё фото' : 'Прикрепить фото';
}
function renderDays() {
  const list = freeDays(daysShown + 1);
  $('#days').innerHTML = list.slice(0, daysShown).map((d) =>
    `<button type="button" class="day" data-day="${d}" aria-pressed="${form.date === d}" aria-label="${weekday(d)}, ${nice(d)}"><small>${weekday(d)}</small><b>${+d.slice(8)}</b><small>${MONTHS_OF[+d.slice(5, 7) - 1].slice(0, 3)}</small></button>`).join('');
  $('#moreDays').hidden = list.length <= daysShown;
}
function renderForm() {
  $('#form').hidden = Boolean(sent);
  $('#done').hidden = !sent;
  if (sent) return;
  for (const box of $$('[data-pick]')) {
    const key = box.dataset.pick;
    box.innerHTML = LISTS[key].filter((v) => v !== 'Место в студии' || Store.get().place).map((v) =>
      `<button type="button" class="chip" data-val="${v}" aria-pressed="${form[key] === v}">${v}</button>`).join('');
  }
  for (const el of $$('#form [data-tattoo]')) el.hidden = !isTattoo();
  for (const el of $$('#form [data-step]')) el.hidden = +el.dataset.step !== step;
  $('#count').textContent = `Шаг ${step} из 3`;
  $('#lastTitle').textContent = isTattoo() ? 'День и имя' : 'Имя и связь';
  $('#back').hidden = step === 1;
  $('#next').textContent = step === 3 ? 'Отправить заявку' : 'Дальше';
  renderPhotos();
  renderDays();
}
function goStep(n) {
  step = n;
  renderForm();
  $('#count').scrollIntoView({ block: 'start' });
  $(`[data-step="${n}"] h3`).focus({ preventScroll: true });
}

// Проверка шага. Возвращает true, если всё заполнено, иначе показывает, чего не хватает
function check(n) {
  const errors = {
    1: { zoneErr: isTattoo() && !form.zone && 'Выберите место, хотя бы примерно' },
    2: { photoErr: isTattoo() && !form.photos.length && !form.sketch && 'Прикрепите хотя бы одно фото. Подойдёт и работа Николь: откройте её и нажмите «Хочу в таком духе»' },
    3: {
      dayErr: isTattoo() && !form.date && 'Выберите удобный день',
      nameErr: !$('#name').value.trim() && 'Напишите имя, чтобы Николь знала, как к вам обратиться',
      contactErr: !$('#contact').value.trim() && 'Напишите ник или телефон, чтобы Николь могла ответить',
    },
  }[n];
  for (const [id, text] of Object.entries(errors)) $(`#${id}`).textContent = text || '';
  for (const id of ['name', 'contact']) {
    if (n === 3 && errors[`${id}Err`]) $(`#${id}`).setAttribute('aria-invalid', 'true'); else $(`#${id}`).removeAttribute('aria-invalid');
  }
  const first = Object.keys(errors).find((id) => errors[id]);
  if (!first) return true;
  const target = $(`#${first}`).closest('fieldset');
  target.scrollIntoView({ block: 'center' });
  target.querySelector('input, button')?.focus({ preventScroll: true });
  return false;
}

$('#form').addEventListener('click', (e) => {
  const chip = e.target.closest('[data-val]');
  const day = e.target.closest('[data-day]');
  const drop = e.target.closest('[data-drop]');
  if (chip) {
    const key = chip.parentElement.dataset.pick;
    const val = chip.dataset.val;
    form[key] = form[key] === val && key !== 'what' ? '' : val;
    if (key === 'what' && val !== 'Свободный эскиз') { form.sketch = ''; renderInks(); }
    if (key === 'zone') $('#zoneErr').textContent = '';
    renderForm();
    $(`[data-pick="${key}"] [data-val="${val}"]`).focus({ preventScroll: true });
  } else if (day) {
    form.date = form.date === day.dataset.day ? '' : day.dataset.day;
    $('#dayErr').textContent = '';
    renderDays();
    $(`[data-day="${day.dataset.day}"]`).focus({ preventScroll: true });
  } else if (drop) {
    form.photos.splice(+drop.dataset.drop, 1);
    renderPhotos();
    $('#file').focus({ preventScroll: true });
  } else if (e.target.id === 'moreDays') {
    daysShown += DAYS_STEP;
    renderDays();
  } else if (e.target.id === 'back') goStep(step - 1);
});
$('#file').addEventListener('change', async (e) => {
  const files = [...e.target.files].slice(0, MAX_PHOTOS - form.photos.length);
  e.target.value = '';
  $('#photoErr').textContent = '';
  for (const file of files) {
    try { form.photos.push(await shrink(file, 900)); } catch { $('#photoErr').textContent = 'Не получилось открыть это фото. Попробуйте JPG или PNG'; }
  }
  renderPhotos();
});
for (const id of ['name', 'contact']) {
  $(`#${id}`).addEventListener('input', () => { $(`#${id}Err`).textContent = ''; $(`#${id}`).removeAttribute('aria-invalid'); });
}
$('#form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!check(step)) return;
  if (step < 3) { goStep(step + 1); return; }
  const id = Store.uid();
  const tattoo = isTattoo();
  const request = {
    id, name: $('#name').value.trim(), contact: $('#contact').value.trim(), what: form.what, sketch: form.sketch, photos: [...form.photos],
    idea: $('#idea').value.trim(), status: 'new', created: Store.today(), time: '',
    zone: tattoo ? form.zone : '', size: tattoo ? form.size : '', date: tattoo ? form.date : '',
  };
  const saved = Store.update((s) => {
    s.requests.unshift(request);
    const sk = s.sketches.find((x) => x.id === form.sketch);
    if (sk) sk.state = 'hold';      // эскиз сразу уходит в бронь
  });
  if (!saved) {                     // память браузера закончилась: заявку не теряем молча
    Store.update((s) => {
      s.requests = s.requests.filter((r) => r.id !== id);
      const sk = s.sketches.find((x) => x.id === form.sketch);
      if (sk) sk.state = 'free';
    });
    $('#contactErr').textContent = 'В демо закончилось место для фото. Уберите одно фото на шаге 2 и отправьте ещё раз';
    return;
  }
  sent = id;
  const rows = [['Что', request.what], ['Где', request.zone], ['Размер', request.size], ['День', request.date && `${weekday(request.date)}, ${nice(request.date)}`], ['Фото', request.photos.length || ''], ['Ответить', request.contact]].filter(([, v]) => v);
  $('#done').innerHTML = `<h3>Заявка у Николь</h3><p>${esc(request.name)}, спасибо! Всё, что вы указали, Николь видит в одной карточке.</p>
    <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <a class="btn" href="admin.html#${id}">Посмотреть, что видит Николь</a>
    <div class="row"><a class="go2" href="https://ig.me/m/${DATA.ig}" target="_blank" rel="noopener">Написать в Директ</a><button type="button" class="go2" id="again">Новая заявка</button></div>
    <p class="small">Это демо: заявка сохранилась только в этом браузере, настоящей Николь она не ушла.</p>`;
  renderForm();
  renderInks();
  $('#book').scrollIntoView();
  $('#done').focus({ preventScroll: true });
});
$('#done').addEventListener('click', (e) => {
  if (e.target.id !== 'again') return;
  Object.assign(form, { what: DATA.what[0], zone: '', size: '', date: '', sketch: '', photos: [] });
  $('#idea').value = '';
  daysShown = DAYS_STEP;
  want(form.what);
});

/* ---------- Эскизы и место в студии ---------- */
function renderInks() {
  $('#inkList').innerHTML = Store.get().sketches.filter((s) => s.state !== 'done').map((s) => {
    const on = form.sketch === s.id;
    const button = s.state === 'free'
      ? `<button type="button" class="chip" data-sk="${s.id}" aria-pressed="${on}">${on ? 'Выбран' : 'Забрать'}</button>`
      : '<button type="button" class="chip" disabled>В брони</button>';
    return `<li class="${s.state === 'free' ? '' : 'gone'}"><div class="pic">${inkPic(s)}</div>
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
