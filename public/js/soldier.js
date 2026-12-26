// Prajurit: kerangka dan gerakan. Bentuknya di body.js. Langkah menapak, pegas badan, IK, dan tubuh jatuh.
import * as THREE from 'three';
import { makeGun, moveGun } from './guns.js';
import { Ragdoll } from './ragdoll.js';
import { reloadPose } from './reload.js';
import { bodyGeo, headGeo, ready, sculpt, FACES, BN, BI, AD, UA, FA, J, HI, headOwn } from './body.js';
import { WRIST, PISTOL } from './hands.js';
import { soldierMat, headMat, freeHead } from './skinmat.js';
import { hasFace, makeFace, pose } from './wajah.js';
import { hasBody, bodyMat, hasHelm } from './badan.js';
import { Mimic } from './mimic.js';
import { WEAPONS } from '/shared/weapons.js';
const PI = Math.PI, V = THREE.Vector3, Qt = THREE.Quaternion;
const PAR = { spine: 'hips', chest: 'spine', head: 'chest', armL: 'chest', foreL: 'armL', handL: 'foreL', armR: 'chest', foreR: 'armR', handR: 'foreR', thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR' };
// bentuk sedang disiapkan lebih dulu; bentuk paling rinci dan paling sederhana dicicil tiap bingkai
export function soldierGeo(team) { bodyGeo(team, 1); for (let i = 0; i < FACES; i++) headGeo(team, i, 1); }
export function soldierIdle(ms = 5) { const go = () => { if (!sculpt(ms)) requestAnimationFrame(go); }; go(); }
let made = 0; const cloth = () => (hasBody() ? bodyMat() : soldierMat());
const m3 = new THREE.Matrix4(), a = new V(), b = new V(), c = new V(), d = new V(), q0 = new Qt(), q1 = new Qt(), q2 = new Qt(), q3 = new Qt();
const basis = (x, pole, out) => { a.copy(x).normalize(); b.copy(pole).addScaledVector(a, -pole.dot(a)).normalize(); c.crossVectors(a, b); return out.setFromRotationMatrix(m3.makeBasis(a, b, c)); };

const sm = (x, a, b) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, cl = (x, a, b) => Math.max(a, Math.min(b, x)), wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x)), lp = (a, b, k) => a + (b - a) * k;
// pegas: nilai mengejar sasaran dengan bobot, boleh lewat sedikit lalu kembali
class Spring { constructor(w, z) { this.w = w; this.z = z; this.x = 0; this.v = 0; } to(g, dt) { let n = Math.max(1, Math.ceil(dt / 0.02)); const h = Math.min(dt / n, 0.025); while (n--) { this.v += (this.w * this.w * (g - this.x) - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; } }
const LEG = 0.832, SOLE = 0.09, FN = ['L', 'R'], RT = {};

export class Soldier {
  static world = null; // dunia tabrakan, untuk pijakan kaki dan tubuh jatuh
  static cam = null; // kamera, untuk memilih rincian menurut jarak
  static full = false; // true: langsung buat bentuk yang diminta, tanpa menunggu cicilan (perekam teaser, penampil model)
  static near = 7; // meter: lebih jauh dari ini bentuk sedang, lebih dari tiga kalinya bentuk sederhana
  constructor(scene, team, id) {
    this.face = id === undefined ? made++ % FACES : [...String(id)].reduce((a, q) => (a * 31 + q.charCodeAt(0)) >>> 0, 7) % FACES; this.far = Soldier.full ? 0 : 1;
    this.g = new THREE.Group(); this.team = team; const B = this.b = {}, list = []; for (const n of BN) { const o = (B[n] = new THREE.Bone()), p = PAR[n]; const j = J[n], pj = p ? J[p] : [0, 0, 0]; o.position.set(j[0] - pj[0], j[1] - pj[1], j[2] - pj[2]); if (p) B[p].add(o); list.push(o); }
    this.mesh = new THREE.SkinnedMesh(bodyGeo(team, this.far), cloth()); this.mesh.add(B.hips); this.mesh.bind(new THREE.Skeleton(list)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.g.add(this.mesh); this.head = new THREE.Mesh(headGeo(team, this.face, this.far), ((this.mim = new Mimic()), headOwn() ? headMat(this.face, this.mim) : bodyMat())); this.head.castShadow = this.head.receiveShadow = true; this.head.frustumCulled = false; B.head.add(this.head); this.skin(); scene.add(this.g);
    this.gunH = new THREE.Group(); this.g.add(this.gunH); this.w = null; this.phase = Math.random(); this.cr = 0; this.dead = 0; this.air = 0; this.kick = 0; this.gp = new V(); this.gq = new Qt(); this.inv = new THREE.Matrix4(); this.mq = new Qt();
    this.vx = this.vz = 0; this.rl = this.ac = this.low = 0; this.rT = -1; this.pump = 0; this.th = 0; this.sl = 0; this.dr = 1; this.hot = 9; this.landed = false;
    this.sLean = new Spring(9, 0.62); this.sRoll = new Spring(9, 0.6); this.sDip = new Spring(15, 0.55); this.hP = new Spring(15, 0.42); this.hR = new Spring(15, 0.42); this.hY = new Spring(14, 0.45); this.hH = new Spring(20, 0.4); this.sGy = new Spring(13, 0.6); this.sGx = new Spring(13, 0.6);
    this.f = [-1, 1].map((s, i) => ({ s, n: FN[i], o: i * 0.5, x: 0, y: 0, z: 0, yaw: 0, sw: false, w: 1, w0: 0, a: [0, 0, 0, 0], t: [0, 0, 0, 0], ray: 0, pit: 0, up: 0 }));
  }
  setTeam(t) { if (t === this.team) return; this.team = t; this.dress(); }
  dress() { this.mesh.geometry = bodyGeo(this.team, this.far); this.mesh.material = cloth(); this.head.geometry = headGeo(this.team, this.face, this.far); this.head.material.userData.look?.(this.face); this.skin(); }
  // wajah dari Blender, untuk jarak dekat dan sedang
  skin() { const m = this.far < 2 && hasFace() ? makeFace(this.face, this.fc) : null, on = !!m; if (on && !this.fc) { this.fc = m; this.fc.castShadow = this.head.castShadow; this.b.head.add(this.fc); } if (this.fc) this.fc.visible = on; if (on) pose(this.fc, this.mim); }
  // berbicara selama s detik
  say(s) { this.mim.say(s); }
  shadow(on) { this.mesh.castShadow = this.head.castShadow = on; if (this.fc) this.fc.castShadow = on; }
  lod(p) { const c = Soldier.cam; if (!c) return; const e = c.position, d = Math.hypot(p.x - e.x, p.y + 1 - e.y, p.z - e.z) * Math.tan(c.fov * PI / 360) / 0.75 / Soldier.near, m = this.far; const f = d > (m > 0 ? 0.93 : 1.07) ? d > (m > 1 ? 2.85 : 3.15) ? 2 : 1 : 0; if (f !== m && (Soldier.full || ready(this.face, f))) { this.far = f; this.dress(); } }
  setWeapon(w) { if (this.w === w) return; if (this.w) this.dr = 0; this.w = w; this.gunH.clear(); this.gun = makeGun(w); this.gunH.add(this.gun); this.rT = -1; this.pump = 0; }
  fire() { this.kick = 1; this.hot = 0; const I = this.gun?.userData || {}; this.hP.v += I.pistol ? 0.35 : 0.5; if (I.bolt) this.pump = 1; if (I.knife) this.sl = 1; }
  throwN() { this.th = 1; }
  // tersentak: d = arah peluru di dunia [x,z], j = kekuatan, bagian: 'head' | 'legs' | lainnya
  hit(d, j = 1, part) { if (this.dead) return; this.mim.hurt(j); const c = Math.cos(this.yaw || 0), s = Math.sin(this.yaw || 0), lx = d[0] * c - d[1] * s, lz = d[0] * s + d[1] * c, k = part === 'legs' ? 0.35 : 1; this.hP.v += lz * 6.6 * j * k; this.hR.v -= lx * 6.2 * j * k; this.hY.v += (Math.random() < 0.5 ? -1 : 1) * 4 * j * k; this.hH.v += (part === 'head' ? 13 : 4) * j * (lz >= 0 ? 1 : -1); this.sDip.v -= (part === 'legs' ? 2.4 : 1.1) * j; }
  // h: 1 | -1 (belakang | depan) atau { d:[x,y,z] arah, at:[x,y,z] titik kena, j: tenaga } atau { c:[x,y,z] pusat ledakan, j }
  die(h = 1) { this.dead = 0.0001; this.how = h; this.rag = null; }
  revive() { this.gunH.visible = true; this.dead = 0; this.rag = null; this.px = undefined; this.sDip.x = this.sDip.v = this.hP.x = this.hP.v = this.hR.x = this.hR.v = this.hY.x = this.hY.v = this.hH.x = this.hH.v = 0; for (const n of BN) { const j = J[n], p = PAR[n]; if (n !== 'hips') this.b[n].position.set(j[0] - J[p][0], j[1] - J[p][1], j[2] - J[p][2]); } }
  // p: {x,y,z,yaw,pitch,crouch,vx,vz,ground,reload,act}
  update(p, dt, t) {
    this.lod(p);
    if (this.dead) { if (!this.rag) { this.live(p, 0.0005, t); this.fall(p); } this.dead += dt; if (!this.rag.asleep || this.dead - dt < 0.2) { this.rag.step(dt); this.limp(); if (this.far < 2) this.mim.limp(dt); if (this.fc?.visible) pose(this.fc, this.mim); } return; }
    this.live(p, dt, t); if (this.fc?.visible) pose(this.fc, this.mim);
  }
  ground(x, y, z) { const w = Soldier.world; if (!w) return y; const h = w.ray(x, y + 0.6, z, 0, -1, 0, 1.5); if (!h || h.t < 0.02) return y; return y + 0.6 - h.t; }
  home(f, p, yaw, mv, run, out) { // posisi telapak saat badan tepat di atasnya
    const cr = this.cr, x = f.s * lp(lp(0.112 + 0.04 * cr, 0.1 + 0.05 * cr, mv), 0.075, run), z = (1 - mv) * (f.s < 0 ? -0.055 - 0.175 * cr : 0.055 + 0.215 * cr) - 0.01, c = Math.cos(yaw), s = Math.sin(yaw); out[0] = p.x + x * c + z * s; out[2] = p.z - x * s + z * c; out[3] = yaw + (1 - mv) * (f.s < 0 ? 0.12 : -0.2 - 0.25 * cr); return out;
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
    const drop = cl(Math.min(this.f[0].y, this.f[1].y) - this.y, -0.22, 0) * 0.45; let H = 0.958 + drop - 0.4 * cr + bob - 0.02 * run + dip - 0.03 * this.air + 0.003 * br; const hx = -sway * 0.028 * (1 - run * 0.5) + 0.02 * (1 - mv) * cr, hz = 0.02 + 0.12 * cr - (0.02 + 0.03 * run) * Math.max(0, fw) * mv, cb = Math.cos(ly), sb = Math.sin(ly);
    // telapak dalam ruang badan; pinggul turun secukupnya supaya kaki yang menapak sampai
    const inA = this.air; for (const f of F) { const dx = f.x - p.x, dz = f.z - p.z; let x = dx * cs - dz * sn, z = dx * sn + dz * cs, y = f.y - this.y + SOLE + f.lift + f.up; if (inA > 0.01) { const tk = f.s < 0 ? 0.3 : 0.16; const qx = f.s * 0.11, qz = f.s < 0 ? -0.16 : 0.2; x = lp(x, qx * cb + qz * sb + lx * 0.02, inA); z = lp(z, -qx * sb + qz * cb + lz * 0.02, inA); y = lp(y, SOLE + tk, inA); } f.lx = x; f.ly = y; f.lz = z; if (!f.sw && inA < 0.3) { const jx = hx + f.s * 0.105 * cb, jz = hz - f.s * 0.105 * sb, d2 = Math.min(0.5, (x - jx) ** 2 + (z - jz) ** 2), top = y + Math.sqrt(LEG * LEG - d2) + 0.035; if (H > top) H = Math.max(top, H - 0.24); } }
    B.hips.position.set(hx, H, hz); const pit = p.pitch, M = this.mim; if (this.far < 2 || M.talk) M.update(dt, { id: this.face, hot: this.hot, run: run * mv, busy: p.reload || p.act }); this.rot('hips', -lean * 0.3 + hp * 0.25, ly + tw, sway * 0.04 * (1 - run * 0.4) + roll * 0.5 + hr * 0.3);
    this.rot('spine', -lean * 0.4 + pit * 0.2 + hp * 0.45, -ly * 0.55 - tw * 0.9 + hy * 0.4, -sway * 0.03 + roll * 0.4 + hr * 0.4); this.rot('chest', -lean * 0.3 + pit * 0.3 + hp * 0.4 + 0.008 * br, -ly * 0.45 - tw * 0.5 - 0.28 + hy * 0.6, roll * 0.2 + hr * 0.3 + 0.012 * Math.sin(t * 1.1)); this.rot('head', lean * 0.95 + pit * 0.5 - hp * 0.7 + hh + M.pitch, 0.28 + tw * 0.4 - hy * 0.5 + M.yaw, -0.06 - roll * 0.8 - hr * 0.5 + M.roll);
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
    const G = (o) => new V(o[0], o[1], o[2]).applyQuaternion(this.gunH.quaternion).add(pv), W3 = (n, o, r, v) => { r.premultiply(this.gunH.quaternion); return v.set(...WRIST[n]).applyQuaternion(r).add(G(o)); };
    // tangan dipasang tepat di gagang dan pelindung laras, lengan menyusul ke pergelangannya
    const qr = q2.setFromEuler(e.set(I.knife ? 1.35 : 0.24, 0, 0)), or = I.c4 ? [0.085, -0.02, 0.02] : I.knife ? [-0.004, 0, 0.035] : [0, I.nade ? 0.004 : -0.018, 0.02]; if (R?.right) { const q = R.rack, h = R.right; or[0] = q * (h[0] + 0.012); or[1] = -0.018 + q * (h[1] + 0.012); or[2] = 0.02 + q * (h[2] + 0.028); qr.setFromEuler(e.set(0.24 - q * 0.2, q * 0.35, -q * 0.5)); } const bk = R ? R.bolt : pp; if (I.bolt && bk) { or[0] += 0.045 * bk; or[1] += 0.075 * bk; or[2] += 0.06 * bk; }
    this.arm('R', W3('R', or, qr, new V()), new V(0.75, -0.9 + this.th * 0.6, 0.35), qr.multiply(HI.R));
    if (R || I.l) { const ql = q3.identity(), ol = R ? [...R.hand] : [...I.l]; if (I.pistol) { const g = PISTOL[hasHelm() ? 'baru' : 'lama']; ql.fromArray(g.q); for (let i = 0; i < 3; i++) ol[i] += g.o[i]; } this.arm('L', W3('L', ol, ql, new V()), new V(-0.65, -1, 0.1), ql.multiply(HI.L)); } else this.arm('L', new V(-0.2 - sway * 0.04, eh - 0.42, -0.2 + sway * 0.14), new V(-0.65, -1, 0.1));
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
      const S = P(3 + i), E = P(5 + i), H = P(7 + i), Ar = new V(s * AD[0], AD[1], 0), Bk = new V(0, 0, 1), pole = (dir, right, sg, add) => new V().crossVectors(sg > 0 ? right : dir, sg > 0 ? dir : right).normalize().addScaledVector(add, 0.25); let dv = E.clone().sub(S); this.aim('arm' + n, Ar, Bk, dv, pole(dv, rs, -1, fw.clone().negate())); put('arm' + n); dv = H.clone().sub(E); this.aim('fore' + n, Ar, Bk, dv, pole(dv, rs, -1, fw.clone().negate())); put('fore' + n); B['hand' + n].quaternion.identity(); put('hand' + n);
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
  // q: arah tangan; tanpa q tangan mengikuti lengan
  arm(n, T, pole, q) { const s = n === 'L' ? -1 : 1, S = this.world('arm' + n, new V()), K = this.solve(S, T, pole, UA, FA), r = new V(s * AD[0], AD[1], 0), rp = new V(0, 0, 1); this.aim('arm' + n, r, rp, K.clone().sub(S), pole); this.aim('fore' + n, r, rp, T.clone().sub(K), pole); if (q) this.setQ('hand' + n, q); else this.b['hand' + n].quaternion.identity(); }
  muzzle(out) { const m = this.gun?.userData.m || [0, 0, -0.5]; this.g.updateMatrixWorld(true); return out.set(...m).applyMatrix4(this.gunH.matrixWorld); }
  remove(scene) { scene.remove(this.g); if (this.mim && this.head.material.userData.bind) freeHead(this.head.material); this.mim = null; this.mesh.skeleton.dispose(); }
}
const Bz = new V(0, 0, 1);
