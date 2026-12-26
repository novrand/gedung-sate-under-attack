// Senjata + tangan sudut pandang orang pertama.
import * as THREE from 'three';
import { sdfMesh } from './sdf.js';
import { lum } from './gfx.js';
import { handPrims, PISTOL } from './hands.js';
import { handMat, WEB } from './skinmat.js';
import { hasHands, handsMat, handGeo } from './tangan.js';
import { makeGun, moveGun } from './guns.js';
import { reloadPose } from './reload.js';
import { flashTex } from './textures.js';
const V = THREE.Vector3, SK = [0.5, 0.315, 0.21];
const SL = { blue: [0.07, 0.11, 0.2], red: [0.22, 0.06, 0.048] }, BAND = { blue: [0.03, 0.16, 0.5], red: [0.5, 0.04, 0.02] };
function hand(side, team) {
  if (hasHands()) return handGeo(side > 0 ? 'R' : 'L', { u: SL[team], u2: SL[team].map((q) => q * 0.72), a: BAND[team], sk: SK });
  const P = handPrims(side, SK), S = { ty: [0, 0, 0, 0] }, u = SL[team], cap = (a, b, r, r2, col, k, x) => P.push({ t: 'cap', a, b, r, r2, col, k, ...S, ...x });
  // lengan baju dengan lipatan menumpuk di pergelangan, manset, dan pita tim
  if (side > 0) { cap([0.0415, -0.056, 0.108], [0.09, -0.165, 0.42], 0.036, 0.056, u, 0.006, { fo: [0.0065, 0.0022, 0.004] }); cap([0.0405, -0.0535, 0.101], [0.0425, -0.058, 0.113], 0.0365, 0.037, u.map((q) => q * 0.7), 0.003); }
  else { cap([-0.0405, -0.0725, 0.108], [-0.12, -0.2, 0.4], 0.036, 0.057, u, 0.006, { fo: [0.0065, 0.0022, 0.004] }); cap([-0.0385, -0.0695, 0.101], [-0.0415, -0.0745, 0.113], 0.0365, 0.037, u.map((q) => q * 0.7), 0.003); cap([-0.066, -0.1125, 0.2], [-0.0695, -0.118, 0.214], 0.0475, 0.048, BAND[team], 0.003, { ty: WEB }); }
  return sdfMesh(P, [-0.2, -0.27, -0.068], [0.17, 0.06, 0.44], 0.0046, { types: true });
}
const LIGHT = 1;
// posisi genggaman dalam ruang kamera
const POSE = { rifle: [0.135, -0.178, -0.43], pistol: [0.115, -0.15, -0.5], shotgun: [0.135, -0.172, -0.42], smg: [0.135, -0.175, -0.43], sniper: [0.14, -0.185, -0.42], melee: [0.19, -0.18, -0.47], nade: [0.17, -0.17, -0.47], c4: [0.03, -0.19, -0.46] };
export class ViewModel {
  constructor(view, mapEnv) {
    this.v = view; this.s = view.vm; this.s.environment = mapEnv; this.s.environmentIntensity = 0.5; this.sun = new THREE.DirectionalLight(0xfff0d8, 2); this.sun.position.set(-0.6, 1, 0.5); this.hemi = new THREE.HemisphereLight(0xdfe8f5, 0x75654f, 1.4); this.pt = new THREE.PointLight(0xffb060, 0, 3); this.pt.position.set(0.1, -0.05, -0.9); this.s.add(this.sun, this.hemi, this.pt);
    this.root = new THREE.Group(); this.s.add(this.root); this.mat = hasHands() ? handsMat() : handMat(); this.team = null;
    this.star = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: new THREE.Color(4, 3, 1.7) })); this.star.visible = false; this.root.add(this.star);
    this.kick = 0; this.kv = 0; this.draw = 1; this.sw = [0, 0]; this.bob = 0; this.rl = 0; this.rT = 0; this.rD = 1; this.th = 0; this.kn = 0; this.L = 0.5; this.guns = {}; this.pump = 0; this.land = 0; this.lv = 0; this.sv = [0, 0]; this.run = 0; this.side = 0; this.hot = 9; this.jx = 0; this.jv = 0; this.tm = 0; this.air = false; this.vy = 0; this.rk = 0;
  }
  setTeam(t) { if (t === this.team) return; this.team = t; for (const k of ['R', 'Lh']) if (this[k]) { this.root.remove(this[k]); this[k].geometry.dispose(); } this.R = new THREE.Mesh(hand(1, t), this.mat); this.Lh = new THREE.Mesh(hand(-1, t), this.mat); this.root.add(this.R, this.Lh); if (this.w) { const w = this.w; this.w = null; this.set(w); } }
  set(w, type) { if (this.w === w) return; this.w = w; type ??= this.type; this.type = type; if (this.gun) this.root.remove(this.gun); this.gun = this.guns[w] ||= makeGun(w, true); this.root.add(this.gun); this.info = this.gun.userData; this.draw = 0; this.rT = 0; this.kick = 0; this.th = 0; }
  fire(big = 1) { this.hot = 0; this.kr = (Math.random() - 0.5) * 0.9 * big; this.kick = Math.min(1.4, this.kick + 0.55 * big); if (this.info.m && !this.info.knife && !this.info.nade) { const m = this.info.m; this.star.position.set(...m); this.star.scale.setScalar((0.16 + Math.random() * 0.08) * big); this.star.material.rotation = Math.random() * 6; this.star.visible = true; this.st = 0.035; this.pt.intensity = 0.7 * big; this.pt.position.set(...m); } if (this.info.bolt) this.pump = 1; }
  reload(d) { this.rT = this.rD = d; } stopReload() { this.rT = 0; }
  throwN() { this.th = 1; } knife() { this.kn = 1; }
  update(dt, st, dyaw, dpitch, act) {
    const k = (r) => 1 - Math.exp(-r * dt), c = this.v.cam.position, sp = st.speed; this.L += (lum(c.x, c.y, c.z) - this.L) * k(5); const li = Math.min(1.5, 0.22 + this.L * 1.5) * LIGHT; this.sun.intensity = 2.3 * li; this.hemi.intensity = 1.5 * li; this.s.environmentIntensity = 0.7 * li;
    this.draw = Math.min(1, this.draw + dt * 3.1); this.kick *= Math.exp(-13 * dt); this.pump = Math.max(0, this.pump - dt / (this.info.bolt ? 1.1 : 0.7)); this.th = Math.max(0, this.th - dt * 2.4); this.kn = Math.max(0, this.kn - dt * 2.6); this.rT = Math.max(0, this.rT - dt); if (this.st > 0) this.st -= dt; else { this.star.visible = false; this.pt.intensity = 0; }
    const h = Math.min(dt, 0.033); this.tm += dt; this.hot += dt; [dyaw, dpitch].forEach((q, i) => { const g = Math.max(-0.05, Math.min(0.05, q * 0.9)); this.sv[i] += ((g - this.sw[i]) * 190 - this.sv[i] * 17) * h; this.sw[i] = Math.max(-0.07, Math.min(0.07, this.sw[i] + this.sv[i] * h)); });
    // mendarat dan melompat: senjata turun lalu memantul
    if (!this.air && !st.ground) this.lv -= 0.35; if (this.air && st.ground) this.lv += Math.min(1.5, 0.25 - this.vy * 0.16); this.air = !st.ground; this.vy = st.vy || 0; this.lv += (-this.land * 150 - this.lv * 15) * h; this.land = Math.max(-0.05, Math.min(0.09, this.land + this.lv * h));
    const busy = this.rT > 0 || act || this.hot < 0.5 || this.th > 0 || this.kn > 0; this.run += ((st.ground && sp > 4.4 && !busy ? 1 : 0) - this.run) * k(busy ? 16 : 6); this.side += (Math.max(-1, Math.min(1, (st.side || 0) / 5)) - this.side) * k(7); this.bob += dt * (st.ground ? sp * 1.75 : 0); const am = (st.ground ? Math.min(1, sp / 5) : 0.1); this.am = (this.am || 0) + (am - (this.am || 0)) * k(8);
    const [px, py, pz] = POSE[this.type] || POSE.rifle, g = this.root, e = 1 - (1 - this.draw) ** 3, R = this.rT > 0 && this.info.l ? reloadPose(this.info, 1 - this.rT / this.rD, this.rD) : null; this.rl += ((R ? R.tilt : 0) - this.rl) * k(12); this.rk += ((R ? R.rack || R.bolt : 0) - this.rk) * k(12); this.jv += ((R ? R.jolt : 0) * 14 - this.jx * 260 - this.jv * 20) * h; this.jx += this.jv * h; const run = this.run * this.am, breath = Math.sin(this.tm * 1.5), b1 = Math.sin(this.bob), b2 = Math.sin(this.bob * 2); this.ac = (this.ac || 0) + ((act ? 1 : 0) - (this.ac || 0)) * k(8); const pp = this.pump > 0 ? Math.sin(Math.min(1, Math.max(0, (this.info.bolt ? 0.7 : 0.62) - this.pump) * 3) * Math.PI) : 0, kn = Math.sin(this.kn * Math.PI), th = Math.sin(this.th * Math.PI);
    g.position.set(px + this.sw[0] * 0.5 + b1 * (0.009 + 0.014 * run) * this.am - kn * 0.14 - this.rl * 0.06 - this.side * 0.006, py + (e - 1) * 0.24 + (b2 * 0.5 - 0.5) * (0.007 + 0.009 * run) * this.am - this.sw[1] * 0.4 + this.rl * (this.info.pistol ? 0.06 : 0.085) - st.crouch * 0.004 - this.land - this.ac * 0.22 + th * 0.1 + breath * 0.0012 - this.jx * 0.25 - run * 0.018, pz + this.kick * 0.034 - kn * 0.12 - th * 0.16 - this.rl * 0.03 + run * 0.02);
    g.rotation.set(this.kick * 0.042 + (e - 1) * 0.8 - this.sw[1] * 1.1 + this.rl * 0.3 + pp * 0.05 - kn * 0.5 - th * 0.8 + breath * 0.0025 - this.land * 0.9 + this.jx * 0.9 - run * 0.1 + b2 * 0.012 * run, 0.045 + this.sw[0] * 1.3 + kn * 0.75 + run * 0.16 + this.rl * 0.1 + b1 * 0.02 * run, this.rl * (-0.4 + this.rk * 0.72) + this.sw[0] * 1.2 - pp * 0.07 + kn * 0.3 + b1 * (0.008 + 0.02 * run) * this.am - this.side * 0.045 + this.kick * (this.kr || 0) * 0.05 + run * 0.1, 'YXZ');
    if (!this.R) return; const I = this.info, L = this.Lh; this.R.position.set(0, I.c4 ? -0.01 : I.nade ? 0.004 : -0.018, I.c4 ? 0.02 : 0.02); this.R.rotation.set(I.knife ? 1.35 : 0.24, 0, 0); if (I.c4) this.R.position.set(0.085, -0.02, 0.02); if (I.knife) this.R.position.set(-0.004, 0.0, 0.035);
    if (I.l) { L.visible = true; let [x, y, z] = R ? R.hand : I.l; L.rotation.set(0, 0, 0); if (I.pistol) { const g = PISTOL[hasHands() ? 'baru' : 'lama']; L.quaternion.fromArray(g.q); x += g.o[0]; y += g.o[1]; z += g.o[2]; } if (I.bolt && this.pump > 0) { /* tangan kiri tetap */ } L.position.set(x, y, z); } else L.visible = false;
    moveGun(this.gun, R?.mag, R ? R.show : !I.shells, R ? R.slide : I.pistol || I.auto ? Math.min(1, this.kick) : pp, R ? R.bolt : pp); if (R?.right) { const q = R.rack, h = R.right, S = this.R; S.position.set(q * (h[0] + 0.012), -0.018 + q * (h[1] + 0.012), 0.02 + q * (h[2] + 0.028)); S.rotation.set(0.24 - q * 0.2, q * 0.35, -q * 0.5); } if (I.nade && this.th > 0 && this.th < 0.55) this.gun.visible = false; else this.gun.visible = true; if (I.bolt) { const q = Math.max(pp, R ? R.bolt : 0); this.R.position.x += q * 0.045; this.R.position.y += q * 0.075; this.R.position.z += q * 0.06; }
  }
  // posisi ujung laras di dunia (perkiraan untuk garis peluru)
  muzzle(out) { const cam = this.v.cam, m = this.info?.m || [0, 0, -0.5]; return out.set(0.1, -0.075, Math.min(-0.7, m[2] - 0.2)).applyQuaternion(cam.quaternion).add(cam.position); }
}
