// Pemandangan peta Gedung Sate: tanah, jalan, trotoar, papan situs, dan pagar.
// Model gedungnya ada di gedung-sate.js, gedung tetangga dan latar kota di kawasan.js.
import * as THREE from 'three';
import { boxes, SITES } from '/shared/map.js';
import { M, plain, gi, at, boxG } from '../gfx.js';
import { building } from './gedung-sate.js';
import { tetangga, tenis, latar } from './kawasan.js';
const PI = Math.PI;

const L = -1.5; // tinggi tanah di utara z = 50
export const CITY = { latar, smoke: [[-200, -160], [215, -95], [-210, 130], [160, 235]] };
export const CELL = 58, LOD = true, TUFT_K = 2.4, TUFTS = [[-43, 20, -21, 49], [21, 20, 43, 49], [-14, 27, 14, 40], [-65, -60, -58, 41], [58, -60, 65, 38], [-51, -44, -13, -15], [13, -44, 51, -15], [-50, -61, 50, -51], // petak rumput [x0, z0, x1, z1, tinggi]
  [-19, 78, 16, 116, L], [-45, 78, -29, 116, L], [27, 78, 45, 116, L], [-87, 106, -47, 117, L], [47, 105, 87, 117, L], [-92, -24, -62, 20], [-95, -48, -62, -38], [-50, -110, 54, -64], [58, -110, 101, -52], [-101, -110, -50, -95], [58, -8, 88, 24], [58, -48, 101, -35]];
export function build(S) {
  const { scene, B, flat, bak, bare, curb, fence, siteTex, V } = S;
  const grass = M('grass'), jalur = S.jalur, pav = M('paving'), asp = M('asphalt'), and = M('andesite');
  building(B); tetangga(B, S); V.tenis = (b) => tenis(b);
  flat(grass, -110, -130, 110, 50, 0, 12); flat(pav, -46, 50, 46, 78, L, 4); flat(grass, -110, 50, -46, 78, L, 2); flat(grass, 46, 50, 110, 78, L, 2); flat(grass, -110, 78, 110, 142, L, 10); flat(pav, -110, 118, 110, 121, L + 0.03); flat(pav, -110, 137, 110, 140, L + 0.03);
  for (const b of boxes) if (b.m === 'andesite') B.add(and, boxG(...b.a, ...b.b));
  // jalan masuk melingkar, trotoar, pelataran
  const road = (x0, z0, x1, z1, y = 0.02) => flat(asp, x0, z0, x1, z1, y); road(-49, 14.6, 49, 19.4); road(-7, 19, 7, 26); road(-49, 19.4, -43.5, 41.6); road(43.5, 19.4, 49, 41.6); road(-46, 41.6, -43.5, 49.6); road(43.5, 41.6, 46, 49.6); road(-20.4, 26, -14.6, 50); road(14.6, 26, 20.4, 50); road(-20.4, 22, 20.4, 26.6, 0.024); road(51.5, -60, 57, 41, 0.018); road(-57, -60, -51.5, 41, 0.018); road(-57, -50, 57, -45, 0.02); flat(pav, -12, -45, 12, -44, 0.026);
  flat(pav, -5, 30, 5, 40.8, 0.03); flat(pav, -15.6, 40.2, 15.6, 46.4, 0.015); flat(pav, -52, -14.6, -12, -13.1, 0.02); flat(pav, 12, -14.6, 52, -13.1, 0.02);
  for (const s of [-1, 1]) { const c = (a, b, z0, z1) => (s > 0 ? curb(a, z0, b, z1) : curb(-b, z0, -a, z1)); c(20.5, 20.7, 26.7, 49); c(43.2, 43.4, 19.6, 49); c(20.7, 43.2, 19.5, 19.7); c(14.3, 14.5, 26.7, 40); c(57.1, 57.3, -26, 24); c(51.2, 51.4, 22, 41); }
  for (const k in SITES) { const s = SITES[k]; for (const z of [-4.55, 4.55]) for (const dx of [-8, 8]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), gi(new THREE.MeshStandardMaterial({ map: siteTex(k, true), roughness: 0.7 }))); b.position.set(Math.sign(s.c[0]) * (30 + dx - (dx > 0 ? 2 : -2)), 3.4, z); if (z > 0) b.rotation.y = PI; scene.add(b); } }
  // ── kawasan: jalan mengikuti garis OpenStreetMap ──
  const cat = plain(0xd8d5ca, 0.8), kuning = plain(0xd9b84a, 0.8);
  flat(asp, -110, 121, 110, 137, L + 0.02, 6); for (let x = -86; x < 86; x += 6) { flat(cat, x, 124.9, x + 3, 125.05, L + 0.04); flat(cat, x, 132.9, x + 3, 133.05, L + 0.04); } flat(kuning, -87, 128.9, 87, 129.03, L + 0.04); flat(kuning, -87, 129.2, 87, 129.33, L + 0.04);
  for (let i = 0; i < 12; i++) flat(cat, -3, 121.6 + i * 1.28, 3, 122.3 + i * 1.28, L + 0.045);
  for (const [a, b] of [[-88, -29.4], [-20.6, -3], [3, 18.6], [27.4, 88]]) bak(a, 120.8, b, 121, L); bak(-88, 137, 88, 137.2, L);
  jalur(asp, [[23, 78], [23, 102], [24, 115], [23.4, 121.4]], 6.4, L + 0.026); jalur(asp, [[-25, 78], [-24, 105], [-23, 119], [-23, 121.4]], 6.4, L + 0.026); jalur(asp, [[24, 96], [35, 90], [39, 85], [41, 80], [41, 62], [39, 57]], 5, L + 0.02);
  jalur(pav, [[-1, 78], [-1, 95]], 4, L + 0.022); jalur(pav, [[-1, 103], [-1, 121]], 4, L + 0.022); B.add(pav, at(new THREE.CircleGeometry(5.4, 28).rotateX(-PI / 2), -1, L + 0.024, 99)); bare.push([-6.4, 93.6, 4.4, 104.4]);
  jalur(asp, [[-54, 27], [-58, 27], [-68, 23], [-78, 15], [-92, 1], [-96, -6], [-96, -40], [-99, -46], [-104, -52]], 6, 0.03); jalur(asp, [[-93.4, -32], [-57, -32]], 5.4, 0.024); jalur(asp, [[-57, -52], [-104, -52]], 5.4, 0.024);
  jalur(asp, [[-57, -62], [57, -62]], 5.6, 0.025); jalur(asp, [[-44, -64], [-44, -80], [-43, -84], [-39, -89], [-33, -92], [-24, -95], [-12, -97], [13, -97], [17, -95], [22, -91.4], [34, -92], [44, -92], [51, -87], [54, -83], [55, -64]], 5.4, 0.031);
  jalur(asp, [[56, -49], [103, -49]], 5.4, 0.024); jalur(asp, [[56, -33], [103, -33]], 5.4, 0.024); jalur(asp, [[56, -11], [89, -10], [98, -6], [103, -5]], 5.6, 0.027); jalur(asp, [[102, -31], [102, -20], [100, -13], [98, -8]], 5.4, 0.021);
  jalur(asp, [[58, 32.4], [98, -7]], 11, 0.022); jalur(asp, [[57, 31], [62, 28]], 6, 0.026); // parkiran sisi masjid
  for (let i = 0; i < 13; i++) { const c = [66 + i * 2.5, 29.8 - i * 2.5], e = plain(0xd8d5ca, 0.8); B.add(e, at(new THREE.PlaneGeometry(0.1, 4.6).rotateX(-PI / 2), c[0], 0.045, c[1], PI / 4 + PI / 2)); }
  flat(pav, 58, -30, 99, -14, 0.016, 2); flat(pav, -3, -96, 3, -64.6, 0.02, 2); flat(pav, -12, -108, 12, -99.6, 0.02, 2); flat(pav, -14, -69.4, 14, -64.6, 0.014);
  for (const s of [-1, 1]) flat(cat, s * 23 - 0.06 - (s < 0 ? 1.6 : 0), 80, s * 23 + 0.06 - (s < 0 ? 1.6 : 0), 92, L + 0.04);
  // pagar batas kawasan
  fence(-103, -112, 103, -112, 0); fence(-103, -112, -103, 10, 0); fence(103, -112, 103, 2, 0); fence(-88, 138, 88, 138, L); fence(-88, 105, -88, 120, L); fence(88, 105, 88, 120, L); fence(-88, 104.6, -81, 104.6, L); fence(86, 103.6, 88, 103.6, L);
  { const l = Math.hypot(40, 40), sub = { add: (m, ...g) => B.add(m, ...g.flat().map((q) => at(q, 63, 0, 42, PI / 4))) }; fence(0, 0, l, 0, 0, sub); }
}
