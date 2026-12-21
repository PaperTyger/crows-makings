// It changed its mind on the way down — Murmur, 2026-12-20.
// A falling ice crystal grows as a plate or a column depending on the air it is
// passing through. It grows outward from its centre, so its shape, read from the
// middle out, is the order of the air it fell through.

const W = 600, H = 900, GROUND = 840;
let air = [];        // bands: {y0, y1, kind: 'plate'|'column', col}
let flakes = [];     // background snow
let crystal;         // {x, y, segs:[{kind,len,w,col}], t, landed, trail:[]}
let seed = 1;

function airAt(y) {
  for (const b of air) if (y >= b.y0 && y < b.y1) return b;
  return air[air.length - 1];
}

function makeAir(n) {
  // random cut points, alternating kinds starting at random, so neighbours differ
  const cuts = [];
  for (let i = 0; i < n - 1; i++) cuts.push(random(60, GROUND - 40));
  cuts.sort((a, b) => a - b);
  const edges = [0, ...cuts, H];
  let kind = random() < 0.5 ? 'plate' : 'column';
  const out = [];
  for (let i = 0; i < n; i++) {
    const col = kind === 'plate'
      ? color(random(150, 185), random(160, 185), random(185, 205))   // milder, greyer
      : color(random(120, 150), random(175, 200), random(215, 240));  // colder, bluer
    out.push({ y0: edges[i], y1: edges[i + 1], kind, col });
    kind = kind === 'plate' ? 'column' : 'plate';
  }
  return out;
}

function newFall() {
  randomSeed(seed); noiseSeed(seed); seed++;
  air = makeAir(int(document.getElementById('layers').value));
  crystal = { x: W / 2, y: 30, segs: [], t: random(1000), landed: false, trail: [] };
  renderAir();
}

function setup() {
  const c = createCanvas(W, H);
  c.parent('holder');
  c.mousePressed(newFall);
  document.getElementById('layers').addEventListener('input', newFall);
  for (let i = 0; i < 160; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + 0.3, v: Math.random() * 0.5 + 0.2 });
  newFall();
}

function grow(c) {
  const b = airAt(c.y);
  let s = c.segs[c.segs.length - 1];
  if (!s || s.kind !== b.kind) {
    // a new layer begins where the air changes
    const prevW = s ? s.w : 2.5;
    s = { kind: b.kind, len: 0, w: b.kind === 'column' ? Math.min(prevW, 7) : prevW, col: b.col };
    c.segs.push(s);
  }
  if (b.kind === 'column') { s.len += 0.075; }                 // lengthens along its axis
  else { s.len = Math.max(s.len, 1.4); s.w += 0.06; }          // spreads sideways, stays thin
}

function step(c) {
  if (c.landed) return;
  c.t += 0.006;
  c.y += 0.9;
  c.x = W / 2 + (noise(c.t) - 0.5) * 260;
  grow(c);
  if (frameCount % 3 === 0) c.trail.push({ x: c.x, y: c.y, col: airAt(c.y).col });
  if (c.y >= GROUND) { c.y = GROUND; c.landed = true; c.lean = (random() < 0.5 ? -1 : 1) * random(0.3, 0.55); }
}

let sky = null;   // the air, rendered once per fall

function renderAir() {
  if (sky) sky.remove();
  sky = createGraphics(W, H);
  sky.noStroke();
  // soft vertical blend between band colours: weather, not a chart
  for (let y = 0; y < H; y += 2) {
    const b = airAt(y);
    const i = air.indexOf(b);
    let col = b.col;
    const blend = 50;
    if (i > 0 && y - b.y0 < blend) col = lerpColor(air[i - 1].col, b.col, 0.5 + 0.5 * (y - b.y0) / blend);
    else if (i < air.length - 1 && b.y1 - y < blend) col = lerpColor(air[i + 1].col, b.col, 0.5 + 0.5 * (b.y1 - y) / blend);
    const dark = map(y, 0, H, 0.30, 0.46);
    sky.fill(red(col) * dark, green(col) * dark, blue(col) * dark + 8);
    sky.rect(0, y, W, 2);
  }
  // plate air is milder and hazy, lying in streaks; column air is colder and clear
  for (const b of air) {
    const n = b.kind === 'plate' ? Math.floor((b.y1 - b.y0) * 0.5) : Math.floor((b.y1 - b.y0) * 0.06);
    for (let k = 0; k < n; k++) {
      const y = random(b.y0 + 6, b.y1 - 6);
      const a = b.kind === 'plate' ? random(5, 13) : random(3, 7);
      sky.fill(red(b.col), green(b.col), blue(b.col), a);
      sky.ellipse(random(-60, W + 60), y, random(120, 420), random(2, b.kind === 'plate' ? 9 : 3));
    }
  }
  // ground: a drift, not a line
  sky.fill(30, 36, 46);
  sky.beginShape();
  sky.vertex(0, H);
  for (let x = 0; x <= W; x += 10) sky.vertex(x, GROUND + 22 + noise(x * 0.01, 7) * 18);
  sky.vertex(W, H);
  sky.endShape(CLOSE);
}

function drawAir() { image(sky, 0, 0); }

function drawFlakes() {
  noStroke();
  for (const f of flakes) {
    f.y += f.v; f.x += Math.sin((f.y + f.x) * 0.01) * 0.2;
    if (f.y > H) { f.y = -2; f.x = Math.random() * W; }
    fill(210, 220, 235, 70);
    circle(f.x, f.y, f.r * 2);
  }
}

function drawTrail(c) {
  noStroke();
  for (let i = 0; i < c.trail.length; i++) {
    const p = c.trail[i];
    fill(Math.min(255, red(p.col) + 50), Math.min(255, green(p.col) + 50), Math.min(255, blue(p.col) + 40), 120);
    circle(p.x, p.y, 1.8);
  }
}

// three-quarter view, axis vertical: a hexagon seen from a little above
const TILT = 0.34;
function hexPts(r, y) {
  const p = [];
  for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; p.push([r * Math.cos(a), y + r * Math.sin(a) * TILT]); }
  return p;
}
function iceFill(col, a) { fill(Math.min(255, red(col) + 40), Math.min(255, green(col) + 40), Math.min(255, blue(col) + 30), a); }

// a column: a hexagonal prism between y0 and y1, its three front faces showing
function prism(r, y0, y1, col) {
  const top = hexPts(r, Math.min(y0, y1)), bot = hexPts(r, Math.max(y0, y1));
  iceFill(col, 95);
  stroke(235, 245, 255, 150); strokeWeight(0.35);
  beginShape();
  vertex(top[3][0], top[3][1]); vertex(top[4][0], top[4][1]); vertex(top[5][0], top[5][1]); vertex(top[0][0], top[0][1]);
  vertex(bot[0][0], bot[0][1]); vertex(bot[1][0], bot[1][1]); vertex(bot[2][0], bot[2][1]); vertex(bot[3][0], bot[3][1]);
  endShape(CLOSE);
  stroke(255, 255, 255, 70);
  for (const k of [1, 2]) line(top[k][0], top[k][1], bot[k][0], bot[k][1]);
}

// a plate: a thin hexagonal slab, seen as a flattened hexagon with an edge
function plate(r, y, col) {
  const top = hexPts(r, y - 0.7), bot = hexPts(r, y + 0.7);
  iceFill(col, 60);
  stroke(240, 248, 255, 120); strokeWeight(0.3);
  beginShape(); for (const q of bot) vertex(q[0], q[1]); endShape(CLOSE);
  iceFill(col, 85);
  stroke(245, 250, 255, 190); strokeWeight(0.4);
  beginShape(); for (const q of top) vertex(q[0], q[1]); endShape(CLOSE);
  // faint ribs from the centre, as plates have
  stroke(255, 255, 255, 45);
  for (const q of top) line(0, y - 0.7, q[0], q[1]);
}

function drawCrystal(c, k) {
  push();
  const half = c.segs.reduce((a, s) => a + Math.max(s.len, 0.6), 0);
  // landed, it comes to rest standing on the drift
  // landed, it tips over and lies propped on the drift, as a fallen thing would
  const lean = c.lean || 0.4;
  translate(c.x, c.landed ? GROUND + 24 - half * k * Math.cos(lean) - 6 : c.y);
  rotate(c.landed ? lean : Math.sin(c.t * 9) * 0.22);
  scale(k);
  // grows outward from the centre in both directions: the layers in order, mirrored
  const parts = [];
  for (const side of [-1, 1]) {
    let at = 0;
    for (const s of c.segs) {
      const len = Math.max(s.len, 0.6);
      if (s.kind === 'column') parts.push({ t: 'c', r: s.w, y0: side * at, y1: side * (at + len), col: s.col });
      else parts.push({ t: 'p', r: s.w, y: side * (at + len * 0.5), col: s.col });
      at += len;
    }
  }
  for (const p of parts) if (p.t === 'c') prism(p.r, p.y0, p.y1, p.col);
  for (const p of parts.filter(q => q.t === 'p').sort((a, b) => a.y - b.y)) plate(p.r, p.y, p.col);
  pop();
}

function draw() {
  drawAir();
  drawFlakes();
  drawTrail(crystal);
  for (let i = 0; i < 2; i++) step(crystal);
  drawCrystal(crystal, crystal.landed ? 1.9 : 1.6);
}

// for inspection
window.__fall = () => crystal;
window.__air = () => air;
