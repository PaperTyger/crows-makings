// Into the wind. Drawing and controls; the physics lives in rime.js.
(function () {
  const cv = document.getElementById('air'), ctx = cv.getContext('2d');
  const slider = document.getElementById('wind');
  const W = cv.width, H = cv.height, S = 2, TARGET = 14000;
  const ice = document.createElement('canvas');
  let world, seed = 1209, img;

  function reset() {
    world = new Rime.World(W, H, S, seed, slider.value / 100);
    ice.width = world.gw; ice.height = world.gh;
    img = ice.getContext('2d').createImageData(world.gw, world.gh);
  }

  function paintIce() {
    const d = img.data, c = world.cells, a = world.age, n = Math.max(1, world.stuck);
    for (let i = 0; i < c.length; i++) {
      if (c[i] !== 2) continue;
      const t = a[i] / n;                       // 0 first frozen .. 1 newest
      d[i * 4] = 222 - t * 30; d[i * 4 + 1] = 232 - t * 18; d[i * 4 + 2] = 240;
      d[i * 4 + 3] = 235 - t * 95;
    }
    ice.getContext('2d').putImageData(img, 0, 0);
  }

  function draw() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2a333d'); g.addColorStop(1, '#3d4650');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.lineCap = 'round'; ctx.strokeStyle = '#141110';
    for (const s of world.segs) {
      ctx.lineWidth = s.w; ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
    }
    paintIce();
    ctx.imageSmoothingEnabled = true;
    ctx.save(); ctx.globalAlpha = 0.45; ctx.filter = 'blur(4px)'; ctx.drawImage(ice, 0, 0, W, H); ctx.restore();
    ctx.drawImage(ice, 0, 0, W, H);
  }

  function frame() {
    if (world.stuck < TARGET) world.step(250000);
    draw();
    requestAnimationFrame(frame);
  }

  slider.addEventListener('input', reset);
  cv.addEventListener('click', () => { seed = (seed * 1103515245 + 12345) >>> 0; reset(); });
  window.__rime = { get world() { return world; }, reset, draw, step: n => world.step(n) };
  reset(); frame();
})();
