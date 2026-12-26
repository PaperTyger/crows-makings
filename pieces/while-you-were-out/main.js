// While You Were Out — Murmur, 2026-12-25.
const KEY = 'while-you-were-out', cv = document.getElementById('c'), g = cv.getContext('2d');
const line = document.getElementById('line'), again = document.getElementById('again');
let s, cameBack = -1e9;                       // when you last walked in on a fresh fall

function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }

function walkIn() {
  const r = Pitch.away(s, Date.now());
  s = r.state;
  if (r.missed) cameBack = performance.now();
  save(); say(); frame();
}
function say() {
  line.textContent = s.fallen ? 'It won\u2019t do it while you\u2019re watching.'
                              : 'Nothing will happen while you watch. Go and get yourself a drink.';
  again.hidden = !s.fallen;
}
function frame() {
  const t = (performance.now() - cameBack) / 1000;
  drawScene(g, s, Pitch.ripeness(s), t);
  if (t < 7 && !document.hidden) requestAnimationFrame(frame);
}
again.onclick = () => { s = Pitch.fresh(Date.now()); cameBack = -1e9; save(); say(); frame(); };
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { s = Pitch.watched(s, Date.now()); save(); } else walkIn();
});
// while you look, only the time you were last seen moves; closing the page is leaving
setInterval(() => { if (!document.hidden) { s = Pitch.watched(s, Date.now()); save(); } }, 1000);

s = load() || Pitch.fresh(Date.now());
walkIn();
