// The snuff: a heap in a flat bottle. h[i] is depth at column i. No drawing here.
const Snuff = (() => {
  const N = 97, X0 = 262, X1 = 638, FLOOR = 1034, FULL = 440, DX = (X1 - X0) / (N - 1);
  const REPOSE = 0.5;                        // steepest slope snuff will hold; less once the bottle is knocked
  const make = () => ({ h: Float64Array.from({ length: N }, () => FLOOR - FULL) });
  const depthAt = (s, x) => {
    const t = Math.min(N - 1.001, Math.max(0, (x - X0) / DX)), i = Math.floor(t), f = t - i;
    return s.h[i] * (1 - f) + s.h[i + 1] * f;
  };
  const surfaceY = (s, x) => FLOOR - depthAt(s, x);
  const total = s => s.h.reduce((a, b) => a + b, 0) * DX;
  // take up to `amount` (area) from round x; returns what the spoon really got
  function pinch(s, x, amount) {
    let got = 0;
    for (let pass = 0; pass < 6 && got < amount - 1e-6; pass++) {
      const w = [], want = amount - got; let sum = 0;
      for (let i = 0; i < N; i++) { const d = (X0 + i * DX - x) / 24, g = s.h[i] > 0 ? Math.exp(-d * d) : 0; w.push(g); sum += g; }
      if (sum < 1e-3) break;
      for (let i = 0; i < N; i++) { const t = Math.min(s.h[i], want * w[i] / sum / DX); s.h[i] -= t; got += t * DX; }
    }
    return got;
  }
  // slopes steeper than the angle of repose slide; nothing is lost
  function slump(s, rounds, repose = REPOSE) {
    for (let r = 0; r < rounds; r++) for (let i = 0; i < N - 1; i++) {
      const d = s.h[i] - s.h[i + 1], over = Math.abs(d) - repose * DX;
      if (over > 0) { const m = Math.sign(d) * over * 0.25; s.h[i] -= m; s.h[i + 1] += m; }
    }
  }
  return { N, X0, X1, DX, FLOOR, FULL, make, depthAt, surfaceY, total, pinch, slump };
})();
if (typeof module !== 'undefined') module.exports = Snuff;
