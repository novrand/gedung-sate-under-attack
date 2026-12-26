// Senjata dari Blender: public/assets/senjata.glb, sumbernya model/senjata.blend. Tiap senjata satu atlas; bagiannya badan, magasin (_m), dan kokang (_s), masing-masing dengan versi jauh (_jauh).
// Bila berkasnya tidak ada, senjata dibentuk oleh kode seperti sebelumnya (guns.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { gi } from './gfx.js';
let T = null; const FAR = 5; // lebih jauh dari ini (meter) memakai versi ringan
// pilihan versi mengikuti ukuran di layar, jadi teropong tetap menampilkan versi rinci
class Pilih extends THREE.LOD {
  update(c) { const e = this.matrixWorld.elements, q = c.matrixWorld.elements, d = Math.hypot(e[12] - q[12], e[13] - q[13], e[14] - q[14]) * (c.isPerspectiveCamera ? Math.tan(c.fov * Math.PI / 360) / 0.75 : 1), [a, b] = this.children, f = d > FAR * (b.visible ? 0.93 : 1.07); a.visible = !f; b.visible = f; }
}
const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'];
// k: 0,5 = tekstur setengah ukuran untuk perangkat biasa (memori kartu grafis ±100 MB, ukuran penuh ±400 MB)
export async function loadGuns(k = 1, url = '/assets/senjata.glb') {
  if (T) return true;
  try {
    const O = {}, seen = new Map(), R = {}; (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)).scene.traverse((o) => { if (o.isMesh) O[o.name] = o; });
    for (const n in O) {
      const [id, ...r] = n.split('_'), far = r.at(-1) === 'jauh', part = r[0] === 'm' || r[0] === 's' ? r[0] : '', g = (R[id] ||= { info: JSON.parse(O[n].userData.info), parts: {} }); (g.parts[part] ||= {})[far ? 'far' : 'near'] = O[n].geometry;
      if (!g.vm) { const m = O[n].material; for (const q of MAPS) if (m[q] && !seen.has(m[q].source)) { seen.set(m[q].source, 1); m[q].anisotropy = 4; if (k < 1) { const i = m[q].source.data; m[q].source.data = await createImageBitmap(i, { resizeWidth: i.width * k, resizeHeight: i.height * k, resizeQuality: 'high' }); i.close?.(); } } m.envMapIntensity = 1.1; g.vm = m; }
    }
    if (!R.ss2) throw new Error('isi berkas tidak dikenal'); T = R; return true;
  } catch (e) { T = null; console.warn('Senjata dari Blender tidak termuat, memakai senjata lama:', e.message); return false; }
}
export const hasGun = (id) => !!T?.[id];
const worldMat = (g) => (g.world ||= gi(g.vm.clone()));
export function gunModel(id, vm) {
  const G = T[id], g = new THREE.Group(), mesh = (geo) => { const m = new THREE.Mesh(geo, vm ? G.vm : worldMat(G)); m.castShadow = m.receiveShadow = !vm; return m; };
  for (const p in G.parts) { const { near, far } = G.parts[p]; let o = mesh(near); if (!vm && far) { const l = new Pilih(); l.addLevel(o, 0); l.addLevel(mesh(far), FAR); l.children[1].visible = false; o = l; } if (!p) g.add(o); else { const h = (g[p === 'm' ? 'mg' : 'sl'] = new THREE.Group()); h.add(o); g.add(h); } }
  g.userData = G.info; if (G.info.shells && g.mg) g.mg.visible = false; return g;
}
