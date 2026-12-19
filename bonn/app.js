// Поведение страницы: живое лицо, работы-глаза, просмотр, эскизы, холст с шипами и заявка.

(function () {
  const site = window.SITE;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RED = '#f00f0f';
  const INK = '#0b0b0b';

  // На телефоне Instagram и Telegram открываются приложением, и новая вкладка осталась бы пустой.
  const isPhone = matchMedia('(pointer: coarse)').matches;
  if (isPhone) $$('a[target=_blank]').forEach((a) => a.removeAttribute('target'));

  /* ---------- Шапка ---------- */
  const bar = $('#bar');
  const onBar = () => bar.classList.toggle('solid', scrollY > innerHeight * 0.55);
  addEventListener('scroll', onBar, { passive: true });
  onBar();

  /* ---------- Живое лицо: взгляд, моргание, дремота ---------- */
  const faces = $$('.face');

  function lookAt(x, y) {
    faces.forEach((f) => {
      const r = f.getBoundingClientRect();
      const dx = x - (r.left + r.width / 2);
      const dy = y - (r.top + r.height * 0.5);
      const far = Math.hypot(dx, dy) || 1;
      const pull = Math.min(1, far / 220); // чем дальше курсор, тем сильнее скошен взгляд
      const move = `translate(${(dx / far * 24 * pull).toFixed(1)}px, ${(dy / far * 15 * pull + 3).toFixed(1)}px)`;
      $$('.iris', f).forEach((i) => { i.style.transform = move; });
    });
  }
  function blink() {
    faces.forEach((f) => f.classList.add('shut'));
    setTimeout(() => faces.forEach((f) => f.classList.remove('shut')), 150);
  }

  let sleepTimer;
  function wake() {
    faces.forEach((f) => f.classList.remove('sleepy'));
    clearTimeout(sleepTimer);
    sleepTimer = setTimeout(() => faces.forEach((f) => f.classList.add('sleepy')), 20000); // никто не двигается: глаза слипаются
  }
  ['pointermove', 'pointerdown'].forEach((t) => addEventListener(t, (e) => { lookAt(e.clientX, e.clientY); wake(); }, { passive: true }));
  addEventListener('pointerdown', blink, { passive: true });

  let lastY = scrollY; // на телефоне курсора нет, поэтому взгляд следует за прокруткой
  addEventListener('scroll', () => {
    if (isPhone) lookAt(innerWidth / 2, scrollY > lastY ? innerHeight * 1.6 : -innerHeight * 0.4);
    lastY = scrollY;
    wake();
  }, { passive: true });
  wake();
  if (!reduceMotion) (function loop() { setTimeout(() => { blink(); loop(); }, 2600 + Math.random() * 3800); })();

  /* ---------- Линия с шипами (первый экран и холст) ---------- */
  // Предсказуемая «случайность»: у одной линии шипы всегда на тех же местах
  function random(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Точки через каждые 5 пикселей, чтобы толщина не зависела от скорости руки
  function resample(pts) {
    const out = [pts[0]];
    let rest = 5;
    for (let i = 1; i < pts.length; i++) {
      let [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      let d = Math.hypot(bx - ax, by - ay);
      while (d >= rest) {
        ax += (bx - ax) * rest / d;
        ay += (by - ay) * rest / d;
        out.push([ax, ay]);
        d = Math.hypot(bx - ax, by - ay);
        rest = 5;
      }
      rest -= d;
    }
    for (let k = 0; k < 3; k++) { // сглаживаем дрожание руки
      for (let i = 1; i < out.length - 1; i++) {
        out[i] = [0, 1].map((c) => (out[i - 1][c] + out[i][c] * 2 + out[i + 1][c]) / 4);
      }
    }
    return out;
  }

  // grow от 0 до 1: какая часть линии уже выросла
  function drawThorns(ctx, stroke, grow = 1) {
    const p = stroke.line || resample(stroke.pts);
    const n = p.length;
    const end = Math.floor((n - 1) * grow);
    if (end < 3) return;
    const at = (i) => { // точка линии и направление в ней
      const a = p[Math.max(0, i - 2)];
      const b = p[Math.min(n - 1, i + 2)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return { x: p[i][0], y: p[i][1], tx: (b[0] - a[0]) / l, ty: (b[1] - a[1]) / l };
    };
    // К концам линия сходит на нет, в середине немного «дышит»
    const thick = (i) => stroke.width * Math.pow(Math.max(0, Math.min(1, i / 16, (end - i) / 24)), 0.8) * (0.72 + 0.28 * Math.sin(i * 0.11 + stroke.seed));
    ctx.fillStyle = stroke.color;

    const left = [];
    const right = [];
    for (let i = 0; i <= end; i++) {
      const { x, y, tx, ty } = at(i);
      const w = thick(i) / 2;
      left.push([x - ty * w, y + tx * w]);
      right.push([x + ty * w, y - tx * w]);
    }
    ctx.beginPath();
    left.concat(right.reverse()).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.fill();

    const rnd = random(stroke.seed);
    let side = rnd() > 0.5 ? 1 : -1;
    for (let i = 10 + Math.floor(rnd() * 6); i < end - 5; i += 11 + Math.floor(rnd() * 17)) {
      const size = stroke.width * (1.4 + rnd() * 2.6) * Math.min(1, (end - i) / 22, i / 12);
      const lean = 1.3 + rnd() * 1.9; // шип стелется вдоль линии
      const { x, y, tx, ty } = at(i);
      const nx = -ty * side;
      const ny = tx * side;
      const b = thick(i) * 0.7; // половина основания шипа
      ctx.beginPath();
      ctx.moveTo(x - tx * b, y - ty * b);
      ctx.quadraticCurveTo(x + nx * size * 0.75 - tx * b * 0.3, y + ny * size * 0.75 - ty * b * 0.3,
        x + nx * size + tx * size * lean, y + ny * size + ty * size * lean);
      ctx.quadraticCurveTo(x + nx * size * 0.3 + tx * b, y + ny * size * 0.3 + ty * b, x + tx * b * 1.6, y + ty * b * 1.6);
      ctx.fill();
      if (rnd() > 0.28) side = -side;
    }
  }

  // Настройка холста под плотность экрана
  function fit(canvas) {
    const k = Math.min(2, devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = Math.round(w * k);
    canvas.height = Math.round(h * k);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(k, 0, 0, k, 0, 0);
    return { ctx, w, h };
  }
  // Кривая Безье, разбитая на точки
  const bezier = ([a, b, c, d]) => Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    const u = 1 - t;
    return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
  });
  function animate(ms, step) {
    if (reduceMotion) { step(1); return; }
    const start = performance.now();
    (function frame(now) {
      const t = Math.max(0, Math.min(1, (now - start) / ms));
      step(1 - Math.pow(1 - t, 3));
      if (t < 1) requestAnimationFrame(frame);
    })(start);
  }

  /* ---------- Первый экран: красные линии растут вокруг лица ---------- */
  const ink = $('#ink');
  let heroSurface = fit(ink);
  function heroStrokes() {
    const box = ink.getBoundingClientRect();
    const r = $('#face-hero').getBoundingClientRect();
    const px = (x, y) => [r.left - box.left + r.width * x, r.top - box.top + r.height * y];
    const width = Math.max(8, r.width * 0.032);
    return [
      { color: RED, width, seed: 11, pts: bezier([px(-0.3, 0.98), px(0.15, 0.74), px(0.62, 1.04), px(1.3, 0.52)]) },
      { color: RED, width: width * 0.62, seed: 5, pts: bezier([px(0.3, -0.06), px(0.86, -0.2), px(1.2, 0.16), px(1.04, 0.66)]) }
    ].map((s) => ({ ...s, line: resample(s.pts) }));
  }
  let heroLines = heroStrokes();
  function paintHero(grow) {
    const { ctx, w, h } = heroSurface;
    ctx.clearRect(0, 0, w, h);
    heroLines.forEach((s) => drawThorns(ctx, s, grow));
  }
  setTimeout(() => animate(1500, paintHero), reduceMotion ? 0 : 350);

  /* ---------- Работы открываются, как глаза ---------- */
  const grid = $('#grid');
  const works = $$('.work');
  let watcher = null;
  if ('IntersectionObserver' in window) {
    watcher = new IntersectionObserver((list) => list.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('open'); watcher.unobserve(e.target); }
    }), { threshold: 0.18 });
  }
  const watch = () => works.forEach((el) => {
    if (el.hidden) return;
    if (watcher) watcher.observe(el); else el.classList.add('open');
  });
  watch();

  let filterTimer;
  $$('.filter').forEach((btn) => btn.addEventListener('click', () => {
    const name = btn.dataset.filter;
    $$('.filter').forEach((b) => b.setAttribute('aria-pressed', b === btn));
    works.forEach((el) => { if (watcher) watcher.unobserve(el); el.classList.remove('open'); }); // все закрыли глаза
    clearTimeout(filterTimer);
    filterTimer = setTimeout(() => {
      works.forEach((el) => { el.hidden = name !== 'Все' && el.dataset.group !== name; });
      grid.classList.toggle('filtered', name !== 'Все');
      watch();
    }, reduceMotion ? 0 : 480);
  }));

  /* ---------- Просмотр работы ---------- */
  const viewer = $('#viewer');
  let opened = 0;

  function openWork(i) {
    const w = site.works[i];
    opened = i;
    $('#v-img').src = 'img/' + w.img + '.webp';
    $('#v-img').alt = w.name;
    $('#v-name').textContent = w.name;
    $('#v-meta').textContent = w.group + ', ' + w.zone.toLowerCase();
    $('#v-note').textContent = w.note ? 'Никита: «' + w.note + '»' : '';
    $('#v-note').hidden = !w.note;
    if (!viewer.open) viewer.showModal();
  }
  function step(dir) { // листаем только то, что осталось после фильтра
    const visible = works.filter((el) => !el.hidden).map((el) => +el.dataset.i);
    const at = visible.indexOf(opened);
    openWork(visible[(at + dir + visible.length) % visible.length]);
  }
  works.forEach((el) => $('.work-btn', el).addEventListener('click', () => openWork(+el.dataset.i)));
  $('#v-prev').addEventListener('click', () => step(-1));
  $('#v-next').addEventListener('click', () => step(1));
  $('#v-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
  let startX = 0; // листание свайпом, вертикальная прокрутка не считается
  let startY = 0;
  viewer.addEventListener('touchstart', (e) => { startX = e.changedTouches[0].clientX; startY = e.changedTouches[0].clientY; }, { passive: true });
  viewer.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
  });

  /* ---------- Эскизы ---------- */
  const rail = $('#rail');
  const slide = (dir) => rail.scrollBy({ left: dir * rail.clientWidth * 0.7, behavior: reduceMotion ? 'auto' : 'smooth' });
  $('#rail-prev').addEventListener('click', () => slide(-1));
  $('#rail-next').addEventListener('click', () => slide(1));

  let sketch = null; // номер выбранного эскиза
  let saved = false; // посетитель скачал свой набросок
  const form = $('#order');
  const setBase = (i) => { $$('input[name=base]', form)[i].checked = true; };

  function pickSketch(i) {
    sketch = i;
    const s = i === null ? null : site.sketches[i];
    $$('.take').forEach((b) => {
      const on = i !== null && +b.dataset.sketch === i;
      b.setAttribute('aria-pressed', on);
      b.textContent = on ? 'В заявке' : 'Хочу этот';
    });
    $('#picked').hidden = !s;
    if (s) {
      $('#picked-img').src = 'img/s/' + s.img + '.webp';
      $('#picked-name').textContent = s.name;
    }
    setBase(s ? 1 : 0);
    buildMessage();
  }
  $$('.take').forEach((b) => b.addEventListener('click', () => {
    const i = +b.dataset.sketch;
    pickSketch(sketch === i ? null : i);
  }));
  $('#picked-off').addEventListener('click', () => pickSketch(null));

  /* ---------- Холст: глаз следит за рукой, линии обрастают шипами ---------- */
  const pad = $('#pad');
  let surface = fit(pad);
  let strokes = [];
  let live = null;      // линия, которую ведут прямо сейчас
  let color = INK;
  let isSample = true;  // пока посетитель не рисовал, на холсте наш пример
  let eyeTo = [0, 0];

  function drawEye(ctx, w, h) {
    const s = Math.min(w, h) * 0.17;
    const cx = w / 2;
    const cy = h / 2;
    const lens = () => {
      ctx.beginPath();
      ctx.moveTo(cx - s * 1.25, cy + s * 0.16);
      ctx.bezierCurveTo(cx - s * 0.6, cy - s * 0.85, cx + s * 0.55, cy - s * 0.95, cx + s * 1.25, cy - s * 0.1);
      ctx.bezierCurveTo(cx + s * 0.6, cy + s * 0.8, cx - s * 0.5, cy + s * 0.85, cx - s * 1.25, cy + s * 0.16);
      ctx.closePath();
    };
    ctx.fillStyle = INK; // ресницы-шипы
    const rnd = random(21);
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2;
      const bx = cx + Math.cos(a) * s * 1.1;
      const by = cy + Math.sin(a) * s * 0.58;
      const len = s * (0.28 + rnd() * 0.42);
      const t = a + 0.5 - rnd() * 0.5;
      ctx.beginPath();
      ctx.moveTo(bx - Math.sin(a) * s * 0.1, by + Math.cos(a) * s * 0.1);
      ctx.quadraticCurveTo(bx + Math.cos(a) * len * 0.6, by + Math.sin(a) * len * 0.6, bx + Math.cos(t) * len, by + Math.sin(t) * len);
      ctx.quadraticCurveTo(bx + Math.cos(a) * len * 0.3, by + Math.sin(a) * len * 0.3, bx + Math.sin(a) * s * 0.1, by - Math.cos(a) * s * 0.1);
      ctx.fill();
    }
    lens();
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.save();
    lens();
    ctx.clip();
    const ix = cx + eyeTo[0] * s * 0.42;
    const iy = cy - s * 0.08 + eyeTo[1] * s * 0.2;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(ix, iy, s * 0.46, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(ix - s * 0.12, iy - s * 0.14, s * 0.12, s * 0.07, -0.4, 0, 7);
    ctx.fill();
    ctx.restore();
    lens();
    ctx.strokeStyle = INK;
    ctx.lineWidth = s * 0.15;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  function paintPad(grow = 1) {
    const { ctx, w, h } = surface;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    strokes.forEach((s) => drawThorns(ctx, s, isSample ? grow : 1));
    drawEye(ctx, w, h);
    if (live) drawThorns(ctx, live);
    const empty = isSample || !strokes.length;
    ['#undo', '#clear', '#save'].forEach((id) => { $(id).disabled = empty; });
  }
  const penWidth = () => Math.max(9, Math.min(surface.w, surface.h) * 0.026);

  function sampleStrokes() {
    const r = Math.min(surface.w, surface.h);
    const px = (x, y) => [surface.w / 2 + x * r, surface.h / 2 + y * r];
    const width = penWidth();
    return [
      { color: RED, width, seed: 7, pts: bezier([px(-0.5, 0.36), px(-0.1, 0.2), px(0.2, 0.46), px(0.46, -0.08)]) },
      { color: RED, width: width * 0.7, seed: 3, pts: bezier([px(-0.36, 0.14), px(-0.4, -0.2), px(-0.18, -0.36), px(0.1, -0.42)]) }
    ];
  }
  const point = (e) => { const r = pad.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function aimEye([x, y]) {
    const dx = x - surface.w / 2;
    const dy = y - surface.h / 2;
    const far = Math.hypot(dx, dy) || 1;
    const pull = Math.min(1, far / 120);
    eyeTo = [dx / far * pull, dy / far * pull];
  }
  pad.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    if (isSample) { strokes = []; isSample = false; }
    try { pad.setPointerCapture(e.pointerId); } catch (err) { /* без захвата рисование тоже работает */ }
    live = { color, width: penWidth(), seed: (Math.random() * 1e6) | 0, pts: [point(e)] };
    paintPad();
  });
  pad.addEventListener('pointermove', (e) => {
    aimEye(point(e));
    if (live) live.pts.push(point(e));
    if (live || !isSample) paintPad();
  });
  function finish() {
    if (!live) return;
    if (resample(live.pts).length > 6) strokes.push(live); // случайные касания не считаем
    live = null;
    paintPad();
  }
  pad.addEventListener('pointerup', finish);
  pad.addEventListener('pointercancel', finish);

  $$('.tool[data-color]').forEach((b) => b.addEventListener('click', () => {
    color = b.dataset.color;
    $$('.tool[data-color]').forEach((x) => x.setAttribute('aria-pressed', x === b));
  }));
  function afterErase() {
    paintPad();
    if (!strokes.length) { saved = false; buildMessage(); }
  }
  $('#undo').addEventListener('click', () => { strokes.pop(); afterErase(); });
  $('#clear').addEventListener('click', () => { strokes = []; afterErase(); });
  $('#save').addEventListener('click', () => pad.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'nabrosok-bonn.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    saved = true;
    buildMessage();
  }));

  strokes = sampleStrokes();
  if (reduceMotion || !watcher) paintPad();
  else {
    paintPad(0);
    const padWatch = new IntersectionObserver((list) => {
      if (!list[0].isIntersecting) return;
      padWatch.disconnect();
      animate(1400, (t) => { if (isSample) paintPad(t); });
    }, { threshold: 0.35 });
    padWatch.observe(pad);
  }

  let lastW = innerWidth; // на телефоне высота меняется из-за адресной строки, это не повод всё перерисовывать
  addEventListener('resize', () => {
    if (innerWidth === lastW && isPhone) return;
    lastW = innerWidth;
    heroSurface = fit(ink);
    heroLines = heroStrokes();
    paintHero(1);
    const old = surface;
    surface = fit(pad);
    if (isSample) strokes = sampleStrokes();
    else { // рисунок остаётся вокруг глаза
      const k = Math.min(surface.w, surface.h) / Math.min(old.w, old.h);
      strokes.forEach((s) => {
        s.pts = s.pts.map(([x, y]) => [(x - old.w / 2) * k + surface.w / 2, (y - old.h / 2) * k + surface.h / 2]);
        s.width *= k;
      });
    }
    paintPad();
  });

  /* ---------- Заявка ---------- */
  const msg = $('#msg');
  const status = $('#status');
  const zones = new Set();
  const val = (name) => form.elements[name].value.trim();

  function buildMessage() {
    const lines = ['Здравствуйте, Никита!' + (val('name') ? ' Меня зовут ' + val('name') + '.' : '')];
    if (sketch !== null) lines.push('Хочу эскиз «' + site.sketches[sketch].name + '». Он ещё свободен?');
    else lines.push(val('base') === 'Готовый эскиз' ? 'Хочу тату по вашему готовому эскизу.' : 'Хочу индивидуальный дизайн.');
    if (zones.size) lines.push('Место: ' + [...zones].join(', ').toLowerCase() + '.');
    lines.push('Размер: ' + val('size').toLowerCase() + '.');
    if (val('idea')) lines.push('Идея: ' + val('idea'));
    if (saved) lines.push('Набросок формы приложу картинкой.');
    lines.push('Когда можно записаться?');
    msg.textContent = lines.join('\n');
    return msg.textContent;
  }
  $$('.zone').forEach((b) => b.addEventListener('click', () => {
    const z = b.dataset.zone;
    if (zones.has(z)) zones.delete(z); else zones.add(z);
    b.setAttribute('aria-pressed', zones.has(z));
    buildMessage();
  }));
  form.addEventListener('input', buildMessage);
  form.addEventListener('change', (e) => { // передумали брать готовый эскиз
    if (e.target.name === 'base' && e.target.value !== 'Готовый эскиз' && sketch !== null) pickSketch(null);
  });
  $('#v-want').addEventListener('click', () => {
    const w = site.works[opened];
    pickSketch(null);
    form.elements.idea.value = 'в стиле работы «' + w.name + '» (' + w.group.toLowerCase() + ')';
    buildMessage();
    viewer.close();
    $('#order-block').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  function say(text, bad) {
    status.textContent = text;
    status.classList.toggle('err', !!bad);
  }
  function ready() {
    if (val('name')) return true;
    say('Напишите, как вас зовут, чтобы Никита знал, к кому обращаться.', true);
    form.elements.name.setAttribute('aria-invalid', 'true');
    form.elements.name.focus();
    return false;
  }
  form.elements.name.addEventListener('input', () => {
    form.elements.name.removeAttribute('aria-invalid');
    if (status.classList.contains('err')) say('');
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
  const go = (url) => window.open(url, isPhone ? '_self' : '_blank', 'noopener');

  // Telegram сам подставляет готовый текст в поле сообщения
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!ready()) return;
    say('Открываю Telegram: текст уже в поле, останется нажать «Отправить».');
    go(site.telegram + '?text=' + encodeURIComponent(buildMessage()));
  });
  // В директ текст не подставить, поэтому копируем
  $('#to-direct').addEventListener('click', async () => {
    if (!ready()) return;
    const ok = await copyText(buildMessage());
    if (!ok) { say('Не получилось скопировать. Выделите текст выше и скопируйте вручную.', true); return; }
    say('Скопировано. Вставьте текст в директ и отправьте.');
    setTimeout(() => go(site.direct), 500);
  });
  buildMessage();
})();
