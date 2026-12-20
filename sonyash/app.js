// Поведение сайта: сборка сета на ухе, остальные проколы, работы, запись
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', String(on(b))));

// ---------- Сет ----------
// Конч уже стоит: София пишет, что некоторым клиентам советует начинать именно с него
const set = new Map([['conch', { look: 'crown', later: false }]]);
const listOf = (later) => [...set].filter(([, v]) => v.later === later).map(([id, v]) => ({ id, look: v.look }));
const svg = $('#earSvg');

svg.innerHTML = `${Jewels.DEFS}<g id="gems" class="gems"></g>${Object.entries(DATA.points).map(([id, p]) => `
  <g class="pt" data-id="${id}" role="button" tabindex="0" aria-pressed="false" aria-label="${esc(p.name)}">
    <circle class="hit" cx="${p.x}" cy="${p.y}" r="52"/>
    <circle class="halo" cx="${p.x}" cy="${p.y}" r="21"/><circle class="dot" cx="${p.x}" cy="${p.y}" r="9"/>
    <text x="${p.lx}" y="${p.ly}" text-anchor="${p.a}">${esc(p.short)}</text>
  </g>`).join('')}`;

// Свет: на компьютере следует за курсором, на телефоне за прокруткой
let angle = -2.2;
let queued = false;
function shine(a) {
  angle = a;
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; Jewels.light(document, angle); });
}
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const r = svg.getBoundingClientRect();
  if (r.bottom > 0) shine(Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2));
}, { passive: true });

function drawEar(fresh) {
  $('#gems').innerHTML = [...set].filter(([id]) => DATA.points[id]).map(([id, v]) => {
    const p = DATA.points[id];
    const star = id === fresh ? `<path class="spark" d="M${p.x} ${p.y - 95}L${p.x + 10} ${p.y - 10}L${p.x + 95} ${p.y}L${p.x + 10} ${p.y + 10}L${p.x} ${p.y + 95}L${p.x - 10} ${p.y + 10}L${p.x - 95} ${p.y}L${p.x - 10} ${p.y - 10}Z"/>` : '';
    return `<g class="${v.later ? 'later' : ''}" filter="url(#drop)"><g class="${id === fresh ? 'in' : ''}">${Jewels.placed(id, v.look)}</g></g>${star}`;
  }).join('');
  press($$('.pt'), (g) => set.has(g.dataset.id));
  Jewels.light(document, angle);
}

function drawSet() {
  const now = listOf(false);
  const later = listOf(true);
  const base = $('#withBase').checked;
  $('#setList').innerHTML = [...set].map(([id, v]) => {
    const p = pierceOf(id);
    return `<li class="${v.later ? 'later' : ''}" data-id="${id}"><b>${esc(p.name)}</b><span class="cost">${money(Store.price(p.row))}</span>
      <span class="acts">${p.looks?.length > 1 ? `<button type="button" data-do="look" aria-label="Сменить украшение, сейчас ${Jewels.nameOf(v.look)}">${Jewels.nameOf(v.look)}</button>` : ''}
      <button type="button" data-do="later">${v.later ? 'сделать сейчас' : 'отложить'}</button>
      <button type="button" data-do="drop" aria-label="Убрать: ${esc(p.name)}">убрать</button></span></li>`;
  }).join('');
  const tip = !set.size ? 'Здесь появятся проколы. Нажмите на любую точку на ухе.'
    : set.size === 1 && set.has('conch') ? 'Конч София называет одним из самых спокойно заживающих проколов и некоторым советует начинать с него.'
      : later.length ? `В следующий раз: ${names(later)}, ещё ${money(sumOf(later, base))}.`
        : 'Не обязательно делать всё сразу: любой прокол можно отложить на следующий визит.';
  $('#tip').textContent = tip;
  $('#sumLabel').textContent = now.length ? `За этот визит, ${now.length} ${plural(now.length, 'прокол', 'прокола', 'проколов')}` : 'За этот визит';
  $('#sum').textContent = money(sumOf(now, base));
  $('#baseLabel').textContent = now.length ? `Добавить базовые украшения, ${money(sumOf(now, true) - sumOf(now, false))}` : 'Добавить базовые украшения';
  $('#barSum').textContent = now.length ? `${now.length} ${plural(now.length, 'прокол', 'прокола', 'проколов')}, ${money(sumOf(now, base))}` : '';
  press($$('.row .plus'), (b) => set.has(b.dataset.id));
  $$('.row .plus').forEach((b) => { b.textContent = set.has(b.dataset.id) ? 'в сете' : 'добавить'; });
  drawMine();
  bar();
}
// Пояснение к названию: при наведении на точку, фокусе или нажатии
const LEAD = $('#lead').textContent;
function explain(id) {
  const p = DATA.points[id];
  $('#lead').innerHTML = p?.hint ? `<b>${esc(p.name)}:</b> ${esc(p.hint)}` : esc(LEAD);
}
function toggle(id) {
  const had = set.delete(id);
  if (!had) set.set(id, { look: pierceOf(id).looks?.[0], later: false });
  if (DATA.points[id]) explain(id);
  drawEar(had ? null : id);
  drawSet();
}

svg.addEventListener('pointerover', (e) => { const g = e.target.closest('.pt'); if (g && e.pointerType === 'mouse') explain(g.dataset.id); });
svg.addEventListener('focusin', (e) => { const g = e.target.closest('.pt'); if (g) explain(g.dataset.id); });
svg.addEventListener('click', (e) => { const g = e.target.closest('.pt'); if (g) toggle(g.dataset.id); });
svg.addEventListener('keydown', (e) => {
  const g = e.target.closest('.pt');
  if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(g.dataset.id); }
});
$('#setList').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const id = b.closest('li').dataset.id;
  const item = set.get(id);
  const act = b.dataset.do;
  if (act === 'drop') set.delete(id);
  if (act === 'later') item.later = !item.later;
  if (act === 'look') { const l = pierceOf(id).looks; item.look = l[(l.indexOf(item.look) + 1) % l.length]; }
  drawEar(act === 'look' ? id : null);
  drawSet();
  // список перерисован, возвращаем фокус туда же
  $(`#setList li[data-id="${id}"] [data-do="${act}"]`)?.focus({ preventScroll: true });
});
$$('[data-metal]').forEach((b) => b.addEventListener('click', () => {
  Jewels.setMetal(b.dataset.metal);
  press($$('[data-metal]'), (x) => x === b);
  drawEar();
  if (current) peek(current);
}));
$('#withBase').addEventListener('change', drawSet);
// Сет из поста 8 ноября: хеликс, конч, трагус и две мочки. Встаёт по одному украшению
$('#trySet').addEventListener('click', () => {
  set.clear();
  const queue = [['helix', 'leaf'], ['conch', 'crown'], ['tragus', 'marquise'], ['lobe3', 'stud'], ['lobe2', 'leaf']];
  queue.forEach(([id, look], i) => setTimeout(() => { set.set(id, { look, later: false }); drawEar(id); drawSet(); }, i * 170));
  if (innerWidth < 1000) $('#ear').scrollIntoView({ block: 'center' });
});

// ---------- Не только ухо ----------
const rows = $('#rows');
const wide = matchMedia('(min-width: 1001px)');
let current = null;
rows.innerHTML = DATA.others.map((o, i, all) => `${o.group !== all[i - 1]?.group ? `<h3>${esc(o.group)}</h3>` : ''}
  <div class="row"><button type="button" class="name" data-id="${o.id}" aria-expanded="false">${esc(o.name)}</button>
  <span data-cost="${o.row}"></span><button type="button" class="plus" data-id="${o.id}" aria-pressed="false" aria-label="${esc(o.name)} в сет">добавить</button></div>`).join('');

function peek(id) {
  const o = pierceOf(id);
  const box = $('#peek');
  $('.frame', box).innerHTML = o.img ? `<img src="img/${o.img}.webp" alt="${esc(o.name)}, работа Софии" width="760" height="950">` : Jewels.solo(o.look);
  $('.where', box).textContent = o.hint ? o.hint[0].toUpperCase() + o.hint.slice(1) : '';
  $('.soft', box).textContent = o.img ? 'Работа Софии' : 'Украшение для примера, нарисовано';
  $$('.row .name').forEach((b) => b.setAttribute('aria-expanded', String(b.dataset.id === id)));
  // на телефоне картинка раскрывается под строкой, на компьютере стоит справа
  if (wide.matches) $('#more').append(box);
  else $(`.row .name[data-id="${id}"]`).closest('.row').after(box);
  current = id;
  Jewels.light(box, angle);
}
rows.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.matches('.plus')) toggle(b.dataset.id);
  peek(b.dataset.id);
});
rows.addEventListener('pointerover', (e) => {
  const b = e.target.closest('.name');
  if (b && e.pointerType === 'mouse' && wide.matches && b.dataset.id !== current) peek(b.dataset.id);
});
wide.addEventListener('change', () => peek(current));

// ---------- Работы ----------
let shown = DATA.works;
let at = 0;
const BIG = { '': [0, 7, 14], p: [0, 7], t: [0] };
function drawGrid(kind) {
  shown = DATA.works.filter((w) => !kind || w.kind === kind);
  $('#grid').innerHTML = shown.map((w, i) => `<button type="button" data-i="${i}" class="${BIG[kind].includes(i) ? 'big' : ''}" aria-label="${esc(w.name)}">
    <img src="img/${BIG[kind].includes(i) ? '' : 's/'}${w.img}.webp" alt="${esc(w.name)}" width="460" height="575" loading="lazy"></button>`).join('');
  press($$('#works [data-kind]'), (b) => b.dataset.kind === kind);
}
$('#works .tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) drawGrid(b.dataset.kind); });
const view = $('#view');
function show(i) {
  at = (i + shown.length) % shown.length;
  const w = shown[at];
  $('#viewImg').src = `img/${w.img}.webp`;
  $('#viewImg').alt = w.name;
  $('#viewText').textContent = w.note ? `${w.name}. ${w.note}` : w.name;
}
$('#grid').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { show(+b.dataset.i); view.showModal(); } });
$('.prev', view).addEventListener('click', () => show(at - 1));
$('.next', view).addEventListener('click', () => show(at + 1));
$('.close', view).addEventListener('click', () => view.close());
view.addEventListener('click', (e) => { if (e.target === view) view.close(); });
view.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
let startX = null;
view.addEventListener('touchstart', (e) => { startX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
view.addEventListener('touchend', (e) => {
  if (startX === null) return;
  const dx = e.changedTouches[0].clientX - startX;
  if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1));
});

// ---------- Прайс и ограничения ----------
function drawPrices() {
  $$('.price[data-part]').forEach((dl) => {
    dl.innerHTML = Object.entries(DATA.prices).filter(([, p]) => p.part === dl.dataset.part)
      .map(([id, p]) => `<div><dt>${esc(p.name)}</dt><dd>${priceText(id)}</dd></div>`).join('');
  });
  $$('[data-cost]').forEach((s) => { s.textContent = priceText(s.dataset.cost); });
  const free = Store.get().sketchFree;
  $('#wantSketch').textContent = free ? 'Хочу этот эскиз' : 'Хочу свой эскиз';
}
$('#limits').innerHTML = DATA.limits.map((l, i) => `<li><label><input type="checkbox" value="${i}"><span>${esc(l)}</span></label></li>`).join('');
const marked = () => $$('#limits input:checked').map((i) => DATA.limits[i.value]);
function drawLimits() {
  const n = marked().length;
  $('#limitNote').innerHTML = n
    ? `<b>${n} ${plural(n, 'отметка', 'отметки', 'отметок')}.</b> Это не отказ, но обсудите с Софией до прокола. В сообщение для неё список добавится, в кабинете будет только пометка «есть вопрос по здоровью».`
    : 'Ничего не отмечено. Если сомневаетесь, напишите Софии: она просит не стесняться вопросов.';
}
$('#limits').addEventListener('change', drawLimits);

// ---------- Запись ----------
const form = $('#form');
const want = { kind: 'pierce', date: '', time: '' };
let sketch = false;

// Что отметить в Dikidi. Названия услуг такие же, как на странице Софии
const DK_OTHER = { tattoo: ['Консультация по тату'], care: ['Осмотр', 'Замена / Снятие / Даунсайз', 'Траблшутинг / Лечение проколов', 'Восстановление прокола', 'Чистка украшений'] };
function drawDikidi() {
  const now = listOf(false);
  const later = listOf(true);
  const box = $('#dkList');
  if (want.kind !== 'pierce') {
    box.innerHTML = `<p>${want.kind === 'care' ? 'Отметьте там то, что нужно:' : 'Отметьте там услугу:'}</p><ul>${DK_OTHER[want.kind].map((n) => `<li><b>${n}</b></li>`).join('')}</ul>`;
    return;
  }
  if (!now.length) { box.innerHTML = '<p>Соберите сет на ухе, и здесь появится, какие услуги отметить.</p>'; return; }
  // у Софии несколько проколов могут быть одной услугой, поэтому складываем их вместе
  const groups = new Map();
  now.forEach((i) => { const { dk } = pierceOf(i.id); groups.set(dk, [...(groups.get(dk) || []), i]); });
  const shared = [...groups.values()].some((g) => g.length > 1);
  box.innerHTML = `<p>Отметьте там эти услуги:</p><ul>${[...groups].map(([dk, g]) => `<li><b>${esc(dk)}</b>ваш выбор: ${esc(names(g))}</li>`).join('')}</ul>
    <p>${shared ? 'Несколько ваших проколов там стоят одной услугой. ' : ''}Отправьте Софии и сам сет, чтобы она заранее знала, что вы выбрали. <button type="button" class="link" id="copySet">Скопировать сет</button> <span id="copySetNote" role="status"></span></p>`;
  $('#copySet').addEventListener('click', async () => {
    const text = `Здравствуйте, София! Записываюсь к вам через Dikidi, мой сет: ${names(now)}.${later.length ? ` В следующий раз хочу: ${names(later)}.` : ''}`;
    const ok = await copyText(text);
    $('#copySetNote').innerHTML = ok ? `Скопировано. <a href="${DATA.wa}" target="_blank" rel="noopener">Открыть WhatsApp</a>` : `Скопировать не вышло, вот текст: ${esc(text)}`;
  });
}
function drawMine() {
  drawDikidi();
  const now = listOf(false);
  const later = listOf(true);
  const base = $('#withBase').checked;
  const line = (i) => { const p = pierceOf(i.id); return `<div><dt>${esc(p.name)}</dt><dd>${money(Store.price(p.row))}</dd></div>`; };
  $('#mine').innerHTML = want.kind === 'tattoo'
    ? `${sketch ? '<p>Эскиз со зверем среди листьев.</p>' : '<p>Опишите идею, место и размер в сообщении. Консультация бесплатная.</p>'}<dl class="price"><div><dt>Тату</dt><dd>${priceText('t-min')}</dd></div></dl>`
    : want.kind === 'care'
      ? `<dl class="price">${['c-first', 'c-check', 'c-change', 'c-heal'].map((id) => `<div><dt>${esc(DATA.prices[id].name)}</dt><dd>${priceText(id)}</dd></div>`).join('')}</dl>`
      : now.length
        ? `<dl class="price">${now.map(line).join('')}${base ? `<div><dt>Базовые украшения</dt><dd>${money(sumOf(now, true) - sumOf(now, false))}</dd></div>` : ''}<div><dt>Итого</dt><dd>${money(sumOf(now, base))}</dd></div></dl>${later.length ? `<p class="soft" style="margin-top:14px">В следующий раз: ${esc(names(later))}</p>` : ''}<p style="margin-top:10px"><a class="link" href="#start">Изменить сет</a></p>`
        : '<p>Проколы пока не выбраны. <a class="link" href="#start">Собрать сет на ухе</a> или <a class="link" href="#more">выбрать из списка</a></p>';
}
function drawDays() {
  const days = Array.from({ length: Store.DAYS }, (_, i) => Store.shift(i));
  if (!want.date || !Store.freeTimes(want.date).length) { want.date = days.find((d) => Store.freeTimes(d).length) || ''; want.time = ''; }
  const left = $('#days').scrollLeft;
  $('#days').innerHTML = days.map((d) => `<button type="button" data-date="${d}" aria-pressed="${d === want.date}" ${Store.freeTimes(d).length ? '' : 'disabled'} aria-label="${nice(d)}, ${weekday(d)}">${weekday(d)}<b>${+d.slice(8)}</b>${MONTHS_OF[+d.slice(5, 7) - 1].slice(0, 3)}</button>`).join('');
  $('#days').scrollLeft = left;
  const times = want.date ? Store.freeTimes(want.date) : [];
  if (!times.includes(want.time)) want.time = '';
  $('#times').innerHTML = times.map((t) => `<button type="button" data-time="${t}" aria-pressed="${t === want.time}">${t}</button>`).join('') || 'Свободных окошек пока нет. Напишите Софии в WhatsApp.';
}
$('#days').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { want.date = b.dataset.date; want.time = ''; drawDays(); } });
$('#times').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { want.time = b.dataset.time; press($$('#times button'), (x) => x === b); } });
function setKind(kind) { want.kind = kind; press($$('#kinds button'), (b) => b.dataset.kind === kind); drawMine(); bar(); }
$('#kinds').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { sketch = false; setKind(b.dataset.kind); } });
$('#wantSketch').addEventListener('click', () => { sketch = Store.get().sketchFree; $('#here').open = true; setKind('tattoo'); });
$$('#toBook, #bar .btn').forEach((b) => b.addEventListener('click', () => setKind('pierce')));

function fail(text, field) {
  $('#err').textContent = text;
  $('#err').hidden = false;
  if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
}
form.addEventListener('input', (e) => { e.target.removeAttribute('aria-invalid'); $('#err').hidden = true; });
form.addEventListener('submit', (e) => {
  e.preventDefault();
  $('#err').hidden = true;
  const { name, contact, note } = form.elements;
  const pierce = want.kind === 'pierce';
  const now = pierce ? listOf(false) : [];
  const later = pierce ? listOf(true) : [];
  if (pierce && !now.length) return fail('Выберите хотя бы один прокол на этот визит: на ухе или в списке «Не только ухо».');
  if (!want.time) return fail('Выберите время: нажмите на одно из свободных окошек.');
  if (!name.value.trim()) return fail('Напишите имя, чтобы София знала, как к вам обращаться.', name);
  if (contact.value.trim().length < 3) return fail('Оставьте телефон или ник, чтобы София могла ответить.', contact);
  // окошко могли занять, пока человек заполнял форму
  if (!Store.freeTimes(want.date).includes(want.time)) { drawDays(); return fail('Это окошко только что заняли. Выберите другое.'); }

  const base = $('#withBase').checked;
  const extra = [sketch && want.kind === 'tattoo' ? 'Хочу свободный эскиз со зверем' : '', note.value.trim()].filter(Boolean).join('. ');
  const visit = { id: Store.uid(), name: name.value.trim(), contact: contact.value.trim(), kind: want.kind, now, later, base, date: want.date, time: want.time, note: extra, ask: marked().length > 0, status: 'new', created: Store.today() };
  if (!Store.update((s) => s.visits.push(visit))) return fail('Браузер не дал сохранить запись. Напишите Софии в WhatsApp, ссылка внизу страницы.');

  const text = [
    `Здравствуйте, София! Это ${visit.name}.`,
    `Хочу записаться на ${nice(visit.date)} в ${visit.time}: ${pierce ? names(now) : KINDS[visit.kind].toLowerCase()}.`,
    pierce ? `По прайсу ${money(sumOf(now, base))}${base ? ' с базовыми украшениями' : ', украшение подберём отдельно'}.` : '',
    later.length ? `В следующий раз хочу: ${names(later)}.` : '',
    marked().length ? `Хочу обсудить до записи: ${marked().join(', ').toLowerCase()}.` : '',
    extra ? `${extra}.`.replace(/([.!?])\.$/, '$1') : '',
  ].filter(Boolean).join('\n');
  $('#ways').hidden = true;
  const done = $('#done');
  done.hidden = false;
  done.innerHTML = `<h3>${esc(nice(visit.date))} в ${esc(visit.time)}</h3>
    <p>Заявка уже в кабинете Софии, окошко занято. Дальше она подтверждает запись.</p>
    <pre>${esc(text)}</pre>
    <div class="acts-row"><button type="button" class="btn" id="copyWa">Скопировать и открыть WhatsApp</button>
    <a class="btn line" href="admin.html">Посмотреть в кабинете</a>
    <button type="button" class="link" id="again">Записаться ещё раз</button></div>
    <p class="soft" id="copyNote" role="status"></p>
    <p class="soft">Это пример сайта: заявка сохранилась только в этом браузере, Софии она не отправлена.</p>`;
  done.focus({ preventScroll: true });
  $('#book').scrollIntoView();
  $('#copyWa').addEventListener('click', async () => {
    const ok = await copyText(text);
    $('#copyNote').textContent = ok ? 'Текст скопирован, вставьте его в чат.' : 'Скопировать не вышло. Выделите текст выше и скопируйте вручную.';
    if (ok) open(DATA.wa, '_blank', 'noopener');
  });
  $('#again').addEventListener('click', () => { done.hidden = true; $('#ways').hidden = false; want.time = ''; drawDays(); });
  bar();
});

// ---------- Шапка и полоса с суммой ----------
const seen = { set: true, book: false };
function bar() { $('#bar').classList.toggle('off', seen.set || seen.book || want.kind !== 'pierce' || !listOf(false).length); }
const watch = new IntersectionObserver((list) => { list.forEach((e) => { seen[e.target.id] = e.isIntersecting; }); bar(); });
watch.observe($('#set'));
watch.observe($('#book'));
addEventListener('scroll', () => {
  $('#top').classList.toggle('solid', scrollY > 40);
  if (!matchMedia('(hover: hover)').matches) shine(-2.2 + scrollY / 260);
}, { passive: true });

function all() { drawPrices(); drawSet(); drawDays(); }
drawEar();
peek('nostril');
drawGrid('');
drawLimits();
all();
Store.onChange(all);
