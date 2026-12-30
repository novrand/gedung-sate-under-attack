// Satu ruang permainan: simulasi otoritatif, aturan ronde, ekonomi, bom, granat.
import { randomUUID } from 'node:crypto';
import { World, move, newState, eyeY, hitPlayer, BTN, PH } from '../shared/physics.js';
import { WEAPONS, WLIST, WINDEX, NADES, GEAR, shotDirs, inaccuracy, dirFrom } from '../shared/weapons.js';
import { lintasan } from '../shared/tembus.js';
import { MAPS, mapId, siteAt } from '../shared/maps/index.js';
import { TINGKAT, modeId } from '../shared/mode.js';
import { RADIO, RD } from '../shared/radio.js';
import { Nav } from './nav.js';
import { Pandangan, kasar, DENGAR } from './pandangan.js';
import { Bot, BOT_NAMES } from './bots.js';
import { Sasaran } from './sasaran.js';

// dunia tabrakan dan grid jalan bot, sekali per peta
const ENV = Object.fromEntries(Object.entries(MAPS).map(([k, map]) => { const world = new World(map.boxes); return [k, { map, world, nav: new Nav(world, map.NAV), mata: new Pandangan(map.boxes) }]; }));

const T = { freeze: 8, live: 115, bomb: 40, end: 5, half: 8, over: 14, plant: 3.2, defuse: 7, defuseKit: 4, respawn: 3 };
const WIN_ROUNDS = 8, HALF = 7, DM_GOAL = 60, DM_TIME = 600, GG_TIME = 900, MAX_MONEY = 16000, TEAM_SIZE = 5;
const VOTE = 20, VOTE_JEDA = 60, USIR = 600; // lama voting, jeda antar usulan yang gagal, lama dilarang masuk lagi (dtk)
const UJI = 30; // lama uji di tempat latihan (dtk)
const MULTI = 7, DROP_MAX = 24, DROP_DM = 12; // jeda kill beruntun (dtk), batas senjata di lantai, umur senjata di deathmatch
const other = (t) => (t === 'red' ? 'blue' : 'red');
let NEXT = 1;

class Player {
  constructor(name, team, bot) {
    this.id = NEXT++; this.name = name; this.team = team; this.bot = bot; this.ws = null;
    this.s = newState(); this.yaw = 0; this.pitch = 0; this.btn = 0; this.ack = 0; this.budget = 0.3;
    this.k = this.d = this.a = this.mvp = 0; this.lv = 0; this.lvAt = 0; this.money = 800; this.alive = false; this.hp = 0; // lv: tingkat Gun Game
    this.ping = 0; this.hist = []; this.key = ''; this.away = 0; this.lat = [0, 0, 0, 0]; this.uji = null; this.lihat = new Map(); this.gugur = -99; this.lang = 0; this.cid = ''; this.ip = ''; this.voteAt = 0; this.strip(); // key: kunci rahasia untuk kembali; away: batas waktu menunggu pemain yang terputus
  }
  strip() { this.inv = { 1: null, 2: 'g2', 3: 'knife', 4: [], 5: false }; this.ammo = { g2: [15, 60] }; this.armor = 0; this.helmet = false; this.kit = false; this.w = 'g2'; this.reloadAt = 0; this.nextFire = 0; this.burst = 0; this.lastShot = 0; this.drawAt = 0; }
  has(w) { return w === 'knife' || this.inv[1] === w || this.inv[2] === w || this.inv[4].includes(w) || (w === 'c4' && this.inv[5]); }
  best() { return this.inv[1] || this.inv[2] || 'knife'; }
}

export class Room {
  constructor(id, opts, onEmpty) {
    this.id = id; this.mode = modeId(opts.mode); this.gg = this.mode === 'gg'; this.free = this.mode !== 'bomb'; this.range = this.mode === 'latih'; // free: muncul lagi sendiri dan belanja gratis; range: tempat latihan
    this.level = Math.max(0, Math.min(2, opts.level ?? 1)); this.fill = opts.bots !== false; this.onEmpty = onEmpty; this.mapId = mapId(opts.map); Object.assign(this, ENV[this.mapId]); this.live = this.map.LIVE || T.live;
    this.players = new Map(); this.ev = []; this.nades = []; this.smokes = []; this.drops = []; this.dropsNew = false; this.time = 0; this.nid = 1;
    this.score = { red: 0, blue: 0 }; this.loss = { red: 0, blue: 0 }; this.round = 0; this.swapped = false;
    this.bomb = { st: 'none' }; this.phase = 'warmup'; this.until = 0; this.dirty = true; this.tick = 0;
    this.last = performance.now(); this.fail = 0; this.timer = setInterval(() => this.step(), 15); // Windows membulatkan jeda ke kelipatan 15,6 ms: 16 jadi 31, 15 jadi 16
    if (this.range) for (const d of this.map.LATIHAN.T) { const p = new Player(d.n, 'red', null); p.bot = new Sasaran(this, p, d); this.players.set(p.id, p); }
    this.vote = null; this.usir = [];
    this.balanceBots(); this.startMatch();
  }
  close() { clearInterval(this.timer); }
  // error di satu ruang tidak boleh mematikan ruang lain; ruang yang terus gagal ditutup
  step() {
    try { this.loop(); this.fail = 0; } catch (e) {
      if (!this.fail) console.error(`Ruang ${this.id}:`, e); if (++this.fail < 60) return;
      this.cast({ t: 'info', x: 'Ruang ditutup karena gangguan' }); for (const p of this.players.values()) p.ws?.close(1011); this.onEmpty(this);
    }
  }
  get humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  team(t) { return [...this.players.values()].filter((p) => p.team === t); }
  alive(t) { return this.team(t).filter((p) => p.alive); }
  event(e) { this.ev.push(e); }
  send(p, m) { if (p.ws && p.ws.readyState === 1) p.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }
  cast(m) { const s = JSON.stringify(m); for (const p of this.players.values()) this.send(p, s); }
  info(text, team) { this.cast({ t: 'info', x: text, team }); }

  // ── pemain & bot ──
  join(ws, name, team) {
    const cnt = (t) => this.team(t).filter((p) => !p.bot).length;
    if (this.range) { team = 'blue'; if (cnt(team) >= TEAM_SIZE) return null; }
    if (team !== 'red' && team !== 'blue') team = cnt('red') < cnt('blue') ? 'red' : cnt('blue') < cnt('red') ? 'blue' : Math.random() < 0.5 ? 'red' : 'blue';
    if (cnt(team) >= TEAM_SIZE) team = other(team);
    if (cnt(team) >= TEAM_SIZE) return null;
    // nama tidak boleh kembar: bot mengalah, manusia diberi nomor
    const taken = (n) => [...this.players.values()].find((q) => q.name === n); const twin = taken(name); if (twin?.bot) twin.name = BOT_NAMES.find((n) => n !== name && !taken(n)) || 'Bot' + twin.id; else if (twin) { let i = 2; while (taken(`${name} ${i}`)) i++; name = `${name} ${i}`; }
    const p = new Player(name, team, null); p.ws = ws; p.key = randomUUID(); p.lv = this.terendah();
    const was = this.humans, first = !this.team(team).length; // tim ini tadinya kosong (ruang tanpa bot)
    this.players.set(p.id, p); this.balanceBots();
    if (was === 0 || (first && this.mode === 'bomb')) this.startMatch(); // manusia pertama atau lawan pertama → mulai dari awal
    else if (this.free || this.phase === 'freeze' || this.phase === 'warmup' || (this.phase === 'live' && this.live - (this.until - this.time) < 25)) this.spawn(p);
    p.money = Math.max(p.money, this.round > 1 ? 2400 : 800);
    this.dirty = true; return p;
  }
  // koneksi putus: badannya tinggal di tempat dan tempatnya disimpan, bomnya boleh diambil rekan
  detach(p, sec) { p.ws = null; p.btn = 0; p.act = null; p.away = this.time + sec; this.releaseBomb(p); this.dirty = true; this.hitungVote(); }
  attach(p, ws) { const old = p.ws; p.ws = ws; p.away = 0; p.ack = 0; p.btn = 0; p.budget = 0.3; this.dirty = true; return old; }
  byKey(k) { return typeof k === 'string' && k ? [...this.players.values()].find((p) => p.key === k) : undefined; }
  // true bila ruang jadi kosong
  expire() { for (const p of [...this.players.values()]) if (p.away && this.time >= p.away) { this.leave(p); if (!this.humans) return true; this.info(`${p.name} tidak kembali`); } return false; }
  leave(p) {
    this.releaseBomb(p);
    this.players.delete(p.id); this.dirty = true;
    if (this.vote?.p === p) this.tutupVote(`${p.name} sudah keluar`); else this.hitungVote();
    if (!this.humans) { this.onEmpty(this); return; }
    this.balanceBots(); this.checkEnd();
  }
  balanceBots() {
    if (this.range) return;
    for (const t of ['red', 'blue']) {
      const all = this.team(t), bots = all.filter((p) => p.bot), want = this.fill ? Math.max(0, TEAM_SIZE - (all.length - bots.length)) : 0;
      while (bots.length > want) { const i = bots.findIndex((b) => !b.alive), b = bots.splice(i < 0 ? 0 : i, 1)[0]; this.releaseBomb(b); this.players.delete(b.id); }
      while (bots.length < want) {
        const used = new Set([...this.players.values()].map((p) => p.name)), free = BOT_NAMES.filter((n) => !used.has(n));
        const p = new Player(free[Math.floor(Math.random() * free.length)] || 'Bot', t, null); p.bot = new Bot(this, p); p.lv = this.terendah(); this.players.set(p.id, p); bots.push(p);
        if (this.phase === 'freeze' || this.phase === 'warmup' || this.free) this.spawn(p);
        if (this.phase === 'freeze') p.bot.newRound(this.plan); // pengganti di tengah jeda juga perlu tugas
      }
    }
    this.dirty = true;
  }
  changeTeam(p, t) {
    if (t === p.team || this.range || (t !== 'red' && t !== 'blue')) return;
    if (this.team(t).filter((q) => !q.bot).length >= TEAM_SIZE) return this.send(p, { t: 'info', x: 'Tim itu sudah penuh' });
    if (p.alive) this.kill(p, null, 'team', false);
    p.team = t; p.strip(); this.balanceBots(); this.checkEnd(); if (this.free) p.respawn = this.time + 1;
  }

  // ── alur pertandingan ──
  startMatch() {
    this.score = { red: 0, blue: 0 }; this.loss = { red: 0, blue: 0 }; this.round = 0; this.swapped = false; this.clearDrops();
    for (const p of this.players.values()) { p.k = p.d = p.a = p.mvp = p.lv = p.lvAt = 0; p.money = 800; p.alive = false; p.strip(); }
    if (this.free) { this.phase = 'live'; this.until = this.range ? 0 : this.time + (this.gg ? GG_TIME : DM_TIME); this.juara = null; this.nades = []; this.smokes = []; for (const p of this.players.values()) this.spawn(p); this.event({ k: 'phase', p: 'live' }); this.dirty = true; } else this.startRound();
  }
  startRound() {
    this.round++; this.nades = []; this.smokes = []; this.clearDrops(); this.first = false; this.phase = 'freeze'; this.until = this.time + T.freeze; this.firstPlant = null;
    const plan = Math.random() < 0.5 ? 'A' : 'B'; this.plan = plan; this.dmgRound = new Map();
    for (const p of this.players.values()) { if (!p.alive) p.strip(); p.inv[5] = false; this.spawn(p); }
    const all = this.team('red'), here = all.filter((p) => !p.away), reds = here.length ? here : all; const c = reds[Math.floor(Math.random() * reds.length)];
    if (c) { c.inv[5] = true; this.bomb = { st: 'carried', by: c.id }; } else this.bomb = { st: 'none' };
    for (const p of this.players.values()) if (p.bot) p.bot.newRound(plan);
    this.event({ k: 'phase', p: 'freeze', r: this.round }); this.dirty = true;
  }
  spawn(p) {
    let q;
    if (this.range) { const a = this.map.LATIHAN.start, i = this.team('blue').indexOf(p); q = p.bot ? [...p.bot.d.at, 0] : [a[0] + Math.cos(a[3]) * i * 1.2, a[1], a[2] - Math.sin(a[3]) * i * 1.2, a[3]]; } else if (this.free) { // titik terjauh dari musuh
      let bd = -1; const en = this.alive(other(p.team));
      for (const c of this.map.DM_SPAWNS) { let m = 60; for (const e of en) m = Math.min(m, Math.hypot(e.s.x - c[0], e.s.y - c[1], e.s.z - c[2])); m += Math.random() * 18; if (m > bd) { bd = m; q = [...c, Math.atan2(c[0], c[2])]; } }
    } else { const l = this.map.SPAWNS[p.team]; q = l[this.team(p.team).indexOf(p) % l.length]; }
    p.s = newState(q[0], q[1], q[2]); p.yaw = q[3]; p.pitch = 0; p.hp = 100; p.alive = true; p.lihat = new Map(); p.hist = []; p.act = null; p.reloadAt = 0; p.nextFire = 0; p.respawn = 0; p.dmg = new Map(); p.hits = new Map(); p.multi = 0; p.prot = this.free && !this.range ? this.time + 2 : 0; p.budget = 0.3;
    if (this.gg) this.bekal(p); else if (this.free) { p.armor = 100; p.helmet = true; if (!p.inv[1]) { p.inv[1] = p.want || (p.bot ? ['ss2', 'ss1', 'pm3', 'sg1', 'spr3'][Math.floor(Math.random() * 5)] : p.team === 'red' ? 'ss1' : 'ss2'); } p.inv[4] = this.range ? [...NADES] : ['he']; }
    if (!this.gg) for (const s of [1, 2]) if (p.inv[s]) p.ammo[p.inv[s]] = [WEAPONS[p.inv[s]].mag, WEAPONS[p.inv[s]].reserve];
    p.w = p.best(); if (p.bot) p.bot.reset();
    this.send(p, { t: 'spawn', x: q[0], y: q[1], z: q[2], yaw: q[3] }); this.dirty = true;
  }
  endRound(win, why) {
    if (this.phase === 'end' || this.phase === 'over') return;
    this.phase = 'end'; this.until = this.time + T.end; this.score[win]++;
    const lose = other(win); this.loss[win] = Math.max(0, this.loss[win] - 1); this.loss[lose] = Math.min(4, this.loss[lose] + 1);
    for (const p of this.players.values()) {
      let m = p.team === win ? (why === 'bom' || why === 'jinak' ? 3500 : 3250) : 1400 + this.loss[p.team] * 500;
      if (p.team === 'red' && win === 'blue' && this.firstPlant) m += 800;
      p.money = Math.min(MAX_MONEY, p.money + m);
    }
    let mv = null, bd = 0; for (const p of this.team(win)) { const v = (this.dmgRound?.get(p.id) || 0) + ((why === 'jinak' && this.defuser === p.id) || (why === 'bom' && this.firstPlant === p.id) ? 150 : 0); if (v > bd) { bd = v; mv = p; } }
    if (mv) mv.mvp++;
    this.event({ k: 'phase', p: 'end', win, why, mvp: mv?.name }); this.dirty = true;
  }
  checkEnd() {
    if (this.mode !== 'bomb' || (this.phase !== 'live' && this.phase !== 'planted')) return;
    const r = this.alive('red').length, b = this.alive('blue').length;
    if (this.phase === 'planted') { if (!b) this.endRound('red', 'habis'); } else if (!r) this.endRound('blue', 'habis'); else if (!b) this.endRound('red', 'habis');
  }
  advance() {
    if (this.free) {
      if (this.phase === 'over') return this.startMatch();
      if (this.gg) { const j = this.juara || this.peringkat()[0]; this.phase = 'over'; this.until = this.time + T.over; this.event({ k: 'phase', p: 'over', win: j.team, who: j.id, n: j.name }); return; }
      const w = this.score.red === this.score.blue ? 'seri' : this.score.red > this.score.blue ? 'red' : 'blue';
      this.phase = 'over'; this.until = this.time + T.over; this.event({ k: 'phase', p: 'over', win: w }); return;
    }
    if (this.phase === 'freeze') { this.phase = 'live'; this.until = this.time + this.live; this.event({ k: 'phase', p: 'live' }); } else if (this.phase === 'live') this.endRound('blue', 'waktu');
    else if (this.phase === 'planted') this.explodeBomb();
    else if (this.phase === 'end') {
      for (const t of ['red', 'blue']) if (this.score[t] >= WIN_ROUNDS) { this.phase = 'over'; this.until = this.time + T.over; this.event({ k: 'phase', p: 'over', win: t }); this.dirty = true; return; }
      if (this.round >= WIN_ROUNDS * 2 - 1) { this.phase = 'over'; this.until = this.time + T.over; this.event({ k: 'phase', p: 'over', win: 'seri' }); return; }
      if (this.round === HALF && !this.swapped) {
        this.swapped = true; const s = this.score; this.score = { red: s.blue, blue: s.red }; this.loss = { red: 0, blue: 0 };
        for (const p of this.players.values()) { p.team = other(p.team); p.money = 800; p.alive = false; }
        this.info('Paruh waktu — tim bertukar sisi!');
      }
      this.startRound();
    } else if (this.phase === 'over') this.startMatch();
  }

  // ── loop ──
  loop() {
    const now = performance.now(); let dt = (now - this.last) / 1000; this.last = now; if (dt > 0.25) dt = 0.25;
    this.time += dt; this.tick++;
    if (this.tick % 30 === 0 && this.expire()) return;
    if (this.vote && this.time >= this.vote.until) this.hitungVote(true);
    if (this.until && this.time >= this.until) this.advance();
    if (this.tick % 2 === 0) for (const p of this.players.values()) if (p.bot && p.alive) p.bot.think(this.botDt = Math.min(0.05, (this.time - (p.bot.lt || this.time - 0.033)))), p.bot.lt = this.time;
    for (const p of this.players.values()) {
      p.budget = Math.min(0.35, p.budget + dt * 1.03);
      if (p.alive) {
        if (p.away && !(p.s.ground && !p.s.vx && !p.s.vz)) this.drive(p, 0, Math.min(0.05, dt)); // jangan menggantung di udara
        if (p.reloadAt && this.time >= p.reloadAt) { const w = WEAPONS[p.w], a = p.ammo[p.w]; if (a) { const n = Math.min(w.mag - a[0], a[1]); a[0] += n; a[1] = this.range || this.gg ? w.reserve : a[1] - n; } p.reloadAt = 0; }
        this.action(p, dt);
        if (p.s.y < -8) this.damage(p, null, 999, 'body', 'fall');
      } else if (this.free && this.phase === 'live' && !p.away) { if (!p.respawn) p.respawn = this.time + (this.range ? 1.2 : T.respawn); else if (this.time >= p.respawn) this.spawn(p); }
    }
    this.stepNades(dt);
    this.stepDrops();
    if (this.range) this.stepUji();
    if (this.bomb.st === 'dropped') for (const p of this.alive('red')) if (!p.away && Math.hypot(p.s.x - this.bomb.x, p.s.z - this.bomb.z) < 1.1 && Math.abs(p.s.y - this.bomb.y) < 1.5) { p.inv[5] = true; this.bomb = { st: 'carried', by: p.id }; this.event({ k: 'bomb', a: 'pickup', id: p.id }); this.dirty = true; break; }
    if (this.tick % 2 === 0) this.snapshot();
  }
  // Tiap pemain menerima snapshot sendiri: musuh yang tertutup tembok tidak ikut, begitu juga nyawa, uang, dan pembawa bom lawan.
  snapshot() {
    const T = +this.time.toFixed(4), P = [...this.players.values()], full = new Map(), samar = new Map(), t = this.time;
    for (const p of this.players.values()) {
      const s = p.s; p.hist.push([this.time, s.x, s.y, s.z, s.crouch, p.yaw]); if (p.hist.length > 32) p.hist.shift();
      const f = (p.alive ? 1 : 0) | (s.crouch > 0.5 ? 2 : 0) | (s.ground ? 4 : 0) | (p.btn & BTN.SCOPE ? 8 : 0) | (p.act ? 16 : 0) | (p.reloadAt ? 32 : 0) | (p.inv[5] ? 64 : 0) | (p.prot > this.time ? 128 : 0);
      const q = [p.id, +s.x.toFixed(3), +s.y.toFixed(3), +s.z.toFixed(3), +p.yaw.toFixed(3), +p.pitch.toFixed(3), f, WINDEX[p.w], p.hp]; full.set(p, JSON.stringify(q)); q[6] &= ~64; q[8] = 0; samar.set(p, JSON.stringify(q));
    }
    if (this.gg) for (const c of ['red', 'blue']) this.score[c] = Math.max(0, ...this.team(c).map((p) => p.lv + 1)); // skor tim: tingkat tertinggi
    const b = this.bomb, base = { t: 's', T, ph: this.phase, tl: +Math.max(0, this.until - this.time).toFixed(2), sc: [this.score.red, this.score.blue], rd: this.round };
    if (b.st === 'planted') base.bm = [2, b.x, b.y, b.z, b.site];
    const ev = this.ev; this.ev = [];
    if (this.dirty || this.dropsNew) { base.dr = this.drops.map((d) => [d.id, WINDEX[d.w], d.x, d.y, d.z, d.r, d.v]); this.dropsNew = false; }
    const ro = this.dirty ? { red: JSON.stringify(this.roster('red')), blue: JSON.stringify(this.roster('blue')) } : null; this.dirty = false;
    const head = JSON.stringify(base).slice(0, -1);
    for (const p of this.players.values()) if (p.ws) {
      const s = p.s, me = { a: p.ack, s: p.alive ? [s.x, s.y, s.z, s.vx, s.vy, s.vz, s.ground ? 1 : 0, s.crouch, s.jumpHeld ? 1 : 0] : null, hp: p.hp, ar: p.armor, he: p.helmet ? 1 : 0, kit: p.kit ? 1 : 0, $: p.money, w: p.w, inv: [p.inv[1], p.inv[2], p.inv[4], p.inv[5] ? 1 : 0], am: p.ammo[p.w] || null, rl: p.reloadAt ? +(p.reloadAt - this.time).toFixed(2) : 0, act: p.act ? [p.act.t, +(p.act.v / p.act.n).toFixed(3)] : null, rs: p.respawn ? +(p.respawn - this.time).toFixed(1) : 0 };
      if (this.gg) me.lv = p.lv;
      if (this.range) me.lt = [...p.lat, p.uji ? +(p.uji.at - this.time).toFixed(1) : null, p.uji ? p.uji.n[2] : 0];
      const rekan = p.alive ? [] : P.filter((q) => q.alive && q.team === p.team), tak = new Set(), pl = [];
      for (const q of P) if (q.team === p.team) pl.push(full.get(q)); else if (!q.alive || this.mata.boleh(p, q, t, rekan)) pl.push(samar.get(q)); else tak.add(q.id);
      let x = '';
      const g = this.nades.filter((n) => n.team === p.team || this.mata.benda(p, n.x, n.y + 0.05, n.z, t, rekan)); if (g.length) x += ',"g":' + JSON.stringify(g.map((n) => [n.id, NADES.indexOf(n.w), +n.x.toFixed(2), +n.y.toFixed(2), +n.z.toFixed(2)]));
      if (b.st === 'dropped' && (p.team === 'red' || this.mata.benda(p, b.x, b.y + 0.2, b.z, t, rekan))) x += `,"bm":[1,${b.x},${b.y},${b.z}]`;
      const e = ev.length ? this.saring(ev, p, tak) : ev; if (e.length) x += ',"e":' + JSON.stringify(e);
      if (ro) x += ',"ro":' + ro[p.team];
      this.send(p, head + ',"p":[' + pl.join() + ']' + x + ',"me":' + JSON.stringify(me) + '}');
    }
  }
  // daftar pemain seperti yang boleh diketahui tim t
  roster(t) { return [...this.players.values()].map((p) => [p.id, p.name, p.team, p.bot ? 1 : 0, p.k, p.d, p.a, p.team === t ? p.money : 0, p.alive ? 1 : 0, p.ping, p.mvp, p.team === t && p.inv[5] ? 1 : 0, p.away ? 1 : 0, this.gg ? p.lv + 1 : 0]); }
  // Kejadian dari musuh yang tidak terlihat (tak) hanya sampai bila terdengar, dengan letak kasar (q). Tembakan tetap utuh karena garis pelurunya terlihat.
  saring(ev, p, tak) {
    const out = [];
    for (const e of ev) {
      if (e.k === 'bomb' && (e.a === 'pickup' || e.a === 'drop')) { if (p.team === 'red') out.push(e); continue; }
      const h = tak.has(e.id), langkah = e.k === 'st' || e.k === 'ld'; if (!h) { if (!langkah) out.push(e); continue; } // langkah pemain yang terlihat dibunyikan klien sendiri
      if (e.k === 'bl') continue; const r = e.k === 'bomb' && !/start/.test(e.a) ? 0 : DENGAR[e.k]; if (!r) { out.push(e); continue; }
      const s = this.players.get(e.id)?.s; if (s && Math.hypot(s.x - p.s.x, s.y - p.s.y, s.z - p.s.z) < r) out.push({ ...e, q: kasar(s) });
    }
    return out;
  }

  // ── input manusia ──
  cmds(p, list) {
    if (!Array.isArray(list) || !p.alive) { if (list?.length) p.ack = list[list.length - 1][0] | 0; return; }
    for (const c of list.slice(0, 24)) {
      const seq = c[0] | 0; if (seq <= p.ack) continue;
      const ms = Math.max(1, Math.min(50, +c[1] || 0)), yaw = +c[3], pit = +c[4]; p.ack = seq;
      if (!Number.isFinite(yaw) || !Number.isFinite(pit)) continue;
      p.budget -= ms / 1000; if (p.budget < 0) { p.budget = 0; continue; } // anti speedhack
      p.yaw = yaw; p.pitch = Math.max(-1.55, Math.min(1.55, pit)); this.drive(p, c[2] | 0, ms / 1000);
    }
  }
  drive(p, btn, dt) {
    p.btn = btn; const w = WEAPONS[p.w]; if (!w.scope) p.btn &= ~BTN.SCOPE;
    move(this.world, p.s, p.btn, p.yaw, dt, w.speed, this.phase === 'freeze');
    const s = p.s, v = Math.hypot(s.vx, s.vz); if (s.fall > 3) this.event({ k: 'ld', id: p.id }); else if (s.ground && v > 3.1 && (p.lang += v * dt) > 2.15) { p.lang = 0; const h = this.world.ray(s.x, s.y + 0.3, s.z, 0, -1, 0, 1.2); this.event({ k: 'st', id: p.id, m: h ? this.world.boxes[h.i].m : 'tile' }); }
    if (p.s.fall > 11.5) this.damage(p, null, Math.round((p.s.fall - 11.5) * 11), 'legs', 'fall');
  }
  setWeapon(p, w) {
    if (!p.alive || !WEAPONS[w] || !p.has(w) || p.w === w) return;
    p.w = w; p.reloadAt = 0; p.burst = 0; p.nextFire = Math.max(p.nextFire - 0.6, this.time + 0.35); p.act = null;
  }
  reload(p) { const w = WEAPONS[p.w], a = p.ammo[p.w]; if (!p.alive || !w.mag || p.reloadAt || a[0] >= w.mag || a[1] <= 0) return; p.reloadAt = this.time + w.reload; p.burst = 0; this.event({ k: 'rl', id: p.id }); }

  fire(p, m = {}) {
    if (!p.alive || this.phase === 'freeze' || p.act) return false;
    const w = WEAPONS[p.w], t = this.time;
    if (t < p.nextFire - 0.045) return false;
    if (w.type === 'c4') return false;
    p.prot = 0;
    if (Number.isFinite(m.y) && Number.isFinite(m.p)) { p.yaw = m.y; p.pitch = Math.max(-1.55, Math.min(1.55, m.p)); }
    if (w.type === 'nade') { p.nextFire = t + w.rate; this.throwNade(p, w.id); return true; }
    let dirs, dmgList = new Map(); const s = p.s, ox = s.x, oy = eyeY(s), oz = s.z;
    if (w.type === 'melee') { p.nextFire = t + w.rate; dirs = [dirFrom(p.yaw, p.pitch)]; } else {
      const a = p.ammo[p.w]; if (p.reloadAt) { if (w.type === 'shotgun' && a[0] > 0) p.reloadAt = 0; else return false; }
      if (a[0] <= 0) { this.reload(p); return false; }
      a[0]--; const gap = t - p.lastShot; p.burst = Math.max(0, p.burst - Math.max(0, gap - w.rate * 1.25) * 16);
      let bi = Math.floor(p.burst); if (Number.isFinite(m.b) && Math.abs(m.b - bi) <= 3) bi = m.b | 0;
      p.burst++; p.lastShot = t; p.nextFire = Math.max(t - 0.045, p.nextFire) + w.rate;
      const inac = inaccuracy(w, s, !!(p.btn & BTN.SCOPE)), n = (m.n | 0) || Math.floor(Math.random() * 1e6);
      dirs = shotDirs(w, p.yaw, p.pitch, n, bi, inac);
      this.event({ k: 'f', id: p.id, w: WINDEX[p.w], n, y: +p.yaw.toFixed(4), p: +p.pitch.toFixed(4), b: bi, i: +inac.toFixed(5), o: [+ox.toFixed(2), +oy.toFixed(2), +oz.toFixed(2)] });
    }
    // kompensasi lag: mundurkan musuh ke waktu yang dilihat penembak
    const rt = p.bot || !Number.isFinite(m.at) ? t : Math.max(t - 0.4, Math.min(t, m.at)), foes = [];
    for (const e of this.players.values()) if (e.alive && e.team !== p.team && e.prot < t) foes.push([e, this.rewind(e, rt)]);
    for (const d of dirs) {
      let b = null, be = null, sg = null;
      for (const g of lintasan(this.world, w, [ox, oy, oz], d, w.range || 160)) { for (const [e, q] of foes) { const r = hitPlayer(ox, oy, oz, d[0], d[1], d[2], b ? b.t : g.b, q, q.yaw); if (r && r.t >= g.a - 0.05) { b = r; be = e; } } if (be) { sg = g; break; } }
      if (!be) continue;
      let dm = w.dmg * Math.pow(w.falloff ?? 1, b.t / 12.7) * sg.k;
      if (w.type === 'melee') { const f = dirFrom(be.yaw, 0), back = f[0] * d[0] + f[2] * d[2] > 0.6; dm = back ? 180 : 45; } else if (b.part === 'head') dm *= w.head; else if (b.part === 'legs') dm *= 0.75;
      const q = dmgList.get(be) || { d: 0, head: false, t: b.t, x: ox + d[0] * b.t, y: oy + d[1] * b.t, z: oz + d[2] * b.t }; q.d += dm; q.head ||= b.part === 'head' && w.type !== 'melee'; q.part = b.part; q.tb = sg.a > 0; dmgList.set(be, q);
    }
    if (w.type === 'melee') this.event({ k: 'kn', id: p.id, h: dmgList.size ? 1 : 0 }); else if (this.range) this.hitung(p, 1, dmgList.size ? 1 : 0, 0, [...dmgList.values()].some((q) => q.head) ? 1 : 0);
    for (const [e, q] of dmgList) this.damage(e, p, q.d, q.head ? 'head' : q.part, w.id, q); // w, bukan p.w: di Gun Game senjata bisa berganti di tengah tembakan
    return true;
  }
  rewind(e, t) {
    const h = e.hist, c = e.s; if (!h.length || t >= h[h.length - 1][0]) return { x: c.x, y: c.y, z: c.z, crouch: c.crouch, yaw: e.yaw };
    for (let i = h.length - 1; i > 0; i--) if (h[i - 1][0] <= t) { const a = h[i - 1], b = h[i], k = (t - a[0]) / (b[0] - a[0] || 1); return { x: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k, z: a[3] + (b[3] - a[3]) * k, crouch: a[4] + (b[4] - a[4]) * k, yaw: b[5] }; }
    const a = h[0]; return { x: a[1], y: a[2], z: a[3], crouch: a[4], yaw: a[5] };
  }
  damage(e, by, amt, part, wid, at) {
    if (!e.alive || this.phase === 'end' && !by && wid !== 'c4') return;
    const w = WEAPONS[wid];
    if (e.armor > 0 && w && wid !== 'c4' && part !== 'legs' && (part !== 'head' || e.helmet)) { const pen = w.armorPen ?? 0.6, full = amt; amt *= pen; e.armor = Math.max(0, Math.round(e.armor - (full - amt) * 0.6)); }
    amt = Math.max(1, Math.round(amt)); const real = Math.min(e.hp, amt); e.hp -= amt;
    if (by && by !== e) { e.dmg.set(by.id, (e.dmg.get(by.id) || 0) + real); e.hits.set(by.id, (e.hits.get(by.id) || 0) + 1); this.dmgRound?.set(by.id, (this.dmgRound.get(by.id) || 0) + real); this.send(by, { t: 'hit', m: Math.round(Math.hypot(by.s.x - e.s.x, by.s.y - e.s.y, by.s.z - e.s.z)), p: part, ...(at?.tb ? { tb: 1 } : {}), d: amt, h: part === 'head' ? 1 : 0, k: e.hp <= 0 ? 1 : 0 }); }
    const a = by ? by.s : at, dx = a ? a.x - e.s.x : 0, dz = a ? a.z - e.s.z : 0, L = Math.hypot(dx, dz); // hanya arahnya, bukan letak penembak
    this.send(e, { t: 'ouch', d: amt, ...(L > 0.05 ? { x: +(e.s.x + dx / L * 20).toFixed(1), z: +(e.s.z + dz / L * 20).toFixed(1) } : {}) });
    if (at) this.event({ k: 'bl', id: e.id, x: +at.x.toFixed(2), y: +(at.y ?? e.s.y + 1).toFixed(2), z: +at.z.toFixed(2), h: part === 'head' ? 1 : 0 });
    if (e.bot && by) e.bot.hurt(by);
    if (e.hp <= 0) this.kill(e, by, wid, part === 'head', at?.tb);
  }
  kill(e, by, wid, head, tb) {
    e.alive = false; e.hp = 0; e.gugur = this.time; e.d++; e.act = null; e.respawn = 0;
    let as = null, bd = 40; for (const [id, d] of e.dmg || []) if (id !== by?.id && d > bd && this.players.has(id)) { bd = d; as = this.players.get(id); }
    if (as) as.a++;
    if (by && by !== e) { by.k++; by.money = Math.min(MAX_MONEY, by.money + (WEAPONS[wid]?.reward ?? 300)); if (this.range) this.hitung(by, 0, 0, 1, 0); else if (this.gg) this.naik(by, e, wid); else if (this.free && this.phase === 'live') { this.score[by.team]++; if (this.score[by.team] >= DM_GOAL) this.until = this.time; } }
    const foe = by && by !== e, first = foe && this.mode === 'bomb' && !this.first; if (foe) { by.multi = this.time - by.multiAt < MULTI ? by.multi + 1 : 1; by.multiAt = this.time; if (first) this.first = true; } e.multi = 0;
    this.event({ k: 'kill', v: e.id, by: by?.id || 0, as: as?.id || 0, w: wid, h: head ? 1 : 0, ...(tb ? { tb: 1 } : {}), y: +e.yaw.toFixed(2), ...(foe ? { n: by.multi } : {}), ...(first ? { f: 1 } : {}) });
    if (wid !== 'team') this.send(e, { t: 'dead', by: foe ? by.id : 0, w: wid, h: head ? 1 : 0, ...(foe ? { hp: Math.max(0, by.hp), m: Math.round(Math.hypot(by.s.x - e.s.x, by.s.y - e.s.y, by.s.z - e.s.z)), in: [e.dmg.get(by.id) || 0, e.hits.get(by.id) || 0], out: [by.dmg?.get(e.id) || 0, by.hits?.get(e.id) || 0] } : {}) });
    if (e.inv[5]) this.dropBomb(e);
    if (this.free) { if (!e.bot && e.inv[1]) e.want = e.inv[1]; }
    if (wid !== 'team' && !this.range && !this.gg) this.dropGun(e, e.inv[1] ? 1 : e.inv[2] !== 'g2' ? 2 : 0, e.id); if (this.free) e.strip();
    this.dirty = true; this.checkEnd();
  }

  // ── senjata di lantai ──
  clearDrops() { this.drops = []; this.dropsNew = true; }
  // titik jatuh di depan pemain: berhenti sebelum tembok, lalu turun ke lantai
  land(p, dist, yaw = p.yaw) {
    const s = p.s, d = dirFrom(yaw, 0), y = s.y + 0.9, h = this.world.ray(s.x, y, s.z, d[0], 0, d[2], dist + 0.35, false), o = h ? Math.max(0, h.t - 0.35) : dist, x = s.x + d[0] * o, z = s.z + d[2] * o, g = this.world.ray(x, y, z, 0, -1, 0, 30, false);
    return g ? [+x.toFixed(2), +(y - g.t).toFixed(2), +z.toFixed(2)] : [+s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2)];
  }
  // v: id pemain yang gugur; 0 bila dijatuhkan sengaja
  dropGun(p, n, v = 0) {
    const w = p.inv[n]; if (!w || (n !== 1 && n !== 2)) return false; const [x, y, z] = v ? this.land(p, 0.6, Math.random() * 6.28) : this.land(p, 1.5);
    this.drops.push({ id: this.nid++, w, am: p.ammo[w] || [WEAPONS[w].mag, WEAPONS[w].reserve], x, y, z, r: +(Math.random() * 6.28).toFixed(2), by: v ? 0 : p.id, v, until: this.free ? this.time + DROP_DM : Infinity }); if (this.drops.length > DROP_MAX) this.drops.shift(); this.dropsNew = true;
    p.inv[n] = null; delete p.ammo[w]; if (!v && p.w === w) { p.w = p.best(); p.reloadAt = 0; p.burst = 0; p.nextFire = this.time + 0.4; } return true;
  }
  take(p, d) {
    const n = WEAPONS[d.w].slot, held = p.w === p.inv[n]; if (p.inv[n]) this.dropGun(p, n); this.drops = this.drops.filter((q) => q !== d); this.dropsNew = true;
    p.inv[n] = d.w; p.ammo[d.w] = d.am; if (n === 1 || held || p.w === 'knife') { p.w = d.w; p.reloadAt = 0; p.burst = 0; p.nextFire = this.time + 0.4; }
    this.event({ k: 'take', id: p.id }); return true;
  }
  // tombol E: tukar dengan senjata terdekat, kecuali pemain sedang bisa memasang atau menjinakkan bom
  pick(p, want) {
    const s = p.s, b = this.bomb; if (!p.alive || p.act || this.phase === 'over') return false;
    if (p.inv[5] && this.phase === 'live' && siteAt(this.map.SITES, s.x, s.y, s.z)) return false; if (p.team === 'blue' && b.st === 'planted' && Math.hypot(s.x - b.x, s.z - b.z) < 1.7 && Math.abs(s.y - b.y) < 1.6) return false;
    let best = null, bd = 2; for (const d of want ? [want] : this.drops) { const q = Math.hypot(d.x - s.x, d.z - s.z); if (q < bd && Math.abs(d.y - s.y) < 1.4 && this.world.los(s.x, eyeY(s), s.z, d.x, d.y + 0.15, d.z)) { bd = q; best = d; } }
    return best ? this.take(p, best) : false;
  }
  stepDrops() {
    if (!this.drops.length || this.tick % 4) return; const n = this.drops.length; this.drops = this.drops.filter((d) => d.until > this.time); if (this.drops.length !== n) this.dropsNew = true;
    for (const d of [...this.drops]) for (const p of this.players.values()) { // kantong senjata yang kosong terisi sendiri saat dilewati
      if (!p.alive) continue; const q = Math.hypot(d.x - p.s.x, d.z - p.s.z); if (d.by === p.id) { if (q > 1.9) d.by = 0; continue; }
      if (q < 0.9 && !p.inv[WEAPONS[d.w].slot] && !p.act && Math.abs(d.y - p.s.y) < 1.2) { this.take(p, d); break; }
    }
  }
  // tombol G: senjata yang dipegang; bom bila yang dipegang bom, pisau, atau granat
  dropHeld(p) {
    if (!p.alive || p.act || this.gg) return; const n = WEAPONS[p.w].slot; if (n < 3) { this.dropGun(p, n); return; }
    if (p.inv[5] && this.bomb.st === 'carried') { const [x, y, z] = this.land(p, 1.8); this.dropBomb(p); Object.assign(this.bomb, { x, y, z }); }
  }

  // ── radio ──
  radio(p, i) {
    if (!p.alive || !Number.isInteger(i) || !RADIO[i] || this.time - (p.radioAt ?? -9) < 1.2) return; p.radioAt = this.time;
    const s = p.s, z = this.map.ZONES.find((q) => s.x >= q[1] && s.x <= q[4] && s.y >= q[2] && s.y <= q[5] && s.z >= q[3] && s.z <= q[6]), m = { t: 'rd', id: p.id, i, z: z?.[0] || '' }; for (const q of this.team(p.team)) this.send(q, m);
    if (p.bot || this.mode !== 'bomb') return; const bots = this.alive(p.team).filter((q) => q.bot).sort((a, b) => Math.hypot(a.s.x - s.x, a.s.z - s.z) - Math.hypot(b.s.x - s.x, b.s.z - s.z)), n = i === RD.GO ? bots.length : i === RD.FOLLOW || i === RD.HELP || i === RD.HOLD ? 2 : 0;
    bots.slice(0, n).forEach((q, k) => { if (q.bot.command(i, p) && !k) q.bot.reply = this.time + 0.7; });
  }

  // ── bom ──
  releaseBomb(p) { // pembawa bom keluar: saat bersiap dioper ke rekan, selain itu jatuh di tempat
    if (this.bomb.st !== 'carried' || this.bomb.by !== p.id) return;
    const q = this.phase === 'freeze' && this.team('red').find((o) => o !== p && o.alive && !o.away); if (q) { p.inv[5] = false; q.inv[5] = true; this.bomb.by = q.id; this.dirty = true; } else this.dropBomb(p);
  }
  dropBomb(p) { p.inv[5] = false; const h = this.world.ray(p.s.x, p.s.y + 0.5, p.s.z, 0, -1, 0, 30, false); this.bomb = { st: 'dropped', x: +p.s.x.toFixed(2), y: +(h ? p.s.y + 0.5 - h.t : p.s.y).toFixed(2), z: +p.s.z.toFixed(2) }; if (p.w === 'c4') p.w = p.best(); this.event({ k: 'bomb', a: 'drop' }); this.dirty = true; }
  action(p, dt) {
    const use = p.btn & BTN.USE, s = p.s, b = this.bomb; let want = null;
    if (use && s.ground && Math.hypot(s.vx, s.vz) < 1.2) {
      if (p.inv[5] && this.phase === 'live' && siteAt(this.map.SITES, s.x, s.y, s.z)) want = 'plant';
      else if (p.team === 'blue' && b.st === 'planted' && this.phase === 'planted' && Math.hypot(s.x - b.x, s.z - b.z) < 1.7 && Math.abs(s.y - b.y) < 1.6) want = 'defuse';
    }
    if (!want) { p.act = null; return; }
    if (!p.act || p.act.t !== want) { p.act = { t: want, v: 0, n: want === 'plant' ? T.plant : p.kit ? T.defuseKit : T.defuse }; this.event({ k: 'bomb', a: want + '-start', id: p.id }); }
    p.act.v += dt; if (p.act.v < p.act.n) return;
    p.act = null;
    if (want === 'plant') {
      const site = siteAt(this.map.SITES, s.x, s.y, s.z); p.inv[5] = false; if (p.w === 'c4') p.w = p.best();
      this.bomb = { st: 'planted', x: +s.x.toFixed(2), y: +s.y.toFixed(2), z: +s.z.toFixed(2), site }; this.phase = 'planted'; this.until = this.time + T.bomb; this.firstPlant = p.id; p.money = Math.min(MAX_MONEY, p.money + 300);
      this.event({ k: 'bomb', a: 'planted', site, id: p.id }); for (const q of this.players.values()) if (q.bot) q.bot.onPlant();
    } else { this.bomb = { ...b, st: 'defused' }; this.defuser = p.id; p.money = Math.min(MAX_MONEY, p.money + 300); this.event({ k: 'bomb', a: 'defused', id: p.id }); this.endRound('blue', 'jinak'); }
    this.dirty = true;
  }
  explodeBomb() {
    const b = this.bomb; this.event({ k: 'boom', x: b.x, y: b.y, z: b.z }); this.bomb = { st: 'exploded' }; this.endRound('red', 'bom');
    for (const p of [...this.players.values()]) if (p.alive) { const d = Math.hypot(p.s.x - b.x, p.s.y - b.y, p.s.z - b.z); if (d < 26) this.damage(p, null, 480 * Math.pow(1 - d / 26, 1.6), 'body', 'c4', { x: b.x, z: b.z }); }
  }

  // ── gun game ──
  // pemain baru mulai dari tingkat terendah yang sedang dipakai, supaya tidak tertinggal jauh
  terendah() { return this.gg && this.players.size ? Math.min(...[...this.players.values()].map((q) => q.lv)) : 0; }
  peringkat() { return [...this.players.values()].sort((a, b) => b.lv - a.lv || a.lvAt - b.lvAt); }
  bekal(p) {
    const id = TINGKAT[p.lv], w = WEAPONS[id]; p.inv = { 1: null, 2: null, 3: 'knife', 4: [], 5: false }; if (w.slot < 3) p.inv[w.slot] = id; p.ammo = w.mag ? { [id]: [w.mag, w.reserve] } : {};
    p.armor = 100; p.helmet = true; p.w = id; p.reloadAt = 0; p.burst = 0; p.act = null; p.nextFire = this.time + 0.4;
  }
  // Hanya kill dengan senjata tingkatnya (atau sangkur) yang dihitung. Korban sangkur turun satu tingkat.
  naik(p, e, wid) {
    if (this.phase !== 'live' || this.juara) return; if (wid === 'knife' && e.lv) { e.lv--; e.lvAt = this.time; }
    if (wid !== TINGKAT[p.lv] && wid !== 'knife') return; if (p.lv === TINGKAT.length - 1) { this.juara = p; p.mvp++; this.until = this.time; return; }
    p.lv++; p.lvAt = this.time; if (p.alive) this.bekal(p); if (p.lv === TINGKAT.length - 1) this.info(`${p.name} tinggal memakai sangkur!`, p.team);
  }

  // ── voting mengeluarkan pemain ──
  // Semua pemain manusia yang tersambung boleh memilih, kecuali yang diusulkan. Butuh lebih dari separuh, minimal dua suara.
  pemilih() { return [...this.players.values()].filter((q) => q.ws && !q.away && q !== this.vote?.p); }
  mulaiVote(p, id) {
    const e = this.players.get(id | 0), no = (x) => this.send(p, { t: 'info', x }); if (!e || e.bot || e === p) return; if (this.vote) return no('Masih ada voting lain');
    if (this.pemilih().filter((q) => q !== e).length < 2) return no('Voting butuh minimal tiga pemain di ruang ini');
    const s = Math.ceil((p.voteAt || 0) - this.time); if (s > 0) return no(`Usulanmu tadi ditolak. Coba lagi ${s} detik lagi`);
    this.vote = { p: e, by: p, y: new Set([p.id]), n: new Set(), until: this.time + VOTE }; this.kabarVote(); this.hitungVote();
  }
  suara(p, ya) { const v = this.vote; if (!v || p === v.p || v.y.has(p.id) || v.n.has(p.id)) return; (ya ? v.y : v.n).add(p.id); this.kabarVote(); this.hitungVote(); }
  hitungVote(habis) {
    const v = this.vote; if (!v) return; const l = this.pemilih(), butuh = Math.max(2, Math.floor(l.length / 2) + 1), y = l.filter((q) => v.y.has(q.id)).length, n = l.filter((q) => v.n.has(q.id)).length;
    if (y >= butuh) { this.tutupVote(`${v.p.name} dikeluarkan lewat voting`); this.keluarkan(v.p); } else if (habis || l.length - n < butuh) { v.by.voteAt = this.time + VOTE_JEDA; this.tutupVote(`${v.p.name} tetap di ruang ini`); }
  }
  kabarVote() { const v = this.vote, l = this.pemilih(); this.cast({ t: 'vote', id: v.p.id, by: v.by.id, y: v.y.size, n: v.n.size, butuh: Math.max(2, Math.floor(l.length / 2) + 1), s: +(v.until - this.time).toFixed(1) }); }
  tutupVote(x) { this.vote = null; this.cast({ t: 'vote', x }); }
  // Dilarang masuk lagi memakai tanda browser. Alamat jaringan ikut dipakai hanya bila tidak ada pemain lain di alamat yang sama.
  keluarkan(p) {
    const ws = p.ws, sama = [...this.players.values()].some((q) => q !== p && !q.bot && q.ip === p.ip); this.usir.push({ cid: p.cid, ip: sama ? '' : p.ip, until: this.time + USIR });
    p.ws = null; ws?.close(4003, 'voting'); if (ws) setTimeout(() => ws.terminate?.(), 2000); this.leave(p);
  }
  // sisa larangan masuk (dtk), atau 0
  dilarang(cid, ip) { this.usir = this.usir.filter((q) => q.until > this.time); const q = this.usir.find((q) => (cid && q.cid === cid) || (ip && q.ip === ip)); return q ? Math.ceil(q.until - this.time) : 0; }

  // ── tempat latihan ──
  // p.lat: [tembakan, kena, lumpuh, kepala] sejak masuk; p.uji: hitungan yang sama selama uji 30 detik
  hitung(p, s, h, k, hd) { const u = p.uji, a = [s, h, k, hd]; for (const t of [p.lat, u && this.time >= u.at && u.n]) if (t) a.forEach((v, i) => (t[i] += v)); }
  mulaiUji(p) { if (!this.range || !p.alive) return; p.uji = p.uji ? null : { at: this.time + 3, n: [0, 0, 0, 0] }; }
  stepUji() { for (const p of this.players.values()) if (p.uji && this.time >= p.uji.at + UJI) { this.send(p, { t: 'uji', n: p.uji.n, w: p.w }); p.uji = null; } }

  // ── granat ──
  throwNade(p, w) {
    const i = p.inv[4].indexOf(w); if (i < 0) return; if (!this.range) p.inv[4].splice(i, 1);
    const d = dirFrom(p.yaw, Math.min(1.5, p.pitch + 0.12)), s = p.s, y = eyeY(s) - 0.05, h = this.world.ray(s.x, y, s.z, d[0], d[1], d[2], 0.6), o = h ? Math.max(0, h.t - 0.15) : 0.45;
    this.nades.push({ id: this.nid++, w, by: p.id, team: p.team, x: s.x + d[0] * o, y: y + d[1] * o, z: s.z + d[2] * o, vx: d[0] * 18 + s.vx * 0.5, vy: d[1] * 18 + 1.2, vz: d[2] * 18 + s.vz * 0.5, at: this.time + (w === 'smoke' ? 2.4 : 1.7) });
    this.event({ k: 'throw', id: p.id, w });
    if (!p.inv[4].includes(p.w)) p.w = p.inv[4][0] && !p.bot ? p.w : p.best(); if (!p.has(p.w)) p.w = p.best();
  }
  stepNades(dt) {
    for (const n of this.nades) {
      const sub = 2, h = dt / sub;
      for (let k = 0; k < sub; k++) {
        n.vy -= 15 * h; const v = Math.hypot(n.vx, n.vy, n.vz), L = v * h; if (L < 1e-5) continue;
        const r = this.world.ray(n.x, n.y, n.z, n.vx / v, n.vy / v, n.vz / v, L + 0.08, false);
        if (r) { const t = Math.max(0, r.t - 0.08); n.x += n.vx / v * t; n.y += n.vy / v * t; n.z += n.vz / v * t; const dn = n.vx * r.nx + n.vy * r.ny + n.vz * r.nz, e = 1.42; n.vx = (n.vx - e * dn * r.nx) * 0.78; n.vy = (n.vy - e * dn * r.ny) * (r.ny ? 1 : 0.78); n.vz = (n.vz - e * dn * r.nz) * 0.78; if (-dn > 1.5) this.event({ k: 'bnc', x: +n.x.toFixed(1), y: +n.y.toFixed(1), z: +n.z.toFixed(1) }); } else { n.x += n.vx * h; n.y += n.vy * h; n.z += n.vz * h; }
      }
      if (this.time >= n.at) { n.dead = true; this.detonate(n); }
    }
    this.nades = this.nades.filter((n) => !n.dead); this.smokes = this.smokes.filter((s) => s.until > this.time);
  }
  detonate(n) {
    this.event({ k: 'det', w: n.w, x: +n.x.toFixed(2), y: +n.y.toFixed(2), z: +n.z.toFixed(2) });
    if (n.w === 'smoke') { this.smokes.push({ x: n.x, y: n.y + 1.4, z: n.z, until: this.time + 17 }); return; }
    const by = this.players.get(n.by);
    for (const p of [...this.players.values()]) {
      if (!p.alive) continue; const ey = eyeY(p.s), d = Math.hypot(p.s.x - n.x, p.s.y + 0.9 - n.y, p.s.z - n.z);
      const los = this.world.los(n.x, n.y + 0.15, n.z, p.s.x, ey, p.s.z) || this.world.los(n.x, n.y + 0.15, n.z, p.s.x, p.s.y + 0.7, p.s.z);
      if (n.w === 'he') { if (d < 7.5 && los && (!by || p.team !== by.team || p === by)) this.damage(p, by, 105 * Math.pow(1 - d / 7.5, 1.1), 'body', 'he', { x: n.x, y: p.s.y + 1, z: n.z }); } else if (los && d < 32) {
        const f = dirFrom(p.yaw, p.pitch), k = (f[0] * (n.x - p.s.x) + f[1] * (n.y - ey) + f[2] * (n.z - p.s.z)) / (Math.hypot(n.x - p.s.x, n.y - ey, n.z - p.s.z) || 1);
        const a = Math.min(1, 1.25 - d / 32) * (k > 0.35 ? 1 : k > -0.2 ? 0.55 : 0.22); if (p.bot) p.bot.blind = this.time + a * 3; else this.send(p, { t: 'flash', a: +a.toFixed(2) });
      }
    }
  }
  smokeBlocks(ax, ay, az, bx, by, bz) {
    for (const s of this.smokes) { const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz || 1, t = Math.max(0, Math.min(1, ((s.x - ax) * dx + (s.y - ay) * dy + (s.z - az) * dz) / l2)); if (Math.hypot(ax + dx * t - s.x, (ay + dy * t - s.y) * 1.2, az + dz * t - s.z) < 3.1) return true; }
    return false;
  }

  // ── belanja ──
  canBuy(p) { if (!p.alive || this.gg) return false; if (this.free) return true; if (this.phase === 'freeze') return true; if (this.phase !== 'live' || this.live - (this.until - this.time) > 20) return false; const c = this.map.SPAWNS[p.team][0]; return Math.hypot(p.s.x, p.s.z - c[2]) < 16; }
  buy(p, id) {
    if (!this.canBuy(p)) return this.send(p, { t: 'info', x: this.gg ? 'Di Gun Game senjata berganti sendiri' : 'Di luar waktu/area belanja' });
    const free = this.free, w = WEAPONS[id], g = GEAR[id]; let cost = 0;
    const no = (x) => this.send(p, { t: 'info', x });
    if (g) {
      if (g.team && g.team !== p.team) return; if (id === 'kit') { if (p.kit) return; cost = g.price; } else { if (p.armor >= 100 && (id === 'armor' || p.helmet)) return no('Rompi sudah lengkap'); cost = id === 'helmet' && p.armor >= 100 ? 350 : g.price; }
      if (!free && p.money < cost) return no('Uang tidak cukup'); if (id === 'kit') p.kit = true; else { p.armor = 100; if (id === 'helmet') p.helmet = true; }
    } else if (w && w.price) {
      if (w.type === 'nade') { if (p.inv[4].length >= 4 || p.inv[4].filter((x) => x === id).length >= (w.max || 1)) return no('Granat penuh'); } else if (p.inv[w.slot] === id) return;
      cost = w.price; if (!free && p.money < cost) return no('Uang tidak cukup');
      if (w.type === 'nade') p.inv[4].push(id); else { if (!free && p.inv[w.slot] && p.inv[w.slot] !== 'g2') this.dropGun(p, w.slot); p.inv[w.slot] = id; p.ammo[id] = [w.mag, w.reserve]; p.w = id; p.reloadAt = 0; p.burst = 0; p.nextFire = this.time + 0.4; if (w.slot === 1) p.want = id; }
    } else return;
    if (!free) p.money -= cost; this.send(p, { t: 'bought', i: id }); this.dirty = true;
  }
  chat(p, x, team) { x = String(x || '').replace(/[\x00-\x1f]/g, '').trim().slice(0, 120); if (!x || this.time - (p.lastChat || 0) < 0.6) return; p.lastChat = this.time; for (const q of this.players.values()) if (!team || q.team === p.team) this.send(q, { t: 'chat', n: p.name, tm: p.team, x, tt: team ? 1 : 0 }); }
}
