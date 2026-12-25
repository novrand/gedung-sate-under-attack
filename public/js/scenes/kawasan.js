// Kawasan di sekitar Gedung Sate: gedung DPRD, Kantor Pos, masjid, Gasibu, dan latar kota dari data OpenStreetMap.
// Letak dan tapaknya dari data (sate-osm.js, © OpenStreetMap contributors, ODbL); tinggi dan rupa muka gedung perkiraan.
import * as THREE from 'three';
import { AREA, SERONG } from '/shared/maps/sate.js';
import { M, plain, gi, boxG, cbox, at, cyl, quad, geo, lathe, extrude } from '../gfx.js';
import { signTex } from '../textures.js';
import { BLD, ROAD, PARK, TREE } from './sate-osm.js';
const PI = Math.PI, L = -1.5;
const luas = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; } return a / 2; };
// tumpukan yang memutar dan memindahkan semua bentuk sebelum masuk ke B
const di = (B, x, y, z, ry) => ({ add(m, ...g) { B.add(m, ...g.flat().map((q) => at(q, x, y, z, ry))); return this; }, noShadow: B.noShadow });
// atap perisai di atas persegi panjang, bubungan searah sisi panjang
function perisai(B, m, x0, z0, x1, z1, y, h) {
  const X = x1 - x0 > z1 - z0, r = Math.min(x1 - x0, z1 - z0) / 2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, a = X ? [x0 + r, y + h, cz] : [cx, y + h, z0 + r], b = X ? [x1 - r, y + h, cz] : [cx, y + h, z1 - r];
  if (X) B.add(m, quad([x0, y, z1], [x1, y, z1], b, a), quad([x1, y, z0], [x0, y, z0], a, b), tri([x0, y, z0], [x0, y, z1], a), tri([x1, y, z1], [x1, y, z0], b));
  else B.add(m, quad([x1, y, z1], [x1, y, z0], a, b), quad([x0, y, z0], [x0, y, z1], b, a), tri([x0, y, z1], [x1, y, z1], b), tri([x1, y, z0], [x0, y, z0], a));
  const d = plain(0x2a211c, 0.8); B.add(d, X ? boxG(a[0], y + h - 0.08, cz - 0.16, b[0], y + h + 0.14, cz + 0.16) : boxG(cx - 0.16, y + h - 0.08, a[2], cx + 0.16, y + h + 0.14, b[2]));
}
const tri = (a, b, c) => { const g = quad(a, b, c, c); g.setIndex([0, 1, 2]); return g; };

// muka gedung di atas tapak bersudut banyak: jendela, tiang, pelipit
function muka(B, poly, dasarY, H, o) {
  if (luas(poly) > 0) poly = [...poly].reverse();
  const wall = o.wall || M('plaster'), glass = plain(0x141c22, 0.1, 0.15), fr = plain(o.frame ?? 0xe6e0d0, 0.7), trim = o.trim || wall, n = poly.length;
  for (let i = 0; i < n; i++) {
    const p = poly[i], q = poly[(i + 1) % n], y0 = Math.max(p[1], q[1]) <= 50 ? Math.max(0, dasarY) : dasarY, h = dasarY + H - y0, dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz), D = di(B, p[0], 0, p[1], Math.atan2(-dz, dx)); if (len < 0.5) continue;
    D.add(wall, boxG(0, y0 - 0.5, -0.3, len, y0 + h, 0)); D.add(M('andesite'), boxG(-0.06, y0 - 0.5, 0, len + 0.06, y0 + (o.base ?? 0.7), 0.08)); D.add(trim, boxG(-0.2, y0 + h - 0.45, 0, len + 0.2, y0 + h - 0.12, 0.22), boxG(-0.3, y0 + h - 0.12, 0, len + 0.3, y0 + h, 0.34));
    if (len < 2.6) continue;
    const k = Math.max(1, Math.round(len / o.bay)), w = len / k, fh = (h - 0.4) / o.lv;
    for (let f = 0; f < o.lv; f++) {
      const y = y0 + f * fh; if (f) D.add(trim, boxG(0, y + 0.12, 0, len, y + 0.34, 0.12));
      if (o.t === 'pita') { D.add(glass, boxG(0.3, y + 1.1, 0, len - 0.3, y + fh - 0.75, 0.03)); D.add(trim, boxG(0, y + fh - 0.75, 0, len, y + fh - 0.55, 0.75)); for (let j = 0; j <= k * 2; j++) { const x = Math.min(len - 0.12, Math.max(0.12, j * w / 2)); D.add(trim, boxG(x - 0.09, y + 0.34, 0, x + 0.09, y + fh - 0.55, j % 2 ? 0.3 : 0.6)); } continue; }
      for (let j = 0; j < k; j++) {
        const c = (j + 0.5) * w, hw = Math.min(o.win / 2, w * 0.36), a = y + (f ? 1.25 : 1.35), b = y + fh - (f ? 0.8 : 0.95);
        D.add(glass, boxG(c - hw, a, 0, c + hw, b, 0.025)); D.add(fr, boxG(c - hw - 0.12, a, 0, c - hw, b + 0.12, 0.1), boxG(c + hw, a, 0, c + hw + 0.12, b + 0.12, 0.1), boxG(c - hw, b, 0, c + hw, b + 0.12, 0.1), boxG(c - hw, a + (b - a) * 0.68, 0, c + hw, a + (b - a) * 0.68 + 0.07, 0.07), boxG(c - 0.04, a, 0, c + 0.04, b, 0.07)); D.add(trim, boxG(c - hw - 0.25, a - 0.16, 0, c + hw + 0.25, a, 0.2));
        if (o.lengkung && !f) { const s = new THREE.Shape(); s.absarc(0, 0, hw + 0.3, 0, PI); s.absarc(0, 0, hw + 0.02, PI, 0, true); D.add(trim, at(extrude(s, 0.14), c, b, 0)); const t = new THREE.Shape(); t.absarc(0, 0, hw, 0, PI); D.add(glass, at(extrude(t, 0.02), c, b, 0)); }
      }
      if (o.tiang) for (let j = 0; j <= k; j++) { const x = Math.min(len - 0.25, Math.max(0.25, j * w)); D.add(trim, boxG(x - 0.25, y + (f ? 0.34 : 0), 0, x + 0.25, y + fh - (f === o.lv - 1 ? 0.05 : -0.12), 0.18)); }
    }
  }
}
const papan = (B, rows, w, h, x, y, z, ry, bg, fg) => { const m = gi(new THREE.MeshStandardMaterial({ map: signTex(rows, bg, fg, 1024, Math.round(1024 * h / w)), roughness: 0.7 })); m.userData.sc = 1; B.add(m, at(new THREE.PlaneGeometry(w, h), x, y, z, ry)); };

export function tetangga(B, { jalur }) {
  const gt = M('roof', { color: 0xc98a6c }), slate = M('roof'), pl = M('plaster'), putih = plain(0xe8e6de, 0.75);
  const atap = (m, x0, z0, x1, z1, y, h, e = 1.3) => { B.add(plain(0x6b5a48, 0.9), boxG(x0 - e, y - 0.12, z0 - e, x1 + e, y + 0.06, z1 + e)); perisai(B, m, x0 - e, z0 - e, x1 + e, z1 + e, y + 0.06, h); };
  // DPRD Provinsi Jawa Barat
  muka(B, [[46, 42], [86, 42], [86, 66], [66, 66], [66, 82], [86, 82], [86, 104], [46, 104]], L, 10.1, { lv: 2, bay: 4.4, win: 2, t: 'pita', trim: putih, wall: putih, base: 1 });
  atap(gt, 46, 42, 66, 104, 8.6, 6); atap(gt, 60, 42, 86, 66, 8.6, 6.2); atap(gt, 60, 82, 86, 104, 8.6, 5.6);
  papan(B, [['DPRD PROVINSI JAWA BARAT', 78]], 11, 1.1, 45.2, 5.1, 78, -PI / 2, '#3a2a17', '#f1dfae');
  // Kantor Pusat Pos Indonesia, sayap lurus dan sayap serong
  const o = { lv: 2, bay: 4, win: 1.7, lengkung: 1, tiang: 1, frame: 0x5d3a22 }; muka(B, [[-46, 46], [-46, 105], [-81, 105], [-81, 46]], L, 10.1, o);
  const [a, b] = [SERONG.a, SERONG.b], S = [a, b, [-118, 33], [-90, 60]]; muka(B, S, 0, 8.6, o);
  atap(slate, -81, 46, -46, 105, 8.6, 9.5, 1.1);
  { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), D = di(B, a[0], 0, a[1], Math.atan2(-dz, dx)); D.add(plain(0x6b5a48, 0.9), boxG(-1.1, 8.48, -26, l + 1.1, 8.66, 1.1)); perisai(D, slate, -1.1, -26, l + 1.1, 1.1, 8.66, 7.4); }
  papan(B, [['MUSEUM POS INDONESIA', 84]], 9, 1.1, -45.6, 5.1, 74, PI / 2, '#8a3d10', '#fff2d8');
  // pos satpam dan pos polisi
  for (const [x0, z0, x1, z1, h] of [[36, 95.5, 41, 100.5, 3], [-79, 121.4, -75, 124, 2.9]]) { muka(B, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], L, h, { lv: 1, bay: 2.4, win: 1.3, wall: pl, base: 0.35 }); atap(gt, x0, z0, x1, z1, L + h, 1.1, 0.6); }
  // Masjid Al-Muttaqin (di luar batas main)
  const mj = [[113, 70], [75, 33], [98, 10], [136, 47]]; muka(B, mj, 0, 9.6, { lv: 2, bay: 4.6, win: 1.6, lengkung: 1, tiang: 1, wall: putih, frame: 0x7a6a45, base: 0.9 });
  { const D = di(B, 105.5, 0, 40, -Math.atan2(37, 38)), tg = M('roof', { color: 0xb9a08c }); D.add(putih, boxG(-27.6, 9.5, -17.3, 27.6, 9.9, 17.3)); perisai(D, tg, -27.6, -17.3, 27.6, 17.3, 9.9, 5); D.add(putih, boxG(-11, 11, -8, 11, 15.6, 8)); perisai(D, tg, -12.4, -9.4, 12.4, 9.4, 15.6, 5.4); D.add(plain(0xc99a35, 0.35, 0.8), at(new THREE.SphereGeometry(0.5, 12, 8), 0, 21.4, 0), at(cyl(0.05, 0.08, 1.8, 6), 0, 22.4, 0)); }
  B.add(putih, at(lathe([[2, 0], [2, 1.2], [1.5, 1.4], [1.3, 19], [2.1, 19.6], [2.1, 20.6], [1.2, 20.8], [1.1, 24.5], [1.5, 24.8], [0.05, 28.6]], 12), 82, 0, 21));
  // Sekretariat Daerah
  muka(B, [[108, -27], [168, -27], [168, 19], [108, 19]], 0, 15, { lv: 4, bay: 5, win: 2, t: 'pita', wall: putih, trim: putih, base: 1 }); atap(gt, 108, -27, 168, 19, 15, 7, 1.4);
}

// Lapangan Gasibu, lintasan lari, dan garis lapangan tenis
const LARI = [[10, 292], [20, 287], [25, 282], [28, 274], [30, 269], [30, 260], [31, 187], [29, 181], [28, 177], [25, 172], [22, 168], [17, 164], [11, 162], [6, 161], [-5, 160], [-12, 162], [-18, 165], [-22, 169], [-26, 174], [-30, 180], [-31, 187], [-30, 270], [-26, 279], [-18, 287], [-13, 290], [-7, 293], [5, 294], [10, 292]];
export const tenis = (B) => { const c = plain(0x2f5d4a, 0.85), w = plain(0xe9e7de, 0.7), l = 10.7, s = 4.95, y = 0.03; B.add(plain(0x7c3f2c, 0.9), boxG(-7.4, 0.005, -15.8, 7.4, 0.02, 15.8)); B.add(c, boxG(-s, 0.01, -l, s, 0.026, l)); const g = (x0, z0, x1, z1) => B.add(w, boxG(x0, 0.02, z0, x1, y, z1)); for (const q of [-1, 1]) { g(q * s - 0.04, -l, q * s + 0.04, l); g(q * 3.7 - 0.04, -l, q * 3.7 + 0.04, l); g(-s, q * l - 0.04, s, q * l + 0.04); g(-3.7, q * 5.76 - 0.04, 3.7, q * 5.76 + 0.04); B.add(plain(0x24282c, 0.5, 0.6), at(cyl(0.05, 0.05, 1.05, 8), q * 5.6, 0.52, 0)); } g(-0.04, -5.76, 0.04, 5.76); const net = plain(0x14181a, 0.9, 0, { transparent: true, opacity: 0.4, depthWrite: false }); B.noShadow.add(net); B.add(net, boxG(-5.6, 0.06, -0.008, 5.6, 0.9, 0.008)); B.add(w, boxG(-5.6, 0.88, -0.02, 5.6, 0.95, 0.02)); };

// ── latar kota ──
const rapat = (l) => { const o = []; for (let i = 0; i < l.length; i += 2) o.push([l[i], l[i + 1]]); return o; }, dasar = (z) => (z > 50 ? L : 0);
const bidang = (p, y) => { const g = new THREE.ShapeGeometry(new THREE.Shape(p.map((q) => new THREE.Vector2(q[0], -q[1])))); g.rotateX(-PI / 2); g.translate(0, y, 0); return g; };
const pita = (p, w, y) => { const P = [], N = [], U = [], I = []; let s = 0; p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l * w / 2, dz = (b[1] - a[1]) / l * w / 2; if (i) s += Math.hypot(q[0] - a[0], q[1] - a[1]); P.push(q[0] + dz, y + dasar(q[1]), q[1] - dx, q[0] - dz, y + dasar(q[1]), q[1] + dx); N.push(0, 1, 0, 0, 1, 0); U.push(0, s, w, s); if (i) { const t = i * 2; I.push(t - 2, t - 1, t, t - 1, t + 1, t); } }); return geo(P, N, U, I); };
export function latar(B, dinding, atap, warna) {
  const [x0, z0, x1, z1] = AREA, R = 520, tanah = warna(0x4c5138), keras = (c, k) => { const m = warna(c); m.polygonOffset = true; m.polygonOffsetFactor = -k; m.polygonOffsetUnits = -k * 40; m.side = THREE.DoubleSide; return m; }, aspal = keras(0x3b3c3e, 3), rumput = keras(0x414d2c, 1), merah = keras(0x8a3f2d, 2), lap = keras(0x3f6b57, 2);
  const hx = x1 + 6, k = (a, b, c, d) => { for (const [p, q, y] of [[Math.max(b, 50), d, L], [b, Math.min(d, 50), 0]]) if (q > p) B.add(tanah, quad([a, y - 0.12, q], [c, y - 0.12, q], [c, y - 0.12, p], [a, y - 0.12, p])); };
  k(-R, z1 + 2, R, R); k(-R, -R, R, z0 - 16); k(-R, z0 - 16, -hx, z1 + 2); k(hx, z0 - 16, R, z1 + 2);
  for (const q of ROAD) B.add(aspal, pita(rapat(q.slice(1)), q[0], 0.02));
  for (const q of PARK) { const p = rapat(q.slice(1)); B.add(q[0] ? lap : rumput, bidang(p, dasar(p[0][1]) - 0.04)); }
  B.add(merah, pita(LARI, 6, 0));
  for (const q of BLD) {
    let p = rapat(q.slice(2)); if (luas(p) > 0) p = p.reverse(); const [h, v] = q, n = p.length, cx = p.reduce((s, r) => s + r[0], 0) / n, cz = p.reduce((s, r) => s + r[1], 0) / n, y = dasar(cz), m = dinding[v % dinding.length];
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; B.add(m, quad([a[0], y - 1, a[1]], [b[0], y - 1, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]])); }
    const A = -luas(p); let cembung = true; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], c = p[(i + 2) % n]; if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0.5) cembung = false; }
    const r = atap[v % atap.length]; if (cembung && A < 900 && h < 13) { const t = Math.min(4.5, 1.2 + Math.sqrt(A) * 0.14), e = p.map((c) => [cx + (c[0] - cx) * 1.06, cz + (c[1] - cz) * 1.06]); for (let i = 0; i < n; i++) { const a = e[i], b = e[(i + 1) % n]; B.add(r, tri([a[0], y + h, a[1]], [b[0], y + h, b[1]], [cx, y + h + t, cz])); } } else B.add(v % 3 ? r : m, bidang(p, y + h));
  }
}
const jarak = (x, z) => Math.hypot(Math.max(AREA[0] - x, 0, x - AREA[2]), Math.max(AREA[1] - z, 0, z - AREA[3]));
latar.pohon = rapat(TREE).map(([x, z]) => [x, z, jarak(x, z) < 42, dasar(z) + 0.6]);
