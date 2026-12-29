// Оживляет дракона: рисунок с тату Николь на видеокарте (WebGL) слегка изгибается,
// отзывается на палец или курсор и успокаивается, когда его гладят.
// wild: насколько дракон неспокоен, от 0 до 1. Без WebGL остаётся обычная картинка.
function liveDragon(box, { wild = 1, reveal = true, onCalm } = {}) {
  const img = box.querySelector('img');
  const calmOnly = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const api = { setWild: (v) => { target = v; } };
  let target = wild;
  if (calmOnly) return api;

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false });
  if (!gl) return api;

  const PAD = 0.07;   // запас по краям, чтобы изгибы не обрезались
  const vert = `#version 300 es
    in vec2 p; out vec2 uv;
    void main(){ uv = vec2(p.x, -p.y) * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
  const frag = `#version 300 es
    precision highp float;
    in vec2 uv; out vec4 color;
    uniform sampler2D tex; uniform float time, wild, show, press, ratio; uniform vec2 hand;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    void main(){
      vec2 q = (uv - .5) / (1. - 2. * ${PAD}) + .5;
      float w = .16 + wild * .84;
      q.x += (sin(q.y * 7. + time * 1.5) * .020 + sin(q.y * 14. - time * 1.1) * .007) * w;
      q.y += sin(q.x * 6. + time * 1.2) * .010 * w;
      vec2 d = (q - hand) * vec2(1., ratio);
      float f = exp(-dot(d, d) * 26.) * press;
      q -= vec2(d.x - d.y * .6, (d.y + d.x * .6) / ratio) * f * .34;
      vec4 c = texture(tex, q);
      if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) c = vec4(0.);
      float ink = show * 1.5 - (q.y * .95 + noise(q * vec2(9., 16.)) * .3);
      color = c * smoothstep(0., .12, ink);
    }`;
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, vert));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return api;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(prog, n);
  const u = { time: U('time'), wild: U('wild'), show: U('show'), press: U('press'), ratio: U('ratio'), hand: U('hand') };

  const hand = { x: .5, y: .5, press: 0, want: 0 };
  let now = wild, stroke = 0, calmed = false, visible = true, raf = 0, start = 0;

  const resize = () => {
    const k = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * k));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * k));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const draw = (t, show) => {
    gl.uniform1f(u.time, t);
    gl.uniform1f(u.wild, now);
    gl.uniform1f(u.show, show);
    gl.uniform1f(u.press, hand.press);
    gl.uniform1f(u.ratio, img.naturalHeight / img.naturalWidth);
    gl.uniform2f(u.hand, hand.x, hand.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = (ms) => {
    raf = 0;
    const t = Math.max(0, ms - start) / 1000;
    now += (target - now) * .03;
    hand.press += (hand.want - hand.press) * .09;
    draw(t, reveal ? Math.min(1, .12 + t / 1.8) : 1);
    if (visible) raf = requestAnimationFrame(loop);
  };
  const wake = () => { if (visible && !raf) raf = requestAnimationFrame(loop); };

  const begin = () => {
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    canvas.style.cssText = `position:absolute;left:${-PAD / (1 - 2 * PAD) * 100}%;top:${-PAD / (1 - 2 * PAD) * 100}%;width:${100 / (1 - 2 * PAD)}%;height:${100 / (1 - 2 * PAD)}%;pointer-events:none`;
    box.append(canvas);
    resize();
    new ResizeObserver(resize).observe(box);
    // Картинку прячем только после первого настоящего кадра: в фоновой вкладке кадров нет
    start = performance.now();
    requestAnimationFrame((ms) => { img.style.opacity = 0; loop(ms); });
    // Страховка: если браузер экономит кадры, через 2 секунды рисуем дракона целиком
    setTimeout(() => draw((performance.now() - start) / 1000, 1), 2000);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(box);
  };
  if (img.complete && img.naturalWidth) begin(); else img.addEventListener('load', begin, { once: true });

  const touch = (e) => {
    const r = box.getBoundingClientRect();
    hand.x = (e.clientX - r.left) / r.width;
    hand.y = (e.clientY - r.top) / r.height;
    hand.want = 1;
    stroke += Math.min(40, Math.hypot(e.movementX || 0, e.movementY || 0)) + (e.type === 'pointerdown' ? 260 : 0);
    if (!calmed && onCalm && stroke > 1100) { calmed = true; target = 0; onCalm(); }
  };
  box.addEventListener('pointermove', touch);
  box.addEventListener('pointerdown', touch);
  for (const ev of ['pointerleave', 'pointerup', 'pointercancel']) box.addEventListener(ev, () => { hand.want = 0; });
  return api;
}
