// Sepatu lars: kulit atas dari SDF berkisi rapat, sol karet dari garis luar telapak, ditambah tali.
// Dibuat untuk kaki kanan; mirror() menjadikannya kaki kiri. Hasil: skin = geometri dengan bobot tulang sendiri (kulit atas dan tali), R = bagian kaku.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { sdfGen } from './sdf.js';
const X = 0.121, BLK = [0.034, 0.031, 0.029], RUB = [0.016, 0.016, 0.017], LACE = [0.075, 0.07, 0.06], WELT = [0.05, 0.045, 0.038];
// garis luar telapak kanan (x ke luar, z ke belakang), urut dari tumit luar memutar lewat ujung jari
const RIM = [[0, 0.102], [0.024, 0.095], [0.037, 0.068], [0.036, 0.03], [0.035, -0.01], [0.043, -0.06], [0.0465, -0.1], [0.038, -0.143], [0.016, -0.171], [-0.012, -0.176], [-0.033, -0.155], [-0.0425, -0.115], [-0.041, -0.07], [-0.032, -0.02], [-0.031, 0.03], [-0.034, 0.068], [-0.023, 0.095]];
// ujung sepatu sedikit terangkat
const spring = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const d = Math.max(0, -p.getZ(i) - 0.095); p.setY(i, p.getY(i) + d * d * 2); } return g; };
function slab(y0, y1, grow, keep = (z, y) => y, n = 40) {
  const c = new THREE.CatmullRomCurve3(RIM.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal').getSpacedPoints(n).slice(0, n), o = [];
  for (let i = 0; i < n; i++) { const a = c[(i + n - 1) % n], b = c[(i + 1) % n], l = Math.hypot(b.x - a.x, b.z - a.z), q = c[i]; o.push(new THREE.Vector2((q.x - (b.z - a.z) / l * grow), keep(q.z, -(q.z + (b.x - a.x) / l * grow)))); }
  const b = 0.0025, g = new THREE.ExtrudeGeometry(new THREE.Shape(o), { depth: y1 - y0 - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 1 });
  g.rotateX(-Math.PI / 2); g.translate(X, y0 + b, 0); g.attributes.uv.array.fill(0); return mergeVertices(spring(smooth(g)), 1e-5);
}
// normal halus di dinding sol, tetap tajam di tepinya
function smooth(g) { const p = g.attributes.position, m = new Map(), n = g.attributes.normal, K = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 2e4)).join(); for (let i = 0; i < p.count; i++) (m.get(K(i)) || m.set(K(i), []).get(K(i))).push(i); const o = n.array.slice(); for (const l of m.values()) for (const i of l) { let x = 0, y = 0, z = 0; for (const j of l) { const d = o[i * 3] * o[j * 3] + o[i * 3 + 1] * o[j * 3 + 1] + o[i * 3 + 2] * o[j * 3 + 2]; if (d > 0.6) { x += o[j * 3]; y += o[j * 3 + 1]; z += o[j * 3 + 2]; } } const L = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / L, y / L, z / L); } return g; }
// bobot tulang tali disalin dari titik kulit terdekat, supaya ikut menekuk bersama sepatu
function follow(g, up, col) {
  const P = up.attributes.position.array, I = up.attributes.skinIndex.array, W = up.attributes.skinWeight.array, p = g.attributes.position, n = p.count, si = [], sw = [], cl = [];
  for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let bd = 1e9, q = 0; for (let j = 0; j < P.length; j += 3) { const d = (P[j] - x) ** 2 + (P[j + 1] - y) ** 2 + (P[j + 2] - z) ** 2; if (d < bd) { bd = d; q = j / 3; } } for (let k = 0; k < 4; k++) { si.push(I[q * 4 + k]); sw.push(W[q * 4 + k]); } cl.push(...col); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); return g;
}
export function* boot(shin, foot, far = 0) {
  const cap = (bone, a, b, r, r2, k, x) => ({ t: 'cap', a: [a[0], a[1], a[2]], b: [b[0], b[1], b[2]], r, r2, k, col: BLK, bone, ...x }), ell = (bone, c, q, k) => ({ t: 'ell', c: [c[0], c[1], c[2]], s: q, k, col: BLK, bone });
  const up = yield* sdfGen([
    cap(shin, [0.12, 0.29, 0.02], [0.12, 0.15, 0.027], 0.057, 0.049, 0.02), cap(foot, [0.12, 0.13, 0.03], [0.12, 0.07, 0.045], 0.046, 0.042, 0.04),
    ell(foot, [0.12, 0.062, 0.056], [0.0365, 0.056, 0.044], 0.03), cap(foot, [0.12, 0.112, 0.004], [0.122, 0.062, -0.076], 0.038, 0.031, 0.045), ell(foot, [0.121, 0.045, -0.03], [0.035, 0.037, 0.105], 0.035), ell(foot, [0.1225, 0.047, -0.108], [0.0415, 0.034, 0.062], 0.028),
  ], [0.04, -0.02, -0.21], [0.202, 0.262, 0.135], [0.0078, 0.0145, 0.023][far], { bones: true });
  spring(up); const R = [], skin = [up];
  // tali menyilang di punggung kaki; titiknya dicari dengan sinar ke permukaan sepatu
  const mesh = far ? null : new THREE.Mesh(up, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rc = new THREE.Raycaster(), O = new THREE.Vector3(), D = new THREE.Vector3();
  const on = (t, u, h) => { const k = Math.min(1, t * 1.7), y = 0.086 + 0.13 * t, z = -0.052 + 0.075 * k, a = 0.9 - 0.8 * k; D.set(0, -Math.sin(a), Math.cos(a)); O.set(X + u * 0.02, y, z).addScaledVector(D, -0.14); rc.set(O, D); const q = rc.intersectObject(mesh)[0]; return q ? q.point.addScaledVector(D, -h) : null; };
  for (let i = 0; i < (far ? 0 : 6); i++) for (const e of [-1, 1]) { yield; const c = [-1, -0.5, 0, 0.5, 1].map((u) => on((i + (u + 1) / 2) / 6, u * e, 0.0012 + (1 - u * u) * (e > 0 ? 0.0022 : 0.0004))).filter(Boolean); if (c.length > 2) skin.push(follow(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 7, 0.0026, 5), up, LACE)); }
  R.push([foot, WELT, slab(0.028, 0.036, 0.0015)], [foot, RUB, slab(0.009, 0.03, 0)]);
  // hak dan tapak depan, dengan lekuk di antaranya
  R.push([foot, RUB, slab(0, 0.012, -0.0025, (z, y) => Math.min(y, -0.022))], [foot, RUB, slab(0, 0.012, -0.0025, (z, y) => Math.max(y, 0.02))]);
  return { skin, R };
}
// kaki kiri: cerminan kaki kanan, tulangnya diganti lewat map { tulang kanan: tulang kiri }
export function mirror({ skin, R }, map) {
  const flip = (g) => { g = g.clone(); for (const k of ['position', 'normal']) { const a = g.attributes[k].array; for (let i = 0; i < a.length; i += 3) a[i] = -a[i]; } const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } const b = g.attributes.skinIndex; if (b) for (let i = 0; i < b.array.length; i++) b.array[i] = map[b.array[i]] ?? b.array[i]; return g; };
  return { skin: skin.map(flip), R: R.map(([b, c, g]) => [map[b], c, flip(g)]) };
}
