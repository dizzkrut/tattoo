// Поведение страницы: переключатель «уже не», фильтр и просмотр работ, зоны тела, заявка.

(function () {
  const site = window.SITE;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // На телефоне Instagram и WhatsApp открываются приложением, и новая вкладка осталась бы пустой.
  // Поэтому там открываем ссылки в этой же вкладке.
  const isPhone = matchMedia('(pointer: coarse)').matches;
  if (isPhone) $$('a[target=_blank]').forEach((a) => a.removeAttribute('target'));

  const form = $('#order');
  const val = (name) => (form.elements[name].value || '').trim();
  const radio = (name) => (form.querySelector('input[name=' + name + ']:checked') || {}).value || '';

  /* ---------- Переключатель «уже не» ---------- */
  function setMode(mode) {
    const m = site.modes[mode];
    document.body.dataset.mode = mode;
    $$('.mode').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
    $('#not').setAttribute('aria-hidden', mode === 'ink');
    $('#lead').textContent = m.lead;
    $('#cta').textContent = m.cta;
    setTask(m.task);
  }
  $$('.mode').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

  // Выбрать задачу в форме: так кнопки из разных блоков приводят к готовой заявке
  function setTask(task) {
    $$('input[name=task]').forEach((r) => { r.checked = r.value === task; });
    updateForm();
  }
  $$('[data-task]').forEach((a) => a.addEventListener('click', () => setTask(a.dataset.task)));

  /* ---------- Плавное появление блоков ---------- */
  const reveal = $$('.rv');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: 0.1 });
    reveal.forEach((el) => io.observe(el));
  } else {
    reveal.forEach((el) => el.classList.add('in'));
  }

  /* ---------- Работы: фильтр ---------- */
  const works = $$('.work');
  $$('.filter').forEach((btn) => btn.addEventListener('click', () => {
    const f = btn.dataset.filter;
    $$('.filter').forEach((b) => b.setAttribute('aria-pressed', b === btn));
    works.forEach((el) => { el.hidden = f !== 'Все' && !el.dataset.tags.split('|').includes(f); });
    $('#works-grid').classList.toggle('filtered', f !== 'Все'); // в фильтре все карточки одного размера
  }));

  /* ---------- Работы: просмотр ---------- */
  const viewer = $('#viewer');
  let opened = 0;

  function openWork(i) {
    const w = site.works[i];
    opened = i;
    $('#v-img').src = 'img/' + w.img + '.webp';
    $('#v-img').alt = 'Тату «' + w.name + '»';
    $('#v-name').textContent = w.name;
    $('#v-meta').textContent = w.place + ' · ' + w.tags.join(', ').toLowerCase();
    if (!viewer.open) viewer.showModal();
  }
  // Листаем только те работы, которые сейчас видны
  function step(dir) {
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

  // «Хочу в таком духе»: переносим работу в заявку
  $('#v-want').addEventListener('click', () => {
    form.elements.idea.value = 'Нравится ваша работа «' + site.works[opened].name + '», хочу в таком духе.';
    setMode('ink');
    viewer.close();
    $('#zapis').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  /* ---------- Зоны тела: одно состояние на блок про боль и форму ---------- */
  const chosen = new Set();
  const zoneEls = $$('.zone');

  zoneEls.forEach((el) => el.addEventListener('click', () => {
    const z = el.dataset.zone;
    chosen.has(z) ? chosen.delete(z) : chosen.add(z);
    paintZones();
  }));

  function paintZones() {
    zoneEls.forEach((el) => el.setAttribute('aria-pressed', chosen.has(el.dataset.zone)));
    const hard = [...chosen].filter((z) => site.zones.hard.includes(z));
    const verdict = $('#verdict');
    if (!chosen.size) verdict.textContent = 'Нажмите на место, где хотите тату.';
    else if (!hard.length) verdict.textContent = 'Здесь больше мышц и жира, поэтому ощущения комфортнее.';
    else verdict.textContent = hard.join(', ') + ': кожа тоньше, кости ближе. Больно, но красиво.';
    $('#to-order').hidden = !chosen.size;
    updateForm();
  }

  /* ---------- Заявка ---------- */
  const msg = $('#msg');
  const status = $('#status');
  const openers = {
    'Новая тату': 'Хочу записаться на тату.',
    'Перекрытие': 'Хочу перекрыть старую тату.',
    'Удаление тату': 'Хочу удалить тату лазером.',
    'Удаление перманента': 'Хочу удалить перманентный макияж.',
    'Обучение': 'Хочу на обучение тату.',
    'Сертификат': 'Хочу купить подарочный сертификат.'
  };

  function updateForm() {
    const task = radio('task');
    const withZone = ['Новая тату', 'Перекрытие', 'Удаление тату'].includes(task);
    $('#f-zones').hidden = !withZone;
    $('#f-size').hidden = !withZone;

    const lines = ['Здравствуйте, Дильназ! ' + openers[task]];
    if (withZone) {
      lines.push('Место: ' + (chosen.size ? [...chosen].join(', ').toLowerCase() : 'ещё думаю'));
      lines.push('Размер: ' + radio('size').toLowerCase());
    }
    // Фраза про понравившуюся работу уместна только для новой тату и перекрытия
    const likedWork = val('idea').startsWith('Нравится ваша работа') && !['Новая тату', 'Перекрытие'].includes(task);
    if (val('idea') && !likedWork) lines.push(val('idea'));
    lines.push('Меня зовут ' + (val('name') ? val('name') + '.' : '…'));
    msg.textContent = lines.join('\n');
    return msg.textContent;
  }
  form.addEventListener('input', updateForm);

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
  function nameOk() {
    if (val('name')) { form.elements.name.removeAttribute('aria-invalid'); return true; }
    say('Напишите имя, чтобы я знала, как к вам обращаться.', true);
    form.elements.name.setAttribute('aria-invalid', 'true');
    form.elements.name.focus();
    return false;
  }
  const go = (url) => window.open(url, isPhone ? '_self' : '_blank', 'noopener');

  // WhatsApp сам подставляет текст из ссылки, клиенту остаётся нажать «Отправить»
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!nameOk()) return;
    say('Открываю WhatsApp. Проверьте текст и отправьте.');
    go('https://wa.me/' + site.whatsapp + '?text=' + encodeURIComponent(updateForm()));
  });
  // Директ текст не подставляет, поэтому сначала копируем
  $('#to-direct').addEventListener('click', async () => {
    if (!nameOk()) return;
    const ok = await copyText(updateForm());
    if (!ok) { say('Не получилось скопировать. Выделите текст выше и скопируйте вручную.', true); return; }
    say('Текст скопирован. Вставьте его в директ и отправьте.');
    setTimeout(() => go(site.direct), 500);
  });

  updateForm();
})();
