// Поведение страницы: шапка, появление блоков, фильтр атласа, просмотр работы, карта зон и заявка.

(function () {
  const site = window.SITE;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // На телефоне Instagram открывается приложением, и новая вкладка осталась бы пустой.
  // Поэтому там открываем ссылки в этой же вкладке: сайт остаётся на месте.
  const isPhone = matchMedia('(pointer: coarse)').matches;
  if (isPhone) $$('a[target=_blank]').forEach((a) => a.removeAttribute('target'));

  /* ---------- Шапка: появляется фон при прокрутке ---------- */
  const top = $('#top');
  const onScroll = () => top.classList.toggle('solid', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Плавное появление блоков ---------- */
  const reveal = $$('.rv');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    reveal.forEach((el) => io.observe(el));
  } else {
    reveal.forEach((el) => el.classList.add('in'));
  }

  /* ---------- Атлас: фильтр по зоне тела ---------- */
  const plates = $$('.plate');
  const count = $('#count');
  let current = 'Все';

  function showPlates() {
    let n = 0;
    plates.forEach((el) => {
      const show = current === 'Все' || el.dataset.group === current;
      el.hidden = !show;
      if (show) el.classList.toggle('down', n++ % 2 === 1); // шахматное смещение плит
    });
    count.textContent = n + ' из ' + plates.length;
  }

  $$('.filter').forEach((btn) => btn.addEventListener('click', () => {
    current = btn.dataset.filter;
    $$('.filter').forEach((b) => b.setAttribute('aria-pressed', b === btn));
    showPlates();
  }));
  showPlates();

  /* ---------- Просмотр работы ---------- */
  const viewer = $('#viewer');
  let opened = 0;

  function openWork(i) {
    const w = site.works[i];
    opened = i;
    $('#v-img').src = 'img/' + w.img + '.webp';
    $('#v-img').alt = w.name + ', ' + w.style;
    $('#v-no').textContent = 'Плита ' + w.no;
    $('#v-name').textContent = w.name;
    $('#v-meta').textContent = w.zones.join(', ') + ' · ' + w.style;
    $('#v-note').textContent = w.note;
    if (!viewer.open) viewer.showModal();
  }

  // Листаем только те работы, которые сейчас видны в атласе
  function step(dir) {
    const visible = plates.filter((el) => !el.hidden).map((el) => +el.dataset.i);
    const at = visible.indexOf(opened);
    openWork(visible[(at + dir + visible.length) % visible.length]);
  }

  plates.forEach((el) => $('.plate-btn', el).addEventListener('click', () => openWork(+el.dataset.i)));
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

  /* ---------- Карта зон ---------- */
  const chosen = new Set();
  const zoneEls = $$('.zone');
  const chipEls = $$('.zone-chip');

  function paintZones() {
    zoneEls.forEach((el) => el.classList.toggle('on', chosen.has(el.dataset.zone)));
    chipEls.forEach((el) => el.setAttribute('aria-pressed', chosen.has(el.dataset.zone)));
    buildMessage();
  }
  function toggleZone(zone) {
    chosen.has(zone) ? chosen.delete(zone) : chosen.add(zone);
    paintZones();
  }
  // Наведение подсвечивает зону сразу и на фигурах, и в списке
  function hot(zone, on) {
    zoneEls.concat(chipEls).forEach((el) => { if (el.dataset.zone === zone) el.classList.toggle('hot', on); });
  }
  zoneEls.concat(chipEls).forEach((el) => {
    el.addEventListener('click', () => toggleZone(el.dataset.zone));
    el.addEventListener('mouseenter', () => hot(el.dataset.zone, true));
    el.addEventListener('mouseleave', () => hot(el.dataset.zone, false));
  });

  // «Хочу в эту зону» из просмотра: переносим зоны работы в заявку
  $('#v-want').addEventListener('click', () => {
    chosen.clear();
    site.works[opened].zones.forEach((z) => chosen.add(z));
    paintZones();
    viewer.close();
    $('#zapis').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  /* ---------- Заявка: собираем сообщение для директа ---------- */
  const form = $('#order');
  const msg = $('#msg');
  const status = $('#status');
  const val = (name) => (form.elements[name].value || '').trim();
  const radio = (name) => (form.querySelector('input[name=' + name + ']:checked') || {}).value || '';

  function buildMessage() {
    const lines = ['Здравствуйте, Форест! Хочу записаться на консультацию.'];
    lines.push('Зона: ' + (chosen.size ? [...chosen].join(', ') : 'пока не выбрана'));
    lines.push('Размер: ' + radio('size'));
    lines.push('Задача: ' + radio('task'));
    if (val('idea')) lines.push('Идея: ' + val('idea'));
    lines.push('Меня зовут ' + (val('name') || '…') + '.' + (val('contact') ? ' Связь: ' + val('contact') : ''));
    msg.textContent = lines.join('\n');
    return msg.textContent;
  }
  form.addEventListener('input', buildMessage);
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
  }

  async function send(openDirect) {
    if (!val('name')) {
      say('Напишите, как вас зовут: Форесту нужно знать, к кому обращаться.', true);
      form.elements.name.focus();
      return;
    }
    const ok = await copyText(buildMessage());
    if (!ok) { say('Не получилось скопировать. Выделите текст выше и скопируйте вручную.', true); return; }
    if (openDirect) {
      say('Скопировано. Открываю директ: вставьте текст и отправьте.');
      setTimeout(() => window.open(site.direct, isPhone ? '_self' : '_blank', 'noopener'), 500);
    } else {
      say('Скопировано. Вставьте текст в директ @forest_fil.');
    }
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); send(true); });
  $('#copy-only').addEventListener('click', () => send(false));
})();
