// Tangan sudut pandang sendiri dari Blender: public/assets/tangan.glb, sumbernya model/tangan.blend. Bentuknya sudah menggenggam, dalam ruang senjata, lengkap dengan lengan bajunya.
// Bila berkasnya tidak ada, tangan dibentuk oleh kode seperti sebelumnya (viewmodel.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CLOTH, HARD, WEB, SKIN, gloveMat } from './skinmat.js';
let T = null;
export async function loadHands(url = '/assets/tangan.glb') {
  if (T) return true;
  try { const O = {}; (await new GLTFLoader().loadAsync(url)).scene.traverse((o) => { if (o.isMesh) O[o.name] = o; }); const m = O.tanganR.material; for (const k of ['normalMap', 'roughnessMap']) m[k].anisotropy = 8; T = { R: O.tanganR.geometry, L: O.tanganL.geometry, mat: gloveMat(m.normalMap, m.roughnessMap, O.tanganR.userData.meter) }; return true; }
  catch (e) { T = null; console.warn('Tangan dari Blender tidak termuat, memakai tangan lama:', e.message); return false; }
}
export const hasHands = () => !!T, handsMat = () => T.mat;
// n: 'R' | 'L'; c: warna lengan baju (u), manset (u2), pita tim (a), dan kulit (sk)
export function handGeo(n, c) {
  const KIND = { 0: [c.u, CLOTH], 1: [c.u2, CLOTH], 4: [c.a, WEB], 6: [[0.03, 0.03, 0.032], WEB], 13: [[0.098, 0.086, 0.064], WEB], 14: [[0.03, 0.03, 0.031], HARD], 15: [c.sk, SKIN] }, s = T[n], K = s.attributes._kelas, N = K.count, o = new THREE.BufferGeometry(), col = new Float32Array(N * 3), mt = new Float32Array(N * 4), ma = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { const [q, t] = KIND[Math.round(K.getX(i))]; col.set(q, i * 3); mt.set(t, i * 4); ma[i * 2] = 1; }
  o.setIndex(s.index); for (const k of ['position', 'normal', 'uv']) o.setAttribute(k, s.attributes[k]); o.setAttribute('color', new THREE.BufferAttribute(col, 3)); o.setAttribute('mt', new THREE.BufferAttribute(mt, 4)); o.setAttribute('ma', new THREE.BufferAttribute(ma, 2)); return o;
}
