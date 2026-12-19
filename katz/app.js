// Поведение страницы: разбор орнаментов, сборка своего ою, работы, календарь и заявка.

(function () {
  const site = window.SITE;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const press = (el, on) => el.setAttribute('aria-pressed', on);

  // На телефоне Telegram и Instagram открываются приложением, новая вкладка осталась бы пустой
  const isPhone = matchMedia('(pointer: coarse)').matches;
  if (isPhone) $$('a[target=_blank]').forEach((a) => a.removeAttribute('target'));

  const top = $('#top');
  const onScroll = () => top.classList.toggle('solid', scrollY > 30);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Разбор: знак сбоку -> точки и линии на фото ---------- */
  const parse = $('#parse');
  const lines = $('#lines');

  function drawLines() {
    const sign = $('.sign[aria-pressed=true]');
    const box = parse.getBoundingClientRect();
    const s = sign.getBoundingClientRect();
    const fromLeft = !!sign.closest('.left');
    const x1 = (fromLeft ? s.right + 10 : s.left - 10) - box.left;
    const y1 = s.top + s.height / 2 - box.top;
    lines.innerHTML = $$('.point.on').map((p) => {
      // центр точки считаем от фото: сама точка в этот момент ещё увеличивается
      const b = p.parentNode.getBoundingClientRect();
      const x2 = b.left - box.left + parseFloat(p.style.left) / 100 * b.width;
      const y2 = b.top - box.top + parseFloat(p.style.top) / 100 * b.height;
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
    }).join('');
  }
  function showSign(id) {
    $$('.sign').forEach((b) => press(b, b.dataset.oyu === id));
    $$('.point').forEach((p) => p.classList.toggle('on', p.dataset.oyu === id));
    drawLines();
  }
  $$('.sign').forEach((b) => b.addEventListener('click', () => showSign(b.dataset.oyu)));
  showSign('balyq');
  new ResizeObserver(drawLines).observe(parse);
  if (document.fonts) document.fonts.ready.then(drawLines);

  /* ---------- Свой ою: знаки складываются в столбик по оси ---------- */
  const HEIGHT = { balyq: 120, qaz: 112, qoshqar: 112, tuie: 130, arrow: 168 };
  let picked = ['qoshqar', 'tuie'];
  let red = true;
  let flip = false;
  let useSketch = false; // набросок попадает в заявку только после кнопки «Записаться с наброском»
  const oyuById = (id) => site.oyu.find((o) => o.id === id);

  // Маленький ромб «рыбий глаз» между знаками
  const gem = (y, r) =>
    `<path class="${red ? 'red' : ''}" d="M0 ${y}Q${r * .25} ${y + r * .75} ${r * .6} ${y + r}Q${r * .25} ${y + r * 1.25} 0 ${y + r * 2}Q${-r * .25} ${y + r * 1.25} ${-r * .6} ${y + r}Q${-r * .25} ${y + r * .75} 0 ${y}Z"/>`;

  function drawTotem() {
    let out = gem(0, 17);
    let y = 42;
    picked.forEach((id, i) => {
      const [w0, h0] = site.size[id];
      const h = HEIGHT[id];
      const w = w0 / h0 * h;
      const one = (x) => `<use href="#o-${id}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
      // гусиная шея сама несимметрична, поэтому рядом ставим её отражение
      const shape = id === 'qaz' ? one(4) + `<g transform="scale(-1 1)">${one(4)}</g>` : one(-w / 2);
      out += `<g class="${red && i % 2 ? 'red' : ''}">${shape}</g>`;
      const dot = (id === 'qaz' ? w + 4 : w / 2) + 15;
      out += `<circle cx="${dot}" cy="${y + h / 2}" r="3.6"/><circle cx="${-dot}" cy="${y + h / 2}" r="3.6"/>`;
      y += h + 9;
      if (i < picked.length - 1) { out += gem(y, 9); y += 27; }
    });
    let height;
    if (flip) { // вторая половина: отражение первой по горизонтали
      out += `<g transform="translate(0 ${2 * y}) scale(1 -1)">${out}</g>`;
      height = 2 * y;
    } else {
      out += gem(y, 17);
      height = y + 34;
    }
    const half = Math.max(height * .4, 110);
    const svg = $('#totem');
    svg.setAttribute('viewBox', `${-half} 0 ${half * 2} ${height}`);
    svg.innerHTML = out;

    $$('.part').forEach((b) => press(b, picked.includes(b.dataset.oyu)));
    $('#sum').innerHTML = picked.map((id) => `<li><b>${oyuById(id).kz}</b>: ${oyuById(id).short}</li>`).join('');
    ticket();
  }
  $$('.part').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.oyu;
    if (!picked.includes(id)) picked = [...picked, id].slice(-4); // пятый вытесняет самый первый
    else if (picked.length > 1) picked = picked.filter((x) => x !== id); // один знак всегда остаётся
    drawTotem();
  }));
  $('#t-red').addEventListener('click', () => { red = !red; press($('#t-red'), red); drawTotem(); });
  $('#t-flip').addEventListener('click', () => { flip = !flip; press($('#t-flip'), flip); drawTotem(); });

  /* ---------- Работы: фильтр и просмотр ---------- */
  const works = $$('.work');
  $$('.filter').forEach((btn) => btn.addEventListener('click', () => {
    const f = btn.dataset.filter;
    $$('.filter').forEach((b) => press(b, b === btn));
    $('#works').classList.toggle('picked', f !== 'Все');
    works.forEach((el) => {
      el.hidden = !(f === 'Все' || (f === 'С красным' ? 'red' in el.dataset : el.dataset.zone === f));
    });
  }));

  const viewer = $('#viewer');
  let opened = 0;
  function openWork(i) {
    opened = i;
    const w = site.works[i];
    $('#v-img').src = 'img/' + w.img + '.webp';
    $('#v-img').alt = 'Тату: ' + w.name;
    $('#v-name').textContent = w.name;
    if (!viewer.open) viewer.showModal();
  }
  function step(dir) { // листаем только видимые работы
    const visible = works.filter((el) => !el.hidden).map((el) => +el.dataset.i);
    openWork(visible[(visible.indexOf(opened) + dir + visible.length) % visible.length]);
  }
  works.forEach((el) => $('button', el).addEventListener('click', () => openWork(+el.dataset.i)));
  $('#v-prev').addEventListener('click', () => step(-1));
  $('#v-next').addEventListener('click', () => step(1));
  $('#v-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', (e) => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
  let startX = 0; // листание свайпом
  viewer.addEventListener('touchstart', (e) => { startX = e.changedTouches[0].clientX; }, { passive: true });
  viewer.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1);
  });

  /* ---------- Календарь (демо: занятые дни придуманы) ---------- */
  const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let shift = today.getDate() > 24 ? 1 : 0; // в конце месяца сразу показываем следующий
  let day = null;
  let time = '';
  const dayText = (d) => d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'long' });
  const isBusy = (d) => (d.getDate() * 7 + d.getMonth() * 5) % 11 < 4;
  const slotBusy = (d, i) => (d.getDate() + i * 3) % 4 === 0;

  function drawMonth() {
    const first = new Date(today.getFullYear(), today.getMonth() + shift, 1);
    const total = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    $('#month').textContent = MONTHS[first.getMonth()] + ' ' + first.getFullYear();
    $('#m-prev').disabled = shift === 0;
    $('#m-next').disabled = shift === 2;
    const box = $('#days');
    box.innerHTML = '';
    for (let n = 1; n <= total; n++) {
      const d = new Date(first.getFullYear(), first.getMonth(), n);
      const past = d <= today;
      const busy = !past && isBusy(d);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'day' + (busy ? ' busy' : '');
      b.textContent = n;
      b.disabled = past || busy;
      b.setAttribute('aria-label', dayText(d) + (busy ? ', занято' : ''));
      press(b, !!day && +d === +day);
      if (n === 1) b.style.gridColumnStart = (first.getDay() + 6) % 7 + 1; // неделя с понедельника
      b.addEventListener('click', () => { day = d; time = ''; drawMonth(); drawSlots(); ticket(); });
      box.append(b);
    }
  }
  function drawSlots() {
    const box = $('#slots');
    box.hidden = !day;
    box.innerHTML = '';
    site.slots.forEach((t, i) => {
      if (slotBusy(day, i)) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot';
      b.textContent = t;
      press(b, t === time);
      b.addEventListener('click', () => { time = t; drawSlots(); ticket(); });
      box.append(b);
    });
  }
  $('#m-prev').addEventListener('click', () => { shift--; drawMonth(); });
  $('#m-next').addEventListener('click', () => { shift++; drawMonth(); });

  /* ---------- Заявка ---------- */
  const form = $('#book');
  const status = $('#status');
  let sheet = '';
  const val = (name) => (form.elements[name].value || '').trim();
  const service = () => form.querySelector('[name=service]:checked');
  const isTattoo = () => 'tattoo' in service().dataset;

  function ticket() { // собирает текст заявки и показывает его
    const s = service().value;
    $('#where').hidden = !isTattoo();
    const out = ['Здравствуйте, Жания! Хочу записаться.'];
    out.push(s + (s === 'Свободный эскиз' && sheet ? ': лист «' + sheet + '»' : ''));
    if (isTattoo()) {
      const size = val('size').replace(/\s*см\.?$/i, '');
      const where = [val('zone'), size && size + ' см'].filter(Boolean).join(', ');
      if (where) out.push(where);
    }
    if (useSketch && (s === 'Индивидуальный эскиз' || s === 'Консультация')) {
      out.push('Мой набросок: ' + picked.map((id) => oyuById(id).kz).join(' + ') + (red ? ', с красным' : ', чёрный') + (flip ? ', отражён вниз' : ''));
    }
    out.push('День: ' + (day ? dayText(day) + (time ? ', ' + time : '') : 'пока не выбран'));
    if (val('idea')) out.push(val('idea'));
    if (val('name')) out.push('Меня зовут ' + val('name') + '.');
    $('#ticket').textContent = out.join('\n');
    return out.join('\n');
  }
  form.addEventListener('input', () => {
    if (val('name')) form.elements.name.removeAttribute('aria-invalid');
    ticket();
  });

  function goBook(name) { // выбрать услугу и перейти к записи
    $$('[name=service]').find((x) => x.value === name).checked = true;
    ticket();
    $('#zapis').scrollIntoView();
  }
  $('#take').addEventListener('click', () => { useSketch = true; goBook('Индивидуальный эскиз'); });
  $$('[data-sheet]').forEach((b) => b.addEventListener('click', () => { sheet = b.dataset.sheet; goBook('Свободный эскиз'); }));
  $$('[data-service]').forEach((b) => b.addEventListener('click', () => goBook(b.dataset.service)));

  function say(text, bad) {
    status.textContent = text;
    status.classList.toggle('err', !!bad);
  }
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) { // запасной способ для старых браузеров
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0';
      document.body.append(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
      return ok;
    }
  }
  function ready() { // имя обязательно; если выбран день, нужно и время
    if (!val('name')) {
      form.elements.name.setAttribute('aria-invalid', 'true');
      form.elements.name.focus();
      say('Напишите имя, чтобы Жания знала, к кому обращаться.', true);
      return false;
    }
    if (day && !time) {
      say('Выберите время под календарём.', true);
      return false;
    }
    return true;
  }
  const openUrl = (url) => window.open(url, isPhone ? '_self' : '_blank', 'noopener');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!ready()) return;
    say('Открываю Telegram, текст заявки уже внутри. Останется нажать «Отправить».');
    openUrl(site.telegram + '?text=' + encodeURIComponent(ticket()));
  });
  $('#to-direct').addEventListener('click', async () => {
    if (!ready()) return;
    if (!await copyText(ticket())) {
      say('Не получилось скопировать. Выделите текст заявки и скопируйте вручную.', true);
      return;
    }
    say('Заявка скопирована. Вставьте её в директ и отправьте.');
    setTimeout(() => openUrl(site.direct), 500);
  });

  drawMonth();
  drawTotem();
})();
