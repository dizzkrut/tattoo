// Поведение страницы: фильтр работ, просмотр фото, ползунок «до/после», чек и заявка.

(function () {
  const site = window.SITE;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  // На телефоне Instagram и 2ГИС открываются приложением, и новая вкладка осталась бы пустой.
  // Поэтому там открываем ссылки в этой же вкладке: сайт остаётся на месте.
  const isPhone = matchMedia('(pointer: coarse)').matches;
  if (isPhone) $$('a[target=_blank]').forEach((a) => a.removeAttribute('target'));

  /* ---------- Работы: фильтр и «показать ещё» ---------- */
  const works = $$('.work');
  const grid = $('.works-grid');
  const moreBtn = $('#more');
  let current = 'Все';
  let expanded = false;

  function showWorks() {
    const all = current === 'Все';
    works.forEach((el, i) => {
      el.hidden = all ? !expanded && i >= site.shown : el.dataset.style !== current;
    });
    grid.classList.toggle('filtered', !all); // в фильтре все плитки одного размера
    moreBtn.hidden = !all || expanded;
  }

  $$('.filter').forEach((btn) => btn.addEventListener('click', () => {
    current = btn.dataset.filter;
    $$('.filter').forEach((b) => b.setAttribute('aria-pressed', b === btn));
    showWorks();
  }));
  moreBtn.addEventListener('click', () => {
    expanded = true;
    showWorks();
    works[site.shown].focus({ preventScroll: true });
  });

  /* ---------- Просмотр фото ---------- */
  const viewer = $('#viewer');
  const viewerImg = $('img', viewer);
  let opened = 0;

  function openWork(i) {
    opened = i;
    viewerImg.src = 'img/' + site.works[i].img + '.webp';
    viewerImg.alt = site.works[i].name;
    $('#viewer-name').textContent = site.works[i].name;
    if (!viewer.open) viewer.showModal();
  }

  // Листаем только те работы, которые сейчас видны в сетке
  function step(dir) {
    const visible = works.filter((el) => !el.hidden).map((el) => +el.dataset.i);
    const at = visible.indexOf(opened);
    openWork(visible[(at + dir + visible.length) % visible.length]);
  }

  works.forEach((el) => el.addEventListener('click', () => openWork(+el.dataset.i)));
  $('#prev').addEventListener('click', () => step(-1));
  $('#next').addEventListener('click', () => step(1));
  $('#close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', (e) => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });

  let touchX = 0;
  viewer.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  viewer.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 45) step(dx < 0 ? 1 : -1);
  });

  /* ---------- Ползунок «до/после» ---------- */
  const range = $('#cover-range');
  const cover = $('#cover');
  const setCover = () => {
    cover.style.setProperty('--cut', range.value + '%');
    $('.l', cover).style.opacity = range.value < 25 ? 0 : 1; // подпись прячем, когда её фото закрыто
    $('.r', cover).style.opacity = range.value > 70 ? 0 : 1;
  };
  range.addEventListener('input', setCover);
  setCover();

  // Ведём линию за пальцем или мышью из любого места фото. Вертикальное движение листает страницу.
  let startX = null;
  let dragging = false;
  const moveTo = (x) => {
    const box = cover.getBoundingClientRect();
    range.value = (x - box.left) / box.width * 100; // меньше 0 и больше 100 браузер обрежет сам
    setCover();
  };
  cover.addEventListener('pointerdown', (e) => {
    startX = e.clientX;
    dragging = false;
    cover.setPointerCapture(e.pointerId);
  });
  cover.addEventListener('pointermove', (e) => {
    if (startX === null) return;
    if (Math.abs(e.clientX - startX) > 4) dragging = true;
    if (dragging) moveTo(e.clientX);
  });
  cover.addEventListener('pointerup', (e) => {
    if (startX !== null && !dragging) moveTo(e.clientX); // простое касание
    startX = null;
  });
  cover.addEventListener('pointercancel', () => { startX = null; });

  /* ---------- Чек ---------- */
  const form = $('#order');
  const lines = $('#receipt-lines');
  let sketch = ''; // название выбранного эскиза
  const money = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
  const val = (name) => new FormData(form).get(name) || '';

  function row(left, right, cls) {
    const li = document.createElement('li');
    if (cls) li.className = cls;
    [left, right].forEach((text) => {
      const span = document.createElement('span');
      span.textContent = text;
      li.append(span);
    });
    return li;
  }

  function printReceipt() {
    const place = site.places.find((p) => p.name === val('place'));
    const long = val('size') === 'Рукав или вся спина';
    const insults = long ? 70000 : 35000; // обе суммы из её постов

    lines.replaceChildren(
      row(place.joke, money(place.sum)),
      row(long ? 'Оскорбления, несколько часов' : 'Оскорбления', money(insults)),
      row('Горилла, манго', 'несёте вы'),
      row('Тату: ' + (sketch || val('style')).toLowerCase(), 'в подарок', 'gift'),
      row('Итого', money(place.sum + insults), 'total')
    );

    // Перезапускаем анимацию печати
    const paper = $('#receipt');
    paper.classList.remove('printing');
    void paper.offsetWidth;
    paper.classList.add('printing');
  }

  // Текст заявки серьёзный: шутки остаются в чеке
  function requestText() {
    const name = val('name').trim();
    const idea = val('idea').trim();
    return [
      'Здравствуйте, Карина! Хочу ' + (sketch ? 'ваш эскиз «' + sketch + '».' : 'татуировку.'),
      'Место: ' + val('place').toLowerCase(),
      'Размер: ' + val('size').toLowerCase(),
      !sketch && 'Стиль: ' + val('style').toLowerCase(),
      idea && 'Идея: ' + idea,
      name && 'Меня зовут ' + name + '.'
    ].filter(Boolean).join('\n');
  }

  const showRequest = () => { $('#request').textContent = requestText(); };

  form.addEventListener('input', showRequest);
  form.addEventListener('change', (e) => {
    if (e.target.type === 'radio') printReceipt();
  });

  // Сначала старый способ: он срабатывает сразу и работает во встроенных браузерах.
  // Если не вышло, пробуем современный.
  function copy(text) {
    const field = document.createElement('textarea');
    field.value = text;
    field.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.append(field);
    field.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    field.remove();
    if (ok || !navigator.clipboard) return Promise.resolve(ok);
    return navigator.clipboard.writeText(text).then(() => true, () => false);
  }

  // Копирует текст и открывает директ. done получает true, если скопировать вышло.
  function sendToDirect(text, done) {
    const copied = copy(text);
    // Открываем сразу, без ожидания: иначе браузер не посчитает это нажатием
    if (isPhone) location.href = site.direct;
    else window.open(site.direct, '_blank', 'noopener');
    copied.then(done);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    sendToDirect(requestText(), (ok) => {
      $('#status').textContent = ok
        ? 'Заявка скопирована. Вставьте её в директ и отправьте.'
        : 'Скопировать не вышло. Выделите текст заявки ниже и вставьте его в директ.';
      if (!ok) $('#request-box').open = true;
    });
  });

  /* ---------- Выбор эскиза: ссылка прокрутит к форме, а мы её заполним ---------- */
  function setSketch(name) {
    sketch = name;
    $('#picked').hidden = !name;
    $('#style-set').hidden = !!name; // у готового эскиза стиль уже есть
    if (name) {
      $('[name=place][value="Спина"]', form).checked = true;
      $('[name=size][value="Рукав или вся спина"]', form).checked = true;
    }
    printReceipt();
    showRequest();
  }
  $('#pick').addEventListener('click', () => setSketch('Кролик-дракон'));
  $('#unpick').addEventListener('click', () => setSketch(''));

  /* ---------- Обучение: готовое сообщение ---------- */
  $('#ask-school').addEventListener('click', () => sendToDirect(site.schoolText, (ok) => {
    $('#school-status').textContent = ok
      ? 'Сообщение скопировано. Вставьте его в директ и отправьте.'
      : 'Скопировать не вышло. Напишите в директ: «' + site.schoolText + '»';
  }));

  printReceipt();
  showRequest();
})();
