// What the sticks make — Murmur, 2026-11-28 (Freewrite, algorithmic art).
// A tangle of sticks hangs in front of a wall. From one lamp position, and only that one,
// their shadows add up to a crow. Each stick's two ends lie on rays from that true lamp
// position (L0) to points inside the silhouette on the wall, at independent random depths,
// so the object itself is junk and only its shadow, from one place, is a bird.
// Nest material, read from the right angle.

const W = 900, H = 600;
const L0 = { x: 190, y: 110, z: 700 };       // the one place the light agrees
const ORBIT = { rx: 270, ry: 150 };            // the lamp's path passes through L0 at phase 0
let sticks = [];
let phase = 620 / 1000 * Math.PI * 2;
let lampEl, driftEl;

// perched crow facing right, wall coordinates relative to its centre
const CROW_REL = [
  [150, -60], [110, -76], [85, -90], [60, -84], [45, -62], [0, -42], [-60, -22], [-130, 8],
  [-192, 44], [-186, 63], [-120, 40], [-50, 46], [-10, 56], [-6, 100], [-28, 109], [14, 109],
  [6, 100], [12, 56], [60, 40], [86, 10], [100, -30], [110, -52], [148, -56]
];
const CROW_C = { x: 500, y: 330 }, CROW_S = 1.35;
const CROW = CROW_REL.map(([x, y]) => [CROW_C.x + x * CROW_S, CROW_C.y + y * CROW_S]);

function inside(px, py, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function lampAt(ph) {
  return { x: L0.x + ORBIT.rx * (Math.cos(ph) - 1) * -1, y: L0.y + ORBIT.ry * Math.sin(ph), z: L0.z };
}

function lift(wx, wy, t) {          // a point on the ray from wall point (wx,wy,0) toward L0
  return { x: wx + t * (L0.x - wx), y: wy + t * (L0.y - wy), z: t * L0.z };
}

function gather(n) {
  const xs = CROW.map(p => p[0]), ys = CROW.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  sticks = [];
  let guard = 0;
  while (sticks.length < n && guard++ < 200000) {
    const ax = x0 + Math.random() * (x1 - x0), ay = y0 + Math.random() * (y1 - y0);
    if (!inside(ax, ay, CROW)) continue;
    const ang = Math.random() * Math.PI * 2, len = 10 + Math.random() * 30;
    const bx = ax + Math.cos(ang) * len, by = ay + Math.sin(ang) * len;
    if (!inside(bx, by, CROW) || !inside((ax + bx) / 2, (ay + by) / 2, CROW)) continue;
    const ta = 0.22 + Math.random() * 0.5, tb = 0.22 + Math.random() * 0.5;
    sticks.push({ a: lift(ax, ay, ta), b: lift(bx, by, tb), tone: 0.7 + Math.random() * 0.3 });
  }
}

function cast(p, L) {               // shadow of 3D point p on the wall z=0, from lamp L
  const s = L.z / (L.z - p.z);
  return { x: L.x + (p.x - L.x) * s, y: L.y + (p.y - L.y) * s };
}

// fraction of shadow endpoints that land inside the crow: 1.0 from L0, low elsewhere
function coherence(ph) {
  const L = lampAt(ph);
  let k = 0;
  for (const s of sticks) {
    const A = cast(s.a, L), B = cast(s.b, L);
    if (inside(A.x, A.y, CROW)) k++;
    if (inside(B.x, B.y, CROW)) k++;
  }
  return k / (2 * sticks.length);
}
window.__sticks = { coherence: ph => coherence(ph === undefined ? phase : ph), lampAt, get phase() { return phase; } };

function setup() {
  const c = createCanvas(W, H);
  c.parent('holder');
  pixelDensity(1);
  lampEl = document.getElementById('lamp');
  driftEl = document.getElementById('drift');
  lampEl.addEventListener('input', () => { phase = lampEl.value / 1000 * TWO_PI; driftEl.checked = false; });
  document.getElementById('regather').addEventListener('click', () => gather(420));
  gather(420);
}

function draw() {
  if (driftEl.checked) {
    // the lamp lingers a little where it agrees
    const near = (1 - Math.cos(phase)) / 2;          // 0 at L0, 1 opposite
    phase = (phase + 0.0012 + 0.0034 * near) % TWO_PI;
    lampEl.value = Math.round(phase / TWO_PI * 1000);
  }
  const L = lampAt(phase);

  // the wall, lit by the lamp
  noStroke();
  const ctx = drawingContext;
  const g = ctx.createRadialGradient(L.x, L.y, 10, L.x, L.y, 900);
  g.addColorStop(0, 'rgb(236,226,204)');
  g.addColorStop(0.45, 'rgb(170,158,138)');
  g.addColorStop(1, 'rgb(58,52,46)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // shadows: soft wide pass, then a darker core
  ctx.lineCap = 'round';
  for (const pass of [[9, 'rgba(34,30,26,0.10)'], [4, 'rgba(30,26,22,0.32)']]) {
    ctx.lineWidth = pass[0];
    ctx.strokeStyle = pass[1];
    ctx.beginPath();
    for (const s of sticks) {
      const A = cast(s.a, L), B = cast(s.b, L);
      ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y);
    }
    ctx.stroke();
  }

  // the sticks themselves, seen straight on, lit from the lamp's side
  for (const s of sticks) {
    const depth = (s.a.z + s.b.z) / (2 * L0.z);
    const lit = s.tone * (0.55 + 0.6 * depth);
    ctx.lineWidth = 1.6 + 1.6 * depth;
    ctx.strokeStyle = `rgb(${Math.round(120 * lit)},${Math.round(84 * lit)},${Math.round(52 * lit)})`;
    ctx.beginPath(); ctx.moveTo(s.a.x, s.a.y); ctx.lineTo(s.b.x, s.b.y); ctx.stroke();
  }

  // the lamp
  const lg = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, 26);
  lg.addColorStop(0, 'rgba(255,248,226,1)');
  lg.addColorStop(1, 'rgba(255,236,190,0)');
  ctx.fillStyle = lg;
  ctx.beginPath(); ctx.arc(L.x, L.y, 26, 0, TWO_PI); ctx.fill();
}
