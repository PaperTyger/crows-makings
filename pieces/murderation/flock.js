/* flock.js: how the crows fly. No drawing in here, so Node can test it (test-flock.js).
 *
 * Units are metres and seconds at real crow size. Camera stands at the origin looking down -z.
 *
 * What is measured and what is mine:
 *   flap 2.2/s level, 2.7/s climbing  - American crow, Condor 50(4) flight rates
 *   cruise ~12 m/s                    - 12.7 m/s, three crows (secondhand compilation)
 *   wingspan 0.92 m                   - published range 0.85 to 1.00
 *   neighbours by COUNT (seven)       - jackdaws in transit use topological rules (Ling et al. 2019);
 *                                       seven is the usual starling figure, not a crow measurement
 *   every steering weight             - mine, tuned by eye
 *
 * A `world` may be passed in (somewhere with walls): { sdf(x,y,z) -> metres to nearest surface,
 * route(px,py,pz, gx,gy,gz, out) -> next waypoint }. Without one it is open sky over a field.
 *
 * Somewhere to land: world.perches = [{ pts: [[x,y,z], ...], out: [x,z], wire: true }, ...]
 *   pts   the line their feet stand on, two points or more (a wire, a shelf edge, a curtain rod)
 *   out   which way is open, for a ledge against a wall. Leave it off where they can come from either side.
 *   wire  thin, so the tail hangs down behind
 * They take the high ones first. flock.drop(x, z) puts a peanut on the floor: the only reason they go down there.
 * flock.startle(x, y, z, reach) sends them up. world.floor is the floor's height, 0 if not given.
 */
(function (root) {
  'use strict';

  const FLY = 0, LAND = 1, SIT = 2;
  const STAND = 0.17, ROOM = 0.36;          // body centre above the feet; elbow room along a perch
  const K = 7, STRANDS = 7, G = 9.8;
  const TAU = Math.PI * 2;

  // The story, in seconds. Each bird leaves the cloud at its own moment, so it unravels.
  const T = { breakAt: 16, strandGap: 2.4, lag: 9, wheelEnd: 84, cloudAgain: 100, cycle: 120 };

  // The cloud is seven overlapping lobes: [x, y, z, radius x, y, z]
  const LOBES = [
    [-78, 2, 8, 48, 17, 34], [-38, 14, -8, 46, 24, 36], [4, 22, 4, 50, 28, 38],
    [44, 12, -6, 46, 22, 36], [84, 0, 6, 44, 15, 32], [-14, -4, 14, 60, 14, 34], [34, -5, 12, 54, 12, 32],
  ];

  // Each strand's way past the camera: [x, y, z] waypoints after the cloud.
  function strandPath(k) {
    const side = k % 2 ? 1 : -1, j = Math.floor(k / 2);
    const nearX = side * (1.6 + j * 2.6), nearY = 3.2 + ((k * 3) % 5) * 1.5;
    const L = LOBES[k];
    return [
      [L[0], 92 + L[1], -345 + L[2]],
      [L[0] * 0.75 + side * 14, 78 - j * 8, -245],
      [side * (30 - j * 9), 30 + j * 5, -120],
      [nearX * 2.2, nearY + 5, -38],
      [nearX, nearY, -3],
      [side * (10 + j * 4), 11 + j * 4, 42],
      [side * (62 + j * 9), 44 + j * 6, 62],
      [side * (112 + j * 6), 72, -6],
      [side * 84, 88, -96],
      [side * 20, 84, -150],
    ];
  }

  function bakePath(pts, step) {          // Catmull-Rom resampled to even spacing
    const raw = [];
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[Math.max(0, s - 1)], b = pts[s], c = pts[s + 1], d = pts[Math.min(pts.length - 1, s + 2)];
      for (let q = 0; q < 40; q++) {
        const t = q / 40, t2 = t * t, t3 = t2 * t;
        raw.push([0, 1, 2].map(i => 0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t2
          + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t3)));
      }
    }
    raw.push(pts[pts.length - 1]);
    const out = [raw[0]]; let need = step;
    for (let i = 1; i < raw.length; i++) {
      let a = raw[i - 1]; const b = raw[i];
      let d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      while (d >= need) {
        const f = need / d; a = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
        out.push(a); d -= need; need = step;
      }
      need -= d;
    }
    return out;
  }

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  class Flock {
    constructor(opt = {}) {
      const n = this.n = opt.n || 7000;
      this.world = opt.world || null;
      this.goal = opt.goal || null;        // (i, t, out) override for test worlds
      this.camera = opt.camera === undefined ? [0, 1.7, 0] : opt.camera;
      this.cruise = opt.cruise || 12;
      const r = this.rand = rng(opt.seed || 20261223);
      const gauss = () => (r() + r() + r() + r() - 2) * 1.0;
      this.P = new Float32Array(3 * n); this.V = new Float32Array(3 * n); this.U = new Float32Array(3 * n);
      this.phase = new Float32Array(n); this.amp = new Float32Array(n); this.crisp = new Float32Array(n);
      this.strand = new Uint8Array(n); this.leave = new Float32Array(n);
      this.off = new Float32Array(3 * n); this.home = new Float32Array(4 * n); this.quirk = new Float32Array(n);
      this.nb = new Int32Array(K * n).fill(-1);
      this.paths = []; for (let k = 0; k < STRANDS; k++) this.paths.push(bakePath(strandPath(k), 2));
      for (let i = 0; i < n; i++) {
        const k = this.strand[i] = Math.floor(r() * STRANDS), L = LOBES[k];
        this.leave[i] = T.breakAt + k * T.strandGap + r() * T.lag;
        this.off[3 * i] = gauss() * 6.5; this.off[3 * i + 1] = gauss() * 3.6; this.off[3 * i + 2] = gauss() * 6;
        // home: orbit angle, radius fraction, height fraction, direction
        this.home[4 * i] = r() * TAU; this.home[4 * i + 1] = Math.sqrt(r()) * 0.85 + 0.15;
        this.home[4 * i + 2] = (r() * 2 - 1); this.home[4 * i + 3] = r() < 0.5 ? -1 : 1;
        this.quirk[i] = r();
        const g = [0, 0, 0]; this._cloudGoal(i, 0, g);
        for (let c = 0; c < 3; c++) this.P[3 * i + c] = g[c] + gauss() * 3;
        const a = r() * TAU; this.V[3 * i] = Math.cos(a) * 11; this.V[3 * i + 2] = Math.sin(a) * 11;
        this.U[3 * i + 1] = 1; this.phase[i] = r() * TAU; this.amp[i] = 0.5;
      }
      this.t = 0; this.frame = 0;
      this.cell = opt.cell || 5; this.bits = 15; this.size = 1 << this.bits;
      this.start = new Int32Array(this.size + 1); this.order = new Int32Array(n); this.key = new Int32Array(n);
      this.g = [0, 0, 0]; this.g2 = [0, 0, 0];
      this._perchSetup(opt);
    }

    // ---- perching ----
    _perchSetup(opt) {
      const n = this.n, f = (k = 1, v = 0) => new Float32Array(k * n).fill(v), r = this.r2 = rng((opt.seed || 20261223) + 7);
      this.mode = new Uint8Array(n); this.F = new Float32Array(this.V);            // F: the way the body points
      this.fold = f(); this.rear = f(); this.gear = f(); this.look = f(); this.lookTo = f();   // wings shut, body tipped up, legs down, head turned
      this.free = f(1, 1); this.slow = f(1, 7);                                    // how much it is in open air; slowest it may fly
      this.ledge = new Int32Array(n).fill(-1); this.spot = f(); this.face = f(2);
      this.nut = new Int32Array(n).fill(-1); this.since = f(); this.until = f(); this.alarm = f(1, Infinity);
      this.stay = opt.stay || [25, 100]; this.roam = opt.roam || [8, 30]; this.nuts = []; this.eaten = 0;
      this.floor = (this.world && this.world.floor) || 0; this._tp = [0, 0, 0, 0, 0];
      this.ledges = ((this.world && this.world.perches) || []).map(p => {
        const at = [0]; let y = 0;
        for (let q = 1; q < p.pts.length; q++) at.push(at[q - 1] + Math.hypot(...[0, 1, 2].map(c => p.pts[q][c] - p.pts[q - 1][c])));
        for (const a of p.pts) y += a[1] / p.pts.length;
        const len = at[at.length - 1];
        return { pts: p.pts, at, len, y, out: p.out || null, wire: !!p.wire, cap: Math.max(1, Math.floor(len / ROOM * 0.8)), birds: [] };
      });
      for (let i = 0; i < n; i++) this.until[i] = r() * this.roam[1];
    }
    _between(a) { return a[0] + this.r2() * (a[1] - a[0]); }
    _along(L, s, out) {                       // point on a perch, and its direction on the flat
      let q = 1; while (q < L.at.length - 1 && L.at[q] < s) q++;
      const a = L.pts[q - 1], b = L.pts[q], w = L.at[q] - L.at[q - 1] || 1, f = (s - L.at[q - 1]) / w;
      out[0] = a[0] + (b[0] - a[0]) * f; out[1] = a[1] + (b[1] - a[1]) * f + STAND; out[2] = a[2] + (b[2] - a[2]) * f;
      const h = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; out[3] = (b[0] - a[0]) / h; out[4] = (b[2] - a[2]) / h; return out;
    }
    _target(i, out) {
      if (this.nut[i] < 0) return this._along(this.ledges[this.ledge[i]], this.spot[i], out);
      const t = this.nuts[this.nut[i]], f = this.face; out[0] = t.x - f[2 * i] * 0.22; out[1] = this.floor + STAND; out[2] = t.z - f[2 * i + 1] * 0.22; return out;
    }
    _release(i) {
      if (this.ledge[i] >= 0) { const b = this.ledges[this.ledge[i]].birds; b.splice(b.indexOf(i), 1); this.ledge[i] = -1; }
      if (this.nut[i] >= 0) { const t = this.nuts[this.nut[i]]; if (t.taker === i) t.taker = -1; this.nut[i] = -1; }
    }
    // Claim a place: high first, then near, then not crowded; and beside somebody, but not touching.
    settle(i) {
      const { P, r2 } = this, o = 3 * i; let best = -1, bs = -1e9;
      for (let k = 0; k < this.ledges.length; k++) {
        const L = this.ledges[k]; if (L.birds.length >= L.cap) continue;
        const m = L.pts[L.pts.length >> 1], d = Math.hypot(m[0] - P[o], m[2] - P[o + 2]);
        const s = L.y * 1.5 - d * 0.05 - 2.5 * L.birds.length / L.cap + r2() * 2; if (s > bs) { bs = s; best = k; }
      }
      if (best < 0) return false;
      const L = this.ledges[best], b = L.birds; let at = 0, as = -1e9;
      for (let q = 0; q < 7; q++) {
        const s = 0.1 + r2() * Math.max(0, L.len - 0.2); let gap = 9; for (const j of b) gap = Math.min(gap, Math.abs(this.spot[j] - s));
        const v = (gap < ROOM ? (gap - ROOM) * 8 : -Math.min(gap - ROOM, 3) * 0.5) + r2() * 1.2; if (v > as) { as = v; at = s; }
      }
      this._release(i); this.spot[i] = at; b.push(i); this.ledge[i] = best;
      const w = this._along(L, at, this._tp); let fx, fz;                  // look out from a wall, or across a wire, mostly the same way
      if (L.out) { fx = L.out[0]; fz = L.out[1]; } else { const s = r2() < 0.85 ? 1 : -1; fx = -w[4] * s; fz = w[3] * s; }
      const a = (r2() - 0.5) * 0.7, c = Math.cos(a), e = Math.sin(a); this.face[2 * i] = fx * c - fz * e; this.face[2 * i + 1] = fx * e + fz * c;
      this.mode[i] = LAND; this.since[i] = this.t; return true;
    }
    // Leave the perch: a jump first, then wings. (dx, dz) is the way it would like to go.
    launch(i, dx, dz, hard) {
      const o = 3 * i, was = this.mode[i], L = this.ledges[this.ledge[i]], r = this.r2;
      if (L && L.out) { dx += L.out[0] * 1.5; dz += L.out[1] * 1.5; }
      this._release(i); this.mode[i] = FLY; this.since[i] = this.t; this.alarm[i] = Infinity;
      if (was !== SIT) return;
      const h = Math.hypot(dx, dz) || 1, s = hard ? 3.2 : 2; this.V[o] = dx / h * s; this.V[o + 1] = (hard ? 3.4 : 1.8) + r() * 0.8; this.V[o + 2] = dz / h * s;
      this.slow[i] = 1; this.free[i] = 0; this.amp[i] = 1; this.phase[i] = 1.6;   // wings up, first beat is down
    }
    drop(x, z, from) { this.nuts.push({ x, z, y: from === undefined ? this.floor + 2.5 : from, v: 0, still: false, taker: -1, ask: 0, gone: false }); return this.nuts.length - 1; }
    startle(x, y, z, reach = 1e9) {           // it travels through them; nobody goes at quite the same instant
      let c = 0;
      for (let i = 0; i < this.n; i++) {
        if (this.mode[i] === FLY) continue; const o = 3 * i, d = Math.hypot(this.P[o] - x, this.P[o + 1] - y, this.P[o + 2] - z); if (d > reach) continue;
        this.alarm[i] = Math.min(this.alarm[i], this.t + 0.08 + d / 30 + this.r2() * 0.35); this._from = [x, z]; c++;
      }
      return c;
    }

    _roost(dt) {
      const { n, P, mode, t, spot, r2 } = this;
      for (let i = 0; i < n; i++) {
        const o = 3 * i;
        if (t >= this.alarm[i]) { this.launch(i, P[o] - this._from[0], P[o + 2] - this._from[1], true); this.until[i] = t + 6 + r2() * 10; }
        else if (mode[i] === LAND) { if (t - this.since[i] > 25) { this.launch(i, 0, 1); this.until[i] = t + 4 + r2() * 6; } }   // go round again
        else if (t >= this.until[i] && this.nut[i] < 0) {
          if (mode[i] === SIT) { const a = r2() * TAU; this.launch(i, Math.cos(a) + this.face[2 * i], Math.sin(a) + this.face[2 * i + 1]); this.until[i] = t + this._between(this.roam); }
          else if (!this.settle(i)) this.until[i] = t + 3 + r2() * 5;
        }
      }
      // Shuffle up: whoever stands here (or is about to) makes everybody else step sideways.
      for (const L of this.ledges) {
        const b = L.birds; if (!b.length) continue;
        for (let a = 1; a < b.length; a++) { const v = b[a]; let q = a; while (q > 0 && spot[b[q - 1]] > spot[v]) { b[q] = b[q - 1]; q--; } b[q] = v; }
        const mv = this._mv || (this._mv = new Float64Array(n)); for (const i of b) mv[i] = 0;
        for (let a = 1; a < b.length; a++) {
          const i = b[a - 1], j = b[a], over = ROOM - (spot[j] - spot[i]); if (over <= 0) continue;
          const wi = this.free[i] < 0.9 ? 1 : 0, wj = this.free[j] < 0.9 ? 1 : 0, share = wi === wj ? 0.5 : wi ? 0 : 1;   // far-off arrivals don't push
          mv[i] -= over * share; mv[j] += over * (1 - share);
        }
        for (const i of b) {
          const lim = mode[i] === SIT ? 0.45 * dt : 1.5 * dt, m = Math.max(-lim, Math.min(lim, mv[i]));
          spot[i] = Math.max(Math.min(0.1, L.len / 2), Math.min(Math.max(L.len - 0.1, L.len / 2), spot[i] + m));
        }
      }
      for (let k = 0; k < this.nuts.length; k++) {
        const u = this.nuts[k]; if (u.gone) continue;
        if (!u.still) { u.v -= G * dt; u.y += u.v * dt; if (u.y <= this.floor + 0.015) { u.y = this.floor + 0.015; u.v *= -0.3; if (Math.abs(u.v) < 0.4) { u.still = true; u.ask = t + 1.2 + r2() * 2.5; } } continue; }
        if (u.taker >= 0 || t < u.ask) continue;                    // they have a good look at it first
        let who = -1, bd = 80;
        for (let i = 0; i < n; i++) {
          if (mode[i] === LAND || this.nut[i] >= 0 || this.alarm[i] < 1e9 || (mode[i] === FLY && t - this.since[i] < 6)) continue;
          const d = Math.hypot(P[3 * i] - u.x, P[3 * i + 1] - this.floor, P[3 * i + 2] - u.z) + (mode[i] === FLY ? 15 : 0) + this.quirk[i] * 12; if (d < bd) { bd = d; who = i; }
        }
        if (who < 0) { u.ask = t + 2; continue; }
        const o = 3 * who, dx = u.x - P[o], dz = u.z - P[o + 2], h = Math.hypot(dx, dz) || 1;
        this.launch(who, dx, dz); this.nut[who] = k; u.taker = who; this.mode[who] = LAND; this.since[who] = t; this.face[2 * who] = dx / h; this.face[2 * who + 1] = dz / h;
      }
    }

    // On the way in: slow down, dip a little below, and rise into it. Returns the speed to hold.
    _approach(i, out) {
      const o = 3 * i, { P } = this, w = this._target(i, this._tp), dx = w[0] - P[o], dy = w[1] - P[o + 1], dz = w[2] - P[o + 2], h = Math.hypot(dx, dz), d = Math.hypot(h, dy);
      const L = this.ledges[this.ledge[i]], ease = smooth(0.4, 3, h);
      out[0] = w[0]; out[1] = Math.max(this.floor + 0.3 * ease + STAND, w[1] - Math.min(0.9, h * 0.12) * ease); out[2] = w[2];
      if (L && L.out) { const k = Math.min(3, d * 0.5) * ease; out[0] += L.out[0] * k; out[2] += L.out[1] * k; out[1] += k * 0.4; }
      this.free[i] = smooth(1, 8, d); this.slow[i] = 0.8; this.crisp[i] = 1;
      if (d < 0.32 && Math.hypot(this.V[o], this.V[o + 1], this.V[o + 2]) < 4.5) {
        this.mode[i] = SIT; this.since[i] = this.t; this.free[i] = 0;
        this.until[i] = this.t + (this.nut[i] < 0 ? this._between(this.stay) : 2.2 + this.r2() * 1.6);
      }
      return Math.min(14, 0.9 + Math.sqrt(7 * d));
    }

    _sit(i, dt) {
      const { P, V, U, F, t } = this, o = 3 * i, w = this._target(i, this._tp), k = 9, nut = this.nut[i], e = x => Math.min(1, dt * x);
      const step = nut < 0 ? Math.abs(V[o] * w[3] + V[o + 2] * w[4]) : 0; if (step > 0.1) w[1] += 0.035 * Math.abs(Math.sin(t * 13 + i));   // little hops
      for (let c = 0; c < 3; c++) { V[o + c] += (k * k * (w[c] - P[o + c]) - 2 * k * V[o + c]) * dt; P[o + c] += V[o + c] * dt; }
      const fl = Math.hypot(F[o], F[o + 2]) || 1; let fx = F[o] / fl, fz = F[o + 2] / fl;
      const gx = this.face[2 * i], gz = this.face[2 * i + 1], cr = fx * gz - fz * gx, a = Math.atan2(cr, fx * gx + fz * gz) * e(7), ca = Math.cos(a), sa = Math.sin(a);
      F[o] = fx * ca - fz * sa; F[o + 1] = 0; F[o + 2] = fx * sa + fz * ca;
      for (let c = 0; c < 3; c++) U[o + c] += ((c === 1 ? 1 : 0) - U[o + c]) * e(8);
      const on = t - this.since[i]; this.crisp[i] = 1;
      this.fold[i] += ((on > 0.18 ? 1 : 0) - this.fold[i]) * e(7); this.gear[i] += (1 - this.gear[i]) * e(12); this.amp[i] += (0.2 - this.amp[i]) * e(5);
      let tip = nut < 0 && this.ledges[this.ledge[i]].wire ? 0.66 : 0.42;
      if (nut >= 0 && on > 0.7) tip = Math.sin(on * 9) > 0.1 ? -0.62 : 0.25;       // peck, look up, peck
      this.rear[i] += (tip - this.rear[i]) * e(nut >= 0 ? 16 : 6);
      if (this.r2() < dt * 0.9) this.lookTo[i] = (this.r2() - 0.5) * 2.4;           // crows look in jumps, not in sweeps
      this.look[i] += ((nut < 0 ? this.lookTo[i] : 0) - this.look[i]) * e(16);
      if (nut >= 0 && t >= this.until[i]) {                                         // got it: straight back up
        const u = this.nuts[nut]; u.gone = true; this.eaten++; this.launch(i, this.face[2 * i], this.face[2 * i + 1]); if (!this.settle(i)) this.until[i] = t + 5;
      }
    }

    _hash(cx, cy, cz) { return ((Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663) ^ Math.imul(cz, 83492791)) >>> 0) & (this.size - 1); }

    _grid() {
      const { n, P, key, start, order, cell } = this; start.fill(0);
      for (let i = 0; i < n; i++) { const h = key[i] = this._hash(Math.floor(P[3 * i] / cell), Math.floor(P[3 * i + 1] / cell), Math.floor(P[3 * i + 2] / cell)); start[h + 1]++; }
      for (let h = 0; h < this.size; h++) start[h + 1] += start[h];
      const at = this._at || (this._at = new Int32Array(this.size)); at.set(start.subarray(0, this.size));
      for (let i = 0; i < n; i++) order[at[key[i]]++] = i;
    }

    // Seven nearest. Own cell first; a crowded cell is sampled with a stride so cost stays flat.
    _neighbours(i) {
      const { P, cell, start, order, nb } = this, x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2];
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
      const best = this._bd || (this._bd = new Float64Array(K)); best.fill(1e9);
      const o = K * i; for (let q = 0; q < K; q++) nb[o + q] = -1;
      for (let m = 0; m < 27; m++) {
        const e = (m + 13) % 27;                                    // 13 is the centre cell
        const h = this._hash(cx + (e % 3) - 1, cy + (Math.floor(e / 3) % 3) - 1, cz + Math.floor(e / 9) - 1);
        const a = start[h], b = start[h + 1], stride = Math.max(1, Math.ceil((b - a) / (m ? 14 : 40)));
        for (let s = a + (stride > 1 ? (i + this.frame) % stride : 0); s < b; s += stride) {
          const j = order[s]; if (j === i) continue;
          const dx = P[3 * j] - x, dy = P[3 * j + 1] - y, dz = P[3 * j + 2] - z, d = dx * dx + dy * dy + dz * dz;
          if (d >= best[K - 1] || d > 400) continue;
          let q = K - 1; while (q > 0 && best[q - 1] > d) { best[q] = best[q - 1]; nb[o + q] = nb[o + q - 1]; q--; }
          best[q] = d; nb[o + q] = j;
        }
      }
    }

    cloudCentre(t, out) {                     // it drifts toward you, as weather does
      const c = t % T.cycle, d = c < T.wheelEnd ? c : c - T.cycle;
      out[0] = -8 + d * 0.5; out[1] = 92; out[2] = -385 + Math.max(-20, d) * 2.4; return out;
    }
    _cloudGoal(i, t, out) {
      this.cloudCentre(t, out);
      const L = LOBES[this.strand[i]], h = this.home, a = h[4 * i] + h[4 * i + 3] * t * 0.27, r = h[4 * i + 1];
      out[0] += L[0] + Math.cos(a) * r * L[3];
      out[1] += L[1] + h[4 * i + 2] * L[4] * Math.sqrt(Math.max(0, 1 - r * r * 0.8));
      out[2] += L[2] + Math.sin(a) * r * L[5];
    }

    // Where bird i wants to be, how fast it wants to go; also says how much it is a bird yet.
    _want(i, out) {
      if (this.goal) { this.crisp[i] = 1; return this.goal(i, this.t, out) || this.cruise; }
      const c = this.t % T.cycle, s = c - this.leave[i], o = 3 * i;
      if (c >= T.wheelEnd) {
        this._cloudGoal(i, this.t, out);
        const dx = out[0] - this.P[o], dy = out[1] - this.P[o + 1], dz = out[2] - this.P[o + 2], far = Math.hypot(dx, dy, dz);
        const want = 1 - smooth(T.cloudAgain - 4, T.cloudAgain + 12, c + this.quirk[i] * 4) * (1 - smooth(60, 140, far));
        this.crisp[i] = Math.min(this.crisp[i], want);
        return far > 60 ? 21 : 11;
      }
      if (s < 0) { this._cloudGoal(i, this.t, out); this.crisp[i] = smooth(-2.5, 0, s) * 0.25; return 11; }
      this.crisp[i] = Math.max(this.crisp[i], 0.25 + 0.75 * smooth(0, 3.5, s));
      const path = this.paths[this.strand[i]], q = Math.floor(s * 19 / 2);
      if (q < path.length) {
        const p = path[q], z = p[2], pinch = 0.35 + 0.65 * smooth(4, 90, Math.abs(z + 3));  // streams draw tight as they pass you
        out[0] = p[0] + this.off[o] * pinch; out[1] = Math.max(1.6, p[1] + this.off[o + 1] * pinch); out[2] = p[2] + this.off[o + 2];
        return 19;
      }
      // The wheel: one slow, leaning, breathing ring of everybody.
      const t = this.t, a = t * 0.21 + this.strand[i] * 0.5 + this.quirk[i] * 1.7, R = 46 + 20 * Math.sin(t * 0.23 + this.quirk[i] * 2);
      out[0] = Math.cos(a) * R * 1.5 + this.off[o] * 1.6;
      out[1] = 78 + Math.sin(a * 1 + t * 0.11) * 22 + this.off[o + 1] * 2;
      out[2] = -150 + Math.sin(a) * R + this.off[o + 2] * 1.6;
      return 14;
    }

    _limbs(i, land, rising, dt) {                                  // flare and legs on the way in, tuck on the way out
      const e = x => Math.min(1, dt * x), near = land ? 1 - this.free[i] : 0;
      if (!land) { this.slow[i] = Math.min(7, this.slow[i] + 7 * dt); this.free[i] = Math.min(1, this.free[i] + 1.4 * dt); }
      this.fold[i] += (0 - this.fold[i]) * e(18); this.look[i] += (0 - this.look[i]) * e(8);
      this.rear[i] += ((land ? 0.95 * near * near : rising ? 0.45 : 0) - this.rear[i]) * e(7);
      this.gear[i] += ((near > 0.75 ? 1 : 0) - this.gear[i]) * e(6);
    }

    step(dt) {
      const { n, P, V, U, F, nb, g, world, camera, mode } = this;
      if (this.ledges.length || this.nuts.length) this._roost(dt);
      this._grid();
      const part = this.frame % 4;                                  // birds re-check their neighbours ~15 times a second
      for (let i = this.frame ? part : 0; i < n; i += this.frame ? 4 : 1) this._neighbours(i);
      for (let i = 0; i < n; i++) {
        if (mode[i] === SIT) { this._sit(i, dt); continue; }
        const land = mode[i] === LAND, o = 3 * i, x = P[o], y = P[o + 1], z = P[o + 2]; let vx = V[o], vy = V[o + 1], vz = V[o + 2];
        let speed = Math.hypot(vx, vy, vz) || 1e-6; const cruise = land ? this._approach(i, g) : this._want(i, g);
        const free = this.free[i], rising = !land && this.slow[i] < 7;          // both 1 and false for a bird in open sky
        if (world && world.route) world.route(x, y, z, g[0], g[1], g[2], g);
        let ax = 0, ay = 0, az = 0, mx = 0, my = 0, mz = 0, wx = 0, wy = 0, wz = 0, c = 0;
        for (let q = 0; q < K; q++) {
          const j = nb[K * i + q]; if (j < 0) break;
          const dx = P[3 * j] - x, dy = P[3 * j + 1] - y, dz = P[3 * j + 2] - z, d = Math.hypot(dx, dy, dz) + 1e-6;
          if (d < 2.4) { const w = 26 * (1 - d / 2.4) / d * free; ax -= dx * w; ay -= dy * w; az -= dz * w; }
          if (mode[j] !== mode[i]) continue;                         // follow birds doing what you're doing
          mx += dx; my += dy; mz += dz; wx += V[3 * j]; wy += V[3 * j + 1]; wz += V[3 * j + 2]; c++;
        }
        const loose = 1 - this.crisp[i];                            // inside the cloud they barely heed each other
        if (c) {
          const hold = land ? 0.25 * free : 1, wa = (1.1 - 0.9 * loose) * hold, wc = (0.22 - 0.2 * loose) * hold;
          ax += (wx / c - vx) * wa + mx / c * wc; ay += (wy / c - vy) * wa + my / c * wc; az += (wz / c - vz) * wa + mz / c * wc;
        }
        const gx = g[0] - x, gy = g[1] - y, gz = g[2] - z, gd = Math.hypot(gx, gy, gz) + 1e-6, near = Math.min(1, gd / 9);
        const wg = land ? 1 + 3 * (1 - free) : 0.95 * near;
        ax += (gx / gd * cruise - vx) * wg; ay += (gy / gd * cruise - vy) * wg; az += (gz / gd * cruise - vz) * wg;
        const th = this.t * (0.7 + this.quirk[i]) + this.phase[i] * 0.02 + i;     // small private restlessness
        ax += Math.sin(th) * 1.4; ay += Math.sin(th * 1.31 + 2) * 0.9; az += Math.cos(th * 0.87) * 1.4;
        if (land) { const q = 1 - free; ax -= Math.sin(th) * 1.4 * q; ay -= Math.sin(th * 1.31 + 2) * 0.9 * q; az -= Math.cos(th * 0.87) * 1.4 * q; }
        else if (y < 5) ay += (5 - y) * 4 * free;
        if (rising) ay += 5;
        if (world) {
          const look = 0.3, px = x + vx * look, py = y + vy * look, pz = z + vz * look, d = world.sdf(px, py, pz);
          const clear = 3;
          if (d < clear) {
            const e = 0.2, nx = world.sdf(px + e, py, pz) - d, ny = world.sdf(px, py + e, pz) - d, nz = world.sdf(px, py, pz + e) - d;
            const nl = Math.hypot(nx, ny, nz) + 1e-6, w = 22 * (clear - d) / clear / nl * free; ax += nx * w; ay += ny * w; az += nz * w;
          }
        }
        if (camera) {                                               // part around whoever is watching
          const dx = x + vx * 0.12 - camera[0], dy = y + vy * 0.12 - camera[1], dz = z + vz * 0.12 - camera[2], d = Math.hypot(dx, dy, dz) + 1e-6;
          if (d < 3.2) { const w = 70 * (3.2 - d) / 3.2 / d * free; ax += dx * w; ay += dy * w; az += dz * w; }
        }
        // Split into along-track and turning. A crow can turn hard and cannot sprint or stop.
        const ux = vx / speed, uy = vy / speed, uz = vz / speed;
        let al = ax * ux + ay * uy + az * uz, lx = ax - al * ux, ly = ay - al * uy, lz = az - al * uz;
        al += (cruise - speed) * 0.8; al = Math.max(land ? -12 : -6, Math.min(rising ? 11 : 5, al));
        const ll = Math.hypot(lx, ly, lz), lim = 20; if (ll > lim) { lx *= lim / ll; ly *= lim / ll; lz *= lim / ll; }
        vx += (lx + al * ux) * dt; vy += (ly + al * uy) * dt; vz += (lz + al * uz) * dt;
        speed = Math.hypot(vx, vy, vz); const cl = Math.max(this.slow[i], Math.min(24, speed)) / speed; vx *= cl; vy *= cl; vz *= cl; speed *= cl;
        V[o] = vx; V[o + 1] = vy; V[o + 2] = vz; P[o] = x + vx * dt; P[o + 1] = y + vy * dt; P[o + 2] = z + vz * dt;
        if (world) {                                                // steering avoids walls; this makes them solid
          const X = P[o], Y = P[o + 1], Z = P[o + 2], d = world.sdf(X, Y, Z), skin = 0.02 + 0.43 * free;
          if (d < skin) {
            const e = 0.05; let nx = world.sdf(X + e, Y, Z) - d, ny = world.sdf(X, Y + e, Z) - d, nz = world.sdf(X, Y, Z + e) - d;
            const nl = Math.hypot(nx, ny, nz) + 1e-9; nx /= nl; ny /= nl; nz /= nl;
            const push = skin - d; P[o] += nx * push; P[o + 1] += ny * push; P[o + 2] += nz * push;
            const into = vx * nx + vy * ny + vz * nz; if (into < 0) { vx -= into * nx; vy -= into * ny; vz -= into * nz; V[o] = vx; V[o + 1] = vy; V[o + 2] = vz; speed = Math.max(0.5, Math.hypot(vx, vy, vz)); }
          }
        }
        // Lift points where the turn and gravity ask for it: that is the bank.
        const k = Math.min(1, dt * 5);
        let bx = U[o] + (lx - U[o] * G) / G * k, by = U[o + 1] + (ly + G - U[o + 1] * G) / G * k, bz = U[o + 2] + (lz - U[o + 2] * G) / G * k;
        const dn = (bx * vx + by * vy + bz * vz) / (speed * speed); bx -= dn * vx; by -= dn * vy; bz -= dn * vz;
        const bl = Math.hypot(bx, by, bz) || 1; U[o] = bx / bl; U[o + 1] = by / bl; U[o + 2] = bz / bl;
        // Work: climbing and hard turns are flapped, descents are glided.
        const climb = vy / speed, work = Math.max(0.03, Math.min(1, 0.55 + climb * 1.7 + al * 0.05 + ll * 0.012 + (this.quirk[i] - 0.5) * 0.3 + this.rear[i]));
        this.amp[i] += (work - this.amp[i]) * Math.min(1, dt * 3);
        this.phase[i] += TAU * (2.0 + 0.4 * this.quirk[i] + 0.5 * Math.max(0, climb) + 1.6 * this.rear[i]) * dt;
        F[o] = vx; F[o + 1] = vy * (0.25 + 0.75 * free); F[o + 2] = vz;
        if (this.ledges.length) this._limbs(i, land, rising, dt);
      }
      this.t += dt; this.frame++;
    }
  }

  const api = { Flock, T, LOBES, smooth, FLY, LAND, SIT, STAND, ROOM };
  if (typeof module !== 'undefined') module.exports = api; else root.Murder = api;
})(typeof window === 'undefined' ? globalThis : window);
