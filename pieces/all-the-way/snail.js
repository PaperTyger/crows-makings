// All the way still to go — pure logic, no DOM. Node-testable.
// Scale: the snail is 1/20 of the plate. A garden snail does ~1 mm/s over a
// ~25 mm body, so one body length takes ~25 s and the crossing ~8 minutes.
(function (root) {
  const W = 1800, H = 300;
  const SNAIL_LEN = W / 20;              // 90 px
  const BODY_PER_SEC = 1 / 25;           // body lengths per second, true scale
  const PX_PER_SEC = SNAIL_LEN * BODY_PER_SEC;  // 3.6 px/s
  const DRY_SEC = 180;                   // wet glint gone after ~3 min
  const START_X = 330;                   // just past the cluster

  function rng(seed) {                   // mulberry32
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // A snail's speed pulses with its muscle waves; the heading wanders a little.
  // simT = seconds of snail time since setting out.
  function snailState(simT, seed) {
    const r = rng(seed);
    const p1 = r() * 6.28, p2 = r() * 6.28, yBase = H * (0.48 + (r() - 0.5) * 0.12);
    const x = START_X + PX_PER_SEC * simT + 1.4 * Math.sin(simT * 0.9 + p1);
    const y = yBase + 9 * Math.sin(simT / 47 + p2) + 4 * Math.sin(simT / 13 + p1);
    const stretch = 1 + 0.06 * Math.sin(simT * 0.9 + p1);   // body lengthens as it pulses
    return { x, y, stretch };
  }

  // Wet trail glints; drying leaves a faint matte mark that never quite goes.
  function trailAlpha(ageSec) {
    if (ageSec < 0) return 0;
    const wet = Math.exp(-ageSec / (DRY_SEC / 3));
    return 0.07 + 0.78 * wet;
  }

  // Seconds of snail time until the shell has fully left the plate.
  function crossingSec() { return (W - START_X + SNAIL_LEN) / PX_PER_SEC; }

  const api = { W, H, SNAIL_LEN, PX_PER_SEC, DRY_SEC, START_X, rng, snailState, trailAlpha, crossingSec };
  if (typeof module !== 'undefined') module.exports = api; else root.Snail = api;
})(this);
