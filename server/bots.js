// Otak bot: persepsi → bidik → gerak, dengan peran per tim.
import { BTN, eyeY } from '../shared/physics.js';
import { WEAPONS, recoil } from '../shared/weapons.js';
import { RD } from '../shared/radio.js';
import { lintasan } from '../shared/tembus.js';

export const BOT_NAMES = ['Asep', 'Ujang', 'Dadang', 'Cecep', 'Entis', 'Kabayan', 'Jajang', 'Tatang', 'Deden', 'Nyi Iteung', 'Euis', 'Neng Geulis', 'Otong', 'Usep', 'Wawan', 'Yayat', 'Maman', 'Iis', 'Odah', 'Bi Imas', 'Agus', 'Dudung'];
const LV = [ // mudah, normal, sulit
  { react: [0.5, 0.9], err: 0.07, turn: 5, fov: 0.45, burst: [2, 5], head: 0.08, settle: 0.8 },
  { react: [0.28, 0.55], err: 0.042, turn: 8, fov: 0.3, burst: [3, 8], head: 0.22, settle: 1.4 },
  { react: [0.14, 0.3], err: 0.022, turn: 13, fov: 0.15, burst: [4, 12], head: 0.45, settle: 2.4 },
];
const R = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

export class Bot {
  constructor(room, p) { this.r = room; this.p = p; this.reset(); }
  reset() { this.kejar = 0; this.path = null; this.goal = null; this.tgt = null; this.seen = 0; this.next = 0; this.last = null; this.stuck = 0; this.sx = 0; this.sz = 0; this.stT = 0; this.burst = 0; this.pause = 0; this.blind = 0; this.strafe = 1; this.stTime = 0; this.look = null; this.lookT = 0; this.wait = 0; this.ex = this.ey = 0; this.ne = 0; this.hold = 0; this.bought = false; this.way = []; this.naded = false; this.order = this.loot = null; this.lootN = 0; this.skip = new Set(); this.reply = 0; }
  get lv() { return LV[this.r.level]; }
  newRound(plan) {
    this.reset(); const p = this.p; this.plan = plan;
    if (p.team === 'red') { this.site = Math.random() < 0.85 ? plan : plan === 'A' ? 'B' : 'A'; this.way = pick(this.r.map.ROUTES[this.site]).map((w) => [w[0] + R(-1, 1), w[1], w[2] + R(-1, 1)]); this.delay = R(0, 2.5); } else {
      const mates = this.r.team('blue'), i = mates.indexOf(p); this.site = ['A', 'B', 'A', 'B', 'M'][i % 5]; this.spot = pick(this.r.map.HOLDS[this.site]); this.delay = R(0, 0.8);
    }
    setImmediate(() => this.shop());
  }
  shop() {
    const p = this.p, r = this.r; if (this.bought || !p.alive || r.mode !== 'bomb') return; this.bought = true;
    const has = p.inv[1], m = () => p.money;
    if (r.round === 1 || r.round === 8) { if (Math.random() < 0.6) r.buy(p, 'armor'); else if (Math.random() < 0.5) r.buy(p, 'g2e'); return; }
    const rifle = p.team === 'red' ? 'ss1' : 'ss2';
    if (!has) { if (m() >= 5800 && Math.random() < 0.3) r.buy(p, 'spr3'); else if (m() >= WEAPONS[rifle].price + 650) r.buy(p, rifle); else if (m() >= 2200) r.buy(p, Math.random() < 0.7 ? 'pm3' : 'sg1'); }
    if (m() >= 1000) r.buy(p, 'helmet'); else if (m() >= 650) r.buy(p, 'armor');
    if (p.team === 'blue' && m() >= 400) r.buy(p, 'kit'); if (m() >= 300) r.buy(p, 'he'); if (m() >= 300 && Math.random() < 0.5) r.buy(p, 'smoke'); if (m() >= 200 && Math.random() < 0.6) r.buy(p, 'flash');
  }
  onPlant() { this.path = null; this.goal = null; this.way = []; this.hold = 0; this.delay = 0; }
  hurt(by) { if (this.blind > this.r.time) return; if (!this.tgt) { this.last = { x: by.s.x, y: by.s.y, z: by.s.z, t: this.r.time }; this.look = null; } }
  sees(e) {
    const s = this.p.s, y = eyeY(s), q = e.s, dx = q.x - s.x, dz = q.z - s.z, d = Math.hypot(dx, dz, q.y - s.y); if (d > 95) return 0;
    const f = -Math.sin(this.p.yaw) * dx - Math.cos(this.p.yaw) * dz; if (e !== this.tgt && f / (Math.hypot(dx, dz) || 1) < this.lv.fov && d > 2.5) return 0;
    const h = q.y + 1.6 * (1 - 0.29 * q.crouch), c = q.y + 1.1 * (1 - 0.29 * q.crouch);
    if (this.r.smokeBlocks(s.x, y, s.z, q.x, c, q.z)) return 0;
    return this.r.world.los(s.x, y, s.z, q.x, c, q.z) ? 2 : this.r.world.los(s.x, y, s.z, q.x, h, q.z) ? 1 : 0;
  }
  hears() { // musuh yang baru menembak / berlari dekat
    const s = this.p.s, t = this.r.time; let b = null, bd = 1e9;
    for (const e of this.r.players.values()) if (e.alive && e.team !== this.p.team) { const d = Math.hypot(e.s.x - s.x, (e.s.y - s.y) * 2, e.s.z - s.z), loud = t - e.lastShot < 0.6 ? 45 : Math.hypot(e.s.vx, e.s.vz) > 3.6 ? 11 : 0; if (d < loud && d < bd) { bd = d; b = e; } }
    return b;
  }
  think(dt) {
    const { r, p } = this, s = p.s, t = r.time, lv = this.lv; let btn = 0;
    if (this.reply && t > this.reply) { this.reply = 0; r.radio(p, RD.OK); }
    if (r.phase === 'freeze') { r.drive(p, 0, dt); return; }
    if (this.delay > 0) this.delay -= dt;
    // persepsi
    if (t >= this.next) {
      this.next = t + 0.1 + Math.random() * 0.05; const blind = this.blind > t; let best = null, bs = 1e9, vis = 0;
      if (!blind) for (const e of r.players.values()) if (e.alive && e.team !== p.team && e.prot < t) { const v = this.sees(e); if (v) { let d = Math.hypot(e.s.x - s.x, e.s.z - s.z); if (e === this.tgt) d *= 0.6; if (d < bs) { bs = d; best = e; vis = v; } } }
      if (best) { if (best !== this.tgt) { this.tgt = best; this.callout(t); const near = this.last && t - this.last.t < 3; this.react = t + R(...lv.react) * (near ? 0.55 : !this.path && p.team === 'blue' ? 0.7 : 1) + Math.min(0.25, bs * 0.004); this.aimHead = Math.random() < lv.head; this.acq = t; this.burst = Math.round(R(...lv.burst)); } this.vis = vis; this.last = { x: best.s.x, y: best.s.y, z: best.s.z, t }; } else { if (this.tgt) this.tgt = null; const h = this.hears(); if (h && (!this.last || t - this.last.t > 0.8)) this.last = { x: h.s.x + R(-1, 1), y: h.s.y, z: h.s.z + R(-1, 1), t, snd: 1 }; }
    }
    const w = WEAPONS[p.w], am = p.ammo[p.w];
    if (this.tgt && !this.tgt.alive) { this.tgt = null; this.last = null; this.pause = t + 0.3; }
    const urgent = r.phase === 'planted' && p.team === 'blue' && r.until - t < 14;
    let wantYaw = null, wantPitch = 0, mx = 0, mz = 0, fire = false;
    if (this.tgt) {
      const e = this.tgt.s, d = Math.hypot(e.x - s.x, e.z - s.z), k = 1 - 0.29 * e.crouch;
      if (t > this.ne) { this.ne = t + R(0.12, 0.3); const settle = Math.max(0.35, 1.3 - (t - this.acq) * lv.settle * 0.5), m = lv.err * settle * (1 + Math.hypot(e.vx, e.vz) * 0.12); this.ex = (Math.random() - 0.5) * 2 * m; this.ey = (Math.random() - 0.5) * 1.3 * m; }
      const ty = e.y + (this.aimHead || this.vis === 1 ? 1.6 : 1.15) * k, bi = Math.floor(Math.max(0, p.burst - Math.max(0, t - p.lastShot - (w.rate || 0) * 1.25) * 16)), rc = w.rise ? recoil(w, bi) : [0, 0], comp = r.level === 0 ? 0.4 : r.level === 1 ? 0.75 : 0.95;
      wantYaw = Math.atan2(-(e.x - s.x), -(e.z - s.z)) + this.ex - rc[0] * comp; wantPitch = Math.atan2(ty - eyeY(s), d) + this.ey - rc[1] * comp;
      const off = Math.hypot(wrap(wantYaw - p.yaw), wantPitch - p.pitch), tol = Math.max(0.018, Math.min(0.2, 0.42 / Math.max(1, d)));
      if (w.type === 'melee' && p.best() !== 'knife') r.setWeapon(p, p.best());
      if (w.scope && d > 12 && !p.reloadAt) btn |= BTN.SCOPE;
      if (am && am[0] === 0 && p.w === p.inv[1] && p.inv[2] && d < 18 && p.ammo[p.inv[2]][0] > 0) r.setWeapon(p, p.inv[2]);
      if (t > this.react && off < tol && t > this.pause && !p.reloadAt && (w.type !== 'melee' || d < 1.9)) fire = true;
      // gerak tempur
      if (t > this.stTime) { this.stTime = t + R(0.35, 1); this.strafe = d < 6 || Math.random() < 0.65 ? (Math.random() < 0.5 ? -1 : 1) : 0; this.duck = d > 14 && Math.random() < 0.25; }
      const still = d > 9 && w.type !== 'melee' && w.type !== 'smg' && w.type !== 'shotgun' && t > this.react - 0.1; const nx = (e.x - s.x) / (d || 1), nz = (e.z - s.z) / (d || 1);
      if (!still) { mx = -nz * this.strafe; mz = nx * this.strafe; if (w.type === 'shotgun' && d > 7) { mx += nx * 1.4; mz += nz * 1.4; } }
      if (w.type === 'melee') { // tinggal sangkur: kejar lewat jalan yang bisa dilalui, lalu terjang
        if (d > 3.5 || Math.abs(e.y - s.y) > 1) { if (t > this.kejar) { this.kejar = t + 0.7; this.goTo(e.x, e.y, e.z, 0); } const m = this.follow(t, dt); if (m) { mx = m[0]; mz = m[1]; if (m[2]) btn |= BTN.JUMP; } else { mx = nx; mz = nz; } } else { mx = nx; mz = nz; }
      }
      if (this.duck && still) btn |= BTN.DUCK;
      if (urgent && r.bomb.st === 'planted') { mx = mz = 0; }
    } else {
      if (this.objective(t, dt)) btn |= BTN.USE;
      const m = this.follow(t, dt); if (m) { mx = m[0]; mz = m[1]; if (m[2]) btn |= BTN.JUMP; }
      if (this.last && t - this.last.t < (this.last.snd ? 2 : 4)) { wantYaw = Math.atan2(-(this.last.x - s.x), -(this.last.z - s.z)); wantPitch = Math.atan2(this.last.y + 1.3 - eyeY(s), Math.hypot(this.last.x - s.x, this.last.z - s.z)); if (!this.last.snd && !this.naded && t - this.last.t > 0.6) this.tryNade(t); } else if (mx || mz) { const q = this.path && this.path[Math.min(this.pi + 1, this.path.length - 1)]; const ax = q ? q[0] - s.x : mx, az = q ? q[2] - s.z : mz; if (Math.hypot(ax, az) > 0.4) wantYaw = Math.atan2(-ax, -az); wantPitch = q ? Math.max(-0.35, Math.min(0.35, Math.atan2(q[1] - s.y, Math.hypot(ax, az) + 1))) : 0; } else { if (t > this.lookT) { this.lookT = t + R(1.6, 4); let bd = 0; const y = eyeY(s); for (let i = 0; i < 10; i++) { const a = Math.random() * 6.283, h = this.r.world.ray(s.x, y, s.z, -Math.sin(a), 0, -Math.cos(a), 45), d = (h ? h.t : 45) * R(0.6, 1); if (d > bd) { bd = d; this.look = a; } } } wantYaw = this.look; }
      if (am && !p.reloadAt && t - p.lastShot > 1.6 && am[0] < w.mag * 0.55 && am[1] > 0) r.reload(p);
      if (t - p.lastShot > 2 && p.w !== p.best() && !p.act && w.type !== 'nade') r.setWeapon(p, p.best());
    }
    // bot sulit: lawan baru saja berlindung di balik bahan tipis → tetap tembak ke sana
    const l = this.last; if (!this.tgt && r.level === 2 && l && !l.snd && t - l.t < 0.8 && t > this.react && w.pen > 0.5 && !p.reloadAt && this.blind < t && this.tembus(w, l)) fire = true;
    // putar kepala dengan kecepatan terbatas
    if (wantYaw !== null && this.blind < t) { const dy = wrap(wantYaw - p.yaw), dp = wantPitch - p.pitch, sp = this.tgt ? lv.turn : 6, k = Math.min(1, sp * dt), mxs = (this.tgt ? lv.turn : 5) * dt; p.yaw = wrap(p.yaw + Math.max(-mxs, Math.min(mxs, dy * k * 1.6))); p.pitch += Math.max(-mxs, Math.min(mxs, dp * k * 1.6)); }
    // jaga jarak antar kawan
    if (mx || mz) for (const q of r.players.values()) if (q !== p && q.alive && q.team === p.team) { const dx = s.x - q.s.x, dz = s.z - q.s.z, d = Math.hypot(dx, dz); if (d < 1 && Math.abs(q.s.y - s.y) < 1 && d > 0.01) { mx += dx / d * 0.5; mz += dz / d * 0.5; } }
    const ml = Math.hypot(mx, mz);
    if (ml > 0.05) { mx /= ml; mz /= ml; const c = Math.cos(p.yaw), n = Math.sin(p.yaw), f = -mx * n - mz * c, rt = mx * c - mz * n; if (f > 0.38) btn |= BTN.F; if (f < -0.38) btn |= BTN.B; if (rt > 0.38) btn |= BTN.R; if (rt < -0.38) btn |= BTN.L; }
    r.drive(p, btn, dt); if (!p.alive) return;
    if (fire) { const am2 = p.ammo[p.w]; if (am2 && am2[0] === 0) r.reload(p); else if (r.fire(p)) { if (--this.burst <= 0) { this.burst = Math.round(R(...lv.burst)); this.pause = t + (w.semi ? R(0.1, 0.35) : R(0.2, 0.55)); } else if (w.semi) this.pause = t + R(0.03, 0.14); } }
  }
  tembus(w, l) {
    const p = this.p, s = p.s, y = eyeY(s), dx = l.x - s.x, dy = l.y + 1.2 - y, dz = l.z - s.z, D = Math.hypot(dx, dy, dz) || 1; if (Math.abs(wrap(Math.atan2(-dx, -dz) - p.yaw)) > 0.06) return false;
    return lintasan(this.r.world, w, [s.x, y, s.z], [dx / D, dy / D, dz / D], D + 1).some((g) => g.a > 0 && g.a < D && g.b >= D - 0.4 && g.k > 0.35);
  }
  // laporkan musuh lewat radio, secukupnya, dan hanya bila ada manusia di tim
  callout(t) { const r = this.r, k = this.p.team; r.spotted ||= {}; if (t - (r.spotted[k] ?? -99) < 14 || !r.team(k).some((q) => !q.bot)) return; r.spotted[k] = t; r.radio(this.p, RD.ENEMY); }
  // perintah radio dari manusia; true bila dituruti
  command(i, who) {
    if (this.r.bomb.st === 'planted') return false; const s = who.s;
    if (i === RD.GO) { if (this.p.team !== 'red') return false; this.delay = 0; this.way = []; this.path = null; this.order = null; return true; }
    if (this.p.inv[5]) return false; this.order = { who, at: i === RD.FOLLOW ? null : [s.x, s.y, s.z], until: this.r.time + (i === RD.HELP ? 12 : 18) }; this.path = this.goal = null; this.loot = null; this.delay = 0; return true;
  }
  // true selama bot sedang menuruti perintah atau menuju senjata yang lebih baik
  errand(t) {
    const r = this.r, p = this.p, o = this.order, far = (q) => !this.goal || Math.hypot(this.goal[0] - q[0], this.goal[2] - q[2]) > 3;
    if (o) { const q = o.at || [o.who.s.x, o.who.s.y, o.who.s.z]; if (t > o.until || !o.who.alive || o.who.team !== p.team || p.inv[5] || r.bomb.st === 'planted') { this.order = null; this.path = null; } else { if (this.near(q, 3)) this.path = null; else if ((!this.path || far(q)) && !this.goTo(...q)) this.order = null; return true; } }
    const busy = r.bomb.st === 'planted' && p.team === 'blue', worth = (w) => (w ? WEAPONS[w].price : 0);
    if (this.loot) { const d = this.loot; if (busy || !r.drops.includes(d) || t > this.lootT) { this.skip.add(d.id); this.loot = null; this.path = null; } else if (this.near([d.x, d.y, d.z], 1.1)) { if (p.inv[WEAPONS[d.w].slot] !== d.w) r.pick(p, d); this.skip.add(d.id); this.loot = null; this.path = null; } else if (this.path || this.goTo(d.x, d.y, d.z, 0)) return true; else { this.skip.add(d.id); this.loot = null; } }
    if (t > this.lootN && !busy) { this.lootN = t + 0.8; for (const d of r.drops) if (!this.skip.has(d.id) && WEAPONS[d.w].slot === 1 && worth(d.w) > worth(p.inv[1]) + 900 && d.am[0] + d.am[1] > 10 && Math.hypot(d.x - p.s.x, d.z - p.s.z) < 11 && Math.abs(d.y - p.s.y) < 1.4) { this.loot = d; this.lootT = t + 7; this.path = null; return this.goTo(d.x, d.y, d.z, 0); } }
    return false;
  }
  tryNade(t) {
    const p = this.p, s = p.s, l = this.last, d = Math.hypot(l.x - s.x, l.z - s.z); this.naded = true; if (d < 9 || d > 26 || Math.random() < 0.4) return; const n = p.inv[4].find((x) => x === 'he' || x === 'flash'); if (!n) return;
    const yaw = Math.atan2(-(l.x - s.x), -(l.z - s.z)), sol = 0.5 * Math.asin(Math.min(1, 15 * d / 400)) + Math.atan2(l.y - s.y, d); this.r.setWeapon(p, n); p.nextFire = 0; this.r.fire(p, { y: yaw, p: sol }); this.r.setWeapon(p, p.best());
  }
  goTo(x, y, z, noise = Math.random()) { this.goal = [x, y, z]; this.path = this.r.nav.path(this.p.s.x, this.p.s.y, this.p.s.z, x, y, z, noise); this.pi = 1; this.stT = this.r.time; if (!this.path) this.goal = null; return !!this.path; }
  near(q, d = 1.2) { const s = this.p.s; return Math.hypot(s.x - q[0], s.z - q[2]) < d && Math.abs(s.y - q[1]) < 1.4; }
  // menentukan tujuan; true → tahan tombol USE (tanam/jinakkan)
  objective(t) {
    const r = this.r, p = this.p, b = r.bomb; if (this.delay > 0) return false;
    if (r.mode === 'dm' || r.gg) { if (!this.path) { const l = this.last && t - this.last.t < 8 ? [this.last.x, this.last.y, this.last.z] : pick(r.map.DM_SPAWNS); this.goTo(...l); } return false; }
    if (r.phase !== 'live' && r.phase !== 'planted') return false;
    if (this.errand(t)) return false;
    if (p.team === 'red') {
      if (b.st === 'dropped') { let c = null, cd = 1e9; for (const q of r.alive('red')) if (q.bot) { const d = Math.hypot(q.s.x - b.x, q.s.z - b.z); if (d < cd) { cd = d; c = q; } } if (c === p) { if (!this.goal || Math.hypot(this.goal[0] - b.x, this.goal[2] - b.z) > 0.6) this.goTo(b.x, b.y, b.z); return false; } }
      if (b.st === 'planted') { if (!this.path && !this.hold) { this.hold = 1; const a = R(0, 6.28), d = R(3, 9); this.goTo(b.x + Math.cos(a) * d, b.y, b.z + Math.sin(a) * d); } return false; }
      if (this.way.length) { if (this.near(this.way[0], 2.2)) { this.way.shift(); this.path = null; } else if (!this.path) if (!this.goTo(...this.way[0])) this.way.shift(); return false; }
      const c = r.map.SITES[this.site].c;
      if (p.inv[5]) { if (this.near(c, 1.3)) { this.path = null; return true; } if (!this.path) this.goTo(...c); return false; }
      if (!this.path && t > this.wait) { this.wait = t + R(5, 10); if (b.st === 'carried' && r.until - t < 55) this.site = r.players.get(b.by)?.bot?.site || this.site; this.goTo(...pick([...this.r.map.HOLDS[this.site], c])); } return false;
    }
    if (b.st === 'planted') {
      const q = [b.x, b.y, b.z]; let c = null, cd = 1e9; for (const m of r.alive('blue')) if (m.bot) { const d = Math.hypot(m.s.x - b.x, m.s.z - b.z) - (m.act ? 50 : 0) - (m.kit ? 4 : 0); if (d < cd) { cd = d; c = m; } }
      if (c === p) { if (this.near(q, 1.3)) { this.path = null; return true; } if (!this.path) this.goTo(...q); } else if (!this.path && t > this.wait) { this.wait = t + R(3, 7); const a = R(0, 6.28); this.goTo(b.x + Math.cos(a) * 4, b.y, b.z + Math.sin(a) * 4); } return false;
    }
    if (!this.path) { if (!this.near(this.spot, 1.6)) { if (!this.goTo(...this.spot)) this.spot = pick(this.r.map.HOLDS[this.site]); this.wait = t + R(14, 30); } else if (t > this.wait) { this.wait = t + R(10, 24); // rotasi ke suara / posisi lain
      const foes = r.alive('red'); let near = null; for (const e of foes) if (t - e.lastShot < 3) near = e; if (near) { const S = r.map.SITES, D = (k) => Math.hypot(near.s.x - S[k].c[0], near.s.z - S[k].c[2]); this.site = D('A') < D('B') ? 'A' : 'B'; } this.spot = pick(this.r.map.HOLDS[this.site]); } }
    return false;
  }
  follow(t) {
    if (!this.path) return null; const s = this.p.s; let q = this.path[this.pi]; if (!q) { this.path = null; return null; }
    let dx = q[0] - s.x, dz = q[2] - s.z, d = Math.hypot(dx, dz);
    while (d < 0.45) { if (++this.pi >= this.path.length) { this.path = null; return null; } q = this.path[this.pi]; dx = q[0] - s.x; dz = q[2] - s.z; d = Math.hypot(dx, dz); }
    let jump = false; if (t - this.stT > 0.7) { if (Math.hypot(s.x - this.sx, s.z - this.sz) < 0.35) { this.stuck++; jump = true; if (this.stuck > 2) { this.stuck = 0; const g = this.goal; this.path = null; if (g) this.goTo(...g); return null; } } else this.stuck = 0; this.stT = t; this.sx = s.x; this.sz = s.z; }
    return [dx / d, dz / d, jump];
  }
}
