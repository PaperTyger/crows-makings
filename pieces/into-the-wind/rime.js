// Pure logic: twigs, fog droplets, ice. No DOM, so Node can run it too.
// Wind blows left to right. A droplet carried on it strikes the windward
// face of whatever it meets and freezes there, so the ice builds upwind.
(function (root) {
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function twigs(W, H, rand) {
    const segs = [];
    function grow(x, y, ang, len, w, depth) {
      const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
      segs.push({ x1: x, y1: y, x2, y2, w });
      if (depth <= 0) return;
      const kids = depth > 3 ? 2 : 1 + (rand() < 0.6 ? 1 : 0);
      for (let k = 0; k < kids; k++) {
        const turn = (rand() - 0.5) * 1.1 + (k === 0 ? 0.15 : -0.45);
        grow(x2, y2, ang + turn, len * (0.62 + rand() * 0.18), Math.max(0.6, w * 0.68), depth - 1);
      }
    }
    // three twigs reaching in from the lower and right edges
    grow(W * 0.62, H * 1.02, -Math.PI / 2 - 0.25, H * 0.26, 7, 6);
    grow(W * 1.02, H * 0.42, Math.PI + 0.12, W * 0.17, 5.5, 6);
    grow(W * 0.24, H * 1.02, -Math.PI / 2 + 0.2, H * 0.2, 5, 5);
    return segs;
  }

  // Grid world at 1/S of canvas resolution.
  function World(W, H, S, seed, wind) {
    this.W = W; this.H = H; this.S = S;
    this.gw = Math.floor(W / S); this.gh = Math.floor(H / S);
    this.rand = rng(seed);
    this.wind = wind;                  // 0 calm .. 1 gale
    this.stick = 0.3;                  // most droplets graze a twig and go on
    this.cells = new Uint8Array(this.gw * this.gh);   // 1 wood, 2 ice
    this.age = new Uint32Array(this.gw * this.gh);
    this.stuck = 0;
    this.segs = twigs(W, H, this.rand);
    for (const s of this.segs) this.rasterise(s);
    this.occ = [];
    for (let i = 0; i < this.cells.length; i++) if (this.cells[i]) this.occ.push(i);
    this.bbox();
  }
  World.prototype.rasterise = function (s) {
    const S = this.S, r = Math.max(0.5, s.w / 2 / S);
    const n = Math.ceil(Math.hypot(s.x2 - s.x1, s.y2 - s.y1) / S) + 1;
    for (let i = 0; i <= n; i++) {
      const cx = (s.x1 + (s.x2 - s.x1) * i / n) / S, cy = (s.y1 + (s.y2 - s.y1) * i / n) / S;
      for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++)
        for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
          if (dx * dx + dy * dy > r * r + 0.25) continue;
          const x = Math.round(cx + dx), y = Math.round(cy + dy);
          if (x >= 0 && y >= 0 && x < this.gw && y < this.gh) this.cells[y * this.gw + x] = 1;
        }
    }
  };
  World.prototype.bbox = function () {
    let x0 = this.gw, y0 = this.gh, x1 = 0, y1 = 0;
    for (let y = 0; y < this.gh; y++) for (let x = 0; x < this.gw; x++)
      if (this.cells[y * this.gw + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    this.bx0 = x0; this.by0 = y0; this.bx1 = x1; this.by1 = y1;
  };
  World.prototype.touching = function (x, y) {
    const g = this.gw, c = this.cells;
    return (x > 0 && c[y * g + x - 1]) || (x < g - 1 && c[y * g + x + 1]) ||
           (y > 0 && c[(y - 1) * g + x]) || (y < this.gh - 1 && c[(y + 1) * g + x]);
  };
  World.prototype.spawn = function () {
    const M = 14, r = this.rand;
    const x0 = Math.max(0, this.bx0 - M), x1 = Math.min(this.gw - 1, this.bx1 + M);
    const y0 = Math.max(0, this.by0 - M), y1 = Math.min(this.gh - 1, this.by1 + M);
    // Fog is everywhere in the air, between the twigs as much as beyond them.
    // Start each droplet near something it could reach: upwind of it in a wind,
    // anywhere round it in calm air.
    let x, y, tries = 0;
    do {
      const o = this.occ[Math.floor(r() * this.occ.length)];
      const ox = o % this.gw, oy = (o / this.gw) | 0;
      const a = r() * Math.PI * 2, d = 4 + r() * 22;
      x = Math.round(ox + Math.cos(a) * d * (1 - this.wind) - this.wind * (4 + r() * 110));
      y = Math.round(oy + Math.sin(a) * d * (1 - this.wind * 0.6));
      tries++;
    } while ((x < x0 || x > x1 || y < y0 || y > y1 || this.cells[y * this.gw + x]) && tries < 50);
    if (tries >= 50) { x = x0; y = y0; }
    this.wx = x; this.wy = y; this.life = 0;
    this.lx0 = Math.max(0, x0 - 6); this.lx1 = Math.min(this.gw - 1, x1 + 6);
    this.ly0 = Math.max(0, y0 - 6); this.ly1 = Math.min(this.gh - 1, y1 + 6);
  };
  // Run `steps` random-walk steps; returns droplets frozen.
  World.prototype.step = function (steps) {
    const r = this.rand, g = this.gw, drift = this.wind * 0.55;
    let frozen = 0;
    if (this.wx === undefined) this.spawn();
    for (let i = 0; i < steps; i++) {
      let x = this.wx, y = this.wy;
      if (r() < drift) x++;
      else { const d = Math.floor(r() * 4); if (d === 0) x++; else if (d === 1) x--; else if (d === 2) y++; else y--; }
      if (x < this.lx0 || x > this.lx1 || y < this.ly0 || y > this.ly1) { this.spawn(); continue; }
      if (++this.life > 3000) { this.spawn(); continue; }        // the droplet evaporates
      if (this.cells[y * g + x]) continue;                       // bumped wood or ice and didn't freeze
      this.wx = x; this.wy = y;
      const inside = x > 2 && y > 2 && x < g - 3 && y < this.gh - 3;
      if (inside && this.touching(x, y) && r() < this.stick) {
        this.cells[y * g + x] = 2; this.age[y * g + x] = ++this.stuck; frozen++;
        this.occ.push(y * g + x);
        if (x < this.bx0) this.bx0 = x; if (x > this.bx1) this.bx1 = x;
        if (y < this.by0) this.by0 = y; if (y > this.by1) this.by1 = y;
        this.spawn();
      }
    }
    return frozen;
  };
  // Where the ice sits relative to the wood: mean x offset of ice from its nearest wood, sign <0 = upwind.
  World.prototype.lean = function () {
    const g = this.gw; let sum = 0, n = 0;
    for (let y = 0; y < this.gh; y++) for (let x = 0; x < g; x++) {
      if (this.cells[y * g + x] !== 2) continue;
      for (let d = 1; d < 40; d++) {
        const L = x - d >= 0 && this.cells[y * g + x - d] === 1, R = x + d < g && this.cells[y * g + x + d] === 1;
        if (L && !R) { sum += d; n++; break; }      // wood is to the left: ice sits downwind of it
        if (R && !L) { sum -= d; n++; break; }      // wood to the right: ice sits upwind
        if (L && R) break;
      }
    }
    return n ? sum / n : 0;
  };

  root.Rime = { World, rng, twigs };
  if (typeof module !== 'undefined') module.exports = root.Rime;
})(typeof window !== 'undefined' ? window : globalThis);
