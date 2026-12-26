// Badan dan seragam dari Blender: public/assets/badan.glb, sumbernya model/badan.blend. Dua tingkat rincian dengan satu atlas tekstur: dekat, dan sedang yang dipakai sampai jauh.
// Bila berkasnya tidak ada, game memakai badan lama (body.js). Tangan tetap dari hands.js karena bentuk genggamannya mengikuti senjata.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CLOTH, HARD, WEB, LEATHER, suitMat } from './skinmat.js';
let suit = null;
export async function loadBody(url = '/assets/badan.glb') {
  if (suit) return true;
  try { const O = {}; (await new GLTFLoader().loadAsync(url)).scene.traverse((o) => { if (o.isSkinnedMesh) O[o.name] = o; }); const m = O.dekat.material; O.sedang.geometry.attributes._kelas.count; for (const k of ['normalMap', 'roughnessMap']) m[k].anisotropy = 8; suit = { L: [O.dekat, O.sedang], mat: suitMat(m.normalMap, m.roughnessMap, O.dekat.userData.meter) }; return true; }
  catch (e) { suit = null; console.warn('Badan dari Blender tidak termuat, memakai badan lama:', e.message); return false; }
}
export const hasBody = () => !!suit, bodyMat = () => suit.mat;
// titik atlas yang polos (normal rata, tanpa bayangan), dipakai tangan
export const PLAIN = [0.9992, 0.0008];
// kelas bahan dari model/buat/lengkap.py: [warna di palet tim, jenis bahan]
const KIND = [['u', CLOTH], ['u2', CLOTH], ['v', WEB], ['w', WEB], ['a', WEB], [[0.026, 0.026, 0.028], HARD], [[0.03, 0.03, 0.032], WEB], [[0.036, 0.036, 0.038], HARD], [[0.04, 0.0355, 0.032], LEATHER], [[0.018, 0.018, 0.019], LEATHER], [[0.075, 0.07, 0.06], WEB], ['w2', WEB], [[0.055, 0.049, 0.04], LEATHER]];
// geometri seragam pada tingkat rincian far, dengan warna palet c dan nomor tulang BI
export function suitGeo(far, c, BI) {
  const s = suit.L[Math.min(far, 1)], g = s.geometry, n = g.attributes.position.count, K = g.attributes._kelas, P = g.attributes.position, J = g.attributes.skinIndex, map = s.skeleton.bones.map((b) => BI[b.name]), col = new Float32Array(n * 3), mt = new Float32Array(n * 4), ma = new Float32Array(n * 2), si = new Uint16Array(n * 4), o = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { const k = Math.round(K.getX(i)), [q, t] = KIND[k], y = P.getY(i); col.set(typeof q === 'string' ? c[q] : q, i * 3); mt.set(t, i * 4); ma[i * 2] = 1; ma[i * 2 + 1] = Math.max(0, 1 - y / 0.62) * (k > 7 ? 0.36 : 0.62); for (let j = 0; j < 4; j++) si[i * 4 + j] = map[J.getComponent(i, j)]; }
  const f = (a, k) => new THREE.BufferAttribute(Float32Array.from({ length: n * k }, (_, i) => a.getComponent(i / k | 0, i % k)), k);
  o.setIndex([...g.index.array]); o.setAttribute('position', f(P, 3)); o.setAttribute('normal', f(g.attributes.normal, 3)); o.setAttribute('uv', f(g.attributes.uv, 2)); o.setAttribute('color', new THREE.BufferAttribute(col, 3)); o.setAttribute('mt', new THREE.BufferAttribute(mt, 4)); o.setAttribute('ma', new THREE.BufferAttribute(ma, 2)); o.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); o.setAttribute('skinWeight', f(g.attributes.skinWeight, 4)); return o;
}
