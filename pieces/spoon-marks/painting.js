// The picture, painted from the inside. A new seed is a new bottle, and he is never moored in the same place.
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function paintBottle(seed, W, H, CX) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }), R = rng(seed), r = (a, b) => a + (b - a) * R();
  const side = R() < .5 ? -1 : 1, X = u => CX + side * u;      // the bank sits on one side, he on whichever
  const ink = (a, k = '27,25,24') => `rgba(${k},${a})`;
  function wash(x, y, rad, a, k) { const q = g.createRadialGradient(x, y, 0, x, y, rad); q.addColorStop(0, ink(a, k)); q.addColorStop(.55, ink(a * .6, k)); q.addColorStop(1, ink(0, k)); g.fillStyle = q; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  // one bamboo-pen stroke: swells, thins, wavers, sometimes runs dry
  function stroke(pts, w, a, k) {
    const n = 22 * (pts.length - 1), at = t => { const s = Math.min(pts.length - 1.0001, t * (pts.length - 1)), i = Math.floor(s), f = s - i, u = f * f * (3 - 2 * f);
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * (pts.length > 2 ? u : f)]; };
    let p = at(0); g.lineCap = 'round';
    for (let i = 1; i <= n; i++) { const t = i / n, q = at(t); g.strokeStyle = ink(a * r(.6, 1), k); g.lineWidth = Math.max(.5, w * (.35 + .9 * Math.sin(Math.PI * Math.min(1, t * 1.15))) * r(.8, 1.15));
      g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); p = q; }
  }
  // far hills, two blues of distance
  for (const [y0, amp, a, k] of [[560, 34, .16, '92,122,146'], [598, 46, .17, '58,66,74']]) {
    let x = 232, ph = r(0, 6), pts = [];
    for (; x <= 668; x += 12) pts.push([x, y0 - amp * Math.max(0, Math.sin((x - 200) / r(74, 80) + ph)) + r(-2, 2)]);
    for (const [px, py] of pts) { wash(px, py + 16, 25, a, k); }
    for (let i = 0; i + 6 < pts.length; i += 5) stroke(pts.slice(i, i + 7), 1.6, .34, k);
  }
  // the near bank: a rock and a tree that leans out over the water
  const by = r(880, 905);
  for (let i = 0; i < 46; i++) wash(X(r(118, 212)), by + r(-20, 118) , r(16, 44), .10);
  for (let i = 0; i < 30; i++) { const u = r(105, 200), y = by + r(-30, 90); stroke([[X(u), y], [X(u - r(4, 16)), y + r(14, 26)], [X(u + r(-18, 10)), y + r(34, 52)]], r(1.4, 4.6), r(.4, .8)); }
  const trunk = [[X(168), by + 10], [X(150), by - 90], [X(166), by - 176], [X(130), by - 262]];
  stroke(trunk, 13, .7); stroke(trunk.map(([x, y]) => [x + 3, y]), 6, .6);
  for (let i = 0; i < 17; i++) { const t = r(.35, 1), k = Math.min(2, Math.floor(t * 3)), f = t * 3 - k, x = trunk[k][0] + (trunk[k + 1][0] - trunk[k][0]) * f, y = trunk[k][1] + (trunk[k + 1][1] - trunk[k][1]) * f;
    const out = R() < .72 ? -1 : 1, L = r(34, 92), ex = x + side * out * L, ey = y - r(-6, 44);
    stroke([[x, y], [x + side * out * L * .5, y - r(10, 30)], [ex, ey]], 2.6, .75);
    for (let j = 0; j < 15; j++) { const f2 = r(.3, 1.05), lx = x + (ex - x) * f2 + r(-12, 12), ly = y + (ey - y) * f2 + r(-14, 9); g.fillStyle = ink(r(.25, .75)); g.beginPath(); g.ellipse(lx, ly, r(3, 6.5), r(1.3, 2.6), r(-.7, .7), 0, 7); g.fill(); } }
  // reeds by the far side
  for (let i = 0; i < 15; i++) { const u = -r(120, 196), y = 990, L = r(40, 112); stroke([[X(u), y], [X(u + r(-6, 8)), y - L * .6], [X(u + r(-4, 26)), y - L]], 2, r(.35, .7)); }
  // water, mostly by leaving it alone
  for (let i = 0; i < 13; i++) { const x = r(270, 560), y = r(700, 985), L = r(24, 74); stroke([[x, y], [x + L / 2, y + r(-1.5, 1.5)], [x + L, y]], 1.2, .24); }
  // a bird, going
  { const x = X(-r(70, 130)), y = r(470, 515); stroke([[x - 21, y - 10], [x - 8, y - 5], [x, y + 3]], 3.2, .9); stroke([[x, y + 3], [x + 11, y - 9], [x + 25, y - 8]], 3.2, .9); }
  // him: a boat no longer than your fingernail
  const mx = X(-r(-28, 118)) , my = r(800, 862);
  wash(mx, my + 16, 58, .10);
  stroke([[mx - 47, my - 5], [mx - 22, my + 8], [mx + 20, my + 8], [mx + 50, my - 9]], 5, .95);
  stroke([[mx - 40, my + 1], [mx, my + 11], [mx + 42, my - 3]], 3, .85, '158,112,38');
  g.fillStyle = ink(.92); g.beginPath(); g.moveTo(mx - 14, my + 4); g.quadraticCurveTo(mx - 17, my - 21, mx - 3, my - 24); g.quadraticCurveTo(mx + 11, my - 17, mx + 11, my + 4); g.fill();   // coat
  g.fillStyle = 'rgba(206,164,128,.95)'; g.beginPath(); g.arc(mx + 1, my - 28, 5.2, 0, 7); g.fill();
  g.fillStyle = ink(.95); g.beginPath(); g.moveTo(mx - 15, my - 29); g.quadraticCurveTo(mx, my - 45, mx + 16, my - 29); g.quadraticCurveTo(mx, my - 33, mx - 15, my - 29); g.fill();             // hat
  stroke([[mx + 9, my - 13], [mx + 48, my - 38], [mx + 78, my - 47]], 1.8, .85);
  stroke([[mx + 78, my - 47], [mx + 80, my - 10], [mx + 79, my + 24]], .8, .55);
  // inscription, up where the glass turns in
  g.textAlign = 'center'; g.fillStyle = ink(.92); g.font = 'italic 21px "Segoe Script","Bradley Hand","Snell Roundhand",cursive';
  g.fillText('made from the inside', CX, 356); g.fillText('in the twelfth month', CX, 386);
  g.font = 'italic 25px "Segoe Script","Bradley Hand","Snell Roundhand",cursive'; g.fillText('Murmur', CX, 420);
  return { canvas: c, g, man: { x: mx, y: my } };
}
