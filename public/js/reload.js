// Urutan isi peluru, dipakai tangan sendiri dan prajurit lain. Waktunya mengikuti bunyi di audio.js.
const cl = (x) => Math.max(0, Math.min(1, x)), ez = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, seg = (u, a, b) => ez((u - a) / (b - a)), mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const R = { hand: [0, 0, 0], mag: [0, 0, 0], show: true, slide: 0, bolt: 0, tilt: 0, jolt: 0, rack: 0, right: null };
const bump = (u, a, w) => (u > a && u < a + w ? Math.sin((u - a) / w * Math.PI) : 0);
/* u: 0..1 perjalanan, d: lama dalam detik, I: info senjata.
   hand: posisi tangan kiri, mag: geseran magasin, slide: tarikan kokang 0..1, bolt: tuas baut 0..1,
   right + rack: tangan kanan pindah ke tuas kokang */
export function reloadPose(I, u, d) {
  const l = I.l || [0, 0, -0.2], m = I.mag || l; R.show = true; R.slide = R.bolt = R.jolt = R.rack = 0; R.right = null; R.mag = [0, 0, 0]; R.tilt = seg(u, 0, 0.12) * (1 - seg(u, 0.88, 1));
  if (I.shells) { // selongsong dimasukkan satu per satu, lalu tuas baut ditarik tangan kanan
    const t = u * d, st = (d - 0.9) / 5, i = Math.floor((t - 0.35 + st * 0.62) / st), v = ((t - 0.35 + st * 0.62) / st) % 1, port = [m[0], m[1] - 0.045, m[2] + 0.02], pouch = [-0.13, -0.3, 0.1]; R.show = false;
    if (i >= 0 && i < 5) { const up = v < 0.3 ? 1 - ez(v / 0.3) : seg(v, 0.3, 0.62), from = i === 0 && v < 0.3 ? l : port; R.hand = mix(pouch, from, up); if (v >= 0.62) { R.hand = [port[0], port[1] + 0.012, port[2] - 0.05 * seg(v, 0.62, 0.8)]; R.jolt = bump(v, 0.62, 0.3) * 0.5; } R.show = v > 0.3 && v < 0.78; R.mag = [R.hand[0] - port[0], R.hand[1] - port[1], R.hand[2] - port[2]]; }
    else if (i < 0) R.hand = mix(l, pouch, 0); else { const k = seg(t, d - 0.62, d - 0.42); R.hand = mix(port, l, k); }
    R.slide = seg(t, d - 0.42, d - 0.32) * (1 - seg(t, d - 0.26, d - 0.15)); const h = I.rack; R.rack = seg(t, d - 0.62, d - 0.44) * (1 - seg(t, d - 0.16, d)); R.right = [h[0], h[1], h[2] + R.slide * I.throw]; if (t > d - 0.2) R.jolt = bump(t, d - 0.2, 0.18); return R;
  }
  const grab = [m[0] - 0.004, m[1] - (I.pistol ? 0.03 : 0.045), m[2] + (I.pistol ? 0.012 : 0)], out = [m[0] - 0.13, m[1] - 0.3, m[2] + 0.12], off = (k) => { R.hand = mix(grab, out, k); R.mag = [(out[0] - grab[0]) * k * k, (out[1] - grab[1]) * k, (out[2] - grab[2]) * k * k]; };
  if (u < 0.13) R.hand = mix(l, grab, seg(u, 0.01, 0.13)); else if (u < 0.36) { off(seg(u, 0.16, 0.36)); R.jolt = bump(u, 0.15, 0.08) * 0.35; } else if (u < 0.56) off(1 - seg(u, 0.38, 0.55)); else { const k = seg(u, 0.6, 0.74); R.hand = mix(grab, l, k); R.hand[1] -= Math.sin(k * Math.PI) * 0.04; }
  R.jolt = Math.max(R.jolt, bump(u, 0.545, 0.12));
  if (I.bolt) { R.bolt = seg(u, 0.74, 0.81) * (1 - seg(u, 0.85, 0.92)); R.slide = R.bolt; }
  else if (I.pistol) R.slide = seg(u, 0, 0.03) * (1 - cl((u - 0.862) / 0.02)); // slide terkunci di belakang, dilepas setelah magasin masuk
  else if (I.rack) { R.slide = seg(u, 0.76, 0.83) * (1 - cl((u - 0.862) / 0.02)); R.rack = seg(u, 0.64, 0.75) * (1 - seg(u, 0.885, 0.98)); const h = I.rack; R.right = [h[0], h[1], h[2] + (u < 0.865 ? R.slide * (I.throw || 0.06) : 0.045)]; }
  if (!I.bolt) R.jolt = Math.max(R.jolt, bump(u, 0.866, 0.1) * 0.8);
  return R;
}
