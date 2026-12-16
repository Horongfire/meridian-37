/* Meridian 37 — the numbers that ride on the film: the live clock, the zoom,
   the stopwatch with its tachymeter and the power reserve.
   The film itself lives in film.js. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const lerp = (a, b, t) => a + (b - a) * t;
  const pad = (n) => String(n).padStart(2, '0');

  /* ---------- chapter buttons travel through the film ---------- */
  document.addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]');
    if (!go || !window.film) return;
    e.preventDefault();
    window.film.jump(go.dataset.go, 0.08);
  });

  /* ---------- numbers tied to the film ---------- */
  const zoomEl = $('#zoom');
  // the magnification readout follows the camera from the wrist into the movement and out
  const ZOOM = { hero: [1, 4.2], details: [4.2, 9], dial: [9, 16], hands: [16, 24], movement: [24, 40], caseback: [40, 6] };
  const hoursEl = $('#hours'), dayEl = $('#day'), barEl = $('#reserveBar');
  const DAYS = ['Friday', 'Saturday', 'Sunday', 'Monday'];
  function dayLabel(h) { // starts Friday 6 pm
    const t = 18 + h, d = Math.floor(t / 24), hr = Math.floor(t % 24);
    const ampm = hr === 0 ? '12 am' : hr < 12 ? `${hr} am` : hr === 12 ? '12 pm' : `${hr - 12} pm`;
    return `${DAYS[Math.min(d, 3)]}, ${ampm}`;
  }
  if (window.film) {
    window.film.on((pos, s, t) => {
      const zoom = ZOOM[s.id];
      if (zoom) { const z = lerp(zoom[0], zoom[1], t); zoomEl.textContent = `${z < 10 ? z.toFixed(1) : Math.round(z)}×`; }
      if (s.id === 'night') {
        const elapsed = Math.round(t * 66); // Friday 6 pm to Monday noon: still running
        hoursEl.textContent = 72 - elapsed;
        dayEl.textContent = dayLabel(elapsed);
        barEl.style.transform = `scaleX(${(72 - elapsed) / 72})`;
      }
    });
  }

  /* ---------- the live clock ---------- */
  const clock = $('#clock');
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
})();
