// Denah Gedung Negara Sumedang dan Keraton Sumedang Larang (meter). +z = depan (utara, Alun-alun), -z = belakang (kolam Empang), -x = timur (keraton).
// Ukuran dan letak Gedung Negara, bangunan selasar, dan kompleks keraton memakai denah © OpenStreetMap contributors (ODbL),
// dirapatkan supaya jaraknya pas untuk permainan. Pembagian ruang di dalam gedung adalah perkiraan.
import { kit } from './kit.js';
export const F = 0.6, TOP = 5; // lantai utama, plafon Gedung Negara
export const O1 = 0.3, O2 = 3.9, O3 = 7.4; // lantai kantor
export const KB = 1; // lantai panggung Bumi Kaler
export const POND = [0, -46, 24, -35];

const K = kit(), { box, inv, clip, wall, op, stairs, prop, solid, hedge, papan } = K;
export const { boxes, walls, props, lamps } = K;
const lamp = (x, y, z, i = 18) => lamps.push({ p: [x, y, z], c: [1, 0.86, 0.67], i });
const win = (c, w, y0, y1, st = 'pane') => op(c, w, y0, y1, 'rect', 'clip', { st });
const door = (c, w, y0, y1, st = 'door') => op(c, w, y0, y1, 'rect', 'open', { st });
const shut = (c, w, y0, y1) => op(c, w, y0, y1, 'rect', 'solid', { st: 'shut' });

// ───────────── TANAH & KOLAM ─────────────
{
  const [x0, z0, x1, z1] = POND, g = (a, b, c, d) => inv(a, -4, b, c, 0, d, 'grass');
  g(-70, -66, 70, z0); g(-70, z0, x0, z1); g(x1, z0, 70, z1); g(-70, z1, 70, 50); inv(-70, -4, 50, 70, 0, 80, 'paving');
  inv(x0, -4, z0, x1, -0.76, z1, 'water'); // kolam dangkal: bisa diseberangi, undakan batu di sekelilingnya
  for (const [a, b, c, d] of [[x0, z0, x1, z0 + 0.8], [x0, z1 - 0.8, x1, z1], [x0, z0 + 0.8, x0 + 0.8, z1 - 0.8], [x1 - 0.8, z0 + 0.8, x1, z1 - 0.8]]) box(a, -0.76, b, c, -0.38, d, 'stone');
}

// ───────────── GEDUNG NEGARA (32 × 44 m) ─────────────
inv(-16, 0, -26, 16, F, 18, 'marmer');
{
  const T = 0.4, o = (row, ext) => ({ b: 'gn', row, ext });
  wall('x', 18 - T / 2, T, -16, 16, F, TOP, [door(0, 3, F, 3.7), door(-4.4, 1.9, F, 3.5), door(4.4, 1.9, F, 3.5), ...[8.4, 11.2, 14].flatMap((c) => [win(c, 1.9, 1.5, 3.6), win(-c, 1.9, 1.5, 3.6)])], o('main', 1));
  wall('x', -26 + T / 2, T, -16, 16, F, TOP, [door(-6, 2.2, F, 3.4), door(6, 2.2, F, 3.4), win(0, 2, 1.5, 3.5), ...[10.2, 13.6].flatMap((c) => [win(c, 1.7, 1.5, 3.5), win(-c, 1.7, 1.5, 3.5)])], o('main', -1));
  for (const s of [-1, 1]) {
    wall('z', s * (16 - T / 2), T, -26 + T, 18 - T, F, TOP, [door(1, 2.4, F, 3.4), ...[14.5, 10.8, 6, -7.5, -11.5, -17.5, -22].map((c) => win(c, 1.8, 1.5, 3.5))], o('main', s));
    stairs('x', s * 17.4, s * 16, 0, F, -0.8, 2.8, 3, 'stone');
    // dinding aula dan kamar samping
    wall('z', s * 9, 0.3, -15, 9, F, TOP, [door(5.4, 2, F, 3.5, 'gap'), op(-2.6, 3, F, 4, 'arch', 'open', { st: 'gap' }), door(-11.6, 2, F, 3.5, 'gap')], o('in', 0));
    wall('x', -5.4, 0.3, s * 9.15, s * 15.6, F, TOP, [door(s * 12.4, 1.9, F, 3.3, 'gap')], o('in', 0));
  }
  wall('x', 9, 0.3, -15.6, 15.6, F, TOP, [op(0, 4.4, F, 4.4, 'arch', 'open', { st: 'gap' }), door(-6.4, 1.8, F, 3.4, 'gap'), door(6.4, 1.8, F, 3.4, 'gap'), door(-12.6, 1.8, F, 3.4, 'gap'), door(12.6, 1.8, F, 3.4, 'gap')], o('in', 0));
  wall('x', -15, 0.3, -15.6, 15.6, F, TOP, [door(-6.8, 2, F, 3.4, 'gap'), door(6.8, 2, F, 3.4, 'gap'), door(-12.4, 1.8, F, 3.3, 'gap'), door(12.4, 1.8, F, 3.3, 'gap')], o('in', 0));
  wall('z', 0, 0.3, -25.6, -15.15, F, TOP, [door(-20.4, 2.4, F, 3.4, 'gap')], o('in', 0));
  for (const s of [-1, 1]) stairs('z', -27.4, -26, 0, F, s * 6 - 1.6, s * 6 + 1.6, 3, 'stone');
  inv(-15.6, TOP, -25.6, 15.6, TOP + 0.2, 17.6, 'ceiling'); // plafon
  inv(-17.6, TOP + 0.2, -27.6, 17.6, TOP + 0.6, 19.4, 'genteng'); inv(-12.5, TOP + 0.6, -22.5, 12.5, 7.6, 14.4, 'genteng'); inv(-7, 7.6, -17, 7, 9.8, 9, 'genteng');
  box(-4.6, F, -14.8, 4.6, F + 0.4, -11.4, 'karpet'); // panggung aula
  // serambi mobil: atap datar, empat tiang putih
  inv(-8.6, 0, 18, 8.6, F, 20.4, 'marmer'); stairs('z', 21.6, 20.4, 0, F, -8.2, 8.2, 3, 'stone');
  inv(-9, 4.3, 18, 9, 5.15, 26, 'plaster');
  for (const x of [-7.6, -2.7, 2.7, 7.6]) { box(x - 0.36, 0, 24.6, x + 0.36, 4.3, 25.32, 'plaster', { pillar: 1 }); if (Math.abs(x) > 5) box(x - 0.36, F, 19.4, x + 0.36, 4.3, 20.1, 'plaster', { pillar: 1 }); }
  lamp(0, 4.1, -2.5, 46); lamp(-5.5, 4.2, 4, 24); lamp(5.5, 4.2, 4, 24); lamp(0, 4.1, -10, 26); lamp(0, 4.2, 13.4, 26); lamp(0, 3.9, 22.6, 14);
  for (const s of [-1, 1]) { lamp(s * 10.5, 4.2, 13.4, 18); lamp(s * 12.4, 4.2, 2, 18); lamp(s * 12.4, 4.2, -10, 18); lamp(s * 8, 4.2, -20.4, 22); }
}

// ───────────── SELASAR KANTOR (timur Gedung Negara) ─────────────
inv(-27, 0, -28, -20, O1, 14, 'tegel');
{
  const o = (row, ext) => ({ b: 'sl', row, ext }), Y = 3.4;
  wall('z', -22.7, 0.3, -27.7, 13.7, O1, Y, [-25, -10.8, -3, 11].map((c) => win(c, 1.7, 1.2, 2.7)).concat([-21.5, -16.5, -6.8, 4, 8].map((c) => door(c, 1.5, O1, 2.7, 'wood'))), o('main', 1));
  wall('z', -26.85, 0.3, -27.7, 13.7, O1, Y, [-24, -12, 0, 11].map((c) => win(c, 1.5, 1.3, 2.7)).concat([-18.5, 5.5].map((c) => door(c, 1.7, O1, 2.7, 'wood')), [shut(-6, 1.5, O1, 2.7)]), o('main', -1));
  for (const z of [-27.85, 13.85]) wall('x', z, 0.3, -27, -22.55, O1, Y, [win(-24.8, 1.5, 1.3, 2.7)], o('main', Math.sign(z)));
  for (const z of [-13.6, 0.8]) wall('x', z, 0.2, -26.7, -22.85, O1, Y, z > 0 ? [] : [door(-24.8, 1.6, O1, 2.7, 'gap')], o('in', 0));
  for (let z = -27.4; z < 14; z += 3.4) box(-20.34, O1, z - 0.11, -20.12, 3.1, z + 0.11, 'darkwood');
  inv(-26.7, Y, -27.7, -22.85, Y + 0.12, 13.7, 'ceiling'); inv(-27.9, Y + 0.12, -28.9, -19.4, Y + 0.4, 14.9, 'genteng'); inv(-26, Y + 0.4, -27, -21.4, 4.9, 13, 'genteng');
  for (const z of [-20, -7, 7]) lamp(-24.8, 3, z, 18);
}

// ───────────── KERATON: tembok keliling 2,5 m ─────────────
export const KRT = [-64, -28, -31, 46], WH = 2.5;
{
  const seg = (ax, c, a, b) => (ax === 'x' ? inv(a, 0, c - 0.25, b, WH, c + 0.25) : inv(c - 0.25, 0, a, c + 0.25, WH, b));
  // [sumbu, letak, dari, sampai, gerbang[pusat, lebar]]
  for (const [ax, c, a, b, gs] of [['x', 46, -64.25, -30.75, [[-47.5, 4.4]]], ['x', -28, -64.25, -30.75, [[-41, 3.2]]], ['z', -31, -27.75, 45.75, [[-20, 2.8], [4.5, 3.2], [33.5, 3.4]]], ['z', -64, -27.75, 45.75, []]]) {
    let p = a; for (const [g, w] of gs) { seg(ax, c, p, g - w / 2 - 0.45); for (const s of [-1, 1]) { const q = g + s * (w / 2 + 0.225); ax === 'x' ? inv(q - 0.35, 0, c - 0.35, q + 0.35, 3, c + 0.35) : inv(c - 0.35, 0, q - 0.35, c + 0.35, 3, q + 0.35); } p = g + w / 2 + 0.45; } seg(ax, c, p, b);
    (boxes.gates ||= []).push({ ax, c, a, b, gs });
  }
}
export const GATES = boxes.gates; delete boxes.gates;

// Srimanganti (22 × 16 m): tembok putih berpelipit hitam, serambi lengkung di depan
inv(-59, 0, 14, -37, F, 30, 'tegel');
{
  const o = (row, ext) => ({ b: 'sm', row, ext }), Y = 4.6, T = 0.4;
  wall('x', 29.8, T, -59, -37, F, 4.4, [-57, -53.4, -49.8, -46.2, -42.6, -39].map((c, i) => op(c, 2.7, i === 2 || i === 3 ? F : F + 0.75, 3.7, 'arch', 'open', { st: 'arc' })), o('arcade', 1));
  for (const x of [-58.8, -37.2]) wall('z', x, T, 26.7, 29.6, F, 4.4, [op(28.2, 2.1, F, 3.4, 'arch', 'open', { st: 'arc' })], o('arcade', x < -50 ? -1 : 1));
  wall('x', 26.5, T, -59, -37, F, Y, [door(-48, 2.4, F, 3.4, 'green'), door(-55, 1.6, F, 3.3, 'green'), door(-41, 1.6, F, 3.3, 'green'), ...[-57.4, -52, -44, -38.6].map((c) => win(c, 1.3, 1.5, 3.3, 'gpane'))], o('main', 1));
  wall('x', 14.2, T, -59, -37, F, Y, [door(-48, 2.4, F, 3.4, 'green'), door(-55.4, 1.7, F, 3.3, 'green'), ...[-52, -44, -40].map((c) => win(c, 1.5, 1.5, 3.3, 'gpane'))], o('main', -1));
  for (const s of [-1, 1]) wall('z', -48 + s * 10.8, T, 14.4, 26.3, F, Y, [...(s > 0 ? [door(20, 1.8, F, 3.3, 'green')] : [win(20, 1.5, 1.5, 3.3, 'awn')]), win(16.6, 1.5, 1.5, 3.3, 'awn'), win(23.6, 1.5, 1.5, 3.3, 'awn')], o('main', s));
  for (const x of [-52.6, -43.4]) wall('z', x, 0.3, 14.4, 26.3, F, Y, [door(23.4, 1.9, F, 3.3, 'gap'), door(17.4, 1.9, F, 3.3, 'gap')], o('in', 0));
  inv(-58.6, Y, 14.4, -37.4, Y + 0.2, 26.3, 'ceiling'); inv(-58.6, 4.2, 26.7, -37.4, 4.4, 29.6, 'ceiling');
  inv(-60.4, Y + 0.2, 12.8, -35.6, Y + 0.6, 27.6, 'genteng'); inv(-60, 4.4, 27.6, -36, 4.7, 31.4, 'metal'); inv(-55.5, Y + 0.6, 16.5, -40.5, 7.8, 24, 'genteng');
  stairs('z', 31.2, 30, 0, F, -51.4, -44.6, 3); stairs('z', 12.8, 14, 0, F, -49.8, -46.2, 3); stairs('z', 12.8, 14, 0, F, -56.6, -54.2, 3); stairs('x', -35.8, -37, 0, F, 18.6, 21.4, 3); stairs('x', -35.8, -37, 0, F, 27, 29.4, 3); stairs('x', -60.2, -59, 0, F, 27, 29.4, 3);
  for (const x of [-55.6, -48, -40.4]) { lamp(x, 3.9, 20.4, 20); lamp(x, 3.6, 28.2, 11); }
}
// Bumi Kaler (18 × 14 m): rumah panggung kayu jati
inv(-60, 0, -24, -42, KB, -10, 'wood', { stage: 1 });
{
  const o = (row, ext) => ({ b: 'bk', row, ext, m: 'wood' }), Y = 4.1, T = 0.16;
  wall('x', -12.8, T, -60, -42, KB, Y, [door(-51, 2, KB, 3.4, 'teak'), ...[-57.6, -54.6, -47.4, -44.4].map((c) => win(c, 1.5, 1.8, 3.3, 'teak'))], o('main', 1));
  wall('x', -23.9, T, -60, -42, KB, Y, [door(-47, 1.8, KB, 3.3, 'teak'), ...[-57, -53.4, -50.2, -43.6].map((c) => win(c, 1.5, 1.8, 3.3, 'teak'))], o('main', -1));
  for (const s of [-1, 1]) wall('z', -51 + s * 8.92, T, -23.8, -12.88, KB, Y, [...(s > 0 ? [door(-18.4, 1.8, KB, 3.3, 'teak')] : [win(-18.4, 1.5, 1.8, 3.3, 'teak')]), win(-15, 1.5, 1.8, 3.3, 'teak'), win(-21.6, 1.5, 1.8, 3.3, 'teak')], o('main', s));
  wall('z', -53.4, 0.12, -23.8, -12.88, KB, Y, [door(-16.2, 1.9, KB, 3.3, 'gap')], o('in', 0));
  for (const x of [-59.8, -56.2, -52.6, -49.4, -45.8, -42.2]) box(x - 0.1, KB, -10.3, x + 0.1, 3.9, -10.1, 'darkwood', { post: 1 });
  for (const [a, b] of [[-59.7, -52.7], [-49.3, -42.3]]) inv(a, KB, -10.26, b, KB + 0.85, -10.14, 'wood', { rail: 1 });
  stairs('z', -8.2, -10, 0, KB, -52.4, -49.6, 5, 'wood'); stairs('z', -25.8, -24, 0, KB, -48.2, -45.8, 5, 'wood'); stairs('x', -40.2, -42, 0, KB, -19.6, -17.2, 5, 'wood');
  inv(-59.9, Y, -23.8, -42.1, Y + 0.12, -10, 'wood'); inv(-61.6, Y + 0.12, -25.6, -40.4, Y + 0.5, -8.6, 'genteng'); inv(-58, Y + 0.5, -22, -44, 6.3, -12, 'genteng'); inv(-55, 6.3, -19, -47, 7.8, -15, 'genteng');
  for (const [x, z] of [[-56.6, -18.4], [-49.6, -18.4], [-45, -18.4]]) lamp(x, 3.6, z, 26);
}
// Gedung Gendeng (tempat pusaka): tertutup, tidak bisa dimasuki
inv(-63.4, 0, -7, -58.4, 3.4, 10, 'bilik', { closed: 1 }); inv(-63.7, 3.4, -8, -57.4, 3.8, 11, 'genteng'); inv(-62.6, 3.8, -6, -59, 5, 9, 'genteng');
// Bale Gamelan: pendopo terbuka
inv(-38.6, 0, -15.4, -32.4, O1, -7.4, 'tegel');
for (const x of [-38.2, -32.8]) for (const z of [-15, -11.4, -7.8]) box(x - 0.13, O1, z - 0.13, x + 0.13, 3.1, z + 0.13, 'darkwood', { post: 1 });
inv(-39.4, 3.1, -16.2, -31.6, 3.5, -6.6, 'genteng'); inv(-37, 3.5, -13.8, -34, 4.8, -9, 'genteng'); lamp(-35.5, 2.7, -11.4, 9);

// ───────────── KANTOR TIGA LANTAI (barat) ─────────────
inv(32, 0, -10, 44, O1, 24, 'tegel');
{
  const o = (row, ext) => ({ b: 'kt', row, ext }), T = 0.3, X = 34.5, C1 = 3.5, C2 = 7;
  const W = (c, y, s = 'pane') => win(c, 2, y + 0.9, y + 2.4, s);
  // lantai 1
  wall('z', X, T, -9.7, 23.7, O1, C1, [door(-7.6, 2, O1, 2.7), door(0, 1.8, O1, 2.7), door(19.4, 1.8, O1, 2.7), W(4, O1), W(7.4, O1), W(12.4, O1), W(16, O1)], o('main', -1));
  wall('z', 43.85, T, -9.7, 23.7, O1, C1, [door(14, 2, O1, 2.7), W(-7, O1), W(0, O1), W(4.4, O1), W(8, O1), W(18, O1), W(21.4, O1)], o('main', 1));
  // lantai 2
  wall('z', X, T, -9.7, 23.7, O2, C2, [door(-8.4, 1.8, O2, 6.3), door(3, 1.8, O2, 6.3), door(17, 1.8, O2, 6.3), W(-1, O2), W(6.6, O2), W(13, O2), W(21, O2)], o('main', -1));
  wall('z', 43.85, T, -9.7, 23.7, O2, C2, [-7, 0, 4.4, 8, 13, 18, 21.4].map((c) => W(c, O2)), o('main', 1));
  for (const [y0, y1] of [[O1, C1], [O2, C2]]) {
    for (const z of [-9.85, 23.85]) wall('x', z, T, X - 0.15, 44, y0, y1, [W(37.4, y0), W(41, y0)], o('main', Math.sign(z)));
    wall('x', -4, 0.2, X + 0.15, 43.7, y0, y1, [door(y0 > 1 ? 42.6 : 35.7, 1.4, y0, y0 + 2.4, 'gap')], o('in', 0));
    wall('x', 10, 0.2, X + 0.15, 43.7, y0, y1, [door(39, 1.8, y0, y0 + 2.4, 'gap')], o('in', 0));
  }
  stairs('x', 36.1, 41.6, O1, O2, -6.6, -4.2, 18, 'tegel');
  const slab = (x0, z0, x1, z1) => box(x0, C1, z0, x1, O2, z1, 'tegel', { slab: 1 });
  slab(32, -10, 36.9, 24); slab(36.9, -10, 44, -6.7); slab(41.6, -6.7, 44, -4.1); slab(36.9, -4.1, 44, 24);
  box(36.75, O2, -6.75, 41.6, O2 + 0.95, -6.65, 'plaster', { cap: 1 }); box(36.75, O2, -6.65, 36.85, O2 + 0.95, -4.1, 'plaster', { cap: 1 });
  for (let z = -9.8; z < 24; z += 4.2) { box(32, O1, z - 0.16, 32.32, C1, z + 0.16, 'plaster'); box(32, O2, z - 0.16, 32.32, C2, z + 0.16, 'plaster'); }
  inv(32.08, O2, -9.7, 32.24, O2 + 0.95, 23.7, 'plaster', { rail: 1 }); for (const z of [-9.9, 23.9]) box(32.3, O2, z - 0.08, X - 0.1, O2 + 0.95, z + 0.08, 'plaster', { cap: 1 });
  inv(32, C2, -10, 44, O3, 24, 'plaster'); inv(34.4, O3, -10, 44, 10.4, 24, 'plaster'); inv(31, 10.4, -11, 45, 10.8, 25, 'genteng'); inv(35, 10.8, -7, 41, 12.6, 21, 'genteng');
  for (const y of [3.1, 6.6]) { for (const z of [0, 6, 13.5, 20]) lamp(39, y, z, 20); lamp(39, y, -8.2, 14); }
}
// Garasi kereta: tiga dinding, depan terbuka
{
  const o = (row, ext) => ({ b: 'gr', row, ext });
  inv(30, 0, -36, 44, 0.12, -24, 'paving'); wall('x', -35.85, 0.3, 30, 44, 0.12, 3.6, [win(34, 1.6, 1.7, 2.8), win(40, 1.6, 1.7, 2.8)], o('main', -1));
  for (const s of [-1, 1]) wall('z', 37 + s * 6.85, 0.3, -35.7, -24, 0.12, 3.6, [door(-28, 2.2, 0.12, 2.6, 'gap')], o('main', s));
  for (const x of [34.6, 39.4]) box(x - 0.17, 0.12, -24.4, x + 0.17, 3.6, -24.06, 'plaster'); inv(29, 3.6, -37, 45, 3.9, -23, 'genteng'); inv(32, 3.9, -33.5, 42, 5, -26.5, 'genteng'); lamp(37, 3.1, -30, 16);
}
// Bale Kambang di tepi kolam
box(-5, 0, -44, 1.6, 0.3, -38, 'wood', { deck: 1 }); for (const [x, z] of [[-4.7, -43.7], [-4.7, -38.3], [1.3, -43.7], [1.3, -38.3]]) box(x - 0.12, 0.3, z - 0.12, x + 0.12, 2.9, z + 0.12, 'darkwood', { post: 1 });
inv(-5.8, 2.9, -44.8, 2.4, 3.3, -37.2, 'genteng'); inv(-3.4, 3.3, -42.4, 0, 4.6, -39.6, 'genteng');

// ───────────── HALAMAN & JALAN ─────────────
// pohon besar dalam bak bundar, huruf di depannya
inv(-2.3, 0, 34.7, 2.3, 0.55, 39.3, 'stone', { ring: 1 }); inv(-0.75, 0.55, 36.25, 0.75, 6, 37.75, 'wood'); prop('tree', 0, 0.3, 37, 0, { h: 14.5, big: 1.7 });
inv(-8.6, 0, 42.1, 8.6, 0.62, 43, 'stone'); clip(-7.4, 0.62, 42.3, 7.4, 1.75, 42.8); prop('letters', 0, 0.55, 42.55, 0, { text: 'GEDUNG NEGARA', s: 0.62, c: 0xd8501c });
for (const s of [-1, 1]) { // tembok depan rendah dengan pagar tanaman
  for (const [a, b] of [[10.6, 21.5], [24.5, 30.5]]) { box(s * a, 0, 49.8, s * b, 0.9, 50.2, 'plaster', { cap: 1 }); }
  inv(s * 10.6 - 0.4, 0, 49.6, s * 10.6 + 0.4, 2.6, 50.4, 'plaster', { gate: 1 });
  hedge(s > 0 ? 11.4 : -21, 47.6, s > 0 ? 21 : -11.4, 48.8); hedge(s > 0 ? 10.4 : -14.6, 28, s > 0 ? 14.6 : -10.4, 29.1); hedge(s > 0 ? 12 : -18, 37.4, s > 0 ? 18 : -12, 38.5);
}
box(31, 0, 49.8, 58, 0.9, 50.2, 'plaster', { cap: 1 });
{
  const tr = (x, z, h = 10) => { inv(x - 0.4, 0, z - 0.4, x + 0.4, 5, z + 0.4, 'wood'); prop('tree', x, 0, z, 0, { h }); }, pm = (x, z, h = 7.5) => { inv(x - 0.28, 0, z - 0.28, x + 0.28, 7, z + 0.28, 'wood'); prop('palm', x, 0, z, 0, { h }); }, lp = (x, z) => { inv(x - 0.16, 0, z - 0.16, x + 0.16, 4.6, z + 0.16, 'metal'); prop('lamp', x, 0, z); };
  for (const [x, z, h] of [[61, 30, 11], [61, 4, 10], [60.5, -22, 11.5], [61, -46, 10], [-20, 66, 11], [22, 67, 11], [-44, 68, 10.5], [46, 68, 11], [28, 42, 9.5], [-26, 24, 9], [-61.6, 38, 10], [-34.4, 41, 9], [-61.5, -26, 9], [-38, 9.6, 7.5], [-46, -36, 10], [-60, -44, 11], [-24, -40, 10], [-30, -57, 11], [26, -56, 10.5], [44, -52, 11], [-14, -47, 9]]) tr(x, z, h);
  for (const [x, z, h] of [[-12, 44.4, 8], [12, 44.4, 8], [-15.5, 33, 7], [24, 33, 8], [-54, 39, 7.5], [-41, 39, 7.5], [27, -33, 8.5], [27, -47.6, 8], [-2.6, -33.4, 7.5]]) pm(x, z, h);
  for (const [x, z] of [[-9.4, 47], [9.4, 47], [-18, 22], [20, 23], [-30, 62.6], [30, 62.6], [12, 62.6], [-12, 62.6], [-55, 34], [-40, 34], [-47.5, -6.6], [47, 34], [47, -4], [47, -32], [-18, -31], [12, -31.6], [28, -6]]) lp(x, z);
}
inv(12.75, 0, 33.75, 13.25, 14, 34.25, 'plaster'); prop('flag', 13, 0, 34);
hedge(-46.4, 32.6, -41, 33.7); hedge(-54, 32.6, -48.6, 33.7); hedge(-56.6, 41.4, -50.6, 42.5); hedge(-44.4, 41.4, -38.4, 42.5); hedge(46.4, 8, 47.5, 20); hedge(-30, -36, -20, -34.9); hedge(28, -18.6, 38, -17.5);
// pelindung: jalan dan halaman depan
solid('angkot', -22, 0, 57, 0, { col: 0xc8a21c }); solid('angkot', 18, 0, 55.4, 0, { col: 0xc8a21c }); solid('angkot', 44, 0, 58, 0, { col: 0x2f7d3a }); solid('cart', 15.6, 0, 64.4, 0, { txt: ['TAHU SUMEDANG', 'BONGKENG'] }); solid('cart', -14.6, 0, 64.6, 1, { txt: ['TAHU SUMEDANG', 'BONGKENG'] });
solid('jersey', -5.6, 0, 52.4); solid('jersey', 5.6, 0, 52.4); solid('sand', 0, 0, 47.4); solid('jersey', -37, 0, 56, 1); solid('jersey', -52, 0, 53, 0); solid('sand', -47.5, 0, 51.4); solid('mpv', -58, 0, 57, 0, { col: 0x8b1d1d });
solid('sand', -6.8, 0, 30.2); solid('sand', 6.8, 0, 30.2); solid('mpv', 4.2, 0, 23.4, 0, { col: 0x16181b }); solid('crate', -12.6, 0, 23); solid('crateS', -12.4, 1.3, 23); solid('jersey', -20.6, 0, 30, 1); solid('jersey', -24.4, 0, 36); solid('sand', -26.6, 0, 43.4, 1);
papan(-34, 62.2, -34, 64.6, 0); papan(26, 70, 26, 72.4, 0); // papan kayu di Alun-alun
// parkiran barat
solid('mpv', 20.4, 0, 14, 1, { col: 0xb9bcc0 }); solid('mpv', 20.6, 0, 6.4, 1, { col: 0x14161a }); solid('mpv', 28.4, 0, 28.6, 0, { col: 0xe3e2dc }); solid('maung', 22, 0, -10, 1); solid('jersey', 26.8, 0, 17, 1); solid('sand', 25.6, 0, 1.4, 1); solid('jersey', 24, 0, 40.4); solid('crate', 29.8, 0, -13.4); solid('crateS', 29.6, 1.3, -13.4); solid('sand', 24, 0, -22);
// jalan samping barat
solid('anoa', 53, 0, 27, 1); solid('angkot', 51, 0, 5, 1, { col: 0x2f7d3a }); solid('jersey', 53.6, 0, -9); solid('jersey', 49.6, 0, -10); solid('mpv', 54, 0, -25, 1, { col: 0x244b7a }); solid('sand', 47.6, 0, 42); solid('jersey', 51, 0, -44); solid('crate', 46.6, 0, -20); solid('jersey', 54, 0, 44, 1);
// belakang
solid('sand', -8, 0, -31.6); solid('sand', 6, 0, -31.8); solid('jersey', -14, 0, -38, 1); solid('crate', 27.6, 0, -40.6); solid('maung', -20, 0, -51, 0); solid('anoa', 14, 0, -54, 0); solid('jersey', -33, 0, -44); solid('crate', -40, 0, -48.4); solid('crateS', -38.6, 0, -48.6); solid('sand', -41, 0, -32.8); solid('jersey', -52, 0, -34.4); solid('jersey', -28.9, 0, -24, 0);
solid('crate', 33, 0.12, -34); solid('crate', 41.4, 0.12, -30.6); solid('crateS', 41.2, 1.42, -30.6); solid('crate', 37, 0.12, -34.4); solid('cab', 36.4, 0.12, -27.4, 0);
// keraton — situs B di pelataran
solid('crate', -52.6, 0, 7.6); solid('crate', -53.9, 0, 7.6); solid('crateS', -53.2, 1.3, 7.6); solid('sand', -48, 0, 10); solid('sand', -42.6, 0, 6.6, 1); solid('crate', -43, 0, -1.6); solid('sand', -53.6, 0, -1.4, 1); solid('jersey', -48.4, 0, -3.4); solid('jersey', -36, 0, 1.6); solid('crate', -33, 0, 11); solid('cart', -34.6, 0, -4, 0, { txt: ['TAHU SUMEDANG', 'BONGKENG'] });
solid('jersey', -61.6, 0, 20, 0); solid('sand', -34, 0, 24.6, 0); solid('sand', -47.5, 0, 37.2); solid('jersey', -61, 0, -9, 0); solid('crate', -36.6, 0, -24); solid('jersey', -52, 0, -26.8, 0);
for (const [x, z, r] of [[-36.9, -13.6, 1], [-34, -9.2, 0]]) solid('gamelan', x, O1, z, r); solid('gong', -35, O1, -14.6, 0);
// di dalam gedung
solid('desk', -48, F, 22.8); solid('cab', -57.8, F, 17.4, 1); solid('desk', -56, F, 20.6, 1); solid('cab', -40.4, F, 25.8, 0); solid('desk', -40, F, 18, 1); solid('cab', -50.6, F, 14.9, 0); solid('chairs', -45, F, 25.2);
solid('bench', -57, KB, -20, 1); solid('cab', -49, KB, -13.3, 0); solid('desk', -45.6, KB, -21.4, 0); solid('crateS', -58.8, KB, -11.6);
// aula — situs A
solid('crate', -5.8, F, 2.6); solid('crateS', -5.8, F, 1.3); solid('sand', 5.4, F, 3.4); solid('chairs', -7.6, F, -5.6); solid('chairs', 7.6, F, -6.2); solid('desk', 4.4, F, -4.6, 0); solid('desk', -3.8, F, -6.8, 0); solid('crate', 6.8, F, -1.4); solid('podium', 2.4, F + 0.4, -12.4); solid('chairs', -7.8, F, 7.6); solid('chairs', 7.8, F, 7.6);
solid('desk', -3.4, F, 14.2, 0); solid('desk', 3.6, F, 12.4, 0); solid('cab', -15.2, F, 12.6, 1); solid('cab', 15.2, F, 12.6, 1); solid('bench', -10, F, 9.7); solid('bench', 10, F, 9.7);
for (const s of [-1, 1]) { solid('desk', s * 13.4, F, 4.8, 0); solid('cab', s * 9.6, F, 1.4, 1); solid('desk', s * 13.2, F, -8.6, 1); solid('cab', s * 15.2, F, -14, 1); solid('cab', s * 10.4, F, -25.2, 0); solid('desk', s * 9.6, F, -18.4, 0); solid('crate', s * 1.4, F, -24.6); }
// selasar & kantor
solid('desk', -25.4, O1, -22, 1); solid('desk', -25.4, O1, -9, 1); solid('cab', -25.6, O1, 12.9, 0); solid('bench', -22.1, O1, 1.4, 1); solid('bench', -22.1, O1, -13.8, 1);
for (const y of [O1, O2]) { solid('desk', 38, y, 5.4, 0); solid('desk', 41, y, 1.4, 1); solid('cab', 43.2, y, 11.4, 1); solid('desk', 38.4, y, 18.6, 1); solid('desk', 41.6, y, 21, 0); solid('cab', 36.6, y, 23.2, 0); }
// ───────────── BATAS ─────────────
clip(-68, -4, -64, -66, 40, 78); clip(66, -4, -64, 68, 40, 78); clip(-68, -4, -64, 68, 40, -62); clip(-68, -4, 75, 68, 40, 77);

// ───────────── DATA PERMAINAN ─────────────
export const SITES = {
  A: { name: 'A', label: 'Aula', box: [-8.6, F - 0.2, -9, 8.6, F + 2.5, 5], c: [0, F, -1.8] },
  B: { name: 'B', label: 'Keraton', box: [-55, -0.2, -3, -40.5, 2.5, 9.4], c: [-48, 0, 3.6] },
};
export const SPAWNS = {
  red: [[-6, 66], [-3, 68], [0, 66], [3, 68], [6, 66], [-8, 70], [8, 70], [-2, 71], [2, 71], [0, 69]].map(([x, z]) => [x, 0, z, 0]),
  blue: [[-12, -55], [-9, -57], [-6, -55], [-3, -57], [0, -55], [-10, -59], [2, -57], [-8, -60], [-4, -60], [-6, -58]].map(([x, z]) => [x, 0, z, Math.PI]),
};
// tempat latihan, lihat sate.js
export const LATIHAN = {
  start: [-58, 0, 70.5, -Math.PI / 2],
  T: [{ n: 'Sasaran 10 m', at: [-48, 0, 71.6] }, { n: 'Sasaran 20 m', at: [-38, 0, 70] }, { n: 'Sasaran jalan', at: [-29, 0, 68], to: [-29, 73.4] }, { n: 'Sasaran lari', at: [-16, 0, 66.5], to: [-16, 73.6], lari: 1 }, { n: 'Sasaran 55 m', at: [-3, 0, 72] }, { n: 'Di balik papan', at: [-33.3, 0, 63.4], tembus: 1 }, { n: 'Sasaran jongkok', at: [-24, 0, 71.2], duck: 1 }],
};
export const DM_SPAWNS = [[0, 0, 67], [-36, 0, 60], [36, 0, 60], [57, 0, 36], [57, 0, -14], [40, 0, -42], [-6, 0, -56], [-40, 0, -56], [-62, 0, 30], [-46, 0, 40], [-48, 0, 5], [-33, 0, -2], [-57, KB, -15], [-47.6, F, 19], [0, F, -5], [-12, F, 14], [12, F, -20], [-24.8, O1, -20], [39, O1, 16], [39, O2, 4], [33.4, O2, 20], [24, 0, 24], [22, -0.76, -40], [-18, 0, 8]];
export const HOLDS = {
  A: [[6.6, F, 6.8], [-6.6, F, 6.6], [-12.6, F, 6.8], [12.6, F, -2], [3.4, F + 0.4, -13.8], [-6.8, F, -13.4], [0, F, 11]],
  B: [[-52.4, 0, 9.6], [-42, 0, 10.6], [-51, KB, -11.4], [-45.6, KB, -11.6], [-33.4, 0, 6.8], [-48, F, 16], [-56.8, 0, -8.6]],
  M: [[-21.4, O1, 6], [-24.8, O1, 9], [33.4, O2, 8], [33.4, O2, 20], [-18, 0, -8], [22, 0, 0]],
};
export const ROUTES = {
  A: [[[0, 0, 45.4], [-5, 0, 27], [0, F, 14]], [[14, 0, 45.6], [18, 0, 24], [18.6, 0, 1], [12.6, F, 1]], [[-10, 0, 40], [-18, 0, 20], [-18, 0, 1], [-12.6, F, 1]], [[23, 0, 51], [33.4, O1, 22], [24, 0, -14], [6, F, -21]], [[4.6, 0, 45.4], [5, 0, 29], [5.5, F, 14.8]]],
  B: [[[-47.5, 0, 48], [-47.5, F, 28.4], [-48, F, 19]], [[-47.5, 0, 48], [-36, 0, 34], [-33.8, 0, 16]], [[-23, 0, 51], [-29, 0, 33.5], [-34, 0, 30], [-33.6, 0, 12]], [[-10, 0, 40], [-18, 0, 18], [-24.6, O1, 5], [-29, 0, 4.6]], [[-47.5, 0, 48], [-57, 0, 34], [-61.6, 0, 24], [-56, 0, 11.8]]],
};
export const ZONES = [
  ['Situs A · Aula', -9, F - 0.3, -15, 9, 5, 9], ['Lobi', -16, F - 0.3, 9, 16, 5, 18], ['Kamar Timur', -16, F - 0.3, -15, -9, 5, 9], ['Kamar Barat', 9, F - 0.3, -15, 16, 5, 9], ['Ruang Belakang', -16, F - 0.3, -26, 16, 5, -15], ['Serambi Mobil', -9, -1, 18, 9, 4.3, 27],
  ['Srimanganti', -59, F - 0.3, 14, -37, 5, 30], ['Bumi Kaler', -60, KB - 0.3, -24, -42, 5, -10], ['Bale Gamelan', -38.6, -0.5, -15.4, -32.4, 4, -7.4], ['Situs B · Pelataran', -58.4, -1, -8.2, -31, 5, 13], ['Halaman Keraton', -64, -1, -28, -31, 6, 46],
  ['Selasar', -27, 0, -28, -20, 4, 14], ['Kantor Lt. 2', 32, 3.6, -10, 44, 7, 24], ['Kantor', 32, 0, -10, 44, 3.6, 24], ['Garasi Kereta', 30, -1, -36, 44, 4, -24], ['Kolam Empang', -5, -2, -46, 24, 3, -35],
  ['Alun-alun', -70, -5, 62, 70, 10, 80], ['Jalan Geusan Ulun', -70, -5, 50, 70, 10, 62], ['Halaman Depan', -31, -1, 18, 31, 20, 50], ['Parkiran', 16, -1, -20, 32, 20, 32], ['Jalan Empang', 44, -1, -64, 70, 20, 50], ['Gang Selasar', -31, -1, -30, -16, 20, 18], ['Halaman Belakang', -70, -1, -66, 70, 20, -20],
];
export const SUN = (() => { const v = [-0.58, 0.47, 0.66], l = Math.hypot(...v); return v.map((c) => c / l); })();
export const SUNC = [3.8, 3.12, 2.32]; // matahari pagi dari timur laut
export const NAME = 'Gedung Negara', TAG = 'Lima lawan lima di pusat Kota Sumedang. Slot kosong diisi bot.', PEAK = 'tampomas';
export const ALB = { wood: [0.31, 0.18, 0.1], darkwood: [0.14, 0.11, 0.08], tegel: [0.24, 0.14, 0.1], genteng: [0.27, 0.15, 0.11] }; // warna pantul khas peta ini (bake)
export const GRID = { x: -68, y: -2, z: -64, nx: 136, ny: 17, nz: 140 };
export const NAV = { x0: -66, z0: -62, nx: 264, nz: 274, start: [0, 0, 66] };
export const RADAR = { y: 3.2, lv: [{ mid: 2.2, lo: [0.2, 2], a: 0.32 }, { mid: 5.4, lo: [3.8, 3.95], a: 0.22 }] };
export const MENU = { cam: [2.2, 1.75, 55.4], look: [-0.6, 3.3, 30], x: 1.5, y: 0, z: -8.4 };
