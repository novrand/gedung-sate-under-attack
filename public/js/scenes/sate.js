// Pemandangan peta Gedung Sate: tanah, jalan, trotoar, papan situs, dan pagar. Modelnya ada di gedung-sate.js.
import * as THREE from 'three';
import { boxes, SITES } from '/shared/map.js';
import { M, plain, gi, boxG } from '../gfx.js';
import { building } from './gedung-sate.js';
const PI = Math.PI;

export const TUFTS = [[-43, 20, -21, 49], [21, 20, 43, 49], [-14, 27, 14, 40], [-65, -60, -58, 48], [58, -60, 65, 48], [-51, -44, -13, -15], [13, -44, 51, -15], [-50, -61, 50, -51]]; // petak rumput
export function build({ scene, B, flat, curb, fence, siteTex }) {
  const grass = M('grass'), pav = M('paving'), asp = M('asphalt'), and = M('andesite');
  building(B);
  flat(grass, -70, -66, 70, 50, 0, 8); flat(pav, -70, 50, 70, 80, -1.5, 4);
  for (const b of boxes) if (b.m === 'andesite') B.add(and, boxG(...b.a, ...b.b));
  // jalan masuk melingkar, trotoar, pelataran
  const road = (x0, z0, x1, z1, y = 0.02) => flat(asp, x0, z0, x1, z1, y); road(-49, 14.6, 49, 19.4); road(-7, 19, 7, 26); road(-49, 19.4, -43.5, 50); road(43.5, 19.4, 49, 50); road(-20.4, 26, -14.6, 50); road(14.6, 26, 20.4, 50); road(-20.4, 22, 20.4, 26.6, 0.024); road(51.5, -60, 57, 50, 0.018); road(-57, -60, -51.5, 50, 0.018); road(-57, -50, 57, -45, 0.02); flat(pav, -12, -45, 12, -44, 0.026);
  flat(pav, -5, 30, 5, 40.8, 0.03); flat(pav, -15.6, 40.2, 15.6, 46.4, 0.015); flat(pav, -52, -14.6, -12, -13.1, 0.02); flat(pav, 12, -14.6, 52, -13.1, 0.02);
  for (const s of [-1, 1]) { const c = (a, b, z0, z1) => (s > 0 ? curb(a, z0, b, z1) : curb(-b, z0, -a, z1)); c(20.5, 20.7, 26.7, 49); c(43.2, 43.4, 19.6, 49); c(20.7, 43.2, 19.5, 19.7); c(14.3, 14.5, 26.7, 40); c(57.1, 57.3, -44, 40); c(51.2, 51.4, 22, 49); }
  for (const k in SITES) { const s = SITES[k]; for (const z of [-4.55, 4.55]) for (const dx of [-8, 8]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), gi(new THREE.MeshStandardMaterial({ map: siteTex(k, true), roughness: 0.7 }))); b.position.set(Math.sign(s.c[0]) * (30 + dx - (dx > 0 ? 2 : -2)), 3.4, z); if (z > 0) b.rotation.y = PI; scene.add(b); } }
  fence(-66, -62, 66, -62, 0); fence(-66, -62, -66, 50, 0); fence(66, -62, 66, 50, 0); fence(-66, 50, -66, 75, -1.5); fence(66, 50, 66, 75, -1.5); fence(-66, 75, 66, 75, -1.5);
}
