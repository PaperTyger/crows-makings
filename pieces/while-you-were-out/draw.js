// The still life. Everything is drawn from (fallen, ripeness, seconds since you came back).
const CX = 370, SHELF = 790, TIP = 470, FLOOR = 742;      // funnel axis, shelf top, stem tip, beaker floor
let room = null;

function path(g, pts) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); }
function lin(g, x0, y0, x1, y1, ...st) { const r = g.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, c]) => r.addColorStop(o, c)); return r; }
function rad(g, x, y, r0, r1, ...st) { const r = g.createRadialGradient(x, y, r0, x, y, r1); st.forEach(([o, c]) => r.addColorStop(o, c)); return r; }
const PITCH = ['#030303', '#17130f'];

function paintRoom() {                                     // the part that never changes
  const c = document.createElement('canvas'); c.width = 1000; c.height = 900;
  const g = c.getContext('2d');
  g.fillStyle = rad(g, 250, 230, 40, 900, [0, '#8d8f76'], [.35, '#676b58'], [.75, '#3b4037'], [1, '#262a25']); g.fillRect(0, 0, 1000, 900);
  // plaster
  let n = 7; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() < .5 ? 'rgba(255,250,220,.025)' : 'rgba(0,0,0,.035)'; g.beginPath(); g.arc(rnd() * 1000, rnd() * SHELF, rnd() * 2.6, 0, 7); g.fill(); }
  // shelf
  g.fillStyle = lin(g, 0, SHELF - 14, 0, 900, [0, '#7a5a3a'], [.13, '#8a6844'], [.36, '#5b4029'], [.4, '#3a281a'], [1, '#22170f']); g.fillRect(0, SHELF - 14, 1000, 130);
  for (let i = 0; i < 70; i++) { const y = SHELF - 12 + rnd() * 100; g.strokeStyle = `rgba(20,10,4,${.05 + rnd() * .12})`; g.lineWidth = .6 + rnd(); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(300, y + rnd() * 6 - 3, 650, y + rnd() * 6 - 3, 1000, y); g.stroke(); }
  // shadow of the jar, thrown right along the shelf and a little up the wall
  g.save(); g.filter = 'blur(16px)'; g.fillStyle = 'rgba(8,8,4,.42)'; g.beginPath(); g.ellipse(CX + 90, SHELF + 6, 260, 15, 0, 0, 7); g.fill();
  g.fillStyle = 'rgba(8,10,6,.17)'; g.beginPath(); g.ellipse(CX + 100, 470, 190, 330, 0, 0, 7); g.fill(); g.restore();
  // turned wooden base
  g.fillStyle = lin(g, CX - 235, 0, CX + 235, 0, [0, '#1c110a'], [.22, '#6d4529'], [.3, '#8a5a36'], [.55, '#4a2d1a'], [1, '#160d07']);
  g.beginPath(); g.moveTo(CX - 215, 752); g.quadraticCurveTo(CX - 246, 764, CX - 232, SHELF); g.quadraticCurveTo(CX, SHELF + 24, CX + 232, SHELF); g.quadraticCurveTo(CX + 246, 764, CX + 215, 752); g.closePath(); g.fill();
  g.fillStyle = lin(g, CX - 215, 0, CX + 215, 0, [0, '#4b2f1c'], [.3, '#7b5233'], [1, '#2a190e']); g.beginPath(); g.ellipse(CX, 752, 215, 20, 0, 0, 7); g.fill();
  // brass stand behind the glass: rod, clamp, ring
  const brass = (x0, x1) => lin(g, x0, 0, x1, 0, [0, '#4a3510'], [.3, '#d9b85c'], [.45, '#f4e2a0'], [.7, '#8d6a22'], [1, '#3a290b']);
  g.fillStyle = brass(CX + 118, CX + 130); g.fillRect(CX + 118, 200, 12, 548);
  g.fillStyle = rad(g, CX + 121, 193, 1, 11, [0, '#fff1bd'], [.45, '#c69a3e'], [1, '#5d4212']); g.beginPath(); g.arc(CX + 124, 197, 10, 0, 7); g.fill();
  g.fillStyle = lin(g, 0, 352, 0, 364, [0, '#f0db94'], [.5, '#a37d2c'], [1, '#4a3510']); g.fillRect(CX + 62, 352, 62, 11); g.fillStyle = brass(CX + 110, CX + 138); g.fillRect(CX + 110, 342, 28, 31);
  room = c;
}

function drip(g, p) {                                      // the hanging drop at ripeness p
  const R = 13 + 17 * Math.pow(p, .7), L = 16 + 168 * Math.pow(p, 1.7), yb = TIP + L, neck = Math.max(1.1, 9 * Math.pow(1 - p, .9));
  const L2 = [], R2 = [];
  for (let y = TIP - 2; y <= yb + R; y += 1.5) {
    const c = Math.sqrt(Math.max(0, R * R - (y - yb) ** 2));
    let w = c;
    if (y < yb) {                                          // neck runs into bulb without a seam
      const u = (yb - y) / R, k = R * .3 * Math.min(1, u);
      const nk = Math.min(R, neck + (9 - neck) * Math.exp(-(y - TIP) / 16) + (R - neck) * Math.exp(-Math.pow(u / 1.15, 1.5)));
      w = Math.min(R, .5 * (nk + c + Math.sqrt((nk - c) ** 2 + k * k)));
      w = Math.max(w * Math.min(1, (y - TIP + 22) / 20), Math.min(9, w));
    }
    L2.push([CX - w, y]); R2.unshift([CX + w, y]);
  }
  L2.push([CX, yb + R]);
  g.fillStyle = lin(g, CX - R, 0, CX + R, 0, [0, '#241c14'], [.35, PITCH[1]], [1, PITCH[0]]); path(g, L2.concat(R2)); g.closePath(); g.fill();
  g.save(); g.filter = 'blur(1.2px)'; g.fillStyle = 'rgba(255,240,200,.75)'; g.beginPath(); g.ellipse(CX - R * .42, yb - R * .25, R * .13, R * .34, .35, 0, 7); g.fill(); g.restore();
}

function heap(g, n, t) {                                   // what has already come down
  const w = 74;
  if (!n) return;
  const lvl = Math.min(46, 5 + 6.5 * n), top = FLOOR - lvl;
  g.save(); g.beginPath(); g.moveTo(CX - w, 560); g.lineTo(CX - w, FLOOR - 8); g.quadraticCurveTo(CX - w, FLOOR + 6, CX - w + 14, FLOOR + 6); g.lineTo(CX + w - 14, FLOOR + 6); g.quadraticCurveTo(CX + w, FLOOR + 6, CX + w, FLOOR - 8); g.lineTo(CX + w, 560); g.closePath(); g.clip();
  g.fillStyle = PITCH[0]; g.fillRect(CX - w, top, 2 * w, lvl + 10);
  g.fillStyle = lin(g, CX - w, 0, CX + w, 0, [0, '#3a2f22'], [.3, '#1a1510'], [1, '#050404']); g.beginPath(); g.ellipse(CX, top, w, 9, 0, 0, 7); g.fill();
  // the newest one, not yet sunk into the rest
  const k = 1 - Math.exp(-t / 2.2), rx = 27 + 7 * k, ry = 25 - 7 * k, cy = top - ry * .45;
  // its tail: still standing when you walk in, lying down by the time you're sure
  const a = -Math.PI / 2 + .12 + 1.5 * k, len = 74 - 18 * k; let x = CX + 5, y = cy - ry * .8, h = -Math.PI / 2;
  for (let i = 0; i < 40; i++) { const f = i / 39; h = -Math.PI / 2 + (a + Math.PI / 2) * Math.min(1, f * 2.3) + 1.1 * k * f; g.fillStyle = '#0d0a08'; g.beginPath(); g.arc(x, y, 9 * Math.exp(-f * 6) + 3 * (1 - f) + .7, 0, 7); g.fill(); x += Math.cos(h) * len / 40; y = Math.min(y + Math.sin(h) * len / 40, top - 1); }
  g.fillStyle = rad(g, CX - 10, cy - 10, 2, 40, [0, '#30271d'], [.5, '#110e0b'], [1, '#040303']); g.beginPath(); g.ellipse(CX + 3, cy, rx, ry, 0, 0, 7); g.fill();
  g.beginPath(); g.moveTo(CX - rx - 12, top + 3); g.quadraticCurveTo(CX - rx + 4, top - 1, CX - rx * .72, cy + ry * .3); g.lineTo(CX + rx * .8, cy + ry * .3); g.quadraticCurveTo(CX + rx + 2, top - 1, CX + rx + 17, top + 3); g.closePath(); g.fill();
  g.save(); g.filter = 'blur(1.5px)'; g.fillStyle = 'rgba(255,240,200,.6)'; g.beginPath(); g.ellipse(CX - rx * .4, cy - ry * .4, 6, 3, -.5, 0, 7); g.fill(); g.restore();
  g.restore();
}

function glassware(g) {
  // pitch in the funnel, then the funnel over it
  g.fillStyle = lin(g, CX - 95, 0, CX + 95, 0, [0, '#2d241a'], [.25, '#14100c'], [1, '#040303']);
  path(g, [[CX - 88, 305], [CX - 11, 408], [CX - 8, TIP], [CX + 8, TIP], [CX + 11, 408], [CX + 88, 305]]); g.closePath(); g.fill();
  g.fillStyle = lin(g, CX - 88, 0, CX + 88, 0, [0, '#5a4c38'], [.3, '#29211a'], [1, '#0b0908']); g.beginPath(); g.ellipse(CX, 305, 88, 13, 0, 0, 7); g.fill();
  g.strokeStyle = 'rgba(225,235,220,.5)'; g.lineWidth = 2; path(g, [[CX - 112, 272], [CX - 14, 406], [CX - 11, TIP + 1]]); g.stroke(); path(g, [[CX + 112, 272], [CX + 14, 406], [CX + 11, TIP + 1]]); g.stroke();
  g.lineWidth = 1.6; g.beginPath(); g.ellipse(CX, 272, 112, 16, 0, 0, 7); g.stroke();
  g.strokeStyle = 'rgba(255,250,225,.5)'; g.lineWidth = 5; g.lineCap = 'round'; g.save(); g.filter = 'blur(1.5px)'; path(g, [[CX - 88, 300], [CX - 40, 366]]); g.stroke(); g.restore();
  // ring, in front
  g.strokeStyle = lin(g, CX - 62, 0, CX + 62, 0, [0, '#6d4f18'], [.3, '#f0db94'], [.6, '#a37d2c'], [1, '#5a4114']); g.lineWidth = 7; g.beginPath(); g.ellipse(CX, 357, 62, 10, 0, 0, Math.PI); g.stroke();
}
function beaker(g) {
  const w = 76; g.strokeStyle = 'rgba(225,235,220,.5)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(CX - w, 600); g.lineTo(CX - w, FLOOR - 8); g.quadraticCurveTo(CX - w, FLOOR + 8, CX - w + 16, FLOOR + 8); g.lineTo(CX + w - 16, FLOOR + 8); g.quadraticCurveTo(CX + w, FLOOR + 8, CX + w, FLOOR - 8); g.lineTo(CX + w, 600); g.stroke();
  g.beginPath(); g.ellipse(CX, 600, w, 9, 0, 0, 7); g.stroke();
  g.save(); g.filter = 'blur(2px)'; g.strokeStyle = 'rgba(255,250,225,.4)'; g.lineWidth = 6; path(g, [[CX - w + 13, 622], [CX - w + 13, 715]]); g.stroke(); g.restore();
}
function jar(g) {
  const w = 190, dome = () => { g.beginPath(); g.moveTo(CX - w, 752); g.lineTo(CX - w, 290); g.bezierCurveTo(CX - w, 70, CX + w, 70, CX + w, 290); g.lineTo(CX + w, 752); };
  dome(); g.fillStyle = lin(g, CX - w, 0, CX + w, 0, [0, 'rgba(235,245,225,.20)'], [.1, 'rgba(235,245,225,.05)'], [.5, 'rgba(235,245,225,.015)'], [.92, 'rgba(235,245,225,.06)'], [1, 'rgba(235,245,225,.17)']); g.fill();
  g.strokeStyle = 'rgba(230,240,222,.42)'; g.lineWidth = 2; g.stroke();
  g.fillStyle = 'rgba(230,240,222,.32)'; g.beginPath(); g.arc(CX, 108, 15, 0, 7); g.fill(); g.fillStyle = 'rgba(255,252,235,.7)'; g.beginPath(); g.arc(CX - 5, 103, 4, 0, 7); g.fill();
  g.save(); g.filter = 'blur(5px)'; g.strokeStyle = 'rgba(255,252,230,.38)'; g.lineWidth = 15; g.lineCap = 'round'; g.beginPath(); g.moveTo(CX - w + 26, 640); g.lineTo(CX - w + 26, 300); g.quadraticCurveTo(CX - w + 30, 205, CX - 105, 168); g.stroke(); g.restore();
  g.strokeStyle = 'rgba(230,240,222,.3)'; g.lineWidth = 2; g.beginPath(); g.ellipse(CX, 752, w, 15, 0, 0, Math.PI); g.stroke();
}

const NTH = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];
const NOTE = ['', 'Couldn\u2019t wait.', 'You just missed it.', 'Same as before.', 'Asked after you.', 'Didn\u2019t want to disturb you.', 'Said it was no trouble.', 'Very quick, apparently.', 'Will be a while now.', 'Worth the wait, they say.'];
const nth = n => NTH[n] || n + 'th';

function slipPaper(g, i) {
  g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 12; g.shadowOffsetX = 5; g.shadowOffsetY = 7; g.fillStyle = i ? '#dba0a6' : '#f0b9bd'; g.fillRect(-135, -8, 270, 372); g.restore();
  g.fillStyle = lin(g, -135, 0, 135, 364, [0, 'rgba(255,245,225,.28)'], [1, 'rgba(90,20,40,.13)']); g.fillRect(-135, -8, 270, 372);
}
function slips(g, s) {
  const X = 795, Y = 215, pile = Math.min(s.fallen, 9);
  const pin = () => { g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 5; g.shadowOffsetX = 4; g.shadowOffsetY = 5; g.fillStyle = rad(g, X - 3, Y + 2, 1, 10, [0, '#fff1bd'], [.4, '#c69a3e'], [1, '#5d4212']); g.beginPath(); g.arc(X, Y + 6, 8, 0, 7); g.fill(); g.restore(); };
  if (!pile) return pin();
  for (let i = pile - 1; i > 0; i--) { g.save(); g.translate(X, Y); g.rotate(Math.sin(i * 2.7) * .10); slipPaper(g, i); g.restore(); }
  g.save(); g.translate(X, Y); g.rotate(.022); slipPaper(g, 0);
  const ink = '#6e1f35', pen = '#22305e', hand = '"Segoe Print","Bradley Hand","Noteworthy","Comic Sans MS",cursive';
  const print = (t, x, y, z = 13) => { g.fillStyle = ink; g.font = `${z}px "Gill Sans","Gill Sans MT","Trebuchet MS",sans-serif`; g.fillText(t, x, y); };
  const write = (t, x, y, z = 18) => { g.fillStyle = pen; g.font = `${z}px ${hand}`; g.fillText(t, x, y); };
  const rule = (x0, x1, y) => { g.strokeStyle = 'rgba(110,31,53,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); };
  g.textAlign = 'center'; g.fillStyle = ink; g.font = 'bold 20px "Gill Sans","Gill Sans MT","Trebuchet MS",sans-serif'; g.fillText('WHILE YOU WERE OUT', 0, 54); g.textAlign = 'left';
  const d = new Date(s.lastFall), date = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  print('Date', -115, 90); rule(-84, -8, 93); write(date, -78, 89, 16); print('Time', 2, 90); rule(34, 115, 93); write(time, 38, 89, 16);
  print('M', -115, 126); rule(-98, 115, 129); write('the ' + nth(s.fallen) + ' drop', -88, 124);
  const box = (x, y, t, on) => { g.strokeStyle = ink; g.lineWidth = 1.2; g.strokeRect(x, y - 11, 12, 12); print(t, x + 18, y, 12.5); if (on) { g.strokeStyle = pen; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x - 1, y - 12); g.lineTo(x + 14, y + 3); g.moveTo(x + 14, y - 14); g.lineTo(x, y + 3); g.stroke(); } };
  box(-115, 162, 'Telephoned'); box(-8, 162, 'Came to see you', true); box(-115, 189, 'Please call'); box(-8, 189, 'Will come again', true);
  print('Message', -115, 222); rule(-60, 115, 225); rule(-115, 115, 257); rule(-115, 115, 289); write(NOTE[Math.min(s.fallen, 9)], -112, 252, 17);
  print('Taken by', -115, 332); rule(-58, 115, 335);      // nobody
  g.restore(); pin();
}

function drawScene(g, s, p, t) {
  if (!room) paintRoom();
  g.drawImage(room, 0, 0);
  heap(g, s.fallen, t); drip(g, p); glassware(g); beaker(g); jar(g); slips(g, s);
}
