// Кабинет (демо). Все изменения идут через Store, сайт подхватывает их сразу.
const $ = (s, r = document) => r.querySelector(s);
const panel = $('#panel');
const TABS = { today: 'Сегодня', requests: 'Заявки', calendar: 'Календарь', sketches: 'Эскизы', shoots: 'Съёмка', studio: 'Студия' };
const STATUS = { new: 'Новая', talk: 'Обсуждаем', booked: 'Записан', done: 'Готово', no: 'Отказ' };
const SKETCH = { free: 'Свободен', hold: 'В брони', done: 'Набит' };
const STAGES = ['Снять', 'Обработать', 'Выложить'];
const RENT = 50000;
const now = new Date();
let tab = 'today';
let status = 'all';
let view = { y: now.getFullYear(), m: now.getMonth() };
let fresh = location.hash.slice(1);      // заявка, с которой пришли с сайта

const money = (n) => `${Number(n || 0).toLocaleString('ru-RU')}\u00a0₸`;
const options = (list, value) => Object.entries(list).map(([k, v]) => `<option value="${k}"${k === value ? ' selected' : ''}>${v}</option>`).join('');
const plural = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);
const example = (x) => (x.sample ? ', пример' : '');
const find = (list, id) => Store.get()[list].find((x) => x.id === id);

/* ---------- Готовые ответы ---------- */
const when = (r) => [nice(r.date), r.time && `в ${r.time}`].filter(Boolean).join(' ');
const ADDRESS = 'Назарбаева 103, 8 этаж, кабинет 805';
const REPLIES = {
  ask: ['Уточнить детали', (r) => (r.what === 'Обучение'
    ? `Здравствуйте, ${r.name}! Спасибо, что написали про обучение. Расскажите, пожалуйста, рисуете ли вы и пробовали ли уже набивать. Можно прислать пару рисунков.`
    : r.what === 'Место в студии'
      ? `Здравствуйте, ${r.name}! Спасибо за интерес к студии. Пришлите, пожалуйста, ссылку на ваши работы и когда удобно зайти посмотреть. Адрес: ${ADDRESS}.`
      : `Здравствуйте, ${r.name}! Спасибо за заявку${r.photos?.length ? ', пример посмотрела' : ''}. Пришлите, пожалуйста, фото места, где будет тату${r.photos?.length ? '' : ', и примеры, которые вам нравятся'}. По ним сделаю эскиз.`)],
  confirm: ['Подтвердить день', (r) => `${r.name}, записала вас${when(r) ? ` на ${when(r)}` : ''}. Адрес: ${ADDRESS}. Если планы поменяются, напишите заранее, пожалуйста.`],
  remind: ['Напомнить о сеансе', (r) => `${r.name}, здравствуйте! Напоминаю, что ждём вас ${when(r) || 'на сеанс'}. Выспитесь, поешьте перед сеансом и наденьте удобную одежду. Адрес: ${ADDRESS}.`],
  healed: ['Попросить фото зажившей', (r) => `${r.name}, здравствуйте! Прошёл примерно месяц после сеанса. Как зажила тату? Пришлите, пожалуйста, фото при дневном свете, посмотрю, нужна ли коррекция.`],
  refuse: ['Вежливо отказать', (r) => `${r.name}, здравствуйте! Спасибо, что выбрали меня. Сейчас не смогу взяться за эту работу, чтобы не делать её наспех. Буду рада вернуться к идее позже.`],
};
let sheetDone = null;        // что сделать после копирования
function openSheet(title, text, after) {
  $('#sheetTitle').textContent = title;
  $('#sheetText').value = text;
  sheetDone = after || null;
  $('#sheet').showModal();
}
$('#sheetCopy').addEventListener('click', async () => {
  if (await copyText($('#sheetText').value)) {
    $('#sheet').close();
    sheetDone?.();
    toast('Скопировано. Вставьте в Директ');
  } else {
    $('#sheetText').select();
    toast('Браузер не дал скопировать. Текст выделен, нажмите Ctrl+C');
  }
});
$('#photo').addEventListener('click', () => $('#photo').close());
let toastTimer = 0;
function toast(text) {
  $('#toast').textContent = text;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 3200);
}

/* ---------- Сегодня: список дел собирается сам ---------- */
function tasks() {
  const s = Store.get();
  const month = Store.today().slice(0, 7);
  const list = [];
  const add = (id, title, sub, button, run) => { if (!s.told[id]) list.push({ id, title, sub, button, run }); };
  const tell = (id) => () => { Store.update((x) => { x.told[id] = true; }); render(); };

  for (const r of s.requests) {
    if (r.status === 'booked' && r.date === Store.shift(1)) {
      const id = `remind-${r.id}-${r.date}`;
      add(id, `Завтра сеанс: ${r.name}${r.time ? `, ${r.time}` : ''}`, [r.what, r.zone].filter(Boolean).join(', ') + example(r), 'Напомнить', () => openSheet('Напомнить о сеансе', REPLIES.remind[1](r), tell(id)));
    }
    if (r.status === 'new') {
      add(`new-${r.id}`, `Новая заявка: ${r.name}`, [r.what, r.zone, r.size].filter(Boolean).join(', ') + example(r), 'Ответить', () => openSheet('Уточнить детали', REPLIES.ask[1](r), () => {
        Store.update((x) => { x.requests.find((q) => q.id === r.id).status = 'talk'; });
        render();
      }));
    }
    if (r.status === 'done' && r.date && r.date <= Store.shift(-28)) {
      const id = `healed-${r.id}`;
      add(id, `Прошёл месяц: ${r.name}`, 'Пора попросить фото для «заживчиков»' + example(r), 'Попросить фото', () => openSheet('Попросить фото зажившей', REPLIES.healed[1](r), tell(id)));
    }
  }
  const ready = s.shoots.filter((x) => x.stage === 2);
  if (ready.length) add(`post-${ready.map((x) => x.id).join('')}`, `Можно выложить: ${ready[0].name}`, 'Фото обработано, подпись соберём за вас' + example(ready[0]), 'Взять подпись', () => caption(ready[0]));
  for (const m of s.masters.filter((x) => !x.paid)) {
    const id = `rent-${m.id}-${month}`;
    add(id, `Аренда за ${MONTHS[now.getMonth()]}: ${m.name}`, `${money(m.rent)}, не оплачено`, 'Напомнить', () => openSheet('Напомнить об аренде', `${m.name}, привет! Напоминаю про аренду за ${MONTHS[now.getMonth()]}: ${money(m.rent)}. Спасибо!`, tell(id)));
  }
  return list;
}
function today() {
  const list = tasks();
  const n = list.length;
  return `<h2>${n ? 'Сегодня' : 'Рутина приручена'}</h2>
    <p class="sub">${nice(Store.today())}. Кабинет сам собирает дела из заявок, календаря и студии. Вам остаётся нажать кнопку: текст уже написан.</p>
    <div class="today">
      ${n ? `<ul class="todo">${list.map((t) => `<li><div><h3>${esc(t.title)}</h3><p>${esc(t.sub)}</p></div><div class="row"><button type="button" class="btn" data-run="${t.id}">${t.button}</button><button type="button" class="btn line" data-tell="${t.id}" aria-label="Уже сделано: ${esc(t.title)}">Уже сделано</button></div></li>`).join('')}</ul>`
    : '<div class="free"><h3>Дел больше нет</h3><p>Можно спокойно рисовать. Новая заявка с сайта появится здесь сама.</p></div>'}
      <aside class="mood"><div class="beast" id="beast"><img src="img/ink/dragon.webp" width="900" height="1477" alt=""></div>
        <div><p>${n ? `${n} ${plural(n, 'дело', 'дела', 'дел')}` : 'Дракон спокоен'}</p><small>${n ? 'Чем меньше дел, тем спокойнее дракон' : 'На сегодня всё'}</small></div></aside>
    </div>`;
}

/* ---------- Заявки ---------- */
function requestCard(r) {
  const s = Store.get().sketches.find((x) => x.id === r.sketch);
  const rows = [['Что', r.what + (s ? `: ${s.name}` : '')], ['Где', r.zone], ['Размер', r.size], ['День', r.status === 'booked' ? '' : nice(r.date)], ['Ответить', r.contact]].filter(([, v]) => v);
  const set = r.status === 'done' ? ['healed'] : r.status === 'booked' ? ['confirm', 'remind'] : ['ask', 'confirm', 'refuse'];
  return `<article class="card req${r.id === fresh ? ' fresh' : ''}" data-req="${r.id}">
    <header><h3>${esc(r.name)}</h3><span class="tag">${r.id === fresh ? 'только что с сайта' : nice(r.created) + example(r)}</span></header>
    ${s ? `<img src="${esc(sketchSrc(s))}" alt="Эскиз: ${esc(s.name)}">` : ''}
    ${r.photos?.length ? `<div class="refs">${r.photos.map((p, i) => `<button type="button" data-photo="${i}" aria-label="Открыть фото ${i + 1} от клиента: ${esc(r.name)}"><img src="${esc(p)}" alt=""></button>`).join('')}</div>` : ''}
    <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    ${r.idea ? `<p class="idea">${esc(r.idea)}</p>` : ''}
    <div class="three"><label>Статус<select class="in" data-set="status">${options(STATUS, r.status)}</select></label>
      <label>День<input class="in" type="date" data-set="date" value="${esc(r.date)}"></label>
      <label>Время<input class="in" type="time" data-set="time" value="${esc(r.time)}"></label></div>
    <div class="row">${set.map((k) => `<button type="button" class="chip" data-reply="${k}">${REPLIES[k][0]}</button>`).join('')}</div>
  </article>`;
}
function requests() {
  const all = Store.get().requests;
  const list = all.filter((r) => status === 'all' || r.status === status).sort((a, b) => (b.id === fresh) - (a.id === fresh));
  return `<h2>Заявки</h2><p class="sub">Место, размер, фото-пример, идея и день уже внутри, не нужно выспрашивать по одному. Статус «Записан» и день сами закроют дату на сайте.</p>
    <div class="row">${Object.entries({ all: 'Все', ...STATUS }).map(([k, v]) => `<button type="button" class="chip" data-status="${k}" aria-pressed="${k === status}">${v} ${k === 'all' ? all.length : all.filter((r) => r.status === k).length}</button>`).join('')}</div>
    <div class="cards">${list.map(requestCard).join('') || '<p>Здесь пока пусто.</p>'}</div>`;
}

/* ---------- Календарь ---------- */
function calendar() {
  const t = Store.today();
  return `<h2>Календарь</h2><p class="sub">Нажмите на день, чтобы сделать его выходным. Выходные и занятые дни клиент на сайте выбрать не сможет.</p>
    <div class="cal-head"><button type="button" class="sq" data-step="-1" aria-label="Предыдущий месяц"><svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></svg></button><b>${MONTHS[view.m]} ${view.y}</b><button type="button" class="sq" data-step="1" aria-label="Следующий месяц"><svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8"/></svg></button></div>
    <div class="month">${monthGrid(view.y, view.m, (date, d) => {
      const st = Store.dayState(date);
      const who = Store.get().requests.filter((r) => r.status === 'booked' && r.date === date).map((r) => r.name).join(', ');
      const time = Store.get().requests.find((r) => r.status === 'booked' && r.date === date)?.time;
      return `<button type="button" class="day ${st === 'free' ? 'free-day' : st}${date === t ? ' now' : ''}" data-day="${date}"${date < t ? ' disabled' : ''} aria-label="${nice(date)}: ${esc(who || (st === 'off' ? 'выходной' : 'свободно'))}"><b>${d}</b><span>${who ? `${esc(who)}${time ? ` <em>${esc(time)}</em>` : ''}` : st === 'off' ? '<em>выходной</em>' : ''}</span></button>`;
    })}</div>`;
}

/* ---------- Эскизы ---------- */
function sketches() {
  return `<h2>Эскизы</h2><p class="sub">Когда клиент забирает эскиз на сайте, он сам уходит в бронь. Никто не попросит один рисунок дважды.</p>
    <form class="card add" id="addSketch"><label>Фото эскиза<input class="in" type="file" name="file" accept="image/*" required></label><label>Название<input class="in" name="name" maxlength="40" required></label><label>Куда подойдёт<input class="in" name="size" maxlength="40" placeholder="плечо, бедро"></label><button class="btn">Добавить на сайт</button></form>
    <div class="inks">${Store.get().sketches.map((s) => `<div class="card" data-sketch="${s.id}"><img class="pic" src="${esc(sketchSrc(s))}" alt=""><h3>${esc(s.name)}</h3><label>Статус<select class="in">${options(SKETCH, s.state)}</select></label></div>`).join('')}</div>`;
}

/* ---------- Съёмка ---------- */
function caption(x) {
  openSheet('Подпись к посту', `${x.name}\nСпасибо за доверие 🖤\n\n📍 Алматы\nЗапись на тату: в Direct\n\n#татуалматы #татуировкаалматы #татумастер #blackworktattoo`, () => {
    Store.update((s) => { s.shoots = s.shoots.filter((y) => y.id !== x.id); });
    render();
  });
}
function shoots() {
  const s = Store.get();
  return `<h2>Съёмка</h2><p class="sub">Свет, цвет, ракурс и расстояние записаны один раз, и каждая работа выходит в одном стиле.</p>
    <div class="split"><section><h3>Как я снимаю</h3><div class="card memo">${Object.entries(s.memo).map(([k, v]) => `<label>${esc(k)}<input class="in" data-memo="${esc(k)}" value="${esc(v)}" maxlength="120"></label>`).join('')}<p class="tag">Это примеры. Впишите свои настройки, они сохранятся.</p></div></section>
    <section style="margin:0"><h3>Очередь работ</h3><ul class="list">${s.shoots.map((x) => `<li data-shoot="${x.id}"><div><strong>${esc(x.name)}</strong> <span class="tag">${x.sample ? 'пример' : ''}</span></div><div class="steps" aria-hidden="true">${STAGES.map((_, i) => `<i class="${i < x.stage ? 'on' : ''}"></i>`).join('')}</div>
      <div class="row">${x.stage < 2 ? `<button type="button" class="btn" data-next>${STAGES[x.stage]}: готово</button>` : '<button type="button" class="btn" data-caption>Взять подпись и выложить</button>'}</div></li>`).join('') || '<li>Всё выложено.</li>'}</ul>
      <form class="row" id="addShoot" style="margin-top:12px"><input class="in" name="name" style="flex:1;width:auto;min-width:150px" maxlength="60" placeholder="Новая работа" aria-label="Название работы" required><button class="btn line">Добавить</button></form></section></div>`;
}

/* ---------- Студия ---------- */
function studio() {
  const s = Store.get();
  const paid = s.masters.filter((m) => m.paid).reduce((a, m) => a + m.rent, 0);
  const total = s.masters.reduce((a, m) => a + m.rent, 0);
  const asks = s.requests.filter((r) => r.what === 'Место в студии' && ['new', 'talk'].includes(r.status)).length;
  return `<h2>Студия</h2><p class="sub">Кто работает, кто оплатил место, когда приезжают гости. Имена и оплаты здесь для примера.</p>
    <div class="split"><section><h3>Места и аренда</h3><ul class="list">${s.masters.map((m) => `<li data-master="${m.id}"><div class="two"><label>Мастер<input class="in" data-m="name" value="${esc(m.name)}" maxlength="40"></label><label>Аренда, ₸<input class="in" data-m="rent" type="number" min="0" step="1000" value="${m.rent}"></label></div>
      <div class="row" style="justify-content:space-between"><label class="switch"><input type="checkbox" data-m="paid"${m.paid ? ' checked' : ''}> Оплачено за ${MONTHS[now.getMonth()]}</label><button type="button" class="chip" data-drop="masters">Убрать</button></div></li>`).join('')}</ul>
      <p class="sum">Оплачено ${money(paid)} из ${money(total)}</p><button type="button" class="btn line" data-add="masters">Добавить мастера</button></section>
    <section style="margin:0"><h3>Свободное место</h3><div class="card"><label class="switch"><input type="checkbox" id="place"${s.place ? ' checked' : ''}> Показывать на сайте</label><p class="tag">${asks ? `Откликов от мастеров: ${asks}, они в разделе «Заявки»` : 'Отклики мастеров придут в раздел «Заявки»'}</p></div>
      <h3 style="margin-top:34px">Гости</h3><ul class="list">${s.guests.map((g) => `<li data-guest="${g.id}"><label>Мастер<input class="in" data-g="name" value="${esc(g.name)}" maxlength="40"></label><div class="two"><label>Приезжает<input class="in" type="date" data-g="from" value="${g.from}"></label><label>Уезжает<input class="in" type="date" data-g="to" value="${g.to}"></label></div><div><button type="button" class="chip" data-drop="guests">Убрать</button></div></li>`).join('') || '<li>Гостей пока нет.</li>'}</ul>
      <p style="margin-top:12px"><button type="button" class="btn line" data-add="guests">Добавить гостя</button></p></section></div>`;
}

/* ---------- Отрисовка ---------- */
const VIEWS = { today, requests, calendar, sketches, shoots, studio };
let live = null;
function render() {
  const count = { today: tasks().length, requests: Store.get().requests.filter((r) => r.status === 'new').length };
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<button type="button" class="tab" data-tab="${k}"${k === tab ? ' aria-current="page"' : ''}>${v}<b>${count[k] || ''}</b></button>`).join('');
  // Дракона не создаём заново при каждой перерисовке: переносим старого на новое место
  const keep = tab === 'today' && live ? live.box : null;
  panel.innerHTML = VIEWS[tab]();
  if (tab === 'today') {
    const wild = Math.min(1, count.today / 6);
    if (keep) { $('#beast').replaceWith(keep); live.api.setWild(wild); } else live = { box: $('#beast'), api: liveDragon($('#beast'), { wild, reveal: false }) };
  }
}
function go(name) { tab = name; render(); scrollTo(0, 0); }
$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  if (b.dataset.tab !== tab) fresh = '';
  go(b.dataset.tab);
});
$('#reset').addEventListener('click', () => { Store.reset(); fresh = ''; go('today'); toast('Демо вернулось к началу'); });

/* ---------- Действия ---------- */
panel.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  const reqId = b.closest('[data-req]')?.dataset.req;
  const shoot = find('shoots', b.closest('[data-shoot]')?.dataset.shoot);
  if (d.run) tasks().find((t) => t.id === d.run)?.run();
  else if (d.tell) { Store.update((s) => { s.told[d.tell] = true; }); render(); }
  else if (d.status) { status = d.status; render(); $(`[data-status="${status}"]`).focus(); }
  else if (d.photo) { $('#photoBig').src = find('requests', reqId).photos[d.photo]; $('#photo').showModal(); }
  else if (d.reply) { const r = find('requests', reqId); openSheet(REPLIES[d.reply][0], REPLIES[d.reply][1](r)); }
  else if (d.step) { const x = new Date(view.y, view.m + +d.step, 1); view = { y: x.getFullYear(), m: x.getMonth() }; render(); $(`[data-step="${d.step}"]`).focus(); }
  else if (d.day) {
    if (Store.dayState(d.day) === 'busy') { status = 'booked'; go('requests'); return; }
    Store.update((s) => { if (s.days[d.day]) delete s.days[d.day]; else s.days[d.day] = 'off'; });
    render();
    $(`[data-day="${d.day}"]`).focus();
  } else if ('next' in d) { Store.update(() => { shoot.stage += 1; }); render(); }
  else if ('caption' in d) caption(shoot);
  else if (d.add) {
    const item = d.add === 'masters' ? { id: Store.uid(), name: 'Новый мастер', rent: RENT, paid: false } : { id: Store.uid(), name: 'Новый гость', from: Store.shift(1), to: Store.shift(3) };
    Store.update((s) => { s[d.add].push(item); });
    render();
  } else if (d.drop) {
    const li = b.closest('li');
    Store.update((s) => { s[d.drop] = s[d.drop].filter((x) => x.id !== (li.dataset.master || li.dataset.guest)); });
    render();
  }
});
panel.addEventListener('change', (e) => {
  const el = e.target;
  const d = el.dataset;
  if (d.set) {
    const id = el.closest('[data-req]').dataset.req;
    Store.update((s) => {
      const r = s.requests.find((x) => x.id === id);
      r[d.set] = el.value;
      const sk = s.sketches.find((x) => x.id === r.sketch);
      if (sk && d.set === 'status') sk.state = { done: 'done', no: 'free' }[el.value] || 'hold';
    });
    const r = find('requests', id);
    render();
    if (d.set === 'status' && r.status === 'booked') toast(r.date ? `${nice(r.date)} закрыто на сайте` : 'Поставьте день, и он закроется на сайте');
  } else if (el.closest('[data-sketch]')) {
    Store.update((s) => { s.sketches.find((x) => x.id === el.closest('[data-sketch]').dataset.sketch).state = el.value; });
    toast('Сайт обновлён');
  } else if (d.memo) { Store.update((s) => { s.memo[d.memo] = el.value; }); toast('Сохранено'); }
  else if (d.m) {
    Store.update((s) => { s.masters.find((x) => x.id === el.closest('[data-master]').dataset.master)[d.m] = d.m === 'paid' ? el.checked : d.m === 'rent' ? +el.value : el.value; });
    render();
  } else if (d.g) { Store.update((s) => { s.guests.find((x) => x.id === el.closest('[data-guest]').dataset.guest)[d.g] = el.value; }); toast('Сохранено'); }
  else if (el.id === 'place') { Store.update((s) => { s.place = el.checked; }); toast(el.checked ? 'Место показано на сайте' : 'Место убрано с сайта'); }
});
panel.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = new FormData(e.target);
  const name = data.get('name').trim();
  if (!name) return;
  if (e.target.id === 'addShoot') {
    Store.update((s) => { s.shoots.unshift({ id: Store.uid(), name, stage: 0 }); });
    render();
    return;
  }
  let src;
  try { src = await shrink(data.get('file')); } catch { toast('Не получилось открыть это фото. Попробуйте JPG или PNG'); return; }
  const id = Store.uid();
  if (!Store.update((s) => { s.sketches.unshift({ id, name, size: data.get('size').trim(), state: 'free', src }); })) {
    Store.update((s) => { s.sketches = s.sketches.filter((x) => x.id !== id); });
    toast('В демо закончилось место для фото');
    return;
  }
  render();
  toast('Эскиз уже на сайте');
});

if (fresh && find('requests', fresh)) tab = 'requests'; else fresh = '';
render();
Store.onChange(() => { if (!$('#sheet').open && !$('#photo').open) render(); });
