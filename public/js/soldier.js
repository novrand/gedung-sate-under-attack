// Prajurit: badan organik (SDF) ber-skin + perlengkapan, animasi prosedural & IK.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sdfMesh } from './sdf.js';
import { gi, tex, at, cbox, cyl } from './gfx.js';
import { makeGun } from './guns.js';
const PI = Math.PI, V = THREE.Vector3, Qt = THREE.Quaternion;
const BN = ['hips', 'spine', 'chest', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'], BI = Object.fromEntries(BN.map((n, i) => [n, i]));
const AD = [0.6, -0.8], UA = 0.285, FA = 0.265, J = { hips: [0, 0.97, 0], spine: [0, 1.1, 0.01], chest: [0, 1.27, 0.015], head: [0, 1.55, 0.01], thighL: [-0.105, 0.93, 0], shinL: [-0.115, 0.5, 0.0], footL: [-0.12, 0.09, 0.03], thighR: [0.105, 0.93, 0], shinR: [0.115, 0.5, 0], footR: [0.12, 0.09, 0.03] };
for (const [s, n] of [[-1, 'L'], [1, 'R']]) { const S = [s * 0.195, 1.445, 0.015]; J['arm' + n] = S; J['fore' + n] = [S[0] + s * AD[0] * UA, S[1] + AD[1] * UA, 0.015]; J['hand' + n] = [S[0] + s * AD[0] * (UA + FA), S[1] + AD[1] * (UA + FA), 0.015]; }
const PAR = { spine: 'hips', chest: 'spine', head: 'chest', armL: 'chest', foreL: 'armL', handL: 'foreL', armR: 'chest', foreR: 'armR', handR: 'foreR', thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR' };
const PAL = { blue: { u: [0.105, 0.155, 0.255], u2: [0.08, 0.12, 0.2], v: [0.05, 0.058, 0.07], h: [0.065, 0.1, 0.17], a: [0.1, 0.36, 0.95] }, red: { u: [0.27, 0.095, 0.075], u2: [0.2, 0.07, 0.055], v: [0.078, 0.062, 0.05], h: [0.17, 0.055, 0.045], a: [0.95, 0.12, 0.06] } };

function build(team) {
  const c = PAL[team], sk = [0.52, 0.33, 0.22], bl = [0.035, 0.033, 0.032], gl = [0.05, 0.05, 0.048], P = [], cap = (bone, a, b, r, r2, col, k = 0.035, x = {}) => P.push({ t: 'cap', a, b, r, r2, col, k, bone: BI[bone], f: col === c.u ? 0.0042 : 0, ...x }), ell = (bone, q, s, col, k = 0.03, x = {}) => P.push({ t: 'ell', c: q, s, col, k, bone: BI[bone], f: col === c.u ? 0.0035 : 0, ...x }), box = (bone, q, s, r, col, k = 0.02, x = {}) => P.push({ t: 'box', c: q, s, r, col, k, bone: BI[bone], ...x });
  // batang tubuh
  ell('hips', [0, 0.97, 0.01], [0.165, 0.12, 0.125], c.u); cap('spine', [0, 1.0, 0.01], [0, 1.2, 0.01], 0.135, 0.145, c.u, 0.05); ell('chest', [0, 1.33, 0.015], [0.19, 0.17, 0.135], c.u, 0.05); cap('chest', [-0.15, 1.45, 0.015], [0.15, 1.45, 0.015], 0.075, 0.075, c.u, 0.06);
  box('chest', [0, 1.29, 0.0], [0.17, 0.185, 0.165], 0.05, c.v, 0.012, { pri: 0.012 }); box('spine', [0, 1.09, 0.005], [0.165, 0.055, 0.15], 0.035, c.v, 0.015, { pri: 0.008 }); for (const s of [-1, 1]) cap('chest', [s * 0.115, 1.45, -0.09], [s * 0.115, 1.46, 0.12], 0.034, 0.034, c.v, 0.012, { pri: 0.01 });
  cap('hips', [-0.12, 1.015, 0.01], [0.12, 1.015, 0.01], 0.055, 0.055, bl, 0.05, { pri: 0.0 });
  // kepala: balaclava + wajah + helm
  cap('head', [0, 1.46, 0.02], [0, 1.58, 0.012], 0.062, 0.058, bl, 0.03); ell('head', [0, 1.655, 0.0], [0.083, 0.115, 0.1], bl, 0.03); ell('head', [0, 1.6, -0.035], [0.06, 0.06, 0.062], bl, 0.03); box('head', [0, 1.672, -0.082], [0.058, 0.02, 0.018], 0.012, sk, 0.012, { pri: 0.006 }); cap('head', [0, 1.655, -0.095], [0, 1.632, -0.108], 0.012, 0.015, bl, 0.012);
  ell('head', [0, 1.728, 0.016], [0.12, 0.092, 0.138], c.h, 0.004, { pri: 0.012 }); for (const s of [-1, 1]) { ell('head', [s * 0.098, 1.655, 0.012], [0.03, 0.05, 0.055], c.h, 0.03, { pri: 0.008 }); }
  // lengan
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) { const p = (t) => [J['arm' + n][0] + s * AD[0] * t, J['arm' + n][1] + AD[1] * t, 0.015]; ell('arm' + n, p(0), [0.078, 0.075, 0.078], c.u, 0.05); cap('arm' + n, p(0.02), p(UA), 0.068, 0.06, c.u, 0.04); ell('fore' + n, p(UA), [0.062, 0.062, 0.064], c.u2, 0.03); cap('fore' + n, p(UA), p(UA + FA - 0.05), 0.06, 0.05, c.u, 0.03); cap('hand' + n, p(UA + FA - 0.04), p(UA + FA + 0.005), 0.038, 0.036, gl, 0.015, { pri: 0.006 }); ell('hand' + n, p(UA + FA + 0.05), [0.034, 0.05, 0.043], gl, 0.02); cap('hand' + n, p(UA + FA + 0.07), p(UA + FA + 0.11), 0.03, 0.022, gl, 0.02); cap('hand' + n, [p(UA + FA + 0.03)[0], p(UA + FA + 0.03)[1], -0.02], [p(UA + FA + 0.075)[0], p(UA + FA + 0.075)[1], -0.045], 0.014, 0.012, gl, 0.012); }
  // kaki
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) { const x = s * 0.105, q = s * 0.115; cap('thigh' + n, [x, 0.9, 0.005], [q, 0.54, 0], 0.104, 0.082, c.u, 0.04); box('thigh' + n, [s * 0.185, 0.74, 0.0], [0.028, 0.075, 0.062], 0.015, c.u2, 0.02); ell('shin' + n, [q, 0.5, -0.005], [0.066, 0.075, 0.07], c.u, 0.03); box('shin' + n, [q, 0.505, -0.062], [0.05, 0.068, 0.02], 0.016, bl, 0.008, { pri: 0.006 }); cap('shin' + n, [q, 0.48, 0.008], [s * 0.12, 0.27, 0.018], 0.078, 0.076, c.u, 0.03); cap('shin' + n, [s * 0.12, 0.27, 0.02], [s * 0.12, 0.1, 0.025], 0.057, 0.05, bl, 0.012, { pri: 0.004 }); cap('foot' + n, [s * 0.12, 0.06, 0.045], [s * 0.123, 0.045, -0.1], 0.047, 0.041, bl, 0.03); box('foot' + n, [s * 0.121, 0.016, -0.03], [0.047, 0.016, 0.125], 0.012, [0.02, 0.02, 0.02], 0.006, { pri: 0.003 }); }
  const body = sdfMesh(P, [-0.62, -0.01, -0.24], [0.62, 1.86, 0.24], 0.0138, { bones: true });
  // perlengkapan kaku
  const R = []; const add = (bone, col, ...gs) => { for (let g of gs) { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); const n = g.attributes.position.count, cl = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { cl.set(col, i * 3); si[i * 4] = BI[bone]; sw[i * 4] = 1; } g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); R.push(g); } };
  const rb = (w, h, d, r = 0.008) => { const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 2 }); g.translate(0, 0, -(d - 2 * r) / 2); return g; };
  const v2 = c.v.map((q) => q * 1.7 + 0.01), blk = [0.02, 0.02, 0.022];
  for (const x of [-0.095, 0, 0.095]) add('spine', v2, at(rb(0.08, 0.12, 0.05), x, 1.15, -0.178), at(rb(0.08, 0.045, 0.056), x, 1.2, -0.18)); add('chest', v2, at(rb(0.13, 0.08, 0.03), -0.05, 1.36, -0.172), at(rb(0.07, 0.11, 0.035), 0.1, 1.35, -0.172)); add('chest', c.a, at(rb(0.12, 0.028, 0.008, 0.003), -0.05, 1.4, -0.19)); add('chest', c.a, at(rb(0.2, 0.05, 0.008, 0.003), 0, 1.42, 0.172));
  add('chest', v2, at(rb(0.24, 0.27, 0.1, 0.02), 0, 1.27, 0.2), at(rb(0.17, 0.12, 0.05, 0.015), 0, 1.22, 0.265)); add('chest', blk, at(rb(0.05, 0.11, 0.035), -0.15, 1.38, 0.17), at(cyl(0.004, 0.006, 0.3, 6), -0.16, 1.58, 0.175)); add('spine', v2, at(rb(0.05, 0.12, 0.1), -0.185, 1.09, 0.02), at(rb(0.05, 0.12, 0.1), 0.185, 1.09, 0.02));
  add('thighR', blk, at(rb(0.035, 0.13, 0.06), 0.215, 0.76, -0.01), at(rb(0.03, 0.06, 0.035), 0.225, 0.85, 0.02, 0, 0.2)); for (const [s, n] of [[-1, 'L'], [1, 'R']]) { const p = (t) => [J['arm' + n][0] + s * AD[0] * t, J['arm' + n][1] + AD[1] * t, 0.015]; add('arm' + n, c.a, at(cyl(0.069, 0.067, 0.05, 14, true), ...p(0.12), 0, 0, s * 0.6435)); }
  add('head', blk, at(rb(0.05, 0.035, 0.022), 0, 1.745, -0.128, 0, -0.25), at(rb(0.17, 0.05, 0.03, 0.012), 0, 1.772, -0.105, 0, -0.55), at(rb(0.012, 0.025, 0.12), 0.119, 1.71, 0.0), at(rb(0.012, 0.025, 0.12), -0.119, 1.71, 0.0)); add('head', [0.012, 0.02, 0.028], at(rb(0.155, 0.038, 0.012, 0.005), 0, 1.777, -0.122, 0, -0.55)); for (const s of [-1, 1]) add('head', blk, at(cyl(0.036, 0.036, 0.03, 14), s * 0.112, 1.65, 0.012, 0, 0, PI / 2)); add('head', blk, at(cyl(0.004, 0.004, 0.1, 6), -0.075, 1.6, -0.075, 0.6, PI / 2.2));
  const g = mergeGeometries([body, ...R]); g.computeBoundingSphere(); return g;
}
const geos = {}; let mat = null;
// tim merah memakai geometri yang sama; hanya warna seragamnya diganti
export function soldierGeo(team) {
  if (geos[team]) return geos[team]; const g = (geos.blue ||= build('blue')); if (team === 'blue') return g;
  const v2 = (c) => c.v.map((q) => q * 1.7 + 0.01), key = (a, b, c) => Math.round(a * 4000) + ',' + Math.round(b * 4000) + ',' + Math.round(c * 4000), A = PAL.blue, B = PAL[team], map = new Map([[key(...v2(A)), v2(B)]]); for (const k in A) map.set(key(...A[k]), B[k]);
  const r = g.clone(), c = r.attributes.color.array; for (let i = 0; i < c.length; i += 3) { const n = map.get(key(c[i], c[i + 1], c[i + 2])); if (n) c.set(n, i); } r.boundingSphere = g.boundingSphere; return (geos[team] = r);
}
const m3 = new THREE.Matrix4(), a = new V(), b = new V(), c = new V(), d = new V(), q0 = new Qt(), q1 = new Qt();
const basis = (x, pole, out) => { a.copy(x).normalize(); b.copy(pole).addScaledVector(a, -pole.dot(a)).normalize(); c.crossVectors(a, b); return out.setFromRotationMatrix(m3.makeBasis(a, b, c)); };

export class Soldier {
  constructor(scene, team) {
    soldierGeo(team);
    if (!mat) { const t = tex('camo'); for (const k of ['map', 'normalMap', 'roughnessMap']) { t[k] = t[k].clone(); t[k].repeat.set(1.7, 1.7); } mat = gi(new THREE.MeshStandardMaterial({ map: t.map, envMapIntensity: 0.35, normalMap: t.normalMap, roughnessMap: t.roughnessMap, vertexColors: true, roughness: 0.95, normalScale: new THREE.Vector2(0.8, 0.8) }), { key: 'sol', det: 1.1 }); }
    this.g = new THREE.Group(); this.team = team; const B = this.b = {}, list = []; for (const n of BN) { const o = (B[n] = new THREE.Bone()), p = PAR[n]; const j = J[n], pj = p ? J[p] : [0, 0, 0]; o.position.set(j[0] - pj[0], j[1] - pj[1], j[2] - pj[2]); if (p) B[p].add(o); list.push(o); }
    this.mesh = new THREE.SkinnedMesh(geos[team], mat); this.mesh.add(B.hips); this.mesh.bind(new THREE.Skeleton(list)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.g.add(this.mesh); scene.add(this.g);
    this.gunH = new THREE.Group(); this.g.add(this.gunH); this.w = null; this.phase = Math.random() * 6; this.cr = 0; this.sp = 0; this.dir = new V(); this.kick = 0; this.dead = 0; this.lean = 0; this.legYaw = 0; this.air = 0; this.gp = new V(); this.gq = new Qt();
  }
  setTeam(t) { if (t === this.team) return; this.mesh.geometry = soldierGeo(t); this.team = t; }
  setWeapon(w) { if (this.w === w) return; this.w = w; this.gunH.clear(); this.gun = makeGun(w); this.gunH.add(this.gun); }
  fire() { this.kick = 1; }
  die(side) { this.dead = 0.0001; this.fall = side; }
  revive() { this.dead = 0; this.mesh.rotation.set(0, 0, 0); this.mesh.position.set(0, 0, 0); }
  // p: {x,y,z,yaw,pitch,crouch,vx,vz,ground,reload,act}
  update(p, dt, t) {
    const B = this.b, k = (r) => 1 - Math.exp(-r * dt); this.g.position.set(p.x, p.y, p.z); this.g.rotation.y = p.yaw;
    if (this.dead) { this.dead += dt; const T = Math.min(1, this.dead / 0.62), e = T * T * (3 - 2 * T), f = this.fall; this.mesh.rotation.x = f * e * PI / 2 * 0.96; this.mesh.position.y = e * 0.13; this.mesh.position.z = -f * e * 0.2; const l = Math.sin(Math.min(1, T * 1.4) * PI) * 0.5; for (const [s, n] of [[-1, 'L'], [1, 'R']]) { this.rot('thigh' + n, 0.1 + l * (s > 0 ? 1 : 0.6) + e * (s > 0 ? 0.45 : 0.08), 0, s * e * 0.2); this.rot('shin' + n, -l * 1.4 - e * (s > 0 ? 0.7 : 0.15), 0, 0); this.rot('arm' + n, e * 0.4 * s, 0, s * e * (s > 0 ? 0.75 : 0.35)); this.rot('fore' + n, e * 0.5, 0, 0); } this.rot('spine', f * -0.15 * e, 0, 0.1 * e); this.rot('chest', 0, 0.15 * e, 0.12 * e); this.rot('head', 0.25 * e * -f, 0.5 * e, 0.2 * e); this.gunH.position.y -= dt * 2.2 * (this.gunH.position.y > 0.08 ? 1 : 0); this.gunH.rotation.z += (PI / 2 - this.gunH.rotation.z) * k(6); this.gunH.rotation.x *= 1 - k(6); return; }
    this.cr += ((p.crouch ? 1 : 0) - this.cr) * k(11); this.air += ((p.ground ? 0 : 1) - this.air) * k(12); this.kick *= Math.exp(-14 * dt);
    const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), lx = p.vx * cs - p.vz * sn, lz = p.vx * sn + p.vz * cs, sp = Math.hypot(lx, lz); this.sp += (sp - this.sp) * k(12); if (sp > 0.3) { d.set(lx / sp, 0, lz / sp); this.dir.lerp(d, k(10)); } const amp = Math.min(1, this.sp / 3.4), run = Math.min(1, this.sp / 5.5); this.phase += dt * (this.sp * 1.55 + (amp > 0.05 ? 2.4 : 0)); const ph = this.phase, cr = this.cr;
    const back = this.dir.z > 0.3 ? -1 : 1, ty = Math.atan2(-this.dir.x * back, -this.dir.z * back) * amp * 0.6; this.legYaw += (Math.max(-0.75, Math.min(0.75, ty)) - this.legYaw) * k(9);
    const bob = Math.abs(Math.sin(ph)) * 0.035 * amp - 0.02 * run, hy = 0.965 - 0.4 * cr + bob - this.air * 0.03, lean = 0.06 + 0.1 * run * (this.dir.z < 0 ? 1 : -0.3) + 0.38 * cr; B.hips.position.set(0, hy, 0.02 + 0.12 * cr); this.rot('hips', -lean * 0.35, this.legYaw, Math.sin(ph) * 0.03 * amp); const pit = p.pitch; this.rot('spine', -lean * 0.4 + pit * 0.2, -this.legYaw * 0.6, 0); this.rot('chest', -lean * 0.25 + pit * 0.3, -this.legYaw * 0.4 - 0.28, 0.03 * Math.sin(t * 1.7 + this.phase * 0.01)); this.rot('head', lean + pit * 0.5, 0.28, -0.06);
    this.mesh.updateMatrixWorld(true); const inv = this.inv ||= new THREE.Matrix4(); inv.copy(this.mesh.matrixWorld).invert(); this.mq = this.mesh.getWorldQuaternion(this.mq || new Qt()).invert();
    // kaki
    for (const [s, n, o] of [[-1, 'L', 0], [1, 'R', PI]]) { const c0 = Math.cos(ph + o), s0 = Math.sin(ph + o), st = (0.14 + 0.26 * run) * amp, z0 = (s < 0 ? -0.07 : 0.09) * (1 - amp) + (s < 0 ? -0.12 : 0.18) * cr * (1 - amp); const x = s * (0.12 + 0.03 * cr + 0.03 * (1 - amp)) + this.dir.x * c0 * st, z = z0 + this.dir.z * c0 * st, lift = Math.max(0, s0 * (1)) * (0.09 + 0.14 * run) * amp + this.air * (s < 0 ? 0.24 : 0.12); this.leg(n, new V(x, 0.09 + lift, z + 0.03), new V(this.legYaw * -0.4 + s * 0.12, 0, -1), 0.43, 0.41, lift); }
    // senjata + tangan
    const info = this.gun?.userData || {}, eh = 1.6 - 0.45 * cr, rl = p.reload ? 1 : 0, act = p.act ? 1 : 0; this.rl = (this.rl || 0) + (rl - (this.rl || 0)) * k(8); this.ac = (this.ac || 0) + (act - (this.ac || 0)) * k(8); const pv = this.gp.set(0.1, info.pistol ? eh - 0.13 : eh - 0.175, info.pistol ? -0.42 : info.knife || info.nade ? -0.34 : -0.24); const e = new THREE.Euler(pit - this.rl * 0.35 - this.ac * 0.9 + this.kick * 0.06, info.pistol ? 0 : 0.02, 0, 'YXZ'); q0.setFromEuler(e); a.set(0, eh - 0.08, 0.02); pv.sub(a).applyQuaternion(q0).add(a); pv.y -= 0.06 * this.rl + 0.42 * this.ac; pv.z += this.kick * 0.045; pv.y += Math.sin(ph * 2) * 0.012 * amp; this.gunH.position.copy(pv); this.gunH.quaternion.copy(q0); this.gunH.rotateZ(this.rl * 0.35);
    const G = (o) => new V(...o).applyQuaternion(this.gunH.quaternion).add(pv); const RH = G([0.008, -0.03, 0.03]), LH = info.l ? G(info.l) : new V(-0.2, eh - 0.42, -0.2); if (this.rl > 0.05 && info.mag) { const u = Math.sin(t * 5.2) * 0.5 + 0.5; LH.lerp(G([info.mag[0], info.mag[1] - 0.05 - u * 0.12, info.mag[2] + 0.02]), this.rl); }
    this.arm('R', RH, new V(0.75, -0.9, 0.35), q0.setFromAxisAngle(a.set(1, 0, 0), 0)); this.arm('L', LH, new V(-0.65, -1, 0.1));
  }
  rot(n, x, y, z) { this.b[n].rotation.set(x, y, z, 'YXZ'); }
  // IK dua ruas dalam ruang mesh
  solve(S, T, pole, l1, l2) { const D = new V().subVectors(T, S); let L = D.length(); const mx = (l1 + l2) * 0.995; if (L > mx) { D.multiplyScalar(mx / L); L = mx; T.copy(S).add(D); } const u = D.clone().multiplyScalar(1 / L), A = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - A * A)), P = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(); return S.clone().addScaledVector(u, A).addScaledVector(P, h); }
  world(n, out) { return out.setFromMatrixPosition(this.b[n].matrixWorld).applyMatrix4(this.inv); }
  setQ(n, want) { const p = this.b[n].parent; p.getWorldQuaternion(q1); q1.premultiply(this.mq).invert(); this.b[n].quaternion.copy(q1.multiply(want)); this.b[n].updateMatrixWorld(true); }
  aim(n, rest, restPole, dir, pole) { const r = basis(rest, restPole, new Qt()).invert(), w = basis(dir, pole, new Qt()); this.setQ(n, w.multiply(r)); return w; }
  leg(n, T, pole, l1, l2, lift) { const S = this.world('thigh' + n, new V()), K = this.solve(S, T, pole, l1, l2), r1 = new V(...J['shin' + n]).sub(new V(...J['thigh' + n])), r2 = new V(...J['foot' + n]).sub(new V(...J['shin' + n])), f = new V(0, 0, -1); this.aim('thigh' + n, r1, f, K.clone().sub(S), pole); this.aim('shin' + n, r2, f, T.clone().sub(K), pole); this.setQ('foot' + n, new Qt().setFromEuler(new THREE.Euler(-lift * 2.2, this.legYaw * 0.8, 0, 'YXZ'))); }
  arm(n, T, pole) { const s = n === 'L' ? -1 : 1, S = this.world('arm' + n, new V()), K = this.solve(S, T, pole, UA, FA + 0.05), r = new V(s * AD[0], AD[1], 0), rp = new V(0, 0, 1); this.aim('arm' + n, r, rp, K.clone().sub(S), pole); this.aim('fore' + n, r, rp, T.clone().sub(K), pole); this.b['hand' + n].quaternion.identity(); }
  muzzle(out) { const m = this.gun?.userData.m || [0, 0, -0.5]; this.g.updateMatrixWorld(true); return out.set(...m).applyMatrix4(this.gunH.matrixWorld); }
  remove(scene) { scene.remove(this.g); this.mesh.skeleton.dispose(); }
}
