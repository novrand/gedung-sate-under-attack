// Alat pembuat denah: kotak tabrakan, dinding berbukaan, tangga, dan benda. Dipakai semua peta di folder ini.
export function kit() {
  const boxes = [];   // {a,b,m,clip,vis,dinding}
  const walls = [];   // dinding dengan bukaan (visual: ExtrudeGeometry)
  const props = [];   // {t,x,y,z,r,...}
  const lamps = [];   // lampu interior {p,c,i}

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
    const put = (p0, p1, q0, q1, extra) => { if (p1 - p0 < 1e-3 || q1 - q0 < 1e-3) return; ax === 'x' ? inv(p0, q0, c - h, p1, q1, c + h, m, { dinding: 1, ...extra }) : inv(c - h, q0, p0, c + h, q1, p1, m, { dinding: 1, ...extra }); };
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
      if (q.f === 'solid') { const e = 0.08; ax === 'x' ? inv(l, q.y0, c - e, r, q.y1, c + e, 'wood', { dinding: 1 }) : inv(c - e, q.y0, l, c + e, q.y1, r, 'wood', { dinding: 1 }); }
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
  const prop = (t, x, y, z, r = 0, o = {}) => props.push({ t, x, y, z, r, ...o });
  // ukuran [panjang(x), tinggi, lebar(z)] pada r=0
  const SIZE = { angkot: [3.9, 1.85, 1.65], anoa: [6.2, 2.35, 2.5], maung: [4.3, 1.75, 1.9], jersey: [2.4, 0.95, 0.6], sand: [2.8, 1.05, 0.8], crate: [1.3, 1.3, 1.3], crateS: [0.9, 0.9, 0.9], desk: [1.8, 0.78, 0.85], cab: [1.9, 1.95, 0.55], display: [2.2, 1.15, 1.1], cart: [1.9, 1.15, 0.9], bench: [2, 0.5, 0.6], locker: [1.2, 2.1, 0.5], mpv: [4.5, 1.75, 1.8], gamelan: [2.2, 0.8, 1.1], gong: [2.4, 1.9, 0.6], podium: [0.8, 1.2, 0.6], chairs: [1.3, 1.2, 1.1] };
  const solid = (t, x, y, z, r = 0, o = {}) => {
    let [l, h, w] = SIZE[t]; if (r % 2) [l, w] = [w, l];
    const m = { angkot: 'metal', anoa: 'metal', maung: 'metal', mpv: 'metal', jersey: 'stone', sand: 'sand' }[t] || 'wood';
    inv(x - l / 2, y, z - w / 2, x + l / 2, y + h, z + w / 2, m); prop(t, x, y, z, r, o);
  };
  const hedge = (x0, z0, x1, z1, h = 0.95, y = 0) => { inv(x0, y, z0, x1, y + h, z1, 'grass'); props.push({ t: 'hedge', a: [x0, y, z0], b: [x1, y + h, z1] }); };
  // papan kayu tegak bertiang; peluru senapan menembusnya
  const papan = (x0, z0, x1, z1, y = 0, h = 1.9) => { const X = Math.abs(x1 - x0) > Math.abs(z1 - z0), e = 0.03; X ? box(x0, y, z0 - e, x1, y + h, z0 + e, 'wood') : box(x0 - e, y, z0, x0 + e, y + h, z1, 'wood'); for (const [x, z] of [[x0, z0], [x1, z1]]) box(x - 0.06, y, z - 0.06, x + 0.06, y + h + 0.1, z + 0.06, 'darkwood'); };
  return { boxes, walls, props, lamps, box, inv, clip, wall, op, stairs, prop, solid, hedge, papan, SIZE };
}
