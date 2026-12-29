// Первый экран: дракон Николь на чёрном. Рисует видеокарта (WebGL), всё в одном проходе:
//  1) кисть прорисовывает дракона от головы к хвосту (порядок хранит dragon-path.webp),
//  2) дракон шевелится и отзывается на палец,
//  3) пока его гладят, за ним разгорается закатный свет, и светлая тушь становится чёрной.
// Нет WebGL: остаётся неподвижный рисунок (класс no-gl). Просили меньше движения: рисуем кадр только по касанию.
function heroDragon(hero, box, { onDrawn, onCalm } = {}) {
  const TIP = [.961, .628];          // кончик хвоста в долях картинки, отсюда начинается линия
  const DRAW_MS = 2600;              // сколько длится прорисовка
  const PET = 1100;                  // сколько нужно гладить (в пикселях пути пальца)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = document.createElement('canvas');
  canvas.className = 'sky';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });

  let stroke = 0;                    // сколько уже погладили
  let calmed = false;
  let wake = () => {};
  const hand = { x: .5, y: .5, press: 0, want: 0 };
  const fail = () => { canvas.remove(); hero.classList.add('no-gl'); onDrawn?.(); };

  /* ---------- Касания работают в любом случае ---------- */
  const touch = (e) => {
    const r = box.getBoundingClientRect();
    hand.x = (e.clientX - r.left) / r.width;
    hand.y = (e.clientY - r.top) / r.height;
    hand.want = 1;
    stroke += Math.min(40, Math.hypot(e.movementX || 0, e.movementY || 0)) + (e.type === 'pointerdown' ? 260 : 0);
    if (!calmed && stroke > PET) { calmed = true; onCalm?.(); }
    hero.style.setProperty('--glow', Math.min(1, stroke / PET));
    wake();
  };
  box.addEventListener('pointermove', touch);
  box.addEventListener('pointerdown', touch);
  for (const ev of ['pointerleave', 'pointerup', 'pointercancel']) box.addEventListener(ev, () => { hand.want = 0; });

  if (!gl) { fail(); return; }

  /* ---------- Шейдер ---------- */
  const vert = `#version 300 es
    in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
  const frag = `#version 300 es
    precision highp float;
    out vec4 color;
    uniform sampler2D ink, path;
    uniform vec2 size, hand;          // размер холста и палец
    uniform vec4 box;                 // где стоит дракон: x, y, ширина, высота
    uniform float time, show, glow, press, wild, k;
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    vec3 sunset(float v){              // от чёрного через тёмно-красный к тёплому свету лампы
      vec3 c = mix(vec3(0.), vec3(.20, .035, .03), smoothstep(0., .22, v));
      c = mix(c, vec3(.60, .20, .11), smoothstep(.16, .48, v));
      c = mix(c, vec3(.90, .52, .29), smoothstep(.42, .74, v));
      return mix(c, vec3(.99, .82, .60), smoothstep(.70, 1., v)); }
    void main(){
      vec2 px = vec2(gl_FragCoord.x, size.y * k - gl_FragCoord.y) / k;
      vec2 q = (px - box.xy) / box.zw;
      float ratio = box.w / box.z;

      // Свет: загорается под пальцем и расходится за всем драконом
      vec2 c = mix(hand, vec2(.47, .47), smoothstep(0., .7, glow));
      vec2 d = (q - c) * vec2(1., ratio);
      float wide = mix(.34, .80, glow);
      float r = length(d * vec2(1., .74)) + (noise(d * 2.3 + 7.) - .5) * .26 + (noise(d * 6.) - .5) * .06;
      float edge = smoothstep(-.09, .24, (px.y - box.y) / box.w) * smoothstep(1., .82, px.y / size.y);
      float light = exp(-r * r / (wide * wide) * 1.55) * smoothstep(0., .55, glow) * edge;
      vec3 back = sunset(light);

      // Дракон: волна по телу, кончик хвоста почти на месте, чтобы не отрывался от линии
      float hold = smoothstep(.02, .45, distance(q * vec2(1., ratio), vec2(${TIP[0]}, ${TIP[1]}) * vec2(1., ratio)));
      float w = (.18 + wild * .82) * hold;
      q.x += (sin(q.y * 7. + time * 1.5) * .018 + sin(q.y * 14. - time * 1.1) * .006) * w;
      q.y += sin(q.x * 6. + time * 1.2) * .009 * w;
      vec2 h = (q - hand) * vec2(1., ratio);
      float f = exp(-dot(h, h) * 26.) * press * hold;
      q -= vec2(h.x - h.y * .6, (h.y + h.x * .6) / ratio) * f * .30;
      float a = 0.;
      if (q.x > 0. && q.y > 0. && q.x < 1. && q.y < 1.) {
        float step1 = texture(path, q).r;
        float hair = noise(q * vec2(70., 24.)) * .6 + noise(q * vec2(16., 120.)) * .4;   // щетина кисти
        a = texture(ink, q).a * smoothstep(0., .035, show * 1.12 - step1 - hair * .07);
      }
      vec3 bone = mix(vec3(.93, .74, .55), vec3(.80, .47, .29), smoothstep(.05, .95, q.y));
      vec3 brush = mix(bone, vec3(.035, .015, .012), smoothstep(.26, .40, light));
      color = vec4(mix(back, brush, a) + (hash(gl_FragCoord.xy) - .5) * .018 * step(.004, light), 1.);
    }`;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, vert));
  gl.attachShader(prog, make(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); fail(); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['ink', 'path', 'size', 'hand', 'box', 'time', 'show', 'glow', 'press', 'wild', 'k'].map((n) => [n, gl.getUniformLocation(prog, n)]));

  const texture = (unit, img, mip) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };

  /* ---------- Кадры ---------- */
  let sharp = Math.min(devicePixelRatio || 1, 1.75);   // чёткость холста, на слабом телефоне снижается сама
  let glow = 0, wild = 1, start = 0, raf = 0, visible = true, drawn = false, last = 0, slow = 0, ready = false;
  const place = () => {
    const h = hero.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(h.width * sharp));
    canvas.height = Math.max(1, Math.round(h.height * sharp));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.size, h.width, canvas.height / sharp);
    gl.uniform4f(u.box, b.left - h.left, b.top - h.top, b.width, b.height);
    gl.uniform1f(u.k, sharp);
  };
  const paint = (time, show) => {
    gl.uniform1f(u.time, time);
    gl.uniform1f(u.show, show);
    gl.uniform1f(u.glow, glow);
    gl.uniform1f(u.press, hand.press);
    gl.uniform1f(u.wild, wild);
    gl.uniform2f(u.hand, hand.x, hand.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const frame = (now) => {
    raf = 0;
    if (!ready) return;
    if (still) { glow = Math.min(1, stroke / PET); paint(0, 1); return; }
    // Дракона никто не трогает: хватает 30 кадров в секунду, телефон не греется
    const busy = hand.want || hand.press > .02 || !drawn || Math.abs(Math.min(1, stroke / PET) - glow) > .01;
    if (!busy && now - last < 30) { raf = requestAnimationFrame(frame); return; }
    // Кадры стабильно долгие: рисуем холст чуть грубее
    if (busy && last && now - last > 26 && now - last < 200) slow += 1; else slow = Math.max(0, slow - .5);
    if (slow > 24 && sharp > .8) { sharp = Math.max(.8, sharp * .75); slow = 0; place(); }
    const dt = Math.min(3, (now - last) / 16.7 || 1);
    last = now;
    if (!start) start = now;
    const show = Math.min(1, (now - start) / DRAW_MS);
    if (show === 1 && !drawn) { drawn = true; onDrawn?.(); }
    glow += (Math.min(1, stroke / PET) - glow) * .05 * dt;
    wild += ((calmed ? .1 : 1) - wild) * .03 * dt;
    hand.press += (hand.want - hand.press) * .09 * dt;
    paint((now - start) / 1000, show);
    if (visible) raf = requestAnimationFrame(frame);
  };
  wake = () => { if (ready && visible && !raf) raf = requestAnimationFrame(frame); };

  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  Promise.all([load('img/ink/dragon.webp'), load('img/ink/dragon-path.webp')]).then(([ink, path]) => {
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    texture(0, ink, true);
    texture(1, path, false);
    gl.uniform1i(u.ink, 0);
    gl.uniform1i(u.path, 1);
    hero.prepend(canvas);
    ready = true;
    place();
    new ResizeObserver(() => { place(); if (still) wake(); }).observe(hero);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = 0; wake(); }).observe(hero);
    if (still) onDrawn?.();
    wake();
  }).catch(fail);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ready = false; fail(); });
}
