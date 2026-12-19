// Поведение страницы: шум и тишина, занавес, действующие лица, спираль, просмотр, записка в директ.

(function () {
  const site = window.SITE;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (n) => Math.min(1, Math.max(0, n));

  // На телефоне Instagram открывается приложением, и новая вкладка осталась бы пустой
  const isPhone = matchMedia('(pointer: coarse)').matches;
  if (isPhone) $$('a[target=_blank]').forEach((a) => a.removeAttribute('target'));

  /* ---------- Первый экран: шум сомнений и «Тссс» ---------- */
  const hero = $('#hero');
  const shush = $('#shush');
  let autoHush = 0;

  function setHush(on) {
    clearTimeout(autoHush);
    hero.classList.toggle('hush', on);
    shush.textContent = on ? 'Пошуметь ещё' : 'Тссс…';
  }

  // Звук «тссс»: короткий тихий шум, собирается в браузере, без файла
  function playShush() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    const ctx = new Audio();
    const length = 0.9; // секунды
    const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * length), ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 5200;
    filter.Q.value = 0.8;
    const volume = ctx.createGain();
    volume.gain.setValueAtTime(0.0001, ctx.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 0.08);
    volume.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + length);
    noise.connect(filter).connect(volume).connect(ctx.destination);
    noise.onended = () => ctx.close();
    noise.start();
  }

  shush.addEventListener('click', () => {
    const on = !hero.classList.contains('hush');
    setHush(on);
    if (on) playShush();
  });
  if (reduceMotion) setHush(true);
  else autoHush = setTimeout(() => setHush(true), 7500); // если не нажали, зал успокоится сам

  /* ---------- Прокрутка: шапка, занавес, спираль ---------- */
  const bar = $('#bar');
  const curtain = $('#curtain');
  const twist = $('#twist');
  let waiting = false;

  function onScroll() {
    waiting = false;
    // Пока занавес на весь экран, шапка прозрачная, чтобы не закрывать ткань. В остальных местах у неё есть фон
    const drape = curtain.getBoundingClientRect();
    bar.classList.toggle('solid', scrollY > 30 && (drape.top > 0 || drape.bottom < 70));
    if (scrollY > innerHeight * 0.35 && !hero.classList.contains('hush')) setHush(true);

    const box = curtain.getBoundingClientRect();
    const path = box.height - innerHeight;
    // Открываемся на первых 70% пути, потом сцена немного стоит открытой
    const open = reduceMotion ? 1 : clamp(-box.top / (path * 0.7));
    curtain.style.setProperty('--open', (open * open * (3 - 2 * open)).toFixed(4));

    const spin = twist.getBoundingClientRect();
    if (!reduceMotion && spin.top < innerHeight && spin.bottom > 0) {
      twist.style.setProperty('--turn', (-spin.top * 0.09).toFixed(1) + 'deg');
    }
  }
  const askScroll = () => { if (!waiting) { waiting = true; requestAnimationFrame(onScroll); } };
  addEventListener('scroll', askScroll, { passive: true });
  addEventListener('resize', askScroll);
  onScroll();

  // Луч прожектора слегка идёт за курсором
  const stage = $('#stage');
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const box = stage.getBoundingClientRect();
    stage.style.setProperty('--lx', 35 + 30 * (e.clientX - box.left) / box.width + '%');
    stage.style.setProperty('--ly', 35 + 26 * (e.clientY - box.top) / box.height + '%');
  });

  // Плавная смена фото: две картинки друг на друге, новую показываем после загрузки
  function swapPhoto(holder, src, alt) {
    const [a, b] = $$('img', holder);
    const next = a.classList.contains('show') ? b : a;
    const prev = next === a ? b : a;
    holder.dataset.want = src;
    next.onload = () => {
      if (holder.dataset.want !== src) return; // уже попросили другое фото
      next.classList.add('show');
      prev.classList.remove('show');
    };
    next.alt = alt;
    next.src = src;
  }

  /* ---------- Действующие лица ---------- */
  const roles = $$('.role');
  const playing = $('#playing');
  let onStage = -1;

  function putOnStage(i) {
    if (i === onStage) return;
    onStage = i;
    const w = site.works[i];
    roles.forEach((el) => el.classList.toggle('on', +el.dataset.i === i));
    swapPhoto(playing, 'img/' + w.img + '.webp', w.name + ', ' + w.place);
    $('#playing-note').textContent = w.note;
  }
  roles.forEach((el) => {
    const i = +el.dataset.i;
    const btn = $('.role-btn', el);
    btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') putOnStage(i); });
    btn.addEventListener('focus', () => putOnStage(i));
    btn.addEventListener('click', () => openWork(i));
  });
  playing.addEventListener('click', () => openWork(onStage));
  putOnStage(1); // Пьеро только что был на сцене, начинаем со следующей работы

  // Номера работ, которые сейчас видны в списке
  const visibleWorks = () => roles.filter((el) => !el.hidden).map((el) => +el.dataset.i);

  $$('.filter').forEach((btn) => btn.addEventListener('click', () => {
    const group = btn.dataset.filter;
    $$('.filter').forEach((b) => b.setAttribute('aria-pressed', b === btn));
    roles.forEach((el) => { el.hidden = !!group && el.dataset.group !== group; });
    const visible = visibleWorks();
    if (!visible.includes(onStage)) putOnStage(visible[0]);
  }));

  /* ---------- Просмотр работы и немой показ ---------- */
  const viewer = $('#viewer');
  const pic = $('#v-pic');
  let opened = 0;
  let timer = 0;

  function show(i) {
    opened = i;
    const w = site.works[i];
    swapPhoto(pic, 'img/' + w.img + '.webp', w.name + ', ' + w.place);
    $('#v-name').textContent = w.name;
    $('#v-note').textContent = w.place + ', ' + w.note;
    if (!viewer.open) viewer.showModal();
  }
  function openWork(i) {
    clearInterval(timer);
    viewer.classList.remove('mute');
    show(i);
  }
  function step(dir) {
    const visible = visibleWorks();
    // Работу могли открыть со сцены или из спирали, когда фильтр её скрывает: тогда листаем все
    const list = visible.includes(opened) ? visible : site.works.map((w, i) => i);
    show(list[(list.indexOf(opened) + dir + list.length) % list.length]);
    if (viewer.classList.contains('mute')) playMute(); // отсчёт начинается заново
  }
  function playMute() {
    clearInterval(timer);
    if (!reduceMotion) timer = setInterval(() => step(1), 3400);
  }

  $('#mute-show').addEventListener('click', () => {
    viewer.classList.add('mute');
    show(visibleWorks()[0]);
    playMute();
  });
  pic.addEventListener('click', () => { if (viewer.classList.contains('mute')) step(1); });
  $$('[data-open]').forEach((btn) => btn.addEventListener('click', () => openWork(+btn.dataset.open)));
  $('#v-prev').addEventListener('click', () => step(-1));
  $('#v-next').addEventListener('click', () => step(1));
  $('#v-close').addEventListener('click', () => viewer.close());
  // Событие close приходит с задержкой: если просмотр уже открыли снова, таймер не трогаем
  viewer.addEventListener('close', () => { if (!viewer.open) clearInterval(timer); });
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

  /* ---------- Записка: собираем сообщение для директа ---------- */
  const form = $('#order');
  const msg = $('#msg');
  const note = $('#note');
  const status = $('#status');
  const val = (name) => form.elements[name].value.trim();
  const study = () => val('task') === 'Обучение';
  const taskLine = {
    'Своя идея': 'Хочу тату по своей идее.',
    'Готовый эскиз': 'Хочу тату по вашему эскизу.',
    'Перекрыть старую': 'Хочу перекрыть старую тату, фото пришлю.'
  };

  function buildMessage() {
    $('#tattoo-fields').hidden = study();
    $('#idea-label').textContent = study() ? 'Есть ли у вас опыт' : 'Идея своими словами';

    const lines = [val('name') ? 'Здравствуйте! Это ' + val('name') + '.' : 'Здравствуйте!'];
    if (study()) {
      lines.push('Хочу учиться тату.');
      // «В духе работы…» вписал сайт, к опыту это не относится
      if (val('idea') && !val('idea').startsWith('В духе работы')) lines.push('Опыт: ' + val('idea'));
    } else {
      lines.push(taskLine[val('task')]);
      lines.push('Место: ' + val('place').toLowerCase());
      lines.push('Размер: ' + val('size').toLowerCase());
      lines.push('Цвет: ' + val('color').toLowerCase());
      if (val('idea')) lines.push('Идея: ' + val('idea'));
    }
    if (val('when')) lines.push('Удобно: ' + val('when'));
    msg.textContent = lines.join('\n');
    return msg.textContent;
  }
  form.addEventListener('input', () => {
    if (val('name')) form.elements.name.removeAttribute('aria-invalid');
    buildMessage();
  });
  buildMessage();

  // «Хочу в таком духе»: переносим работу в записку
  $('#v-want').addEventListener('click', () => {
    if (study()) form.elements.task.value = 'Своя идея';
    form.elements.idea.value = 'В духе работы «' + site.works[opened].name + '»';
    buildMessage();
    viewer.close();
    form.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) { // запасной способ для старых браузеров
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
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
    if (!val('name')) {
      say('Подпишите записку: как вас зовут?', true);
      form.elements.name.setAttribute('aria-invalid', 'true');
      form.elements.name.focus();
      return;
    }
    if (!await copyText(buildMessage())) {
      say('Не получилось скопировать. Выделите текст записки и скопируйте вручную.', true);
      return;
    }
    if (!openDirect) {
      say('Скопировано. Вставьте текст в директ @shhhtattoo.');
      return;
    }
    say('Скопировано. Открываю директ: вставьте текст и отправьте.');
    note.classList.add('sent'); // записка складывается и «уходит за кулисы»
    setTimeout(() => {
      note.classList.remove('sent');
      window.open(site.direct, isPhone ? '_self' : '_blank', 'noopener');
    }, 750);
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); send(true); });
  $('#copy-only').addEventListener('click', () => send(false));

  /* ---------- Динозавр из шапки профиля ---------- */
  const dino = $('#dino');
  dino.addEventListener('click', () => {
    dino.classList.toggle('flip', dino.getBoundingClientRect().right + 260 > innerWidth);
    dino.classList.add('stop');
    setTimeout(() => dino.classList.remove('stop'), 2600);
  });
})();
