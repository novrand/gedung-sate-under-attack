// Denah Gedung Sate dan kawasannya (meter). +z = utara/depan (Jl. Diponegoro, Gasibu), -z = selatan/halaman belakang, +x = barat.
// Letak jalan, taman, dan gedung tetangga: data © OpenStreetMap contributors (ODbL), dikecilkan ×0,9 supaya pas dengan ukuran gedung di permainan.
// Isi taman, kendaraan, perlindungan, dan beda tinggi 1,5 m di z = 50 adalah perkiraan/karangan untuk permainan.
// Alat pembuat denah ada di kit.js. Satu sumber kebenaran: kotak tabrakan untuk server + catatan dinding/props untuk visual klien.
import { kit } from './kit.js';
export const F1 = 1.2, F2 = 6.4, EAVE1 = 11, EAVE2 = 17.6;
export const BAYS = Array.from({ length: 9 }, (_, i) => 14 + i * 4);

const K = kit(), { box, inv, clip, wall, op, stairs, prop, solid, hedge, papan } = K;
export const { boxes, walls, props, lamps } = K;

// ───────────── TANAH ─────────────
export const AREA = [-103, -112, 103, 138]; // batas kawasan main: x0, z0, x1, z1
const L = -1.5; // tinggi tanah di utara z = 50
inv(-110, -4, -130, 110, 0, 50, 'grass');
inv(-110, -5, 50, 110, L, 78, 'paving'); inv(-110, -5, 78, 110, L, 142, 'grass');

// ───────────── BADAN UTAMA ─────────────
inv(-50, 0, -13, 50, F1, 13, 'tile');
const T = 0.6;
for (const s of [-1, 1]) {
  const X = (v) => s * v, bay = BAYS.map((b) => s * b);
  // depan lt.1: lengkung jendela kayu; bentang ke-3 & ke-7 pintu terbuka
  wall('x', 13 - T / 2, T, X(12), X(50), F1, 6.2, bay.map((c, i) => i === 2 || i === 6 ? op(c, 2.3, F1, 4.75, 'arch', 'open', { door: 1 }) : op(c, 2.3, F1 + 0.35, 4.75, 'arch', 'solid')), { ext: 1, row: 'g' });
  // depan & belakang lt.2: jendela persegi berkolom kecil
  for (const z of [13 - T / 2, -13 + T / 2]) wall('x', z, T, X(12), X(50), 6.2, EAVE1, bay.map((c) => op(c, 2, 7.4, 9.7, 'rect', 'clip', { colon: 1 })), { ext: Math.sign(z), row: 'f' });
  // galeri belakang (kolom pualam bulat)
  wall('x', -13 + T / 2, T, X(12), X(50), F1, 6.2, bay.map((c) => op(c, 3.1, F1, 5.15, 'arch', 'open')), { ext: -1, row: 'arcade' });
  BAYS.forEach((c, i) => { if (i !== 1 && i !== 5) box(X(c - 1.55), F1, -12.85, X(c + 1.55), F1 + 0.8, -12.6, 'plaster', { cap: 1 }); });
  // sisi samping
  wall('z', X(50 - T / 2), T, -12.4, 12.4, F1, 6.2, [op(0, 3, F1, 5.2, 'arch', 'open', { door: 1 }), ...[-8.4, -4.4, 4.4, 8.4].map((c) => op(c, 2.3, F1 + 0.35, 4.75, 'arch', 'solid'))], { ext: s, row: 'g' });
  wall('z', X(50 - T / 2), T, -12.4, 12.4, 6.2, EAVE1, [-8.4, -4.4, 0, 4.4, 8.4].map((c) => op(c, 2, 7.4, 9.7, 'rect', 'clip', { colon: 1 })), { ext: s, row: 'f' });
  // tangga luar: pintu depan, samping, galeri
  for (const c of [22, 38]) stairs('z', 15.1, 13, 0, F1, X(c - 1.9), X(c + 1.9), 6);
  stairs('x', X(52.1), X(50), 0, F1, -2.2, 2.2, 6);
  for (const c of [18, 34]) stairs('z', -15.1, -13, 0, F1, X(c - 1.7), X(c + 1.7), 6);
  // dinding blok tengah
  wall('z', X(12), 0.5, -12.4, 12.4, F1, 6, [op(0, 3.8, F1, 5.1, 'arch'), op(9.2, 2.4, F1, 4.3, 'arch'), op(-11, 2.4, F1, 4.3, 'arch')]);
  wall('z', X(12), 0.5, -12.4, 12.4, F2, 10.5, [op(9, 3, F2, 9.4, 'arch'), op(-8.6, 3, F2, 9.4, 'arch')]);
  // dinding dalam galeri belakang
  wall('x', -9, 0.4, X(12.25), X(49.4), F1, 6, [op(X(18), 2.2, F1, 4.5, 'arch', 'open', { door: 1 }), op(X(42), 2.2, F1, 4.5, 'arch', 'open', { door: 1 }), ...[14.6, 22, 26, 38, 46].map((c) => op(X(c), 1.8, F1 + 0.8, 4.4, 'arch', 'solid'))]);
  // pilar aula + parapet galeri lt.2 + sekat
  for (let x = 16; x <= 44; x += 4) for (const z of [-5, 5]) box(X(x) - 0.42, F1, z - 0.42, X(x) + 0.42, 17.2, z + 0.42, 'plaster', { pillar: 1 });
  for (let x = 12; x < 44; x += 4) for (const z of [-5, 5]) box(X(x + (x === 12 ? 0.25 : 0.42)), F2, z - 0.1, X(x + 3.58), F2 + 1, z + 0.1, 'plaster', { cap: 1 });
  for (const z of [-5, 5]) box(X(44.42), F2, z - 0.1, X(46.1), F2 + 1, z + 0.1, 'plaster', { cap: 1 });
  box(X(45.9), F2, -4.9, X(46.1), F2 + 1, 4.9, 'plaster', { cap: 1 });
  for (const x of [24, 40]) box(X(x + 0.42), F1, 4.85, X(x + 3.58), 6, 5.15, 'plaster');
  for (const x of [20, 36]) box(X(x + 0.42), F1, -5.15, X(x + 3.58), 6, -4.85, 'plaster');
  for (const x of [28, 40]) wall('z', X(x), 0.35, 5.42, 12.4, F1, 6, [op(9, 2.4, F1, 4.3, 'arch')]);
  // pelat lantai 2 (lubang tangga di sisi belakang)
  const slab = (x0, x1, z0, z1) => box(X(x0), 6, z0, X(x1), F2, z1, 'tile', { slab: 1 });
  slab(12, 50 - T, 5, 13 - T); slab(46, 50 - T, -5, 5);
  slab(12, 31.6, -13 + T, -5); slab(36.7, 50 - T, -13 + T, -5); slab(31.6, 36.7, -13 + T, -8.9); slab(31.6, 36.7, -6.1, -5);
  stairs('x', X(28), X(36.7), F1, F2, -8.75, -6.25, 26, 'stairtile');
  box(X(31.6), F2, -6.2, X(36.7), F2 + 1, -6.02, 'plaster', { cap: 1 });
  box(X(31.4), F2, -8.98, X(31.6), F2 + 1, -6.02, 'plaster', { cap: 1 });
  box(X(31.6), F2, -9.06, X(36.7), F2 + 1, -8.88, 'plaster', { cap: 1 });
  // plafon galeri & aula, dinding lantai atas (jendela tiga-tiga)
  for (const z of [1, -1]) box(X(12), 10.5, z * 9, X(50 - T), 10.9, z * (13 - T), 'ceiling');
  box(X(46), 10.5, -9, X(50 - T), 10.9, 9, 'ceiling');
  box(X(9.5), 17.2, -9, X(46), EAVE2, 9, 'ceiling');
  for (const z of [1, -1]) wall('x', z * 8.75, 0.5, X(9.5), X(46), 10.5, EAVE2, BAYS.slice(0, 8).map((c) => op(X(c), 2.5, 14.3, 16.6, 'rect', 'clip', { trio: 1 })), { ext: z, row: 'u' });
  wall('z', X(45.75), 0.5, -8.5, 8.5, 10.5, EAVE2, [-6, -2, 2, 6].map((c) => op(c, 2.5, 14.3, 16.6, 'rect', 'clip', { trio: 1 })), { ext: s, row: 'u' });
  box(X(11.7), 10.5, -8.5, X(12.2), 17.2, 8.5, 'plaster');
  // atap (kasar) untuk tabrakan granat & bake cahaya
  inv(X(2.5), 11, 13, X(53), 11.4, 16, 'roof'); inv(X(2.5), 11, -16, X(53), 11.4, -13, 'roof'); inv(X(50), 11, -13, X(53), 11.4, 13, 'roof');
  inv(X(9.5), 12.4, 9, X(48), 13.2, 12.5, 'roof'); inv(X(9.5), 12.4, -12.5, X(48), 13.2, -9, 'roof'); inv(X(46), 12.4, -9, X(48.5), 13.2, 9, 'roof');
  inv(X(7), 17.6, -12, X(49), 18.1, 12, 'roof'); inv(X(8), 18.1, -6, X(38), 20.4, 6, 'roof');
  for (const x of [20, 30, 40]) lamps.push({ p: [X(x), 13, 0], c: [1, 0.86, 0.68], i: 58 });
  for (const x of [20, 34, 45]) { lamps.push({ p: [X(x), 5.4, 9], c: [1, 0.84, 0.64], i: 20 }); lamps.push({ p: [X(x), 9.9, 11], c: [1, 0.84, 0.64], i: 17 }); lamps.push({ p: [X(x), 9.9, -11], c: [1, 0.84, 0.64], i: 17 }); }
  for (const x of [15, 26, 38, 47]) lamps.push({ p: [X(x), 5.3, -11], c: [1, 0.84, 0.64], i: 16 });
  lamps.push({ p: [X(24), 5.4, -7], c: [1, 0.84, 0.64], i: 17 }); lamps.push({ p: [X(43), 5.4, -7], c: [1, 0.84, 0.64], i: 17 });
}
// ───────────── BLOK TENGAH & MENARA ─────────────
wall('x', 12.7, T, -12, 12, F1, 6.2, [op(0, 4.4, F1, 4.9), op(-7.2, 2.4, F1, 4.3, 'arch'), op(7.2, 2.4, F1, 4.3, 'arch')], { row: 'plain' });
wall('x', 12.7, T, -12, 12, 6.2, EAVE1, [], { row: 'plain', ext: 1 });
wall('x', -12.7, T, -12, 12, F1, 6.2, [op(-4.5, 2.6, F1, 4.4, 'arch'), op(4.5, 2.6, F1, 4.4, 'arch')], { row: 'plain' });
wall('x', -12.7, T, -12, 12, 6.2, EAVE1, [op(0, 4.6, 6.2, 9.3, 'arch')], { row: 'plain' });
{
  const slab = (x0, x1, z0, z1) => box(x0, 6, z0, x1, F2, z1, 'tile', { slab: 1 });
  slab(-12, 12, -13, 2); slab(-12, -4, 2, 9); slab(4, 12, 2, 9); slab(-12, 12, 9, 12.4);
  for (const x of [-4, 4]) box(x - 0.1, F2, 1.9, x + 0.1, F2 + 1, 9.1, 'plaster', { cap: 1 });
  for (const z of [2, 9]) box(-3.9, F2, z - 0.1, 3.9, F2 + 1, z + 0.1, 'plaster', { cap: 1 });
  for (const x of [-7.5, 7.5]) for (const z of [-5, 5]) box(x - 0.45, F1, z - 0.45, x + 0.45, 6, z + 0.45, 'plaster', { pillar: 1 });
  for (const x of [-7.5, 7.5]) for (const z of [-4, 5]) box(x - 0.4, F2, z - 0.4, x + 0.4, 10.5, z + 0.4, 'plaster', { pillar: 1 });
  box(-12, 10.5, -13, 12, 10.9, 13, 'ceiling');
  box(-3.4, F1, -7.4, 3.4, F1 + 1.1, -6.3, 'woodpanel'); // meja resepsionis
  lamps.push({ p: [0, 9.3, 5.5], c: [1, 0.86, 0.68], i: 46 }, { p: [-8, 5.3, -1], c: [1, 0.84, 0.64], i: 24 }, { p: [8, 5.3, -1], c: [1, 0.84, 0.64], i: 24 }, { p: [0, 5.3, -9.5], c: [1, 0.84, 0.64], i: 20 }, { p: [0, 9.8, -7], c: [1, 0.84, 0.64], i: 24 });
}
inv(-9.5, 10.9, -9.5, 9.5, 23.3, 9.5); inv(-2.5, 11, -13, 2.5, 11.4, 13, 'roof');
inv(-6, 23.3, -6, 6, 26.6, 6); inv(-8.6, 26.4, -8.6, 8.6, 27, 8.6, 'roof'); inv(-6.2, 27, -6.2, 6.2, 29, 6.2, 'roof'); inv(-4, 29, -4, 4, 31.5, 4, 'roof');
// ───────────── PORTIKO ─────────────
inv(-10.5, 0, 13, 10.5, F1, 19.5, 'tile');
wall('x', 19.25, 0.5, -10.5, 10.5, F1, 6.3, [op(0, 4.4, F1, 4.7, 'rect', 'open', { stone: 1 }), op(-6.6, 1, 2.6, 4.4, 'rect', 'clip', { small: 1 }), op(6.6, 1, 2.6, 4.4, 'rect', 'clip', { small: 1 })], { ext: 1, row: 'portico' });
for (const x of [-10.25, 10.25]) wall('z', x, 0.5, 13, 19, F1, 6.3, [op(16.2, 1, 2.6, 4.4, 'rect', 'clip', { small: 1 })], { ext: Math.sign(x), row: 'portico' });
box(-10, 5.8, 13, 10, 6.3, 19, 'ceiling'); inv(-12.8, 6.3, 12, 12.8, 6.7, 22, 'roof');
stairs('z', 21.6, 19.5, 0, F1, -4.6, 4.6, 6);
for (const x of [-5.1, 5.1]) box(x - 0.5, 0, 19.5, x + 0.5, F1 + 0.5, 21.4, 'stone');
lamps.push({ p: [0, 5.2, 16.2], c: [1, 0.84, 0.64], i: 24 });
// ───────────── SAYAP BELAKANG: TANGGA AGUNG & AULA ─────────────
inv(-12, 0, -42, 12, F1, -13, 'tile');
for (const s of [-1, 1]) {
  wall('z', s * 11.75, 0.5, -42, -13, F1, 9.8, [op(-20, 2.2, F1, 4.4, 'arch', 'open', { door: 1 }), op(-16, 1.6, 2.4, 5.4, 'arch', 'clip'), op(-24, 1.6, 2.4, 5.4, 'arch', 'clip'), ...[-30, -34.5, -39].map((c) => op(c, 2.4, 2.3, 6, 'arch', 'clip'))], { ext: s, row: 'rear' });
  stairs('x', s * 14.1, s * 12, 0, F1, -21.4, -18.6, 6);
  wall('z', s * 7, 0.4, -27, -13, F1, 9.4, [op(-16.6, 2.4, F1, 4.6, 'arch'), op(-20, 2.0, F1 + 1, 4.6, 'arch', 'clip'), op(-23.4, 2.4, F1, 4.6, 'arch')], { niches: 1 });
  box(s * 2.4, F1, -24.1, s * 2.6, F1 + 0.5, -23.6, 'stone');
}
wall('x', -27, 0.5, -11.5, 11.5, F1, 9.4, [op(0, 4.4, F1, 5.4, 'arch'), op(-9.2, 2.4, F1, 4.4, 'arch'), op(9.2, 2.4, F1, 4.4, 'arch')]);
wall('x', -41.75, 0.5, -12, 12, F1, 9.8, [-8, -4, 0, 4, 8].map((c) => op(c, 3, F1, 6.4, 'arch')), { ext: -1, row: 'aula' });
stairs('z', -24, -15.5, F1, F2, -2.4, 2.4, 26, 'stairtile');
box(-2.4, F1, -15.5, 2.4, F2, -13, 'stairtile');
for (const x of [-2.5, 2.5]) for (let i = 0; i < 9; i++) { // pegangan tangga (visual: miring)
  const z0 = -24 + i * 0.945; const y = F1 + (i + 0.5) * 0.578; inv(x - 0.1, F1, z0, x + 0.1, y + 0.95, z0 + 0.945, 'plaster');
}
for (const x of [-2.5, 2.5]) box(x - 0.1, F1, -15.5, x + 0.1, F2 + 1, -13, 'plaster', { cap: 1 });
stairs('z', -44.1, -42, 0, F1, -10.4, 10.4, 6);
box(-12, 9.4, -42, 12, 9.8, -13, 'ceiling'); inv(-14.6, 9.8, -44.6, 14.6, 10.3, -16, 'roof'); inv(-9, 10.3, -38, 9, 12.5, -13, 'roof');
lamps.push({ p: [0, 8.4, -20], c: [1, 0.86, 0.68], i: 50 }, { p: [-5, 7.8, -34], c: [1, 0.86, 0.68], i: 50 }, { p: [5, 7.8, -34], c: [1, 0.86, 0.68], i: 50 });
for (const s of [-1, 1]) lamps.push({ p: [s * 9.4, 5, -20], c: [1, 0.84, 0.64], i: 17 });

// ───────────── PROPS ─────────────
// taman depan
inv(-1.8, 0, 36, 1.8, 1.5, 38.6, 'stone'); prop('boulder', 0, 0, 37.3); inv(-0.25, 0, 33.7, 0.25, 14, 34.3, 'plaster'); prop('flag', 0, 0, 34);
inv(-13, 0, 41.4, 13, 0.35, 45.6, 'water'); for (const z of [41.1, 45.5]) box(-13.4, 0, z, 13.4, 0.55, z + 0.4, 'stone'); for (const x of [-13.4, 13]) box(x, 0, 41.5, x + 0.4, 0.55, 45.5, 'stone');
prop('fountain', 0, 0.35, 43.5);
for (const s of [-1, 1]) {
  hedge(s > 0 ? 7 : -17, 27.4, s > 0 ? 17 : -7, 28.6); hedge(s > 0 ? 25 : -36, 33, s > 0 ? 36 : -25, 34.2); hedge(s > 0 ? 42 : -48, 22, s > 0 ? 48 : -42, 23.2); hedge(s > 0 ? 26 : -31, 20.6, s > 0 ? 31 : -26, 21.6);
  for (const [x, z] of [[21, 31], [31, 27], [45, 31], [58, 37], [8.5, 47.6]]) { inv(s * x - 0.28, 0, z - 0.28, s * x + 0.28, 7, z + 0.28, 'wood'); prop('palm', s * x, 0, z, 0, { h: x === 21 ? 9.5 : x === 31 ? 8 : 6.5 + (x % 3) * 0.7 }); }
  for (const [x, z] of [[61, -6.4], [61, -18], [54, -36], [38, -50], [62, -52], [24, -57], [48, -26]]) { inv(s * x - 0.4, 0, z - 0.4, s * x + 0.4, 5, z + 0.4, 'wood'); prop('tree', s * x, 0, z, 0, { h: 9 + ((x * 7 + z) % 5) * 0.7 }); }
  for (const [x, y, z] of [[15.5, 0, 24], [34, 0, 30], [50.5, 0, 28], [24, 0, 46.5], [22, -1.5, 70], [44, -1.5, 66], [20, 0, -30], [40, 0, -34]]) { inv(s * x - 0.16, y, z - 0.16, s * x + 0.16, y + 4.6, z + 0.16, 'metal'); prop('lamp', s * x, y, z); }
  // tembok andesit alun-alun
  for (const [a, b] of [[-13, 0], [20.5, 37], [44.5, 46]]) box(s * a, -1.5, 49.6, s * b, a < 0 ? 0.55 : 0.9, 50.4, 'andesite');
  box(s * 13, -1.5, 49.6, s * 14.6, 0.9, 50.4, 'andesite');
  stairs('z', 53, 50, -1.5, 0, s * 14.6, s * 20.5, 8, 'andesite'); stairs('z', 53, 50, -1.5, 0, s * 37, s * 44.5, 8, 'andesite');
  solid('jersey', s * 17.5, -1.5, 57.2); solid('sand', s * 40.5, 0, 46.2); solid('sand', s * 17.5, 0, 38.6); solid('jersey', s * 29, -1.5, 55.5, 1);
  solid('sand', s * 22, 0, 18.4); solid('crate', s * 40.6, 0, 16.6); solid('crateS', s * 40.4, 1.3, 16.5); solid('jersey', s * 52.8, 0, 17.6, 1); solid('jersey', s * 35, 0, 41);
  solid('sand', s * 55, 0, -4.4, 1); solid('crate', s * 53, 0, -11); solid('crate', s * 64, 0, -8); solid('jersey', s * 57, 0, -20);
  solid('jersey', s * 18, 0, -20.6, 1); solid('sand', s * 26, 0, -24); solid('jersey', s * 33, 0, -21); solid('crate', s * 30, 0, -40); solid('crateS', s * 31.3, 0, -40.2); solid('sand', s * 9, 0, -48.5); solid('jersey', s * 44, 0, -44, 1);
  hedge(s > 0 ? 17 : -29, -37, s > 0 ? 29 : -17, -36); hedge(s > 0 ? 36 : -46, -29, s > 0 ? 46 : -36, -28);
  inv(s * 14.6, 0, -13.6, s * 14.61, 0.01, -13.61, 'grass');
}
for (let i = 0; i < 3; i++) box(-13 - 0.8 * (2 - i), -1.5, 50.4, 13 + 0.8 * (2 - i), -1.5 + 0.2 * (i + 1), 53.2 - i * 0.8, 'andesite');
inv(-11.6, 0.55, 49.8, 11.6, 2.3, 50.2, 'metal'); prop('letters', 0, 0.55, 50);
solid('angkot', -24, -1.5, 62, 0, { col: 0x2f7d3a }); solid('angkot', 27, -1.5, 60, 1, { col: 0x2f7d3a }); solid('angkot', 40, 0, 38, 0, { col: 0x1d5fa8 }); solid('cart', 8, -1.5, 63); solid('cart', -9, -1.5, 59, 1);
solid('anoa', 58, 0, 7, 1); solid('maung', -58, 0, 10, 1); solid('angkot', -57, 0, 33, 0, { col: 0xb5452b }); solid('maung', 40, 0, -52, 0); solid('anoa', -38, 0, -52, 0);
solid('angkot', -60, 0, -30, 1, { col: 0x2f7d3a }); solid('crate', 60, 0, -31); solid('crate', 61.4, 0, -31); solid('crateS', 60.6, 1.3, -31);
// interior — A: Museum (timur, x<0)
solid('display', -30, F1, 0, 0); solid('display', -24, F1, 2.6, 1); solid('crate', -36.4, F1, -2.8); solid('crate', -37.7, F1, -2.8); solid('crateS', -37, F1 + 1.3, -2.8); solid('display', -40, F1, 1.6, 1); solid('sand', -20.4, F1, -1.6, 1); solid('crate', -33, F1, 3.6); solid('display', -27, F1, -3.2);
solid('locker', -31, F1, 12.1); solid('locker', -32.3, F1, 12.1); solid('crate', -44.6, F1, 11.4); solid('crateS', -17, F1, 11.7); solid('crate', -46, F1, -7.6);
// interior — B: Kantor (barat, x>0)
for (const [x, z] of [[24, 1.6], [24, -1.8], [30.5, 2.6], [30.5, -2.6], [37, 1.4], [37, -2.2]]) solid('desk', x, F1, z, 0);
solid('cab', 27.3, F1, 0, 1); solid('cab', 34, F1, 0, 1); solid('cab', 20.4, F1, 1.4, 1); solid('crate', 40.4, F1, 0.4); solid('sand', 33.6, F1, -3.9); solid('cab', 32, F1, 12, 0); solid('desk', 45, F1, 9.6, 1); solid('desk', 17, F1, 9.6, 1); solid('cab', 45.6, F1, -8.2, 0);
// lt. 2 & blok tengah
for (const s of [-1, 1]) { solid('cab', s * 27, F2, 8.4, 1); solid('crate', s * 40, F2, 7); solid('desk', s * 18, F2, 9.4, 1); solid('cab', s * 24, F2, -9.4, 1); solid('crateS', s * 43, F2, -8); solid('bench', s * 8, F2, -10.8); solid('bench', s * 10.8, F1, 4, 1); solid('desk', s * 9.8, F1, -24.6, 1); solid('crate', s * 6.4, F1, -31); solid('sand', s * 5, F1, -37.4); }
solid('crateS', -8.8, F1, -14.4);
// ───────────── KAWASAN SEKITAR (tata letak OpenStreetMap) ─────────────
const pohon = (x, z, h = 10, big = 0) => { const y = z > 50 ? L : 0, k = big ? 0.55 : 0.4; inv(x - k, y, z - k, x + k, y + 6, z + k, 'wood'); prop('tree', x, y, z, 0, big ? { h, big } : { h }); };
const lampu = (x, z) => { const y = z > 50 ? L : 0; inv(x - 0.16, y, z - 0.16, x + 0.16, y + 4.6, z + 0.16, 'metal'); prop('lamp', x, y, z); };
const gedung = (x0, z0, x1, z1, h) => inv(x0, -2, z0, x1, h, z1, 'plaster', { map: 1 }); // gedung tetangga: pejal, tidak bisa dimasuki
// Gedung DPRD Provinsi Jawa Barat (barat laut) dan Kantor Pusat Pos Indonesia (timur laut) dengan sayap serongnya
gedung(46, 42, 66, 104, 8.6); gedung(66, 42, 86, 66, 8.6); gedung(66, 82, 86, 104, 8.6);
gedung(-81, 46, -46, 105, 8.6); gedung(-73, 43, -69, 47, 8.6);
export const SERONG = { a: [-69, 43], b: [-103, 11] }; // muka sayap serong Kantor Pos
for (let i = 0; i < 68; i++) { const x = -69 - i * 0.5, z = 43 - i * 0.5 * 32 / 34; inv(x - 0.5, -1, z - 0.2, x, 8.6, z + 22, 'plaster', { map: 1 }); }
// pos satpam (OSM: CCTV dan Pos Satpam Gedung Sate) dan pos polisi di tepi Jl. Diponegoro
inv(36, L, 95.5, 41, 1.5, 100.5, 'plaster', { map: 1 }); inv(-79, L, 121.4, -75, 1.4, 124, 'plaster', { map: 1 });
// tembok rendah di tepi Jl. Diponegoro; terbuka di dua jalan masuk dan di tengah
for (const [a, b] of [[-46, -30], [-20, -4], [4, 18], [28, 46]]) box(a, L, 117, b, L + 1.05, 117.6, 'andesite');
// halaman depan: rumput di antara dua jalan masuk (x = 23 dan x = -25)
for (const [a, b, c, d] of [[-17, 82, -7, 83], [5, 82, 14, 83], [-17, 105, -8, 106], [5, 105, 14, 106], [-44, 90, -34, 91], [29, 78, 36, 79]]) hedge(a, b, c, d, 0.95, L);
solid('sand', -11.5, L, 92); solid('sand', 9.5, L, 93.5); solid('jersey', -2, L, 87); solid('bench', -4.4, L, 99, 1); solid('bench', 2.4, L, 99, 1); solid('jersey', -25, L, 84); solid('jersey', 22, L, 85); solid('jersey', -24, L, 109.5); solid('jersey', 24, L, 111);
solid('angkot', 24.4, L, 99, 1, { col: 0x1d5fa8 }); solid('maung', -26.4, L, 97, 1); solid('angkot', 43.6, L, 72, 1, { col: 0x2f7d3a }); solid('mpv', 43.6, L, 79.5, 1); solid('mpv', 43.6, L, 86.5, 1);
solid('crate', 33.4, L, 89); solid('crateS', 34.6, L, 89.2); solid('sand', 34, L, 108); solid('crate', -38.4, L, 79); solid('crateS', -38.2, L + 1.3, 79.1); solid('sand', -37, L, 101); solid('anoa', -39.5, L, 111, 0);
for (const [x, z, h, b] of [[-14, 78, 9], [11.5, 78, 9.4], [-15, 112, 10, 1], [12, 112, 10.4, 1], [-34, 70, 9.6], [-42.6, 84, 10], [-33, 95, 10.6, 1], [-43, 104, 9.6], [31.4, 60, 9.4], [31.4, 71, 10], [32, 83, 9.2], [31, 95, 9.8], [43, 108, 10.4], [-32, 112, 9.4]]) pohon(x, z, h, b);
for (const [x, z] of [[-20, 82], [-20, 98], [-20, 114.6], [17.4, 82], [17.4, 98], [17.4, 114.6], [-30.4, 88], [28.4, 88], [-50, 119], [52, 119], [-70, 119], [70, 119]]) lampu(x, z);
papan(4.6, 96, 7, 96, L); papan(-9.4, 90.4, -7, 90.4, L); // papan kayu di halaman depan
// Jl. Diponegoro
solid('anoa', -52, L, 127, 0); solid('anoa', 58, L, 131, 0); solid('angkot', 40, L, 123.2, 0, { col: 0x2f7d3a }); solid('mpv', -34, L, 134.6, 0); solid('maung', 24, L, 133.6, 0); solid('angkot', -66, L, 134.4, 0, { col: 0xb5452b }); solid('mpv', 76, L, 123.4, 0);
solid('sand', -16, L, 121.4); solid('sand', 15, L, 121.6); solid('jersey', -40, L, 124.4, 1); solid('jersey', 36, L, 130, 1); solid('jersey', -24, L, 128.6, 1); solid('sand', 70, L, 118.6); solid('sand', -62, L, 120.4); solid('cart', 47.4, L, 119.4); solid('bench', -57, L, 118.8);
for (const s of [-1, 1]) for (let z = 121.2; z < 137; z += 2.55) solid('jersey', s * 87, L, z, 1);
for (const [x, z, h, b] of [[-52, 109, 9.6], [-64, 111, 10], [-76, 109, 9.4], [54, 109, 10], [66, 111, 9.6], [80, 109, 10.2]]) pohon(x, z, h, b);
// halaman timur: jalan serong di muka Kantor Pos, dua taman kecil
for (const [a, b, c, d] of [[-88, -15, -78, -14], [-76, -5, -67, -4], [-71.5, 6, -70.5, 14], [-91, -43.6, -81, -42.6], [-75, -43.6, -66, -42.6], [-84, -5, -83, 4]]) hedge(a, b, c, d);
for (const [x, z, h, b] of [[-73, -18, 10.4, 1], [-86, -9, 9.8], [-66.5, 1, 9.4], [-77, 1.5, 10], [-68, 15, 9.6], [-90, -20, 9.4], [-78, -40.6, 9.6], [-93, -45, 9.2], [-64.6, -45.6, 9.8], [-101, -28, 9.6], [-101, -42, 10]]) pohon(x, z, h, b);
for (const [x, z] of [[-62.4, 20], [-63, -12], [-80, 9.6], [-93, -14], [-78, -35], [-92.6, -36]]) lampu(x, z);
solid('angkot', -99.8, 0, -18, 1, { col: 0x2f7d3a }); solid('mpv', -99.8, 0, -8, 1); solid('maung', -80, 0, -31, 0); solid('sand', -70, 0, -29.4); solid('crate', -92.4, 0, -29); solid('crateS', -91.2, 0, -28.8); solid('jersey', -64, 0, -38, 1); solid('jersey', -74, 0, 21.6); solid('sand', -84, 0, 13, 0); solid('jersey', -95, 0, -50); solid('bench', -80, 0, -8.6); solid('angkot', -66, 0, 27.4, 0, { col: 0x1d5fa8 }); solid('sand', -60.6, 0, 36.6);
// lapangan tenis (OSM: leisure=pitch, sport=tennis)
for (const x of [-84.4, -68.6]) { clip(x - 5.6, 0, -76.6, x + 5.6, 0.95, -76.4); prop('tenis', x, 0, -76.5); }
solid('sand', -76.5, 0, -68); solid('crate', -76.8, 0, -84); solid('crateS', -75.6, 0, -84.2); solid('jersey', -64, 0, -88); solid('jersey', -89, 0, -66); solid('bench', -76.5, 0, -76.5, 1);
// halaman barat: jalan samping dan parkiran menuju Masjid Al-Muttaqin
for (const [a, b, c, d] of [[62, -4.6, 72, -3.6], [62, 11, 63, 19], [62, -45, 72, -44], [80, -45, 92, -44], [76, -3, 84, -2]]) hedge(a, b, c, d);
for (const [x, z, h, b] of [[67, 3, 10.4, 1], [77, -5.4, 9.4], [66, 14, 9.6], [62, -40, 9.8], [76, -40.6, 9.4], [90, -39.6, 10], [100.8, -52, 9.8], [100.6, -24, 9.4]]) pohon(x, z, h, b);
for (const [x, z] of [[60.6, 28], [73.4, -14], [90, -14], [60.6, -28], [82, -35.4], [97, -45.6]]) lampu(x, z);
solid('mpv', 92.6, 0, -3.4, 1); solid('angkot', 85.4, 0, 4, 1, { col: 0xb5452b }); solid('mpv', 78, 0, 11.4, 1); solid('angkot', 69.6, 0, 20.4, 1, { col: 0x2f7d3a }); solid('mpv', 62.6, 0, 33, 0);
solid('sand', 70, 0, -20, 1); solid('crate', 80, 0, -24); solid('crateS', 80.1, 1.3, -24); solid('crate', 81.5, 0, -23.4); solid('jersey', 88, 0, -18); solid('maung', 75, 0, -30.6, 0); solid('anoa', 93, 0, -28, 1); solid('jersey', 66, 0, -10.4); solid('jersey', 72, 0, -48.6); solid('sand', 60.6, 0, -57); solid('mpv', 87, 0, -51, 0);
// taman belakang di dalam jalan lingkar "Taman Gesat"
for (const s of [-1, 1]) for (const [a, b, c, d] of [[7, -72, 17, -71], [22, -80, 23, -70], [8, -86, 18, -85], [30, -86, 40, -85]]) hedge(s > 0 ? a : -c, b, s > 0 ? c : -a, d);
for (const [x, z, h, b] of [[-12, -78, 10.8, 1], [13, -78, 10.4, 1], [-28, -74, 9.8], [29, -74, 10], [-30, -81, 9.4], [36, -80, 10.2], [-20, -90, 9.6], [18, -89.6, 9.8], [48, -72, 9.6], [-54, -72, 9.4], [-55, -86, 10], [-46, -98, 10.2], [-30, -103, 9.8], [30, -102, 10], [46, -99, 10.6], [62, -82, 9.8], [64, -98, 10.4], [76, -76, 10.6], [80, -92, 9.8], [92, -66, 9.6], [94, -84, 10.2], [90, -103, 10], [-62, -102, 9.8], [-78, -101, 10.4], [-94, -100, 9.6], [-97, -80, 9.8], [-97, -64, 9.6], [-16, -109, 9.4], [16, -109, 9.6]]) pohon(x, z, h, b);
for (const [x, z] of [[-4, -68], [4, -68], [-4, -90], [4, -90], [-40, -70], [42, -70], [-40, -100], [40, -96], [70, -86], [-58, -96]]) lampu(x, z);
solid('sand', -11, 0, -66.4); solid('sand', 12, 0, -66.6); solid('jersey', 0, 0, -75); solid('crate', -36, 0, -77); solid('crateS', -34.8, 0, -77.2); solid('crate', 45, 0, -80); solid('sand', -26, 0, -98.8); solid('sand', 26, 0, -96.8); solid('bench', -5.6, 0, -79, 1); solid('bench', 5.6, 0, -79, 1); solid('jersey', -50, 0, -64); solid('jersey', 50, 0, -66, 1); solid('maung', -46, 0, -82, 1); solid('angkot', 55.6, 0, -76, 1, { col: 0x2f7d3a });
solid('sand', 70, 0, -68); solid('crate', 84, 0, -80); solid('crateS', 85.2, 0, -80.2); solid('sand', 76, 0, -100, 1); solid('jersey', 60, 0, -90, 1); solid('jersey', -84, 0, -98); solid('sand', -68, 0, -98, 1);
// ───────────── BATAS ─────────────
clip(-105, -4, -114, 105, 40, -112); clip(-105, -4, -114, -103, 40, 14); clip(103, -4, -114, 105, 40, 4);
for (let i = 0; i < 80; i++) clip(63 + i * 0.5, -4, 41.5 - i * 0.5, 63.5 + i * 0.5, 40, 44 - i * 0.5); // pagar serong sisi masjid
clip(-90, -4, 100, -88, 40, 140); clip(88, -4, 100, 90, 40, 140); clip(-90, -4, 138, 90, 40, 140); clip(-90, -4, 100, -81, 40, 105); clip(86, -4, 100, 90, 40, 104);

// ───────────── DATA PERMAINAN ─────────────
export const SITES = {
  A: { name: 'A', label: 'Museum', box: [-39, F1 - 0.2, -4.6, -21, F1 + 2.5, 4.6], c: [-29.5, F1, -1.6] },
  B: { name: 'B', label: 'Kantor', box: [21, F1 - 0.2, -4.6, 39, F1 + 2.5, 4.6], c: [28.8, F1, -1.4] },
};
export const SPAWNS = {
  red: [[-6, 124], [-3, 126], [0, 124], [3, 126], [6, 124], [-8, 128], [8, 128], [-2, 129.5], [2, 129.5], [0, 127.5]].map(([x, z]) => [x, L, z, 0]),
  blue: [[-6, -101], [-3, -103], [0, -101], [3, -103], [6, -101], [-8, -105], [8, -105], [-2, -107], [2, -107], [0, -105]].map(([x, z]) => [x, 0, z, Math.PI]),
};
// tempat latihan: berdiri di start, sasaran {n nama, at letak, to ujung bolak-balik, lari, duck jongkok}
export const LATIHAN = {
  start: [0.5, L, 113, 0],
  T: [{ n: 'Sasaran 10 m', at: [-3, L, 103.4] }, { n: 'Sasaran 20 m', at: [1, L, 93] }, { n: 'Sasaran jalan', at: [-6, L, 84.6], to: [2, 84.6] }, { n: 'Sasaran lari', at: [-9, L, 75], to: [8, 75], lari: 1 }, { n: 'Sasaran 55 m', at: [-1, L, 58] }, { n: 'Di balik papan', at: [5.8, L, 95.3], tembus: 1 }, { n: 'Di balik tanaman', at: [-8, L, 80.9], duck: 1, tembus: 1 }],
};
// titik respawn deathmatch
export const DM_SPAWNS = [[0, -1.5, 66], [-45, -1.5, 60], [45, -1.5, 60], [54, 0, 38], [-55, 0, 41], [0, 0, 25], [-60, 0, -2], [60, 0, -14], [30, 0, -30], [-30, 0, -30], [0, 0, -54], [-50, 0, -50], [52, 0, -50], [0, F1, -34], [-44, F1, 0], [44, F1, 2], [-20, F2, 11], [20, F2, 11], [-42, F2, -11], [42, F2, -11], [0, F2, -9.4], [0, F1, 10.6],
  [-25, L, 113], [23, L, 105], [0, L, 126], [-72, L, 128], [70, L, 126], [40, L, 92], [-85, 0, -24], [-72, 0, 24], [84, 0, -12], [68, 0, 26], [-72, 0, -92], [-90, 0, -56], [0, 0, -102], [-34, 0, -92], [70, 0, -90], [96, 0, -62], [40, 0, -76]];
// titik jaga bot biru per situs + titik intai
export const HOLDS = {
  A: [[-22, F1, -3.6], [-38.6, F1, 3.4], [-42, F2, 6.4], [-20, F2, -6.4], [-34, F1, 8], [-14, F1, 2], [-44, F1, -2]],
  B: [[22, F1, 3.6], [38.8, F1, 3.4], [42, F2, 6.6], [20, F2, -6.4], [34, F1, 8], [14, F1, 2], [44, F1, -2]],
  M: [[0, F1, -10], [0, F2, -9.6], [-9, F2, 7], [9, F2, 7], [-6, F1, -2]],
};
// rute penyerang (titik antara) menuju situs: lewat jalan masuk, tengah, atau memutar halaman samping
export const ROUTES = {
  A: [[[-23, L, 104], [-40.5, 0, 48], [-38, 0, 17]], [[-10, L, 97], [-17.5, 0, 48], [-22, 0, 16.8]], [[0, L, 100], [17.5, 0, 48], [0, 0, 24], [-14, F1, 0]], [[-32, L, 86], [-40.5, 0, 48], [-55, 0, 30], [-53, 0, 0]], [[-23, L, 104], [-17.5, 0, 48], [0, 0, 24], [0, F1, -10.4], [0, F1, -25.4], [-16, F2, -8]], [[-32, L, 86], [-40.5, 0, 48], [-61, 0, 23], [-62, 0, -20], [-34, 0, -18]]],
  B: [[[21, L, 104], [40.5, 0, 48], [38, 0, 17]], [[9, L, 97], [17.5, 0, 48], [22, 0, 16.8]], [[0, L, 100], [-17.5, 0, 48], [0, 0, 24], [14, F1, 0]], [[30, L, 86], [40.5, 0, 48], [54, 0, 30], [54, 0, 0]], [[21, L, 104], [17.5, 0, 48], [0, 0, 24], [0, F1, -10.4], [0, F1, -25.4], [16, F2, -8]], [[30, L, 86], [40.5, 0, 48], [60, 0, 24], [62, 0, -22], [34, 0, -18]]],
};
export const ZONES = [ // nama lokasi untuk HUD & bot, diperiksa berurutan
  ['Situs A · Museum', -39, F1 - 0.3, -5, -21, 5.9, 5], ['Situs B · Kantor', 21, F1 - 0.3, -5, 39, 5.9, 5],
  ['Lobi Utama', -12, F1 - 0.3, -13, 12, 5.9, 13], ['Lobi Atas', -12, 5.9, -13, 12, 12, 13], ['Portiko', -10.5, 1, 13, 10.5, 6, 19.5],
  ['Tangga Agung', -12, 1, -27, 12, 12, -13], ['Aula Belakang', -12, 1, -42, 12, 12, -27],
  ['Galeri Belakang', -50, 1, -13, 50, 5.9, -9], ['Balkon Timur', -50, 5.9, -13, -12, 12, 13], ['Balkon Barat', 12, 5.9, -13, 50, 12, 13],
  ['Sayap Timur', -50, 1, -13, -12, 5.9, 13], ['Sayap Barat', 12, 1, -13, 50, 5.9, 13],
  ['Jl. Diponegoro', -110, -5, 117.3, 110, 10, 142], ['Halaman Depan', -110, -5, 76, 110, 10, 117.3], ['Alun-alun', -50, -5, 50, 50, 10, 76], ['Taman Depan', -50, -1, 13, 50, 20, 50],
  ['Sisi Timur', -57.5, -1, -20, -50, 20, 50], ['Sisi Barat', 50, -1, -20, 57.5, 20, 50], ['Lapangan Tenis', -93, -1, -94, -60.5, 20, -59.5], ['Halaman Kantor Pos', -110, -1, -58, -57.5, 20, 50],
  ['Parkir Masjid', 57.5, -1, -12.5, 110, 20, 50], ['Halaman Barat', 57.5, -1, -58, 110, 20, -12.5], ['Halaman Belakang', -57.5, -1, -62, 57.5, 20, -13], ['Taman Belakang', -110, -1, -114, 110, 20, -58],
];
export const SUN = (() => { const v = [-0.6, 0.5, 0.62], l = Math.hypot(...v); return v.map((c) => c / l); })();
export const SUNC = [3.95, 3.06, 2.08]; // warna matahari rendah (dari timur laut); ubah SUN/SUNC → npm run bake
export const NAME = 'Gedung Sate', TAG = 'Lima lawan lima di jantung Kota Bandung. Slot kosong diisi bot.', PEAK = 'tangkuban';
export const GRID = { x: -68, y: -2, z: -64, nx: 136, ny: 26, nz: 140 }; // grid probe cahaya (1 m) di sekitar gedung
export const OPEN = true; // kawasan lebih luas dari GRID: di luarnya cahaya langit terbuka + peta bayangan kedua
export const LIVE = 135; // lama satu ronde (dtk), jarak ke situs lebih jauh dari peta lain
export const NAV = { x0: -103, z0: -112, nx: 412, nz: 500, start: [0, L, 126] }; // grid jalan bot (0,5 m)
export const RADAR = { b: [-105, -114, 105, 140], y: 5.4, lv: [{ mid: 2.4, lo: [-1, 2.3], a: 0.32 }, { mid: 7.6, lo: [6, 7.5], a: 0.22 }] };
export const MENU = { cam: [-1.2, 0.35, 63.2], look: [-0.6, 2.6, 40], y: -1.5, z: 0 };
