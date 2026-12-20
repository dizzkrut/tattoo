// Украшения и ухо: рисует камни из граней, чтобы они блестели вслед за светом.
// Координаты уха: квадрат 1000x1000, он же кадр img/ear.webp.
const Jewels = (() => {
  // Цвет камня: от тени к блику
  const STONES = {
    clear: [[92, 88, 104], [255, 255, 255]],
    garnet: [[58, 2, 14], [255, 122, 132]],
    blue: [[22, 20, 74], [150, 160, 255]],
    black: [[6, 6, 8], [150, 150, 160]],
  };
  const METAL = {
    silver: { line: '#a5a1a9', ball: 'url(#ballSilver)', dark: '#4d4a52' },
    gold: { line: '#d9aa4c', ball: 'url(#ballGold)', dark: '#7a5416' },
  };
  const DEFS = `<defs>
    <radialGradient id="ballSilver" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#d3d0d6"/><stop offset=".75" stop-color="#6e6a74"/><stop offset="1" stop-color="#35323a"/></radialGradient>
    <radialGradient id="ballGold" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff6d8"/><stop offset=".3" stop-color="#efc766"/><stop offset=".75" stop-color="#a8741f"/><stop offset="1" stop-color="#553608"/></radialGradient>
    <filter id="drop" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="3" dy="7" stdDeviation="5" flood-color="#1a0205" flood-opacity=".75"/></filter>
  </defs>`;

  let metal = 'silver';
  const TAU = Math.PI * 2;
  const f1 = (n) => n.toFixed(1);
  const pt = (p) => `${f1(p[0])} ${f1(p[1])}`;

  // Контур камня: точки по кругу, сжатые под нужную форму
  const outline = (shape, w, h) => Array.from({ length: 12 }, (_, i) => {
    const t = (i / 12) * TAU;
    const c = Math.cos(t);
    const s = Math.sin(t);
    if (shape === 'marquise') return [c * w / 2, Math.sign(s) * Math.abs(s) ** 1.6 * h / 2];
    if (shape === 'pear') return [c * w / 2 * (s < 0 ? 1 + s * 0.75 : 1), s * h / 2];
    if (shape === 'heart') return [w / 2 * Math.sign(s) * Math.abs(s) ** 1.5, -h / 2 * (0.82 * c - 0.36 * Math.cos(2 * t) - 0.1 * Math.cos(3 * t) + 0.18)];
    return [c * w / 2, s * h / 2];
  });

  // Один камень: оправа, грани вокруг площадки и сама площадка
  function gem(shape, x, y, w, h, rot = 0, stone = 'clear') {
    const out = outline(shape, w, h);
    const inn = out.map(([a, b]) => [a * 0.52, b * 0.52]);
    const turn = rot * Math.PI / 180;
    const facet = (n, tone, points) => `<path class="fc" data-n="${n.toFixed(2)}" data-t="${tone}" data-s="${stone}" d="M${points.map(pt).join('L')}Z"/>`;
    let facets = '';
    out.forEach((p, i) => {
      const j = (i + 1) % out.length;
      const n = Math.atan2(p[1] + out[j][1], p[0] + out[j][0]) + turn;
      const tone = i % 2 ? 0.14 : -0.1;
      facets += facet(n, tone, [p, out[j], inn[i]]) + facet(n + 0.7, -tone, [out[j], inn[j], inn[i]]);
    });
    const table = facet(turn - 2, 0.26, inn.slice(0, 7)) + facet(turn + 1, 0.12, [...inn.slice(6), inn[0]]);
    const rim = `<path d="M${out.map(pt).join('L')}Z" fill="${METAL[metal].dark}" stroke="${METAL[metal].line}" stroke-width="5" stroke-linejoin="round"/>`;
    return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(rot)})">${rim}${facets}${table}</g>`;
  }
  const ball = (x, y, r) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${METAL[metal].ball}"/>`;
  // Металлическая трубка: тёмный край, светлая середина, узкий блик
  const tube = (d, w) => [[METAL[metal].dark, 1, 1], [METAL[metal].line, 0.6, 1], ['#fff', 0.16, 0.6]]
    .map(([color, part, alpha]) => `<path d="${d}" fill="none" stroke="${color}" stroke-opacity="${alpha}" stroke-width="${f1(w * part)}" stroke-linecap="round"/>`).join('');
  const polar = (r, deg) => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180)];

  // Все украшения рисуются вокруг точки 0,0
  const LOOKS = {
    stud: ['камень', () => gem('round', 0, 0, 44, 44)],
    marquise: ['маркиз', () => gem('marquise', 0, 0, 60, 34, 90)],
    trio: ['три камня', () => [-90, 30, 150].map((a) => gem('round', ...polar(17, a), 27, 27)).join('')],
    leaf: ['лепестки', () => [-125, -70, -15].map((a) => gem('marquise', ...polar(30, a), 50, 27, a)).join('') + ball(0, 4, 7)],
    flower: ['цветок', () => [0, 72, 144, 216, 288].map((a) => gem('marquise', ...polar(31, a - 90), 46, 24, a - 90)).join('') + ball(0, 0, 9)],
    crown: ['корона', () => [[-56, 20], [-29, 25], [0, 30], [29, 25], [56, 20]].map(([a, s]) => {
      const [x, y] = polar(78, 180 + a);
      return gem('marquise', x + 78, y, s * 2, s * 1.05, 180 + a);
    }).join('')],
    arc: ['дуга', () => [[-52, 23], [-28, 29], [0, 38], [29, 29], [53, 23]].map(([a, s]) => {
      const [x, y] = polar(82, 180 + a);
      return gem('round', x + 82, y, s, s);
    }).join('') + [-66, -40, -14, 15, 41, 67].map((a) => {
      const [x, y] = polar(100, 180 + a);
      return ball(x + 82, y, 5.5);
    }).join('')],
    drop: ['капля', () => gem('pear', 0, 0, 44, 56, -8, 'garnet')],
    heart: ['сердце', () => gem('heart', 0, 0, 50, 46, 0, 'black')],
    vine: ['ветка', () => tube('M-38 -48C-8 -40 22 -6 24 44', 7) + gem('marquise', 12, -54, 46, 24, 12) + gem('round', -20, -6, 32, 32) + gem('marquise', 48, -2, 44, 23, 22) + gem('pear', 25, 56, 30, 42)],
    butterfly: ['бабочка', () => gem('marquise', -24, -24, 62, 34, 52, 'blue') + gem('marquise', 27, -20, 62, 34, 128, 'blue') + gem('marquise', -17, 20, 40, 24, -45, 'blue') + gem('marquise', 19, 22, 40, 24, 45, 'blue') + gem('marquise', 1, 0, 40, 15, 88)],
    ring: ['кольцо', () => tube('M6 -52A52 52 0 1 0 34 44', 11) + gem('round', -50, 14, 34, 34)],
    pave: ['кольцо с камнями', () => tube('M6 -52A52 52 0 1 0 34 44', 9) + [-104, -130, -156, 178, 152, 126, 100, 74].map((a) => gem('round', ...polar(52, a), 23, 23)).join('')],
    banana: ['банан', () => tube('M0 -44L0 44', 10) + ball(0, -46, 15) + ball(0, 46, 15)],
    bananaGem: ['банан с камнем', () => tube('M0 -44L0 44', 10) + ball(0, -46, 13) + gem('round', 0, 46, 34, 34)],
    bar: ['штанга', () => tube('M-392 78L0 0', 11) + ball(-394, 78, 17) + ball(0, 0, 17)],
    barShort: ['штанга', () => tube('M-62 0L62 0', 11) + ball(-64, 0, 18) + ball(64, 0, 18)],
    circ: ['циркуляр', () => tube('M-22 46A50 50 0 1 1 22 46', 11) + ball(-24, 48, 15) + ball(24, 48, 15)],
    pair: ['два лабрета', () => ball(-55, 0, 19) + ball(55, 0, 19)],
  };

  const draw = (look) => LOOKS[look][1]();
  const nameOf = (look) => LOOKS[look][0];

  // Наклон украшения под изгиб хряща
  const TILT = { conch: -24, helix: 20, rook: 16, ahelix: 78, atragus: -14 };
  const placed = (id, look) => {
    const p = DATA.points[id];
    const turn = look === 'crown' && id !== 'conch' ? 34 : TILT[id] || 0;
    return `<g transform="translate(${p.x} ${p.y}) rotate(${turn})">${draw(look)}</g>`;
  };

  // Свет: угол, с которого он падает. Грань светлее, если повёрнута к нему
  function light(root, angle) {
    root.querySelectorAll('.fc').forEach((el) => {
      const d = el.dataset;
      const k = Math.max(0, Math.min(1, 0.52 + 0.46 * Math.cos(angle * 2 - d.n * 2) + Number(d.t)));
      const [a, b] = STONES[d.s];
      el.setAttribute('fill', `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`);
    });
  }

  // Карта уха для кабинета: готовые проколы украшениями, планы пунктиром
  const onEar = (list) => list.filter((i) => DATA.points[i.id]);
  const earMap = (done, plan = []) => `<svg class="earmap" viewBox="60 20 860 960" role="img" aria-label="Карта уха">
    <image href="img/s/ear.webp" width="1000" height="1000"/>
    ${onEar(plan).map((i) => `<circle class="plan" cx="${DATA.points[i.id].x}" cy="${DATA.points[i.id].y}" r="34"/>`).join('')}
    ${onEar(done).map((i) => `<g filter="url(#drop)">${placed(i.id, i.look || DATA.points[i.id].looks[0])}</g>`).join('')}</svg>`;

  // Украшение отдельно, крупно
  const solo = (look) => `<svg viewBox="-110 -110 220 220" aria-hidden="true"><g filter="url(#drop)">${draw(look)}</g></svg>`;

  return { DEFS, placed, light, earMap, solo, nameOf, setMetal: (v) => { metal = METAL[v] ? v : 'silver'; } };
})();
