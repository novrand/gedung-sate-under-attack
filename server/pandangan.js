// Siapa bisa melihat siapa. Musuh yang tertutup tembok tidak dikirim ke pemain, jadi cheat tembus pandang tidak punya data untuk ditampilkan.
// Hitungannya sengaja longgar: lebih baik musuh terkirim sesaat sebelum terlihat daripada muncul mendadak di tikungan.
import { World, eyeY } from '../shared/physics.js';

const TAHAN = 0.6, ULANG = 0.3; // sekali terlihat, tetap dikirim selama ini; diperiksa lagi bila sisanya kurang dari ULANG (dtk)
const JASAD = 6; // pemain yang gugur masih melihat dari tempatnya jatuh selama ini (dtk)
const PADAT = new Set(['plaster', 'roof', 'genteng', 'ceiling', 'tile', 'tegel', 'marmer']);
// Hanya bidang besar yang digambar persis seperti kotaknya. Mobil, pohon, karung, tiang, pagar, dan jeruji dianggap tembus pandang.
const menutup = (b) => {
  if (b.clip || b.rail || ['metal', 'water', 'none', 'sand'].includes(b.m) || (b.b[0] - b.a[0] < 0.9 && b.b[2] - b.a[2] < 0.9)) return false;
  return b.vis || b.dinding || PADAT.has(b.m);
};

export class Pandangan {
  constructor(boxes) { this.w = new World(boxes.filter(menutup)); }
  // titik sejauh L dari (x,y,z) ke arah d, berhenti sebelum tembok
  geser(x, y, z, dx, dy, dz) { const L = Math.hypot(dx, dy, dz); if (L < 0.02) return [x, y, z]; const h = this.w.ray(x, y, z, dx / L, dy / L, dz / L, L), k = h ? Math.max(0, h.t - 0.06) / L : 1; return [x + dx * k, y + dy * k, z + dz * k]; }
  // titik mata (dengan perkiraan gerak selama data di jalan) dan titik badan seorang pemain
  titik(p, t) {
    if (p.titikT === t) return p.titik; const s = p.s, e = eyeY(s), k = 1 - 0.29 * s.crouch, m = Math.min(0.4, 0.13 + (p.ping || 0) / 1000), c = s.y + 1.25 * k, G = (dx, dy, dz, y = e) => this.geser(s.x, y, s.z, dx, dy, dz);
    const mata = [[s.x, e, s.z], G(s.vx * m, 0, s.vz * m), G(0.75, 0, 0), G(-0.75, 0, 0), G(0, 0, 0.75), G(0, 0, -0.75), G(0, 0.7, 0)];
    const badan = [[s.x, s.y + 1.7 * k, s.z], G(s.vx * 0.15, 0, s.vz * 0.15, s.y + 1.6 * k), [s.x, s.y + 0.45, s.z], G(0.5, 0, 0, c), G(-0.5, 0, 0, c), G(0, 0, 0.5, c), G(0, 0, -0.5, c), G(-Math.sin(p.yaw) * 0.9, 0, -Math.cos(p.yaw) * 0.9, s.y + 1.4 * k)];
    p.titikT = t; return (p.titik = { mata, badan });
  }
  los(a, b) { return this.w.los(a[0], a[1], a[2], b[0], b[1], b[2]); }
  langsung(v, e, t) {
    if (Math.hypot(v.s.x - e.s.x, v.s.y - e.s.y, v.s.z - e.s.z) < 1.2) return true;
    const M = this.titik(v, t).mata, B = this.titik(e, t).badan; for (const b of B) if (this.los(M[0], b) || this.los(M[1], b)) return true;
    for (let i = 2; i < M.length; i++) if (this.los(M[i], B[0]) || this.los(M[i], B[1]) || this.los(M[i], B[2])) return true; return false;
  }
  // apakah v (hidup, atau baru gugur) melihat e; hasilnya diingat di v.lihat
  melihat(v, e, t) {
    let q = v.lihat.get(e.id); if (!q) v.lihat.set(e.id, (q = { sampai: -1, cek: -1 })); if (q.cek !== t && q.sampai - t < ULANG) { q.cek = t; if (this.langsung(v, e, t)) q.sampai = t + TAHAN; } return q.sampai > t;
  }
  // boleh dikirim? Pemain yang gugur melihat lewat rekannya yang masih hidup.
  boleh(v, e, t, rekan) { if (v.alive) return this.melihat(v, e, t); return (t - v.gugur < JASAD && this.melihat(v, e, t)) || rekan.some((q) => this.melihat(q, e, t)); }
  // benda kecil (granat, bom di lantai)
  benda(v, x, y, z, t, rekan) { const L = v.alive || t - v.gugur < JASAD ? [v, ...(v.alive ? [] : rekan)] : rekan; return L.some((q) => { const M = this.titik(q, t).mata; return M.some((m) => this.los(m, [x, y, z])); }); }
}
// letak kasar untuk suara musuh yang tidak terlihat: cukup untuk mendengar arahnya, tidak cukup untuk membidik
export const kasar = (s) => [Math.round(s.x / 2) * 2, +(Math.round(s.y / 1.5) * 1.5).toFixed(1), Math.round(s.z / 2) * 2];
// jarak terdengar tiap kejadian (m)
export const DENGAR = { st: 30, ld: 22, kn: 25, rl: 22, take: 20, throw: 25, bomb: 40 };
