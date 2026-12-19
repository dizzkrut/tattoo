// Логика страницы: хвосты, прокрутка в глаз, работы, веер эскизов, заявка
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const site = JSON.parse($('#site').textContent);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isPhone = matchMedia('(pointer: coarse)').matches;
  const narrow = () => innerWidth <= 760;
  const replay = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  const goTo = (id) => $(id).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });

  /* ---------- Две лисы: на первом экране и в подвале ---------- */
  // На телефоне лиса занимает место между шапкой и текстом, поэтому не перекрывает надписи на любом экране
  const HEAD = 70; // высота шапки
  const room = () => $('#gaze-copy').offsetTop - HEAD - 14;
  const foxSize = (w, h) => w <= 760 ? Math.max(34, Math.min(w * .185, room() / 3.05)) : Math.min(w * .105, h * .155);
  const fox = new Fox($('#fox'), { cx: .69, cy: .5, lines: true, radius: foxSize });
  const place = () => {
    fox.opts.cx = narrow() ? .5 : .69;
    // у морды от центра вверх 1,7 радиуса (уши), вниз 1,35 (подбородок)
    const H = $('#fox').clientHeight, R = foxSize(innerWidth, H);
    fox.opts.cy = narrow() ? (HEAD + (room() - R * 3.05) / 2 + R * 1.7) / H : .5;
    fox.resize(); fox.draw();
  };
  place(); addEventListener('resize', place);
  if (document.fonts) document.fonts.ready.then(place); // после загрузки шрифтов высота текста меняется
  const den = new Fox($('#fox2'), { cx: .5, cy: .54, lines: true, ghosts: true, tails: 1, radius: (w, h) => Math.min(w * .15, h * .135) });

  /* ---------- Девять хвостов ---------- */
  const KEY = 'tami-tails';
  const ids = site.tails.map((t) => t.id);
  const got = new Set(['come']);
  try { JSON.parse(sessionStorage.getItem(KEY) || '[]').forEach((id) => ids.includes(id) && got.add(id)); } catch (e) { /* хранилище закрыто, считаем с нуля */ }

  const plural = (n) => n === 1 ? 'хвост' : n < 5 ? 'хвоста' : 'хвостов';
  function showTails() {
    $('#count-n').textContent = got.size;
    $$('#count path').forEach((p, i) => p.classList.toggle('on', i < got.size));
    $$('#q-list li').forEach((li) => li.classList.toggle('on', got.has(li.dataset.tail)));
    den.target = got.size;
    const left = 9 - got.size;
    $('#den-say').textContent = left ? `У лисы ${got.size} ${plural(got.size)}. Осталось найти ${left}` : 'Девять хвостов. Лисий огонь твой';
    document.body.classList.toggle('full', !left);
  }
  function setFire(on) {
    document.body.classList.toggle('bi', on);
    $('#fire').textContent = on ? 'Погасить огонь' : 'Зажечь огонь';
    $('meta[name="theme-color"]').content = on ? '#4d8dff' : '#ff5a1c';
    for (const f of [fox, den]) { f.readColors(); f.draw(); } // перекрашиваем лис под новые CSS-переменные
    energy.kick();
  }
  function tail(id) {
    if (got.has(id)) return;
    got.add(id);
    try { sessionStorage.setItem(KEY, JSON.stringify([...got])); } catch (e) { /* не страшно */ }
    showTails();
    replay($('#count'), 'pop');
    const sfx = $('#sfx');
    if (got.size === 9) {
      sfx.innerHTML = kern('Лисий огонь!', 7);
      replay($('#flash'), 'go'); setFire(true); buildMessage();
    } else sfx.innerHTML = kern('+1 хвост', 7);
    // открытое окно перекрывает страницу, поэтому надпись на время переносим внутрь него
    ($('dialog[open]') || document.body).append(sfx);
    replay(sfx, 'go');
  }
  $('#fire').addEventListener('click', () => setFire(!document.body.classList.contains('bi')));

  /* ---------- Прокрутка: камера влетает лисе в зрачок ---------- */
  const gaze = $('#gaze'), copy = $('#gaze-copy'), peek = $('#peek');
  function onScroll() {
    if (calm) return;
    const r = gaze.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
    if (p === fox.zoom) return;
    fox.zoom = p;
    const o = Math.max(0, 1 - p * 6);
    copy.style.opacity = o; copy.style.transform = `translateY(${-p * 260}px)`; copy.style.visibility = o ? '' : 'hidden';
    peek.style.opacity = o;
    if (p === 0 || p === 1) fox.draw();
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  const foxCanvas = $('#fox');
  const onFace = (e) => fox.zoom < .1 && fox.hit(e.clientX, e.clientY);
  foxCanvas.addEventListener('click', (e) => { if (onFace(e)) { fox.poke(); tail('pet'); } });
  foxCanvas.addEventListener('pointermove', (e) => { foxCanvas.style.cursor = onFace(e) ? 'pointer' : ''; });
  $('#fox2').addEventListener('click', (e) => { if (den.hit(e.clientX, e.clientY)) { den.poke(); tail('pet'); } });

  /* ---------- Энергия ---------- */
  const MOOD = { calm: ['спокойная', 'Спокойная энергия'], alive: ['живая', 'Живая энергия'], wild: ['дикая', 'Дикая энергия'] };
  let withLine = false;
  const energy = new Energy($('#draw'), (en) => {
    const m = en.mood();
    $('#mood').textContent = m ? MOOD[m][1] : '';
    for (const id of ['#undo', '#clear', '#save']) $(id).disabled = !m;
    if (m) tail('draw'); else withLine = false;
    buildMessage();
  });
  $('#draw').addEventListener('pointerdown', () => { $('#sheet-hint').style.opacity = 0; });
  $$('.seg button').forEach((b) => b.addEventListener('click', () => {
    $$('.seg button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    energy.setMode(+b.dataset.mode);
  }));
  $('#undo').addEventListener('click', () => energy.undo());
  $('#clear').addEventListener('click', () => energy.clear());
  $('#save').addEventListener('click', async () => {
    const blob = await energy.toBlob('Моя энергия для @tami_tyan');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'moya-energiya.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  $('#use-line').addEventListener('click', () => {
    if (!energy.mood()) { const h = $('#sheet-hint'); h.textContent = 'Сначала проведи линию'; h.style.opacity = 1; return; }
    withLine = true; buildMessage(); goTo('#zapis');
    say('Линия добавлена в письмо. Сохрани картинку кнопкой под листом и приложи её в директе.');
  });

  /* ---------- Работы: раскладка манги ---------- */
  const panels = $$('#page .panel');
  let shown = [];
  function layout() {
    const cols = narrow() ? 2 : 4;
    shown = panels.filter((p) => !p.hidden);
    shown.forEach((p, n) => {
      p.className = 'panel';
      $('img', p).sizes = n ? '(max-width: 760px) 50vw, 25vw' : '(max-width: 760px) 100vw, 50vw';
      if (n === 0) { p.classList.add('big'); return; }
      let row, col;
      if (cols === 4 && n <= 4) { row = n <= 2 ? 0 : 1; col = 2 + (n - 1) % 2; } // справа от большого кадра
      else { const k = cols === 4 ? n - 5 : n - 1; row = 2 + Math.floor(k / cols); col = k % cols; }
      if (row % 2) p.classList.add('alt');
      if (col === 0) p.classList.add('first');
      if (col === cols - 1) p.classList.add('last');
    });
  }
  layout(); addEventListener('resize', layout);
  $$('.filter').forEach((b) => b.addEventListener('click', () => {
    $$('.filter').forEach((x) => x.setAttribute('aria-pressed', x === b));
    const f = b.dataset.filter;
    panels.forEach((p) => { p.hidden = f !== 'Все' && !site.works[p.dataset.i].groups.includes(f); });
    layout();
    if (f !== 'Все') tail('filter');
  }));

  /* ---------- Просмотр работы ---------- */
  const view = $('#view');
  let cur = 0;
  const curWork = () => site.works[shown[cur].dataset.i];
  function showWork(n) {
    cur = (n + shown.length) % shown.length;
    const w = curWork();
    $('#v-img').src = `img/${w.img}.webp`; $('#v-img').alt = 'Тату: ' + w.name;
    $('#v-name').innerHTML = kern(w.name); $('#v-tags').textContent = w.groups.join(', ');
    $('#v-q').textContent = w.quote ? '«' + w.quote + '»' : '';
  }
  panels.forEach((p) => $('button', p).addEventListener('click', () => { showWork(shown.indexOf(p)); view.showModal(); tail('look'); }));
  $('#v-prev').addEventListener('click', () => showWork(cur - 1));
  $('#v-next').addEventListener('click', () => showWork(cur + 1));
  view.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') showWork(cur - 1); if (e.key === 'ArrowRight') showWork(cur + 1); });
  $('#v-take').addEventListener('click', () => { const w = curWork(); view.close(); take({ img: w.img, name: w.name, kind: 'Хочу в духе работы' }); });

  // Свайп: отдаёт направление (1 — дальше, -1 — назад)
  function swipe(el, fn) {
    let x = null, y = 0;
    el.addEventListener('pointerdown', (e) => { x = e.clientX; y = e.clientY; });
    addEventListener('pointerup', (e) => {
      if (x === null) return;
      const dx = e.clientX - x, dy = e.clientY - y; x = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) fn(dx < 0 ? 1 : -1);
    });
    addEventListener('pointercancel', () => { x = null; });
  }
  swipe($('#v-swipe'), (d) => showWork(cur + d));

  const quest = $('#quest');
  $('#count').addEventListener('click', () => quest.showModal());
  $$('dialog').forEach((d) => {
    $('[data-close]', d).addEventListener('click', () => d.close());
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => { if (d.contains($('#sfx'))) document.body.append($('#sfx')); });
  });

  /* ---------- Веер эскизов ---------- */
  const cards = $$('.card');
  let sk = 4, swiped = 0;
  function showCard(n, byHand) {
    sk = Math.max(0, Math.min(cards.length - 1, n));
    cards.forEach((c, i) => {
      // ближние четыре карты раскрыты широко, дальние прижаты к краю веера
      const o = i - sk, far = Math.max(0, Math.abs(o) - 4);
      c.style.setProperty('--o', Math.sign(o) * (Math.min(4, Math.abs(o)) * (narrow() ? 9 : 11) + far * 3) + 'deg');
      c.style.zIndex = 20 - Math.abs(i - sk);
      c.classList.toggle('on', i === sk);
    });
    const s = site.sketches[sk];
    $('#sk-name').innerHTML = kern(s.name); $('#sk-text').textContent = s.text;
    $('#sk-take').textContent = s.img ? 'Хочу этот' : 'Рассказать идею';
    $('#sk-prev').disabled = sk === 0; $('#sk-next').disabled = sk === cards.length - 1;
    if (byHand) tail('card');
  }
  showCard(sk);
  cards.forEach((c, i) => c.addEventListener('click', () => { if (Date.now() - swiped > 300) showCard(i, true); }));
  $('#sk-prev').addEventListener('click', () => showCard(sk - 1, true));
  $('#sk-next').addEventListener('click', () => showCard(sk + 1, true));
  swipe($('#hand'), (d) => { swiped = Date.now(); showCard(sk + d, true); });
  $('#sk-take').addEventListener('click', () => {
    const s = site.sketches[sk];
    if (s.img) take({ img: s.img, name: s.name, kind: 'Хочу эскиз' });
    else { $('#idea').focus({ preventScroll: true }); goTo('#zapis'); }
  });
  // Скидка из её постов от декабря 2026: в январе строка исчезнет сама
  const now = new Date();
  $('#sale').hidden = !(now.getFullYear() === 2026 && now.getMonth() === 11);

  /* ---------- Памятка и курица ---------- */
  new IntersectionObserver((es, io) => { if (es.some((e) => e.isIntersecting)) { tail('memo'); io.disconnect(); } }, { threshold: .7 }).observe($('.m4'));

  const hen = $('#hen'), snap = $('#snap');
  hen.addEventListener('click', () => {
    const x = hen.getBoundingClientRect().left;
    snap.style.left = Math.max(10, Math.min(innerWidth - 190, x - 20)) + 'px';
    replay(snap, 'go'); hen.classList.add('caught'); tail('hen');
    setTimeout(() => { // новая курица выбегает с начала дорожки
      hen.classList.remove('caught'); hen.style.animationName = 'none'; void hen.offsetWidth; hen.style.animationName = '';
    }, 2600);
  });

  /* ---------- Заявка ---------- */
  const form = $('#order'), msg = $('#msg'), status = $('#status');
  let picked = null;
  const val = (n) => (form.elements[n].value || '').trim();
  const checked = (n) => $$(`input[name=${n}]:checked`, form).map((i) => i.value);

  function take(p) {
    picked = p;
    $('#taken').classList.add('on'); $('#taken-img').src = `img/s/${p.img}.webp`; $('#taken-name').textContent = `${p.kind} «${p.name}»`;
    buildMessage(); goTo('#zapis');
  }
  $('#taken-x').addEventListener('click', () => { picked = null; $('#taken').classList.remove('on'); buildMessage(); });

  function buildMessage() {
    const out = [`Лисия, привет!${val('name') ? ' Это ' + val('name') + '.' : ''} Хочу тату.`];
    if (picked) out.push(`${picked.kind} «${picked.name}».`);
    if (val('idea')) out.push('Идея: ' + val('idea'));
    if (withLine && energy.mood()) out.push(`Моя линия энергии: ${MOOD[energy.mood()][0]}, картинку приложу.`);
    out.push('Место: ' + (checked('place')[0] || 'пока не знаю'));
    out.push('Размер: около ' + val('size') + ' см');
    out.push('Удобно: ' + (checked('days').join(', ') || 'обсудим'));
    if (got.size === 9) out.push('P.S. Девять хвостов собраны.');
    msg.textContent = out.join('\n');
    return msg.textContent;
  }
  form.addEventListener('input', () => {
    $('#size-out').innerHTML = kern(val('size') + ' см');
    if (status.classList.contains('err') && val('name')) say('');
    buildMessage();
  });

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { // запасной способ для старых браузеров
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove(); return ok;
    }
  }
  function say(text, bad) { status.textContent = text; status.classList.toggle('err', !!bad); }
  async function send(openDirect) {
    if (!val('name')) { say('Напиши, как тебя зовут: Лисии нужно знать, к кому обращаться.', true); form.elements.name.focus(); return; }
    tail('order');
    const ok = await copyText(buildMessage());
    if (!ok) { say('Не получилось скопировать. Выдели текст письма и скопируй вручную.', true); return; }
    if (openDirect) {
      say('Скопировано. Открываю директ: вставь текст и отправь.');
      setTimeout(() => window.open(site.direct, isPhone ? '_self' : '_blank', 'noopener'), 700);
    } else say('Скопировано. Вставь текст в директ @tami_tyan.');
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); send(true); });
  $('#copy-only').addEventListener('click', () => send(false));

  $('#size-out').innerHTML = kern(val('size') + ' см');
  showTails(); buildMessage();
  if (got.size === 9) setFire(true);
})();
