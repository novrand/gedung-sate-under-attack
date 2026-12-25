// Navigasi bot: grid 0.5 m multi-lantai dibangun otomatis dari kotak tabrakan + A*.
import { PH } from '../shared/physics.js';
const G = 0.5, R = 0.36;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export class Nav {
  constructor(world, { x0: X0, z0: Z0, nx: NX, nz: NZ, start }) {
    this.w = world; Object.assign(this, { X0, Z0, NX, NZ });
    this.cols = new Array(NX * NZ);
    const px = [], py = [], pz = [];
    const d = world.d;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const x = X0 + (i + 0.5) * G, z = Z0 + (j + 0.5) * G, ids = [];
      const cell = world.cells[Math.floor((z - world.z0) / 4) * world.nx + Math.floor((x - world.x0) / 4)] || [];
      const tops = new Set();
      for (const k of cell) { const o = k * 6; if (x + R > d[o] && x - R < d[o + 3] && z + R > d[o + 2] && z - R < d[o + 5] && d[o + 4] < 9) tops.add(Math.round(d[o + 4] * 1000) / 1000); }
      for (const y of tops) {
        if (world.overlap(x - R, y + 0.002, z - R, x + R, y + PH.stand, z + R) >= 0) continue;
        if (world.overlap(x - R, y - 0.02, z - R, x + R, y + 0.001, z + R) < 0) continue; // butuh pijakan
        ids.push(px.length); px.push(x); py.push(y); pz.push(z);
      }
      if (ids.length) this.cols[j * NX + i] = ids;
    }
    this.n = px.length; this.px = Float32Array.from(px); this.py = Float32Array.from(py); this.pz = Float32Array.from(pz);
    this.link = new Int32Array(this.n * 8).fill(-1);
    for (let a = 0; a < this.n; a++) {
      const i = Math.floor((px[a] - X0) / G), j = Math.floor((pz[a] - Z0) / G);
      for (let k = 0; k < 8; k++) {
        const ni = i + DIRS[k][0], nj = j + DIRS[k][1];
        if (ni < 0 || nj < 0 || ni >= NX || nj >= NZ) continue;
        for (const b of this.cols[nj * NX + ni] || []) if (Math.abs(py[b] - py[a]) <= PH.step - 0.02) this.link[a * 8 + k] = b;
      }
      for (let k = 4; k < 8; k++) { // diagonal hanya bila kedua sisi terbuka
        const kx = DIRS[k][0] > 0 ? 0 : 1, kz = DIRS[k][1] > 0 ? 2 : 3;
        if (this.link[a * 8 + kx] < 0 || this.link[a * 8 + kz] < 0) this.link[a * 8 + k] = -1;
      }
    }
    // biaya dekat dinding supaya bot tidak menggesek tembok
    this.near = new Float32Array(this.n);
    for (let a = 0; a < this.n; a++) { let c = 0; for (let k = 0; k < 8; k++) if (this.link[a * 8 + k] < 0) c++; this.near[a] = c ? 0.25 + c * 0.08 : 0; }
    this.g = new Float32Array(this.n); this.from = new Int32Array(this.n); this.seen = new Uint32Array(this.n); this.run = 0;
    // komponen terhubung utama (dari spawn merah)
    this.reach = new Uint8Array(this.n);
    const s0 = this.nearest(...start, true), q = [s0]; this.reach[s0] = 1;
    while (q.length) { const a = q.pop(); for (let k = 0; k < 8; k++) { const b = this.link[a * 8 + k]; if (b >= 0 && !this.reach[b]) { this.reach[b] = 1; q.push(b); } } }
  }
  nearest(x, y, z, any) {
    const { X0, Z0, NX, NZ } = this;
    const ci = Math.floor((x - X0) / G), cj = Math.floor((z - Z0) / G);
    let best = -1, bd = 1e9;
    for (let r = 0; r < 8 && best < 0; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= NX || j >= NZ) continue;
      for (const a of this.cols[j * NX + i] || []) {
        if (!any && !this.reach[a]) continue;
        const e = Math.abs(this.py[a] - y) * 3 + Math.hypot(this.px[a] - x, this.pz[a] - z);
        if (Math.abs(this.py[a] - y) < 1.6 && e < bd) { bd = e; best = a; }
      }
    }
    return best;
  }
  // noise: benih variasi rute; danger(x,y,z)->biaya tambahan
  path(sx, sy, sz, tx, ty, tz, noise = 0) {
    const s = this.nearest(sx, sy, sz), t = this.nearest(tx, ty, tz);
    if (s < 0 || t < 0) return null;
    const run = ++this.run, { g, from, seen, px, py, pz, link, near } = this;
    const H = (a) => Math.hypot(px[a] - px[t], py[a] - py[t], pz[a] - pz[t]);
    const heap = [], hf = [];
    const push = (a, f) => { let i = heap.length; heap.push(a); hf.push(f); while (i) { const p = (i - 1) >> 1; if (hf[p] <= f) break; heap[i] = heap[p]; hf[i] = hf[p]; i = p; } heap[i] = a; hf[i] = f; };
    const pop = () => { const r = heap[0], a = heap.pop(), f = hf.pop(), n = heap.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && hf[c + 1] < hf[c]) c++; if (hf[c] >= f) break; heap[i] = heap[c]; hf[i] = hf[c]; i = c; } heap[i] = a; hf[i] = f; } return r; };
    g[s] = 0; seen[s] = run; from[s] = -1; push(s, H(s));
    let it = 0;
    while (heap.length && it++ < 120000) {
      const a = pop();
      if (a === t) { const out = []; for (let c = t; c >= 0; c = from[c]) out.push(c); return this.smooth(out.reverse()); }
      for (let k = 0; k < 8; k++) {
        const b = link[a * 8 + k]; if (b < 0) continue;
        const nz = noise ? 1 + 0.5 * Math.abs(Math.sin(px[b] * 0.11 + noise * 7.3) * Math.cos(pz[b] * 0.13 + noise * 3.1)) : 1;
        const c = Math.fround(g[a] + (k < 4 ? G : G * 1.414) * nz + near[b] * G * 2 + Math.abs(py[b] - py[a]) * 0.6);
        if (seen[b] === run && g[b] <= c) continue;
        seen[b] = run; g[b] = c; from[b] = a; push(b, c + H(b));
      }
    }
    return null;
  }
  walkable(a, b) { // garis lurus pada grid
    const { X0, Z0, NX } = this;
    const n = Math.ceil(Math.hypot(this.px[b] - this.px[a], this.pz[b] - this.pz[a]) / 0.25);
    let y = this.py[a];
    for (let i = 1; i <= n; i++) {
      const x = this.px[a] + (this.px[b] - this.px[a]) * i / n, z = this.pz[a] + (this.pz[b] - this.pz[a]) * i / n;
      const c = this.cols[Math.floor((z - Z0) / G) * NX + Math.floor((x - X0) / G)]; if (!c) return false;
      let ok = -1; for (const q of c) if (Math.abs(this.py[q] - y) < PH.step && this.near[q] < 0.5) ok = q;
      if (ok < 0) return false; y = this.py[ok];
    }
    return Math.abs(y - this.py[b]) < 0.3;
  }
  smooth(p) {
    const out = [p[0]]; let i = 0;
    while (i < p.length - 1) { let j = Math.min(p.length - 1, i + 24); while (j > i + 1 && !this.walkable(p[i], p[j])) j--; out.push(p[j]); i = j; }
    return out.map((a) => [this.px[a], this.py[a], this.pz[a]]);
  }
}
