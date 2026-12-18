/* Meridian 37, under the dial: the same wrist twice, the dial and an X-ray
   cutaway of the movement beneath it. A round lens follows the pointer and
   shows the cutaway, a little magnified, inside its ring. Left alone, it
   sweeps across once and settles on the centre of the dial, so a phone sees
   it without touching anything. A sideways drag moves it on touch screens. */
(() => {
  const sec = document.getElementById('xray');
  if (!sec) return;
  const cut = sec.querySelector('.xray-cut'), still = sec.querySelector('.xray-still');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // the dial's centre in the picture (1344 x 768), and how the picture is framed: object-position 66% 50%
  const IW = 1344, IH = 768, DIAL = [882, 380], POS = [0.66, 0.5];
  let W = 0, H = 0, k = 1, ox = 0, oy = 0;
  function size() {
    const r = sec.getBoundingClientRect(); W = r.width; H = r.height;
    k = Math.max(W / IW, H / IH);
    ox = (W - IW * k) * POS[0]; oy = (H - IH * k) * POS[1];
  }
  const dialOnScreen = () => [ox + DIAL[0] * k, oy + DIAL[1] * k];

  // the lens chases its target so it glides instead of snapping
  let x = 0, y = 0, tx = 0, ty = 0, held = false, running = false, visible = false;
  function place() {
    const R = Math.min(W, H) * (W < 760 ? 0.2 : 0.17);
    sec.style.setProperty('--lx', `${x}px`);
    sec.style.setProperty('--ly', `${y}px`);
    sec.style.setProperty('--lr', `${R}px`);
  }
  function tick() {
    if (!visible) { running = false; return; }
    const e = reduce.matches ? 1 : 0.16;
    x += (tx - x) * e; y += (ty - y) * e;
    place();
    requestAnimationFrame(tick);
  }
  const start = () => { if (!running) { running = true; requestAnimationFrame(tick); } };
  const park = () => { [tx, ty] = dialOnScreen(); };

  sec.addEventListener('pointermove', (e) => {
    const r = sec.getBoundingClientRect();
    tx = e.clientX - r.left; ty = e.clientY - r.top; held = true; start();
  });
  sec.addEventListener('pointerleave', () => { held = false; park(); start(); });

  // a first sweep across the watch, then rest on the dial
  let swept = false;
  function sweep() {
    if (swept) return;
    swept = true;
    const [cx, cy] = dialOnScreen();
    if (reduce.matches) { x = tx = cx; y = ty = cy; place(); return; }
    x = tx = cx - Math.min(W, H) * 0.45; y = ty = cy + Math.min(W, H) * 0.12;
    place();
    const t0 = performance.now();
    const step = (now) => {
      if (held) return;
      const t = Math.min((now - t0) / 1600, 1), s = t * t * (3 - 2 * t);
      tx = cx - Math.min(W, H) * 0.45 * (1 - s); ty = cy + Math.min(W, H) * 0.12 * (1 - s) - Math.sin(s * Math.PI) * Math.min(W, H) * 0.08;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  const ready = () => {
    size(); park(); x = tx; y = ty; place();
    sec.classList.add('live');
    new ResizeObserver(() => { size(); if (!held) park(); start(); }).observe(sec);
    new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible) start();
      if (en.intersectionRatio > 0.55) sweep();
    }, { threshold: [0, 0.55] }).observe(sec);
  };
  // start fetching both pictures a screen or two before the section arrives
  new IntersectionObserver(([en], io) => {
    if (!en.isIntersecting) return;
    io.disconnect(); still.loading = 'eager'; cut.loading = 'eager';
  }, { rootMargin: '200% 0px' }).observe(sec);
  // wait for the cutaway so the lens never opens on nothing
  if (cut.complete && cut.naturalWidth) ready(); else cut.addEventListener('load', ready, { once: true });
  still.decode?.().catch(() => {});
})();
