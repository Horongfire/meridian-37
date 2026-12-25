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

  /* ---------- models: the picker in the buy panel, and "Choose" in the film ---------- */
  const MODELS = {
    slate: { name: 'Meridian 37', line: 'Steel bracelet, slate dial.', price: '$2,450', img: 'assets/dial.webp', alt: 'Meridian 37 dial', size: '42 × 13.2 mm', water: '100 m', reserve: '72 h' },
    blue: { name: 'Meridian 37 Blue', line: 'Steel bracelet, blue sunburst dial.', price: '$2,450', img: 'assets/collection/chrono.webp', alt: 'Meridian 37 Blue on a stone plinth', size: '42 × 13.2 mm', water: '100 m', reserve: '72 h' },
    noir: { name: 'Meridian 37 Noir', line: 'Black-coated steel, rubber strap, orange hands.', price: '$2,690', img: 'assets/collection/noir.webp', alt: 'Meridian 37 Noir on a stone plinth', size: '42 × 13.4 mm', water: '100 m', reserve: '72 h' },
    field: { name: 'Meridian Field 38', line: 'Cream dial with a date, tan suede strap.', price: '$1,480', img: 'assets/collection/field.webp', alt: 'Meridian Field 38 on a stone plinth', size: '38 × 10.6 mm', water: '50 m', reserve: '64 h' },
    diver: { name: 'Meridian Deep 300', line: 'Blue ceramic bezel, steel bracelet.', price: '$1,950', img: 'assets/collection/diver.webp', alt: 'Meridian Deep 300 on a stone plinth', size: '41 × 12.8 mm', water: '300 m', reserve: '72 h' },
  };
  let model = 'slate';
  function setModel(key) {
    const m = MODELS[key];
    if (!m) return;
    model = key;
    $('#buyHead').textContent = m.name;
    $('#buyLine').textContent = m.line;
    $('#buyPrice').textContent = m.price;
    $('#specCase').textContent = m.size;
    $('#specWater').textContent = m.water;
    $('#specReserve').textContent = m.reserve;
    const img = $('#buyImg');
    img.src = m.img; img.alt = m.alt;
    const radio = $(`input[name="model"][value="${key}"]`);
    if (radio) radio.checked = true;
  }
  document.querySelectorAll('input[name="model"]').forEach((r) => r.addEventListener('change', () => setModel(r.value)));
  document.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-model]');
    if (!pick) return;
    setModel(pick.dataset.model);
    const buy = $('#buy');
    if (window.lenis) window.lenis.scrollTo(buy); else buy.scrollIntoView();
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
    t.textContent = `${MODELS[model].name} added to your bag. This is a demo, nothing is charged.`;
    t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
    e.currentTarget.blur();
  });
})();

/* once the words scroll under it, the bar gets a floor of its own */
(() => { const bar = document.querySelector('.bar'), first = document.querySelector('.buy'); if (!bar || !first) return; const look = () => bar.classList.toggle('solid', first.getBoundingClientRect().top < bar.offsetHeight); addEventListener('scroll', look, { passive: true }); look(); })();
