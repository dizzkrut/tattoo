// Лиса-кицунэ: рисуется кодом на canvas. Девять хвостов, глаза следят за курсором,
// при прокрутке камера влетает в зрачок (свойство zoom от 0 до 1).
(() => {
  const TAU = Math.PI * 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (t) => t * t * (3 - 2 * t);

  // Правая половина маски (единица = полуширина морды, ось Y вниз). Левая получается отражением.
  const P = (d) => new Path2D(d);
  const FACE = P('M0,-.58 C.1,-.6 .2,-.66 .27,-.74 Q.5,-1.22 .87,-1.66 Q1.0,-1.1 .95,-.55 Q1.02,-.3 1.1,-.12 Q1.16,.12 1.36,.34 Q1.14,.34 1.04,.3 Q1.06,.5 1.2,.72 Q.94,.68 .8,.6 Q.78,.74 .84,.92 Q.58,.82 .46,.8 Q.36,1.06 .2,1.2 Q.08,1.28 0,1.28 Z');
  const EAR = P('M.4,-.78 Q.58,-1.16 .8,-1.42 Q.87,-1.0 .83,-.6 Q.66,-.78 .4,-.78 Z');
  const EAR_HAIR = P('M.46,-.74 Q.6,-.9 .62,-1.12 Q.68,-.96 .67,-.88 Q.74,-.98 .76,-1.1 Q.8,-.84 .81,-.58 Q.68,-.72 .46,-.74 Z');
  // Глаз: миндаль, внешний угол поднят
  const EYE = 'M.2,.2 Q.36,-.14 .9,-.2 Q.74,.2 .46,.26 Q.3,.28 .2,.2 Z';
  const EYE_P = P(EYE);
  // Чёрная неотрайбл-обводка глаза с «крыльями»
  const WING = P('M.08,.34 Q.16,.02 .42,-.14 Q.66,-.28 .9,-.3 Q1.06,-.36 1.2,-.6 Q1.2,-.28 1.02,-.14 Q1.12,-.12 1.26,-.16 Q1.1,.04 .9,.06 Q.8,.28 .56,.36 Q.4,.4 .3,.36 Q.24,.5 .3,.74 Q.12,.58 .08,.34 Z');
  // Знаки на лбу и щеках
  const BROW = P('M.08,-.2 Q.12,-.46 .36,-.56 Q.26,-.42 .28,-.34 Q.4,-.48 .6,-.5 Q.34,-.36 .22,-.14 Q.14,-.1 .08,-.2 Z');
  const CHEEK = P('M.5,.56 Q.74,.5 .96,.3 Q.86,.5 .74,.56 Q.86,.58 1.0,.56 Q.78,.7 .58,.64 Q.5,.64 .5,.56 Z');
  const CHEEK2 = P('M.4,.72 Q.54,.74 .68,.8 Q.5,.84 .38,.78 Z');
  const MARK = P('M0,-.5 Q.06,-.3 .05,-.1 Q.03,.16 0,.36 Z M0,-.62 Q.07,-.6 .09,-.54 Q.04,-.52 0,-.46 Z');
  const NOSE = P('M0,.84 Q.14,.82 .2,.88 Q.14,1.0 0,1.04 Z');
  const MOUTH = P('M0,1.02 L.02,1.02 L.02,1.1 Q.16,1.14 .3,.96 Q.24,1.16 .1,1.18 Q.04,1.18 0,1.14 Z');
  const FANG = P('M.13,1.12 L.2,1.08 L.175,1.22 Z');

  class Fox {
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.opts = Object.assign({ cx: .5, cy: .5, size: .12, tails: 9, total: 9, lines: false }, opts);
      this.tails = 0;             // сколько хвостов раскрыто сейчас (плавное число)
      this.target = this.opts.tails;
      this.zoom = 0;
      this.flare = 0;             // всплеск хвостов после клика
      this.px = 0; this.py = 0;   // сглаженный курсор, -1..1
      this.tx = 0; this.ty = 0;
      this.blink = 0; this.nextBlink = 2.5;
      this.t = 0; this.last = 0; this.visible = false;
      this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (this.still) this.tails = this.target;
      this.readColors();
      this.resize();
      new ResizeObserver(() => { this.resize(); this.draw(); }).observe(canvas);
      new IntersectionObserver((es) => {
        const was = this.visible;
        this.visible = es[es.length - 1].isIntersecting;
        if (this.visible && !was) this.run();
      }).observe(canvas);
      addEventListener('pointermove', (e) => this.look(e.clientX, e.clientY), { passive: true });
    }
    readColors() {
      const s = getComputedStyle(this.canvas);
      const v = (n, d) => (s.getPropertyValue(n).trim() || d);
      this.col = { bg: v('--c-bg', '#ff5a1c'), tail: v('--c-tail', '#0c0a10'), tip: v('--c-tip', '#fff'), ray: v('--c-ray', '#ef4a0c'), eye: v('--c-eye', '#8fe01f'), ear: v('--c-ear', '#ff5a1c'), ink: '#0c0a10' };
    }
    look(x, y) {
      const r = this.canvas.getBoundingClientRect();
      this.tx = clamp((x - r.left - r.width * this.opts.cx) / (r.width * .5), -1, 1);
      this.ty = clamp((y - r.top - r.height * this.opts.cy) / (r.height * .5), -1, 1);
    }
    resize() {
      const r = this.canvas.getBoundingClientRect();
      const d = Math.min(devicePixelRatio || 1, 1.75);
      this.w = r.width || 1; this.h = r.height || 1; this.d = d;
      this.canvas.width = Math.round(this.w * d);
      this.canvas.height = Math.round(this.h * d);
      this.R = this.opts.radius ? this.opts.radius(this.w, this.h) : Math.min(this.w, this.h) * this.opts.size;
    }
    poke() { this.flare = 1; this.blink = 1; }
    hit(clientX, clientY) { // попали ли по морде
      const r = this.canvas.getBoundingClientRect();
      return Math.hypot(clientX - r.left - this.w * this.opts.cx, clientY - r.top - this.h * this.opts.cy) < this.R * 1.4;
    }
    run() {
      if (this.still) { this.draw(); return; }
      const loop = (now) => {
        if (!this.visible) { this.last = 0; return; }
        const dt = this.last ? Math.min(.12, (now - this.last) / 1000) : .016;
        const real = this.last ? Math.min(1, (now - this.last) / 1000) : 0;
        this.last = now; this.step(dt, real); this.draw();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
    step(dt, real = dt) {
      this.t += dt;
      this.px += (this.tx - this.px) * Math.min(1, dt * 6);
      this.py += (this.ty - this.py) * Math.min(1, dt * 6);
      this.tails = this.tails < this.target ? Math.min(this.target, this.tails + real * 5.5) : this.target;
      this.flare *= Math.exp(-dt * 2.2);
      this.nextBlink -= dt;
      if (this.nextBlink < 0) { this.blink = 1; this.nextBlink = 2 + Math.random() * 4; }
      this.blink = Math.max(0, this.blink - dt * 5);
    }
    // Осевая линия и контуры одного хвоста
    tailShape(i, grow) {
      const n = this.opts.total, mid = (n - 1) / 2, k = i - mid, side = k === 0 ? (i % 2 ? 1 : -1) : Math.sign(k);
      const R = this.R, N = 36, t = this.t;
      const base = -Math.PI / 2 + k * (this.opts.spread || .41) + this.px * .07 * (1 - Math.abs(k) / n);
      const len = R * (this.opts.len || 4.7) * (1 - Math.abs(k) * .035 + (i % 2 ? .05 : -.03)) * grow * (1 + this.flare * .08);
      const wMax = R * .46 * (.35 + .65 * grow);
      let a = base, x = 0, y = R * .35;
      const pts = [];
      for (let s = 0; s <= N; s++) {
        const u = s / N;
        const wave = Math.sin(t * 1.15 + i * .83 - u * 3.4) * (.16 + this.flare * .34) * u;
        const curl = side * (k === 0 ? .4 : .86) * Math.sin(u * 4.5) * (.45 + .55 * u);
        a = base + curl + wave + this.px * .22 * u * u;
        x += Math.cos(a) * len / N; y += Math.sin(a) * len / N;
        const w = wMax * 2.05 * Math.pow(u + .01, .85) * Math.pow(1 - u, .6) + (1 - u) * R * .06;
        pts.push({ x, y, nx: -Math.sin(a), ny: Math.cos(a), a, w, u });
      }
      return { pts, side };
    }
    drawTail(i, grow, ghost) {
      const { ctx, R, col } = this;
      const { pts, side } = this.tailShape(i, grow);
      const N = pts.length - 1;
      // плавный контур хвоста
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
      for (let s = 0; s <= N; s++) { const p = pts[s]; ctx.lineTo(p.x + p.nx * p.w, p.y + p.ny * p.w); }
      for (let s = N; s >= 0; s--) { const p = pts[s]; ctx.lineTo(p.x - p.nx * p.w, p.y - p.ny * p.w); }
      ctx.closePath();
      // острые пряди по краям, направлены к кончику (как шипы неотрайбла)
      if (grow > .3) for (const [at, sgn, size] of [[9, 1, .5], [13, -1, .62], [17, 1, .66], [21, -1, .5]]) {
        const A = pts[at - 3], B = pts[at + 3], f = R * size * grow;
        const ax = A.x + A.nx * A.w * sgn * .9, ay = A.y + A.ny * A.w * sgn * .9;
        const bx = B.x + B.nx * B.w * sgn * .9, by = B.y + B.ny * B.w * sgn * .9;
        const q = B.a + sgn * .5, tx = bx + Math.cos(q) * f, ty = by + Math.sin(q) * f;
        const m = [ax, ay, ax + Math.cos(A.a + sgn * .55) * f * .9, ay + Math.sin(A.a + sgn * .55) * f * .9, tx, ty, bx + Math.cos(B.a + sgn * .1) * f * .35, by + Math.sin(B.a + sgn * .1) * f * .35, bx, by];
        // обе стороны обходим в одном направлении, чтобы заливка складывалась
        if (sgn > 0) { ctx.moveTo(m[0], m[1]); ctx.quadraticCurveTo(m[2], m[3], m[4], m[5]); ctx.quadraticCurveTo(m[6], m[7], m[8], m[9]); }
        else { ctx.moveTo(m[8], m[9]); ctx.quadraticCurveTo(m[6], m[7], m[4], m[5]); ctx.quadraticCurveTo(m[2], m[3], m[0], m[1]); }
        ctx.closePath();
      }
      ctx.lineJoin = 'round';
      if (ghost) { ctx.setLineDash([R * .05, R * .07]); ctx.lineWidth = Math.max(1, R * .018); ctx.strokeStyle = col.tip; ctx.globalAlpha = .4; ctx.stroke(); ctx.globalAlpha = 1; ctx.setLineDash([]); return; }
      ctx.lineWidth = R * .1; ctx.strokeStyle = col.bg; ctx.stroke();
      ctx.fillStyle = col.tail; ctx.fill();
      // белый кончик с рваной границей
      const c = Math.round(N * .7);
      ctx.beginPath();
      const M = pts[c];
      ctx.moveTo(M.x + M.nx * M.w * .93, M.y + M.ny * M.w * .93);
      for (let s = c; s <= N; s++) { const p = pts[s]; ctx.lineTo(p.x + p.nx * p.w * .9, p.y + p.ny * p.w * .9); }
      for (let s = N; s >= c; s--) { const p = pts[s]; ctx.lineTo(p.x - p.nx * p.w * .9, p.y - p.ny * p.w * .9); }
      const teeth = 4;
      for (let z = 0; z < teeth; z++) {
        const v0 = lerp(-.93, .93, (z + .5) / teeth), v1 = lerp(-.93, .93, (z + 1) / teeth);
        const back = pts[Math.max(0, c - (z % 2 ? 5 : 8))], fwd = pts[c + 1];
        ctx.lineTo(back.x + back.nx * back.w * v0 * .9, back.y + back.ny * back.w * v0 * .9);
        ctx.lineTo(fwd.x + fwd.nx * fwd.w * v1 * .93, fwd.y + fwd.ny * fwd.w * v1 * .93);
      }
      ctx.closePath(); ctx.fillStyle = col.tip; ctx.fill();
      // тонкая прядь-лезвие внутри
      ctx.beginPath();
      const b0 = pts[5], b1 = pts[12], b2 = pts[19];
      const off = side * .3;
      ctx.moveTo(b0.x + b0.nx * b0.w * off, b0.y + b0.ny * b0.w * off);
      ctx.quadraticCurveTo(b1.x + b1.nx * b1.w * off * 1.9, b1.y + b1.ny * b1.w * off * 1.9, b2.x + b2.nx * b2.w * off, b2.y + b2.ny * b2.w * off);
      ctx.quadraticCurveTo(b1.x + b1.nx * b1.w * off * 1.3, b1.y + b1.ny * b1.w * off * 1.3, b0.x + b0.nx * b0.w * off, b0.y + b0.ny * b0.w * off);
      ctx.fillStyle = col.bg; ctx.fill();
    }
    // Манга-линии внимания от краёв к морде, подрагивают 6 раз в секунду
    drawRays(cx, cy) {
      const { w, h, col } = this;
      const far = Math.hypot(w, h), frame = this.still ? 0 : Math.floor(this.t * 6);
      const key = [frame, w, h, col.ray].join();
      if (this.rayKey !== key) this.paintRays(cx, h * this.opts.cy, far, frame, key);
      this.ctx.drawImage(this.rayCanvas, 0, 0, w, h);
    }
    paintRays(cx, cy, far, frame, key) {
      const { w, h, col } = this;
      this.rayKey = key;
      const c = this.rayCanvas = this.rayCanvas || document.createElement('canvas');
      c.width = Math.ceil(w); c.height = Math.ceil(h);
      const ctx = c.getContext('2d');
      let seed = 7 + frame * 13;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      ctx.fillStyle = col.ray; ctx.beginPath();
      for (let i = 0; i < 84; i++) {
        const a = (i / 84) * TAU + (rnd() - .5) * .03, half = .004 + rnd() * .014, r0 = this.R * (3.1 + rnd() * 2.2);
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a - half) * far, cy + Math.sin(a - half) * far);
        ctx.lineTo(cx + Math.cos(a + half) * far, cy + Math.sin(a + half) * far);
        ctx.closePath();
      }
      ctx.fill();
    }
    drawHead(z) {
      const { ctx, R, col } = this;
      const k = 1 - smooth(clamp(z * 2.2));
      ctx.save();
      ctx.scale(R, R);
      ctx.rotate(this.px * .05 * k);
      const both = (fn) => { fn(); ctx.save(); ctx.scale(-1, 1); fn(); ctx.restore(); };
      const fill = (p, c) => both(() => { ctx.save(); ctx.translate(-.008, 0); ctx.fillStyle = c; ctx.fill(p); ctx.restore(); });
      ctx.lineJoin = 'round';
      both(() => { ctx.strokeStyle = col.bg; ctx.lineWidth = .26; ctx.stroke(FACE); });
      both(() => { ctx.strokeStyle = col.ink; ctx.lineWidth = .13; ctx.stroke(FACE); });
      fill(FACE, '#fff');
      fill(EAR, col.ink); fill(EAR_HAIR, col.ear);
      // черты чуть смещаются за курсором: даёт объём
      ctx.translate(this.px * .06 * k, this.py * .05 * k);
      fill(WING, col.ink); fill(BROW, col.ink); fill(MARK, col.ear);
      fill(CHEEK, col.ear); fill(CHEEK2, col.ink);
      fill(NOSE, col.ink); fill(MOUTH, col.ink); fill(FANG, '#fff');
      const open = 1 - Math.sin(Math.min(1, this.blink) * Math.PI) * .96 * k;
      for (const s of [1, -1]) {
        ctx.save(); ctx.scale(s, 1);
        ctx.translate(0, .04); ctx.scale(1, open); ctx.translate(0, -.04);
        ctx.fillStyle = col.eye; ctx.fill(EYE_P);
        ctx.save(); ctx.clip(EYE_P);
        const ex = EYE_X + this.px * s * .11 * k, ey = EYE_Y + this.py * .07 * k;
        ctx.fillStyle = 'rgba(12,10,16,.22)'; ctx.beginPath(); ctx.ellipse(.6, -.2, .5, .17, -.2, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(12,10,16,.35)'; ctx.lineWidth = .012;
        ctx.beginPath(); ctx.arc(ex, ey, .19, 0, TAU); ctx.stroke();
        ctx.fillStyle = col.ink; ctx.beginPath();
        ctx.ellipse(ex, ey, lerp(.055, .3, smooth(clamp(z * 1.5 - .4))), .23, .05, 0, TAU); ctx.fill();
        if (z < .5) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + .1, ey - .07, .035, 0, TAU); ctx.fill(); }
        ctx.restore(); ctx.restore();
      }
      ctx.restore();
    }
    draw() {
      const { ctx, w, h, d, R, opts, col } = this;
      const z = this.zoom;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (z >= .995) { ctx.fillStyle = col.ink; ctx.fillRect(0, 0, w, h); return; }
      const cx = w * opts.cx, cy = h * opts.cy + (this.still ? 0 : Math.sin(this.t * 1.3) * R * .04);
      if (opts.lines) this.drawRays(cx, cy);
      ctx.save();
      // Камера: приближаемся к правому зрачку
      const e = smooth(z), sc = Math.exp(e * Math.log(140));
      const ex = cx + EYE_X * R, ey = cy + EYE_Y * R;
      const go = smooth(clamp(z * 1.7));
      ctx.translate(lerp(ex, w / 2, go), lerp(ey, h / 2, go)); ctx.scale(sc, sc); ctx.translate(-EYE_X * R, -EYE_Y * R);
      if (z < .62) {
        const order = [];
        for (let i = 0; i < opts.total; i++) order.push(i);
        order.sort((a, b) => Math.abs(b - (opts.total - 1) / 2) - Math.abs(a - (opts.total - 1) / 2));
        // хвосты раскрываются от центра к краям
        const rank = order.slice().reverse();
        for (const i of order) if (opts.ghosts && rank.indexOf(i) >= Math.round(this.target)) this.drawTail(i, 1, true);
        for (const i of order) { const g = smooth(clamp(this.tails - rank.indexOf(i))); if (g > .02) this.drawTail(i, g, false); }
      }
      this.drawHead(z);
      ctx.restore();
      if (z > .8) { ctx.globalAlpha = clamp((z - .8) / .15); ctx.fillStyle = col.ink; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
    }
  }
  const EYE_X = .53, EYE_Y = .05;
  window.Fox = Fox;
})();
