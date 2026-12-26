// Kepala dari Blender: public/assets/kepala.glb, sumbernya model/kepala.blend. Satu kepala dengan empat watak: bentuknya dari shape key bernama wajah, rautnya (kedip, lirik, bicara) dipakai bersama.
// Bila berkasnya tidak ada, game memakai wajah lama (body.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gi } from './gfx.js';
const RAUT = ['pejamKiri', 'pejamKanan', 'alisNaik', 'kernyit', 'buka', 'senyum', 'cemberut', 'lirikKiri', 'lirikKanan', 'lirikAtas', 'lirikBawah'];
// urutannya sama dengan FACE di body.js. bentuk: shape key dan tekstur kulit; kain: benda kain rajut yang menutupinya; utuh: tertutup semua, kulitnya tidak digambar
const WHO = [{}, { bentuk: 'kacamata', kain: 'kain_leher' }, { bentuk: 'kumis' }, { kain: 'kain_balaklava', utuh: 1 }];
let faces = null;
export async function loadFace(url = '/assets/kepala.glb') {
  if (faces) return true;
  try {
    const O = {}; (await new GLTFLoader().loadAsync(url)).scene.traverse((o) => { if (o.isMesh) O[o.name] = o; }); const m = O.kepala, K = m.morphTargetDictionary;
    for (const n of RAUT) if (!(n in K)) throw new Error('shape key ' + n + ' tidak ada');
    faces = WHO.map((w) => { const kain = w.kain && O[w.kain].geometry; if (w.utuh) return { kain }; return { kain, geo: shape(m.geometry, K, w), mat: skin(m.material, w.bentuk && O['warna_' + w.bentuk].material.map) }; }); return true;
  } catch (e) { faces = null; console.warn('Kepala dari Blender tidak termuat, memakai wajah lama:', e.message); return false; }
}
export const hasFace = () => !!faces;
// tepi atas penutup leher; rumus yang sama ada di model/buat/kepala.py
const smooth = THREE.MathUtils.smoothstep, edge = (z) => 1.6 + 0.046 * (1 - smooth(z, -0.105, 0.06));
// helai kumis ada di petak kecil atlas
const hair = (u, v) => u > SKIN_U && v > 0.522 && v < 0.534;
function shape(g, K, w) {
  const o = new THREE.BufferGeometry(), M = g.morphAttributes, P = g.attributes.position.clone(), N = g.attributes.normal.clone(), uv = g.attributes.uv, n = P.count, H = Array.from({ length: n }, (_, i) => hair(uv.getX(i), uv.getY(i)));
  if (w.bentuk) { const p = M.position[K[w.bentuk]], q = M.normal[K[w.bentuk]], v = new THREE.Vector3(); for (let i = 0; i < n; i++) { P.setXYZ(i, P.getX(i) + p.getX(i), P.getY(i) + p.getY(i), P.getZ(i) + p.getZ(i)); v.set(N.getX(i) + q.getX(i), N.getY(i) + q.getY(i), N.getZ(i) + q.getZ(i)).normalize(); N.setXYZ(i, v.x, v.y, v.z); } }
  const kumis = w.bentuk === 'kumis', I = g.index.array, k = [], hid = (i) => (H[i] ? !kumis : w.kain && P.getY(i) + 1.55 < edge(P.getZ(i) + 0.01) - 0.009); for (let i = 0; i < I.length; i += 3) if (!(hid(I[i]) && hid(I[i + 1]) && hid(I[i + 2]))) k.push(I[i], I[i + 1], I[i + 2]);
  // helai kumis disinari seperti kulit di bawahnya, supaya tidak berbintik
  if (kumis) for (let i = 0; i < n; i++) if (H[i]) { let e = 1e9, b = 0; for (let j = 0; j < n; j++) { if (H[j] || uv.getX(j) > SKIN_U) continue; const d = (P.getX(j) - P.getX(i)) ** 2 + (P.getY(j) - P.getY(i)) ** 2 + (P.getZ(j) - P.getZ(i)) ** 2; if (d < e) { e = d; b = j; } } N.setXYZ(i, N.getX(b), N.getY(b), N.getZ(b)); }
  o.setIndex(k); o.setAttribute('position', P); o.setAttribute('normal', N); o.setAttribute('uv', uv); o.morphTargetsRelative = true; for (const a of ['position', 'normal']) o.morphAttributes[a] = RAUT.map((q) => M[a][K[q]]); return o;
}
// kulit di kiri atlas; mata, gigi, dan bulu mata di kanan (batasnya dari kepala.py)
const SKIN_U = 0.6386;
function skin(m, map) {
  map ||= m.map; map.anisotropy = 8; for (const k of ['normalMap', 'roughnessMap']) m[k].anisotropy = 8;
  const o = new THREE.MeshStandardMaterial({ map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(0.9, 0.9), envMapIntensity: 0.4, alphaTest: 0.3, side: THREE.DoubleSide });
  return gi(o, { key: 'wajah1', fdef: '\nfloat gAo = 1.0, gSk = 1.0;',
    color: `
  { gSk = step(vMapUv.x,${SKIN_U}); float nr = 1.0-smoothstep(0.5,3.0,length(vViewPosition)); vec4 p1 = texture2D(uN,vMapUv*31.0), p2 = texture2D(uN,vMapUv*67.0+0.31); diffuseColor.rgb *= 1.0+gSk*nr*(0.09*(p1.r-0.5)+0.09*(p2.g-0.5)); gDet = ((p1.ba-0.5)*0.16+(p2.ba-0.5)*0.16)*gSk*nr; gAo = texture2D(roughnessMap,vRoughnessMapUv).r; }`,
    lit: `irradiance *= gAo; radiance *= gAo*mix(1.0,0.75,gSk);
  #if NUM_DIR_LIGHTS > 0
  { float nl = dot(normal,directionalLights[0].direction); reflectedLight.directDiffuse += directionalLights[0].color*diffuseColor.rgb*vec3(1.0,0.3,0.16)*gSk*0.05*min(1.0,dot(e,vec3(0.5)))*smoothstep(-0.45,0.05,nl)*(1.0-smoothstep(0.05,0.55,nl))*gAo; }
  #endif` });
}
// memasang wajah nomor id pada m (atau pada benda baru); null bila tertutup seluruhnya
export function makeFace(id, m) { const f = faces?.[id]; if (!f?.geo) return null; if (m) { m.geometry = f.geo; m.material = f.mat; return m; } m = new THREE.Mesh(f.geo, f.mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }
const cl = (x) => Math.max(0, Math.min(1, x));
// mim: raut dari mimic.js. a = pejam kiri, kanan, lirikan x, y; b = alis naik, kernyit, mulut terbuka, sudut mulut
export function pose(m, { a, b }) {
  const w = m.morphTargetInfluences, s = (n, v) => { w[RAUT.indexOf(n)] = v; };
  s('pejamKiri', cl((a.x - 0.13) / 0.87)); s('pejamKanan', cl((a.y - 0.13) / 0.87)); s('lirikKiri', cl(-a.z)); s('lirikKanan', cl(a.z)); s('lirikAtas', cl(a.w)); s('lirikBawah', cl(-a.w));
  s('alisNaik', cl(b.x)); s('kernyit', cl(b.y)); s('buka', cl(b.z * 0.8)); s('senyum', cl(b.w * 0.9)); s('cemberut', cl(-b.w));
}
// kain rajut wajah id dalam ruang badan, beserta keteduhannya; null bila tidak ada
export function kain(id, J) {
  const k = faces?.[id].kain; if (!k) return null; const g = new THREE.BufferGeometry(), p = k.attributes.position, c = k.attributes.color, uv = new Float32Array(p.count * 2), ao = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = Math.atan2(p.getX(i), -p.getZ(i)) * 0.09; uv[i * 2 + 1] = p.getY(i); ao[i] = c.getX(i); }
  g.setIndex([...k.index.array]); g.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from({ length: p.count * 3 }, (_, i) => p.getComponent(i / 3 | 0, i % 3)), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Float32Array.from({ length: p.count * 3 }, (_, i) => k.attributes.normal.getComponent(i / 3 | 0, i % 3)), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.translate(...J); return { g, ao };
}
// titik di permukaan wajah atau kain yang terdekat ke p (ruang badan), diangkat setinggi h: untuk tali dagu
// bibir dalam lipatan kain tidak dihitung
export function onFace(id, p, h, J) {
  const f = faces[id], L = [f.kain, f.geo].filter(Boolean); let x = p[0] - J[0], y = p[1] - J[1], z = p[2] - J[2];
  for (let r = 0; r < 3; r++) {
    let e = 1e9, k = 0, a = null; for (const g of L) { const pos = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < pos.count; i++) { const top = f.kain && f.geo ? pos.getY(i) + 1.55 - edge(pos.getZ(i) + 0.01) : 0; if (uv ? uv.getX(i) > SKIN_U || top < 0 : f.geo && top > -0.004) continue; const d = (pos.getX(i) - x) ** 2 + (pos.getY(i) - y) ** 2 + (pos.getZ(i) - z) ** 2; if (d < e) { e = d; k = i; a = g.attributes; } } }
    const q = a.position, n = a.normal, d = (x - q.getX(k)) * n.getX(k) + (y - q.getY(k)) * n.getY(k) + (z - q.getZ(k)) * n.getZ(k) - h; x -= n.getX(k) * d; y -= n.getY(k) * d; z -= n.getZ(k) * d;
  }
  return [x + J[0], y + J[1], z + J[2]];
}
