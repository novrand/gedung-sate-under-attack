// Peluru menembus bahan tipis — dipakai server (menentukan kerusakan) dan klien (garis peluru dan bekasnya).
// Tiap senjata punya daya tembus (w.pen, setara meter kayu). Tiap bahan menghabiskannya sesuai tebal yang dilewati.
export const KERAS = { grass: 0.15, bilik: 0.5, wood: 1, darkwood: 1.1, woodpanel: 1, karpet: 1, ceiling: 2, genteng: 2, metal: 3, plaster: 3, sand: 4 };
const LAIN = 6, KULIT = 0.03, SISA = 0.9; // bahan lain (batu, lantai), harga tiap permukaan, tenaga yang selalu hilang per dinding
const jalan = { t: 0, ax: 0 };
// titik keluar garis dari kotak ke-i
function keluar(w, i, o, d) {
  const q = w.d, k = i * 6; let t = Infinity, ax = 0; for (let a = 0; a < 3; a++) if (d[a]) { const e = (q[k + a + (d[a] > 0 ? 3 : 0)] - o[a]) / d[a]; if (e < t) { t = e; ax = a; } }
  jalan.t = t; jalan.ax = ax; return jalan;
}
// Potongan garis yang lewat udara: [{ a, b, k, hit, out }]. a–b jarak dari penembak, k sisa tenaga (1 = penuh),
// hit permukaan yang dikenai di b, out permukaan tempat peluru keluar di a.
export function lintasan(w, wp, o, d, max = 160) {
  const S = []; let a = 0, k = 1, pen = wp.pen || 0, out = null; const p = [0, 0, 0], penuh = pen || 1;
  for (let n = 0; n < 4; n++) {
    for (let j = 0; j < 3; j++) p[j] = o[j] + d[j] * a; const h = w.ray(p[0], p[1], p[2], d[0], d[1], d[2], max - a), b = h ? a + h.t : max;
    const s = { a, b, k, hit: h && { nx: h.nx, ny: h.ny, nz: h.nz, i: h.i }, out }; S.push(s); if (!h || !pen) return S;
    // lewati kotak-kotak yang saling menempel sebagai satu dinding
    let t = b, i = h.i, ax = 0; pen -= KULIT;
    for (let g = 0; ; g++) {
      const e = keluar(w, i, o, d); ax = e.ax; pen -= Math.max(0, e.t - t) * (KERAS[w.boxes[i].m] ?? LAIN); t = Math.max(t, e.t) + 1e-4; if (pen <= 0 || t >= max || g > 5) return S;
      for (let j = 0; j < 3; j++) p[j] = o[j] + d[j] * t; const x = w.ray(p[0], p[1], p[2], d[0], d[1], d[2], 0.01); if (!x) break; i = x.i;
    }
    k = SISA ** (n + 1) * (1 - 0.7 * (1 - pen / penuh)); a = t; out = { nx: ax === 0 ? Math.sign(d[0]) : 0, ny: ax === 1 ? Math.sign(d[1]) : 0, nz: ax === 2 ? Math.sign(d[2]) : 0, i };
  }
  return S;
}
