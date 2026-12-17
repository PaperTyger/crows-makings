// All the way still to go — drawing and wiring. Logic lives in snail.js.
(function () {
  const S = window.Snail, W = S.W, H = S.H;
  const cv = document.getElementById('plate'), g = cv.getContext('2d');
  const speedEl = document.getElementById('speed');
  let seed = (Date.now() & 0xffff) | 1, simT = 0, trail = [], lastReal = null, ground = null, cluster = null;

  function bakeGround(r) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), img = x.createImageData(W, H), d = img.data;
    const ph = [r() * 6, r() * 6, r() * 6, r() * 6];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      // a thin cuprite skin is never quite even: slow drifts of blue and brown
      const n = Math.sin(i / 173 + ph[0]) * Math.sin(j / 61 + ph[1]) + 0.6 * Math.sin((i + j) / 97 + ph[2]) + 0.35 * Math.sin(i / 29 - j / 41 + ph[3]);
      const grain = (r() - 0.5) * 3;
      const k = (j * W + i) * 4;
      d[k] = 22 + n * 2.2 + grain; d[k + 1] = 25 + n * 2.6 + grain; d[k + 2] = 34 + n * 4 + grain; d[k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    x.strokeStyle = 'rgba(150,160,180,0.16)'; x.lineWidth = 2; x.strokeRect(5, 5, W - 10, H - 10);  // the plate's worn edge
    return c;
  }

  function bakeCluster(r) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.lineCap = 'round';
    const stems = [];
    for (let s = 0; s < 4; s++) {   // stems sweep rightward from the left end, then stop
      const y0 = H * (0.25 + 0.5 * r()), len = 160 + 120 * r(), bend = (r() - 0.5) * 90;
      stems.push({ y0, len, bend });
      x.strokeStyle = '#07080b'; x.lineWidth = 3;
      x.beginPath(); x.moveTo(30, y0); x.quadraticCurveTo(30 + len / 2, y0 + bend, 30 + len, y0 + bend * 0.4); x.stroke();
    }
    for (let l = 0; l < 7 + stems.length; l++) {    // leaves: black relief catching a cool edge-light; the last ones cap each stem's tip
      const st = stems[l % stems.length], t = l >= 7 ? 1 : 0.3 + 0.65 * r();
      const lx = 30 + st.len * t, ly = st.y0 + st.bend * t * (1.2 - t) * 1.6, rr = 22 + 26 * r(), a = (r() - 0.5) * 2.4;
      x.save(); x.translate(lx, ly); x.rotate(a);
      x.beginPath(); x.moveTo(-rr, 0); x.bezierCurveTo(-rr * 0.4, -rr * 0.9, rr * 0.6, -rr * 0.7, rr, 0); x.bezierCurveTo(rr * 0.5, rr * 0.75, -rr * 0.45, rr * 0.8, -rr, 0);
      x.fillStyle = '#050608'; x.fill(); x.strokeStyle = 'rgba(120,135,160,0.35)'; x.lineWidth = 1.5; x.stroke();
      x.strokeStyle = 'rgba(90,100,120,0.3)'; x.beginPath(); x.moveTo(-rr * 0.9, 0); x.lineTo(rr * 0.9, 0); x.stroke();
      x.restore();
    }
    for (let f = 0; f < 9; f++) {    // small gold flowers, crowded in among the leaves
      const fx = 60 + 220 * r() * r(), fy = H * (0.2 + 0.6 * r()), pr = 3.5 + 3.5 * r();
      for (let p = 0; p < 5; p++) {
        const a = p * 1.2566 + f;
        const gr = x.createRadialGradient(fx + Math.cos(a) * pr, fy + Math.sin(a) * pr, 0, fx + Math.cos(a) * pr, fy + Math.sin(a) * pr, pr);
        gr.addColorStop(0, '#f3d98a'); gr.addColorStop(1, '#a87a22');
        x.fillStyle = gr; x.beginPath(); x.arc(fx + Math.cos(a) * pr, fy + Math.sin(a) * pr, pr * 0.85, 0, 6.283); x.fill();
      }
      x.fillStyle = '#6b4a12'; x.beginPath(); x.arc(fx, fy, pr * 0.45, 0, 6.283); x.fill();
    }
    return c;
  }

  function drawSnail(s) {
    const L = S.SNAIL_LEN * s.stretch, sh = S.SNAIL_LEN * 0.27;
    g.save(); g.translate(s.x, s.y);
    // foot and body, pale grey, low against the plate
    g.fillStyle = '#8d939c';
    g.beginPath(); g.moveTo(-L * 0.5, 6);
    g.quadraticCurveTo(-L * 0.1, 10, L * 0.42, 6); g.quadraticCurveTo(L * 0.52, 2, L * 0.46, -6);
    g.quadraticCurveTo(L * 0.3, -11, L * 0.12, -6); g.lineTo(-L * 0.5, 2); g.closePath(); g.fill();
    // eye stalks, leaning forward
    g.strokeStyle = '#8d939c'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(L * 0.4, -6); g.lineTo(L * 0.52, -19); g.moveTo(L * 0.36, -6); g.lineTo(L * 0.43, -21); g.stroke();
    g.fillStyle = '#3a3e44'; g.beginPath(); g.arc(L * 0.52, -19, 2, 0, 6.283); g.arc(L * 0.43, -21, 2, 0, 6.283); g.fill();
    // shell: silver, a spiral cut into it
    const cx = -L * 0.08, cy = -sh * 0.75;
    const gr = g.createRadialGradient(cx - sh * 0.3, cy - sh * 0.4, 2, cx, cy, sh * 1.1);
    gr.addColorStop(0, '#e9edf2'); gr.addColorStop(0.6, '#a7aeb8'); gr.addColorStop(1, '#5f6670');
    g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, sh * 1.05, sh * 0.95, 0, 0, 6.283); g.fill();
    g.strokeStyle = 'rgba(40,44,52,0.7)'; g.lineWidth = 1.6; g.beginPath();
    for (let a = 0; a < 14; a += 0.08) { const rr = sh * 0.95 * Math.exp(-a * 0.17); const px = cx + Math.cos(a + 0.6) * rr, py = cy + Math.sin(a + 0.6) * rr * 0.92; a ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.stroke(); g.restore();
  }

  function drawTrail() {
    g.lineCap = 'butt'; g.lineWidth = 7;   // round caps overlap and double the alpha into beads
    for (let i = 1; i < trail.length; i++) {
      const p = trail[i - 1], q = trail[i], a = S.trailAlpha(simT - q.t);
      g.strokeStyle = `rgba(205,214,226,${a.toFixed(3)})`;
      g.beginPath(); g.moveTo(p.x, p.y + 7); g.lineTo(q.x, q.y + 7); g.stroke();
    }
  }

  function reset() {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff | 1;
    const r = S.rng(seed); ground = bakeGround(r); cluster = bakeCluster(r);
    simT = 0; trail = [];
  }

  function frame(now) {
    const dt = lastReal === null ? 0 : Math.min(0.25, (now - lastReal) / 1000);
    lastReal = now; step(dt * Number(speedEl.value)); requestAnimationFrame(frame);
  }

  function step(simDt) {
    simT += simDt;
    const s = S.snailState(simT, seed);
    if (s.x < W + S.SNAIL_LEN && (!trail.length || simT - trail[trail.length - 1].t > 0.5)) trail.push({ x: s.x - S.SNAIL_LEN * 0.45, y: s.y, t: simT });
    if (simT > S.crossingSec() + S.DRY_SEC * 1.5) reset();
    g.drawImage(ground, 0, 0); drawTrail(); g.drawImage(cluster, 0, 0); drawSnail(S.snailState(simT, seed));
  }

  window.__allTheWay = { step, get simT() { return simT; }, set simT(v) { simT = v; }, get trail() { return trail; }, canvas: cv };
  reset(); requestAnimationFrame(frame);
})();
