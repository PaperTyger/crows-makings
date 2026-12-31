const cv = document.getElementById('c'), k = cv.getContext('2d'), W = 900, H = 1200, CX = 450;
const PIVOT = 236, REACH = 178, PINCH = 9700;       // where the spoon leans in the neck; how far it can lean; area per pinch
let S;

function body() {                                    // the bottle's outline
  const p = new Path2D(); p.moveTo(CX - 62, 246); p.bezierCurveTo(CX - 74, 276, CX - 206, 270, CX - 212, 420);
  p.lineTo(CX - 206, 930); p.bezierCurveTo(CX - 204, 1000, CX - 186, 1022, CX - 158, 1034); p.lineTo(CX + 158, 1034);
  p.bezierCurveTo(CX + 186, 1022, CX + 204, 1000, CX + 206, 930); p.lineTo(CX + 212, 420); p.bezierCurveTo(CX + 206, 270, CX + 74, 276, CX + 62, 246); p.closePath(); return p;
}
const BODY = body();
const grain = (() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), R = rng(7);
  g.fillStyle = '#3a2415'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 52000; i++) { const s = R(); g.fillStyle = `rgba(${s < .5 ? '20,11,6' : '122,82,46'},${.08 + R() * .28})`; g.fillRect(R() * W, R() * H, 1 + R() * 2.2, 1 + R() * 2.2); } return c; })();

const haze = (() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(grain, 0, 0); g.globalCompositeOperation = 'destination-in';
  const q = g.createLinearGradient(0, 400, 0, 1034); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(.22, 'rgba(0,0,0,.6)'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, W, H); return c; })();
const ROUGH = Array.from({ length: Snuff.N }, (_, i) => Math.sin(i * .31 + 1) * 1.7 + Math.sin(i * .73 + 2) * 1.1 + Math.sin(i * 1.9) * .5);

function fresh(seed) {
  S = { seed, snuff: Snuff.make(), pic: paintBottle(seed, W, H, CX), lean: 0, t: -1, taken: 0, pinches: 0, load: 0, tip: 985, R: rng(seed ^ 0x51f), low: Snuff.FULL, want: 0 };
}
// the spoon's edge against the paint: a few streaks, touching and not touching
function scrape(x0, y0, x1, y1, force) {
  const g = S.pic.g, L = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / L, ny = (x1 - x0) / L; g.save(); g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round';
  const ux = (x1 - x0) / L, uy = (y1 - y0) / L;
  for (let s = 0; s < 13; s++) { const off = (S.R() + S.R() - 1) * 17, w = .7 + S.R() * S.R() * 6; let d = S.R() * 60;
    while (d < L) { const run = 14 + S.R() * S.R() * 230, e = Math.min(L, d + run), a = force * (.45 + S.R() * .9), bow = (S.R() - .5) * 5, m = (d + e) / 2, o2 = off + (S.R() - .5) * 3;
      g.strokeStyle = `rgba(0,0,0,${Math.min(1, a)})`; g.lineWidth = w; g.beginPath(); g.moveTo(x0 + ux * d + nx * off, y0 + uy * d + ny * off);
      g.quadraticCurveTo(x0 + ux * m + nx * (off + bow), y0 + uy * m + ny * (off + bow), x0 + ux * e + nx * o2, y0 + uy * e + ny * o2); g.stroke();
      d = e + 6 + S.R() * 90; } }
  g.restore();
}
function take(x) { if (S.t >= 0) return false; S.t = 0; S.dug = false; S.back = false; S.want = Math.max(-REACH, Math.min(REACH, x - CX + (S.R() - .5) * 16)); return true; }

const ease = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
function step(dt) {
  Snuff.slump(S.snuff, 6);
  if (S.knock > 0) { S.knock -= dt; Snuff.slump(S.snuff, 60, .07); }        // the cap goes home and the snuff settles
  if (S.t < 0) return;
  S.t += dt; const t = S.t, tx = CX + S.want, digY = Math.min(1016, Snuff.surfaceY(S.snuff, tx) + 26);
  if (t < .45) { S.lift = 34 * ease(t / .3); S.lean = S.want * ease(t / .45); S.tip = 985 + (digY - 985) * ease(t / .45); }
  else if (!S.dug) { S.dug = true; S.dig = digY; scrape(CX + (S.want) * .08, 290, tx, digY, .5); S.load = Snuff.pinch(S.snuff, tx, PINCH); S.taken += S.load; S.pinches++; }
  if (t >= .45 && t < 1.25) { const u = ease((t - .45) / .8); S.lift = 34 + 840 * u; S.lean = S.want * (1 - ease((t - .45) / .55)); S.tip = S.dig; }
  else if (t >= 1.25 && t < 1.7) { S.load = 0; S.lift = 874; S.lean = 0; S.tip = 985; }
  else if (t >= 1.7) { const u = ease((t - 1.7) / .6); S.lift = 874 * (1 - u); S.lean = 0; S.tip = 985; if (u >= 1) { S.t = -1; S.lift = 0; S.knock = .5; } }
}

function spoon() {                                   // ivory, seen through frosted glass while it is inside
  const lift = S.lift || 0, y0 = 214 - lift, x0 = CX, yT = S.tip - (lift > 34 ? lift - 34 : 0), xT = CX + S.lean;
  k.save(); k.lineCap = 'round';
  for (const [w, a] of [[26, .16], [20, .3], [14, .75]]) { k.strokeStyle = `rgba(232,220,176,${a})`; k.lineWidth = w; k.beginPath(); k.moveTo(x0, y0); k.lineTo(xT, yT); k.stroke(); }
  k.fillStyle = 'rgba(232,220,176,.9)'; k.beginPath(); k.ellipse(xT, yT, 12, 20, -Math.atan2(S.lean, 700), 0, 7); k.fill();
  if (S.load > 0) { k.fillStyle = '#3f2716'; k.beginPath(); k.ellipse(xT, yT - 4, 14 * Math.sqrt(S.load / PINCH), 17 * Math.sqrt(S.load / PINCH), 0, 0, 7); k.fill(); }
  k.restore();
}
function cap() {
  const y = 176 - (S.lift || 0); k.save();
  k.fillStyle = '#b89a62'; k.fillRect(CX - 21, y + 16, 42, 46);                                   // cork
  const q = k.createRadialGradient(CX - 18, y - 22, 4, CX, y, 66); q.addColorStop(0, '#f0a08a'); q.addColorStop(.35, '#c4412f'); q.addColorStop(1, '#6d1a14'); k.fillStyle = q;
  k.beginPath(); k.moveTo(CX - 50, y + 14); k.bezierCurveTo(CX - 56, y - 34, CX - 26, y - 44, CX, y - 44); k.bezierCurveTo(CX + 26, y - 44, CX + 56, y - 34, CX + 50, y + 14); k.closePath(); k.fill();
  k.fillStyle = '#e7ddc4'; k.fillRect(CX - 52, y + 12, 104, 6); k.restore();
}
function draw() {
  let q = k.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#17181a'); q.addColorStop(.42, '#2c2e31'); q.addColorStop(.74, '#8b8d8f'); q.addColorStop(1, '#c3c4c4'); k.fillStyle = q; k.fillRect(0, 0, W, H);
  k.save(); k.translate(CX, 1052); k.scale(1, .11); q = k.createRadialGradient(0, 0, 60, 0, 0, 300); q.addColorStop(0, 'rgba(18,18,20,.75)'); q.addColorStop(1, 'rgba(18,18,20,0)'); k.fillStyle = q; k.fillRect(-320, -320, 640, 640); k.restore();
  const out = (S.lift || 0) > 0;
  if (out) spoon();                                  // the part above the lip
  k.save(); k.clip(BODY);
  q = k.createLinearGradient(CX - 214, 0, CX + 214, 0); for (const [s, c] of [[0, '#8f9397'], [.09, '#dfe1df'], [.3, '#efeeea'], [.7, '#f1f0ec'], [.91, '#dcdedd'], [1, '#85898d']]) q.addColorStop(s, c); k.fillStyle = q; k.fillRect(0, 0, W, H);
  q = k.createLinearGradient(0, 250, 0, 1034); q.addColorStop(0, 'rgba(70,74,82,.42)'); q.addColorStop(.3, 'rgba(120,124,132,.12)'); q.addColorStop(1, 'rgba(255,255,255,.12)'); k.fillStyle = q; k.fillRect(0, 0, W, H);
  spoon();
  // what has touched the glass leaves a little of itself
  k.globalAlpha = .12; k.drawImage(haze, 0, 0); k.globalAlpha = 1;
  // the snuff
  if (Snuff.total(S.snuff) > 20) { k.save(); const p = new Path2D(); p.moveTo(150, Snuff.surfaceY(S.snuff, Snuff.X0)); 
    for (let i = 0; i < Snuff.N; i += 2) { const x = Snuff.X0 + i * Snuff.DX; p.lineTo(x, Snuff.FLOOR - S.snuff.h[i] + ROUGH[i] * Math.min(1, S.snuff.h[i] / 12)); } p.lineTo(750, Snuff.surfaceY(S.snuff, Snuff.X1)); p.lineTo(750, Snuff.FLOOR); p.lineTo(150, Snuff.FLOOR); p.closePath();
    k.shadowColor = 'rgba(70,42,22,.8)'; k.shadowBlur = 9; k.fillStyle = '#2f1d11'; k.fill(p); k.shadowBlur = 0; k.clip(p); k.drawImage(grain, 0, 0); 
    q = k.createLinearGradient(CX - 214, 0, CX + 214, 0); q.addColorStop(0, 'rgba(20,10,4,.55)'); q.addColorStop(.2, 'rgba(20,10,4,0)'); q.addColorStop(.8, 'rgba(20,10,4,0)'); q.addColorStop(1, 'rgba(20,10,4,.55)'); k.fillStyle = q; k.fillRect(0, 0, W, H); k.restore(); S.edge = p; } else S.edge = null;
  k.drawImage(S.pic.canvas, 0, 0);
  if (S.edge) { k.save(); k.globalAlpha = .74; k.shadowColor = 'rgba(40,24,14,.9)'; k.shadowBlur = 7; k.fillStyle = '#2f1d11'; k.fill(S.edge); k.shadowBlur = 0; k.clip(S.edge); k.globalAlpha = .6; k.drawImage(grain, 0, 0); k.restore(); }   // dark behind the ink, and the ink goes into it
  k.restore();
  // glass: neck, foot, edges, one window
  k.save(); q = k.createLinearGradient(CX - 72, 0, CX + 72, 0); q.addColorStop(0, 'rgba(236,240,242,.75)'); q.addColorStop(.14, 'rgba(30,32,36,.55)'); q.addColorStop(.3, 'rgba(210,214,216,.28)'); q.addColorStop(.7, 'rgba(210,214,216,.28)'); q.addColorStop(.86, 'rgba(30,32,36,.55)'); q.addColorStop(1, 'rgba(236,240,242,.75)');
  k.fillStyle = q; k.beginPath(); k.roundRect(CX - 70, 194, 140, 60, 6); k.fill(); k.strokeStyle = 'rgba(240,244,245,.6)'; k.lineWidth = 2; k.beginPath(); k.ellipse(CX, 196, 69, 5, 0, 0, 7); k.stroke();
  q = k.createLinearGradient(0, 1024, 0, 1054); q.addColorStop(0, 'rgba(238,241,240,.85)'); q.addColorStop(.5, 'rgba(150,155,156,.75)'); q.addColorStop(1, 'rgba(228,232,232,.9)'); k.fillStyle = q; k.beginPath(); k.roundRect(CX - 164, 1026, 328, 28, 9); k.fill();
  k.strokeStyle = 'rgba(250,252,252,.5)'; k.lineWidth = 3; k.stroke(BODY);
  k.clip(BODY); q = k.createLinearGradient(CX - 196, 0, CX - 150, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.5, 'rgba(255,255,255,.38)'); q.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = q; k.filter = 'blur(6px)'; k.beginPath(); k.ellipse(CX - 174, 640, 17, 250, 0, 0, 7); k.fill(); k.filter = 'none'; k.restore();
  cap();
}
let last = 0;
function loop(ts) { const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts; step(dt); draw(); requestAnimationFrame(loop); }
const at = e => { const r = cv.getBoundingClientRect(); return (e.clientX - r.left) / r.width * W; };
cv.addEventListener('pointerdown', e => take(at(e)));
cv.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); take(CX); } });
const newSeed = () => (Math.random() * 2 ** 31) | 0;
document.getElementById('new').addEventListener('click', () => fresh(newSeed()));
fresh(newSeed()); requestAnimationFrame(loop);
