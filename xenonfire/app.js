// Xenonfire: живой огонь, ёлка с эскизами, «рисунок → кожа», галерея и заявка
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const site = JSON.parse($('#data').textContent);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isPhone = matchMedia('(pointer: coarse)').matches;
  const go = (id) => $(id).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });

  /* ---------- Акция с ёлкой сама исчезает после 31 января ----------
     Проверить, как сайт выглядит потом: добавить к адресу ?date=2027-02-01 */
  const today = new URLSearchParams(location.search).get('date') || new Date().toLocaleDateString('sv');
  if (today > site.treeUntil) $$('[data-tree]').forEach((el) => el.remove());

  /* ---------- Огонь ----------
     Контур обведён с огня на листах Ксении: [x, высота, 1 = острый кончик].
     Кусок шириной 560 повторяется столько раз, сколько нужно. */
  const TILE = 560;
  const CONTOUR = [
    [0, 0], [26, 34], [38, 92], [27, 150], [44, 232, 1], [66, 176], [72, 138], [58, 92], [58, 44], [84, 10],
    [108, 18], [117, 48], [108, 90, 1], [132, 62], [131, 28], [148, 8], [168, 34], [173, 84], [159, 140], [190, 198, 1],
    [188, 152], [204, 120], [228, 102, 1], [212, 56], [199, 2], [213, -36], [246, -52], [280, -30], [296, 26], [305, 92],
    [342, 144, 1], [323, 102], [327, 62], [352, 42], [383, 70, 1], [378, 34], [366, 8], [384, -8], [432, 46, 1], [424, 4],
    [442, -20], [470, -10], [491, 30], [499, 88], [487, 134], [514, 196, 1], [517, 148], [536, 106], [533, 54], [541, 16],
  ];
  /* Линия огня от x0 до x1. base — средняя высота впадин, H — высота языков.
     o.n — сколько кусков контура, o.shift — с какого места начать, o.down — огонь свисает вниз,
     o.env — огибающая: во сколько раз выше язык в точке 0..1 (нужна ёлке). */
  function flameLine(x0, x1, base, H, time, o) {
    const W = x1 - x0;
    const step = W / o.n / TILE;
    const dir = o.down ? 1 : -1;
    const len = CONTOUR.length;
    const total = Math.round(o.n * len);
    const from = Math.round(o.shift * len);
    const baseX = CONTOUR[from % len][0];
    const pts = [];
    for (let i = 0; i <= total; i++) {
      const j = from + i;
      const [cx, cy, tip] = CONTOUR[j % len];
      const u = ((Math.floor(j / len) - Math.floor(from / len)) * TILE + cx - baseX) * step / W;
      if (u > 1) break;
      const px = x0 + u * W;
      const up = (o.down ? Math.max(0, cy) : cy) / 232; // 0 — впадина, 1 — самый высокий кончик
      const k = o.env ? o.env(u) : 1;
      // чем выше точка, тем сильнее её качает
      const wave = Math.sin(time * 1.5 - up * 2.4 + px * 0.011) * Math.max(0, up) ** 1.4 * TILE * step * 0.034;
      const flick = 1 + 0.06 * Math.sin(time * 2.3 + px * 0.017) * Math.max(0, up);
      pts.push([px + wave, base + dir * up * H * k * flick, tip]);
    }
    pts[0] = [x0, base];
    pts.push([x1, base]);
    const f = (v) => v.toFixed(1);
    let d = '';
    for (let i = 0; i < pts.length - 1; i++) { // сглаживание Катмулла — Рома, на кончиках острый угол
      const [p0, p1, p2, p3] = [pts[i - 1] || pts[i], pts[i], pts[i + 1], pts[i + 2] || pts[i + 1]];
      const t1 = p1[2] ? 0 : 1 / 6;
      const t2 = p2[2] ? 0 : 1 / 6;
      d += `C${f(p1[0] + (p2[0] - p0[0]) * t1)} ${f(p1[1] + (p2[1] - p0[1]) * t1)} ${f(p2[0] - (p3[0] - p1[0]) * t2)} ${f(p2[1] - (p3[1] - p1[1]) * t2)} ${f(p2[0])} ${f(p2[1])}`;
    }
    return `M${f(x0)} ${f(base)}${d}`;
  }

  const NS = 'http://www.w3.org/2000/svg';
  const add = (parent, name, attrs) => {
    const el = document.createElementNS(NS, name);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    parent.appendChild(el);
    return el;
  };
  const scenes = []; // всё, что шевелится: { el, draw(time, now), on }

  // Полосы огня между разделами. data-fire="цвет:высота:сдвиг:подъём, ..." от дальнего слоя к ближнему
  $$('svg[data-fire]').forEach((svg) => {
    const layers = svg.dataset.fire.split(',').map((s) => {
      const [color, h, shift, lift] = s.trim().split(':');
      const el = add(svg, 'path', { fill: color });
      const grain = color === '#d1658f' ? add(svg, 'path', { fill: 'url(#grain)' }) : null;
      return { el, grain, h: +h, shift: +shift, lift: +lift || 0 };
    });
    scenes.push({
      el: svg,
      draw(time) {
        const W = svg.clientWidth;
        const H = svg.clientHeight;
        if (!W || !H) return; // полоса скрыта, рисовать нечего
        layers.forEach((l, i) => {
          const high = H * l.h * (0.86 - l.lift);
          const n = Math.max(1, (W + 80) / (high * 2.5)); // пропорции как на листах
          const line = flameLine(-40, W + 40, H * (1 - l.lift) - high * 0.26 - 2, high, time + i * 3, { n, shift: l.shift });
          const d = `${line}V${H + 2}H-40Z`;
          l.el.setAttribute('d', d);
          if (l.grain) l.grain.setAttribute('d', d);
        });
      },
    });
  });

  // Ёлка: ярусы с огнём, который свисает вниз, как ветки
  const treeSvg = $('#tree-fire');
  if (treeSvg) {
    const tiers = [ // [низ, полуширина, вершина, длина языков, кусков контура, сдвиг, цвет]
      [1010, 480, 560, 190, 2.3, 0.1, '#7d2856'], [810, 405, 390, 180, 2, 0.5, '#a63f70'], [610, 325, 240, 165, 1.6, 0.25, '#d1658f'],
      [420, 240, 120, 145, 1.2, 0.7, '#b94a7c'], [255, 150, 10, 110, 0.8, 0.4, '#e48bab'],
    ].map(([y, half, top, h, n, shift, color]) => ({
      y, half, top, h, n, shift, el: add(treeSvg, 'path', { fill: color }), grain: add(treeSvg, 'path', { fill: 'url(#grain)' }),
    }));
    scenes.push({
      el: treeSvg,
      draw(time) {
        tiers.forEach((t, i) => {
          const a = 500 - t.half;
          const b = 500 + t.half;
          const mid = (t.y + t.top) / 2;
          const line = flameLine(a, b, t.y, t.h, time * 0.8 + i, { n: t.n, shift: t.shift, down: true, env: (u) => Math.min(1, u * 5 + 0.1, (1 - u) * 5 + 0.1) });
          const lean = Math.sin(time * 0.9 + i) * 5;
          const d = `${line}C${b - t.half * 0.42} ${t.y - 12} ${500 + t.half * 0.16} ${mid} ${500 + lean} ${t.top}C${500 - t.half * 0.16} ${mid} ${a + t.half * 0.42} ${t.y - 12} ${a} ${t.y}Z`;
          t.el.setAttribute('d', d);
          t.grain.setAttribute('d', d);
        });
      },
    });
  }

  /* ---------- Рисунок → кожа: фронт огня поднимается и открывает фото ---------- */
  const burn = { p: 0, goal: 0, from: 0, t0: 0, i: 0, touched: false };
  const box = $('#burn');
  const skin = $('#burn-skin');
  const [fire, fireGrain] = $$('#burn-fire path');
  const burnBtn = $('#burn-btn');
  function drawBurn(time) {
    const W = box.clientWidth;
    const H = box.clientHeight;
    const y = H * 1.08 - burn.p * H * 1.55; // высота фронта: от низа листа до верха с запасом
    const top = flameLine(-30, W + 30, y, H * 0.3, time * 2.4, { n: 1.4, shift: 0.1 });
    const low = flameLine(-30, W + 30, y + H * 0.15, H * 0.24, time * 2.4 + 2, { n: 1.7, shift: 0.6 });
    const tail = `V${(H * 2.4).toFixed(0)}H-30Z`;
    const on = burn.p > 0.001 && burn.p < 0.999;
    const d = on ? top + tail : 'M0 0';
    fire.setAttribute('d', d);
    fireGrain.setAttribute('d', d);
    skin.style.visibility = burn.p > 0.001 ? 'visible' : 'hidden';
    skin.style.clipPath = on ? `path('${low}${tail}')` : 'none';
  }
  function setBurn(goal) {
    burn.from = burn.p;
    burn.goal = goal;
    burn.t0 = performance.now();
    if (calm) burn.p = goal;
    burnBtn.textContent = goal ? 'Вернуть рисунок' : 'Поджечь рисунок';
    box.setAttribute('aria-label', goal ? 'На фото готовая татуировка. Нажмите, чтобы вернуть рисунок' : 'Рисунок на бумаге. Нажмите, чтобы увидеть татуировку');
    drawBurn(0);
  }
  const toggleBurn = () => { burn.touched = true; setBurn(burn.goal ? 0 : 1); };
  box.addEventListener('click', toggleBurn);
  burnBtn.addEventListener('click', toggleBurn);
  $$('.pair-tab').forEach((b) => b.addEventListener('click', () => {
    burn.touched = true;
    burn.i = +b.dataset.pair;
    const pick = burn.i;
    const p = site.pairs[pick];
    $$('.pair-tab').forEach((x) => x.setAttribute('aria-pressed', x === b));
    burn.p = 0;
    setBurn(0);
    const sketch = $('#burn-sketch');
    sketch.src = `img/pair/${p.id}.webp`;
    sketch.alt = `Эскиз: ${p.name}`;
    skin.src = `img/${p.id}.webp`;
    skin.alt = `Татуировка: ${p.name}`;
    // ждём, пока загрузятся обе картинки, даём рассмотреть рисунок и поджигаем
    Promise.all([sketch, skin].map((m) => m.decode().catch(() => {})))
      .then(() => setTimeout(() => { if (burn.i === pick && !burn.goal) setBurn(1); }, 600));
  }));
  scenes.push({
    el: box,
    draw(time, now) {
      if (burn.p === burn.goal) return;
      const k = Math.max(0, Math.min(1, (now - burn.t0) / 1900));
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      burn.p = k === 1 ? burn.goal : burn.from + (burn.goal - burn.from) * e;
      drawBurn(time);
    },
  });
  // Первый рисунок загорается сам, когда до него долистали
  new IntersectionObserver((es, io) => {
    if (!es[0].isIntersecting) return;
    io.disconnect();
    setTimeout(() => { if (!burn.touched) setBurn(1); }, 900);
  }, { threshold: 0.6 }).observe(box);

  /* ---------- Общий цикл: рисуем только то, что на экране, около 30 кадров в секунду ---------- */
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    scenes.find((x) => x.el === e.target).on = e.isIntersecting;
  }), { rootMargin: '80px' });
  scenes.forEach((s) => { s.draw(0, 0); seen.observe(s.el); });
  drawBurn(0);
  if (!calm) {
    let last = 0;
    const loop = (now) => {
      requestAnimationFrame(loop);
      if (now - last < 32) return;
      last = now;
      scenes.forEach((s) => s.on && s.draw(now / 1000, now));
    };
    requestAnimationFrame(loop);
  }
  addEventListener('resize', () => { scenes.forEach((s) => s.draw(0, performance.now())); drawBurn(0); });

  /* ---------- Окно с эскизом ---------- */
  const state = { pick: null, zones: new Set(), size: 1 };
  const sketchDlg = $('#sketch-dlg');
  let current = null;
  const treeSketch = (id) => ({ ...site.tree.find((t) => t.id === id), tree: true, src: `img/tag/${id}.webp` });
  const flashSketch = (id) => ({ ...site.sketches.find((s) => s.id === id), src: `img/ink/${id}.webp` });
  function openSketch(s) {
    current = s;
    const im = $('#sketch-img');
    im.src = s.src;
    im.alt = s.name;
    $('#sketch-name').textContent = s.name;
    $('#sketch-note').textContent = s.tree
      ? `С ёлки: ${site.treePrice} в декабре и январе.`
      : 'Свободен ли эскиз и сколько он стоит, подскажет Ксения.';
    $('#sketch-take').textContent = s.tree ? 'Снять с ёлки' : 'Хочу этот эскиз';
    sketchDlg.showModal();
  }
  function setPick(s) {
    state.pick = s;
    $$('.tag').forEach((t) => t.classList.toggle('taken', !!s && s.tree === true && t.dataset.tag === s.id));
    $('#pick').hidden = !s;
    if (s) {
      $('#pick-img').src = s.src;
      $('#pick-name').textContent = s.name;
      $('#pick-note').textContent = s.tree ? `эскиз с ёлки, ${site.treePrice}` : 'эскиз Ксении';
    }
    $('#idea-label').textContent = s ? 'Что добавить или поменять' : 'Твоя идея?';
    build();
  }
  $$('.tag').forEach((b) => b.addEventListener('click', () => openSketch(treeSketch(b.dataset.tag))));
  $$('.sketch').forEach((b) => b.addEventListener('click', () => openSketch(flashSketch(b.dataset.sketch))));
  $('#sketch-take').addEventListener('click', () => { sketchDlg.close(); setPick(current); go('#zapis'); });
  $('#pick-off').addEventListener('click', () => { setPick(null); $('#idea').focus(); });
  $$('[data-own]').forEach((b) => b.addEventListener('click', () => {
    setPick(null);
    go('#zapis');
    $('#idea').focus({ preventScroll: true });
  }));

  /* ---------- Галерея ---------- */
  const items = $$('.work');
  let shown = items.map((_, i) => i);
  let at = 0;
  $$('.filter').forEach((b) => b.addEventListener('click', () => {
    const f = b.dataset.filter;
    $$('.filter').forEach((x) => x.setAttribute('aria-pressed', x === b));
    shown = [];
    items.forEach((li, i) => {
      const ok = f === 'Все' || li.dataset.group === f;
      li.hidden = !ok;
      if (ok) shown.push(i);
    });
    $('#works-grid').classList.toggle('filtered', f !== 'Все');
  }));
  const workDlg = $('#work-dlg');
  function showWork(i) {
    at = (i + shown.length) % shown.length;
    const w = site.works[shown[at]];
    const im = $('#work-img');
    im.src = `img/${w.img}.webp`;
    im.alt = `${w.name}, ${w.zone}`;
    $('#work-name').textContent = w.name;
    $('#work-zone').textContent = w.zone;
    $('#work-note').textContent = w.note || '';
    $('#work-count').textContent = `${at + 1} из ${shown.length}`;
  }
  items.forEach((li, i) => $('button', li).addEventListener('click', () => { showWork(shown.indexOf(i)); workDlg.showModal(); }));
  $('#work-prev').addEventListener('click', () => showWork(at - 1));
  $('#work-next').addEventListener('click', () => showWork(at + 1));
  workDlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') showWork(at - 1);
    if (e.key === 'ArrowRight') showWork(at + 1);
  });
  let touchX = 0;
  workDlg.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  workDlg.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 45) showWork(at + (dx < 0 ? 1 : -1));
  });
  $('#work-like').addEventListener('click', () => {
    const w = site.works[shown[at]];
    workDlg.close();
    $('#idea').value = `Хочу что-то похожее на работу «${w.name}».`;
    setPick(null);
    go('#zapis');
  });
  $$('dialog').forEach((d) => {
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); // клик мимо окна
    $('.close', d).addEventListener('click', () => d.close());
  });

  /* ---------- Уход: два способа ---------- */
  $$('.care-tab').forEach((b) => b.addEventListener('click', () => {
    $$('.care-tab').forEach((x) => x.setAttribute('aria-pressed', x === b));
    $$('[data-care-text]').forEach((p) => { p.hidden = p.dataset.careText !== b.dataset.care; });
  }));

  /* ---------- Заявка ---------- */
  const form = $('#order');
  const status = $('#status');
  function toggleZone(z) {
    if (!state.zones.delete(z)) state.zones.add(z);
    $$('[data-zone]').forEach((el) => el.setAttribute('aria-pressed', state.zones.has(el.dataset.zone)));
    $('#zone-text').textContent = state.zones.size ? [...state.zones].join(', ') : 'пока не выбрано';
    build();
  }
  $$('[data-zone]').forEach((el) => {
    el.addEventListener('click', () => toggleZone(el.dataset.zone));
    if (el.tagName !== 'BUTTON') {
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleZone(el.dataset.zone); }
      });
    }
  });
  const size = $('#size');
  function setSize() {
    state.size = +size.value;
    $('#size-text').textContent = site.sizes[state.size];
    size.setAttribute('aria-valuetext', site.sizes[state.size]);
    $('#size-fire').style.setProperty('--s', [0.3, 0.52, 0.76, 1][state.size]);
  }
  size.addEventListener('input', setSize);

  function build() {
    const name = $('#name').value.trim();
    const idea = $('#idea').value.trim();
    const lines = [`Здравствуйте, Ксения! Меня зовут ${name ? name + '.' : '…'}`];
    if (state.pick) {
      lines.push(state.pick.tree
        ? `Хочу эскиз с ёлки: «${state.pick.name}», ${site.treePrice}.`
        : `Нравится ваш эскиз «${state.pick.name}». Он свободен?`);
      if (idea) lines.push(`Пожелания: ${idea}`);
    } else {
      lines.push(idea ? `Моя идея: ${idea}` : 'Хочу обсудить идею для тату.');
    }
    if (state.zones.size) lines.push(`Место: ${[...state.zones].join(', ')}.`);
    lines.push(`Размер: ${site.sizes[state.size]}.`);
    if ($('#first').checked) lines.push('Это моя первая тату.');
    if ($('#cover').checked) lines.push('Нужно перекрыть старую тату.');
    $('#msg').textContent = lines.join('\n');
    return lines.join('\n');
  }
  form.addEventListener('input', () => {
    status.textContent = '';
    if ($('#name').value.trim()) $('#name').removeAttribute('aria-invalid');
    build();
  });

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) { // запасной способ для старых браузеров
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0';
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
  function nameOk() {
    if ($('#name').value.trim()) return true;
    $('#name').setAttribute('aria-invalid', 'true');
    say('Напишите имя, чтобы Ксения знала, как к вам обращаться.', true);
    $('#name').focus();
    return false;
  }
  const open = (url) => window.open(url, isPhone ? '_self' : '_blank', 'noopener');
  form.addEventListener('submit', (e) => { // WhatsApp открывается сразу с готовым текстом
    e.preventDefault();
    if (!nameOk()) return;
    say('Открываю WhatsApp. Останется нажать «Отправить».');
    open(`https://wa.me/${site.whatsapp}?text=${encodeURIComponent(build())}`);
  });
  $('#to-direct').addEventListener('click', async () => { // в директ текст подставить нельзя, поэтому копируем
    if (!nameOk()) return;
    if (!await copyText(build())) { say('Не получилось скопировать. Выделите текст сообщения и скопируйте вручную.', true); return; }
    say('Текст скопирован. Вставьте его в директ и отправьте.');
    setTimeout(() => open(site.direct), 600);
  });
  setSize();
  setPick(null);
})();
