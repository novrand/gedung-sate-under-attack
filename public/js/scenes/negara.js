// Pemandangan peta Gedung Negara Sumedang: gedung utama, selasar, keraton, kantor, kolam Empang, Lingga, dan latarnya.
// Bentuknya mengikuti denah di shared/maps/negara.js; semua model dibuat dari kode.
import * as THREE from 'three';
import { boxes, walls, lamps, F, TOP, O1, O2, O3, KB, POND, GATES, WH } from '/shared/maps/negara.js';
import { M, plain, gi, boxG, cbox, at, lathe, cyl, quad, extrude, tex } from '../gfx.js';
import { signTex } from '../textures.js';
const PI = Math.PI;

export const TUFTS = [[-30.4, 31, -20.6, 49], [10.2, 32, 30.6, 49], [-63, 31.4, -51, 45.4], [-44, 31.4, -31.6, 45.4], [-65, -61, -26, -29], [-26, -61, 24, -47], [26, -61, 47, -37], [57.4, -60, 65, 48], [32, 26, 47, 48], [-63.4, -27, -60.6, -8]];
// alun-alun dan masjid dibiarkan kosong dari rumah-rumah latar
export const CITY = { tall: 0, leaf: 0x3d5529, skip: (x, z, w = 0) => (Math.abs(x) < 56 + w && z > 74 && z < 128 + w) || (Math.hypot(x - 86, z - 104) < 24 + w) };

export function build(S) {
  const { scene, B, flat, curb, fence, siteTex, letters, wheel, V } = S;
  const pl = M('plaster'), ce = M('ceiling', { normalScale: new THREE.Vector2(0.25, 0.25) }), wd = M('wood', { color: new THREE.Color(1.12, 1.5, 1.75) }), dw = M('darkwood', { color: new THREE.Color(1.5, 1.4, 1.25) }), mat = (m) => (m === 'wood' ? wd : m === 'darkwood' ? dw : M(m)), gt = M('genteng'), st = M('stone'), white = plain(0xe4e2da, 0.45), green = plain(0x1d4b39, 0.42), dark = plain(0x0d0c0b, 0.75), iron = plain(0x17181a, 0.45, 0.7), ridge = plain(0x8c4029, 0.8), gold = plain(0xb98a35, 0.35, 0.75), glass = plain(0x141a1f, 0.1, 0.1);
  const clear = plain(0x9fb4bd, 0.05, 0, { transparent: true, opacity: 0.15, depthWrite: false }); B.noShadow.add(clear);
  const bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4.9, 3.5) }); B.noShadow.add(bulb);
  extras(V, wheel);

  // ───── tanah ─────
  const grass = M('grass'), pav = M('paving'), asp = M('asphalt'), [px0, pz0, px1, pz1] = POND;
  flat(grass, -70, -66, 70, pz0, 0, 6); flat(grass, -70, pz0, px0, pz1, 0, 4); flat(grass, px1, pz0, 70, pz1, 0, 4); flat(grass, -70, pz1, 70, 50, 0, 8); flat(pav, -70, 50, 70, 80, 0, 4);
  const road = (x0, z0, x1, z1, y = 0.02, m = asp) => flat(m, x0, z0, x1, z1, y);
  road(-70, 52.6, 70, 61, 0.02); road(-9.6, 20, 9.6, 52.6, 0.022); road(-19.4, 21.4, 31, 30.6, 0.024); road(16.6, -17, 31.4, 21.4, 0.021); road(48.4, -62, 56.4, 52.6, 0.019); road(31, 26.4, 48.4, 31, 0.018); road(16.6, -31, 48.4, -17, 0.017);
  road(-19.6, -30, -16.2, 21.4, 0.018, pav); road(-30.6, -30, -27.2, 48, 0.018, pav); road(-24, -46, -1, -27.6, 0.016, pav); road(-24, -34.6, 26, -26, 0.017, pav); road(24.4, -47, 26, -34, 0.016, pav);
  const bata = M('tegel', { color: 0xd8b8a8 }); road(-50, 30, -45, 52.6, 0.02, bata); road(-58, 30.6, -31, 32.4, 0.018, bata); road(-57.6, -8, -31.4, 13, 0.02, pav); road(-42.6, -28.6, -38.4, -8, 0.018, bata); road(-37, 13, -31.4, 32, 0.017, pav); road(-31.2, 31.8, -16, 35.2, 0.019, pav);
  for (let i = 0; i < 9; i++) road(-9.5 + i * 2.12, 44.6, -8.44 + i * 2.12, 49.4, 0.03, plain(0xcfcdc4, 0.8)); // belang putih di gerbang
  for (let x = -66; x < 66; x += 5) road(x, 56.7, x + 2.4, 56.86, 0.03, plain(0xd6d4cb, 0.8));
  for (const s of [-1, 1]) { const c = (a, b, z0, z1) => (s > 0 ? curb(a, z0, b, z1) : curb(-b, z0, -a, z1)); c(9.7, 9.9, 31, 47.4); c(9.9, s > 0 ? 30.6 : 19.4, 30.7, 30.9); } curb(-66, 52.4, -10, 52.6); curb(10, 52.4, 48, 52.6); curb(-66, 61, 66, 61.2); curb(48.2, -44, 48.4, 26); curb(56.4, -60, 56.6, 48); curb(31.2, -9, 31.4, 24);

  // ───── kotak yang terlihat ─────
  for (const b of boxes) {
    const [x0, y0, z0] = b.a, [x1, y1, z1] = b.b;
    if (b.vis) {
      if (b.slab) B.add(M('tegel'), boxG(x0, y1 - 0.03, z0, x1, y1, z1)).add(ce, boxG(x0, y0, z0, x1, y1 - 0.03, z1)); else B.add(mat(b.m), boxG(...b.a, ...b.b));
      if (b.cap) B.add(pl, boxG(x0 - 0.05, y1, z0 - 0.05, x1 + 0.05, y1 + 0.07, z1 + 0.05));
      if (b.pillar) { const e = (y, h, o) => B.add(pl, boxG(x0 - o, y, z0 - o, x1 + o, y + h, z1 + o)); e(y0, 0.75, 0.11); e(y0 + 0.75, 0.08, 0.06); e(y1 - 0.62, 0.09, 0.05); e(y1 - 0.3, 0.12, 0.07); e(y1 - 0.18, 0.18, 0.14); }
      if (b.post) B.add(st, boxG(x0 - 0.1, y0, z0 - 0.1, x1 + 0.1, y0 + 0.16, z1 + 0.1)).add(dw, boxG(x0 - 0.05, y1 - 0.2, z0 - 0.05, x1 + 0.05, y1, z1 + 0.05));
      if (b.deck) for (const x of [0.6, 1.3]) B.add(dw, boxG(x, -0.8, z0 + 0.3, x + 0.14, y0, z0 + 0.44), boxG(x, -0.8, z1 - 0.44, x + 0.14, y0, z1 - 0.3));
    }
    if (b.rail && b.m === 'wood') { const X = x1 - x0 > z1 - z0, n = Math.round(Math.max(x1 - x0, z1 - z0) / 0.16); B.add(dw, boxG(x0, y1 - 0.07, z0 - 0.02, x1, y1, z1 + 0.02), boxG(x0, y0 + 0.08, z0 + 0.02, x1, y0 + 0.14, z1 - 0.02)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; B.add(wd, X ? boxG(x0 + (x1 - x0) * t - 0.02, y0 + 0.1, z0 + 0.03, x0 + (x1 - x0) * t + 0.02, y1 - 0.05, z1 - 0.03) : boxG(x0, y0, z0, x1, y1, z1)); } }
    else if (b.rail) B.add(pl, boxG(x0, y0, z0, x1, y1, z1), boxG(x0 - 0.05, y1, z0, x1 + 0.05, y1 + 0.07, z1));
  }
  const fl = (m, x0, z0, x1, z1, y, t = 0.06) => B.add(m, boxG(x0, y - t, z0, x1, y, z1));
  fl(M('marmer'), -16, -26, 16, 18, F); B.add(M('marmer'), boxG(-8.6, 0, 18, 8.6, F, 20.4)); fl(M('tegel'), -59, 14, -37, 30, F); fl(M('tegel'), 32, -10, 44, 24, O1); fl(M('tegel'), -27, -28, -20, 14, O1); fl(M('tegel'), -38.6, -15.4, -32.4, -7.4, O1); fl(M('paving'), 30, -36, 44, -24, 0.12);
  for (const [x0, z0, x1, z1, h, m] of [[-16.12, -26.12, 16.12, 18.12, F, st], [-59.1, 13.9, -36.9, 30.1, F, st], [-27.05, -28.05, -19.95, 14.05, O1, st], [31.95, -10.05, 44.05, 24.05, O1, st], [-38.7, -15.5, -32.3, -7.3, O1, st]]) B.add(m, boxG(x0, 0, z0, x1, h - 0.06, z1));

  // ───── dinding ─────
  for (const w of walls) {
    const h = w.t / 2, X = w.ax === 'x', body = w.m === 'wood' ? wd : pl;
    const put = (g) => { if (!X) { g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, w.c, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1)); } else g.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, w.c)); return g; }; // lokal: u, y, d = +z / +x
    const U = (v) => (X ? v : -v), L = U(X ? w.a0 : w.a1), R = U(X ? w.a1 : w.a0), ops = w.ops.map((o) => ({ ...o, c: U(o.c) })).sort((a, b) => a.c - b.c), f = w.ext || 1;
    const sh = new THREE.Shape(); sh.moveTo(L, w.y0); const out = (s, o) => { const l = o.c - o.w / 2, r = o.c + o.w / 2; if (o.k === 'arch') { const sp = o.y1 - o.w / 2; s.lineTo(l, sp); s.absarc(o.c, sp, o.w / 2, PI, 0, true); s.lineTo(r, o.y0); } else { s.lineTo(l, o.y1); s.lineTo(r, o.y1); s.lineTo(r, o.y0); } };
    for (const o of ops) if (o.y0 <= w.y0 + 0.01) { sh.lineTo(o.c - o.w / 2, w.y0); out(sh, o); } sh.lineTo(R, w.y0); sh.lineTo(R, w.y1); sh.lineTo(L, w.y1); sh.closePath();
    for (const o of ops) if (o.y0 > w.y0 + 0.01) { const p = new THREE.Path(); p.moveTo(o.c - o.w / 2, o.y0); out(p, o); p.closePath(); sh.holes.push(p); }
    B.add(body, put(at(extrude(sh, w.t), 0, 0, -h)));
    const bx = (m, u0, y0, d0, u1, y1, d1) => B.add(m, put(boxG(u0, y0, Math.min(d0, d1), u1, y1, Math.max(d0, d1))));
    for (const o of ops) opening(o, h, f, bx, (m, g) => B.add(m, put(g)), w);
    if (w.b === 'bk' && w.ext) for (let u = L; u <= R + 0.01; u += (R - L) / Math.round((R - L) / 3)) bx(dw, u - 0.09, KB, -0.13, u + 0.09, w.y1, 0.13), bx(dw, L, KB + 0.62, f * 0.08, R, KB + 0.7, f * 0.11);
    if (w.b === 'gn' && w.ext) { bx(pl, L, 4.55, f * h, R, 4.7, f * (h + 0.08)); bx(pl, L, 4.78, f * h, R, 5, f * (h + 0.14)); for (let u = L; u <= R + 0.01; u += R - L) bx(pl, u - 0.35, F, f * h, u + 0.35, 4.6, f * (h + 0.07)); }
    if (w.b === 'sm' && w.row === 'arcade') { bx(pl, L, 3.95, f * h, R, 4.08, f * (h + 0.07)); }
    if (w.b === 'gn' && !w.ext) bx(white, L, 4.86, -h - 0.05, R, 5, h + 0.05);
  }
  function opening(o, h, f, bx, raw, w) {
    const l = o.c - o.w / 2, r = o.c + o.w / 2, s = o.st, fr = s === 'gpane' || s === 'green' || s === 'awn' ? green : s === 'teak' ? dw : s === 'wood' ? wd : w.m === 'wood' ? dw : white, sp = o.k === 'arch' ? o.y1 - o.w / 2 : o.y1;
    if (o.k === 'arch') {
      const ring = (ri, ro, z0, z1, m) => { const q = new THREE.Shape(); q.moveTo(o.c - ro, sp); q.absarc(o.c, sp, ro, PI, 0, true); q.lineTo(o.c + ri, sp); q.absarc(o.c, sp, ri, 0, PI, false); q.closePath(); raw(m, at(extrude(q, Math.abs(z1 - z0)), 0, 0, Math.min(z0, z1))); };
      for (const q of w.ext ? [f] : [-1, 1]) { ring(o.w / 2, o.w / 2 + 0.16, q * h, q * (h + 0.05), pl); for (const [a, b] of [[l - 0.18, l + 0.04], [r - 0.04, r + 0.18]]) bx(pl, a, sp - 0.16, -h - 0.05, b, sp + 0.02, h + 0.05); }
      if (o.y0 > w.y0 + 0.1) bx(st, l - 0.05, o.y0, -h - 0.05, r + 0.05, o.y0 + 0.07, h + 0.05); return;
    }
    const cas = 0.1; for (const [a, b, c, d] of [[l - cas, l, o.y0, o.y1 + cas], [r, r + cas, o.y0, o.y1 + cas], [l, r, o.y1, o.y1 + cas]]) bx(fr, a, c, -h - 0.03, b, d, h + 0.03);
    if (s === 'gap') return;
    if (o.f === 'solid') { bx(fr, l, o.y0, -0.05, r, o.y1, 0.05); for (const q of [l + 0.1, o.c + 0.05]) for (let k = 0; k < 2; k++) bx(fr, q, o.y0 + 0.15 + k * 1.1, -0.075, q + o.w / 2 - 0.15, o.y0 + 1.1 + k * 1.1, 0.075); return; }
    if (o.f === 'open') { for (const q of [-1, 1]) { const W = o.w / 2 - 0.05, H = o.y1 - o.y0 - 0.03, g = [cbox(W, H, 0.05), at(cbox(W - 0.24, H * 0.42, 0.075), 0, -H * 0.24), at(cbox(W - 0.24, H * 0.3, 0.075), 0, H * 0.26)]; for (const k of g) { at(k, q * W / 2, 0, 0); at(k, 0, 0, 0, q * f * PI * 0.46); at(k, o.c - q * (o.w / 2 - 0.03), o.y0 + H / 2 + 0.01, -f * h * 0.6); raw(fr === white ? wd : fr, k); } } return; } // daun pintu terbuka ke dalam
    // jendela kotak-kotak
    const n = Math.max(2, Math.round(o.w / 0.55)), ty = o.y1 - 0.55; bx(fr, l, ty - 0.04, -0.05, r, ty + 0.04, 0.05); bx(fr, l, o.y0, -0.05, r, o.y0 + 0.07, 0.05);
    for (let i = 0; i <= n; i++) { const u = l + (r - l) * i / n, t = i === 0 || i === n || i * 2 === n ? 0.045 : 0.018; bx(fr, u - t, o.y0, -0.04, u + t, o.y1, 0.04); } for (let y = o.y0 + 0.5; y < ty - 0.2; y += 0.5) bx(fr, l, y - 0.017, -0.03, r, y + 0.017, 0.03);
    raw(clear, quad([l, o.y0, 0], [r, o.y0, 0], [r, o.y1, 0], [l, o.y1, 0])); bx(fr === dw ? dw : pl, l - 0.16, o.y0 - 0.1, f * (h - 0.05), r + 0.16, o.y0, f * (h + 0.12));
    if (s === 'gpane' || s === 'teak') for (const q of [-1, 1]) { const a = q < 0 ? l - o.w / 2 - 0.1 : r + 0.1, b = a + o.w / 2; for (const [u0, u1, y0, y1] of [[a, a + 0.07, o.y0, o.y1], [b - 0.07, b, o.y0, o.y1], [a, b, o.y0, o.y0 + 0.09], [a, b, o.y1 - 0.09, o.y1], [a, b, (o.y0 + o.y1) / 2 - 0.04, (o.y0 + o.y1) / 2 + 0.04]]) bx(fr, u0, y0, f * h, u1, y1, f * (h + 0.06)); for (let y = o.y0 + 0.12; y < o.y1 - 0.12; y += 0.085) bx(fr, a + 0.06, y, f * (h + 0.01), b - 0.06, y + 0.045, f * (h + 0.045)); }
    if (s === 'awn') { const y = o.y1 + 0.5, e = 1.25, d0 = f * h, d1 = f * (h + e), P = (a, b, c, d) => raw(green, f > 0 ? quad(a, b, c, d) : quad(b, a, d, c)); P([l - 0.3, y - 0.75, d1], [r + 0.3, y - 0.75, d1], [r + 0.3, y, d0], [l - 0.3, y, d0]); P([r + 0.3, y - 0.77, d1], [l - 0.3, y - 0.77, d1], [l - 0.3, y - 0.02, d0], [r + 0.3, y - 0.02, d0]); const L2 = Math.hypot(e, 0.75), n2 = Math.round((o.w + 0.6) / 0.13); for (let i = 0; i <= n2; i++) raw(green, at(cbox(0.045, 0.03, L2), l - 0.3 + (o.w + 0.6) * i / n2, y - 0.36, (d0 + d1) / 2, 0, f * Math.atan2(0.75, e))); for (const u of [l - 0.2, r + 0.2]) raw(iron, at(cbox(0.03, 0.03, e), u, y - 0.8, (d0 + d1) / 2)); }
  }

  // ───── atap ─────
  const beam = (m, a, b, w = 0.26, t = 0.17) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (L < 0.1) return; const g = cbox(w, t, L); g.applyMatrix4(new THREE.Matrix4().lookAt(new THREE.Vector3(...a), new THREE.Vector3(...b), new THREE.Vector3(0, 1, 0))); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.04, (a[2] + b[2]) / 2); B.add(m, g); };
  // limasan: eaves persegi pada y, bubungan setinggi h; inn = jarak bubungan dari tepi
  const hip = (x0, z0, x1, z1, y, h, { inn, sof = ce, fas = white, fin = 0 } = {}) => {
    const X = x1 - x0 > z1 - z0, half = (X ? z1 - z0 : x1 - x0) / 2, i = inn ?? half, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, Y = y + h, a = X ? [x0 + i, Y, cz] : [cx, Y, z0 + i], b = X ? [x1 - i, Y, cz] : [cx, Y, z1 - i], c = [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]];
    if (X) B.add(gt, quad(c[0], c[1], b, a), quad(c[1], c[2], b, b), quad(c[2], c[3], a, b), quad(c[3], c[0], a, a)); else B.add(gt, quad(c[0], c[1], b, b), quad(c[1], c[2], a, b), quad(c[2], c[3], a, a), quad(c[3], c[0], b, a));
    for (const [p, q] of X ? [[c[0], a], [c[3], a], [c[1], b], [c[2], b], [a, b]] : [[c[0], b], [c[1], b], [c[2], a], [c[3], a], [a, b]]) beam(ridge, p, q);
    if (sof) B.add(sof, boxG(x0 + 0.05, y - 0.1, z0 + 0.05, x1 - 0.05, y - 0.05, z1 - 0.05)); B.add(fas, boxG(x0, y - 0.2, z1 - 0.05, x1, y + 0.02, z1), boxG(x0, y - 0.2, z0, x1, y + 0.02, z0 + 0.05), boxG(x0, y - 0.2, z0, x0 + 0.05, y + 0.02, z1), boxG(x1 - 0.05, y - 0.2, z0, x1, y + 0.02, z1));
    if (fin) for (const p of [a, b]) B.add(ridge, at(lathe([[0.16, 0], [0.2, 0.1], [0.1, 0.2], [0.16, 0.34], [0.03, 0.62], [0, 0.66]], 8), p[0], p[1] + 0.05, p[2]));
  };
  hip(-17.7, -27.7, 17.7, 19.5, TOP + 0.4, 6.4, { fin: 1 }); hip(-28, -29, -19.3, 15, O1 + 3.35, 2.1, { fas: dw });
  // Srimanganti: limasan genteng, serambi depan beratap seng hijau
  hip(-60.5, 12.7, -35.5, 27.7, 5, 4.6, { fin: 1 }); { const g2 = plain(0x33473d, 0.55, 0.35); B.add(g2, quad([-60.2, 4.35, 31.6], [-35.8, 4.35, 31.6], [-35.8, 5.15, 27], [-60.2, 5.15, 27])); for (let i = 0; i <= 122; i++) B.add(g2, at(cbox(0.05, 0.035, 4.67), -60.2 + i * 0.2, 4.77, 29.3, 0, Math.atan2(0.8, 4.6))); B.add(green, boxG(-60.2, 4.18, 31.55, -35.8, 4.38, 31.62)); for (const x of [-60.2, -35.85]) B.add(ce, quad([x, 4.35, 31.6], [x, 5.15, 27], [x, 4.35, 27], [x, 4.35, 27])); for (const s of [-1, 1]) for (const [r, z] of [[0.5, 30.7], [0.32, 29.7]]) B.add(white, at(new THREE.TorusGeometry(r, 0.03, 5, 18, 5), -48 + s * 12.2, 3.9, z, PI / 2)); }
  hip(-61.8, -25.8, -40.2, -8.4, KB + 3.35, 4.7, { sof: wd, fas: dw, inn: 6.2, fin: 1 }); hip(-63.9, -8.2, -57.2, 11.2, 3.6, 2.3, { sof: wd, fas: dw }); hip(-39.6, -16.4, -31.4, -6.4, 3.3, 2.6, { sof: wd, fas: dw, fin: 1 });
  hip(30.8, -11.2, 45.2, 25.2, 10.6, 3.2); hip(28.9, -37.1, 45.1, -22.9, 3.75, 2, { sof: ce }); hip(-6, -45, 2.6, -37, 3.1, 2.4, { sof: wd, fas: dw, fin: 1 });

  // ───── Gedung Negara: serambi mobil & isi aula ─────
  B.add(pl, boxG(-8.8, 4.3, 18, 8.8, 4.45, 25.8), boxG(-9, 4.45, 18, 9, 5.05, 26), boxG(-9.15, 5.05, 18, 9.15, 5.17, 26.15)); letters(B, plain(0x5b4a2e, 0.4, 0.5), [0, 4.47, 26.05], 'GEDUNG NEGARA', 0.34, false);
  B.add(pl, boxG(-0.75, 5.17, 25.4, 0.75, 5.5, 26), at(lathe([[0, 0], [0.62, 0], [0.5, 0.35], [0.58, 0.75], [0.3, 1.05], [0, 1.1]], 14), 0, 5.45, 25.7, 0, 0, 0, [1, 1, 0.3])); B.add(gold, at(cyl(0.3, 0.3, 0.06, 18), 0, 5.95, 25.9, 0, PI / 2)); B.add(iron, at(cyl(0.02, 0.03, 3.4, 6), 0, 7.6, 25.6));
  const kain = plain(0x4a2413, 0.9), kr = plain(0xc9b182, 0.9); // tirai batik cokelat di lengkung aula
  for (const [x, z, w, ry] of [[0, 8.8, 4.4, 0], [8.8, -2.6, 3, PI / 2], [-8.8, -2.6, 3, PI / 2]]) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) B.add(i % 2 ? kr : kain, at(cbox(0.11, 3.1, 0.09), s * (w / 2 + 0.06 + i * 0.1), 0, (i % 2) * 0.03, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, F + 1.6, z)));
  for (let i = 0; i < 26; i++) B.add(i % 2 ? plain(0x8f1818, 0.9) : plain(0x6d1010, 0.9), at(cbox(0.2, 3.3, 0.08), -2.6 + i * 0.208, F + 2.1, -14.78 + (i % 2) * 0.03)); B.add(gold, boxG(-2.8, 4.3, -14.86, 2.8, 4.42, -14.66));
  for (const s of [-1, 1]) { const X = s * 3.6; B.add(gold, at(cyl(0.02, 0.03, 2.4, 8), X, F + 1.6, -14.2)); for (const [c, y] of [[0xb51f1f, 2.36], [0xe8e6df, 1.96]]) B.add(plain(c, 0.85), at(cbox(0.34, 0.42, 0.12), X + 0.15, F + y, -14.2, 0.3)); }
  for (const s of [-1, 1]) for (const z of [-13.2, -7.2, 2, 7.2]) { B.add(dw, at(cbox(0.05, 0.95, 1.25), s * 8.82, 2.9, z)); B.add(plain([0x6f7b52, 0x8a6b45, 0x5c6e80, 0x7d5a48][Math.abs(Math.round(z)) % 4], 0.6), at(cbox(0.03, 0.75, 1.05), s * 8.79, 2.9, z)); }
  // plafon aula bersusun
  B.add(white, boxG(-6.6, TOP - 0.12, -12.5, -6.3, TOP, 6.5), boxG(6.3, TOP - 0.12, -12.5, 6.6, TOP, 6.5), boxG(-6.6, TOP - 0.12, 6.2, 6.6, TOP, 6.5), boxG(-6.6, TOP - 0.12, -12.5, 6.6, TOP, -12.2)); B.add(ce, boxG(-15.8, TOP, -25.8, 15.8, TOP + 0.1, 17.8), boxG(-26.7, 3.4, -27.7, -22.8, 3.5, 13.7), boxG(-58.6, 4.6, 14.4, -37.4, 4.7, 26.3), boxG(-58.7, 4.2, 26.7, -37.3, 4.28, 29.7)); B.add(wd, boxG(-59.9, KB + 3.1, -23.8, -42.1, KB + 3.2, -10));

  // ───── lampu ─────
  for (const l of lamps) { const [x, y, z] = l.p, big = l.i > 40, top = z > 18 && x > -20 ? 4.3 : x < -22 && x > -27 ? 3.4 : x < -36 && z > 26.6 ? 4.2 : x < -36 && z > 14 ? 4.6 : x < -40 ? KB + 3.1 : x < -30 ? 3.2 : x > 29 && z < -22 ? 3.65 : x > 30 ? (y > 4 ? 7 : 3.5) : TOP; B.add(dw, at(cyl(0.018, 0.018, top - y, 5), x, (top + y) / 2, z)); if (big) { for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; B.add(bulb, at(new THREE.SphereGeometry(0.09, 8, 6), x + Math.cos(a) * 0.62, y, z + Math.sin(a) * 0.62)); } B.add(gold, at(new THREE.TorusGeometry(0.62, 0.03, 6, 24), x, y - 0.1, z, 0, PI / 2), at(cbox(1.24, 0.03, 0.03), x, y - 0.1, z), at(cbox(0.03, 0.03, 1.24), x, y - 0.1, z), at(cyl(0.05, 0.09, 0.45, 8), x, y, z)); } else B.add(bulb, at(new THREE.SphereGeometry(0.13, 12, 8), x, y, z)).add(dw, at(cyl(0.05, 0.18, 0.1, 10), x, y + 0.14, z)); }

  // ───── keraton: tembok bergenteng & gerbang ─────
  for (const { ax, c, a, b, gs } of GATES) {
    const X = ax === 'x', P = (u0, y0, d0, u1, y1, d1) => (X ? boxG(u0, y0, c + d0, u1, y1, c + d1) : boxG(c + d0, y0, u0, c + d1, y1, u1));
    const seg = (u0, u1) => { B.add(pl, P(u0, 0, -0.25, u1, WH, 0.25)); B.add(dark, P(u0, 0.02, -0.262, u1, 0.42, 0.262)); const y = WH, r = 0.52, k = 0.34, Q = (p, q, m, n) => B.add(gt, X ? quad([p[0], p[1], c + p[2]], [q[0], q[1], c + q[2]], [m[0], m[1], c + m[2]], [n[0], n[1], c + n[2]]) : quad([c + p[2], p[1], -p[0]], [c + q[2], q[1], -q[0]], [c + m[2], m[1], -m[0]], [c + n[2], n[1], -n[0]])); const A = X ? u0 : -u1, Z = X ? u1 : -u0; Q([A, y, r], [Z, y, r], [Z, y + k, 0], [A, y + k, 0]); Q([Z, y, -r], [A, y, -r], [A, y + k, 0], [Z, y + k, 0]); B.add(pl, P(u0, WH - 0.07, -r + 0.06, u1, WH, r - 0.06)); B.add(ridge, P(u0, y + k - 0.05, -0.1, u1, y + k + 0.08, 0.1)); for (let u = u0 + 4; u < u1 - 1; u += 4.4) B.add(pl, P(u - 0.3, 0, -0.33, u + 0.3, WH - 0.05, 0.33)); };
    let p = a; for (const [g, w] of gs) { seg(p, g - w / 2 - 0.4); for (const s of [-1, 1]) { const q = g + s * (w / 2 + 0.225); B.add(pl, P(q - 0.35, 0, -0.35, q + 0.35, 3, 0.35), P(q - 0.43, 0, -0.43, q + 0.43, 0.5, 0.43), P(q - 0.45, 2.8, -0.45, q + 0.45, 3, 0.45)); } p = g + w / 2 + 0.4; const big = w > 4; B.add(wd, P(g - w / 2 - 0.6, 3, -0.14, g + w / 2 + 0.6, 3.24, 0.14)); const o = w / 2 + (big ? 1.5 : 1.1), d = big ? 1.5 : 1; X ? hip(g - o, c - d, g + o, c + d, 3.42, big ? 1.5 : 0.9, { sof: wd, fas: dw, fin: big ? 1 : 0 }) : hip(c - d, g - o, c + d, g + o, 3.42, 0.9, { sof: wd, fas: dw }); } seg(p, b);
  }
  { const m = new THREE.MeshStandardMaterial({ map: signTex([['KERATON', 92], ['SUMEDANG LARANG', 62]], '#2a1a10', '#e9c46a', 512, 200), roughness: 0.6 }); m.userData.sc = 1; B.add(gi(m), at(new THREE.PlaneGeometry(2.6, 0.62), -47.5, 3.0, 46.4)); B.add(dw, at(cbox(2.74, 0.76, 0.05), -47.5, 3.0, 46.36)); }
  // Bumi Kaler: kolong panggung
  B.add(wd, boxG(-60.1, KB - 0.14, -24.1, -41.9, KB, -9.9)); B.add(dark, boxG(-59.4, 0, -23.4, -42.6, KB - 0.14, -10.6)); for (let x = -59.8; x <= -42; x += 2.95) for (const z of [-23.8, -10.2]) B.add(st, boxG(x - 0.22, 0, z - 0.22, x + 0.22, 0.34, z + 0.22)).add(dw, boxG(x - 0.12, 0.34, z - 0.12, x + 0.12, KB - 0.14, z + 0.12)); for (let z = -20.5; z < -11; z += 3.4) for (const x of [-59.8, -42.2]) B.add(st, boxG(x - 0.22, 0, z - 0.22, x + 0.22, 0.34, z + 0.22)).add(dw, boxG(x - 0.12, 0.34, z - 0.12, x + 0.12, KB - 0.14, z + 0.12));
  // Gedung Gendeng: dinding bilik, tiang jati, pintu tertutup
  B.add(M('bilik'), boxG(-63.4, 0.7, -7, -58.4, 3.4, 10)); B.add(pl, boxG(-63.5, 0, -7.1, -58.3, 0.7, 10.1)); for (let i = 0; i < 7; i++) { const z = -7 + i * 17 / 6; B.add(dw, boxG(-58.5, 0, z - 0.1, -58.26, 3.4, z + 0.1)); } B.add(dw, boxG(-58.45, 0.68, -7, -58.3, 0.8, 10), boxG(-58.45, 3.1, -7, -58.3, 3.25, 10)); for (const z of [-2.75, 5.75]) { B.add(green, boxG(-58.4, 0.05, z - 0.75, -58.28, 2.5, z + 0.75)); for (const s of [-0.38, 0.38]) B.add(green, boxG(-58.3, 0.3, z + s - 0.27, -58.24, 1.1, z + s + 0.27), boxG(-58.3, 1.3, z + s - 0.27, -58.24, 2.3, z + s + 0.27)); }

  // ───── kantor: lantai tiga & balkon ─────
  B.add(ce, boxG(32.05, 6.98, -9.95, 43.95, 7.04, 23.95)); B.add(pl, boxG(32, 7, -10, 44, O3, 24), boxG(34.5, O3, -10, 44, 10.4, 24), boxG(32.08, O3, -9.7, 32.24, O3 + 0.95, 23.7), boxG(31.9, 6.86, -10.1, 44.1, 7.02, 24.1), boxG(31.9, 3.42, -10.1, 44.1, 3.56, 24.1)); for (let z = -9.8; z < 24; z += 4.2) B.add(pl, boxG(32, O3, z - 0.16, 32.32, 10.5, z + 0.16));
  for (let z = -7; z < 23; z += 4.2) for (const [x, s] of [[34.5, -1], [44, 1]]) { const a = s < 0 ? x - 0.05 : x - 0.02, b = s < 0 ? x + 0.02 : x + 0.05; B.add(glass, boxG(a, O3 + 0.95, z, b, O3 + 2.4, z + 2)); for (const q of [0, 0.66, 1.33, 2]) B.add(white, boxG(a - 0.02, O3 + 0.95, z + q - 0.03, b + 0.02, O3 + 2.4, z + q + 0.03)); B.add(white, boxG(a - 0.03, O3 + 0.88, z - 0.08, b + 0.03, O3 + 0.95, z + 2.08), boxG(a - 0.03, O3 + 2.4, z - 0.08, b + 0.03, O3 + 2.47, z + 2.08)); }

  // ───── bak pohon, huruf depan, gerbang ─────
  B.add(pl, at(cyl(3.0, 3.05, 0.5, 36, true), 0, 0.25, 37), at(new THREE.TorusGeometry(2.9, 0.12, 6, 40), 0, 0.5, 37, 0, PI / 2)); B.add(M('soil'), at(new THREE.CircleGeometry(2.9, 32).rotateX(-PI / 2), 0, 0.46, 37)); for (let i = 0; i < 28; i++) if (i % 2) { const a = i / 28 * PI * 2; B.add(plain(0x1b1c1e, 0.8), at(cbox(0.64, 0.42, 0.04), Math.cos(a) * 3.05, 0.22, 37 + Math.sin(a) * 3.05, PI / 2 - a)); }
  B.add(pl, boxG(-8.6, 0, 42.1, 8.6, 0.34, 43)); for (let i = 0; i < 22; i++) B.add(i % 2 ? plain(0x1b1c1e, 0.8) : plain(0xe6e3da, 0.8), boxG(-8.62 + i * 0.784, 0, 43, -8.62 + (i + 1) * 0.784, 0.3, 43.06)); for (let i = 0; i <= 30; i++) B.add(white, boxG(-8.3 + i * 0.553 - 0.05, 0.34, 42.3, -8.3 + i * 0.553 + 0.05, 0.62, 42.38)); B.add(white, boxG(-8.4, 0.58, 42.3, 8.4, 0.64, 42.6));
  for (const s of [-1, 1]) { const x = s * 10.6; B.add(pl, boxG(x - 0.4, 0, 49.6, x + 0.4, 2.6, 50.4), boxG(x - 0.5, 0, 49.5, x + 0.5, 0.4, 50.5), boxG(x - 0.52, 2.6, 49.48, x + 0.52, 2.74, 50.52)); B.add(gt, at(cyl(0.02, 0.62, 0.45, 4), x, 2.96, 50, PI / 4)); B.add(bulb, at(new THREE.SphereGeometry(0.12, 10, 8), x, 3.3, 50)); }
  // ───── kolam Empang ─────
  const wm = gi(new THREE.MeshStandardMaterial({ color: 0x1d3527, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.86, normalMap: tex('water').normalMap, normalScale: new THREE.Vector2(0.3, 0.3) })); wm.normalMap.repeat.set(7, 3.4); const water = new THREE.Mesh(new THREE.PlaneGeometry(px1 - px0, pz1 - pz0).rotateX(-PI / 2), wm); water.position.set((px0 + px1) / 2, -0.24, (pz0 + pz1) / 2); water.receiveShadow = true; scene.add(water);
  B.add(M('soil'), boxG(px0, -0.8, pz0, px1, -0.76, pz1)); for (const [a, b, c, d] of [[px0 - 0.35, pz0 - 0.35, px1 + 0.35, pz0 + 0.05], [px0 - 0.35, pz1 - 0.05, px1 + 0.35, pz1 + 0.35], [px0 - 0.35, pz0, px0 + 0.05, pz1], [px1 - 0.05, pz0, px1 + 0.35, pz1]]) B.add(M('kali'), boxG(a, -0.8, b, c, 0.05, d));
  { let r = 91; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, lt = plain(0x35602c, 0.6), pk = plain(0xd98aa5, 0.6); for (let i = 0; i < 90; i++) { const c = i % 3, x = [6, 19, 12][c] + (rnd() - 0.5) * 6, z = [-43, -37.6, -40][c] + (rnd() - 0.5) * 3.4, k = 0.16 + rnd() * 0.2; B.add(lt, at(new THREE.CircleGeometry(k, 9, 0.3, 5.8).rotateX(-PI / 2), x, -0.225 + rnd() * 0.012, z, rnd() * 6)); if (i % 9 === 0) B.add(pk, at(new THREE.SphereGeometry(0.09, 7, 5), x, -0.12, z, 0, 0, 0, [1, 1.3, 1])); } }

  // ───── batas, alun-alun, Lingga, Masjid Agung (di luar area tembak) ─────
  fence(-66, -62, 66, -62, 0); fence(-66, -62, -66, 75, 0); fence(66, -62, 66, 75, 0); fence(-66, 75, 66, 75, 0);
  flat(grass, -56, 80, 56, 128, -0.05, 6); road(-2.4, 80, 2.4, 128, -0.03, pav); road(-56, 91, 56, 95, -0.031, pav); road(-9, 79, 9, 97, -0.028, pav); lingga(B, 0, 88); masjid(B, hip, 86, 104);
  // penanda situs di tembok
  const sign = (k, x, y, z, ry) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), gi(new THREE.MeshStandardMaterial({ map: siteTex(k, true), roughness: 0.7 }))); b.position.set(x, y, z); b.rotation.y = ry; scene.add(b); };
  sign('A', 8.83, 3.2, 3, -PI / 2); sign('A', -8.83, 3.2, 3, PI / 2); sign('A', 3.4, 3.2, 9.17, 0); sign('A', 6.2, 3, 18.03, 0); sign('B', -50.2, 3.1, 13.98, PI); sign('B', -45.8, 3.1, 13.98, PI); sign('B', -53.6, 3.1, -12.7, 0); sign('B', -31.28, 1.9, 8, -PI / 2);
  return { water };
}

// Tugu Lingga: alas batu kali, tangga di empat sisi, badan persegi, dan kubah kecil
function lingga(B, x, z) {
  const kl = M('kali'), an = M('andesite'), co = M('concrete'), P = (m, ...g) => B.add(m, ...g.map((q) => at(q, x, 0, z)));
  P(kl, boxG(-4.2, 0, -4.2, 4.2, 1.7, 4.2)); P(co, boxG(-4.4, 1.7, -4.4, 4.4, 1.92, 4.4), boxG(-4.35, 0, -4.35, 4.35, 0.16, 4.35));
  for (let k = 0; k < 4; k++) { const R = (g) => at(g, 0, 0, 0, k * PI / 2); for (let i = 0; i < 9; i++) P(an, R(boxG(-1.3, 0, 4.2, 1.3, 1.92 - i * 0.213, 4.5 + i * 0.32))); for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) P(co, R(boxG(s * 1.55 - 0.18, 0, 4.2 + i * 0.62, s * 1.55 + 0.18, 2.35 - i * 0.42, 4.82 + i * 0.62))); P(co, R(boxG(s > 0 ? 1.5 : -4.3, 2.55, 4, s > 0 ? 4.3 : -1.5, 2.72, 4.3)), R(boxG(s * 4.12 - 0.22, 1.92, 3.9, s * 4.12 + 0.22, 2.9, 4.34)), R(boxG(s * 1.62 - 0.2, 1.92, 3.9, s * 1.62 + 0.2, 2.9, 4.34))); for (let i = 0; i < 6; i++) P(co, R(at(lathe([[0.1, 0], [0.13, 0.08], [0.07, 0.2], [0.13, 0.42], [0.09, 0.64]], 8), s * (2.05 + i * 0.36), 1.92, 4.15))); }
    P(plain(0xdedbd0, 0.5), R(boxG(-0.75, 3.35, 1.78, 0.75, 4.25, 1.9))); P(plain(0x2a2a28, 0.6), R(boxG(-0.6, 3.5, 1.9, 0.6, 3.56, 1.905)), R(boxG(-0.6, 3.75, 1.88, 0.6, 3.81, 1.905)), R(boxG(-0.5, 4.0, 1.88, 0.5, 4.06, 1.905))); }
  P(co, at(cyl(2.4, 2.95, 2.9, 4), 0, 3.37, 0, PI / 4), boxG(-2.25, 1.92, -2.25, 2.25, 2.3, 2.25), boxG(-1.95, 4.75, -1.95, 1.95, 4.95, 1.95), boxG(-1.7, 4.95, -1.7, 1.7, 5.2, 1.7), boxG(-1.45, 5.2, -1.45, 1.45, 5.45, 1.45)); P(plain(0x8d7f78, 0.45, 0.3), at(new THREE.SphereGeometry(1.25, 24, 12, 0, PI * 2, 0, PI / 2), 0, 5.4, 0), at(new THREE.SphereGeometry(0.14, 8, 6), 0, 6.7, 0));
}
// Masjid Agung: latar saja, atap tumpang tiga
function masjid(B, hip, x, z) {
  const pl = M('plaster'), wd = M('wood'); B.add(pl, boxG(x - 11, 0, z - 11, x + 11, 5.4, z + 11)); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const u = -9.2 + i * 3.68; B.add(plain(0x1b2320, 0.3), boxG(x - 11.05, 0.6, z + u - 0.8, x - 10.98, 3.6, z + u + 0.8), boxG(x + u - 0.8, 0.6, z + s * 11.02 - 0.04, x + u + 0.8, 3.6, z + s * 11.02 + 0.04)); B.add(plain(0x1d4b39, 0.5), boxG(x - 11.1, 3.6, z + u - 0.9, x - 10.98, 3.75, z + u + 0.9)); }
  for (const [w, y, h] of [[13, 5.6, 3.6], [8.2, 9.4, 2.9], [4.6, 12.6, 3.6]]) { hip(x - w, z - w, x + w, z + w, y, h); if (w < 13) B.add(wd, boxG(x - w + 1.6, y - 1.4, z - w + 1.6, x + w - 1.6, y, z + w - 1.6)); }
  B.add(plain(0xb98a35, 0.35, 0.75), at(lathe([[0.1, 0], [0.35, 0.3], [0.12, 0.7], [0.28, 1.05], [0.06, 1.4], [0, 2.4]], 10), x, 16.1, z));
}
// benda khas peta ini
function extras(V, wheel) {
  const g = () => plain(0x10171b, 0.06, 0.3), blk = () => plain(0x17171a, 0.7);
  V.mpv = (B, o) => { const c = plain(o.col, 0.25, 0.35), W = 0.88, s = new THREE.Shape(); s.moveTo(-2.22, 0.34); s.lineTo(-1.78, 0.34); s.absarc(-1.38, 0.36, 0.39, PI, 0, true); s.lineTo(0.98, 0.34); s.absarc(1.4, 0.36, 0.39, PI, 0, true); s.lineTo(2.22, 0.36); s.lineTo(2.25, 0.72); s.quadraticCurveTo(2.2, 0.96, 1.9, 1.0); s.lineTo(1.05, 1.08); s.lineTo(-2.2, 1.06); s.closePath(); B.add(c, at(extrude(s, W * 2), 0, 0, -W)); const u = new THREE.Shape(); u.moveTo(-2.18, 1.05); u.lineTo(1.08, 1.06); u.lineTo(0.42, 1.66); u.quadraticCurveTo(0.3, 1.74, 0.1, 1.75); u.lineTo(-1.85, 1.72); u.quadraticCurveTo(-2.08, 1.7, -2.12, 1.55); u.closePath(); B.add(c, at(extrude(u, W * 2 - 0.16), 0, 0, -W + 0.08)); for (const q of [-1, 1]) { const z = q * (W - 0.075); B.add(g(), boxG(-1.98, 1.12, z - 0.012, -1.12, 1.56, z + 0.012), boxG(-1.04, 1.12, z - 0.012, -0.24, 1.58, z + 0.012), boxG(-0.16, 1.12, z - 0.012, 0.36, 1.58, z + 0.012)); wheel(B, -1.38, 0.36, q * (W - 0.12), 0.36, 0.24); wheel(B, 1.4, 0.36, q * (W - 0.12), 0.36, 0.24); B.add(plain(0xfff3d0, 0.1, 0.2), at(cbox(0.08, 0.15, 0.4), 2.18, 0.82, q * 0.62)); B.add(plain(0x8c1512, 0.25), at(cbox(0.05, 0.3, 0.16), -2.2, 0.9, q * 0.74)); B.add(blk(), at(cbox(0.14, 0.13, 0.16), 0.72, 1.16, q * (W + 0.06))); } B.add(g(), at(cbox(0.02, 0.8, 1.46), 0.77, 1.38, 0, 0, 0, 0.83), boxG(-2.16, 1.14, -0.64, -2.12, 1.52, 0.64)); B.add(blk(), boxG(2.2, 0.4, -0.86, 2.28, 0.62, 0.86), boxG(-2.27, 0.38, -0.86, -2.2, 0.62, 0.86)); };
  V.gamelan = (B) => { const r = plain(0x7c2016, 0.5), go = plain(0xc79a3a, 0.35, 0.6), br = plain(0xa8803a, 0.3, 0.85); B.add(r, boxG(-1.1, 0, -0.5, 1.1, 0.42, 0.5), boxG(-1.14, 0.42, -0.54, 1.14, 0.5, 0.54)); B.add(go, boxG(-1.11, 0.08, 0.5, 1.11, 0.12, 0.515), boxG(-1.11, 0.34, 0.5, 1.11, 0.38, 0.515)); for (const x of [-1.12, 1.12]) B.add(r, at(cbox(0.08, 0.42, 1.0), x, 0.58, 0)), B.add(go, at(new THREE.SphereGeometry(0.1, 8, 6), x, 0.83, 0.4), at(new THREE.SphereGeometry(0.1, 8, 6), x, 0.83, -0.4)); for (let i = 0; i < 6; i++) for (const z of [-0.25, 0.25]) B.add(br, at(lathe([[0.16, 0], [0.17, 0.12], [0.12, 0.17], [0.05, 0.18], [0.045, 0.23], [0, 0.24]], 12), -0.88 + i * 0.35, 0.5, z)); };
  V.gong = (B) => { const r = plain(0x7c2016, 0.5), br = plain(0x8a6a2e, 0.32, 0.85), go = plain(0xc79a3a, 0.35, 0.6); for (const x of [-1.12, 1.12]) B.add(r, boxG(x - 0.06, 0, -0.06, x + 0.06, 1.85, 0.06), boxG(x - 0.08, 0, -0.3, x + 0.08, 0.1, 0.3)), B.add(go, at(new THREE.SphereGeometry(0.1, 8, 6), x, 1.92, 0)); B.add(r, boxG(-1.16, 1.7, -0.05, 1.16, 1.84, 0.05)); for (const [x, k] of [[-0.55, 0.42], [0.52, 0.5]]) { B.add(br, at(cyl(k, k * 0.94, 0.16, 28), x, 1.02, 0, 0, PI / 2), at(new THREE.SphereGeometry(k * 0.24, 12, 8), x, 1.02, 0.08)); B.add(plain(0xd8cfa8, 0.9), at(cbox(0.02, 0.4, 0.02), x - k * 0.5, 1.55, 0), at(cbox(0.02, 0.4, 0.02), x + k * 0.5, 1.55, 0)); } };
  V.podium = (B) => { const w = M('wood'), go = plain(0xc79a3a, 0.35, 0.6); B.add(w, boxG(-0.34, 0, -0.24, 0.34, 1.02, 0.24), boxG(-0.4, 0, -0.3, 0.4, 0.08, 0.3), at(cbox(0.84, 0.05, 0.6), 0, 1.1, 0, 0, 0.2)); B.add(go, at(cyl(0.16, 0.16, 0.02, 18), 0, 0.68, 0.25, 0, PI / 2)); B.add(plain(0x141414, 0.5), at(cyl(0.01, 0.01, 0.4, 5), 0.1, 1.3, -0.1, 0, 0.4)); };
  V.chairs = (B) => { const f = plain(0xb8bcc0, 0.3, 0.85), s = plain(0x7a1a1a, 0.85); for (const x of [-0.36, 0.36]) for (let k = 0; k < 4; k++) { const y = 0.44 + k * 0.13; B.add(s, boxG(x - 0.24, y, -0.25, x + 0.24, y + 0.06, 0.22)); B.add(s, at(cbox(0.46, 0.34, 0.04), x, y + 0.42, -0.29 - k * 0.012, 0, -0.12)); for (const [a, b] of [[-0.23, -0.27], [0.23, -0.27], [-0.23, 0.2], [0.23, 0.2]]) if (!k) B.add(f, boxG(x + a - 0.013, 0, b - 0.013, x + a + 0.013, y + (b < 0 ? 0.5 : 0), b + 0.013)); } };
}
