// Raut wajah: kedipan, lirikan, alis, dan mulut. Hasilnya dua vektor untuk bahan kepala (skinmat.js) ditambah gerak kecil kepala.
import { Vector4 } from 'three';
const R = Math.random, cl = (x, a, b) => Math.max(a, Math.min(b, x));
// raut bawaan tiap wajah: buka mata kiri, kanan, alis naik, kernyit, sudut mulut
const REST = [[0.16, 0.2, 0.12, 0.1, 0.12], [0.2, 0.17, 0, 0.3, 0], [0.24, 0.2, 0.05, 0.3, -0.1], [0.2, 0.2, 0, 0.2, 0]];
export class Mimic {
  constructor() {
    this.a = new Vector4(0.2, 0.2, 0, 0); // pejam kiri, pejam kanan, lirikan x (kanan +), lirikan y (atas +)
    this.b = new Vector4(); // alis naik, kernyit, mulut terbuka, sudut mulut
    this.yaw = this.pitch = this.roll = 0; this.t = R() * 9; this.nb = 1.2 + R() * 3; this.bl = 9; this.ng = 0.6 + R(); this.gx = this.gy = 0; this.tx = this.ty = 0; this.talk = 0; this.pain = 0; this.mood = this.md = 0; this.nm = 1 + R() * 3; this.breath = 0;
  }
  say(s = 1.3) { this.talk = Math.max(this.talk, s); }
  hurt(j = 1) { this.pain = Math.min(1, this.pain + 0.7 * j); this.bl = 0; }
  blink() { if (this.bl > 0.3) this.bl = 0; }
  // s: { id, hot: detik sejak menembak, run: 0..1, busy: isi peluru atau memasang bom, still: sedang diam }
  update(dt, s) {
    const q = REST[s.id] || REST[0], A = this.a, B = this.b, k = (r) => 1 - Math.exp(-r * dt); this.t += dt; const t = this.t, aim = s.hot < 1.6 ? 1 : 0;
    // kedipan: menutup cepat, membuka lebih pelan, kadang dua kali; jarang saat membidik
    this.nb -= dt * (aim ? 0.4 : 1); if (this.nb <= 0) { this.bl = 0; this.nb = R() < 0.18 ? 0.28 : 1.8 + R() * 3.6; } this.bl += dt; const u = this.bl, bl = u < 0.07 ? u / 0.07 : u < 0.1 ? 1 : u < 0.26 ? 1 - ((u - 0.1) / 0.16) ** 0.7 : 0;
    // lirikan: melompat lalu diam, kepala menyusul
    this.ng -= dt; if (this.ng <= 0) { const w = aim || s.busy ? 0.12 : 1; if (R() < 0.42) { this.tx = (R() - 0.5) * 0.24 * w; this.ty = (R() - 0.5) * 0.16 * w; this.ng = 0.7 + R() * 1.6; } else { this.tx = (R() < 0.5 ? -1 : 1) * (0.3 + R() * 0.7) * w; this.ty = (R() - 0.42) * 0.7 * w; this.ng = 0.45 + R() * 1.5; } if (Math.abs(this.tx - this.gx) > 0.8 && R() < 0.6) this.blink(); }
    const gx = aim ? 0.1 : s.busy ? -0.1 : this.tx, gy = aim ? 0 : s.busy ? -1 : this.ty; this.gx += (gx - this.gx) * k(38); this.gy += (gy - this.gy) * k(34);
    // suasana hati berganti pelan supaya tidak ada raut yang membeku
    this.nm -= dt; if (this.nm <= 0) { this.md = R() * 2 - 1; this.nm = 1.5 + R() * 3.5; } this.mood += (this.md - this.mood) * k(2.2);
    this.talk = Math.max(0, this.talk - dt); this.pain *= Math.exp(-2.6 * dt); this.breath += (s.run - this.breath) * k(s.run > this.breath ? 0.8 : 0.35); const pn = cl(this.pain, 0, 1), tk = this.talk > 0 ? 1 : 0;
    const mouth = Math.max(tk * (0.18 + 0.62 * Math.abs(Math.sin(t * 11.3)) * (0.55 + 0.45 * Math.sin(t * 6.1 + 1))), this.breath * (0.3 + 0.22 * Math.sin(t * 7.5)), pn * 0.7), sq = Math.max(aim * 0.24, pn * 0.75, this.breath * 0.12);
    const to = (o, n, v, r) => (o[n] += (v - o[n]) * k(r)); this.sq = (this.sq || 0) + (sq - (this.sq || 0)) * k(12); this.sl = (this.sl || 0) + (aim * 0.32 - (this.sl || 0)) * k(9);
    A.x = cl(Math.max(bl, q[0] + this.sq + this.sl - 0.05 * this.mood), 0, 1); A.y = cl(Math.max(bl, q[1] + this.sq * 0.8 - 0.05 * this.mood), 0, 1); A.z = this.gx; A.w = this.gy;
    to(B, 'x', q[2] + 0.35 * this.mood * (1 - aim) + tk * 0.35 * Math.sin(t * 3.7) + (this.gy > 0.1 ? this.gy * 0.5 : 0) - pn * 0.3, 7); to(B, 'y', q[3] - 0.18 * this.mood + aim * 0.45 + pn + (s.busy ? 0.25 : 0) + tk * 0.15, 8); to(B, 'z', cl(mouth + 0.02 * Math.sin(t * 1.3), 0, 1), 26); to(B, 'w', q[4] + 0.22 * this.mood * (1 - aim) - aim * 0.12 + pn * 0.6 + tk * 0.25 * Math.sin(t * 5.3), 8);
    const f = aim ? 0.15 : 1; to(this, 'yaw', -this.gx * 0.15 * f + 0.018 * Math.sin(t * 0.83), 5); to(this, 'pitch', (s.busy ? -0.22 : this.gy * 0.07 * f) + 0.012 * Math.sin(t * 1.17) + tk * 0.035 * Math.sin(t * 6.7), 6); to(this, 'roll', this.gx * 0.035 * f + 0.014 * Math.sin(t * 0.61 + 2), 3);
  }
  // lemas: mata nyaris tertutup, rahang turun sedikit
  limp(dt) { const k = 1 - Math.exp(-7 * dt), A = this.a, B = this.b; A.x += (0.93 - A.x) * k; A.y += (0.88 - A.y) * k; A.w += (-0.4 - A.w) * k; B.x += (0 - B.x) * k; B.y += (0 - B.y) * k; B.z += (0.3 - B.z) * k; B.w += (-0.1 - B.w) * k; }
}
