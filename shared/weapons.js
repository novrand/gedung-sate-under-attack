// Data senjata & rumus tembakan — dipakai server (otoritatif) dan klien (prediksi).
export const WEAPONS = {
  knife: { id: 'knife', name: 'Pisau Komando', slot: 3, type: 'melee', price: 0, dmg: 45, rate: 0.5, range: 2.1, speed: 6.2, reward: 1500, armorPen: 0.85 },
  g2:    { id: 'g2', name: 'Pindad G2 Combat', slot: 2, type: 'pistol', price: 200, dmg: 29, head: 4, rate: 0.14, mag: 15, reserve: 60, reload: 2.1, spread: 0.006, move: 0.022, rise: 0.012, sway: 0.003, armorPen: 0.55, falloff: 0.86, speed: 6.0, reward: 300, semi: true },
  deagle:{ id: 'deagle', name: 'Desert Eagle', slot: 2, type: 'pistol', price: 700, dmg: 56, head: 4, rate: 0.26, mag: 7, reserve: 35, reload: 2.2, spread: 0.006, move: 0.05, rise: 0.045, sway: 0.008, armorPen: 0.93, falloff: 0.88, speed: 5.8, reward: 300, semi: true },
  pm3:   { id: 'pm3', name: 'Pindad PM3', slot: 1, type: 'smg', price: 1500, dmg: 27, head: 4, rate: 0.075, mag: 30, reserve: 120, reload: 2.4, spread: 0.011, move: 0.016, rise: 0.0085, sway: 0.006, armorPen: 0.6, falloff: 0.82, speed: 5.9, reward: 600 },
  m870:  { id: 'm870', name: 'Remington 870', slot: 1, type: 'shotgun', price: 1200, dmg: 20, head: 2, pellets: 9, rate: 0.88, mag: 8, reserve: 32, reload: 3.2, spread: 0.045, move: 0.012, rise: 0.06, sway: 0.01, armorPen: 0.6, falloff: 0.62, speed: 5.5, reward: 900, semi: true },
  ss2:   { id: 'ss2', name: 'Pindad SS2-V5', slot: 1, type: 'rifle', price: 2900, dmg: 32, head: 4, rate: 0.088, mag: 30, reserve: 90, reload: 2.6, spread: 0.0035, move: 0.035, rise: 0.0105, sway: 0.0065, armorPen: 0.72, falloff: 0.97, speed: 5.6, reward: 300 },
  ak47:  { id: 'ak47', name: 'AK-47', slot: 1, type: 'rifle', price: 2700, dmg: 36, head: 4, rate: 0.1, mag: 30, reserve: 90, reload: 2.5, spread: 0.0045, move: 0.04, rise: 0.0135, sway: 0.0085, armorPen: 0.78, falloff: 0.98, speed: 5.5, reward: 300 },
  spr3:  { id: 'spr3', name: 'Pindad SPR-3', slot: 1, type: 'sniper', price: 4750, dmg: 115, head: 4, rate: 1.4, mag: 5, reserve: 25, reload: 3.4, spread: 0.05, scopedSpread: 0.0006, move: 0.09, rise: 0.05, sway: 0.004, armorPen: 0.97, falloff: 0.99, speed: 5.0, reward: 100, semi: true, scope: true },
  he:    { id: 'he', name: 'Granat HE', slot: 4, type: 'nade', price: 300, rate: 0.8, speed: 6.0, reward: 300 },
  flash: { id: 'flash', name: 'Granat Kilat', slot: 4, type: 'nade', price: 200, rate: 0.8, speed: 6.0, max: 2, reward: 300 },
  smoke: { id: 'smoke', name: 'Granat Asap', slot: 4, type: 'nade', price: 300, rate: 0.8, speed: 6.0, reward: 300 },
  c4:    { id: 'c4', name: 'Bom C4', slot: 5, type: 'c4', price: 0, rate: 1, speed: 6.0, reward: 0 },
};
export const WLIST = Object.keys(WEAPONS);
export const WINDEX = Object.fromEntries(WLIST.map((k, i) => [k, i]));
export const NADES = ['he', 'flash', 'smoke'];

export const GEAR = {
  armor:  { id: 'armor', name: 'Rompi Antipeluru', price: 650 },
  helmet: { id: 'helmet', name: 'Rompi + Helm', price: 1000 },
  kit:    { id: 'kit', name: 'Kit Penjinak Bom', price: 400, team: 'blue' },
};

export function rng(seed) { // mulberry32
  let a = (seed | 0) + 0x6d2b79f5;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pola recoil (yaw, pitch) untuk peluru ke-i dalam satu semburan.
export function recoil(w, i) {
  if (!w.rise || w.semi && i < 1) return [0, 0];
  const n = Math.min(i, 30);
  const up = w.rise * (n < 9 ? n : 9 + (n - 9) * 0.12);
  const side = w.sway * (n < 4 ? 0 : Math.sin((n - 4) * 0.42) * Math.min(3.2, (n - 3) * 0.45));
  return [side, up];
}

export function inaccuracy(w, st, scoped) {
  if (!w.spread) return 0;
  const sp = Math.hypot(st.vx, st.vz);
  let k = scoped && w.scopedSpread !== undefined ? w.scopedSpread : w.spread;
  k += w.move * Math.min(1, Math.max(0, (sp - 1.6) / 3.6));
  if (!st.ground) k += 0.09;
  if (st.crouch > 0.5 && st.ground) k *= 0.7;
  return k;
}

export function dirFrom(yaw, pitch) {
  const c = Math.cos(pitch);
  return [-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c];
}

// Arah setiap proyektil; deterministik dari nomor tembakan supaya klien & server sama.
export function shotDirs(w, yaw, pitch, shotNo, burst, inacc) {
  const r = rng(shotNo * 7919 + 13), out = [], [ry, rp] = recoil(w, burst);
  for (let i = 0; i < (w.pellets || 1); i++) {
    const a = r() * Math.PI * 2, m = Math.sqrt(r()) * inacc;
    out.push(dirFrom(yaw + ry + Math.cos(a) * m, Math.min(1.56, pitch + rp + Math.sin(a) * m)));
  }
  return out;
}
