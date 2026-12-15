/* Meridian 37 — scroll is the camera. Each pinned chapter scrubs a WebP frame
   sequence on a canvas and moves one number: the zoom, the stopwatch, the reserve. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- frame sequences ---------- */
  const scenes = $$('.scrub').map((el) => {
    const pair = (v) => { const [a, b] = (v || '0.5').split(',').map(Number); return [a, b ?? a]; };
    const cv = $('.seq', el);
    return { el, cv, cx: cv.getContext('2d'), name: el.dataset.seq, n: Number(el.dataset.frames), imgs: [], narrow: pair(el.dataset.focus), wide: pair(el.dataset.focusWide || el.dataset.focus), last: -1, p: 0 };
  });
  const load = (src) => new Promise((res) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  async function loadSeq(s) {
    // first frame, then a coarse pass, then everything: scrubbing works early and sharpens as it loads
    const order = [0];
    for (let step = 16; step >= 1; step = step >> 1) for (let i = 0; i < s.n; i += step) if (!order.includes(i)) order.push(i);
    for (let k = 0; k < order.length; k += 10) {
      await Promise.all(order.slice(k, k + 10).map((i) => load(`assets/seq/${s.name}/${String(i + 1).padStart(3, '0')}.webp`).then((im) => { s.imgs[i] = im; })));
      if (k === 0) { if (!s.imgs[0]) return; s.el.classList.add('ready'); size(s); draw(s, true); }
    }
  }
  function nearest(s, i) {
    for (let d = 0; d < s.n; d++) { if (s.imgs[i - d]) return s.imgs[i - d]; if (s.imgs[i + d]) return s.imgs[i + d]; }
    return null;
  }
  function size(s) {
    const r = s.cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    s.W = r.width; s.H = r.height;
    s.cv.width = Math.round(r.width * dpr); s.cv.height = Math.round(r.height * dpr);
    s.cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    s.last = -1;
  }
  function draw(s, force) {
    const i = Math.round(s.p * (s.n - 1));
    if (!force && i === s.last) return;
    const im = nearest(s, i);
    if (!im) return;
    s.last = s.imgs[i] ? i : -1; // redraw again once the exact frame arrives
    const iw = im.naturalWidth, ih = im.naturalHeight, k = Math.max(s.W / iw, s.H / ih);
    const [f0, f1] = s.W / s.H > 1.15 ? s.wide : s.narrow; // wide screens push the watch right of the copy
    const dw = iw * k, dh = ih * k, focus = lerp(f0, f1, s.p);
    const x = clamp(s.W / 2 - focus * dw, s.W - dw, 0);
    s.cx.drawImage(im, x, (s.H - dh) / 2, dw, dh);
  }

  // progress of a pinned section: 0 when it reaches the top, 1 when it is about to unpin
  const progress = (el) => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)); };

  /* ---------- per-chapter numbers ---------- */
  const zoomEl = $('#zoom');
  const hoursEl = $('#hours'), dayEl = $('#day'), barEl = $('#reserveBar');
  const DAYS = ['Friday', 'Saturday', 'Sunday', 'Monday'];
  function dayLabel(h) { // starts Friday 6 pm
    const t = 18 + h, d = Math.floor(t / 24), hr = Math.floor(t % 24);
    const ampm = hr === 0 ? '12 am' : hr < 12 ? `${hr} am` : hr === 12 ? '12 pm' : `${hr - 12} pm`;
    return `${DAYS[Math.min(d, 3)]}, ${ampm}`;
  }

  let ticking = false;
  function update() {
    ticking = false;
    for (const s of scenes) {
      s.p = progress(s.el);
      draw(s);
      $$('[data-from]', s.el).forEach((c) => c.classList.toggle('on', s.p >= Number(c.dataset.from) && s.p < Number(c.dataset.to)));
      if (s.name === 'hero') zoomEl.textContent = `${lerp(1, 4.2, s.p).toFixed(1)}×`;
    }
    const dp = progress($('#details')), rail = $('#rail');
    rail.style.transform = `translateX(${-dp * Math.max(0, rail.scrollWidth - innerWidth)}px)`;
    const r = progress($('#reserve'));
    const elapsed = Math.round(r * 66); // Friday 6 pm to Monday noon: still running
    hoursEl.textContent = 72 - elapsed;
    dayEl.textContent = dayLabel(elapsed);
    barEl.style.transform = `scaleX(${(72 - elapsed) / 72})`;
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { scenes.forEach(size); update(); scenes.forEach((s) => draw(s, true)); });

  /* ---------- the live clock ---------- */
  const clock = $('#clock');
  const pad = (n) => String(n).padStart(2, '0');
  function tickClock() {
    const d = new Date();
    clock.innerHTML = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}<span class="clock-tenth">.${Math.floor(d.getMilliseconds() / 100)}</span>`;
  }
  tickClock(); setInterval(tickClock, 100);

  /* ---------- stopwatch and tachymeter ---------- */
  const sw = $('#sw'), go = $('#swGo'), reset = $('#swReset'), tachy = $('#tachy');
  let t0 = 0, acc = 0, running = false, timer = 0;
  const elapsedMs = () => acc + (running ? performance.now() - t0 : 0);
  function show(ms) {
    const tenths = Math.floor(ms / 100), s = Math.floor(tenths / 10), m = Math.floor(s / 60);
    sw.innerHTML = `${pad(m % 100)}:${pad(s % 60)}<span class="sw-tenth">.${tenths % 10}</span>`;
  }
  function speed(ms) {
    const sec = ms / 1000;
    if (sec < 7.2) return 'Under 7.2 seconds is off the bezel: over 500 km/h.';
    if (sec > 60) return 'Over a minute is off the bezel: under 60 km/h.';
    return `Over one kilometre that is <b>${Math.round(3600 / sec)} km/h</b>.`;
  }
  go.addEventListener('click', () => {
    if (!running) {
      running = true; t0 = performance.now();
      go.textContent = 'Stop'; reset.disabled = true;
      tachy.textContent = 'Running. Stop at the kilometre marker.';
      timer = setInterval(() => show(elapsedMs()), 50);
    } else {
      acc = elapsedMs(); running = false; clearInterval(timer); show(acc);
      go.textContent = 'Start'; reset.disabled = false;
      tachy.innerHTML = speed(acc);
    }
  });
  reset.addEventListener('click', () => {
    acc = 0; show(0); reset.disabled = true; go.focus();
    tachy.textContent = 'Start, then stop after one kilometre.';
  });

  /* ---------- bag ---------- */
  let bag = 0;
  try { bag = Number(localStorage.getItem('meridian-bag')) || 0; } catch (e) { bag = 0; }
  const countEl = $('#bagCount');
  countEl.textContent = bag;
  let toastT;
  $('#add').addEventListener('click', (e) => {
    bag++; countEl.textContent = bag;
    try { localStorage.setItem('meridian-bag', String(bag)); } catch (err) { /* private mode */ }
    const t = $('#toast');
    t.textContent = 'Meridian 37 added to your bag. This is a demo, nothing is charged.';
    t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
    e.currentTarget.blur();
  });

  /* ---------- boot ---------- */
  scenes.forEach(size);
  update();
  (async () => { for (const s of scenes) await loadSeq(s); })();
})();
