/* Meridian 37, the lume: the same wrist at dawn and at night, one over the
   other. The pointer leaves a wet trail in a small mask canvas; the shader
   turns the night through wherever the trail is, bends the picture along its
   edge like water and lets it dry back to dawn. */
(() => {
  const sec = document.getElementById('lume');
  if (!sec) return;
  const cv = sec.querySelector('.lume-canvas');
  const gl = cv.getContext('webgl', { premultipliedAlpha: false, antialias: false });
  if (!gl) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  // the trail: a small canvas we paint soft dabs into and slowly fade
  const MW = 320, MH = 180;
  const mask = document.createElement('canvas');
  mask.width = MW; mask.height = MH;
  const mx = mask.getContext('2d');
  mx.fillStyle = 'black'; mx.fillRect(0, 0, MW, MH);

  const vs = `attribute vec2 p; varying vec2 v; void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p, 0., 1.); }`;
  const fs = `precision mediump float;
    varying vec2 v;
    uniform sampler2D uDay, uNight, uMask;
    uniform vec2 uScale, uOff, uTexel;
    uniform float uTime;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    void main(){
      vec2 s = vec2(v.x, 1. - v.y);                 // screen uv, top-left origin
      float m = texture2D(uMask, s).r;
      // the slope of the trail bends the picture like the edge of a puddle
      float mx = texture2D(uMask, s + vec2(uTexel.x, 0.)).r - texture2D(uMask, s - vec2(uTexel.x, 0.)).r;
      float my = texture2D(uMask, s + vec2(0., uTexel.y)).r - texture2D(uMask, s - vec2(0., uTexel.y)).r;
      vec2 bend = vec2(mx, my) * 0.035;
      vec2 uv = s * uScale + uOff + bend;
      // a wobbly, living edge instead of a clean circle
      float n = noise(s * vec2(18., 10.) + uTime * 0.4) * 0.35 + noise(s * vec2(46., 26.) - uTime * 0.6) * 0.15;
      float k = smoothstep(0.28, 0.62, m + (n - 0.25) * m * 1.4);
      vec3 day = texture2D(uDay, uv).rgb, night = texture2D(uNight, uv).rgb;
      // deepen the night so the reveal reads: the room goes dark, the lume and the city lights stay lit
      float lum = dot(night, vec3(0.3, 0.59, 0.11));
      night *= 0.42 + max(lum - 0.5, 0.) * 2.6;
      vec3 col = mix(day, night, k);
      // a thin bright meniscus where the water meets the dry picture
      col += vec3(0.9, 0.95, 1.) * smoothstep(0.02, 0.0, abs(k - 0.5) - 0.06) * 0.06 * (1. - k);
      gl_FragColor = vec4(col, 1.);
    }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(prog, n);

  function tex(unit, src) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
    return t;
  }
  const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

  let W = 0, H = 0, iw = 1344, ih = 756, visible = false, last = performance.now(), sc = [1, 1], off = [0, 0];
  // the watch sits right of centre; narrow screens keep it in frame
  const FOCUS = [0.69, 0.45];
  function size() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    gl.viewport(0, 0, cv.width, cv.height);
    // cover-fit: the share of the picture the screen shows, and where it starts
    const sa = W / H, ia = iw / ih;
    sc = sa > ia ? [1, ia / sa] : [sa / ia, 1];
    off = [0, 1].map((d) => Math.min(Math.max(FOCUS[d] - sc[d] / 2, 0), 1 - sc[d]));
    gl.uniform2f(U('uScale'), sc[0], sc[1]);
    gl.uniform2f(U('uOff'), off[0], off[1]);
    gl.uniform2f(U('uTexel'), 1.5 / MW, 1.5 / MH);
  }

  // dabs: a soft round brush; fast strokes leave a longer, thinner trail
  function dab(x, y, r, a) {
    const g = mx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    mx.fillStyle = g; mx.beginPath(); mx.arc(x, y, r, 0, Math.PI * 2); mx.fill();
  }
  let prev = null;
  function stroke(cx, cy) {
    const x = cx / W * MW, y = cy / H * MH;
    if (prev) {
      const d = Math.hypot(x - prev[0], y - prev[1]), n = Math.min(Math.ceil(d / 2), 40);
      for (let i = 1; i <= n; i++) dab(prev[0] + (x - prev[0]) * i / n, prev[1] + (y - prev[1]) * i / n, 19, 0.5);
    } else dab(x, y, 19, 0.6);
    prev = [x, y];
  }
  cv.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); stroke(e.clientX - r.left, e.clientY - r.top); });
  cv.addEventListener('pointerleave', () => { prev = null; });
  cv.addEventListener('pointerdown', (e) => { prev = null; const r = cv.getBoundingClientRect(); stroke(e.clientX - r.left, e.clientY - r.top); });

  // a first sweep across the dial so the trick shows itself once
  let hinted = false;
  function hint() {
    if (hinted || reduce.matches) return;
    hinted = true;
    // sweep across the dial: picture points, mapped to the screen through the cover fit
    const t0 = performance.now(), from = [0.62, 0.56], to = [0.78, 0.34];
    const onScreen = (q, d) => (q - off[d]) / sc[d];
    const step = (now) => {
      const t = Math.min((now - t0) / 1400, 1), e = t * t * (3 - 2 * t);
      stroke(onScreen(from[0] + (to[0] - from[0]) * e, 0) * W, onScreen(from[1] + (to[1] - from[1]) * e + Math.sin(e * Math.PI) * 0.04, 1) * H);
      if (t < 1) requestAnimationFrame(step); else prev = null;
    };
    requestAnimationFrame(step);
  }

  const maskTex = tex(2, null);
  function frame(now) {
    if (!visible) return;
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    // dry out: the night slowly closes back to dawn
    mx.fillStyle = `rgba(0,0,0,${(reduce.matches ? 0.02 : 0.5) * dt})`;
    mx.fillRect(0, 0, MW, MH);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, maskTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, mask);
    gl.uniform1f(U('uTime'), reduce.matches ? 0 : now / 1000);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(frame);
  }

  Promise.all([load('assets/wrist.webp'), load('assets/wrist-night.webp')]).then(([day, night]) => {
    iw = day.naturalWidth; ih = day.naturalHeight;
    tex(0, day); tex(1, night);
    gl.uniform1i(U('uDay'), 0); gl.uniform1i(U('uNight'), 1); gl.uniform1i(U('uMask'), 2);
    size();
    sec.classList.add('live');
    new ResizeObserver(size).observe(cv);
    new IntersectionObserver(([en]) => {
      const was = visible; visible = en.isIntersecting;
      if (visible && !was) { last = performance.now(); requestAnimationFrame(frame); }
      if (en.intersectionRatio > 0.6) hint();
    }, { threshold: [0, 0.6] }).observe(sec);
  }).catch(() => {});
})();
