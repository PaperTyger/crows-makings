const W = 900, H = 1200, C = 4;
const SOFT = { willReadFrequently: true };   // drawn on the CPU: faster than a missing graphics card
const cv = document.getElementById("c"), g = cv.getContext("2d", SOFT);
const damp = makeDamp(W / C, H / C, (Date.now() & 0xffffff) | 1);
const layer = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const mask = layer(damp.gw, damp.gh), mg = mask.getContext("2d", SOFT), md = mg.createImageData(damp.gw, damp.gh);
const mark = layer(damp.gw, damp.gh), kg = mark.getContext("2d", SOFT), kd = kg.createImageData(damp.gw, damp.gh);
const tone = layer(damp.gw, damp.gh), tg = tone.getContext("2d", SOFT), td = tg.createImageData(damp.gw, damp.gh);
const wet = layer(W, H), wg = wet.getContext("2d", SOFT);
const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = s; });

function rain(x, y) {
  const big = 0.8 + 0.45 * damp.rnd();
  damp.drop(x, y, 11 * big, 3.2);
  for (let i = 0; i < 3; i++) {                       // a drop breaks when it lands
    const a = damp.rnd() * 6.283, d = 22 + 18 * damp.rnd();
    damp.drop(x + d * Math.cos(a), y + d * Math.sin(a), 1.2 + 1.4 * damp.rnd(), 1.6);
  }
}
function draw(art) {
  for (let k = 0; k < damp.w.length; k++) {
    md.data[k * 4 + 3] = 255 * damp.clear(k);
    td.data[k * 4] = 92; td.data[k * 4 + 1] = 84; td.data[k * 4 + 2] = 58;
    td.data[k * 4 + 3] = damp.clear(k) * (44 + 46 * Math.min(1, damp.w[k] / 0.8));   // wetter is darker
    kd.data[k * 4] = 120; kd.data[k * 4 + 1] = 92; kd.data[k * 4 + 2] = 52;
    kd.data[k * 4 + 3] = 34 * Math.min(1, damp.stain[k]);
  }
  mg.putImageData(md, 0, 0); tg.putImageData(td, 0, 0); kg.putImageData(kd, 0, 0);
  g.drawImage(art.paper, 0, 0);
  g.drawImage(mark, 0, 0, W, H);
  g.globalAlpha = 0.012; g.drawImage(art.back, 0, 0); g.globalAlpha = 1;
  g.drawImage(tone, 0, 0, W, H);
  wg.globalCompositeOperation = "copy"; wg.drawImage(mask, 0, 0, W, H);
  wg.globalCompositeOperation = "source-in"; wg.drawImage(art.back, 0, 0);
  g.globalAlpha = 0.82; g.drawImage(wet, 0, 0); g.globalAlpha = 1;
  g.drawImage(art.front, 0, 0);
}
cv.addEventListener("pointerdown", e => {
  const b = cv.getBoundingClientRect();
  rain((e.clientX - b.left) / b.width * damp.gw, (e.clientY - b.top) / b.height * damp.gh);
});
Promise.all(["paper.png", "front.png", "back.png"].map(load)).then(([paper, front, back]) => {
  const flat = i => { const l = layer(W, H); l.getContext("2d", SOFT).drawImage(i, 0, 0); return l; };
  const art = { paper: flat(paper), front: flat(front), back: flat(back) };
  let last = 0, shown = -1, owed = 0, next = 1.6, t = 0;
  function tick(now) {
    const dt = Math.min(0.3, (now - last) / 1000 || 0); last = now; t += dt; owed += dt * 110;
    if (t > next) { rain(22 + damp.rnd() * (damp.gw - 44), 22 + damp.rnd() * (damp.gh - 60)); next = t + 3.5 + 5 * damp.rnd(); }
    while (owed >= 1) { damp.step(); owed--; }
    if (now - shown > 48) { draw(art); shown = now; }          // damp is slow; 20 looks a second is plenty
    requestAnimationFrame(tick);
  }
  window.piece = { damp, rain, draw: () => draw(art) };
  requestAnimationFrame(tick);
});
