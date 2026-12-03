// The whole time. White damask: the words have no ink. Inside them the threads
// run across; outside, they run down. A thread is bright when the light comes
// from its side and dull when the light runs along it. Move the pointer to move
// the light; left alone, it walks.
const cv = document.getElementById('cloth'), ctx = cv.getContext('2d');
const W = cv.width, H = cv.height;
const inWord = new Uint8Array(W * H), tone = new Float32Array(W * H), sway = new Float32Array(W * H);
const img = ctx.createImageData(W, H);
let theta = 0.35, held = null;

function build() {
  const o = document.createElement('canvas'); o.width = W; o.height = H;
  const g = o.getContext('2d'); g.fillStyle = '#fff'; g.textAlign = 'center';
  const lines = [['here', 190, 300], ['the', 190, 480], ['whole', 190, 660], ['time', 190, 840]];
  for (const [s, size, y] of lines) { g.font = `${size}px Garamond, Georgia, serif`; g.fillText(s, W / 2, y - 20); }
  const d = g.getImageData(0, 0, W, H).data;
  let seed = 1675; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const col = Array.from({ length: W }, () => (rnd() - .5) * 6), row = Array.from({ length: H }, () => (rnd() - .5) * 6);
  const prof = [-3, 0, 3, 0];                      // one thread, seen across
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    inWord[i] = d[i * 4 + 3] > 127 ? 1 : 0;
    tone[i] = inWord[i] ? prof[y & 3] + row[y] + col[x] * .3 : prof[x & 3] + col[x] + row[y] * .3;
    sway[i] = .22 * Math.sin(x / 170 + y / 310) + .16 * Math.sin(y / 140 - x / 420); // cloth isn't flat
  }
}

// sheen of a thread lit at angle a to its own direction
const sheen = a => { const s = Math.sin(a); return s * s; };

function render() {
  const p = img.data, lut = new Float32Array(1024);
  for (let k = 0; k < 1024; k++) lut[k] = sheen(k / 1024 * Math.PI);
  const at = a => { a %= Math.PI; if (a < 0) a += Math.PI; return lut[(a / Math.PI * 1024) & 1023]; };
  for (let i = 0; i < W * H; i++) {
    const a = theta + sway[i];
    const v = 208 + 34 * at(inWord[i] ? a : a + Math.PI / 2) + tone[i];
    const j = i * 4; p[j] = v; p[j + 1] = v - 1; p[j + 2] = v - 5; p[j + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

cv.addEventListener('pointermove', e => {
  const r = cv.getBoundingClientRect(); held = performance.now();
  theta = (e.clientX - r.left) / r.width * Math.PI / 2;
});
let last = 0;
function tick(t) {
  if (t - last > 40) {
    if (!held || t - held > 4000) theta += (t - last > 500 ? 40 : t - last) * 0.00016;
    last = t; render();
  }
  requestAnimationFrame(tick);
}
build(); render(); requestAnimationFrame(tick);

// mean brightness in the words minus mean outside them
window.contrast = () => { let a = 0, n = 0, b = 0, m = 0; for (let i = 0; i < W * H; i++) { const v = img.data[i * 4]; if (inWord[i]) { a += v; n++; } else { b += v; m++; } } return a / n - b / m; };
window.setTheta = v => { theta = v; held = performance.now() + 1e7; render(); };
