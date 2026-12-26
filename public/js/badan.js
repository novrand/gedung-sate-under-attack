// Badan dan seragam dari Blender: public/assets/badan.glb, sumbernya model/badan.blend. Dua tingkat rincian dengan satu atlas tekstur: dekat, dan sedang yang dipakai sampai jauh.
// Bila berkasnya tidak ada, game memakai badan lama (body.js). Helm dan tangan yang sudah menggenggam ada di berkas yang sama; tangan sudut pandang sendiri di tangan.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CLOTH, HARD, WEB, LEATHER, SKIN, GLASS, suitMat } from './skinmat.js';
let suit = null;
export async function loadBody(url = '/assets/badan.glb') {
  if (suit) return true;
  try { const O = {}; (await new GLTFLoader().loadAsync(url)).scene.traverse((o) => { if (o.isSkinnedMesh) O[o.name] = o; }); const m = O.dekat.material; O.sedang.geometry.attributes._kelas.count; for (const k of ['normalMap', 'roughnessMap']) m[k].anisotropy = 8; const u = O.dekat.userData; suit = { grip: u.pergelanganR && u, L: [O.dekat, O.sedang], mat: suitMat(m.normalMap, m.roughnessMap, O.dekat.userData.meter) }; return true; }
  catch (e) { suit = null; console.warn('Badan dari Blender tidak termuat, memakai badan lama:', e.message); return false; }
}
export const hasBody = () => !!suit, bodyMat = () => suit.mat;
// titik pergelangan dan arah lengan dari tangan Blender; kosong bila berkasnya versi lama yang belum bertangan dan berhelm
export const gripOf = () => suit?.grip || null, hasHelm = () => !!suit?.grip;
// titik atlas yang polos (normal rata, tanpa bayangan), dipakai benda kecil buatan kode
export const PLAIN = [0.9992, 0.0008];
// kelas bahan dari model/buat/lengkap.py dan tangan.py: [warna di palet tim, jenis bahan]
const KIND = [['u', CLOTH], ['u2', CLOTH], ['v', WEB], ['w', WEB], ['a', WEB], [[0.026, 0.026, 0.028], HARD], [[0.03, 0.03, 0.032], WEB], [[0.036, 0.036, 0.038], HARD], [[0.04, 0.0355, 0.032], LEATHER], [[0.018, 0.018, 0.019], LEATHER], [[0.075, 0.07, 0.06], WEB], ['w2', WEB], [[0.055, 0.049, 0.04], LEATHER], [[0.098, 0.086, 0.064], WEB], [[0.03, 0.03, 0.031], HARD], ['sk', SKIN], ['h', CLOTH], [[0.55, 0.018, 0.026], WEB], [[0.68, 0.66, 0.62], WEB], [[0.05, 0.053, 0.043], HARD], [[0.024, 0.024, 0.025], WEB], [[0.02, 0.018, 0.012], GLASS]];
// geometri pada tingkat rincian far, dengan warna palet c. BI: nomor tulang, hasilnya badan dan tangan. Tanpa BI: perlengkapan kepala yang nomor pilihannya ada di S (1 helm, 2 dudukan teropong, 3 pelindung telinga, 4 kacamata turun, 5 kacamata naik)
export function suitGeo(far, c, BI, S = [0]) {
  const s = suit.L[Math.min(far, 1)], g = s.geometry, K = g.attributes._kelas, P = g.attributes.position, J = g.attributes.skinIndex, map = BI && s.skeleton.bones.map((b) => BI[b.name]), I = g.index.array, idx = [], id = new Map(), o = new THREE.BufferGeometry();
  for (let i = 0; i < I.length; i += 3) if (S.includes(Math.floor(Math.round(K.getX(I[i])) / 100))) for (let j = 0; j < 3; j++) { const v = I[i + j]; if (!id.has(v)) id.set(v, id.size); idx.push(id.get(v)); }
  const V = [...id.keys()], n = V.length, col = new Float32Array(n * 3), mt = new Float32Array(n * 4), ma = new Float32Array(n * 2);
  V.forEach((v, i) => { const k = Math.round(K.getX(v)) % 100, [q, t] = KIND[k], y = P.getY(v); col.set(typeof q === 'string' ? c[q] : q, i * 3); mt.set(t, i * 4); ma[i * 2] = 1; ma[i * 2 + 1] = BI && k !== 15 ? Math.max(0, 1 - y / 0.62) * (k > 7 ? 0.36 : 0.62) : 0; });
  const f = (a, k) => new THREE.BufferAttribute(Float32Array.from({ length: n * k }, (_, i) => a.getComponent(V[i / k | 0], i % k)), k);
  o.setIndex(idx); o.setAttribute('position', f(P, 3)); o.setAttribute('normal', f(g.attributes.normal, 3)); o.setAttribute('uv', f(g.attributes.uv, 2)); o.setAttribute('color', new THREE.BufferAttribute(col, 3)); o.setAttribute('mt', new THREE.BufferAttribute(mt, 4)); o.setAttribute('ma', new THREE.BufferAttribute(ma, 2));
  if (BI) { const si = new Uint16Array(n * 4); V.forEach((v, i) => { for (let j = 0; j < 4; j++) si[i * 4 + j] = map[J.getComponent(v, j)]; }); o.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); o.setAttribute('skinWeight', f(g.attributes.skinWeight, 4)); } return o;
}
