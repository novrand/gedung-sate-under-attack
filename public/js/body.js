// Model prajurit: badan berseragam, tangan, kepala dengan empat rupa, helm, dan perlengkapan. Dua tingkat rincian: dekat (0) dan jauh (1).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sdfGen, finish } from './sdf.js';
import { boot, mirror } from './boots.js';
import { at, cyl } from './gfx.js';
import { handPrims, WRIST, ELBOW } from './hands.js';
import { CLOTH, SKIN, HARD, WEB, GLASS, LEATHER } from './skinmat.js';
import { hasFace, kain, onFace } from './wajah.js';
import { hasBody, suitGeo, PLAIN, gripOf, hasHelm } from './badan.js';
const PI = Math.PI, V = THREE.Vector3;
export const BN = ['hips', 'spine', 'chest', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'], BI = Object.fromEntries(BN.map((n, i) => [n, i]));
export const AD = [0.6, -0.8], UA = 0.285, FA = 0.265, J = { hips: [0, 0.97, 0], spine: [0, 1.1, 0.01], chest: [0, 1.27, 0.015], head: [0, 1.55, 0.01], thighL: [-0.105, 0.93, 0], shinL: [-0.115, 0.5, 0.0], footL: [-0.12, 0.09, 0.03], thighR: [0.105, 0.93, 0], shinR: [0.115, 0.5, 0], footR: [0.12, 0.09, 0.03] };
for (const [s, n] of [[-1, 'L'], [1, 'R']]) { const S = [s * 0.195, 1.445, 0.015]; J['arm' + n] = S; J['fore' + n] = [S[0] + s * AD[0] * UA, S[1] + AD[1] * UA, 0.015]; J['hand' + n] = [S[0] + s * AD[0] * (UA + FA), S[1] + AD[1] * (UA + FA), 0.015]; }
// putaran bentuk tangan dari ruang senjata ke pose istirahat (lengan lurus ke samping bawah)
export const HQ = {}, HI = {};
const grip = () => { for (const [s, n] of [[-1, 'L'], [1, 'R']]) { (HQ[n] ||= new THREE.Quaternion()).setFromUnitVectors(new V(...ELBOW[n]).normalize(), new V(-s * AD[0], -AD[1], 0)); (HI[n] ||= new THREE.Quaternion()).copy(HQ[n]).invert(); } }; grip();
const PAL = { blue: { u: [0.115, 0.17, 0.28], u2: [0.085, 0.127, 0.21], v: [0.062, 0.07, 0.083], h: [0.08, 0.12, 0.2], a: [0.1, 0.36, 0.95] }, red: { u: [0.3, 0.105, 0.083], u2: [0.215, 0.075, 0.059], v: [0.094, 0.073, 0.058], h: [0.2, 0.066, 0.054], a: [0.95, 0.12, 0.06] } };
const webc = (c) => c.v.map((q) => q * 1.55 + 0.012), BLK = [0.028, 0.028, 0.03], KNEE = [0.036, 0.036, 0.038];
const TONE = [[0.46, 0.295, 0.205], [0.37, 0.222, 0.146], [0.52, 0.345, 0.246], [0.42, 0.258, 0.172]];

// kotak membulat, dengan uv dalam meter
let LV = 0; // tingkat rincian yang sedang dibuat: 0 dekat, 1 sedang, 2 jauh
const rb = (w, h, d, r = 0.008, n = 2) => { if (LV > 1) n = 1; r = Math.min(r, w / 2.05, h / 2.05, d / 2.05); const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: n }); g.translate(0, 0, -(d - 2 * r) / 2); return g; };
const tube = (pts, r, n = 14, m = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V(...p))), n, r, m);
const fill = (g, name, v) => { const n = g.attributes.position.count, a = new Float32Array(n * v.length); for (let i = 0; i < n; i++) a.set(v, i * v.length); g.setAttribute(name, new THREE.BufferAttribute(a, v.length)); return g; };
// siapkan potongan kaku: warna, bahan, dan keteduhan dari bentuk badan di dekatnya
function part(g, col, ty, shade) { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); if (col) fill(g, 'color', col); fill(g, 'mt', ty); const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { a[i * 2] = shade ? 0.25 + 0.75 * shade(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)) : 1; } g.setAttribute('ma', new THREE.BufferAttribute(a, 2)); return g; }
// sabuk melingkar yang menempel di permukaan: sinar dari luar ke sumbu mencari kulit terluar
function loop(sd, c, u, v, w, th, R0 = 0.26, n = 30, tilt = 0) {
  const U = new V(...u).normalize(), W = new V(...v).normalize(), A = new V().crossVectors(U, W).normalize(), C = new V(...c), p = [], uv = [], I = [], d = new V(), q = new V();
  for (let i = 0; i <= n; i++) { const a = i / n * PI * 2; d.copy(U).multiplyScalar(Math.cos(a)).addScaledVector(W, Math.sin(a)); let t = R0; for (let k = 0; k < 40; k++) { q.copy(C).addScaledVector(d, t).addScaledVector(A, tilt * Math.cos(a)); const e = sd(q.x, q.y, q.z); if (e < 0.0015) break; t -= Math.max(0.0012, e * 0.85); if (t < 0.01) break; } for (const [h, k] of [[-0.5, -0.006], [-0.44, th], [0.44, th], [0.5, -0.006]]) { q.copy(C).addScaledVector(d, t + k).addScaledVector(A, h * w + tilt * Math.cos(a)); p.push(q.x, q.y, q.z); uv.push(a * 0.12, h * w); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j, b = a + 4; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I); g.computeVertexNormals();
  { const m = g.attributes.normal, o = new V(p[3] - C.x, p[4] - C.y, p[5] - C.z); if (o.x * m.getX(1) + o.y * m.getY(1) + o.z * m.getZ(1) < 0) { for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; g.setIndex(I); g.computeVertexNormals(); } for (let j = 0; j < 4; j++) for (const k of ['X', 'Y', 'Z']) { const e = (m['get' + k](j) + m['get' + k](n * 4 + j)) / 2; m['set' + k](j, e); m['set' + k](n * 4 + j, e); } }
  return g;
}

// seragam dari Blender ditambah kedua tangan
function* wearSuit(team, far) {
  LV = far; const c = PAL[team], w2 = webc(c), R = [suitGeo(far, { ...c, w: w2, w2: w2.map((q) => q * 0.75), sk: TONE[0] }, BI)], u = gripOf(); yield;
  if (u) { for (const n of ['L', 'R']) { WRIST[n] = u['pergelangan' + n]; ELBOW[n] = u['arah' + n]; } grip(); R[0].computeBoundingSphere(); return R[0]; } // tangannya sudah termasuk
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) { const h = yield* hand(s, n, far); { const u = h.attributes.uv.array; for (let i = 0; i < u.length; i++) u[i] = PLAIN[i % 2]; } R.push(h); yield; }
  const g = mergeGeometries(R); g.computeBoundingSphere(); return g;
}
// tangan bersarung, dari ruang senjata ke pose istirahat
function* hand(s, n, far) { const h = yield* sdfGen(handPrims(s, TONE[0], { bone: BI['hand' + n] }), [-0.075, -0.115, -0.068], [0.082, 0.052, 0.14], [0.0051, 0.0095, 0.0145][far], { bones: true, types: true }), w = WRIST[n]; h.translate(-w[0], -w[1], -w[2]); h.applyQuaternion(HQ[n]); h.translate(...J['hand' + n]); return h; }
function* build(team, far) {
  if (hasBody()) return yield* wearSuit(team, far);
  LV = far;
  const c = PAL[team], P = [], cap = (bone, a, b, r, r2, col, k = 0.035, x = {}) => P.push({ t: 'cap', a, b, r, r2, col, k, bone: BI[bone], ty: CLOTH, ...x }), ell = (bone, q, s, col, k = 0.03, x = {}) => P.push({ t: 'ell', c: q, s, col, k, bone: BI[bone], ty: CLOTH, ...x }), box = (bone, q, s, r, col, k = 0.02, x = {}) => P.push({ t: 'box', c: q, s, r, col, k, bone: BI[bone], ty: CLOTH, ...x });
  const web = { ty: WEB }, hard = { ty: HARD }, w2 = webc(c);
  // batang tubuh
  ell('hips', [0, 0.965, 0.008], [0.162, 0.115, 0.118], c.u, 0.03, { f: 0.003 }); for (const s of [-1, 1]) ell('hips', [s * 0.07, 0.925, 0.055], [0.086, 0.09, 0.082], c.u, 0.05); cap('spine', [0, 1.0, 0.01], [0, 1.2, 0.012], 0.133, 0.143, c.u, 0.05, { fo: [0.007, 0.003, 0.004] }); ell('chest', [0, 1.33, 0.018], [0.186, 0.17, 0.128], c.u, 0.05); cap('chest', [-0.145, 1.452, 0.018], [0.145, 1.452, 0.018], 0.07, 0.07, c.u, 0.06); for (const s of [-1, 1]) cap('chest', [s * 0.125, 1.475, 0.03], [s * 0.035, 1.53, 0.022], 0.042, 0.048, c.u, 0.045);
  // kerah berdiri, terbuka di leher
  cap('chest', [0, 1.495, 0.02], [0, 1.518, 0.014], 0.088, 0.086, c.u2, 0.012); box('chest', [0, 1.605, 0.01], [0.1, 0.052, 0.1], 0.006, c.u2, 0.01, { op: 'sub' }); cap('chest', [0, 1.568, 0.012], [0, 1.68, 0.0], 0.06, 0.07, c.u2, 0.008, { op: 'sub' });
  // rompi pelat: depan, belakang, ikat pinggang rompi, tali bahu
  box('chest', [0, 1.315, -0.112], [0.128, 0.15, 0.034], 0.026, c.v, 0.012, { pri: 0.004, ...web }); box('chest', [0, 1.315, 0.142], [0.132, 0.155, 0.032], 0.026, c.v, 0.012, { pri: 0.004, ...web }); box('spine', [0, 1.17, 0.012], [0.176, 0.076, 0.146], 0.075, c.v, 0.012, { pri: 0.004, ...web });
  for (const s of [-1, 1]) { cap('chest', [s * 0.088, 1.44, -0.112], [s * 0.1, 1.522, -0.035], 0.027, 0.026, c.v, 0.012, { pri: 0.006, ...web }); cap('chest', [s * 0.1, 1.522, -0.035], [s * 0.1, 1.525, 0.055], 0.026, 0.026, c.v, 0.012, { pri: 0.006, ...web }); cap('chest', [s * 0.1, 1.525, 0.055], [s * 0.09, 1.44, 0.145], 0.026, 0.028, c.v, 0.012, { pri: 0.006, ...web }); }
  // lengan
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    const p = (t, z = 0) => [J['arm' + n][0] + s * AD[0] * t, J['arm' + n][1] + AD[1] * t, 0.015 + z];
    ell('arm' + n, p(0.005), [0.075, 0.076, 0.076], c.u, 0.05); cap('arm' + n, p(0.02), p(UA), 0.066, 0.055, c.u, 0.035, { fo: [0.004, 0.0035, 0.011] }); ell('fore' + n, p(UA, 0.006), [0.057, 0.06, 0.06], c.u2, 0.02); cap('fore' + n, p(UA), p(UA + FA - 0.03), 0.0565, 0.041, c.u, 0.025, { fo: [0.01, 0.0035, 0.007] }); cap('fore' + n, p(UA + FA - 0.034), p(UA + FA - 0.012), 0.0405, 0.0395, c.u2, 0.005, { pri: 0.002 });
    box('arm' + n, p(0.16).map((q, i) => q + [s * 0.052, 0.039, 0][i]), [0.012, 0.055, 0.046], 0.01, c.u2, 0.012, { rz: s * 0.6435 });
  }
  // kaki: celana kargo, menggembung di atas lars
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    const x = s * 0.103, q = s * 0.115; cap('thigh' + n, [x, 0.9, 0.006], [q, 0.53, 0.002], 0.1, 0.078, c.u, 0.04, { fo: [0.009, 0.0035, 0.011] }); box('thigh' + n, [s * 0.187, 0.7, 0.012], [0.026, 0.082, 0.066], 0.018, c.u2, 0.012); box('thigh' + n, [s * 0.19, 0.765, 0.012], [0.029, 0.022, 0.07], 0.012, c.u2, 0.004);
    ell('shin' + n, [q, 0.5, -0.004], [0.066, 0.075, 0.07], c.u, 0.03); cap('shin' + n, [q, 0.485, 0.012], [s * 0.12, 0.285, 0.02], 0.073, 0.07, c.u, 0.03, { fo: [0.01, 0.0035, 0.012] }); ell('shin' + n, [s * 0.12, 0.292, 0.018], [0.08, 0.04, 0.083], c.u, 0.015);
    box('shin' + n, [q, 0.51, -0.062], [0.05, 0.066, 0.021], 0.02, KNEE, 0.004, { pri: 0.004, ...hard }); box('shin' + n, [q, 0.51, -0.08], [0.034, 0.042, 0.012], 0.011, KNEE, 0.006, { pri: 0.004, ...hard });
  }
  // hanya membayangi
  const occ = (q, s) => P.push({ t: 'box', c: q, s, r: 0.01, k: 0.001, op: 'occ' }); occ([0, 1.2, -0.17], [0.135, 0.07, 0.025]); occ([0, 1.3, 0.2], [0.11, 0.13, 0.05]); occ([0, 1.7, 0.01], [0.085, 0.12, 0.1]); for (const s of [-1, 1]) occ([s * 0.196, 1.17, 0.02], [0.02, 0.06, 0.05]);
  const body = yield* sdfGen(P, [-0.62, 0.2, -0.24], [0.62, 1.62, 0.24], [0.0106, 0.0165, 0.026][far], { bones: true, types: true }), { sd, shade } = body.userData;
  // debu di celana bagian bawah
  const dust = (g, k = 0.62) => { const p = g.attributes.position, a = g.attributes.ma; for (let i = 0; i < p.count; i++) a.setY(i, Math.max(0, 1 - p.getY(i) / 0.62) * k); return g; }; dust(body);
  const bp = body.attributes.position.array, bi = body.attributes.skinIndex.array, bw = body.attributes.skinWeight.array;
  const R = [], add = (bone, col, ty, ...gs) => { for (let g of gs) { g = part(g, col, ty, shade); const n = g.attributes.position.count; fill(g, 'skinIndex', [0, 0, 0, 0]); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 ? 0 : BI[bone])), 4)); fill(g, 'skinWeight', [1, 0, 0, 0]); R.push(g); } };
  // potongan lentur: bobot tulang mengikuti kain di bawahnya
  const wear = (col, ty, ...gs) => { for (const g of gs) { add('hips', col, ty, g); const p = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let b = 1e9, q = 0; for (let j = 0; j < bp.length; j += 3) { const e = (bp[j] - x) ** 2 + (bp[j + 1] - y) ** 2 + (bp[j + 2] - z) ** 2; if (e < b) { b = e; q = j / 3 * 4; } } for (let k = 0; k < 4; k++) { I.array[i * 4 + k] = bi[q + k]; W.array[i * 4 + k] = bw[q + k]; } } } };
  const X = [1, 0, 0], Z = [0, 0, 1], S = far ? 14 : 30;
  // sabuk dan gesper
  wear(BLK, WEB, loop(sd, [0, 1.028, 0.01], X, Z, 0.046, 0.006, 0.26, S)); add('hips', BLK, HARD, at(rb(0.052, 0.044, 0.014, 0.005), 0, 1.028, -0.128)); yield;
  // kantong magasin dengan tutup dan gesper
  for (const x of [-0.088, 0, 0.088]) { yield; add('spine', w2, WEB, at(rb(0.079, 0.115, 0.042, 0.011), x, 1.152, -0.163), at(rb(0.083, 0.05, 0.05, 0.01), x, 1.199, -0.164)); if (!far) { add('spine', BLK, HARD, at(rb(0.02, 0.016, 0.008, 0.003), x, 1.17, -0.19)); add('spine', w2.map((q) => q * 0.75), WEB, at(rb(0.02, 0.07, 0.004, 0.0015), x, 1.137, -0.1855)); } }
  // baris webbing dan kantong dada
  if (!far) { for (const y of [1.29, 1.33, 1.37]) add('chest', w2, WEB, at(rb(0.225, 0.02, 0.005, 0.002), 0, y, -0.147)); for (const y of [1.24, 1.29, 1.34, 1.39]) add('chest', w2, WEB, at(rb(0.225, 0.02, 0.005, 0.002), 0, y, 0.175)); for (const x of [-0.075, -0.025, 0.025, 0.075]) for (const y of [1.29, 1.33, 1.37]) add('chest', c.v, WEB, at(rb(0.004, 0.021, 0.003, 0.001), x, y, -0.1505)); } yield;
  add('chest', w2, WEB, at(rb(0.12, 0.075, 0.026, 0.009), -0.045, 1.345, -0.158), at(rb(0.124, 0.026, 0.031, 0.008), -0.045, 1.376, -0.159), at(rb(0.05, 0.1, 0.034, 0.009), 0.09, 1.34, -0.162)); yield;
  add('chest', c.a, WEB, at(rb(0.11, 0.026, 0.006, 0.002), -0.045, 1.423, -0.1475), at(rb(0.19, 0.046, 0.006, 0.002), 0, 1.44, 0.176)); yield;
  // radio, antena, dan kabel di bahu
  add('chest', BLK, HARD, at(rb(0.046, 0.115, 0.032, 0.008), 0.09, 1.372, -0.163), at(cyl(0.0075, 0.0085, 0.03, 8), 0.078, 1.443, -0.163), at(cyl(0.0028, 0.0045, 0.17, 6), 0.078, 1.54, -0.158, 0, 0.05)); if (!far) add('chest', BLK, HARD, tube([[0.1, 1.42, -0.15], [0.122, 1.47, -0.125], [0.118, 1.53, -0.06], [0.1, 1.555, 0.02], [0.085, 1.575, 0.035]], 0.0032, 16, 5), at(rb(0.03, 0.044, 0.02, 0.006), -0.092, 1.478, -0.108, 0, -0.75)); yield;
  // ransel, gulungan, kantong samping
  add('chest', w2, WEB, at(rb(0.225, 0.25, 0.085, 0.03, far ? 2 : 4), 0, 1.285, 0.212), at(rb(0.165, 0.115, 0.045, 0.018, 3), 0, 1.235, 0.27)); add('chest', c.v, WEB, at(rb(0.23, 0.05, 0.1, 0.02, 3), 0, 1.4, 0.21)); if (!far) for (const x of [-0.07, 0.07]) { add('chest', BLK, WEB, at(rb(0.018, 0.2, 0.004, 0.0015), x, 1.3, 0.2575), at(rb(0.018, 0.004, 0.1, 0.0015), x, 1.4265, 0.21)); add('chest', BLK, HARD, at(rb(0.027, 0.02, 0.01, 0.003), x, 1.34, 0.261)); } yield;
  for (const s of [-1, 1]) add('spine', w2, WEB, at(rb(0.044, 0.115, 0.095, 0.014, 3), s * 0.196, 1.165, 0.02), at(rb(0.049, 0.034, 0.1, 0.01), s * 0.196, 1.213, 0.02));
  // sarung pistol di paha kanan, kantong obat di pinggul kiri
  const one = (g) => (x, y, z) => (x * g < 0.005 ? 0.007 - x * g : sd(x, y, z)), T = (y, w, sgn) => loop(one(sgn), [sgn * 0.108, y, 0.004], X, Z, w, 0.0045, 0.16, far ? 10 : 22);
  wear(BLK, WEB, T(0.8, 0.026, 1)); if (!far) wear(BLK, WEB, T(0.69, 0.024, 1)); add('thighR', BLK, HARD, at(rb(0.032, 0.15, 0.058, 0.012, 3), 0.222, 0.765, -0.012), at(rb(0.024, 0.055, 0.032, 0.009), 0.224, 0.855, 0.012, 0, 0.3), at(rb(0.02, 0.028, 0.085, 0.006), 0.222, 0.845, -0.018)); add('hips', w2, WEB, at(rb(0.05, 0.09, 0.09, 0.016, 3), -0.188, 1.0, 0.03)); add('hips', c.a, WEB, at(rb(0.004, 0.03, 0.03, 0.0015), -0.214, 1.005, 0.03)); yield;
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    // pita tim di lengan, tali pelindung lutut
    const a = J['arm' + n], q = 0.105; wear(c.a, WEB, loop(sd, [a[0] + s * AD[0] * q, a[1] + AD[1] * q, 0.015], [s * -AD[1], AD[0], 0], Z, 0.05, 0.004, 0.13, far ? 12 : 24)); yield;
    if (!far) for (const y of [0.545, 0.468]) wear(BLK, WEB, loop(one(s), [s * 0.115, y, 0.004], X, Z, 0.02, 0.0035, 0.16, 22)); yield;
    // tangan
    yield; R.push(yield* hand(s, n, far));
  }
  // sepatu
  const right = yield* boot(BI.shinR, BI.footR, far); for (const q of [mirror(right, { [BI.shinR]: BI.shinL, [BI.footR]: BI.footL }), right]) { for (const [b, col, g] of q.R) add(BN[b], col, HARD, g); for (const g of q.skin) R.push(part(g, null, LEATHER)); }
  for (const g of R) if (!g.userData.sd) dust(g, 0.36); const g = mergeGeometries([body, ...R]); g.computeBoundingSphere(); return g; yield;
}

// ── kepala ── dalam ruang tulang kepala; bagian leher masuk ke kerah. pipi, rahang, hidung: selisih proporsi tiap wajah (meter)
const FACE = [
  { tone: 0, brow: 1, goggles: 'up', head: 1, pipi: 0, rahang: -0.0015, hidung: -0.0004 }, // wajah terbuka
  { tone: 1, brow: 1.15, gaiter: 1, glasses: 1, head: 1 }, // penutup leher sampai hidung, kacamata
  { tone: 3, brow: 1.1, mous: 1, goggles: 'up', head: 1, pipi: 0.0022, rahang: 0.001, hidung: 0.0012 }, // berkumis
  { tone: 2, brow: 1, bala: 1, goggles: 'down' }, // balaclava, kacamata pelindung terpasang
];
export const FACES = FACE.length, headOwn = () => !(hasHelm() && hasFace()); // headOwn: kepala buatan kode, perlu bahan wajahnya sendiri
function* buildHead(team, id, far) {
  LV = far; const HELM = hasHelm() && hasFace(), NEW = far < 2 && hasFace(); // wajahnya dari Blender: di sini cukup helm dan perlengkapannya
  const c = PAL[team], F = FACE[id], sk = TONE[F.tone], dk = (k) => sk.map((q) => q * k), KNIT = [0.05, 0.05, 0.052], HAIR = [0.02, 0.016, 0.014], P = [], S = { ty: SKIN }, prim = (t) => (o, col, k, x) => P.push({ t, ...o, col, k, ty: SKIN, ...x });
  const cap = (a, b, r, r2, k = 0.02, x = {}, col = sk) => prim('cap')({ a, b, r, r2 }, col, k, x), ell = (q, s, k = 0.02, x = {}, col = sk) => prim('ell')({ c: q, s }, col, k, x), box = (q, s, r, k, x = {}, col = sk) => prim('box')({ c: q, s, r }, col, k, x);
  ell([0, 1.695, 0.012], [0.077, 0.095, 0.096], 0.02); ell([0, 1.636, -0.024], [0.0635, 0.086, 0.066], 0.03); cap([0, 1.46, 0.02], [0, 1.6, 0.014], 0.05, 0.054, 0.03);
  const { pipi = 0, rahang = 0, hidung = 0 } = F;
  for (const s of [-1, 1]) {
    const u = s * 0.0006; // kiri dan kanan tidak persis sama
    cap([s * (0.0475 + rahang), 1.611 + u, 0.0], [s * 0.0135, 1.5665, -0.063], 0.0162, 0.014, 0.026); ell([s * 0.0425, 1.6385 + u, -0.0575], [0.0215, 0.018, 0.0205], 0.027); // rahang, tulang pipi
    ell([s * (0.0385 + pipi * 0.6), 1.611 + u, -0.044], [0.0155 + pipi, 0.026, 0.0215 + pipi * 0.6], 0.024); ell([s * 0.0285, 1.6105 + u, -0.0785], [0.0115, 0.0135, 0.0085], 0.013); // pipi lunak, tonjolan di samping mulut
    cap([s * 0.044, 1.6835, -0.068], [s * 0.014, 1.681, -0.0845], 0.0085, 0.0085, 0.014); // alis
    ell([s * 0.0315, 1.6635, -0.0965], [0.0175, 0.0115, 0.0145], 0.01, { op: 'sub' }); ell([s * 0.02, 1.577, -0.032], [0.021, 0.024, 0.029], 0.03);
    ell([s * 0.079, 1.652, 0.014], [0.009, 0.03, 0.018], 0.008); // telinga
  }
  ell([0, 1.5635, -0.0735], [0.019, 0.0145, 0.0155], 0.016); cap([0, 1.676, -0.083], [0, 1.6365, -0.1035], 0.0072, 0.0105, 0.01); ell([0, 1.632, -0.1015], [0.0112 + hidung, 0.0092, 0.0112], 0.008); for (const s of [-1, 1]) { ell([s * (0.0112 + hidung), 1.6293 + s * 0.0003, -0.0943], [0.0076, 0.007, 0.0092], 0.007); ell([s * 0.006, 1.6225, -0.1015], [0.0032, 0.003, 0.0045], 0.003, { op: 'sub' }); } // hidung
  // mulut
  ell([0, 1.6, -0.0785], [0.031, 0.021, 0.0155], 0.016); for (const s of [-1, 1]) { cap([0, 1.603, -0.0928], [s * 0.0265, 1.5985, -0.0795], 0.0042, 0.0022, 0.005, { pri: 0.0005 }); cap([0, 1.594, -0.0918], [s * 0.0235, 1.597, -0.0805], 0.0052, 0.0025, 0.005, { pri: 0.0005 }); }
  const paint = (t, o, col, m, k = 0.004, ty) => P.push({ t, ...o, col, mix: m, k, op: 'paint', ty });
  paint('box', { c: [0, 1.715, 0.058], s: [0.1, 0.055, 0.062], r: 0.02 }, HAIR, 0.93, 0.008, WEB);
  if (F.mous) for (const s of [-1, 1]) cap([s * 0.003, 1.6135, -0.0965], [s * 0.024, 1.6065, -0.0845], 0.0046, 0.0024, 0.006);
  // kain rajut: dari leher sampai hidung, atau menutup semua kecuali mata
  const knit = { ty: WEB, pri: 0.0012 }; if (F.gaiter || F.bala) { ell([0, 1.606, -0.022], [0.0675, 0.06, 0.0735], 0.012, knit, KNIT); cap([0, 1.46, 0.024], [0, 1.6, 0.014], 0.0595, 0.0585, 0.02, { ...knit, fo: [0.004, 0.003, 0.004] }, KNIT); cap([0, 1.635, -0.088], [0, 1.598, -0.09], 0.0145, 0.018, 0.022, knit, KNIT); paint('box', { c: [0, 1.545, -0.02], s: [0.12, 0.098, 0.12], r: 0.01, rx: 0.16 }, KNIT, 1, 0.004, WEB); }
  if (F.bala) { ell([0, 1.7, 0.012], [0.0805, 0.0985, 0.0995], 0.006, knit, KNIT); paint('box', { c: [0, 1.7, 0.06], s: [0.12, 0.12, 0.128], r: 0.01 }, KNIT, 1, 0.005, WEB); paint('box', { c: [0, 1.73, -0.02], s: [0.12, 0.035, 0.12], r: 0.01 }, KNIT, 1, 0.005, WEB); }
  // kelopak menyatu dengan wajah; bola matanya dilukis di atasnya (skinmat.js)
  if (F.goggles !== 'down') for (const s of [-1, 1]) ell([s * 0.0318, 1.6632, -0.0785], [0.0142, 0.0128, 0.0128], 0.008);
  P.push({ t: 'ell', c: [0, 1.722, 0.016], s: [0.112, 0.085, 0.13], k: 0.001, op: 'occ' });
  const lo = [-0.105, 1.462, -0.135], hi = [0.105, 1.765, 0.128], h0 = yield* sdfGen(P, lo, hi, NEW ? 0.0135 : [0.0034, 0.0092, 0.0135][far], { types: true }), { shade } = h0.userData;
  { const p = h0.attributes.position, I = h0.index.array, o = []; for (let i = 0; i < I.length; i += 3) if (Math.min(p.getY(I[i]), p.getY(I[i + 1]), p.getY(I[i + 2])) < 1.728) o.push(I[i], I[i + 1], I[i + 2]); h0.setIndex(o); } // yang tertutup helm dibuang
  const R = NEW ? [] : [h0], add = (col, ty, ...gs) => { for (const g of gs) R.push(part(g, col, ty, shade)); };
  if (NEW) { const k = kain(id, J.head); if (k) { R.push(part(k.g, KNIT, WEB)); k.ao.forEach((a, i) => k.g.attributes.ma.setX(i, 0.25 + 0.75 * a)); } }
  if (HELM) { const w2 = webc(c); R.push(R.helm = suitGeo(far, { ...c, w: w2, w2: w2.map((q) => q * 0.75) }, null, [1, ...(F.goggles === 'up' ? [5] : [2]), ...(F.goggles === 'down' ? [4] : []), ...(F.head ? [3] : [])])); yield; }
  else {
  // helm: tempurung berlapis kain, tepi depan dan pelindung telinga
  const H = [], hp = (o) => H.push({ col: c.h, ty: CLOTH, k: 0.01, ...o }); hp({ t: 'ell', c: [0, 1.708, 0.014], s: [0.119, 0.114, 0.138] }); hp({ t: 'cap', a: [-0.055, 1.722, -0.106], b: [0.055, 1.722, -0.106], r: 0.008, k: 0.03 }); hp({ t: 'box', c: [0, 1.62, -0.12], s: [0.2, 0.0885, 0.09], r: 0.004, k: 0.006, op: 'sub' }); hp({ t: 'box', c: [0, 1.57, 0.0], s: [0.2, 0.1165, 0.058], r: 0.02, k: 0.01, op: 'sub' }); hp({ t: 'box', c: [0, 1.53, 0.12], s: [0.2, 0.115, 0.1], r: 0.01, k: 0.01, op: 'sub' }); hp({ t: 'ell', c: [0, 1.694, 0.012], s: far ? [0.085, 0.09, 0.105] : [0.095, 0.098, 0.113], k: 0.003, op: 'sub' });
  if (F.goggles) { const q = (o) => (F.goggles === 'up' ? { ...o, c: [0, 1.773, o.c[2] - 0.001], s: [o.s[0] * 0.95, o.s[1] * 0.85, o.s[2]], rx: -0.42 } : { ...o, c: [0, o.c[1] - 0.002, o.c[2] - 0.006], pri: 0.012 }); H.push({ ...q({ t: 'box', c: [0, 1.6635, -0.0885], s: [0.077, 0.033, 0.026], r: 0.02 }), col: BLK, ty: HARD, k: 0.002, pri: F.goggles === 'up' ? 0.002 : 0.014 }); H.push({ ...q({ t: 'ell', c: [0, 1.6635, -0.09], s: [0.069, 0.0255, 0.033] }), col: [0.02, 0.018, 0.012], ty: GLASS, k: 0.0015, pri: F.goggles === 'up' ? 0.002 : 0.016 }); }
  const hm = yield* sdfGen(H, [-0.135, 1.6, -0.16], [0.135, 1.84, 0.17], [0.0058, 0.0125, 0.0145][far], { types: true }), hs = hm.userData.sd; R.push(hm);
  { const a = hm.attributes.ma, p = hm.attributes.position, n = hm.attributes.normal; for (let i = 0; i < p.count; i++) if (n.getY(i) < -0.2 && p.getY(i) < 1.74) a.setX(i, a.getX(i) * 0.6); }
  // tali kacamata, dudukan teropong malam, rel samping
  if (F.goggles && !far) add(BLK, WEB, loop(hs, F.goggles === 'up' ? [0, 1.752, 0.012] : [0, 1.712, 0.012], [1, 0, 0], [0, F.goggles === 'up' ? -0.12 : -0.1, 1], 0.024, 0.003, 0.19, 30)); yield;
  if (F.goggles !== 'up') add(BLK, HARD, at(rb(0.036, 0.042, 0.014, 0.005), 0, 1.752, -0.121, 0, -0.32), at(rb(0.022, 0.018, 0.018, 0.004), 0, 1.747, -0.131, 0, -0.32)); yield;
  for (const s of [-1, 1]) { yield; add(BLK, HARD, at(rb(0.01, 0.02, 0.12, 0.004), s * 0.1185, 1.708, 0.02, 0, 0.05)); if (F.head) { const g = new THREE.SphereGeometry(1, far ? 8 : 16, far ? 6 : 12); g.scale(0.021, 0.037, 0.031); g.computeVertexNormals(); g.translate(s * 0.094, 1.653, 0.012); add(BLK, HARD, g, at(cyl(0.0235, 0.0235, 0.008, far ? 8 : 16), s * 0.113, 1.653, 0.012, 0, 0, PI / 2)); add([0.045, 0.043, 0.04], WEB, at(cyl(0.032, 0.032, 0.02, far ? 8 : 16), s * 0.081, 1.653, 0.012, 0, 0, PI / 2)); } }
  if (F.head && !far) { add(BLK, HARD, tube([[-0.1, 1.638, -0.01], [-0.093, 1.612, -0.05], [-0.066, 1.597, -0.088], [-0.036, 1.595, -0.104]], 0.0022, 14, 5)); const m = new THREE.SphereGeometry(0.0085, 10, 8); m.scale(1.3, 1, 1); m.translate(-0.03, 1.595, -0.1065); add(BLK, [0, 0.55, 0.45, 0], m); } yield; // busa mikrofon: tidak ikut gerak rahang
  }
  // tali dagu
  if (!far) { const st = [0.05, 0.047, 0.042], sd = h0.userData.sd, on = (p) => { if (NEW) return onFace(id, p, 0.0016, J.head); const q = new V(...p), e = 0.002; for (let i = 0; i < 6; i++) { const d = sd(q.x, q.y, q.z) - 0.0022, n = new V(sd(q.x + e, q.y, q.z) - sd(q.x - e, q.y, q.z), sd(q.x, q.y + e, q.z) - sd(q.x, q.y - e, q.z), sd(q.x, q.y, q.z + e) - sd(q.x, q.y, q.z - e)).normalize(); q.addScaledVector(n, -d); } return [q.x, q.y, q.z]; };
    const line = (a, b, n = 7) => tube(Array.from({ length: n }, (_, i) => on(a.map((q, j) => q + (b[j] - q) * i / (n - 1)))), 0.0034, 18, 5); if (HELM) { // pita dagu pipih yang menempel di wajah
      const pita = (L, w) => { const q = L.map((p) => new V(...on(p))), p = [], I = []; q.forEach((o, i) => { const t = new V().subVectors(q[Math.min(i + 1, q.length - 1)], q[Math.max(i - 1, 0)]).normalize(), n = new V(o.x, (o.y - 1.6) * 0.8, o.z).addScaledVector(t, -new V(o.x, (o.y - 1.6) * 0.8, o.z).dot(t)).normalize(), b = new V().crossVectors(t, n); for (const [h, k] of [[-0.5, -0.003], [-0.44, 0.0012], [0.44, 0.0012], [0.5, -0.003]]) p.push(o.x + b.x * h * w + n.x * k, o.y + b.y * h * w + n.y * k, o.z + b.z * h * w + n.z * k); }); for (let i = 0; i < q.length - 1; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j, e = a + 4; I.push(a, a + 1, e, e, a + 1, e + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g; }, tk = (P, n = 7) => P.slice(1).flatMap((b, i) => Array.from({ length: n + (i === P.length - 2) }, (_, j) => b.map((q, k) => P[i][k] + (q - P[i][k]) * j / n)));
      const g = [pita(tk([[-0.05, 1.588, -0.03], [-0.03, 1.561, -0.052], [0, 1.551, -0.06], [0.03, 1.561, -0.052], [0.05, 1.588, -0.03]]), 0.019)]; for (const s of [-1, 1]) g.push(pita(tk([[s * 0.076, 1.712, -0.03], [s * 0.05, 1.588, -0.03]], 12), 0.013), pita(tk([[s * 0.074, 1.668, 0.06], [s * 0.05, 1.588, -0.03]], 10), 0.013)); add([0.05, 0.047, 0.042], WEB, ...g); }
    else for (const s of [-1, 1]) add(st, WEB, line([s * 0.074, NEW ? 1.722 : 1.69, NEW ? -0.022 : -0.035], [s * 0.052, 1.585, -0.03]), line([s * 0.052, 1.585, -0.03], [0, 1.552, -0.055]), line([s * 0.07, NEW ? 1.668 : 1.63, NEW ? 0.056 : 0.05], [s * 0.052, 1.585, -0.03])); }
  // kacamata tembak
  if (F.glasses) { for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(0.052, far ? 8 : 22, far ? 5 : 10, 0, PI * 2, 0, NEW ? 0.55 : 0.46); g.scale(NEW ? 1.12 : 1.1, NEW ? 0.92 : 1, 0.78); g.rotateX(-PI / 2); g.rotateY(s * -0.3); g.translate(s * (NEW ? 0.0215 : 0.024), 1.6615, NEW ? -0.0605 : -0.0585); add([0.03, 0.022, 0.012], GLASS, g); add(BLK, HARD, tube([[s * 0.05, 1.671, -0.088], [s * 0.071, 1.671, -0.066], [s * 0.081, 1.668, -0.02]], 0.0026, 8, 5)); } add(BLK, HARD, tube([[-0.05, 1.6745, -0.089], [-0.024, 1.677, -0.1055], [0, 1.6735, -0.108], [0.024, 1.677, -0.1055], [0.05, 1.6745, -0.089]], 0.0024, 16, 5)); }
  if (HELM) for (const g of R) if (g !== R.helm) { const n = g.attributes.position.count, u = new Float32Array(n * 2); for (let i = 0; i < u.length; i++) u[i] = PLAIN[i % 2]; g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); } // hanya helm yang punya tempat di atlas
  for (const g of R) for (const k of ['skinIndex', 'skinWeight']) g.deleteAttribute(k);
  const g = mergeGeometries(R); g.translate(-J.head[0], -J.head[1], -J.head[2]); g.computeBoundingSphere(); return g;
}

const geos = {};
// tim merah memakai geometri yang sama; hanya warna seragamnya diganti
function tint(g, team) {
  const v2 = webc, key = (a, b, c) => Math.round(a * 4000) + ',' + Math.round(b * 4000) + ',' + Math.round(c * 4000), A = PAL.blue, B = PAL[team], map = new Map(), pairs = [[v2(A), v2(B)], [v2(A).map((q) => q * 0.75), v2(B).map((q) => q * 0.75)]]; for (const k in A) pairs.push([A[k], B[k]]); for (const [a, b] of pairs) map.set(key(...a), b);
  const r = new THREE.BufferGeometry(); for (const k in g.attributes) r.setAttribute(k, k === 'color' ? g.attributes[k].clone() : g.attributes[k]); r.setIndex(g.index); const c = r.attributes.color.array; for (let i = 0; i < c.length; i += 3) { const n = map.get(key(c[i], c[i + 1], c[i + 2])); if (n) c.set(n, i); } r.boundingSphere = g.boundingSphere; return r;
}
// satu pekerjaan yang sedang dicicil; permintaan mendadak menyelesaikannya dulu
let job = null;
const settle = () => { if (job) { const j = job; job = null; geos[j.k] = finish(j.g); } };
const make = (k, gen) => { settle(); return geos[k] || (geos[k] = finish(gen())); };
export function bodyGeo(team, far = 0) { const k = team + far; return (geos[k] ||= team === 'blue' ? make(k, () => build('blue', far)) : tint(bodyGeo('blue', far), team)); }
export function headGeo(team, id, far = 0) { const k = 'k' + team + id + '-' + far; return (geos[k] ||= team === 'blue' ? make(k, () => buildHead('blue', id, far)) : tint(headGeo('blue', id, far), team)); }
// sudah siapkah bentuk badan dan kepala pada tingkat rincian ini?
export const ready = (id, far) => !!(geos['blue' + far] && geos['kblue' + id + '-' + far]);
// mencicil semua bentuk yang belum ada, paling lama ms milidetik; true bila sudah lengkap
const PLAN = []; for (const far of [1, 0, 2]) { PLAN.push(['blue' + far, () => build('blue', far)]); for (let i = 0; i < FACES; i++) PLAN.push(['kblue' + i + '-' + far, () => buildHead('blue', i, far)]); }
export function sculpt(ms) { const t = performance.now(); do { if (!job) { while (PLAN.length && geos[PLAN[0][0]]) PLAN.shift(); if (!PLAN.length) return true; const [k, g] = PLAN[0]; job = { k, g: g() }; } const q = job.g.next(); if (q.done) { geos[job.k] = q.value; job = null; } } while (performance.now() - t < ms); return false; }
