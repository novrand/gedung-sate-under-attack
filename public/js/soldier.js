// Prajurit: badan organik (SDF) ber-skin + perlengkapan, langkah menapak, pegas badan, IK, dan tubuh jatuh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sdfMesh } from './sdf.js';
import { boot, mirror } from './boots.js';
import { gi, tex, at, cbox, cyl } from './gfx.js';
import { makeGun, moveGun } from './guns.js';
import { Ragdoll } from './ragdoll.js';
import { reloadPose } from './reload.js';
import { WEAPONS } from '/shared/weapons.js';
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
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) { const x = s * 0.105, q = s * 0.115; cap('thigh' + n, [x, 0.9, 0.005], [q, 0.54, 0], 0.104, 0.082, c.u, 0.04); box('thigh' + n, [s * 0.185, 0.74, 0.0], [0.028, 0.075, 0.062], 0.015, c.u2, 0.02); ell('shin' + n, [q, 0.5, -0.005], [0.066, 0.075, 0.07], c.u, 0.03); box('shin' + n, [q, 0.505, -0.062], [0.05, 0.068, 0.02], 0.016, bl, 0.008, { pri: 0.006 }); cap('shin' + n, [q, 0.48, 0.008], [s * 0.12, 0.27, 0.018], 0.078, 0.076, c.u, 0.03); }
  const body = sdfMesh(P, [-0.62, -0.01, -0.24], [0.62, 1.86, 0.24], 0.0138, { bones: true });
  // perlengkapan kaku
  const R = []; const add = (bone, col, ...gs) => { for (let g of gs) { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); const n = g.attributes.position.count, cl = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { cl.set(col, i * 3); si[i * 4] = BI[bone]; sw[i * 4] = 1; } g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); R.push(g); } };
  const rb = (w, h, d, r = 0.008) => { const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 2 }); g.translate(0, 0, -(d - 2 * r) / 2); return g; };
  const v2 = c.v.map((q) => q * 1.7 + 0.01), blk = [0.02, 0.02, 0.022];
  for (const x of [-0.095, 0, 0.095]) add('spine', v2, at(rb(0.08, 0.12, 0.05), x, 1.15, -0.178), at(rb(0.08, 0.045, 0.056), x, 1.2, -0.18)); add('chest', v2, at(rb(0.13, 0.08, 0.03), -0.05, 1.36, -0.172), at(rb(0.07, 0.11, 0.035), 0.1, 1.35, -0.172)); add('chest', c.a, at(rb(0.12, 0.028, 0.008, 0.003), -0.05, 1.4, -0.19)); add('chest', c.a, at(rb(0.2, 0.05, 0.008, 0.003), 0, 1.42, 0.172));
  add('chest', v2, at(rb(0.24, 0.27, 0.1, 0.02), 0, 1.27, 0.2), at(rb(0.17, 0.12, 0.05, 0.015), 0, 1.22, 0.265)); add('chest', blk, at(rb(0.05, 0.11, 0.035), -0.15, 1.38, 0.17), at(cyl(0.004, 0.006, 0.3, 6), -0.16, 1.58, 0.175)); add('spine', v2, at(rb(0.05, 0.12, 0.1), -0.185, 1.09, 0.02), at(rb(0.05, 0.12, 0.1), 0.185, 1.09, 0.02));
  add('thighR', blk, at(rb(0.035, 0.13, 0.06), 0.215, 0.76, -0.01), at(rb(0.03, 0.06, 0.035), 0.225, 0.85, 0.02, 0, 0.2)); for (const [s, n] of [[-1, 'L'], [1, 'R']]) { const p = (t) => [J['arm' + n][0] + s * AD[0] * t, J['arm' + n][1] + AD[1] * t, 0.015]; add('arm' + n, c.a, at(cyl(0.069, 0.067, 0.05, 14, true), ...p(0.12), 0, 0, s * 0.6435)); }
  add('head', blk, at(rb(0.05, 0.035, 0.022), 0, 1.745, -0.128, 0, -0.25), at(rb(0.17, 0.05, 0.03, 0.012), 0, 1.772, -0.105, 0, -0.55), at(rb(0.012, 0.025, 0.12), 0.119, 1.71, 0.0), at(rb(0.012, 0.025, 0.12), -0.119, 1.71, 0.0)); add('head', [0.012, 0.02, 0.028], at(rb(0.155, 0.038, 0.012, 0.005), 0, 1.777, -0.122, 0, -0.55)); for (const s of [-1, 1]) add('head', blk, at(cyl(0.036, 0.036, 0.03, 14), s * 0.112, 1.65, 0.012, 0, 0, PI / 2)); add('head', blk, at(cyl(0.004, 0.004, 0.1, 6), -0.075, 1.6, -0.075, 0.6, PI / 2.2));
  // sepatu; uv satu titik supaya motif kain loreng tidak ikut menempel di kulit sepatu
  const plain = (g) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.31, 0.62); return g; };
  const right = boot(BI.shinR, BI.footR); for (const q of [mirror(right, { [BI.shinR]: BI.shinL, [BI.footR]: BI.footL }), right]) { for (const [b, col, g] of q.R) add(BN[b], col, plain(g)); R.push(...q.skin.map(plain)); }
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

const sm = (x, a, b) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, cl = (x, a, b) => Math.max(a, Math.min(b, x)), wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x)), lp = (a, b, k) => a + (b - a) * k;
// pegas: nilai mengejar sasaran dengan bobot, boleh lewat sedikit lalu kembali
class Spring { constructor(w, z) { this.w = w; this.z = z; this.x = 0; this.v = 0; } to(g, dt) { let n = Math.max(1, Math.ceil(dt / 0.02)); const h = Math.min(dt / n, 0.025); while (n--) { this.v += (this.w * this.w * (g - this.x) - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; } }
const LEG = 0.832, SOLE = 0.09, FN = ['L', 'R'], RT = {};

export class Soldier {
  static world = null; // dunia tabrakan, untuk pijakan kaki dan tubuh jatuh
  constructor(scene, team) {
    soldierGeo(team);
    if (!mat) { const t = tex('camo'); for (const k of ['map', 'normalMap', 'roughnessMap']) { t[k] = t[k].clone(); t[k].repeat.set(1.7, 1.7); } mat = gi(new THREE.MeshStandardMaterial({ map: t.map, envMapIntensity: 0.35, normalMap: t.normalMap, roughnessMap: t.roughnessMap, vertexColors: true, roughness: 0.95, normalScale: new THREE.Vector2(0.8, 0.8) }), { key: 'sol', det: 1.1 }); }
    this.g = new THREE.Group(); this.team = team; const B = this.b = {}, list = []; for (const n of BN) { const o = (B[n] = new THREE.Bone()), p = PAR[n]; const j = J[n], pj = p ? J[p] : [0, 0, 0]; o.position.set(j[0] - pj[0], j[1] - pj[1], j[2] - pj[2]); if (p) B[p].add(o); list.push(o); }
    this.mesh = new THREE.SkinnedMesh(geos[team], mat); this.mesh.add(B.hips); this.mesh.bind(new THREE.Skeleton(list)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.g.add(this.mesh); scene.add(this.g);
    this.gunH = new THREE.Group(); this.g.add(this.gunH); this.w = null; this.phase = Math.random(); this.cr = 0; this.dead = 0; this.air = 0; this.kick = 0; this.gp = new V(); this.gq = new Qt(); this.inv = new THREE.Matrix4(); this.mq = new Qt();
    this.vx = this.vz = 0; this.rl = this.ac = this.low = 0; this.rT = -1; this.pump = 0; this.th = 0; this.sl = 0; this.dr = 1; this.hot = 9; this.landed = false;
    this.sLean = new Spring(9, 0.62); this.sRoll = new Spring(9, 0.6); this.sDip = new Spring(15, 0.55); this.hP = new Spring(15, 0.42); this.hR = new Spring(15, 0.42); this.hY = new Spring(14, 0.45); this.hH = new Spring(20, 0.4); this.sGy = new Spring(13, 0.6); this.sGx = new Spring(13, 0.6);
    this.f = [-1, 1].map((s, i) => ({ s, n: FN[i], o: i * 0.5, x: 0, y: 0, z: 0, yaw: 0, sw: false, w: 1, w0: 0, a: [0, 0, 0, 0], t: [0, 0, 0, 0], ray: 0, pit: 0, up: 0 }));
  }
  setTeam(t) { if (t === this.team) return; this.mesh.geometry = soldierGeo(t); this.team = t; }
  setWeapon(w) { if (this.w === w) return; if (this.w) this.dr = 0; this.w = w; this.gunH.clear(); this.gun = makeGun(w); this.gunH.add(this.gun); this.rT = -1; this.pump = 0; }
  fire() { this.kick = 1; this.hot = 0; const I = this.gun?.userData || {}; this.hP.v += I.pistol ? 0.35 : 0.5; if (I.bolt) this.pump = 1; if (I.knife) this.sl = 1; }
  throwN() { this.th = 1; }
  // tersentak: d = arah peluru di dunia [x,z], j = kekuatan, bagian: 'head' | 'legs' | lainnya
  hit(d, j = 1, part) { if (this.dead) return; const c = Math.cos(this.yaw || 0), s = Math.sin(this.yaw || 0), lx = d[0] * c - d[1] * s, lz = d[0] * s + d[1] * c, k = part === 'legs' ? 0.35 : 1; this.hP.v += lz * 6.6 * j * k; this.hR.v -= lx * 6.2 * j * k; this.hY.v += (Math.random() < 0.5 ? -1 : 1) * 4 * j * k; this.hH.v += (part === 'head' ? 13 : 4) * j * (lz >= 0 ? 1 : -1); this.sDip.v -= (part === 'legs' ? 2.4 : 1.1) * j; }
  // h: 1 | -1 (belakang | depan) atau { d:[x,y,z] arah, at:[x,y,z] titik kena, j: tenaga } atau { c:[x,y,z] pusat ledakan, j }
  die(h = 1) { this.dead = 0.0001; this.how = h; this.rag = null; }
  revive() { this.gunH.visible = true; this.dead = 0; this.rag = null; this.px = undefined; this.sDip.x = this.sDip.v = this.hP.x = this.hP.v = this.hR.x = this.hR.v = this.hY.x = this.hY.v = this.hH.x = this.hH.v = 0; for (const n of BN) { const j = J[n], p = PAR[n]; if (n !== 'hips') this.b[n].position.set(j[0] - J[p][0], j[1] - J[p][1], j[2] - J[p][2]); } }
  // p: {x,y,z,yaw,pitch,crouch,vx,vz,ground,reload,act}
  update(p, dt, t) {
    if (this.dead) { if (!this.rag) { this.live(p, 0.0005, t); this.fall(p); } this.dead += dt; if (!this.rag.asleep || this.dead - dt < 0.2) { this.rag.step(dt); this.limp(); } return; }
    this.live(p, dt, t);
  }
  ground(x, y, z) { const w = Soldier.world; if (!w) return y; const h = w.ray(x, y + 0.6, z, 0, -1, 0, 1.5); if (!h || h.t < 0.02) return y; return y + 0.6 - h.t; }
  home(f, p, yaw, mv, run, out) { // posisi telapak saat badan tepat di atasnya
    const cr = this.cr, x = f.s * lp(lp(0.15, 0.1 + 0.05 * cr, mv), 0.075, run), z = (1 - mv) * (f.s < 0 ? -0.13 - 0.1 * cr : 0.13 + 0.14 * cr) - 0.01, c = Math.cos(yaw), s = Math.sin(yaw); out[0] = p.x + x * c + z * s; out[2] = p.z - x * s + z * c; out[3] = yaw + (1 - mv) * (f.s < 0 ? 0.1 : -0.45); return out;
  }
  live(p, dt, t) {
    const B = this.b, k = (r) => 1 - Math.exp(-r * dt), F = this.f; this.yaw = p.yaw;
    // pindah tempat mendadak (muncul kembali): susun ulang dari awal
    if (this.px === undefined || Math.hypot(p.x - this.px, p.z - this.pz) > 1.6 || Math.abs(p.y - this.y) > 2.2) { this.y = p.y; this.vx = p.vx; this.vz = p.vz; this.by = p.yaw; this.air = p.ground ? 0 : 1; this.sLean.x = this.sLean.v = this.sRoll.x = this.sRoll.v = 0; for (const f of F) { this.home(f, p, p.yaw, 0, 0, f.t); f.x = f.t[0]; f.z = f.t[2]; f.y = p.ground ? this.ground(f.x, p.y, f.z) : p.y; f.yaw = f.t[3]; f.sw = false; f.w = 1; f.pit = f.up = 0; } }
    const vy = dt > 0.004 ? (p.y - (this.py ?? p.y)) / dt : 0; this.px = p.x; this.pz = p.z; this.py = p.y;
    this.y = p.ground ? lp(this.y, p.y, k(26)) : lp(this.y, p.y, k(60)); this.g.position.set(p.x, this.y, p.z); this.g.rotation.y = p.yaw;
    const wasAir = this.air > 0.5; this.air += ((p.ground ? 0 : 1) - this.air) * k(p.ground ? 20 : 11); if (!p.ground) this.fallV = Math.min(this.fallV || 0, vy); else if (this.fallV) { this.sDip.v -= Math.min(3.4, 0.5 - this.fallV * 0.42); this.fallV = 0; }
    this.cr += ((p.crouch ? 1 : 0) - this.cr) * k(11); this.kick *= Math.exp(-14 * dt); this.hot += dt; const cr = this.cr;
    // kecepatan dan percepatan, dalam arah badan
    const ox = this.vx, oz = this.vz; this.vx += (p.vx - this.vx) * k(13); this.vz += (p.vz - this.vz) * k(13); const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), sp = Math.hypot(this.vx, this.vz), ax = dt > 0.004 ? (this.vx - ox) / dt : 0, az = dt > 0.004 ? (this.vz - oz) / dt : 0, lx = this.vx * cs - this.vz * sn, lz = this.vx * sn + this.vz * cs, lax = ax * cs - az * sn, laz = ax * sn + az * cs;
    const mv = sm(sp, 0.3, 1.5), run = sm(sp, 2.4, 5.2), moving = Math.hypot(p.vx, p.vz) > 0.5 && p.ground;
    // pinggul: menghadap arah lari; saat diam tertinggal lalu menyusul dengan melangkah
    if (moving) { const back = lz > 0.35 * sp ? -1 : 1, want = p.yaw + cl(Math.atan2(-lx * back, -lz * back), -1.05, 1.05) * 0.86 * mv; this.by += wrap(want - this.by) * k(9); } else { const e = wrap(p.yaw - this.by); if (Math.abs(e) > 0.55 || this.turn) { this.turn = Math.abs(e) > 0.08; this.by += e * k(7); } } if (Math.abs(wrap(p.yaw - this.by)) > 1.0) this.by = p.yaw - Math.sign(wrap(p.yaw - this.by)) * 1.0; const ly = wrap(this.by - p.yaw);
    // ── langkah: telapak terkunci di dunia selama menapak, lalu mengayun ke titik pijak berikutnya ──
    const fr = 1.05 + 0.1 * sp + 0.15 * cr, T = 1 / fr, trav = (0.6 + 0.16 * run) * (1 - 0.3 * cr), duty = cl(trav * fr / Math.max(0.5, sp), 0.2, 0.62); this.landed = false;
    if (moving) { if (!this.mv0) { const q = (f) => (f.x - p.x) * this.vx + (f.z - p.z) * this.vz, b = q(F[0]) < q(F[1]) ? 0 : 1; this.phase = duty - F[b].o + 1; } this.phase = (this.phase + dt * fr) % 1; } this.mv0 = moving; const ph = this.phase;
    for (const f of F) {
      const u = (ph + f.o) % 1; let lift = 0, pit = 0, up = 0;
      if (moving) {
        if (u >= duty) {
          let w = (u - duty) / (1 - duty); if (!f.sw) { f.sw = true; f.w0 = Math.min(0.75, w); f.a = [f.x, f.y, f.z, f.yaw]; f.ray = 0; f.p0 = f.pit; f.u0 = f.up; } w = cl((w - f.w0) / (1 - f.w0), 0, 1); f.w = w;
          this.home(f, p, this.by, mv, run, f.t); const ahead = (1 - u) * T + duty * T * 0.5; f.t[0] += this.vx * ahead; f.t[2] += this.vz * ahead; if (f.ray === 0 || (f.ray === 1 && w > 0.6)) { f.t[1] = this.ground(f.t[0], p.y, f.t[2]); f.ray++; }
          const e = sm(w, 0, 1), h = Math.sin(PI * Math.pow(w, 0.75)); f.x = lp(f.a[0], f.t[0], e); f.z = lp(f.a[2], f.t[2], e); f.y = lp(f.a[1], f.t[1], sm(w, 0, 0.8)); f.yaw = f.a[3] + wrap(f.t[3] - f.a[3]) * e; lift = h * (0.07 + 0.21 * run) + (f.t[1] > f.a[1] + 0.05 ? h * 0.1 : 0); pit = lp(f.p0, 0, sm(w, 0, 0.55)) - run * 0.7 * Math.sin(PI * cl(w * 1.5, 0, 1)) + 0.3 * mv * sm(w, 0.62, 0.95); up = lp(f.u0, 0, sm(w, 0, 0.5));
        } else { if (f.sw) { f.sw = false; f.w = 1; f.x = f.t[0]; f.z = f.t[2]; f.y = f.t[1]; f.yaw = f.t[3]; this.landed = true; } const q = u / duty; pit = 0.3 * mv * (1 - sm(q, 0, 0.22)) - (0.35 + 0.4 * run) * mv * sm(q, 0.55, 1); up = (0.05 + 0.07 * run) * mv * sm(q, 0.55, 1); }
      } else if (p.ground) { // berdiri: melangkah kecil bila telapak terlalu jauh dari tempatnya
        this.home(f, p, this.by, 0, 0, f.t); const d = Math.hypot(f.t[0] - f.x, f.t[2] - f.z), other = F[f === F[0] ? 1 : 0];
        if (!f.sw && (d > 0.13 || Math.abs(wrap(f.t[3] - f.yaw)) > 0.5) && !(other.sw && other.w < 0.65)) { f.sw = true; f.w = 0; f.a = [f.x, f.y, f.z, f.yaw]; f.p0 = f.pit; f.u0 = f.up; f.gy = this.ground(f.t[0], p.y, f.t[2]); } else if (f.sw && f.gy === undefined) f.gy = this.ground(f.t[0], p.y, f.t[2]);
        if (f.sw) { if (f.was) { f.a = [f.x, f.y, f.z, f.yaw]; f.w = 0; f.p0 = f.pit; f.u0 = f.up; } f.w += dt / (0.27 - Math.min(0.09, d * 0.15)); const w = Math.min(1, f.w), e = sm(w, 0, 1); f.x = lp(f.a[0], f.t[0], e); f.z = lp(f.a[2], f.t[2], e); f.y = lp(f.a[1], f.gy, e); f.yaw = f.a[3] + wrap(f.t[3] - f.a[3]) * e; lift = Math.sin(PI * w) * 0.075; pit = lp(f.p0, 0, e) - Math.sin(PI * w) * 0.2; up = lp(f.u0, 0, e); if (w >= 1) { f.sw = false; f.gy = undefined; if (d > 0.05) this.landed = true; } } else { pit = lp(f.pit, 0, k(14)); up = lp(f.up, 0, k(14)); }
      }
      f.was = moving; f.lift = lift; f.pit = pit; f.up = up;
    }
    if (!p.ground || (wasAir && p.ground)) for (const f of F) { this.home(f, p, this.by, mv, run, f.t); f.x = f.t[0]; f.z = f.t[2]; f.yaw = f.t[3]; f.sw = false; f.w = 1; if (p.ground) f.y = this.ground(f.x, p.y, f.z); else f.y = p.y; }
    // ── badan ──
    const w2 = 4 * PI * (ph - duty / 2), bob = (-0.034 * run * Math.cos(w2) + 0.014 * (mv - run) * Math.cos(w2)) * (1 - this.air), tw = -Math.cos(2 * PI * (ph - duty * 0.1)) * (0.1 + 0.1 * run) * mv, sway = Math.cos(2 * PI * (ph - duty / 2)) * mv; const fw = sp > 0.1 ? -lz / sp : 0;
    const lean = 0.05 + (0.13 * run * Math.max(-0.4, fw)) + 0.36 * cr - this.sLean.to(cl(laz * 0.02, -0.24, 0.24), dt), roll = this.sRoll.to(cl(lax * 0.018 - lx * 0.006, -0.2, 0.2), dt), dip = cl(this.sDip.to(0, dt), -0.3, 0.05), hp = cl(this.hP.to(0, dt), -0.5, 0.5), hr = cl(this.hR.to(0, dt), -0.45, 0.45), hy = cl(this.hY.to(0, dt), -0.4, 0.4), hh = cl(this.hH.to(0, dt), -0.6, 0.6), br = Math.sin(t * 1.6 + this.f[0].o + this.team.length);
    const drop = cl(Math.min(this.f[0].y, this.f[1].y) - this.y, -0.22, 0) * 0.45; let H = 0.958 + drop - 0.4 * cr + bob - 0.02 * run + dip - 0.03 * this.air + 0.003 * br; const hx = -sway * 0.028 * (1 - run * 0.5) + 0.02 * (1 - mv), hz = 0.02 + 0.12 * cr - (0.02 + 0.03 * run) * Math.max(0, fw) * mv, cb = Math.cos(ly), sb = Math.sin(ly);
    // telapak dalam ruang badan; pinggul turun secukupnya supaya kaki yang menapak sampai
    const inA = this.air; for (const f of F) { const dx = f.x - p.x, dz = f.z - p.z; let x = dx * cs - dz * sn, z = dx * sn + dz * cs, y = f.y - this.y + SOLE + f.lift + f.up; if (inA > 0.01) { const tk = f.s < 0 ? 0.3 : 0.16; const qx = f.s * 0.11, qz = f.s < 0 ? -0.16 : 0.2; x = lp(x, qx * cb + qz * sb + lx * 0.02, inA); z = lp(z, -qx * sb + qz * cb + lz * 0.02, inA); y = lp(y, SOLE + tk, inA); } f.lx = x; f.ly = y; f.lz = z; if (!f.sw && inA < 0.3) { const jx = hx + f.s * 0.105 * cb, jz = hz - f.s * 0.105 * sb, d2 = Math.min(0.5, (x - jx) ** 2 + (z - jz) ** 2), top = y + Math.sqrt(LEG * LEG - d2) + 0.035; if (H > top) H = Math.max(top, H - 0.24); } }
    B.hips.position.set(hx, H, hz); const pit = p.pitch; this.rot('hips', -lean * 0.3 + hp * 0.25, ly + tw, sway * 0.04 * (1 - run * 0.4) + roll * 0.5 + hr * 0.3);
    this.rot('spine', -lean * 0.4 + pit * 0.2 + hp * 0.45, -ly * 0.55 - tw * 0.9 + hy * 0.4, -sway * 0.03 + roll * 0.4 + hr * 0.4); this.rot('chest', -lean * 0.3 + pit * 0.3 + hp * 0.4 + 0.008 * br, -ly * 0.45 - tw * 0.5 - 0.28 + hy * 0.6, roll * 0.2 + hr * 0.3 + 0.012 * Math.sin(t * 1.1)); this.rot('head', lean * 0.95 + pit * 0.5 - hp * 0.7 + hh, 0.28 + tw * 0.4 - hy * 0.5, -0.06 - roll * 0.8 - hr * 0.5);
    this.mesh.updateMatrixWorld(true); this.inv.copy(this.mesh.matrixWorld).invert(); this.mq = this.mesh.getWorldQuaternion(this.mq).invert();
    for (const f of F) { const fy = wrap(f.yaw - p.yaw) * (1 - inA) + ly * inA, a0 = (ly + fy) / 2; this.legIK(f.n, new V(f.lx, f.ly, f.lz), new V(-Math.sin(a0) + f.s * 0.12 * Math.cos(a0) * (1 - run), 0, -Math.cos(a0) - f.s * 0.12 * Math.sin(a0) * (1 - run)), 0.43, 0.41, f.pit - inA * 0.45, fy); }
    this.hands(p, dt, t, { k, run, mv, ph, sway, pit, hp, hr, roll, dip, br, lax, bob, w2 });
  }
  hands(p, dt, t, m) {
    const I = this.gun?.userData || {}, W = WEAPONS[this.w] || {}, { k, run, mv, sway, pit, hp } = m, cr = this.cr, eh = 1.6 - 0.45 * cr + m.dip * 0.8 + m.bob * 0.6;
    if (p.reload && W.reload) this.rT = this.rT < 0 ? 0 : this.rT + dt; else this.rT = -1; const R = this.rT >= 0 && this.rT <= W.reload ? reloadPose(I, this.rT / W.reload, W.reload) : null;
    this.rl += ((R ? R.tilt : 0) - this.rl) * k(14); this.ac += ((p.act ? 1 : 0) - this.ac) * k(8); this.dr = Math.min(1, this.dr + dt * 2.9); this.pump = Math.max(0, this.pump - dt / (I.bolt ? 1.1 : 0.7)); this.th = Math.max(0, this.th - dt * 2.3); this.sl = Math.max(0, this.sl - dt * 3); this.low += ((run > 0.6 && this.hot > 0.7 && !p.act && !R ? (run - 0.6) * 2.5 : 0) - this.low) * k(6);
    const dr = (1 - this.dr) ** 2, pp = this.pump > 0 ? Math.sin(cl(((I.bolt ? 0.7 : 0.62) - this.pump) * 3, 0, 1) * PI) : 0, gx = this.sGx.to(cl(-m.lax * 0.0022, -0.035, 0.035) + sway * 0.014, dt), gy = this.sGy.to(Math.cos(m.w2 + 0.6) * -0.016 * run + 0.0025 * m.br, dt), jolt = R ? R.jolt : 0;
    const pv = this.gp.set(0.1 + gx, (I.pistol ? eh - 0.13 : eh - 0.175) + gy, I.pistol ? -0.42 : I.knife || I.nade ? -0.34 : -0.24), swing = Math.sin(this.sl * PI);
    const e = RT.e ||= new THREE.Euler(); e.set(pit + this.rl * 0.3 - this.ac * 0.9 + this.kick * 0.06 - dr * 0.9 - this.low * 0.42 + hp * 0.5 + jolt * 0.05 - pp * 0.05, (I.pistol ? 0 : 0.02) + this.low * 0.34 + gx * 1.5 + swing * 0.8, this.rl * (R && R.rack > 0.3 ? -0.3 : 0.42) - m.roll * 0.4 + m.hr * 0.3, 'YXZ'); q0.setFromEuler(e); a.set(0, eh - 0.08, 0.02); pv.sub(a).applyQuaternion(q0).add(a); pv.y -= 0.05 * this.rl + 0.42 * this.ac + dr * 0.16 + this.low * 0.07 - jolt * 0.012; pv.z += this.kick * 0.045 + this.rl * 0.03 - swing * 0.2; pv.x -= swing * 0.16 + this.low * 0.02;
    // lempar granat: lengan mengayun dari belakang kepala ke depan
    if (this.th > 0) { const u = 1 - this.th, q = u < 0.45 ? sm(u, 0, 0.45) : 1 - sm(u, 0.45, 0.7), f = sm(u, 0.4, 0.62) * (1 - sm(u, 0.72, 1)); pv.x += q * 0.16; pv.y += q * 0.26 + f * 0.16; pv.z += q * 0.46 - f * 0.24; } if (this.gun && I.nade) this.gun.visible = !(this.th > 0 && this.th < 0.45);
    this.gunH.position.copy(pv); this.gunH.quaternion.copy(q0); if (this.gun) moveGun(this.gun, R?.mag, R ? R.show : !I.shells, R ? R.slide : I.pistol || I.auto ? this.kick * this.kick : pp, R ? R.bolt : pp);
    const G = (o) => new V(o[0], o[1], o[2]).applyQuaternion(this.gunH.quaternion).add(pv), RH = R?.right ? G([0.008 + (R.right[0] - 0.008) * R.rack, -0.03 + (R.right[1] + 0.03) * R.rack, 0.03 + (R.right[2] - 0.03) * R.rack]) : G([0.008, -0.03, 0.03]), LH = R ? G(R.hand) : I.l ? G(I.l) : new V(-0.2 - sway * 0.04, eh - 0.42, -0.2 + sway * 0.14); const bk = R ? R.bolt : pp; if (I.bolt && bk) RH.add(d.set(0.045 * bk, 0.09 * bk, bk * 0.07).applyQuaternion(this.gunH.quaternion));
    this.arm('R', RH, new V(0.75, -0.9 + this.th * 0.6, 0.35)); this.arm('L', LH, new V(-0.65, -1, 0.1));
  }
  // ── tubuh jatuh ──
  fall(p) {
    const B = this.b, P = [], w = (n, x = 0, y = 0, z = 0) => { const q = new V(x, y, z).applyMatrix4(B[n].matrixWorld); return [q.x, q.y, q.z]; }; this.g.updateMatrixWorld(true);
    P[0] = w('hips'); P[1] = w('chest', 0, 0.2, 0); P[2] = w('head', 0, 0.13, 0); for (const [i, n] of [[0, 'L'], [1, 'R']]) { P[3 + i] = w('arm' + n); P[5 + i] = w('fore' + n); P[7 + i] = w('hand' + n); P[9 + i] = w('thigh' + n); P[11 + i] = w('shin' + n); P[13 + i] = w('foot' + n); } P[15] = w('chest', 0, 0.0, 0.2); P[16] = w('chest', 0, -0.05, -0.16); const I = this.gun?.userData || {}, m = this.gunH.matrixWorld, L = I.pistol || I.nade || I.knife ? 0.09 : 0.34; for (const z of [-L, L * 0.6]) { const q = new V(0, 0.03, z).applyMatrix4(m); P.push([q.x, q.y, q.z]); }
    this.gl = L; this.live0 = BN.map((n) => B[n].quaternion.clone()); this.hip0 = B.hips.position.clone(); this.gun0 = [this.gunH.position.clone(), this.gunH.quaternion.clone()]; if (this.gun) { this.gun.visible = true; moveGun(this.gun, null, !I.shells, 0, 0); }
    const r = this.rag = new Ragdoll(Soldier.world, P, [this.vx * 0.85, 0, this.vz * 0.85], [p.x, p.z], p.y), h = this.how; if (typeof h === 'number') { const y = p.yaw, q = Math.random() - 0.5; r.push([Math.sin(y) * h + q * 0.5, 0.1, Math.cos(y) * h - q * 0.5], P[1], 2.6); } else if (h.c) r.blast(h.c, h.j || 8); else r.push(h.d, h.at, h.j || 3);
    for (const i of [17, 18]) { r.v[i * 3] += (Math.random() - 0.5) * 1.4; r.v[i * 3 + 1] += 0.6 + Math.random() * 0.8; r.v[i * 3 + 2] += (Math.random() - 0.5) * 1.4; } // senjata terlepas dari tangan
  }
  limp() {
    const r = this.rag, x = r.x, B = this.b, M = this.inv.copy(this.mesh.matrixWorld).invert(), P = (i, o = new V()) => o.set(x[i * 3], x[i * 3 + 1], x[i * 3 + 2]).applyMatrix4(M), w = sm(this.dead, 0, 0.16); this.mq = this.mesh.getWorldQuaternion(this.mq).invert();
    const pe = P(0), nk = P(1), up = nk.clone().sub(pe), rh = P(10).sub(P(9)), rs = P(4).sub(P(3)), R1 = new V(1, 0, 0), U1 = new V(0, 1, 0), F1 = new V(0, 0, -1); const put = (n) => { const i = BI[n]; if (w < 1) { B[n].quaternion.copy(q1.copy(this.live0[i]).slerp(B[n].quaternion, w)); B[n].updateMatrixWorld(true); } };
    B.hips.position.copy(pe); if (w < 1) B.hips.position.lerpVectors(this.hip0, pe, w); B.hips.updateMatrixWorld(true); this.aim('hips', R1, U1, rh, up); put('hips'); const mid = rh.clone().normalize().add(rs.clone().normalize()); this.aim('spine', R1, U1, mid, up); put('spine'); this.aim('chest', R1, U1, rs, up); put('chest');
    const fw = new V().crossVectors(up, rs).normalize(); this.aim('head', U1, F1, P(2).sub(nk).addScaledVector(up, 0.25), fw); put('head');
    for (const [s, n, i] of [[-1, 'L', 0], [1, 'R', 1]]) {
      const S = P(3 + i), E = P(5 + i), H = P(7 + i), Ar = new V(s * AD[0], AD[1], 0), Bk = new V(0, 0, 1), pole = (dir, right, sg, add) => new V().crossVectors(sg > 0 ? right : dir, sg > 0 ? dir : right).normalize().addScaledVector(add, 0.25); let dv = E.clone().sub(S); this.aim('arm' + n, Ar, Bk, dv, pole(dv, rs, -1, fw.clone().negate())); put('arm' + n); dv = H.clone().sub(E); this.aim('fore' + n, Ar, Bk, dv, pole(dv, rs, -1, fw.clone().negate())); put('fore' + n);
      const T = P(9 + i), K = P(11 + i), A = P(13 + i), fh = new V().crossVectors(up, rh).normalize(), r1 = new V(...J['shin' + n]).sub(new V(...J['thigh' + n])), r2 = new V(...J['foot' + n]).sub(new V(...J['shin' + n])); dv = K.clone().sub(T); this.aim('thigh' + n, r1, F1, dv, pole(dv, rh, 1, fh)); put('thigh' + n); dv = A.clone().sub(K); this.aim('shin' + n, r2, F1, dv, pole(dv, rh, 1, fh)); put('shin' + n); B['foot' + n].quaternion.setFromAxisAngle(R1, -0.5); put('foot' + n);
    }
    // senjata di lantai: tergeletak miring
    const ga = P(17), gb = P(18), dg = gb.clone().sub(ga).normalize(), flat = sm(this.dead, 0.1, 0.55), side = new V(0, 1 - flat, 0).addScaledVector(new V().crossVectors(dg, U1).normalize(), flat); if (side.lengthSq() < 0.01) side.set(1, 0, 0); basis(dg, side, q0); basis(Bz, U1, q1).invert(); q0.multiply(q1); const o = new V(0, 0.03, -this.gl).applyQuaternion(q0); this.gunH.quaternion.copy(this.gun0[1]).slerp(q0, w); this.gunH.position.lerpVectors(this.gun0[0], ga.sub(o), w);
  }
  rot(n, x, y, z) { this.b[n].rotation.set(x, y, z, 'YXZ'); }
  // IK dua ruas dalam ruang mesh
  solve(S, T, pole, l1, l2) { const D = new V().subVectors(T, S); let L = D.length(); const mx = (l1 + l2) * 0.995; if (L > mx) { D.multiplyScalar(mx / L); L = mx; T.copy(S).add(D); } const u = D.clone().multiplyScalar(1 / L), A = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - A * A)), P = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(); return S.clone().addScaledVector(u, A).addScaledVector(P, h); }
  world(n, out) { return out.setFromMatrixPosition(this.b[n].matrixWorld).applyMatrix4(this.inv); }
  setQ(n, want) { const p = this.b[n].parent; p.getWorldQuaternion(q1); q1.premultiply(this.mq).invert(); this.b[n].quaternion.copy(q1.multiply(want)); this.b[n].updateMatrixWorld(true); }
  aim(n, rest, restPole, dir, pole) { const r = basis(rest, restPole, new Qt()).invert(), w = basis(dir, pole, new Qt()); this.setQ(n, w.multiply(r)); return w; }
  legIK(n, T, pole, l1, l2, pit, yaw) { const S = this.world('thigh' + n, new V()), K = this.solve(S, T, pole, l1, l2), r1 = new V(...J['shin' + n]).sub(new V(...J['thigh' + n])), r2 = new V(...J['foot' + n]).sub(new V(...J['shin' + n])), f = new V(0, 0, -1); this.aim('thigh' + n, r1, f, K.clone().sub(S), pole); this.aim('shin' + n, r2, f, T.clone().sub(K), pole); this.setQ('foot' + n, new Qt().setFromEuler((RT.f ||= new THREE.Euler()).set(pit, yaw, 0, 'YXZ'))); }
  arm(n, T, pole) { const s = n === 'L' ? -1 : 1, S = this.world('arm' + n, new V()), K = this.solve(S, T, pole, UA, FA + 0.05), r = new V(s * AD[0], AD[1], 0), rp = new V(0, 0, 1); this.aim('arm' + n, r, rp, K.clone().sub(S), pole); this.aim('fore' + n, r, rp, T.clone().sub(K), pole); this.b['hand' + n].quaternion.identity(); }
  muzzle(out) { const m = this.gun?.userData.m || [0, 0, -0.5]; this.g.updateMatrixWorld(true); return out.set(...m).applyMatrix4(this.gunH.matrixWorld); }
  remove(scene) { scene.remove(this.g); this.mesh.skeleton.dispose(); }
}
const Bz = new V(0, 0, 1);
