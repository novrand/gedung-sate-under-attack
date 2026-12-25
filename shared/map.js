// Denah Gedung Sate (meter). +z = depan (Jl. Diponegoro/Gasibu), -z = halaman belakang.
// Satu sumber kebenaran: kotak tabrakan untuk server + catatan dinding/props untuk visual klien.
export const F1 = 1.2, F2 = 6.4, EAVE1 = 11, EAVE2 = 17.6;
export const BAYS = Array.from({ length: 9 }, (_, i) => 14 + i * 4);

export const boxes = [];   // {a,b,m,clip,vis}
export const walls = [];   // dinding dengan bukaan (visual: ExtrudeGeometry)
export const props = [];   // {t,x,y,z,r,...}
export const lamps = [];   // lampu interior {p,c,i}

const box = (x0, y0, z0, x1, y1, z1, m, o = {}) => {
  const b = { a: [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)], b: [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)], m, vis: true, ...o };
  boxes.push(b); return b;
};
const inv = (x0, y0, z0, x1, y1, z1, m = 'plaster', o = {}) => box(x0, y0, z0, x1, y1, z1, m, { vis: false, ...o });
const clip = (x0, y0, z0, x1, y1, z1) => inv(x0, y0, z0, x1, y1, z1, 'none', { clip: true });

// ax:'x' → dinding memanjang sumbu x pada z=c. ops: {c:pusat,w,y0,y1,k:'arch'|'rect',f:isian}
// isian: open (lewat), clip (jendela terbuka, peluru tembus), solid (kayu, tidak tembus)
function wall(ax, c, t, a0, a1, y0, y1, ops = [], o = {}) {
  if (a0 > a1) [a0, a1] = [a1, a0];
  const m = o.m || 'plaster', h = t / 2;
  const put = (p0, p1, q0, q1, extra) => { if (p1 - p0 < 1e-3 || q1 - q0 < 1e-3) return; ax === 'x' ? inv(p0, q0, c - h, p1, q1, c + h, m, extra) : inv(c - h, q0, p0, c + h, q1, p1, m, extra); };
  const s = [...ops].sort((p, q) => p.c - q.c); let cur = a0;
  for (const q of s) {
    const l = q.c - q.w / 2, r = q.c + q.w / 2;
    put(cur, l, y0, y1); cur = r;
    put(l, r, y0, q.y0);
    if (q.k === 'arch') { // bahu lengkung didekati 2 tingkat
      const R = q.w / 2, sp = q.y1 - R;
      put(l, r, q.y1 - R * 0.06, y1);
      put(l, l + R * 0.3, sp + R * 0.45, q.y1); put(r - R * 0.3, r, sp + R * 0.45, q.y1);
    } else put(l, r, q.y1, y1);
    if (q.f === 'solid') { const e = 0.08; ax === 'x' ? inv(l, q.y0, c - e, r, q.y1, c + e, 'wood') : inv(c - e, q.y0, l, c + e, q.y1, r, 'wood'); }
    if (q.f === 'clip') ax === 'x' ? clip(l, q.y0, c - h, r, q.y1, c + h) : clip(c - h, q.y0, l, c + h, q.y1, r);
  }
  put(cur, a1, y0, y1);
  walls.push({ ax, c, t, a0, a1, y0, y1, ops: s, ...o, m });
}
const op = (c, w, y0, y1, k = 'rect', f = 'open', x = {}) => ({ c, w, y0, y1, k, f, ...x });

// Tangga: naik dari (p0,y0) ke (p1,y1) sepanjang sumbu ax
function stairs(ax, p0, p1, y0, y1, l0, l1, n, m = 'stone', base = null) {
  const d = (p1 - p0) / n, r = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    const a = p0 + d * i, b = p1, top = y0 + r * (i + 1), bot = i === 0 ? (base ?? y0) : y0 + r * i;
    ax === 'x' ? box(a, bot, l0, b, top, l1, m) : box(l0, bot, a, l1, top, b, m);
  }
}

// ───────────── TANAH ─────────────
inv(-70, -4, -66, 70, 0, 50, 'grass');
inv(-70, -5, 50, 70, -1.5, 80, 'paving');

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
const prop = (t, x, y, z, r = 0, o = {}) => props.push({ t, x, y, z, r, ...o });
// ukuran [panjang(x), tinggi, lebar(z)] pada r=0
const SIZE = { angkot: [3.9, 1.85, 1.65], anoa: [6.2, 2.35, 2.5], maung: [4.3, 1.75, 1.9], jersey: [2.4, 0.95, 0.6], sand: [2.8, 1.05, 0.8], crate: [1.3, 1.3, 1.3], crateS: [0.9, 0.9, 0.9], desk: [1.8, 0.78, 0.85], cab: [1.9, 1.95, 0.55], display: [2.2, 1.15, 1.1], cart: [1.9, 1.15, 0.9], bench: [2, 0.5, 0.6], locker: [1.2, 2.1, 0.5] };
const solid = (t, x, y, z, r = 0, o = {}) => {
  let [l, h, w] = SIZE[t]; if (r % 2) [l, w] = [w, l];
  const m = { angkot: 'metal', anoa: 'metal', maung: 'metal', jersey: 'stone', sand: 'sand' }[t] || 'wood';
  inv(x - l / 2, y, z - w / 2, x + l / 2, y + h, z + w / 2, m); prop(t, x, y, z, r, o);
};
// taman depan
const hedge = (x0, z0, x1, z1, h = 0.95, y = 0) => { inv(x0, y, z0, x1, y + h, z1, 'grass'); props.push({ t: 'hedge', a: [x0, y, z0], b: [x1, y + h, z1] }); };
inv(-1.8, 0, 36, 1.8, 1.5, 38.6, 'stone'); prop('boulder', 0, 0, 37.3); inv(-0.25, 0, 33.7, 0.25, 14, 34.3, 'plaster'); prop('flag', 0, 0, 34);
inv(-13, 0, 41.4, 13, 0.35, 45.6, 'water'); for (const z of [41.1, 45.5]) box(-13.4, 0, z, 13.4, 0.55, z + 0.4, 'stone'); for (const x of [-13.4, 13]) box(x, 0, 41.5, x + 0.4, 0.55, 45.5, 'stone');
prop('fountain', 0, 0.35, 43.5);
for (const s of [-1, 1]) {
  hedge(s > 0 ? 7 : -17, 27.4, s > 0 ? 17 : -7, 28.6); hedge(s > 0 ? 25 : -36, 33, s > 0 ? 36 : -25, 34.2); hedge(s > 0 ? 42 : -48, 22, s > 0 ? 48 : -42, 23.2); hedge(s > 0 ? 26 : -31, 20.6, s > 0 ? 31 : -26, 21.6);
  for (const [x, z] of [[21, 31], [31, 27], [45, 31], [58, 43], [8.5, 47.6]]) { inv(s * x - 0.28, 0, z - 0.28, s * x + 0.28, 7, z + 0.28, 'wood'); prop('palm', s * x, 0, z, 0, { h: x === 21 ? 9.5 : x === 31 ? 8 : 6.5 + (x % 3) * 0.7 }); }
  for (const [x, z] of [[62, 24], [61, -18], [54, -36], [38, -50], [62, -52], [24, -57], [48, -26]]) { inv(s * x - 0.4, 0, z - 0.4, s * x + 0.4, 5, z + 0.4, 'wood'); prop('tree', s * x, 0, z, 0, { h: 9 + ((x * 7 + z) % 5) * 0.7 }); }
  for (const [x, z] of [[62, 66], [50, 73]]) { inv(s * x - 0.4, -1.5, z - 0.4, s * x + 0.4, 5, z + 0.4, 'wood'); prop('tree', s * x, -1.5, z, 0, { h: 10.5 }); }
  for (const [x, y, z] of [[15.5, 0, 24], [34, 0, 30], [50.5, 0, 28], [24, 0, 46.5], [22, -1.5, 70], [46, -1.5, 66], [20, 0, -30], [40, 0, -34]]) { inv(s * x - 0.16, y, z - 0.16, s * x + 0.16, y + 4.6, z + 0.16, 'metal'); prop('lamp', s * x, y, z); }
  // tembok andesit alun-alun
  for (const [a, b] of [[-13, 0], [20.5, 37], [44.5, 66]]) box(s * a, -1.5, 49.6, s * b, a < 0 ? 0.55 : 0.9, 50.4, 'andesite');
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
// interior — A: Museum (barat, x<0)
solid('display', -30, F1, 0, 0); solid('display', -24, F1, 2.6, 1); solid('crate', -36.4, F1, -2.8); solid('crate', -37.7, F1, -2.8); solid('crateS', -37, F1 + 1.3, -2.8); solid('display', -40, F1, 1.6, 1); solid('sand', -20.4, F1, -1.6, 1); solid('crate', -33, F1, 3.6); solid('display', -27, F1, -3.2);
solid('locker', -31, F1, 12.1); solid('locker', -32.3, F1, 12.1); solid('crate', -44.6, F1, 11.4); solid('crateS', -17, F1, 11.7); solid('crate', -46, F1, -7.6);
// interior — B: Kantor (timur, x>0)
for (const [x, z] of [[24, 1.6], [24, -1.8], [30.5, 2.6], [30.5, -2.6], [37, 1.4], [37, -2.2]]) solid('desk', x, F1, z, 0);
solid('cab', 27.3, F1, 0, 1); solid('cab', 34, F1, 0, 1); solid('cab', 20.4, F1, 1.4, 1); solid('crate', 40.4, F1, 0.4); solid('sand', 33.6, F1, -3.9); solid('cab', 32, F1, 12, 0); solid('desk', 45, F1, 9.6, 1); solid('desk', 17, F1, 9.6, 1); solid('cab', 45.6, F1, -8.2, 0);
// lt. 2 & blok tengah
for (const s of [-1, 1]) { solid('cab', s * 27, F2, 8.4, 1); solid('crate', s * 40, F2, 7); solid('desk', s * 18, F2, 9.4, 1); solid('cab', s * 24, F2, -9.4, 1); solid('crateS', s * 43, F2, -8); solid('bench', s * 8, F2, -10.8); solid('bench', s * 10.8, F1, 4, 1); solid('desk', s * 9.8, F1, -24.6, 1); solid('crate', s * 6.4, F1, -31); solid('sand', s * 5, F1, -37.4); }
solid('crateS', -8.8, F1, -14.4);
// ───────────── BATAS ─────────────
clip(-68, -4, -64, -66, 40, 78); clip(66, -4, -64, 68, 40, 78); clip(-68, -4, -64, 68, 40, -62); clip(-68, -4, 75, 68, 40, 77);

// ───────────── DATA PERMAINAN ─────────────
export const SITES = {
  A: { name: 'A', label: 'Museum', box: [-39, F1 - 0.2, -4.6, -21, F1 + 2.5, 4.6], c: [-29.5, F1, -1.6] },
  B: { name: 'B', label: 'Kantor', box: [21, F1 - 0.2, -4.6, 39, F1 + 2.5, 4.6], c: [28.8, F1, -1.4] },
};
export const inSite = (x, y, z) => { for (const k in SITES) { const b = SITES[k].box; if (x > b[0] && x < b[3] && y > b[1] && y < b[4] && z > b[2] && z < b[5]) return k; } return null; };
export const SPAWNS = {
  red: [[-6, 66], [-3, 68], [0, 66], [3, 68], [6, 66], [-8, 70], [8, 70], [-2, 71], [2, 71], [0, 69]].map(([x, z]) => [x, -1.5, z, 0]),
  blue: [[-6, -53], [-3, -55], [0, -53], [3, -55], [6, -53], [-8, -56], [8, -56], [-2, -58], [2, -58], [0, -56.4]].map(([x, z]) => [x, 0, z, Math.PI]),
};
// titik respawn deathmatch
export const DM_SPAWNS = [[0, -1.5, 66], [-45, -1.5, 60], [45, -1.5, 60], [55, 0, 40], [-55, 0, 42], [0, 0, 25], [-60, 0, -2], [60, 0, -14], [30, 0, -30], [-30, 0, -30], [0, 0, -54], [-50, 0, -50], [52, 0, -50], [0, F1, -34], [-44, F1, 0], [44, F1, 2], [-20, F2, 11], [20, F2, 11], [-42, F2, -11], [42, F2, -11], [0, F2, -9.4], [0, F1, 10.6]];
// titik jaga bot biru per situs + titik intai
export const HOLDS = {
  A: [[-22, F1, -3.6], [-38.6, F1, 3.4], [-42, F2, 6.4], [-20, F2, -6.4], [-34, F1, 8], [-14, F1, 2], [-44, F1, -2]],
  B: [[22, F1, 3.6], [38.8, F1, 3.4], [42, F2, 6.6], [20, F2, -6.4], [34, F1, 8], [14, F1, 2], [44, F1, -2]],
  M: [[0, F1, -10], [0, F2, -9.6], [-9, F2, 7], [9, F2, 7], [-6, F1, -2]],
};
// rute penyerang (titik antara) menuju situs
export const ROUTES = {
  A: [[[-40.5, 0, 48], [-38, 0, 17]], [[-17.5, 0, 48], [-22, 0, 16.8]], [[0, 0, 24], [-14, F1, 0]], [[-55, 0, 30], [-53, 0, 0]], [[0, 0, 24], [0, F1, -10.4], [0, F1, -25.4], [-16, F2, -8]]],
  B: [[[40.5, 0, 48], [38, 0, 17]], [[17.5, 0, 48], [22, 0, 16.8]], [[0, 0, 24], [14, F1, 0]], [[55, 0, 30], [54, 0, 0]], [[0, 0, 24], [0, F1, -10.4], [0, F1, -25.4], [16, F2, -8]]],
};
export const ZONES = [ // nama lokasi untuk HUD & bot, diperiksa berurutan
  ['Situs A · Museum', -39, F1 - 0.3, -5, -21, 5.9, 5], ['Situs B · Kantor', 21, F1 - 0.3, -5, 39, 5.9, 5],
  ['Lobi Utama', -12, F1 - 0.3, -13, 12, 5.9, 13], ['Lobi Atas', -12, 5.9, -13, 12, 12, 13], ['Portiko', -10.5, 1, 13, 10.5, 6, 19.5],
  ['Tangga Agung', -12, 1, -27, 12, 12, -13], ['Aula Belakang', -12, 1, -42, 12, 12, -27],
  ['Galeri Belakang', -50, 1, -13, 50, 5.9, -9], ['Balkon Barat', -50, 5.9, -13, -12, 12, 13], ['Balkon Timur', 12, 5.9, -13, 50, 12, 13],
  ['Sayap Barat', -50, 1, -13, -12, 5.9, 13], ['Sayap Timur', 12, 1, -13, 50, 5.9, 13],
  ['Alun-alun', -70, -5, 50, 70, 10, 80], ['Taman Depan', -50, -1, 13, 50, 20, 50], ['Sisi Barat', -70, -1, -20, -50, 20, 50], ['Sisi Timur', 50, -1, -20, 70, 20, 50], ['Halaman Belakang', -70, -1, -66, 70, 20, -13],
];
export const zoneAt = (x, y, z) => { for (const q of ZONES) if (x >= q[1] && x <= q[4] && y >= q[2] && y <= q[5] && z >= q[3] && z <= q[6]) return q[0]; return ''; };
export const SUN = (() => { const v = [-0.6, 0.5, 0.62], l = Math.hypot(...v); return v.map((c) => c / l); })();
export const SUNC = [3.95, 3.06, 2.08]; // warna matahari sore; ubah SUN/SUNC → npm run bake
