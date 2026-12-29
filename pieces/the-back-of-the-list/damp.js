// Water in paper. Diffusivity grows with how wet the paper already is, so a patch
// spreads with a definite edge instead of a haze, then dries from that edge inward.
function makeDamp(gw, gh, seed) {
  let s = seed >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const n = gw * gh, w = new Float32Array(n), nx = new Float32Array(n), stain = new Float32Array(n);
  // Paper isn't even: clumps of fibre drink at different speeds, and that's what makes the edge wander.
  const lump = cell => {
    const cw = Math.ceil(gw / cell) + 2, a = new Float32Array(cw * (Math.ceil(gh / cell) + 2)).map(rnd);
    return (i, j) => {
      const x = i / cell, y = j / cell, u = x | 0, v = y | 0, e = t => t * t * (3 - 2 * t), fx = e(x - u), fy = e(y - v), k = v * cw + u;
      return (a[k] * (1 - fx) + a[k + 1] * fx) * (1 - fy) + (a[k + cw] * (1 - fx) + a[k + cw + 1] * fx) * fy;
    };
  };
  const big = lump(11), mid = lump(5), fibre = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const i = k % gw, j = k / gw | 0, v = 0.55 * big(i, j) + 0.33 * mid(i, j) + 0.12 * rnd();
    fibre[k] = Math.max(0.03, Math.min(1, (v - 0.26) * 2.3));
  }
  const EVAP = 0.00022;
  function drop(x, y, r, depth) {
    for (let j = Math.max(1, y - r | 0); j < Math.min(gh - 1, y + r + 1); j++)
      for (let i = Math.max(1, x - r | 0); i < Math.min(gw - 1, x + r + 1); i++)
        if ((i - x) ** 2 + (j - y) ** 2 <= r * r) w[j * gw + i] += depth;
  }
  function flow(a, b) {
    const m = (w[a] + w[b]) / 2;
    if (m < 0.02) return;
    const q = Math.min(0.23, 0.8 * m * m) * Math.min(fibre[a], fibre[b]) * (w[a] - w[b]);
    nx[a] -= q; nx[b] += q;
  }
  function step(evap = EVAP) {
    nx.set(w);
    for (let j = 1; j < gh - 1; j++) for (let i = 1; i < gw - 1; i++) {
      const k = j * gw + i;
      if (i < gw - 2) flow(k, k + 1);
      if (j < gh - 2) flow(k, k + gw);
    }
    for (let k = 0; k < n; k++) {
      if (nx[k] <= 0) { w[k] = 0; continue; }
      const was = nx[k];
      w[k] = Math.max(0, was - evap);
      if (evap && was < 0.12 && stain[k] < 1) stain[k] += 0.0009;  // what the water carried, left at the edge
    }
  }
  const clear = k => { const t = Math.min(1, Math.max(0, (w[k] - 0.03) / 0.13)); return t * t * (3 - 2 * t); };
  const total = () => w.reduce((a, b) => a + b, 0);
  const area = () => { let c = 0; for (let k = 0; k < n; k++) if (clear(k) > 0.5) c++; return c; };
  return { gw, gh, w, stain, drop, step, clear, total, area, rnd };
}
if (typeof module !== "undefined") module.exports = { makeDamp };
