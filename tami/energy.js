// «Нарисуй свою энергию»: движение пальца превращается в неотрайбл-лезвие.
// Быстрое движение даёт больше шипов, плавное — длинные тонкие линии.
(() => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const TAU = Math.PI * 2;
  // Предсказуемый «случай»: одна и та же линия всегда рисуется одинаково
  const rng = (seed) => () => ((seed = (seed * 16807 + 11) % 2147483647) / 2147483647);

  class Energy {
    constructor(canvas, onChange) {
      this.canvas = canvas; this.ctx = canvas.getContext('2d');
      this.onChange = onChange || (() => {});
      this.strokes = []; this.cur = null; this.mode = 2; this.demo = true; this.visible = false;
      this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.resize();
      new ResizeObserver(() => this.resize()).observe(canvas);
      new IntersectionObserver((es) => {
        this.visible = es[es.length - 1].isIntersecting;
        if (this.visible) { if (this.demo && !this.strokes.length) this.startDemo(); this.kick(); }
      }, { threshold: .15 }).observe(canvas);
      canvas.addEventListener('pointerdown', (e) => this.down(e));
      canvas.addEventListener('pointermove', (e) => this.move(e));
      for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => this.up());
    }
    resize() {
      const r = this.canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
      this.w = r.width || 1; this.h = r.height || 1; this.d = d;
      this.canvas.width = Math.round(this.w * d); this.canvas.height = Math.round(this.h * d);
      this.kick();
    }
    // Точки храним относительно центра и высоты холста: рисунок не съезжает при повороте телефона
    point(e) { const r = this.canvas.getBoundingClientRect(); return { x: (e.clientX - r.left - r.width / 2) / r.height, y: (e.clientY - r.top) / r.height, t: performance.now() }; }
    down(e) {
      if (e.button > 0) return;
      if (this.demo) { this.demo = false; this.strokes = []; clearInterval(this.demoTimer); }
      this.canvas.setPointerCapture(e.pointerId);
      this.cur = this.newStroke(this.point(e));
      this.strokes.push(this.cur);
      this.kick();
    }
    newStroke(p) { return { raw: [p], born: performance.now(), end: 0, speed: .7, seed: 1 + Math.floor(Math.abs(p.x * 7919 + p.y * 104729) * 1000) % 99991 }; }
    move(e) {
      if (!this.cur) return;
      const list = e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e];
      for (const ev of list) this.add(this.cur, this.point(ev));
      this.kick();
    }
    add(s, p) {
      const l = s.raw[s.raw.length - 1], dist = Math.hypot(p.x - l.x, p.y - l.y);
      if (dist < .006) return;
      const v = dist / Math.max(4, p.t - l.t) * 1000;          // высот холста в секунду
      s.speed += (clamp(v, 0, 5) - s.speed) * .06;
      s.raw.push(p); s.cache = null;
    }
    up() {
      if (!this.cur) return;
      const s = this.cur; this.cur = null;
      s.end = performance.now();
      if (s.raw.length < 4) this.strokes.pop();
      this.onChange(this); this.kick();
    }
    undo() { this.strokes.pop(); this.onChange(this); this.kick(); }
    clear() { this.demo = false; clearInterval(this.demoTimer); this.strokes = []; this.onChange(this); this.kick(); }
    setMode(m) { this.mode = m; this.kick(); }
    // Характер по средней скорости
    mood() {
      if (this.demo || !this.strokes.length) return null;
      const v = this.strokes.reduce((a, s) => a + s.speed, 0) / this.strokes.length;
      return v < .75 ? 'calm' : v < 1.9 ? 'alive' : 'wild';
    }
    // Пока никто не рисует, холст показывает пример сам
    startDemo() {
      const curve = (fn, speed, wait) => ({ fn, speed, wait });
      const k = Math.min(1, this.w / this.h * 1.15); // на узком экране сжимаем пример по ширине
      const list = [
        curve((u) => ({ x: k * (.03 + .34 * Math.sin(u * 2.5)), y: .12 + .72 * u }), 1.7, 0),
        curve((u) => ({ x: k * (.1 + .34 * u), y: .42 - .3 * Math.sin(u * 2.2) }), 2.1, 900),
        curve((u) => ({ x: k * (.05 + .12 * Math.sin(u * 5)), y: .5 + .42 * u }), 1.2, 1700)
      ];
      const t0 = performance.now();
      const made = [];
      const tick = () => {
        const now = performance.now();
        list.forEach((c, i) => {
          const u = this.still ? 1 : clamp((now - t0 - c.wait) / 1100, 0, 1);
          if (u <= 0) return;
          if (!made[i]) { made[i] = this.newStroke({ ...c.fn(0), t: now }); made[i].speed = c.speed; made[i].k = 0; this.strokes.push(made[i]); }
          while (made[i].k < u * 60) { made[i].k++; made[i].raw.push({ ...c.fn(made[i].k / 60), t: now }); made[i].cache = null; }
          if (u >= 1 && !made[i].end) made[i].end = now;
        });
        this.kick();
        if (made.length === list.length && made.every((m) => m.end)) clearInterval(this.demoTimer);
      };
      clearInterval(this.demoTimer);
      this.demoTimer = setInterval(tick, 16); tick();
    }
    // Сглаживаем и раскладываем точки через равный шаг
    path(s, H) {
      if (s.cache && s.cacheH === H) return s.cache;
      let p = s.raw.map((q) => ({ x: q.x * H, y: q.y * H }));
      for (let k = 0; k < 4; k++) p = p.map((q, i) => i && i < p.length - 1 ? { x: (p[i - 1].x + q.x * 2 + p[i + 1].x) / 4, y: (p[i - 1].y + q.y * 2 + p[i + 1].y) / 4 } : q);
      const step = H * .008, out = [p[0]];
      let acc = 0;
      for (let i = 1; i < p.length; i++) {
        let a = p[i - 1]; const b = p[i];
        let d = Math.hypot(b.x - a.x, b.y - a.y);
        while (d > 0 && acc + d >= step) {
          const u = (step - acc) / d; a = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
          out.push(a); d = Math.hypot(b.x - a.x, b.y - a.y); acc = 0;
        }
        acc += d;
      }
      for (let i = 0; i < out.length; i++) {
        const a = out[Math.max(0, i - 2)], b = out[Math.min(out.length - 1, i + 2)];
        out[i].a = Math.atan2(b.y - a.y, b.x - a.x);
      }
      s.cache = out; s.cacheH = H;
      return out;
    }
    // Один росчерк: тело-лезвие, вторая тонкая прядь, изогнутые когти и точечная тень, как в её эскизах
    stroke(ctx, s, H, now, ink, dot) {
      const p = this.path(s, H), n = p.length;
      if (n < 4) return false;
      const r = rng(s.seed), wild = clamp(s.speed / 2.2, .15, 1);
      const wMax = clamp(n * H * .008 * .034, H * .005, H * .017) * (1.2 - wild * .3);
      const W = (i) => wMax * Math.pow(Math.sin(Math.PI * Math.pow(clamp(i / (n - 1), 0, 1), .75)), .9) * (.8 + .2 * Math.sin(i * .09 + s.seed)) + .3;
      const at = (i) => p[clamp(Math.round(i), 0, n - 1)];
      const E = (i, g) => { const q = at(i), w = W(i); return [q.x - Math.sin(q.a) * w * g, q.y + Math.cos(q.a) * w * g]; };
      ctx.fillStyle = ink;
      const body = (from, to, left, right) => {
        ctx.beginPath(); ctx.moveTo(...left(from));
        for (let i = from + 1; i <= to; i++) ctx.lineTo(...left(i));
        for (let i = to; i >= from; i--) ctx.lineTo(...right(i));
        ctx.fill();
      };
      body(0, n - 1, (i) => E(i, 1), (i) => E(i, -1));
      const out0 = s.seed % 2 ? 1 : -1;
      // вторая прядь: отходит от тела и вливается обратно
      if (n > 40) {
        const a = Math.round(n * .16), b = Math.round(n * .66), g = H * .022 + wild * H * .012;
        const off = (i, k) => { const v = (i - a) / (b - a), q = at(i), d = out0 * (Math.sin(Math.PI * v) * g + k * Math.sin(Math.PI * v) * wMax * .42); return [q.x - Math.sin(q.a) * d, q.y + Math.cos(q.a) * d]; };
        body(a, b, (i) => off(i, 1), (i) => off(i, -1));
      }
      const age = s.end ? now - s.end : 0, live = !!s.end && age < 420;
      const pop = live ? 1 + .22 * Math.sin(age / 420 * Math.PI) : 1;
      const gap = 17 - wild * 8;
      let side = out0;
      for (let i = 7; i < n - 9; i += Math.round(gap + r() * 8)) {
        const u = i / (n - 1), big = r(), bend = .55 + r() * .75, turn = .12 + r() * .3;
        side = r() > .3 ? -side : side;
        const shown = s.end ? 1 : clamp((n - i - 6) / 24, 0, 1);
        const f = H * (.05 + big * big * .2 * (.45 + wild * .75)) * Math.pow(Math.sin(Math.PI * (u * .8 + .1)), .7) * shown * pop;
        if (f < 3) continue;
        // ось когтя: выходит почти по касательной и загибается наружу
        const M = 14, q0 = at(i), w0 = Math.max(W(i) * .95, H * .0035) * (.7 + .3 * shown);
        let x = q0.x, y = q0.y, a = q0.a + side * turn;
        const c = [];
        for (let k = 0; k <= M; k++) { c.push([x, y, a, w0 * Math.pow(1 - k / M, .85)]); a += side * bend / M; x += Math.cos(a) * f / M; y += Math.sin(a) * f / M; }
        ctx.beginPath();
        c.forEach(([cx, cy, ca, w], k) => ctx[k ? 'lineTo' : 'moveTo'](cx - Math.sin(ca) * w, cy + Math.cos(ca) * w));
        for (let k = M; k >= 0; k--) ctx.lineTo(c[k][0] + Math.sin(c[k][2]) * c[k][3], c[k][1] - Math.cos(c[k][2]) * c[k][3]);
        ctx.fill();
        // вогнутая перепонка между когтем и телом
        const reach = Math.round(clamp(f / (H * .008) * .34, 3, 14)), K = c[5], Z = E(i + reach, side * .6), q1 = at(i + Math.round(reach * .4));
        ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(K[0], K[1]);
        ctx.quadraticCurveTo(q1.x - Math.sin(q1.a) * side * w0 * 1.2, q1.y + Math.cos(q1.a) * side * w0 * 1.2, Z[0], Z[1]); ctx.fill();
        // точки: плотно у когтя, редеют к телу
        if (big > .35 && f > H * .06) {
          ctx.fillStyle = dot;
          for (let k = 0; k < 46; k++) {
            const o = c[4 + Math.floor(r() * 8)], far = r() * r(), along = r() * f / M, d = side * (o[3] + H * .004 + far * f * .2);
            ctx.beginPath(); ctx.arc(o[0] + Math.sin(o[2]) * d + Math.cos(o[2]) * along, o[1] - Math.cos(o[2]) * d + Math.sin(o[2]) * along, H * .0017 * (1.25 - far), 0, TAU); ctx.fill();
          }
          ctx.fillStyle = ink;
        }
      }
      return live;
    }
    render(ctx, w, h, now, ink, dot) {
      let live = false;
      const one = () => { for (const s of this.strokes) live = this.stroke(ctx, s, h, now, ink, dot) || live; };
      ctx.save(); ctx.translate(w / 2, 0);
      if (this.mode <= 2) { one(); if (this.mode === 2) { ctx.scale(-1, 1); one(); } }
      else for (let i = 0; i < this.mode; i++) { ctx.save(); ctx.translate(0, h / 2); ctx.scale(.82, .82); ctx.rotate(i * TAU / this.mode); ctx.translate(0, -h / 2); one(); ctx.restore(); }
      ctx.restore();
      return live;
    }
    kick() { if (this.queued) return; this.queued = true; requestAnimationFrame((t) => this.frame()); }
    frame() {
      this.queued = false;
      const { ctx, w, h, d } = this;
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, h);
      if (this.mode === 2) { // ось зеркала
        ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.setLineDash([2, 8]); ctx.beginPath(); ctx.moveTo(w / 2, 12); ctx.lineTo(w / 2, h - 12); ctx.stroke(); ctx.setLineDash([]);
      }
      const fox = getComputedStyle(this.canvas).getPropertyValue('--fox').trim() || '#ff5a1c';
      if (this.render(ctx, w, h, performance.now(), '#fff', fox) || this.cur) this.kick();
    }
    // Готовый лист: чёрная тушь на белом, подпись внизу
    toBlob(sign) {
      const H = 1600, W = Math.round(H * clamp(this.w / this.h, .7, 1.6)), c = document.createElement('canvas');
      c.width = W; c.height = H + 130;
      const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, W, H + 130);
      this.render(x, W, H, performance.now() + 1e4, '#0c0a10', '#0c0a10');
      for (const s of this.strokes) s.cache = null;
      x.fillStyle = '#0c0a10'; x.font = '700 40px "Shantell Sans", sans-serif'; x.fillText(sign, 56, H + 70);
      return new Promise((ok) => c.toBlob(ok, 'image/png'));
    }
  }
  window.Energy = Energy;
})();
