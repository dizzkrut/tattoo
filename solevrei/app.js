// Поведение страницы: шапка, примерка эскиза на мраморе, стадии работы, фильтр, просмотр и заявка.

(function () {
  const site = window.SITE;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  // На телефоне Instagram открывается приложением, и новая вкладка осталась бы пустой.
  // Поэтому там открываем ссылки в этой же вкладке: сайт остаётся на месте.
  const isPhone = matchMedia('(pointer: coarse)').matches;
  if (isPhone) $$('a[target=_blank]').forEach((a) => a.removeAttribute('target'));

  /* ---------- Шапка: появляется фон при прокрутке ---------- */
  const top = $('#top');
  const onScroll = () => top.classList.toggle('solid', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Примерка: эскиз можно двигать, крутить и менять размер ---------- */
  const marble = $('#marble');
  const ink = $('#ink');
  const sizeInput = $('#ink-size');
  const turnInput = $('#ink-turn');
  const START = { x: 42, y: 50, size: 100, turn: 0, flip: 1 };
  let pose = { ...START };
  let sketch = 0;

  // x и y в процентах от мрамора: рисунок остаётся на месте при любой ширине экрана
  function paintInk() {
    ink.style.left = pose.x + '%';
    ink.style.top = pose.y + '%';
    ink.style.width = site.sketches[sketch].w * pose.size / 100 + '%';
    ink.style.transform = `translate(-50%, -50%) rotate(${pose.turn}deg) scaleX(${pose.flip})`;
  }
  function chooseSketch(i) {
    sketch = i;
    const s = site.sketches[i];
    ink.src = 'img/ink/' + s.id + '.webp';
    ink.alt = 'Эскиз «' + s.name + '» на мраморе';
    $$('.sketch').forEach((el) => el.setAttribute('aria-pressed', +el.dataset.i === i));
    $('#ink-name').textContent = s.name;
    resetInk();
  }
  function resetInk() {
    pose = { ...START };
    sizeInput.value = pose.size;
    turnInput.value = pose.turn;
    paintInk();
  }
  $$('.sketch').forEach((el) => el.addEventListener('click', () => chooseSketch(+el.dataset.i)));
  sizeInput.addEventListener('input', () => { pose.size = +sizeInput.value; paintInk(); });
  turnInput.addEventListener('input', () => { pose.turn = +turnInput.value; paintInk(); });
  $('#ink-flip').addEventListener('click', () => { pose.flip *= -1; paintInk(); });
  $('#ink-reset').addEventListener('click', resetInk);

  let drag = null; // откуда начали тащить
  ink.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    drag = { id: e.pointerId, px: e.clientX, py: e.clientY, x: pose.x, y: pose.y };
    ink.setPointerCapture(e.pointerId);
  });
  ink.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const r = marble.getBoundingClientRect();
    pose.x = clamp(drag.x + (e.clientX - drag.px) / r.width * 100, 0, 100);
    pose.y = clamp(drag.y + (e.clientY - drag.py) / r.height * 100, 0, 100);
    paintInk();
  });
  ['pointerup', 'pointercancel'].forEach((t) => ink.addEventListener(t, () => { drag = null; }));
  ink.addEventListener('keydown', (e) => { // стрелками с клавиатуры
    const move = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key];
    if (!move) return;
    e.preventDefault();
    pose.x = clamp(pose.x + move[0], 0, 100);
    pose.y = clamp(pose.y + move[1], 0, 100);
    paintInk();
  });
  chooseSketch(0);

  /* ---------- Стадии одной работы: контур, тени, готово ---------- */
  const stageInput = $('#stage');
  const layers = $$('.stage-pic img');
  const stageButtons = $$('[data-stage]');
  function paintStage() {
    const v = +stageInput.value / 100; // от 0 до 2
    layers[1].style.opacity = clamp(v, 0, 1);
    layers[2].style.opacity = clamp(v - 1, 0, 1);
    stageButtons.forEach((b) => b.setAttribute('aria-pressed', +b.dataset.stage === Math.round(v)));
    stageInput.setAttribute('aria-valuetext', stageButtons[Math.round(v)].textContent);
  }
  stageInput.addEventListener('input', paintStage);
  stageButtons.forEach((b) => b.addEventListener('click', () => {
    const to = b.dataset.stage * 100;
    if (reduceMotion) { stageInput.value = to; paintStage(); return; }
    const from = +stageInput.value;
    const t0 = performance.now();
    (function tick(now) {
      const k = clamp((now - t0) / 600, 0, 1);
      stageInput.value = from + (to - from) * k;
      paintStage();
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }));
  paintStage();

  /* ---------- Все работы: фильтр ---------- */
  const cards = $$('.card');
  let current = 'Все';
  function showCards() {
    cards.forEach((el) => { el.hidden = current !== 'Все' && el.dataset.group !== current; });
  }
  function setFilter(name) {
    current = name;
    $$('.filter').forEach((b) => b.setAttribute('aria-pressed', b.dataset.filter === name));
    showCards();
  }
  $$('.filter').forEach((btn) => btn.addEventListener('click', () => setFilter(btn.dataset.filter)));

  /* ---------- Просмотр работы ---------- */
  const viewer = $('#viewer');
  let opened = 0;
  function openWork(i) {
    const w = site.works[i];
    opened = i;
    $('#v-img').src = 'img/' + w.img + '.webp';
    $('#v-img').alt = w.name + '. ' + w.note;
    $('#v-name').textContent = w.name;
    $('#v-name').className = /^[\x20-\x7e]+$/.test(w.name) ? 'script' : 'serif';
    $('#v-group').textContent = w.group;
    $('#v-note').textContent = w.note;
    if (!viewer.open) viewer.showModal();
  }
  // Листаем только те работы, которые сейчас показывает фильтр
  function step(dir) {
    const visible = cards.filter((el) => !el.hidden).map((el) => +el.dataset.i);
    const at = visible.indexOf(opened);
    openWork(visible[(at + dir + visible.length) % visible.length]);
  }
  cards.forEach((el) => $('.card-btn', el).addEventListener('click', () => openWork(+el.dataset.i)));
  $$('[data-open]').forEach((el) => el.addEventListener('click', () => {
    setFilter('Все');
    openWork(site.works.findIndex((w) => w.img === el.dataset.open));
  }));
  $('#v-prev').addEventListener('click', () => step(-1));
  $('#v-next').addEventListener('click', () => step(1));
  $('#v-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', (e) => { if (e.target === viewer) viewer.close(); }); // клик по тёмному полю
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

  /* ---------- Заявка: собираем сообщение для директа ---------- */
  const form = $('#order');
  const msg = $('#msg');
  const status = $('#status');
  const val = (name) => (form.elements[name].value || '').trim();
  const radio = (name) => (form.querySelector('input[name=' + name + ']:checked') || {}).value || '';
  let wanted = ''; // что выбрали на странице: работа или эскиз

  function want(text) {
    wanted = text;
    $('#wanted').hidden = !text;
    $('#wanted-name').textContent = text;
    buildMessage();
    if (text) $('#zapis').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  $$('[data-want]').forEach((el) => el.addEventListener('click', () => want('в духе работы «' + el.dataset.want + '»')));
  $('#ink-want').addEventListener('click', () => want('эскиз «' + site.sketches[sketch].name + '»'));
  $('#v-want').addEventListener('click', () => {
    const w = site.works[opened];
    viewer.close();
    want('в духе работы «' + w.name + '»');
  });
  $('#wanted-clear').addEventListener('click', () => want(''));

  function buildMessage() {
    const lines = ['Здравствуйте, Софи! Хочу записаться на тату.'];
    if (wanted) lines.push('Понравилось: ' + wanted);
    if (val('idea')) lines.push('Идея: ' + val('idea'));
    lines.push('Место: ' + radio('place').toLowerCase());
    lines.push('Размер: ' + radio('size').toLowerCase());
    lines.push('Меня зовут ' + (val('name') || '…'));
    msg.textContent = lines.join('\n');
    return msg.textContent;
  }
  form.addEventListener('input', () => { buildMessage(); say(''); });
  buildMessage();

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) { // запасной способ для старых браузеров и http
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
    form.elements.name.setAttribute('aria-invalid', !!bad);
  }

  async function send(openDirect) {
    if (!val('name')) {
      say('Напишите, как вас зовут, чтобы Софи знала, к кому обращаться.', true);
      form.elements.name.focus();
      return;
    }
    const ok = await copyText(buildMessage());
    if (!ok) { say('Не получилось скопировать. Выделите текст сообщения и скопируйте вручную.'); return; }
    if (openDirect) {
      say('Текст скопирован. Открываю директ: вставьте его и отправьте.');
      setTimeout(() => window.open(site.direct, isPhone ? '_self' : '_blank', 'noopener'), 500);
    } else {
      say('Текст скопирован. Вставьте его в директ @' + site.handle + '.');
    }
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); send(true); });
  $('#copy-only').addEventListener('click', () => send(false));
})();
