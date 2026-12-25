// Model Gedung Sate: dibangun dari denah shared/maps/sate.js + detail arsitektur.
import * as THREE from 'three';
import { boxes, walls, lamps, BAYS, F1, F2, EAVE1, EAVE2 } from '/shared/maps/sate.js';
import { M, plain, boxG, cbox, at, lathe, cyl, quad, extrude, geo } from '../gfx.js';
const PI = Math.PI;

export function building(B) {
  const pl = M('plaster'), ce = M('ceiling'), roof = M('roof'), dw = M('darkwood'), wd = M('wood'), st = M('stone'), glass = plain(0x141a1f, 0.12, 0.1, {}), dark = plain(0x0c0b0a, 0.7), copper = plain(0xa9c2b4, 0.5, 0.35);
  const clear = plain(0x9fb4bd, 0.05, 0, { transparent: true, opacity: 0.16, depthWrite: false }); B.noShadow.add(clear);
  const bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4.8, 3.4) }); B.noShadow.add(bulb);
  // kotak yang terlihat
  for (const b of boxes) if (b.vis && b.m !== 'andesite') {
    if (b.slab) { B.add(M('tile'), boxG(b.a[0], b.b[1] - 0.03, b.a[2], b.b[0], b.b[1], b.b[2])); B.add(pl, boxG(b.a[0], b.a[1], b.a[2], b.b[0], b.b[1] - 0.03, b.b[2])); } else B.add(M(b.m === 'none' ? 'plaster' : b.m), boxG(...b.a, ...b.b));
    if (b.cap) B.add(dw, boxG(b.a[0] - 0.03, b.b[1], b.a[2] - 0.03, b.b[0] + 0.03, b.b[1] + 0.06, b.b[2] + 0.03));
    if (b.pillar) { const [x0, y0, z0] = b.a, [x1, y1, z1] = b.b, e = (y, h, o) => B.add(pl, boxG(x0 - o, y, z0 - o, x1 + o, y + h, z1 + o)); e(y0, 0.5, 0.09); e(y0 + 0.5, 0.08, 0.05); const top = y1 > 12 ? 6 : y1; e(top - 0.5, 0.12, 0.06); e(top - 0.3, 0.3, 0.12); if (y1 > 12) { e(9.9, 0.14, 0.05); e(10.4, 0.4, 0.09); e(16.3, 0.14, 0.05); e(16.7, 0.5, 0.12); for (const s of [0, 1]) { const zf = s ? z1 : z0 - 0.07; for (let i = 0; i < 6; i++) B.add(pl, boxG((x0 + x1) / 2 - 0.26 + i * 0.03, 6.6 + i * 0.22, zf, (x0 + x1) / 2 + 0.26 - i * 0.03, 6.76 + i * 0.22, zf + 0.07)); } } }
    if (b.slab) { /* balok plafon di bawah pelat */ const [x0, , z0] = b.a, [x1, , z1] = b.b; if (x1 - x0 > 8) for (let x = Math.ceil(x0 / 4) * 4; x < x1; x += 4) B.add(pl, boxG(x - 0.15, 5.78, z0, x + 0.15, 6, z1)); }
  }
  // lantai dasar
  B.add(M('tile'), boxG(-49.9, 0.9, -13, 49.9, F1, 13), boxG(-10.5, 0.9, 13, 10.5, F1, 19.5), boxG(-12, 0.9, -42, 12, F1, -13));

  // ── dinding dengan bukaan ──
  const COL = [[0.09, 0], [0.16, 0], [0.16, 0.07], [0.12, 0.12], [0.1, 0.2], [0.115, 0.7], [0.1, 1.35], [0.085, 1.72], [0.12, 1.77], [0.12, 1.84], [0.09, 1.87], [0.15, 1.98], [0.17, 2.02], [0.17, 2.3]];
  const BAL = [[0.42, 0], [0.42, 0.12], [0.36, 0.17], [0.4, 0.28], [0.33, 0.36], [0.36, 0.55], [0.4, 0.8], [0.38, 1.1], [0.3, 1.7], [0.265, 2.0], [0.3, 2.05], [0.3, 2.12], [0.27, 2.16]];
  for (const w of walls) {
    const h = w.t / 2, X = w.ax === 'x', arcade = w.row === 'arcade', aula = w.row === 'aula', sp0 = 3.6;
    // lokal: u sepanjang dinding, y, d = arah keluar (+z / +x)
    const put = (g) => { if (!X) { g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1)); g.applyMatrix4(new THREE.Matrix4().makeTranslation(w.c, 0, 0)); } else g.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, w.c)); return g; };
    const U = (v) => (X ? v : -v); // koordinat lokal u
    const y0 = arcade ? sp0 : w.y0, L = U(X ? w.a0 : w.a1), R = U(X ? w.a1 : w.a0), ops = w.ops.map((o) => ({ ...o, c: U(o.c), y0: arcade ? sp0 : o.y0 })).sort((a, b) => a.c - b.c);
    const sh = new THREE.Shape(); sh.moveTo(L, y0);
    const outline = (s, o) => { const l = o.c - o.w / 2, r = o.c + o.w / 2; if (o.k === 'arch') { const sp = Math.max(o.y1 - o.w / 2, o.y0); s.lineTo(l, sp); s.absarc(o.c, sp, o.w / 2, PI, 0, true); s.lineTo(r, o.y0); } else { s.lineTo(l, o.y1); s.lineTo(r, o.y1); s.lineTo(r, o.y0); } };
    for (const o of ops) if (o.y0 <= y0 + 0.01) { sh.lineTo(o.c - o.w / 2, y0); outline(sh, o); }
    sh.lineTo(R, y0); sh.lineTo(R, w.y1); sh.lineTo(L, w.y1); sh.closePath();
    for (const o of ops) if (o.y0 > y0 + 0.01) { const p = new THREE.Path(); p.moveTo(o.c - o.w / 2, o.y0); outline(p, o); p.closePath(); sh.holes.push(p); }
    B.add(pl, put(at(extrude(sh, w.t, { curveSegments: 9 }), 0, 0, -h)));
    const e = w.ext || 0, f = e || 1, face = (u0, u1, q0, q1, out, inn = 0, m = pl) => { const a = f * (h - inn), b = f * (h + out); B.add(m, put(boxG(u0, q0, Math.min(a, b), u1, q1, Math.max(a, b)))); };
    for (const o of ops) {
      const l = o.c - o.w / 2, r = o.c + o.w / 2, sp = o.y1 - o.w / 2, rad = o.w / 2;
      const ring = (ri, ro, z0, z1, m, yb = o.y0) => { const s = new THREE.Shape(); s.moveTo(o.c - ro, yb); s.lineTo(o.c - ro, sp); s.absarc(o.c, sp, ro, PI, 0, true); s.lineTo(o.c + ro, yb); s.lineTo(o.c + ri, yb); s.lineTo(o.c + ri, sp); s.absarc(o.c, sp, ri, 0, PI, false); s.lineTo(o.c - ri, yb); s.closePath(); B.add(m, put(at(extrude(s, Math.abs(z1 - z0), { curveSegments: 9 }), 0, 0, Math.min(z0, z1)))); };
      if (o.k === 'arch') {
        const cap = (z0, z1) => { for (const [a, b] of [[l - 0.22, l + 0.05], [r - 0.05, r + 0.22]]) B.add(pl, put(boxG(a, sp - 0.14, Math.min(z0, z1), b, sp + 0.06, Math.max(z0, z1)))); };
        if (!arcade && !aula) cap(-h - 0.05, h + 0.05);
        if (w.row === 'g' || w.row === 'rear' || w.row === 'aula' || !e) ring(rad, rad + 0.13, f * h, f * (h + 0.04), pl, sp);
        if (o.f === 'solid' || (o.f === 'open' && o.door)) {
          const op = o.f === 'open', z0 = -0.07, z1 = 0.07; ring(rad - 0.14, rad, z0, z1, wd);
          if (!op) {
            const s = new THREE.Shape(); s.moveTo(l + 0.1, o.y0); s.lineTo(l + 0.1, sp); s.absarc(o.c, sp, rad - 0.1, PI, 0, true); s.lineTo(r - 0.1, o.y0); s.closePath(); B.add(glass, put(at(extrude(s, 0.03, { curveSegments: 8 }), 0, 0, -0.015)));
            B.add(wd, put(boxG(l + 0.1, sp - 0.08, -0.08, r - 0.1, sp + 0.06, 0.08)), put(boxG(o.c - 0.07, o.y0, -0.07, o.c + 0.07, sp, 0.07)), put(boxG(l + 0.1, o.y0, -0.05, r - 0.1, o.y0 + 0.75, 0.05)));
            for (const q of [-0.5, 0.5]) B.add(wd, put(boxG(o.c + q * rad - 0.025, o.y0, -0.045, o.c + q * rad + 0.025, sp, 0.045))); for (let y = o.y0 + 1.2; y < sp - 0.2; y += 0.5) B.add(wd, put(boxG(l + 0.1, y - 0.022, -0.045, r - 0.1, y + 0.022, 0.045)));
            for (const a of [PI * 0.25, PI * 0.5, PI * 0.75]) B.add(wd, put(at(boxG(0, -0.025, -0.045, rad - 0.1, 0.025, 0.045), o.c, sp, 0, 0, 0, a)));
            face(l - 0.05, r + 0.05, o.y0 - 0.12, o.y0, 0.09, 0.3);
          } else for (const s of [-1, 1]) { // daun pintu terbuka
            const lw = rad - 0.16, lh = sp - o.y0 - 0.02, ls = new THREE.Shape(); ls.moveTo(0, 0); ls.lineTo(lw, 0); ls.lineTo(lw, lh + lw); ls.absarc(lw, lh, lw, PI / 2, PI, false); ls.closePath(); const g = at(extrude(ls, 0.06, { curveSegments: 8 }), 0, 0, -0.03); for (let k = 0; k < 3; k++) B.add(wd, put(at(boxG(0.12, 0.25 + k * 0.85, 0.03, rad - 0.3, 0.95 + k * 0.85, 0.05), o.c + s * (rad - 0.12), o.y0, -f * 0.08, s > 0 ? f * PI * 0.5 : f * PI * 0.5))); B.add(wd, put(at(g, o.c + s * (rad - 0.12), o.y0, -f * 0.08, f * PI * 0.5)));
          }
        }
        if (o.f === 'clip' && w.row === 'rear') { ring(rad - 0.08, rad, -0.05, 0.05, wd); B.add(wd, put(boxG(o.c - 0.04, o.y0, -0.05, o.c + 0.04, o.y1 - 0.03, 0.05)), put(boxG(l, sp - 0.04, -0.05, r, sp + 0.04, 0.05)), put(boxG(l, (o.y0 + sp) / 2 - 0.025, -0.04, r, (o.y0 + sp) / 2 + 0.025, 0.04))); face(l - 0.1, r + 0.1, o.y0 - 0.14, o.y0, 0.1, 0.2); }
        if (arcade || aula) { ring(rad, rad + 0.12, f * h, f * (h + 0.04), pl, arcade ? sp0 : sp); }
      } else if (o.colon) { // jendela lt.2: kolom kecil + kusen
        for (const u of [l - 0.2, r + 0.2]) { B.add(pl, put(at(lathe(COL, 10), u, o.y0, f * (h + 0.1)))); B.add(pl, put(boxG(u - 0.2, o.y0 - 0.02, f > 0 ? h - 0.1 : -h - 0.3, u + 0.2, o.y0 + 0.06, f > 0 ? h + 0.3 : -h + 0.1))); }
        for (const [a, b, c, d] of [[l, l + 0.1, o.y0, o.y1], [r - 0.1, r, o.y0, o.y1], [l, r, o.y0, o.y0 + 0.1], [l, r, o.y1 - 0.1, o.y1], [o.c - 0.05, o.c + 0.05, o.y0, o.y1], [l, r, o.y1 - 0.75, o.y1 - 0.68]]) B.add(wd, put(boxG(a, c, -0.14, b, d, -0.04)));
        for (const s of [-1, 1]) for (const [a, b, c, d] of [[0, 0.07, 0, 1.55], [0.82, 0.89, 0, 1.55], [0, 0.89, 0, 0.09], [0, 0.89, 1.46, 1.55], [0.07, 0.82, 0.74, 0.79], [0.42, 0.46, 0, 1.55]]) B.add(wd, put(at(boxG(a, c, -0.025, b, d, 0.025), o.c + s * 0.93, o.y0 + 0.06, -f * 0.09, f * (s > 0 ? PI * 0.42 : PI * 0.58))));
      } else if (o.trio) {
        for (const q of [-1.18, -0.4, 0.4, 1.18]) B.add(pl, put(at(lathe(COL, 8), o.c + q, o.y0, f * (h - 0.12)))); B.add(clear, put(quad([l, o.y0, -0.1 * f], [r, o.y0, -0.1 * f], [r, o.y1, -0.1 * f], [l, o.y1, -0.1 * f]))); for (const q of [-0.8, 0, 0.8]) B.add(dw, put(boxG(o.c + q - 0.025, o.y0, -0.13, o.c + q + 0.025, o.y1, -0.07))); for (let k = 1; k < 4; k++) B.add(dw, put(boxG(l, o.y0 + k * 0.57 - 0.015, -0.12, r, o.y0 + k * 0.57 + 0.015, -0.08)));
      } else if (o.small) { for (const [a, b, c, d] of [[l - 0.16, l, o.y0 - 0.1, o.y1], [r, r + 0.16, o.y0 - 0.1, o.y1], [l - 0.24, r + 0.24, o.y1, o.y1 + 0.2], [l - 0.24, r + 0.24, o.y0 - 0.2, o.y0]]) face(a, b, c, d, 0.08, 0.2, st); for (let k = 1; k < 5; k++) B.add(dark, put(boxG(l + k * o.w / 5 - 0.015, o.y0, -0.015, l + k * o.w / 5 + 0.015, o.y1, 0.015))); } else if (o.stone) { for (const s of [-1, 1]) { face(o.c + s * (o.w / 2 + 0.35) - 0.35, o.c + s * (o.w / 2 + 0.35) + 0.35, F1, o.y1, 0.22, 0.3, st); face(o.c + s * (o.w / 2 + 0.35) - 0.43, o.c + s * (o.w / 2 + 0.35) + 0.43, F1, F1 + 0.5, 0.3, 0.3, st); } face(l - 0.75, r + 0.75, o.y1, o.y1 + 0.35, 0.26, 0.3, st); face(l - 0.95, r + 0.95, o.y1 + 0.35, o.y1 + 0.6, 0.36, 0.3, st); face(l - 0.75, r + 0.75, o.y1 + 0.6, o.y1 + 0.75, 0.24, 0.3, st); }
    }
    // pita & kornis pada muka luar
    if (e) {
      const band = (y, hh, out, brk) => { if (!brk) return face(L - 0.02, R + 0.02, y, y + hh, out); let c = L; for (const o of ops) { face(c, o.c - o.w / 2, y, y + hh, out); c = o.c + o.w / 2; } face(c, R, y, y + hh, out); };
      if (w.row === 'f') { band(6.95, 0.16, 0.1); band(7.11, 0.07, 0.05); band(9.74, 0.14, 0.1); band(9.88, 0.08, 0.05); band(10.55, 0.25, 0.14); band(10.8, 0.2, 0.24); for (let i = 0; i < ops.length - 1; i++) { const m = (ops[i].c + ops[i + 1].c) / 2; face(m - 0.52, m + 0.52, 7.35, 9.55, 0.05); face(m - 0.4, m + 0.4, 7.5, 9.4, 0.08); } }
      if (w.row === 'g') band(3.42, 0.2, 0.05, true);
      if (w.row === 'u') { band(13.95, 0.2, 0.1); band(16.62, 0.16, 0.1); band(17.15, 0.2, 0.16); band(17.35, 0.25, 0.26); }
      if (w.row === 'portico') { band(5.5, 0.16, 0.08); band(5.95, 0.35, 0.18); }
      if (w.row === 'rear' || aula) { band(8.9, 0.18, 0.1); band(9.35, 0.4, 0.2); }
    }
    if (arcade) { for (let i = 0; i <= ops.length; i++) { const u = i === 0 ? L : i === ops.length ? R : (ops[i - 1].c + ops[i].c) / 2; const uu = i === 0 ? L + 0.2 : i === ops.length ? R - 0.2 : u; B.add(pl, put(at(lathe(BAL, 18), uu, F1 + 0.12, 0)), put(boxG(uu - 0.46, F1, -0.46, uu + 0.46, F1 + 0.14, 0.46)), put(boxG(uu - 0.45, sp0 - 0.34, -0.42, uu + 0.45, sp0 - 0.12, 0.42)), put(boxG(uu - 0.52, sp0 - 0.12, -0.5, uu + 0.52, sp0, 0.5))); } }
    if (aula) for (let i = 0; i <= ops.length; i++) { const u = i === 0 ? ops[0].c - 2 : i === ops.length ? ops[i - 1].c + 2 : (ops[i - 1].c + ops[i].c) / 2; if (i && i < ops.length) { for (const y of [F1, 4.3]) B.add(pl, put(boxG(u - 0.58, y, -0.4, u + 0.58, y + (y > 2 ? 0.55 : 0.6), 0.4))); } }
  }
  // ── plint batu mengelilingi bangunan ──
  const pr = (x0, z0, x1, z1) => { B.add(st, boxG(x0, 0, z0, x1, 1.02, z1)); B.add(st, boxG(x0 - 0.05, 1.02, z0 - 0.05, x1 + 0.05, 1.2, z1 + 0.05)); };
  const gap = (a, b, holes) => { const o = []; let c = a; for (const [l, r] of holes) { o.push([c, l]); c = r; } o.push([c, b]); return o; };
  for (const [a, b] of gap(-50.2, 50.2, [[-39.9, -36.1], [-23.9, -20.1], [-10.6, 10.6], [20.1, 23.9], [36.1, 39.9]])) pr(a, 13, b, 13.18);
  for (const s of [-1, 1]) for (const [a, b] of gap(-13.2, 13.2, [[-2.2, 2.2]])) pr(s > 0 ? 50 : -50.18, a, s > 0 ? 50.18 : -50, b);
  for (const [a, b] of gap(-50.2, -12, [[-35.7, -32.3], [-19.7, -16.3]])) { pr(a, -13.18, b, -13); pr(-b, -13.18, -a, -13); }
  for (const s of [-1, 1]) { pr(s > 0 ? 10.5 : -10.68, 13, s > 0 ? 10.68 : -10.5, 19.6); pr(s > 0 ? 4.6 : -10.6, 19.5, s > 0 ? 10.6 : -4.6, 19.68); for (const [a, b] of gap(-42.1, -13, [[-21.4, -18.6]])) pr(s > 0 ? 12 : -12.18, a, s > 0 ? 12.18 : -12, b); }
  // pilar sudut
  const pier = (x, z, w, y1, m = pl) => { B.add(m, boxG(x - w, 0, z - w, x + w, y1, z + w), boxG(x - w - 0.12, 0, z - w - 0.12, x + w + 0.12, 1.5, z + w + 0.12), boxG(x - w - 0.07, y1 - 1.5, z - w - 0.07, x + w + 0.07, y1 - 1.35, z + w + 0.07)); for (let i = 0; i < 4; i++) { const e = 0.08 + i * 0.09; B.add(m, boxG(x - w - e, y1 - 0.7 + i * 0.17, z - w - e, x + w + e, y1 - 0.55 + i * 0.17, z + w + e)); } };
  for (const s of [-1, 1]) { pier(s * 49.9, 12.9, 0.5, 6.2); pier(s * 49.9, -12.9, 0.5, 6.2); pier(s * 10.4, 19.4, 0.42, 6.1); pier(s * 11.8, -41.8, 0.5, 9.6); for (const z of [12.8, -12.8]) B.add(pl, at(cyl(0.42, 0.42, 4.4, 14), s * 49.8, 8.5, z), at(cyl(0.6, 0.5, 0.35, 14), s * 49.8, 10.4, z), at(cyl(0.5, 0.58, 0.35, 14), s * 49.8, 6.5, z)); for (const z of [8.6, -8.6]) B.add(pl, at(cyl(0.38, 0.38, 4.2, 12), s * 45.9, 15.4, z), at(cyl(0.55, 0.42, 0.35, 12), s * 45.9, 17.2, z)); }

  // ── atap sirap ──
  const slope = (e, y0, t, y1, o = {}) => { // e/t = [x0,x1,z0,z1]
    const [ex0, ex1, ez0, ez1] = e, [tx0, tx1, tz0, tz1] = t, sd = o.sides || 'fblr', th = 0.16;
    if (sd.includes('f')) B.add(roof, quad([ex0, y0, ez1], [ex1, y0, ez1], [tx1, y1, tz1], [tx0, y1, tz1])); if (sd.includes('b')) B.add(roof, quad([ex1, y0, ez0], [ex0, y0, ez0], [tx0, y1, tz0], [tx1, y1, tz0]));
    if (sd.includes('r')) B.add(roof, quad([ex1, y0, ez1], [ex1, y0, ez0], [tx1, y1, tz0], [tx1, y1, tz1])); if (sd.includes('l')) B.add(roof, quad([ex0, y0, ez0], [ex0, y0, ez1], [tx0, y1, tz1], [tx0, y1, tz0]));
    if (o.fascia !== false) { // lisplang gelap berlapis + konsol
      const fh = o.fh || 0.32, inn = 0.22; for (const [k, dy, i] of [[0, 0, 0], [1, -fh * 0.55, inn]]) { const h0 = y0 - th * 0.2 + dy - fh * 0.5, h1 = y0 + 0.03 + dy; if (sd.includes('f')) B.add(dw, boxG(ex0 + i, h0, ez1 - i - 0.07, ex1 - i, h1, ez1 - i)); if (sd.includes('b')) B.add(dw, boxG(ex0 + i, h0, ez0 + i, ex1 - i, h1, ez0 + i + 0.07)); if (sd.includes('r')) B.add(dw, boxG(ex1 - i - 0.07, h0, ez0 + i, ex1 - i, h1, ez1 - i)); if (sd.includes('l')) B.add(dw, boxG(ex0 + i, h0, ez0 + i, ex0 + i + 0.07, h1, ez1 - i)); }
      const ov = o.ov || 3, ys = y0 - 0.2, rh = 0.16; const sof = (a, b, c, d) => B.add(dw, boxG(a, ys - 0.02, c, b, ys + 0.04, d)); if (sd.includes('f')) sof(ex0, ex1, ez1 - ov, ez1); if (sd.includes('b')) sof(ex0, ex1, ez0, ez0 + ov); if (sd.includes('r')) sof(ex1 - ov, ex1, ez0, ez1); if (sd.includes('l')) sof(ex0, ex0 + ov, ez0, ez1);
      const st2 = o.rs || 0.62; for (let x = ex0 + 0.3; x < ex1; x += st2) { if (sd.includes('f')) B.add(dw, boxG(x - 0.06, ys - rh, ez1 - ov, x + 0.06, ys, ez1 - 0.1)); if (sd.includes('b')) B.add(dw, boxG(x - 0.06, ys - rh, ez0 + 0.1, x + 0.06, ys, ez0 + ov)); } for (let z = ez0 + 0.3; z < ez1; z += st2) { if (sd.includes('r')) B.add(dw, boxG(ex1 - ov, ys - rh, z - 0.06, ex1 - 0.1, ys, z + 0.06)); if (sd.includes('l')) B.add(dw, boxG(ex0 + 0.1, ys - rh, z - 0.06, ex0 + ov, ys, z + 0.06)); }
    }
    for (const [a, b] of [[[ex0, y0, ez1], [tx0, y1, tz1]], [[ex1, y0, ez1], [tx1, y1, tz1]], [[ex0, y0, ez0], [tx0, y1, tz0]], [[ex1, y0, ez0], [tx1, y1, tz0]]]) { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (L < 0.5 || o.nohip) continue; const g = cbox(0.24, 0.16, L), m = new THREE.Matrix4().lookAt(new THREE.Vector3(...a), new THREE.Vector3(...b), new THREE.Vector3(0, 1, 0)); g.applyMatrix4(m); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.05, (a[2] + b[2]) / 2); B.add(dw, g); }
  };
  const loops = (x0, x1, y, z, r = 0.2) => { const n = Math.round(Math.abs(x1 - x0) / (r * 2.2)); for (let i = 0; i <= n; i++) B.add(dw, at(new THREE.TorusGeometry(r, 0.045, 5, 10), x0 + (x1 - x0) * i / n, y + r, z)); B.add(dw, boxG(Math.min(x0, x1), y - 0.12, z - 0.14, Math.max(x0, x1), y + 0.05, z + 0.14)); };
  for (const s of [-1, 1]) {
    const m = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    slope([...m(2.6, 53), -16, 16], EAVE1, [...m(9.5, 46), -9, 9], 14.05, {}); slope([...m(7, 49), -12, 12], EAVE2, [...m(8.2, 34), -0.05, 0.05], 21.3, { ov: 3.2 }); loops(s * 9.4, s * 34, 21.3, 0);
    B.add(st, boxG(...(s > 0 ? [2.45, 10.2, 12.9, 2.75, 11, 13.1] : [-2.75, 10.2, 12.9, -2.45, 11, 13.1])));
  }
  B.add(roof, boxG(-3.4, 10.95, -13.2, 3.4, 11.1, 13.2));
  slope([-12.9, 12.9, 8, 22], 6.35, [-7.5, 7.5, 12.9, 13], 9.6, { ov: 2.6, sides: 'flr' }); loops(-7.5, 7.5, 9.6, 12.95, 0.17);
  slope([-14.8, 14.8, -44.8, -8], 9.85, [-3, 3, -36, -13], 14.4, { ov: 3, sides: 'blr' }); for (let i = 0; i <= 50; i++) B.add(dw, at(new THREE.TorusGeometry(0.2, 0.045, 5, 10), 0, 14.62, -36 + i * 0.45, PI / 2)); B.add(roof, boxG(-3, 14.3, -36, 3, 14.42, -13)); 

  // ── menara ──
  B.add(pl, boxG(-9.5, 10.9, -9.5, 9.5, 22.5, 9.5)); const TT = 22.5;
  for (const f of [1, -1]) for (const X of [0, 1]) { // hiasan gigi & balustrade
    const P = (g) => (X ? at(g, 0, 0, 0, PI / 2 * f) : f > 0 ? g : at(g, 0, 0, 0, PI)); const z = 9.5;
    B.add(pl, P(boxG(-9.7, 21.35, z, 9.7, 21.5, z + 0.1)), P(boxG(-9.8, 22.2, z, 9.8, 22.5, z + 0.25)), P(boxG(-9.6, 23.15, z - 0.25, 9.6, 23.3, z + 0.15))); for (let i = 0; i < 38; i++) { const x = -9.25 + i * 0.5; B.add(pl, P(boxG(x - 0.09, 21.5, z, x + 0.09, 22.2, z + 0.12)), P(at(cyl(0.16, 0.16, 0.12, 8), x, 21.62, z + 0.06, 0, PI / 2))); if (i % 2 === 0) B.add(pl, P(at(lathe([[0.1, 0], [0.13, 0.08], [0.07, 0.2], [0.12, 0.42], [0.1, 0.65]], 8), x, 22.5, z - 0.05))); B.add(pl, P(at(new THREE.SphereGeometry(0.12, 6, 4), x, 23.38, z - 0.05))); }
    // jendela batu bergaya candi
    if (!X) { const s = (x0, y0, x1, y1, o, m = st) => B.add(m, P(boxG(x0, y0, z, x1, y1, z + o))); s(-2.7, 10.9, 2.7, 11.4, 0.55); s(-2.45, 11.4, 2.45, 11.9, 0.4); s(-2.35, 11.9, -1.55, 15.6, 0.45); s(1.55, 11.9, 2.35, 15.6, 0.45); s(-0.62, 11.9, -0.38, 15.4, 0.35); s(0.38, 11.9, 0.62, 15.4, 0.35); s(-1.55, 11.9, 1.55, 15.4, 0.12, glass); for (let k = 1; k < 5; k++) s(-1.55, 11.9 + k * 0.7 - 0.02, 1.55, 11.9 + k * 0.7 + 0.02, 0.16, dw); s(-2.65, 15.4, 2.65, 15.85, 0.6); s(-2.95, 15.85, 2.95, 16.1, 0.75); for (let k = 0; k < 9; k++) { const w = 2.6 - k * 0.235; s(-w, 16.1 + k * 0.36, w, 16.36 + k * 0.36, 0.62 - k * 0.03); s(-w + 0.14, 16.36 + k * 0.36, w - 0.14, 16.46 + k * 0.36, 0.5 - k * 0.03); } s(-0.34, 19.3, 0.34, 20.4, 0.38); s(-0.2, 20.4, 0.2, 20.75, 0.3); s(-0.14, 16.9, 0.14, 18.3, 0.68, dark); }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.add(pl, at(lathe([[0, 18.9], [0.18, 19], [0.3, 19.3], [0.55, 19.5], [0.6, 19.7], [0.85, 19.9], [0.9, 20.15], [0.72, 20.2], [0.7, 22.4], [0.9, 22.5], [0.92, 22.8], [0.68, 22.85], [0.62, 23.6], [0.74, 23.7], [0.74, 23.85], [0.55, 24], [0.42, 24.35], [0.18, 24.6], [0, 24.68]], 14), sx * 9.45, 0, sz * 9.45));
  // lentera menara: 5 jendela per sisi
  for (let k = 0; k < 4; k++) { const s = new THREE.Shape(); s.moveTo(-6, 22.5); s.lineTo(6, 22.5); s.lineTo(6, 26.7); s.lineTo(-6, 26.7); s.closePath(); for (let i = -2; i <= 2; i++) { const p = new THREE.Path(), x = i * 2.15; p.moveTo(x - 0.72, 23.9); p.lineTo(x - 0.72, 25.9); p.lineTo(x + 0.72, 25.9); p.lineTo(x + 0.72, 23.9); p.closePath(); s.holes.push(p); } const R = (g) => at(g, 0, 0, 0, k * PI / 2); B.add(pl, R(at(extrude(s, 0.5), 0, 0, 5.5)), R(boxG(-6.1, 26, 6, 6.1, 26.25, 6.12)), R(boxG(-6.1, 23.6, 6, 6.1, 23.8, 6.12))); for (let i = -2; i <= 2; i++) B.add(glass, R(boxG(i * 2.15 - 0.72, 23.9, 5.6, i * 2.15 + 0.72, 25.9, 5.64))), B.add(dw, R(boxG(i * 2.15 - 0.03, 23.9, 5.64, i * 2.15 + 0.03, 25.9, 5.7)), R(boxG(i * 2.15 - 0.72, 25.2, 5.64, i * 2.15 + 0.72, 25.26, 5.7))); }
  const sq = (a) => [-a, a, -a, a]; slope(sq(8.7), 26.5, sq(6.6), 27.7, { ov: 2.7, rs: 0.5, fh: 0.4 }); slope(sq(6.6), 27.7, sq(4.9), 29, { fascia: false }); B.add(dw, boxG(-4.9, 28.3, -4.9, 4.9, 29.1, 4.9));
  slope(sq(6.35), 28.85, sq(4.6), 29.85, { ov: 1.5, rs: 0.5, fh: 0.36 }); slope(sq(4.6), 29.85, sq(3.2), 31, { fascia: false }); B.add(dw, boxG(-3.2, 30.4, -3.2, 3.2, 31.1, 3.2));
  slope(sq(4.3), 30.85, sq(2.7), 31.75, { ov: 1.2, rs: 0.5, fh: 0.32 }); slope(sq(2.7), 31.75, sq(0.5), 33.1, { fascia: false }); B.add(dw, boxG(-0.75, 32.9, -0.75, 0.75, 33.15, 0.75));
  // tusuk sate: 6 bulatan + penangkal petir
  B.add(copper, at(cyl(0.09, 0.14, 6.4, 8), 0, 36.2, 0), at(cyl(0.02, 0.07, 2.6, 6), 0, 40.4, 0), at(cyl(0.45, 0.6, 0.35, 12), 0, 33.3, 0)); for (let i = 0; i < 6; i++) { const r = 0.46 - i * 0.045; B.add(copper, at(new THREE.SphereGeometry(r, 14, 10), 0, 34.1 + i * 0.86, 0, 0, 0, 0, [1, 0.78, 1]), at(cyl(r * 0.55, r * 0.55, 0.1, 10), 0, 34.52 + i * 0.86, 0)); }

  // lengan tangga agung (parapet miring)
  for (const x of [-2.6, 2.4]) { const s = new THREE.Shape(); s.moveTo(24, F1); s.lineTo(24, F1 + 1); s.lineTo(15.5, F2 + 1); s.lineTo(15.5, F1); s.closePath(); B.add(pl, extrude(s, 0.2).applyMatrix4(new THREE.Matrix4().set(0, 0, 1, x, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1))); const g = cbox(0.3, 0.09, Math.hypot(8.5, 5.2)); B.add(dw, at(g, x + 0.1, (F1 + F2) / 2 + 1.04, -19.75, 0, -Math.atan2(5.2, 8.5))); }
  // relung lengkung di plafon tangga agung (rusuk)
  for (const z of [-13.4, -16.9, -20.4, -23.9, -26.7]) { const s = new THREE.Shape(); s.moveTo(-6.8, 5.8); s.lineTo(-6.8, 9.4); s.lineTo(6.8, 9.4); s.lineTo(6.8, 5.8); s.lineTo(6.5, 5.8); s.absellipse(0, 5.8, 6.5, 3.35, 0, PI, false); s.closePath(); B.add(pl, at(extrude(s, 0.4, { curveSegments: 20 }), 0, 0, z - 0.2)); }
  for (const s of [-1, 1]) for (let z = -26; z < -13.6; z += 0.9) B.add(dw, boxG(s > 0 ? 6.77 : -6.82, 5.95, z, s > 0 ? 6.82 : -6.77, 6.25, z + 0.42));
  // lampu gantung
  for (const l of lamps) { const [x, y, z] = l.p, big = l.i > 40; const top = y > 12 ? 17.2 : y > 7.4 && z > -13 ? 10.5 : z < -13 && y > 7 ? 9.4 : y > 5 ? (z > 13 ? 5.8 : 6) : 6, zz = z < -13 && y < 7 ? 9.4 : top; B.add(dw, at(cyl(0.02, 0.02, zz - y, 5), x, (zz + y) / 2, z)); if (big) { for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; B.add(bulb, at(new THREE.SphereGeometry(0.11, 8, 6), x + Math.cos(a) * 0.75, y, z + Math.sin(a) * 0.75)); } B.add(dw, at(new THREE.TorusGeometry(0.75, 0.035, 6, 24), x, y - 0.12, z, 0, PI / 2), at(cbox(1.5, 0.03, 0.03), x, y - 0.12, z), at(cbox(0.03, 0.03, 1.5), x, y - 0.12, z), at(cyl(0.06, 0.1, 0.5, 8), x, y, z)); } else B.add(bulb, at(new THREE.SphereGeometry(0.16, 12, 8), x, y, z)), B.add(dw, at(cyl(0.05, 0.2, 0.12, 10), x, y + 0.17, z)); }
}
