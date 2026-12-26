// Fisika tubuh jatuh: titik massa + batang penghubung, bertabrakan dengan kotak dunia.
// Titik disimpan dalam ruang dunia; soldier.js mengubahnya menjadi putaran tulang.
export const PT = { pelvis: 0, neck: 1, head: 2, shL: 3, shR: 4, elL: 5, elR: 6, haL: 7, haR: 8, hiL: 9, hiR: 10, knL: 11, knR: 12, ftL: 13, ftR: 14, pack: 15, front: 16, gunA: 17, gunB: 18 };
const RAD = [0.12, 0.11, 0.12, 0.08, 0.08, 0.055, 0.055, 0.05, 0.05, 0.095, 0.095, 0.07, 0.07, 0.07, 0.07, 0.06, 0.05, 0.025, 0.025];
// [a, b, kekakuan]; panjang diambil dari pose saat jatuh
const LINK = [[0, 1, 1], [3, 4, 1], [1, 3, 1], [1, 4, 1], [0, 3, 0.7], [0, 4, 0.7], [9, 10, 1], [0, 9, 1], [0, 10, 1], [3, 9, 0.35], [4, 10, 0.35], [3, 10, 0.35], [4, 9, 0.35], [15, 0, 0.8], [15, 1, 0.8], [15, 3, 0.8], [15, 4, 0.8], [16, 0, 0.8], [16, 1, 0.8], [16, 3, 0.8], [16, 4, 0.8], [15, 16, 0.8], [1, 2, 1], [3, 5, 1], [5, 7, 1], [4, 6, 1], [6, 8, 1], [9, 11, 1], [11, 13, 1], [10, 12, 1], [12, 14, 1], [17, 18, 1]];
// [a, b, jarak minimum]; mencegah sendi melipat menembus badan
const MIN = [[2, 3, 0.2], [2, 4, 0.2], [2, 0, 0.52], [2, 16, 0.24], [9, 13, 0.3], [10, 14, 0.3], [3, 7, 0.18], [4, 8, 0.18], [11, 12, 0.15], [13, 14, 0.13], [0, 11, 0.26], [0, 12, 0.26], [1, 11, 0.4], [1, 12, 0.4], [16, 7, 0.1], [16, 8, 0.1], [16, 5, 0.13], [16, 6, 0.13]];
const G = -12, VMAX = 8;

export class Ragdoll {
  // pts: [[x,y,z] × 19], v: kecepatan awal badan, axis: sumbu badan untuk memeriksa tembok
  constructor(world, pts, v, axis, floor) {
    const n = pts.length; this.w = world; this.n = n; this.floor = floor; this.x = new Float64Array(n * 3); this.o = new Float64Array(n * 3); this.v = new Float64Array(n * 3); this.age = 0; this.calm = 0; this.asleep = false;
    pts.forEach((p, i) => {
      let [x, y, z] = p; const r = RAD[i];
      // tangan atau laras yang menembus tembok ditarik kembali ke sisi badan
      if (world) { const dx = x - axis[0], dz = z - axis[1], l = Math.hypot(dx, dz); if (l > 0.05) { const h = world.ray(axis[0], y, axis[1], dx / l, 0, dz / l, l + r, false); if (h && h.t > 0) { const k = Math.max(0, h.t - r - 0.01) / l; x = axis[0] + dx * k; z = axis[1] + dz * k; } } }
      this.x.set([x, y, z], i * 3); this.v.set(v, i * 3);
    });
    this.L = LINK.map(([a, b]) => { const p = pts[a], q = pts[b]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); });
  }
  // dorongan peluru: kuat di dekat titik kena, sedikit menyebar ke seluruh badan
  push(dir, at, j) { const { x, v } = this; for (let i = 0; i < 17; i++) { const o = i * 3, d2 = at ? (x[o] - at[0]) ** 2 + (x[o + 1] - at[1]) ** 2 + (x[o + 2] - at[2]) ** 2 : 0.05, k = j * (0.3 + 0.9 * Math.exp(-d2 * 9)); v[o] += dir[0] * k; v[o + 1] += dir[1] * k; v[o + 2] += dir[2] * k; } }
  blast(c, j) { const { x, v } = this; for (let i = 0; i < this.n; i++) { const o = i * 3, dx = x[o] - c[0], dy = x[o + 1] - c[1] + 0.35, dz = x[o + 2] - c[2], l = Math.hypot(dx, dy, dz) || 1, k = j / (0.7 + l * 0.35); v[o] += dx / l * k; v[o + 1] += dy / l * k * 0.8 + 0.7; v[o + 2] += dz / l * k; } }
  step(dt) {
    if (this.asleep || !(dt > 0)) return; const n = Math.max(1, Math.min(6, Math.ceil(dt * 60 - 0.05))), h = Math.min(dt / n, 1 / 40); for (let i = 0; i < n; i++) this.sub(h);
  }
  sub(h) {
    const { x, o, v } = this, N = this.n * 3; let mx = 0; this.age += h; const damp = Math.exp(-0.7 * h);
    for (let i = 0; i < N; i += 3) { v[i + 1] += G * h; const s = Math.hypot(v[i], v[i + 1], v[i + 2]), k = damp * (s > VMAX ? VMAX / s : 1); for (let j = i; j < i + 3; j++) { v[j] *= k; o[j] = x[j]; x[j] += v[j] * h; } }
    for (let it = 0; it < 7; it++) { this.links(); if (it % 2 === 0) this.hinge(); if (it === 2 || it === 6) for (let i = 0; i < this.n; i++) this.collide(i); }
    for (let i = 0; i < N; i++) { v[i] = (x[i] - o[i]) / h; } for (let i = 0; i < 45; i++) mx = Math.max(mx, Math.abs(v[i]));
    this.calm = mx < 0.22 ? this.calm + h : 0; if (this.calm > 0.35 || this.age > 6) this.asleep = true;
  }
  links() {
    const { x, L } = this;
    for (let i = 0; i < LINK.length; i++) { const l = LINK[i], a = l[0] * 3, b = l[1] * 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, k = (d - L[i]) / d * 0.5 * l[2]; x[a] += dx * k; x[a + 1] += dy * k; x[a + 2] += dz * k; x[b] -= dx * k; x[b + 1] -= dy * k; x[b + 2] -= dz * k; }
    for (const [p, q, m] of MIN) { const a = p * 3, b = q * 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d2 = dx * dx + dy * dy + dz * dz; if (d2 >= m * m) continue; const d = Math.sqrt(d2) || 1e-6, k = (d - m) / d * 0.4; x[a] += dx * k; x[a + 1] += dy * k; x[a + 2] += dz * k; x[b] -= dx * k; x[b + 1] -= dy * k; x[b + 2] -= dz * k; }
  }
  // arah depan badan dari dua titik samping dan garis tegaknya
  fwd(l, r, lo, hi, out) { const { x } = this; l *= 3; r *= 3; lo *= 3; hi *= 3; const ax = x[r] - x[l], ay = x[r + 1] - x[l + 1], az = x[r + 2] - x[l + 2], bx = x[hi] - x[lo], by = x[hi + 1] - x[lo + 1], bz = x[hi + 2] - x[lo + 2]; let fx = by * az - bz * ay, fy = bz * ax - bx * az, fz = bx * ay - by * ax; const d = Math.hypot(fx, fy, fz) || 1; out[0] = fx / d; out[1] = fy / d; out[2] = fz / d; return out; }
  // lutut hanya menekuk ke depan, siku hanya ke belakang
  hinge() {
    const { x } = this, f = this.fwd(9, 10, 0, 1, (this.f ||= [0, 0, 0])), fix = (a, m, b, s, lim) => { a *= 3; m *= 3; b *= 3; const e = s * ((x[m] - (x[a] + x[b]) / 2) * f[0] + (x[m + 1] - (x[a + 1] + x[b + 1]) / 2) * f[1] + (x[m + 2] - (x[a + 2] + x[b + 2]) / 2) * f[2]) - lim; if (e >= 0) return; const k = -e * s * 0.35; for (let j = 0; j < 3; j++) { x[m + j] += f[j] * k; x[a + j] -= f[j] * k * 0.5; x[b + j] -= f[j] * k * 0.5; } };
    fix(9, 11, 13, 1, 0.012); fix(10, 12, 14, 1, 0.012); this.fwd(3, 4, 0, 1, f); fix(3, 5, 7, -1, -0.05); fix(4, 6, 8, -1, -0.05);
  }
  collide(i) {
    const { x, o, w } = this, a = i * 3, r = RAD[i];
    if (!w) { if (x[a + 1] - r < this.floor) { x[a + 1] = this.floor + r; x[a] += (o[a] - x[a]) * 0.45; x[a + 2] += (o[a + 2] - x[a + 2]) * 0.45; } return; }
    for (let k = 0; k < 3; k++) {
      const b = w.overlap(x[a] - r, x[a + 1] - r, x[a + 2] - r, x[a] + r, x[a + 1] + r, x[a + 2] + r); if (b < 0) return; const d = w.d, q = b * 6; let best = 1e9, ax = 1, to = 0;
      for (let j = 0; j < 3; j++) { const lo = d[q + j] - r, hi = d[q + 3 + j] + r, p = x[a + j], p0 = o[a + j]; let e = hi - p; if (p0 >= hi - 0.03) e *= 0.2; if (j === 1) e *= 0.6; if (e < best) { best = e; ax = j; to = hi + 1e-4; } e = p - lo; if (p0 <= lo + 0.03) e *= 0.2; if (e < best) { best = e; ax = j; to = lo - 1e-4; } }
      x[a + ax] = to; for (let j = 0; j < 3; j++) if (j !== ax) x[a + j] += (o[a + j] - x[a + j]) * (ax === 1 ? 0.45 : 0.15);
    }
  }
}
