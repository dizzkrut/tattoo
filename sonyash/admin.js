// Кабинет: заявки, окошки, клиенты с картой уха, прайс
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const main = $('#main');
const box = $('#box');
$('#defs').innerHTML = Jewels.DEFS;

let tab = 'today';
let week = 0;
let person = '';
let query = '';

const byTime = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);
const visitsOf = (status) => Store.get().visits.filter((v) => v.status === status).sort(byTime);
const visit = (id) => Store.get().visits.find((v) => v.id === id);
const client = (id) => Store.get().clients.find((c) => c.id === id);
const what = (v) => (v.kind === 'pierce' ? names(v.now) : KINDS[v.kind]);
const when = (v) => `${v.date === Store.today() ? 'сегодня' : v.date === Store.shift(1) ? 'завтра' : `${weekday(v.date)}, ${nice(v.date)}`} в ${v.time}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const example = (x) => (x.sample ? ' <span class="tag">пример</span>' : '');

let toastTimer;
function toast(text) {
  $('#toast').textContent = text;
  $('#toast').classList.remove('off');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.add('off'), 2600);
}
function change(fn, text) {
  const ok = Store.update(fn);
  draw();
  toast(ok ? text : 'Браузер не дал сохранить изменения');
}

// Картинка к заявке: ухо с проколами, фото похожей работы или украшение
function picture(v) {
  if (v.kind === 'tattoo') return '<img class="photo" src="img/s/lily.webp" alt="">';
  if (v.kind === 'care') return Jewels.earMap([]);
  const all = [...v.now, ...v.later];
  if (all.some((i) => DATA.points[i.id])) return Jewels.earMap(v.now, v.later);
  const photo = v.now.map((i) => pierceOf(i.id).img).find(Boolean);
  return photo ? `<img class="photo" src="img/s/${photo}.webp" alt="">` : `<div class="earmap">${Jewels.solo(pierceOf(v.now[0].id).look)}</div>`;
}

// ---------- Кому написать ----------
function reminders() {
  const s = Store.get();
  const list = [];
  for (const v of s.visits) {
    if (v.status === 'booked' && v.date === Store.shift(1)) {
      list.push({ key: `near-${v.id}`, title: `${v.name}: напомнить про запись`, sub: `${cap(when(v))}, ${what(v)}`,
        text: `${v.name}, здравствуйте! Напоминаю, что жду вас завтра в ${v.time}. Если планы изменились, напишите мне, пожалуйста.` });
    }
    if (v.status === 'done' && v.kind === 'pierce' && Store.add(v.date, s.checkDays) <= Store.today() && Store.add(v.date, s.checkDays + 14) >= Store.today()) {
      list.push({ key: `check-${v.id}`, title: `${v.name}: позвать на осмотр`, sub: `${cap(names(v.now))}, прокол ${nice(v.date)}`,
        text: `${v.name}, здравствуйте! Пора показать мне, как заживает: ${names(v.now)}. Осмотр обязательный и бесплатный. Когда вам удобно зайти?` });
    }
  }
  return list.filter((r) => !s.told[r.key]);
}

// ---------- Разделы ----------
const pages = {
  today() {
    const fresh = visitsOf('new');
    const now = visitsOf('booked').filter((v) => v.date <= Store.today());
    const next = visitsOf('booked').filter((v) => v.date > Store.today());
    const write = reminders();
    const line = (v, acts) => `<li><time>${v.time}</time><div><b>${esc(v.name)}</b>${example(v)}<br>${esc(cap(what(v)))}${v.kind === 'pierce' ? `, ${money(sumOf(v.now, v.base))}` : ''}${v.note ? `<br><span class="soft">${esc(v.note)}</span>` : ''}</div><div class="acts">${acts}</div></li>`;
    return `<div class="head"><h1>${cap(WEEK_FULL[new Date().getDay()])}, ${nice(Store.today())}</h1><button type="button" class="btn" data-do="add">Записать клиента</button></div>
      <h2>Новые заявки</h2>
      ${fresh.length ? `<div class="new">${fresh.map((v) => `<article class="ask" data-id="${v.id}">${picture(v)}<div>
        <h3>${esc(v.name)}${example(v)}</h3><p>${esc(cap(when(v)))}</p><p class="what">${esc(cap(what(v)))}</p>
        ${v.kind === 'pierce' ? `<p>${money(sumOf(v.now, v.base))}${v.base ? ' с украшениями' : ', украшения отдельно'}</p>` : ''}
        ${v.later.length ? `<p class="soft">Потом хочет: ${esc(names(v.later))}</p>` : ''}
        ${v.ask ? '<p><span class="tag">есть вопрос по здоровью</span></p>' : ''}
        ${v.note ? `<p class="soft">${esc(v.note)}</p>` : ''}<p class="soft small">${esc(v.contact)}</p></div>
        <div class="acts"><button type="button" class="btn" data-do="accept">Подтвердить</button><button type="button" class="btn line" data-do="move">Другое время</button><button type="button" class="link" data-do="decline">Отказать</button></div></article>`).join('')}</div>`
        : '<p class="empty">Новых заявок нет. Когда кто-то запишется на сайте, заявка появится здесь.</p>'}
      <h2>Сегодня у вас</h2>
      ${now.length ? `<ul class="day">${now.map((v) => line(v, '<button type="button" class="btn line" data-do="done">Готово</button><button type="button" class="link" data-do="cancel">Не придёт</button>').replace('<li>', `<li data-id="${v.id}">`)).join('')}</ul>` : '<p class="empty">На сегодня записей нет.</p>'}
      ${next.length ? `<h2>Дальше</h2><ul class="day">${next.map((v) => line(v, `<span class="soft">${weekday(v.date)}, ${nice(v.date)}</span><button type="button" class="link" data-do="move">Перенести</button>`).replace('<li>', `<li data-id="${v.id}">`)).join('')}</ul>` : ''}
      <h2>Кому написать</h2>
      ${write.length ? `<ul class="day">${write.map((r) => `<li data-key="${r.key}"><time aria-hidden="true">✎</time><div><b>${esc(r.title)}</b><br><span class="soft">${esc(r.sub)}</span></div><div class="acts"><button type="button" class="btn line" data-do="tell">Взять текст</button></div></li>`).join('')}</ul>` : '<p class="empty">Всем написали. Напоминания об осмотре и о завтрашних записях появятся сами.</p>'}`;
  },

  slots() {
    const days = Array.from({ length: 7 }, (_, i) => Store.shift(week * 7 + i));
    const s = Store.get();
    const cell = (d, t) => {
      const v = Store.visitAt(d, t);
      const key = `${d} ${t}`;
      if (v) return `<button type="button" class="slot ${v.status === 'new' ? 'fresh' : 'busy'}" data-visit="${v.id}"><b>${t}</b><span>${esc(v.name)}</span></button>`;
      if (Store.past(d, t)) return `<button type="button" class="slot off" disabled><b>${t}</b><span>прошло</span></button>`;
      return `<button type="button" class="slot ${s.closed[key] ? 'off' : ''}" data-slot="${key}" aria-pressed="${!s.closed[key]}"><b>${t}</b><span>${s.closed[key] ? 'закрыто' : 'свободно'}</span></button>`;
    };
    return `<div class="head"><h1>Окошки</h1><div class="weeks"><button type="button" class="btn line" data-week="-1" aria-label="Раньше" ${week ? '' : 'disabled'}>‹</button><span>${nice(days[0])} – ${nice(days[6])}</span><button type="button" class="btn line" data-week="1" aria-label="Позже" ${week < Store.DAYS / 7 - 1 ? '' : 'disabled'}>›</button></div></div>
      <p class="soft" style="margin-top:8px">Нажмите на окошко, чтобы открыть или закрыть его. На сайте сразу видно то же самое.</p>
      <div class="slots">${days.map((d) => {
        const open = DATA.times.some((t) => !s.closed[`${d} ${t}`]);
        return `<div class="col"><div class="date ${d === Store.today() ? 'now' : ''}">${weekday(d)}<b>${+d.slice(8)}</b></div>${DATA.times.map((t) => cell(d, t)).join('')}<button type="button" class="all" data-day="${d}" data-open="${open ? '' : 1}">${open ? 'закрыть день' : 'открыть день'}</button></div>`;
      }).join('')}</div>`;
  },

  people() {
    const all = Store.get().clients;
    const list = all.filter((c) => `${c.name} ${c.contact}`.toLowerCase().includes(query.toLowerCase()));
    const c = list.find((x) => x.id === person) || list[0];
    const body = c ? `<article class="card" data-client="${c.id}">
      <div>${Jewels.earMap(c.done, c.plan)}<p class="soft small" style="margin-top:8px">Украшения: уже проколото. Пунктир: в планах.</p></div>
      <div><h3>${esc(c.name)}${example(c)}</h3><p class="soft">${esc(c.contact)}</p>
        <h4>Сделано</h4>${c.done.length ? `<ul>${c.done.map((i) => `<li><span>${esc(pierceOf(i.id).name)}</span><span class="soft">${nice(i.date)}</span></li>`).join('')}</ul>` : '<p class="soft">Пока ничего.</p>'}
        <h4>В планах</h4>${c.plan.length ? `<ul>${c.plan.map((i) => `<li><span>${esc(pierceOf(i.id).name)}</span><span>${money(Store.price(pierceOf(i.id).row))}</span></li>`).join('')}</ul>` : '<p class="soft">Планов нет.</p>'}
        <label class="f">Заметка<textarea id="note" maxlength="500">${esc(c.note)}</textarea></label>
        <div class="acts"><button type="button" class="btn" data-do="again">Записать</button>${c.plan.length ? '<button type="button" class="btn line" data-do="next">Текст про следующий прокол</button>' : ''}</div></div></article>`
      : '<p class="empty">Никого не нашли. Проверьте имя или ник.</p>';
    return `<h1>Клиенты</h1><div class="people"><div><input id="query" type="search" placeholder="Имя или ник" aria-label="Найти клиента" value="${esc(query)}"><div class="names" style="margin-top:12px">${list.map((x) => `<button type="button" data-person="${x.id}" aria-pressed="${x === c}"><b>${esc(x.name)}</b><br><span class="soft small">${x.done.length ? `${x.done.length} ${plural(x.done.length, 'прокол', 'прокола', 'проколов')}` : 'ещё не было проколов'}${x.plan.length ? `, в планах ${x.plan.length}` : ''}</span></button>`).join('')}</div></div>${body}</div>`;
  },

  prices() {
    const s = Store.get();
    const part = (id, title) => `<section><h3>${title}</h3>${Object.entries(DATA.prices).filter(([, p]) => p.part === id).map(([k, p]) => `<label><span>${esc(p.name)}${p.from ? ', от' : ''}</span><input inputmode="numeric" data-price="${k}" value="${s.prices[k]}" maxlength="7"></label>`).join('')}</section>`;
    return `<h1>Прайс</h1><p class="soft" style="margin-top:8px">Измените цену, и сет на сайте сразу считает по-новому. Ноль значит «бесплатно».</p>
      <div class="prices">${part('pierce', 'Проколы')}${part('base', 'Базовые украшения')}${part('care', 'Осмотр и уход')}${part('tattoo', 'Тату')}
      <section><h3>Настройки</h3><label class="flag"><span>Эскиз со зверем свободен</span><input type="checkbox" id="sketch" ${s.sketchFree ? 'checked' : ''}></label>
      <label><span>Через сколько дней звать на осмотр</span><input inputmode="numeric" id="check" value="${s.checkDays}" maxlength="2"></label></section></div>`;
  },
};
const WEEK_FULL = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

function draw() {
  main.innerHTML = pages[tab]();
  $$('#nav button').forEach((b) => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    const n = b.dataset.tab === 'today' ? visitsOf('new').length : 0;
    b.innerHTML = `${esc(b.textContent.replace(/\d+$/, '').trim())}${n ? `<i aria-label="новых заявок: ${n}">${n}</i>` : ''}`;
  });
  Jewels.light(document, -2.2);
}
function go(name) { tab = name; draw(); scrollTo(0, 0); main.focus({ preventScroll: true }); }

// ---------- Окна ----------
const close = () => box.close();
function ask(html) { box.innerHTML = html; if (!box.open) box.showModal(); }
box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('[data-close]')) close(); });

function textBox(title, text, done) {
  ask(`<h3>${esc(title)}</h3><pre>${esc(text)}</pre><div class="acts"><button type="button" class="btn" id="copy">Скопировать</button><button type="button" class="link" data-close>Закрыть</button></div><p class="soft" id="copied" role="status"></p>`);
  $('#copy').addEventListener('click', async () => {
    if (!await copyText(text)) { $('#copied').textContent = 'Скопировать не вышло. Выделите текст и скопируйте вручную.'; return; }
    close();
    if (done) done(); else toast('Текст скопирован');
  });
}

// Общий выбор свободного времени
const dayOptions = (date) => Array.from({ length: Store.DAYS }, (_, i) => Store.shift(i)).filter((d) => Store.freeTimes(d).length)
  .map((d) => `<option value="${d}" ${d === date ? 'selected' : ''}>${weekday(d)}, ${nice(d)}</option>`).join('');
const timeOptions = (date, time) => (date ? Store.freeTimes(date) : []).map((t) => `<option ${t === time ? 'selected' : ''}>${t}</option>`).join('');
function bindTimes() { $('#d').addEventListener('change', () => { $('#t').innerHTML = timeOptions($('#d').value); }); }

function moveBox(v) {
  const days = dayOptions(v.date);
  if (!days) return toast('Свободных окошек нет. Откройте их во вкладке «Окошки»');
  ask(`<h3>${esc(v.name)}: новое время</h3><p class="soft">Сейчас ${esc(when(v))}</p><label class="f">День<select id="d">${days}</select></label><label class="f">Время<select id="t"></select></label>
    <div class="acts"><button type="button" class="btn" id="ok">Перенести</button><button type="button" class="link" data-close>Закрыть</button></div>`);
  $('#t').innerHTML = timeOptions($('#d').value);
  bindTimes();
  $('#ok').addEventListener('click', () => {
    const date = $('#d').value;
    const time = $('#t').value;
    if (!Store.freeTimes(date).includes(time)) return;
    close();
    change((s) => { v.date = date; v.time = time; if (v.status === 'new') { v.status = 'booked'; Store.join(s, v); } }, `${v.name}: ${when({ date, time })}`);
    textBox('Сообщение клиенту', `${v.name}, здравствуйте! Предлагаю другое время: ${nice(date)} в ${time}. Вам подойдёт?`);
  });
}

// Запись вручную: когда клиент написал в директ или WhatsApp
function addBox({ date = '', time = '', c = null } = {}) {
  const days = dayOptions(date);
  if (!days) return toast('Свободных окошек нет. Откройте их во вкладке «Окошки»');
  const list = [...Object.entries(DATA.points).map(([id, p]) => ({ id, name: p.name })), ...DATA.others];
  const plan = new Set(c ? c.plan.map((i) => i.id) : []);
  ask(`<h3>Записать клиента</h3><label class="f">Имя<input id="n" maxlength="60" value="${esc(c?.name)}"></label><label class="f">Телефон или ник<input id="k" maxlength="80" value="${esc(c?.contact)}"></label>
    <label class="f">День<select id="d">${days}</select></label><label class="f">Время<select id="t"></select></label>
    <label class="f">Что делаем<select id="kind">${Object.entries(KINDS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
    <div class="pick" id="pick" role="group" aria-label="Проколы">${list.map((p) => `<button type="button" data-id="${p.id}" aria-pressed="${plan.has(p.id)}">${esc(p.name)}</button>`).join('')}</div>
    <p class="err" id="e" role="alert"></p><div class="acts"><button type="button" class="btn" id="ok">Записать</button><button type="button" class="link" data-close>Закрыть</button></div>`);
  $('#t').innerHTML = timeOptions($('#d').value, time);
  bindTimes();
  $('#kind').addEventListener('change', () => { $('#pick').hidden = $('#kind').value !== 'pierce'; });
  $('#pick').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); });
  $('#ok').addEventListener('click', () => {
    const kind = $('#kind').value;
    const now = kind === 'pierce' ? $$('#pick [aria-pressed="true"]').map((b) => ({ id: b.dataset.id, look: DATA.points[b.dataset.id]?.looks[0] })) : [];
    const name = $('#n').value.trim();
    const contact = $('#k').value.trim();
    if (!name || !contact) { $('#e').textContent = 'Впишите имя и контакт.'; return; }
    if (kind === 'pierce' && !now.length) { $('#e').textContent = 'Выберите хотя бы один прокол.'; return; }
    if (!Store.freeTimes($('#d').value).includes($('#t').value)) { $('#e').textContent = 'Выберите свободное время.'; return; }
    const v = { id: Store.uid(), name, contact, kind, now, later: [], base: false, date: $('#d').value, time: $('#t').value, note: '', status: 'booked', created: Store.today() };
    close();
    change((s) => { s.visits.push(v); Store.join(s, v); }, `${name}: ${when(v)}`);
  });
}

function visitBox(v) {
  ask(`<h3>${esc(v.name)}</h3><p>${esc(cap(when(v)))}</p><p>${esc(cap(what(v)))}</p><p class="soft">${esc(v.contact)}</p>
    <div class="acts">${v.status === 'new' ? '<button type="button" class="btn" id="yes">Подтвердить</button>' : ''}${v.status !== 'done' ? '<button type="button" class="btn line" id="mv">Перенести</button>' : ''}<button type="button" class="link" data-close>Закрыть</button></div>`);
  $('#yes')?.addEventListener('click', () => { close(); accept(v); });
  $('#mv')?.addEventListener('click', () => moveBox(v));
}

function accept(v) {
  change((s) => { v.status = 'booked'; Store.join(s, v); }, `${v.name}: запись подтверждена`);
  textBox('Сообщение клиенту', `${v.name}, здравствуйте! Подтверждаю запись: ${nice(v.date)} в ${v.time}, ${what(v)}.${v.ask ? ' Вы отметили вопрос по здоровью, давайте обсудим его до визита.' : ''} Буду рада видеть вас у себя!`);
}

// ---------- Действия ----------
main.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  const v = visit(b.closest('[data-id]')?.dataset.id);
  const c = client(b.closest('[data-client]')?.dataset.client);

  if (d.week) { week += Number(d.week); draw(); }
  if (d.person) { person = d.person; draw(); if (innerWidth < 900) $('.card').scrollIntoView({ block: 'start' }); }
  if (d.visit) visitBox(visit(d.visit));
  if (d.day) change((s) => { for (const t of DATA.times) { if (d.open) delete s.closed[`${d.day} ${t}`]; else s.closed[`${d.day} ${t}`] = true; } }, d.open ? `${nice(d.day)}: день открыт` : `${nice(d.day)}: день закрыт, записи остались`);
  if (d.slot) {
    const open = Store.get().closed[d.slot];
    change((s) => { if (open) delete s.closed[d.slot]; else s.closed[d.slot] = true; }, open ? 'Окошко открыто' : 'Окошко закрыто');
    $(`[data-slot="${d.slot}"]`)?.focus();
  }
  if (d.do === 'add') addBox();
  if (d.do === 'again') addBox({ c });
  if (d.do === 'accept') accept(v);
  if (d.do === 'move') moveBox(v);
  if (d.do === 'done') change((s) => Store.finish(s, v), `${v.name}: готово, карта уха обновлена`);
  if (d.do === 'decline' || d.do === 'cancel') {
    change(() => { v.status = 'declined'; }, `${v.name}: окошко снова свободно`);
    if (d.do === 'decline') textBox('Сообщение клиенту', `${v.name}, здравствуйте! К сожалению, не смогу принять вас ${nice(v.date)} в ${v.time}. Напишите, пожалуйста, и подберём другой вариант.`);
  }
  if (d.do === 'tell') {
    const r = reminders().find((x) => x.key === b.closest('li').dataset.key);
    textBox(r.title, r.text, () => change((s) => { s.told[r.key] = true; }, 'Скопировано, из списка убрано'));
  }
  if (d.do === 'next') textBox('Сообщение клиенту', `${c.name}, здравствуйте! Вы хотели продолжить сет: ${names(c.plan)}. Если готовы, подберём время. Сначала посмотрю, как зажило то, что уже сделали.`);
});

main.addEventListener('input', (e) => {
  if (e.target.id !== 'query') return;
  query = e.target.value;
  draw();
  const q = $('#query');
  q.focus();
  q.setSelectionRange(query.length, query.length);
});
main.addEventListener('change', (e) => {
  const t = e.target;
  const number = Number(t.value.replace(/\s/g, ''));
  const valid = t.value.trim() !== '' && Number.isInteger(number) && number >= 0;
  if (t.dataset.price) {
    if (!valid) { draw(); toast('Цена должна быть целым числом'); return; }
    change((s) => { s.prices[t.dataset.price] = number; }, `${DATA.prices[t.dataset.price].name}: ${number ? money(number) : 'бесплатно'}`);
  }
  if (t.id === 'check') {
    if (!valid || number < 1) { draw(); toast('Впишите число дней, от 1'); return; }
    change((s) => { s.checkDays = number; }, 'Срок осмотра сохранён');
  }
  if (t.id === 'sketch') change((s) => { s.sketchFree = t.checked; }, t.checked ? 'Эскиз снова свободен' : 'Эскиз занят, на сайте кнопка изменилась');
  if (t.id === 'note') { const id = t.closest('[data-client]').dataset.client; change(() => { client(id).note = t.value.trim(); }, 'Заметка сохранена'); }
});
$('#nav').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) go(b.dataset.tab); });
$('#reset').addEventListener('click', () => {
  ask('<h3>Начать заново?</h3><p>Все изменения в примере сотрутся, вернутся вымышленные клиенты и цены из прайса.</p><div class="acts"><button type="button" class="btn" id="yes">Начать заново</button><button type="button" class="link" data-close>Оставить как есть</button></div>');
  $('#yes').addEventListener('click', () => { close(); Store.reset(); person = ''; week = 0; go('today'); toast('Пример возвращён в начало'); });
});

draw();
Store.onChange(() => { draw(); });
