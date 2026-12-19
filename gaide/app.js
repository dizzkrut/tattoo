// Поведение страницы: свет на первом экране, созвездие работ, просмотр и запись.

(function () {
  const site = window.SITE;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // На телефоне Instagram открывается приложением, и новая вкладка осталась бы пустой.
  // Поэтому там открываем ссылки в этой же вкладке: сайт остаётся на месте.
  const isPhone = matchMedia('(pointer: coarse)').matches;
  if (isPhone) $$('a[target=_blank]').forEach((a) => a.removeAttribute('target'));

  /* ---------- Свет: звезда меняет фото и цвет подсветки всего сайта ---------- */
  const lights = $$('.light');
  lights.forEach((btn) => btn.addEventListener('click', () => {
    const id = btn.dataset.light;
    document.documentElement.dataset.light = id;
    lights.forEach((b) => b.setAttribute('aria-pressed', b === btn));
    $$('.hero-photo img').forEach((img) => {
      const on = img.dataset.light === id;
      img.classList.toggle('on', on);
      if (on) img.removeAttribute('aria-hidden');
      else img.setAttribute('aria-hidden', 'true');
    });
  }));

  /* ---------- Созвездие: раскладка змейкой и линия через звёзды ---------- */
  const works = $$('.work');
  const sky = $('#sky');
  const lit = $('.sky-line .lit');
  const faint = $('.sky-line .faint');
  const narrow = matchMedia('(max-width: 760px)');
  const SHIFT = { wide: [0, 64, 18, 84], narrow: [0, 36] }; // сдвиг колонок вниз, чтобы линия «гуляла»
  let current = 'Все';
  let visible = works;
  let points = [];
  let litAt = []; // на какой доле линии стоит каждая звезда

  function layout() {
    const shift = narrow.matches ? SHIFT.narrow : SHIFT.wide;
    const cols = shift.length;
    visible = works.filter((el) => current === 'Все' || el.dataset.group === current);
    works.forEach((el) => { el.hidden = !visible.includes(el); });

    visible.forEach((el, i) => {
      const row = Math.floor(i / cols);
      const inRow = i % cols;
      const col = row % 2 ? cols - 1 - inRow : inRow; // каждый второй ряд идёт справа налево
      el.style.gridArea = (row + 1) + ' / ' + (col + 1);
      el.style.setProperty('--dy', shift[col] + 'px');
    });

    const base = sky.getBoundingClientRect();
    points = visible.map((el) => {
      const r = el.getBoundingClientRect(); // звезда стоит в левом верхнем углу фото
      return [r.left - base.left, r.top - base.top];
    });
    const d = 'M' + points.map((p) => p.map(Math.round).join(' ')).join('L');
    lit.setAttribute('d', d);
    faint.setAttribute('d', d);

    const steps = points.map((p, i) => (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0));
    const total = steps.reduce((a, b) => a + b, 0) || 1;
    let sum = 0;
    litAt = steps.map((s) => (sum += s) / total);
    drawLine();
  }

  // Линия дорисовывается по мере прокрутки, звёзды загораются, когда она до них доходит
  function drawLine() {
    const r = sky.getBoundingClientRect();
    const first = points[0][1];
    const last = points[points.length - 1][1];
    const eye = innerHeight * 0.72 - r.top; // уровень взгляда внутри блока
    const part = reduceMotion ? 1 : Math.min(1, Math.max(0, (eye - first) / Math.max(last - first, 1)));
    lit.style.strokeDashoffset = 1 - part;
    visible.forEach((el, i) => el.classList.toggle('lit', reduceMotion || (eye > first && part >= litAt[i] - 0.001)));
  }

  $$('.filter').forEach((btn) => btn.addEventListener('click', () => {
    current = btn.dataset.filter;
    $$('.filter').forEach((b) => b.setAttribute('aria-pressed', b === btn));
    layout();
  }));
  new ResizeObserver(layout).observe(sky);

  /* ---------- Прокрутка: фон шапки и линия созвездия ---------- */
  const head = $('#top');
  let waiting = false;
  function onScroll() {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => {
      waiting = false;
      head.classList.toggle('solid', scrollY > 40);
      drawLine();
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  layout();
  onScroll();

  /* ---------- Просмотр работы ---------- */
  const viewer = $('#viewer');
  let opened = 0;

  function openWork(i) {
    const w = site.works[i];
    opened = i;
    $('#v-img').src = 'img/' + w.img + '.webp';
    $('#v-img').alt = w.name + ', тату';
    $('#v-name').textContent = w.name;
    $('#v-date').textContent = w.date + (w.mark ? ', ' + w.mark.toLowerCase() : '');
    $('#v-note').textContent = w.note;
    if (!viewer.open) viewer.showModal();
  }
  // Листаем только работы, которые сейчас показывает фильтр
  function step(dir) {
    const ids = visible.map((el) => +el.dataset.i);
    openWork(ids[(ids.indexOf(opened) + dir + ids.length) % ids.length]);
  }

  works.forEach((el) => $('.work-btn', el).addEventListener('click', () => openWork(+el.dataset.i)));
  $('#v-prev').addEventListener('click', () => step(-1));
  $('#v-next').addEventListener('click', () => step(1));
  $('#v-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', (e) => { // клик по тёмному полю
    if (e.target === viewer || e.target.classList.contains('viewer-in')) viewer.close();
  });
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

  /* ---------- Запись: собираем сообщение для директа ---------- */
  const form = $('#order');
  const msg = $('#msg');
  const status = $('#status');
  const nameInput = form.elements.name;
  const ideaInput = form.elements.idea;

  function buildMessage() {
    const name = nameInput.value.trim();
    const idea = ideaInput.value.trim();
    const lines = ['Привет, Гайдэ! Хочу записаться на консультацию.'];
    lines.push('Меня зовут ' + (name || '…'));
    lines.push('Место: ' + form.elements.place.value.toLowerCase());
    if (idea) lines.push('Идея: ' + idea);
    msg.textContent = lines.join('\n');
    return msg.textContent;
  }
  form.addEventListener('input', () => {
    if (nameInput.value.trim() && nameInput.hasAttribute('aria-invalid')) {
      nameInput.removeAttribute('aria-invalid');
      say('');
    }
    buildMessage();
  });
  buildMessage();

  // «Хочу в таком стиле»: переносим работу в поле с идеей
  $('#v-want').addEventListener('click', () => {
    ideaInput.value = 'в стиле работы «' + site.works[opened].name + '»';
    buildMessage();
    viewer.close();
    $('#zapis').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) { // запасной способ для старых браузеров
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
      return ok;
    }
  }
  function say(text, bad) {
    status.textContent = text;
    status.classList.toggle('err', !!bad);
  }

  async function send(openDirect) {
    if (!nameInput.value.trim()) {
      say('Напиши, как тебя зовут, чтобы было понятно, к кому обращаться.', true);
      nameInput.setAttribute('aria-invalid', 'true');
      nameInput.focus();
      return;
    }
    const ok = await copyText(buildMessage());
    if (!ok) { say('Скопировать не получилось. Выдели текст выше и скопируй вручную.', true); return; }
    if (openDirect) {
      say('Скопировано. Открываю директ: вставь текст и отправь.');
      setTimeout(() => window.open(site.direct, isPhone ? '_self' : '_blank', 'noopener'), 500);
    } else {
      say('Скопировано. Вставь текст в директ @' + site.handle + '.');
    }
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); send(true); });
  $('#copy-only').addEventListener('click', () => send(false));
})();
