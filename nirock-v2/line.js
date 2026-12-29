// Одна кисточная линия: от хвоста дракона через всю страницу до записи.
// Точки каждого раздела даёт функция route(раздел, широкий ли экран): они привязаны к фото и заголовкам,
// чтобы линия обходила текст. Если она ничего не вернула, берём data-line="x,y x,y" в процентах от раздела.
// Рисуется по мере прокрутки.
function brushLine(main, tip, route = () => null) {
  const NS = 'http://www.w3.org/2000/svg';
  // Пять «щетинок»: сдвиг от середины, толщина, плотность, сухость (доля пропусков)
  const HAIRS = [[-1.9, 1, .55, .42], [-1, 1.9, .8, .16], [0, 2.6, 1, 0], [1.05, 1.7, .8, .2], [2, .9, .5, .5]];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let parts = [], points = [], reach = 0, goal = 0, started = false, raf = 0, seenWidth = 0, seenHeight = 0;

  // Повторяемая «случайность»: при повороте экрана линия не меняет характер
  const rnd = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  const soft = (x) => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return rnd(i) * (1 - s) + rnd(i + 1) * s; };

  function build() {
    main.querySelectorAll('.thread').forEach((s) => s.remove());
    const m = main.getBoundingClientRect();
    const t = tip();
    const wide = innerWidth > 1000;
    const sections = [...main.querySelectorAll('[data-line]')];
    const knots = [[t.x - 14, t.y - 1, 0], [t.x, t.y, 0]];
    sections.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      const own = route(s, wide);
      if (own) { for (const [x, y] of own) knots.push([x - m.left, y - m.top, i]); return; }
      for (const pair of ((wide && s.dataset.lineWide) || s.dataset.line).split(' ')) {
        const [x, y] = pair.split(',').map(Number);
        knots.push([r.left - m.left + r.width * x / 100, r.top - m.top + r.height * y / 100, i]);
      }
    });
    // Плавная кривая через все точки (сплайн Кэтмелла-Рома), шаг около 7 px
    points = [];
    let len = 0;
    for (let i = 1; i < knots.length - 1; i++) {
      const [a, b, c, d] = [knots[i - 1], knots[i], knots[i + 1], knots[i + 2] || knots[i + 1]];
      const ab = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, bc = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, cd = Math.hypot(d[0] - c[0], d[1] - c[1]) || 1;
      const n = Math.max(2, Math.ceil(bc / 7));
      for (let j = i === 1 ? 0 : 1; j <= n; j++) {
        const s = j / n, s2 = s * s, s3 = s2 * s;
        const p = [0, 1].map((k) => {
          const m1 = ((b[k] - a[k]) / ab + (c[k] - b[k]) / bc) / 2 * bc, m2 = ((c[k] - b[k]) / bc + (d[k] - c[k]) / cd) / 2 * bc;
          return (2 * s3 - 3 * s2 + 1) * b[k] + (s3 - 2 * s2 + s) * m1 + (-2 * s3 + 3 * s2) * c[k] + (s3 - s2) * m2;
        });
        p[0] = Math.max(8, Math.min(m.width - 9, p[0]));      // линию не должен срезать край экрана
        const prev = points[points.length - 1];
        if (prev) len += Math.hypot(p[0] - prev.x, p[1] - prev.y);
        points.push({ x: p[0], y: p[1], at: len, part: c[2] });
      }
    }
    // Нажим кисти: от кончика хвоста тонко, дальше живо меняется
    const size = wide ? 2.1 : 1.45;
    points.forEach((p, i) => {
      const q = points[Math.min(points.length - 1, i + 1)], o = points[Math.max(0, i - 1)];
      const l = Math.hypot(q.x - o.x, q.y - o.y) || 1;
      p.nx = -(q.y - o.y) / l; p.ny = (q.x - o.x) / l;
      p.w = size * (.35 + 1.25 * soft(p.at / 170)) * Math.min(1, .25 + p.at / 160) * Math.min(1, .15 + (len - p.at) / 120);
    });
    parts = sections.map((s, i) => {
      const own = points.filter((p, j) => p.part === i || points[j + 1]?.part === i);
      if (own.length < 2) return null;
      const r = s.getBoundingClientRect(), dx = r.left - m.left, dy = r.top - m.top;
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'thread');
      svg.setAttribute('aria-hidden', 'true');
      const from = own[0].at, size2 = own[own.length - 1].at - from;
      const hairs = HAIRS.map(([off, thick, solid, dry], k) => {
        const el = document.createElementNS(NS, 'path');
        el.setAttribute('d', own.map((p, j) => `${j ? 'L' : 'M'}${(p.x - dx + p.nx * off * p.w).toFixed(1)} ${(p.y - dy + p.ny * off * p.w).toFixed(1)}`).join(''));
        el.setAttribute('stroke-width', (thick * size * .72).toFixed(2));
        el.setAttribute('opacity', solid);
        el.setAttribute('pathLength', size2);
        // Сухая кисть: чередуем мазок и пропуск
        const dash = [];
        for (let x = 0, n = 0; dry && x < size2; n++) {
          const on = 40 + 230 * rnd(n * 3 + k * 17 + i), gap = dry * 190 * rnd(n * 5 + k * 31 + i);
          dash.push(on, gap); x += on + gap;
        }
        svg.append(el);
        return { el, dash };
      });
      s.prepend(svg);
      return { from, size: size2, hairs, shown: -1 };
    }).filter(Boolean);
    paint();
  }

  // Показать линию до длины reach
  function paint() {
    for (const p of parts) {
      const show = Math.max(0, Math.min(p.size, reach - p.from));
      if (show === p.shown) continue;
      p.shown = show;
      for (const { el, dash } of p.hairs) {
        const out = [];
        let x = 0;
        for (let i = 0; i < dash.length && x < show; i++) { const d = Math.min(dash[i], show - x); out.push(d.toFixed(1)); x += d; }
        if (!dash.length) out.push(show);
        if (out.length % 2 === 0) out.push(0);
        el.style.strokeDasharray = `${out.join(' ')} ${p.size + 10}`;
        el.style.visibility = show ? '' : 'hidden';
      }
    }
  }
  function aim() {
    if (!started || !points.length) return;
    const y = innerHeight * .74 - main.getBoundingClientRect().top;
    const end = document.documentElement.scrollHeight - innerHeight - scrollY < 40;
    let i = 0;
    while (i < points.length - 1 && points[i + 1].y <= Math.max(y, points[0].y + 60)) i += 1;
    goal = still || end ? points[points.length - 1].at : Math.max(goal, points[i].at);   // нарисованное не стираем
    if (still) { reach = goal; paint(); } else if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick() {
    raf = 0;
    const left = goal - reach;
    reach = left < 1 ? goal : reach + Math.max(1, left * .09);
    paint();
    if (reach < goal) raf = requestAnimationFrame(tick);
  }
  addEventListener('scroll', aim, { passive: true });
  // Высота страницы меняется («Показать ещё», шаги записи): перекладываем линию
  let timer = 0;
  new ResizeObserver(() => {
    if (main.offsetWidth === seenWidth && main.offsetHeight === seenHeight) return;
    seenWidth = main.offsetWidth; seenHeight = main.offsetHeight;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const share = points.length ? reach / points[points.length - 1].at : 0;
      build();
      reach = Math.min(reach, points[points.length - 1].at);
      if (share === 1) reach = points[points.length - 1].at;
      goal = reach; aim();
    }, points.length ? 120 : 0);
  }).observe(main);
  return { start() { started = true; aim(); } };
}
