// Page content lists, menu, contact form and the navigation demo.
{
  // Put the company's real public address here, and in the contact section of index.html.
  // While it is empty, the contact form sends nothing and says so.
  const CONTACT_EMAIL = '';
  const $ = s => document.querySelector(s);
  const li = a => a.map(([b, t]) => `<li><b>${b}</b>${t}</li>`).join('');

  $('#vals').innerHTML = li([['Safe before fast', 'A robot that people trust gets used. We earn that first.'], ['Made to be repaired', 'Parts that wear out should come off with ordinary tools.'], ['Proven on site', 'A demo is a start. What counts is a full shift on a real floor.']]);
  $('#rows').innerHTML = li([['Warehouses', 'Moving shelves, picking orders and sorting parcels'], ['Factories', 'Loading machines, assembling and checking parts'], ['Hospitals', 'Carrying linen, meals and supplies between wards'], ['Hotels and offices', 'Deliveries, reception and rounds after hours'], ['Colleges and labs', 'A platform for teaching and research']]);
  $('#steps').innerHTML = li([['Visit', 'We watch the task being done by the people who do it today.'], ['Simulate', 'The site and the robot run together on a computer first.'], ['Trial', 'One robot does one task on your floor, with our team present.'], ['Run', 'The robot joins the daily work and your team learns to manage it.'], ['Support', 'Spare parts, software updates and help when something stops.']]);
  $('#yr').textContent = new Date().getFullYear();

  const root = document.body;
  if (location.protocol === 'file:') root.classList.add('flat');   // opened by double-click: 3D needs a server, so show the still poster
  $('#menu').onclick = () => $('#menu').setAttribute('aria-expanded', root.classList.toggle('open'));
  $('#nav').onclick = e => { if (e.target.matches('a')) { root.classList.remove('open'); $('#menu').setAttribute('aria-expanded', 'false'); } };
  const past = () => { const b = $('#journey').getBoundingClientRect().bottom; root.classList.toggle('past', b < 70); if (b < 70) root.classList.add('day'); };
  addEventListener('scroll', past, { passive: true }); past();

  document.querySelectorAll('[data-topic]').forEach(a => a.addEventListener('click', () => { $('#f-topic').value = a.dataset.topic; }));
  $('#form').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target; let bad = null;
    for (const x of f.querySelectorAll('[required]')) { const ok = x.checkValidity(); x.setAttribute('aria-invalid', !ok); if (!ok && !bad) bad = x; }
    const out = $('#f-out');
    if (bad) { out.textContent = bad.id === 'f-email' ? 'Enter an email address we can reply to.' : `Fill in your ${bad.name}.`; bad.focus(); return; }
    if (!CONTACT_EMAIL) { out.textContent = 'This form is not connected to an inbox yet, so nothing was sent.'; return; }
    location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Website: ' + f.topic.value)}&body=${encodeURIComponent(f.message.value + '\n\n' + f.name.value + '\n' + f.email.value)}`;
    out.textContent = 'Your email app should open with the message ready to send.';
  });

  // ---- Navigation demo: grid route planning with simulated laser range finding ----
  const cv = $('#lab'), g = cv.getContext('2d');
  const CW = 24, CH = 12;                                   // floor in metres
  const crates = [[4.5, 1.5, 2, 4], [4.5, 7.5, 2, 3], [9.5, 3.5, 3.4, 1.8], [9.8, 8, 1.8, 2.6], [15, 1, 1.8, 3.6], [14.6, 6.8, 4, 1.8], [20, 4, 1.8, 3.4]];
  const N = 2, GW = CW * N, GH = CH * N, R = .62;
  let bot = { x: 1.8, y: 6, a: 0 }, goal = { x: 22.4, y: 9.4 }, path = [], S = 1, ox = 0, oy = 0, rot = false, held = null, live = false, prev = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hit = (x, y, m = 0) => x < m || y < m || x > CW - m || y > CH - m || crates.some(c => x > c[0] - m && x < c[0] + c[2] + m && y > c[1] - m && y < c[1] + c[3] + m);
  const clearLine = (a, b) => { const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / .12); for (let i = 0; i <= n; i++) if (hit(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n, R)) return false; return true; };
  const at = i => ({ x: (i % GW + .5) / N, y: (Math.floor(i / GW) + .5) / N });
  const near = p => { let b = -1, bd = 1e9; for (let i = 0; i < GW * GH; i++) { const q = at(i); if (hit(q.x, q.y, R)) continue; const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
  function plan() {
    const s = near(bot), e = near(goal); path = [];
    if (s < 0 || e < 0) return;
    const G = new Float32Array(GW * GH).fill(1e9), from = new Int32Array(GW * GH).fill(-1), open = new Set([s]), E = at(e);
    G[s] = 0;
    const est = i => { const q = at(i); return Math.hypot(q.x - E.x, q.y - E.y); };
    while (open.size) {
      let c = -1, best = 1e9; for (const i of open) { const f = G[i] + est(i); if (f < best) { best = f; c = i; } }
      if (c === e) break;
      open.delete(c);
      const cx = c % GW, cy = Math.floor(c / GW);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const nx = cx + dx, ny = cy + dy; if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const k = ny * GW + nx, q = at(k); if (hit(q.x, q.y, R)) continue;
        if (dx && dy) { const q1 = at(cy * GW + nx), q2 = at(ny * GW + cx); if (hit(q1.x, q1.y, R) || hit(q2.x, q2.y, R)) continue; }
        const ng = G[c] + Math.hypot(dx, dy) / N; if (ng < G[k] - 1e-6) { G[k] = ng; from[k] = c; open.add(k); }
      }
    }
    if (e !== s && from[e] < 0) return;
    const raw = []; for (let i = e; i >= 0; i = from[i]) raw.unshift(at(i));
    raw[0] = { x: bot.x, y: bot.y };
    for (let i = 0; i < raw.length - 1;) { let j = raw.length - 1; while (j > i + 1 && !clearLine(raw[i], raw[j])) j--; path.push(raw[j]); i = j; }
  }
  const ray = a => { const dx = Math.cos(a), dy = Math.sin(a); let d = .5; while (d < 7.5 && !hit(bot.x + dx * d, bot.y + dy * d)) d += .08; return d; };
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  function draw() {
    const w = cv.clientWidth, h = cv.clientHeight, pr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * pr) || cv.height !== Math.round(h * pr)) { cv.width = Math.round(w * pr); cv.height = Math.round(h * pr); }
    rot = w < 620;
    const fw = rot ? CH : CW, fh = rot ? CW : CH; S = Math.min(w / fw, h / fh); ox = (w - fw * S) / 2; oy = (h - fh * S) / 2;
    g.setTransform(pr, 0, 0, pr, 0, 0); g.fillStyle = '#eceaf0'; g.fillRect(0, 0, w, h);
    if (rot) g.transform(0, S, S, 0, ox, oy); else g.transform(S, 0, 0, S, ox, oy);
    g.fillStyle = '#f7f6f9'; g.fillRect(0, 0, CW, CH);
    g.strokeStyle = '#e2dfe8'; g.lineWidth = .03; g.beginPath(); for (let x = 2; x < CW; x += 2) { g.moveTo(x, 0); g.lineTo(x, CH); } for (let y = 2; y < CH; y += 2) { g.moveTo(0, y); g.lineTo(CW, y); } g.stroke();
    const pts = []; for (let i = 0; i < 180; i++) { const a = i / 180 * Math.PI * 2, d = ray(a); pts.push([bot.x + Math.cos(a) * d, bot.y + Math.sin(a) * d, d < 7.4]); }
    g.fillStyle = 'rgba(224,52,124,.13)'; g.beginPath(); pts.forEach(p => g.lineTo(p[0], p[1])); g.fill();
    g.strokeStyle = 'rgba(224,52,124,.22)'; g.lineWidth = .025; g.beginPath(); pts.forEach((p, i) => { if (i % 4 === 0) { g.moveTo(bot.x, bot.y); g.lineTo(p[0], p[1]); } }); g.stroke();
    crates.forEach(c => { g.fillStyle = '#c9bfd0'; rr(c[0] + .1, c[1] + .14, c[2], c[3], .16); g.fill(); g.fillStyle = c === held ? '#4a4560' : '#3a3648'; rr(c[0], c[1], c[2], c[3], .16); g.fill(); g.strokeStyle = '#6d6782'; g.lineWidth = .05; rr(c[0] + .22, c[1] + .22, c[2] - .44, c[3] - .44, .08); g.stroke(); });
    g.fillStyle = '#e0347c'; pts.forEach(p => { if (p[2]) { g.beginPath(); g.arc(p[0], p[1], .075, 0, 7); g.fill(); } });
    if (path.length) { g.strokeStyle = '#2b4fc4'; g.lineWidth = .12; g.setLineDash([.3, .24]); g.beginPath(); g.moveTo(bot.x, bot.y); path.forEach(p => g.lineTo(p.x, p.y)); g.stroke(); g.setLineDash([]); }
    g.strokeStyle = '#2b4fc4'; g.lineWidth = .12; g.beginPath(); g.arc(goal.x, goal.y, .42, 0, 7); g.stroke(); g.fillStyle = '#2b4fc4'; g.beginPath(); g.arc(goal.x, goal.y, .14, 0, 7); g.fill();
    g.save(); g.translate(bot.x, bot.y); g.rotate(bot.a); g.fillStyle = '#0003'; rr(-.56, -.36, 1.24, .9, .24); g.fill(); g.fillStyle = '#fff'; g.strokeStyle = '#1c1a26'; g.lineWidth = .07; rr(-.62, -.45, 1.24, .9, .24); g.fill(); g.stroke(); g.fillStyle = '#e0347c'; rr(.4, -.28, .1, .56, .05); g.fill(); g.fillStyle = '#1c1a26'; g.beginPath(); g.arc(.05, 0, .19, 0, 7); g.fill(); g.restore();
  }
  function step(now) {
    if (!live) return;
    const dt = Math.min(.05, (now - prev) / 1000 || 0); prev = now;
    if (path.length) {
      const p = path[0], dx = p.x - bot.x, dy = p.y - bot.y, d = Math.hypot(dx, dy);
      let da = Math.atan2(dy, dx) - bot.a; da = Math.atan2(Math.sin(da), Math.cos(da));
      bot.a += Math.sign(da) * Math.min(Math.abs(da), dt * 4);
      if (d < .06) path.shift(); else if (Math.abs(da) < .5) { const m = Math.min(d, dt * 2.6); bot.x += dx / d * m; bot.y += dy / d * m; }
    }
    draw(); requestAnimationFrame(step);
  }
  const toFloor = e => { const b = cv.getBoundingClientRect(), x = (e.clientX - b.left - ox) / S, y = (e.clientY - b.top - oy) / S; return rot ? { x: y, y: x } : { x, y }; };
  const lim = (v, a, b) => Math.min(b, Math.max(a, v));
  const go = p => { goal = { x: lim(p.x, .7, CW - .7), y: lim(p.y, .7, CH - .7) }; if (hit(goal.x, goal.y, R)) goal = at(near(goal)); plan(); if (calm) { if (path.length) { bot.x = path.at(-1).x; bot.y = path.at(-1).y; path = []; } draw(); } };
  let grab = null;
  cv.addEventListener('pointerdown', e => { const p = toFloor(e); held = crates.find(c => p.x > c[0] && p.x < c[0] + c[2] && p.y > c[1] && p.y < c[1] + c[3]) || null; if (held) { grab = { x: p.x - held[0], y: p.y - held[1] }; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointermove', e => {
    if (!held) return; const p = toFloor(e), o = [held[0], held[1]];
    held[0] = lim(p.x - grab.x, 0, CW - held[2]); held[1] = lim(p.y - grab.y, 0, CH - held[3]);
    if (hit(bot.x, bot.y, .5)) { held[0] = o[0]; held[1] = o[1]; } plan(); if (calm) draw();
  });
  cv.addEventListener('pointerup', e => { if (held) held = null; else go(toFloor(e)); });
  cv.addEventListener('pointercancel', () => { held = null; });
  cv.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); go(rot ? { x: goal.x + d[1], y: goal.y + d[0] } : { x: goal.x + d[0], y: goal.y + d[1] }); } });
  plan(); draw();
  const io = new IntersectionObserver(([e]) => { const on = e.isIntersecting && !calm; if (on && !live) { live = true; prev = performance.now(); requestAnimationFrame(step); } else if (!on) live = false; });
  io.observe(cv);
  const ro = new ResizeObserver(() => draw()); ro.observe(cv);
}
