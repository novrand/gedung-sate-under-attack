// Uji otomatis: npm test. Menjalankan server sendiri di port lain, tanpa browser.
import { spawn } from 'node:child_process';
import { TINGKAT } from '../shared/mode.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { World, move, newState, BTN, eyeY } from '../shared/physics.js';
import { WEAPONS, WLIST, recoil } from '../shared/weapons.js';
import { lintasan } from '../shared/tembus.js';
import { MAPS } from '../shared/maps/index.js';
import { Room } from '../server/room.js';
import { Nav } from '../server/nav.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = 3499, wait = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0;
const ok = (c, t, x = '') => { console.log(`${c ? 'LULUS' : 'GAGAL'}  ${t}${x !== '' ? '  (' + x + ')' : ''}`); if (!c) bad++; };
const { boxes, SITES } = MAPS.sate, world = new World(boxes);

class Client {
  constructor(n) { this.n = n; this.msgs = []; this.st = null; this.seq = 0; this.cmds = []; this.maxErr = 0; this.bytes = 0; this.snaps = 0; }
  join(o) { return new Promise((res, rej) => { this.ws = new WebSocket(`ws://localhost:${PORT}/ws`); this.ws.on('open', () => this.send({ t: 'join', name: this.n, ...o })); this.ws.on('error', rej); this.ws.on('message', (b) => { const m = JSON.parse(b); if (m.t === 'hi') { this.hi = m; this.id = m.id; this.room = m.room; this.team = m.team; res(this); } else if (m.t === 'err') rej(Object.assign(new Error(m.x), m)); else if (m.t === 'spawn') { this.st = newState(m.x, m.y, m.z); this.yaw = m.yaw; this.cmds = []; this.fresh = true; } else if (m.t === 's') { this.bytes += b.length; this.snaps++; this.snap = m; if (m.ro) this.ro = m.ro; const s = m.me.s; if (s && this.st) { const n = { ...newState(), x: s[0], y: s[1], z: s[2], vx: s[3], vy: s[4], vz: s[5], ground: !!s[6], crouch: s[7], jumpHeld: !!s[8], h: this.st.h }; this.cmds = this.cmds.filter((c) => c[0] > m.me.a); for (const c of this.cmds) move(world, n, c[2], c[3], c[1] / 1000, WEAPONS[m.me.w].speed, m.ph === 'freeze'); if (!this.fresh) this.maxErr = Math.max(this.maxErr, Math.hypot(n.x - this.st.x, n.y - this.st.y, n.z - this.st.z)); this.fresh = false; Object.assign(this.st, n); } } else this.msgs.push(m); }); }); }
  send(m) { this.ws.send(JSON.stringify(m)); }
  step(btn, yaw = this.yaw) { const c = [++this.seq, 16, btn, +yaw.toFixed(4), 0]; move(world, this.st, btn, c[3], 0.016, WEAPONS[this.snap?.me.w || 'g2'].speed, this.snap?.ph === 'freeze'); this.cmds.push(c); this.send({ t: 'c', c: [c] }); }
  got(t) { return this.msgs.filter((m) => m.t === t); }
}

async function network() {
  const srv = spawn(process.execPath, ['server/index.js'], { cwd: ROOT, env: { ...process.env, PORT }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 40; i++) { try { if ((await fetch(`http://localhost:${PORT}/healthz`)).ok) break; } catch {} await wait(150); }
    for (const [u, c] of [['/', 200], ['/js/main.js', 200], ['/assets/probes-sate.bin', 200], ['/assets/probes-negara.bin', 200], ['/shared/map.js', 200], ['/shared/maps/negara.js', 200], ['/js/scenes/negara.js', 200], ['/vendor/three/build/three.module.js', 200], ['/../package.json', 404], ['/%2e%2e%2fserver/index.js', 403], ['/tidakada', 404]]) { const r = await fetch(`http://localhost:${PORT}${u}`); await r.arrayBuffer(); ok(r.status === c || (c === 403 && r.status === 404), 'HTTP ' + u, r.status); }
    const a = await new Client('Asep').join({ mode: 'dm', bots: false, create: true, team: 'blue' }), b = await new Client('Neng').join({ room: a.room, team: 'red' });
    ok(a.room === b.room && a.team === 'blue' && b.team === 'red', 'Dua pemain masuk ruang yang sama lewat kode', a.room); await wait(300);
    ok(a.ro?.length === 2 && a.snap.p.some((q) => q[0] === a.id), 'Keduanya ada di daftar pemain');
    const full = await Promise.all(Array.from({ length: 8 }, (_, i) => new Client('P' + i).join({ room: a.room }))); await wait(250);
    const cnt = (t) => a.ro.filter((p) => p[2] === t).length; ok(cnt('red') === 5 && cnt('blue') === 5, '10 pemain terbagi 5 lawan 5', cnt('blue') + '/' + cnt('red'));
    let penuh = ''; try { await new Client('X').join({ room: a.room }); } catch (e) { penuh = e.message; } ok(/penuh/i.test(penuh), 'Pemain ke-11 ditolak', penuh);
    const all = [a, b, ...full], x0 = all.map((c) => [c.st.x, c.st.z]); for (const c of all) { c.maxErr = 0; c.yr = Math.random() * 6; } const T = Date.now(); let k = 0; while (Date.now() - T < 6000) { const want = (Date.now() - T) / 16; while (k < want) { k++; for (const c of all) if (c.st && c.snap?.me.s) c.step(BTN.F | (k % 90 === 0 ? BTN.JUMP : 0) | (k % 300 > 240 ? BTN.DUCK : 0), (c.yr += 0.01)); } await wait(5); } await wait(200);
    ok(Math.max(...all.map((c) => c.maxErr)) < 0.02, 'Prediksi gerak klien sama dengan server (10 pemain, 6 dtk)', 'selisih maks ' + Math.max(...all.map((c) => c.maxErr)).toFixed(4) + ' m'); ok(all.every((c, i) => Math.hypot(c.st.x - x0[i][0], c.st.z - x0[i][1]) > 0.3), 'Semua pemain bergerak');
    ok(a.snaps / 7 > 20, 'Laju snapshot', (a.snaps / 7).toFixed(1) + ' per detik, ' + (a.bytes / a.snaps / 1024).toFixed(1) + ' KB per snapshot, sekitar ' + Math.round(a.bytes / a.snaps * 30 / 1024) + ' KB/dtk'); 
    { const m0 = a.snap.me.am[0]; a.send({ t: 'f', n: 5, y: 0, p: 0, at: a.snap.T, b: 0 }); await wait(200); ok(a.snap.me.am[0] === m0 - 1, 'Tembakan lewat jaringan diterima server', m0 + ' → ' + a.snap.me.am[0]); }
    a.send({ t: 'm', x: 'halo <b>' }); await wait(120); ok(b.got('chat').some((m) => m.x === 'halo <b>'), 'Obrolan sampai ke pemain lain');
    a.ws.send('bukan json'); a.ws.send('[]'); a.send({ t: 'c', c: [[a.seq + 1, 1e9, 1, 'x', null]] }); a.send({ t: 'w', w: '__proto__' }); a.send({ t: 'b', i: 'constructor' }); a.send({ t: 'f', y: {}, p: [] }); a.send({ t: 'rd', i: '__proto__' }); a.send({ t: 'rd' }); a.send({ t: 'pk', d: {} }); await wait(200); ok(a.ws.readyState === 1 && (await fetch(`http://localhost:${PORT}/healthz`)).ok, 'Pesan rusak tidak menjatuhkan server');
    { // ruang di tempat lain
      const s = await new Client('Lingga').join({ map: 'negara', mode: 'dm', bots: false }); await wait(200); const l = await (await fetch(`http://localhost:${PORT}/api/rooms`)).json(); ok(s.room !== a.room && l.find((r) => r.id === s.room)?.map === 'negara' && l.find((r) => r.id === a.room)?.map === 'sate', 'Main sekarang tidak mencampur pemain dari tempat berbeda');
      let e = {}; try { await new Client('Y').join({ room: s.room, map: 'sate' }); } catch (x) { e = x; } ok(e.map === 'negara' && e.room === s.room, 'Kode ruang di tempat lain dijawab dengan nama tempatnya', e.x); const t = await new Client('Z').join({ room: s.room, map: 'negara' }); ok(t.room === s.room, 'Masuk lewat kode setelah tempatnya cocok'); s.send({ t: 'bye' }); t.send({ t: 'bye' });
    }
    { // koneksi putus lalu kembali, lewat jaringan
      const bot = (await new Client('Q').join({ mode: 'bomb', create: true, priv: true })), id = bot.id, key = bot.hi.key, room = bot.room; await wait(200); ok(!JSON.stringify(bot.msgs.concat(bot.ro, bot.snap)).includes(key), 'Kunci kembali tidak ikut tersiar'); bot.ws.terminate(); await wait(300);
      const c = await new Client('Q').join({ room, key, mode: 'bomb' }); await wait(200); ok(c.id === id && c.hi.back === 1 && c.hi.priv && c.st, 'Pemain yang terputus kembali ke tempatnya'); c.step(BTN.F); await wait(200); ok(c.snap.me.a === 1, 'Gerakannya diterima lagi setelah kembali');
      let kode = 0; c.ws.on('close', (k) => (kode = k)); const d = await new Client('Q').join({ room, key, mode: 'bomb' }); await wait(200); ok(d.id === id && kode === 4001 && d.ro?.length === 10, 'Koneksi kedua menggantikan yang lama, tidak menambah pemain', kode);
      const e = await new Client('Q').join({ room, key: 'ngawur', mode: 'bomb' }); ok(e.id !== id && !e.hi.back, 'Kunci yang salah masuk sebagai pemain baru'); e.send({ t: 'bye' }); d.send({ t: 'bye' });
    }
    { const g = await new Client('Gg').join({ mode: 'gg', bots: false }); await wait(200); ok(g.hi.mode === 'gg' && g.snap.me.w === TINGKAT[0] && g.room !== a.room, 'Gun Game bisa dimainkan lewat jaringan'); const h = await new Client('Gh').join({ mode: 'gg' }); ok(h.room === g.room, 'Main cepat masuk ke ruang dengan mode yang sama'); g.send({ t: 'bye' }); h.send({ t: 'bye' }); }
    { // voting lewat jaringan
      const x = await new Client('X').join({ mode: 'dm', create: true, priv: true, cid: 'x1' }), y1 = await new Client('Y').join({ room: x.room, cid: 'y1' }), z1 = await new Client('Z').join({ room: x.room, cid: 'z1' }); let kode = 0; z1.ws.on('close', (k) => (kode = k));
      x.send({ t: 'vk', id: z1.id }); await wait(150); y1.send({ t: 'v', y: 1 }); await wait(300); ok(kode === 4003, 'Pemain dikeluarkan lewat voting', kode);
      const coba = async (o) => { try { return (await new Client('Z').join({ room: x.room, ...o })).room; } catch (e) { return e.message; } }; ok(/voting/.test(await coba({ cid: 'z1', key: z1.hi.key })), 'Ia ditolak saat mencoba kembali, juga dengan kunci lamanya'); ok(await coba({ cid: 'lain' }) === x.room, 'Pemain lain tetap bisa masuk'); ok(!JSON.stringify([x.msgs, x.snap, x.ro]).includes('y1"'), 'Tanda browser pemain lain tidak ikut tersiar'); x.send({ t: 'bye' }); y1.send({ t: 'bye' });
    }
    for (const c of all) c.send({ t: 'bye' }); await wait(400); ok((await (await fetch(`http://localhost:${PORT}/api/rooms`)).json()).length === 0, 'Ruang kosong dihapus');
  } finally { srv.kill(); }
}

async function rules() {
  for (const id in MAPS) { // tiap peta: titik muncul bebas, dan semua tujuan bot terjangkau dari kedua markas
    const m = MAPS[id], w = new World(m.boxes), n = new Nav(w, m.NAV), S = m.SPAWNS, salah = [], cek = (nm, p) => { const [x, y, z] = p, a = n.nearest(x, y, z); if (!w.free(x, y + 0.01, z, 1.8)) salah.push(nm + ' terhalang'); else if (w.overlap(x - 0.3, y - 0.05, z - 0.3, x + 0.3, y - 0.001, z + 0.3) < 0) salah.push(nm + ' melayang'); else if (a < 0 || !['red', 'blue'].every((t) => n.path(...S[t][0].slice(0, 3), x, y, z))) salah.push(nm + ' tak terjangkau'); };
    for (const t of ['red', 'blue']) { if (S[t].length < 5) salah.push('titik muncul kurang'); S[t].forEach((p, i) => cek(t + i, p)); } m.DM_SPAWNS.forEach((p, i) => cek('dm' + i, p)); for (const k in m.SITES) cek('situs ' + k, m.SITES[k].c); for (const k in m.HOLDS) m.HOLDS[k].forEach((p, i) => cek('jaga ' + k + i, p)); for (const k in m.ROUTES) m.ROUTES[k].forEach((r, i) => r.forEach((p, j) => cek(`rute ${k}${i}.${j}`, p)));
    ok(!salah.length, `Peta ${m.NAME}: semua titik penting bebas dan terjangkau`, salah.join(', ') || n.n + ' titik jalan');
  }
  const mk = (mode, map = 'sate') => { const r = new Room('T', { mode, map, bots: false }, () => {}); const ws = () => ({ readyState: 1, out: [], send(s) { this.out.push(JSON.parse(s)); } }); const a = r.join(ws(), 'A', 'blue'), b = r.join(ws(), 'B', 'red'); return { r, a, b }; };
  const put = (p, x, y, z) => { p.s = newState(x, y, z); p.hist = []; }, adv = async (r, s) => { r.time += s; r.loop(); };
  { // tembakan & kompensasi lag
    const { r, a, b } = mk('dm'); clearInterval(r.timer); r.time += 5; put(a, -8, -1.5, 60); put(b, 8, -1.5, 60); a.inv[1] = 'ss2'; a.ammo.ss2 = [30, 90]; a.w = 'ss2'; b.hp = 100; const aim = (dx) => Math.atan2(-(dx), 0.0001) ;
    const yaw = (x) => Math.atan2(-(x - a.s.x), -(b.s.z - a.s.z)); ok(r.fire(a, { n: 7, y: yaw(8), p: Math.atan2(1.2 - 1.64, 16), at: r.time, b: 0 }) && b.hp < 100, 'Peluru klien mengenai lawan', 'nyawa ' + b.hp); ok(a.ws.out.some((m) => m.t === 'hit'), 'Penembak mendapat konfirmasi kena');
    // lawan bergerak: posisi lama terlihat 150 ms lalu
    b.hist = []; const t0 = r.time; for (let i = 0; i <= 10; i++) b.hist.push([t0 + i * 0.033, 8, -1.5, 60 - 4 + i * 0.4, 0, 0]); r.time = t0 + 0.33; b.s.z = 60; a.nextFire = 0; a.burst = 0; const hp = b.hp, zv = 60 - 4 + (0.33 - 0.15) / 0.033 * 0.4; r.fire(a, { n: 9, y: Math.atan2(-(8 - a.s.x), -(zv - a.s.z)), p: Math.atan2(1.2 - 1.64, 16.1), at: r.time - 0.15, b: 0 }); ok(b.hp < hp, 'Kompensasi lag 150 ms', 'nyawa ' + b.hp);
    a.s.z = b.s.z = 60; b.hist = []; b.hp = 100; b.armor = 0; a.nextFire = 0; a.burst = 0; r.fire(a, { n: 7, y: yaw(8), p: Math.atan2(1.66 - 1.64, 16), at: r.time, b: 0 }); ok(!b.alive && a.k === 1, 'Tembakan kepala melumpuhkan'); r.close();
  }
  { // anti kecurangan: 1,2 dtk gerakan dikirim sekaligus
    const { r, a } = mk('dm'); clearInterval(r.timer); put(a, 0, -1.5, 60); a.budget = 0.35; r.cmds(a, Array.from({ length: 24 }, (_, i) => [i + 1, 50, BTN.F, Math.PI / 2, 0])); const d = Math.hypot(a.s.x, a.s.z - 60); ok(d < 2.2, 'Gerak yang dipercepat ditolak', d.toFixed(2) + ' m, bukan ' + (6 * 1.2).toFixed(1) + ' m'); r.close();
  }
  for (const [id, k] of [['sate', 'A'], ['negara', 'A'], ['negara', 'B']]) { // pasang & jinakkan
    const SITES = MAPS[id].SITES, { r, a, b } = mk('bomb', id); clearInterval(r.timer); const go = (t) => { for (let i = 0; i < t * 60; i++) { r.last = performance.now() - 1000 / 60; r.loop(); } }; go(8.2); ok(r.phase === 'live', 'Ronde dimulai setelah masa bersiap', r.phase); const c = SITES[k].c; put(b, c[0] + 3, c[1], c[2] + 3); b.inv[5] = true; r.bomb = { st: 'carried', by: b.id }; b.btn = BTN.USE; go(3.4); ok(r.phase === 'planted' && r.bomb.site === k, `Bom terpasang di situs ${k} ${MAPS[id].NAME}`); b.btn = 0; put(a, c[0] + 3, c[1], c[2] + 3); a.kit = true; a.btn = BTN.USE; go(4.3); ok(r.bomb.st === 'defused' && r.score.blue === 1, 'Bom dijinakkan dengan kit, biru menang'); a.btn = 0; go(5.2); ok(r.round === 2, 'Ronde berikutnya dimulai'); go(8.1); put(b, c[0] + 3, c[1], c[2] + 3); b.inv[5] = true; r.bomb = { st: 'carried', by: b.id }; b.btn = BTN.USE; go(3.4); b.btn = 0; go(40.2); ok(r.score.red === 1, 'Bom meledak, merah menang'); r.close();
  }
  { // senjata di lantai: gugur, pungut otomatis, tukar dengan E, buang dengan G, sisa peluru ikut terbawa
    const { r, a, b } = mk('bomb'); clearInterval(r.timer); const go = (t) => { for (let i = 0; i < t * 60; i++) { r.last = performance.now() - 1000 / 60; r.loop(); } }; go(8.2);
    const c = r.join({ readyState: 1, out: [], send(s) { this.out.push(JSON.parse(s)); } }, 'C', 'blue'); put(a, -8, -1.5, 60); put(b, 8, -1.5, 60); put(c, 0, -1.5, 66);
    b.inv[1] = 'ss1'; b.ammo.ss1 = [7, 40]; b.w = 'ss1'; r.damage(b, a, 500, 'head', 'g2', { x: 8, y: 0, z: 60 }); const d = r.drops[0], mati = b.ws.out.find((m) => m.t === 'dead');
    ok(r.drops.length === 1 && d.w === 'ss1' && !b.inv[1] && d.y < -1.4, 'Senjata pemain yang gugur jatuh ke lantai'); ok(mati?.by === a.id && mati.hp === a.hp && mati.in[0] === 100 && mati.in[1] === 1, 'Pemain yang gugur menerima info pembunuhnya', JSON.stringify(mati));
    r.phase = 'live'; r.until = r.time + 60; put(a, d.x + 0.3, -1.5, d.z); go(0.2); ok(a.inv[1] === 'ss1' && a.ammo.ss1[0] === 7 && a.w === 'ss1' && !r.drops.length, 'Senjata terpungut saat dilewati, dengan sisa pelurunya');
    a.yaw = 0; r.dropHeld(a); go(0.2); ok(!a.inv[1] && a.w === 'g2' && r.drops.length === 1, 'G menjatuhkan senjata tanpa langsung memungutnya lagi'); a.inv[1] = 'pm3'; a.ammo.pm3 = [30, 120]; a.w = 'pm3'; r.pick(a); ok(a.inv[1] === 'ss1' && r.drops.length === 1 && r.drops[0].w === 'pm3', 'E menukar senjata');
    a.s.x += 20; ok(!r.pick(a) && a.inv[1] === 'ss1', 'Senjata yang jauh tidak bisa diambil');
    r.radio(a, 3); const n = (p) => p.ws.out.filter((m) => m.t === 'rd').length; ok(n(a) === 1 && n(c) === 1 && n(b) === 0, 'Radio hanya sampai ke rekan setim'); r.radio(a, 3); r.time += 2; r.radio(a, 99); r.radio(a, 'x'); ok(n(c) === 1, 'Radio beruntun dan nomor ngawur ditolak'); r.close();
  }
  { // kill beruntun, pembuka ronde, dan perintah radio ke bot
    const r = new Room('K', { mode: 'bomb' }, () => {}); clearInterval(r.timer); const a = r.join({ readyState: 1, send() {} }, 'A', 'blue'), ev = []; r.event = (e) => ev.push(e); const go = (t) => { for (let i = 0; i < t * 60; i++) { r.last = performance.now() - 1000 / 60; r.loop(); } }; go(8.1); ev.length = 0;
    const l = r.team('red'); r.damage(l[0], a, 500, 'body', 'ss2'); r.time += 3; r.damage(l[1], a, 500, 'body', 'ss2'); r.time += 9; r.damage(l[2], a, 500, 'body', 'ss2'); const k = ev.filter((e) => e.k === 'kill' && e.by === a.id); ok(k.map((e) => e.n).join() === '1,2,1' && k[0].f && !k[1].f, 'Kill beruntun dihitung dan putus setelah jeda', k.map((e) => e.n).join());
    r.radio(a, 1); const ikut = r.team('blue').filter((p) => p.bot?.order); ok(ikut.length === 2 && ikut.every((p) => p.bot.order.who === a), 'Dua bot terdekat menuruti "Ikuti saya"'); r.close();
  }
  { // tempat pemain yang terputus: disimpan, lalu dilepas
    let tutup = 0; const ws = () => ({ readyState: 1, out: [], send(s) { this.out.push(JSON.parse(s)); } }), r = new Room('S', { mode: 'bomb' }, () => tutup++); clearInterval(r.timer); const go = (t) => { for (let i = 0; i < t * 60; i++) { r.last = performance.now() - 1000 / 60; r.loop(); } };
    const a = r.join(ws(), 'A', 'red'), b = r.join(ws(), 'B', 'blue'); go(8.2); a.k = 3; a.money = 4321; a.inv[1] = 'ss1'; a.ammo.ss1 = [9, 20]; a.w = 'ss1'; for (const p of r.players.values()) p.inv[5] = false; a.inv[5] = true; r.bomb = { st: 'carried', by: a.id }; for (const p of [...r.players.values()]) if (p.bot) p.bot.think = () => {};
    put(a, 0, 1, 66); a.s.ground = false; r.detach(a, 60); go(1.5); ok(r.players.has(a.id) && a.s.ground && a.s.y < -1.4 && !a.inv[5] && r.bomb.st === 'dropped' && r.team('red').length === 5, 'Terputus: badan mendarat, bom lepas, tempat tidak diisi bot'); ok(r.roster().find((p) => p[0] === a.id)[12] === 1, 'Papan skor menandai yang terputus');
    r.attach(a, ws()); go(0.1); ok(a.k === 3 && a.money === 4321 && a.inv[1] === 'ss1' && a.ammo.ss1[0] === 9 && a.inv[5] && !a.away, 'Kembali: skor, uang, senjata, dan bom di kakinya utuh');
    r.detach(a, 2); go(3); ok(!r.players.has(a.id) && r.team('red').length === 5 && r.team('red').every((p) => p.bot), 'Tidak kembali: tempatnya diisi bot'); r.detach(b, 1); go(2); ok(tutup === 1, 'Ruang ditutup bila tidak ada yang kembali'); r.close();
    const q = mk('dm'); clearInterval(q.r.timer); q.a.alive = false; q.r.detach(q.a, 60); for (let i = 0; i < 300; i++) { q.r.last = performance.now() - 1000 / 60; q.r.loop(); } ok(!q.a.alive, 'Deathmatch: yang terputus tidak dimunculkan lagi sebagai sasaran'); q.r.attach(q.a, ws()); for (let i = 0; i < 240; i++) { q.r.last = performance.now() - 1000 / 60; q.r.loop(); } ok(q.a.alive, 'Deathmatch: muncul lagi setelah kembali'); q.r.close();
  }
  { // pemain keluar saat jeda: bot penggantinya harus punya tugas
    let salah = 0, err = ''; const ws = () => ({ readyState: 1, send() {}, close() {} });
    for (let k = 0; k < 6; k++) { const r = new Room('B', { mode: 'bomb' }, () => {}); clearInterval(r.timer); const h = []; for (let i = 0; i < 6; i++) h.push(r.join(ws(), 'P' + i, i % 2 ? 'red' : 'blue')); for (const p of h.slice(1)) r.leave(p); for (const p of r.players.values()) if (p.bot && (!p.bot.site || (p.team === 'blue' && !p.bot.spot))) salah++; try { for (let i = 0; i < 1200; i++) { r.last = performance.now() - 1000 / 60; r.loop(); } } catch (e) { err = e.message; } r.close(); }
    ok(!salah && !err, 'Bot pengganti saat jeda mendapat tugas', err || salah + ' tanpa tugas');
  }
  { // error di satu ruang tidak menjalar
    let tutup = 0; const r = new Room('E', { mode: 'dm', bots: false }, () => tutup++), ce = console.error; clearInterval(r.timer); r.loop = () => { throw new Error('uji'); }; console.error = () => {}; let lolos = true; try { for (let i = 0; i < 60; i++) r.step(); } catch { lolos = false; } console.error = ce; r.close(); ok(lolos && tutup === 1, 'Error di satu ruang hanya menutup ruang itu');
  }
}
// peluru menembus bahan tipis, dan tempat latihan menembak
function tembusLatih() {
  const W = (m, t, x = 5) => new World([{ a: [x, 0, -5], b: [x + t, 4, 5], m }]), L = (w, id) => lintasan(w, WEAPONS[id], [0, 1.6, 0], [1, 0, 0], 40), ke = (w, id) => { const S = L(w, id); return S.length > 1 ? S[1].k : 0; };
  const papan = W('wood', 0.06), dinding = W('plaster', 0.6), peti = W('wood', 1.2);
  ok(['g2', 'pm3', 'ss2', 'spr3'].every((i) => ke(papan, i) > 0.4), 'Papan 6 cm ditembus pistol sampai SPR-3', ['g2', 'pm3', 'ss2', 'spr3'].map((i) => ke(papan, i).toFixed(2)).join(' '));
  ok(WLIST.every((i) => L(dinding, i).length === 1), 'Tembok tebal menahan semua senjata');
  ok(L(peti, 'ss2').length === 1 && L(peti, 'g2').length === 1 && L(W('stone', 0.3), 'ss2').length === 1, 'Peti besar dan batu menahan senapan');
  ok(ke(W('wood', 0.4), 'ss2') > 0 && !ke(W('wood', 0.4), 'g2') && ke(W('wood', 0.4), 'ss2') < ke(papan, 'ss2'), 'Makin tebal makin lemah, pistol berhenti lebih dulu');
  { const S = L(papan, 'ss2'); ok(Math.abs(S[0].b - 5) < 1e-6 && Math.abs(S[1].a - 5.06) < 1e-3 && S[1].out.nx === 1 && S[0].hit.nx === -1, 'Lubang masuk dan keluar di permukaan yang benar'); }
  ok(['knife', 'he'].every((i) => L(papan, i).length === 1), 'Pisau dan granat tidak menembus');
  for (const map of Object.keys(MAPS)) {
    const M = MAPS[map], w = new World(M.boxes), out = [], ws = { readyState: 1, send: (x) => out.push(JSON.parse(x)) }, r = new Room('L', { mode: 'latih', map }, () => {}); clearInterval(r.timer); const go = (t) => { for (let i = 0; i < t * 60; i++) { r.last = performance.now() - 1000 / 60; r.loop(); } };
    const p = r.join(ws, 'A', 'red'), T = r.team('red'); go(0.5);
    ok(p.team === 'blue' && T.length === M.LATIHAN.T.length && T.every((q) => q.alive && q.s.ground), map + ': pemain di tim biru, semua sasaran berdiri di tanah', T.length + ' sasaran');
    const y = p.s.y + 1.64, los = (q) => w.los(p.s.x, y, p.s.z, q.s.x, q.s.y + (q.s.crouch ? 0.9 : 1.3), q.s.z); ok(T.every((q) => los(q) !== !!q.bot.d.tembus), map + ': sasaran terbuka terlihat, yang di balik bahan tipis tidak', T.filter((q) => los(q) === !!q.bot.d.tembus).map((q) => q.name).join());
    const kuat = T.filter((q) => q.bot.d.tembus).map((q) => { const o = [p.s.x, y, p.s.z], v = [q.s.x - o[0], q.s.y + (q.s.crouch ? 0.8 : 1.2) - y, q.s.z - o[2]], D = Math.hypot(...v), g = lintasan(w, WEAPONS.ss2, o, v.map((e) => e / D), D).find((e) => e.b >= D - 0.4); return g ? g.k : 0; }); ok(kuat.every((k) => k > 0.5), map + ': SS2 cukup kuat menembus pelindung sasaran', kuat.map((k) => k.toFixed(2)).join(' '));
    const bidik = (q) => { const dx = q.s.x - p.s.x, dz = q.s.z - p.s.z, dy = q.s.y + (q.s.crouch ? 0.85 : 1.2) - y; p.yaw = Math.atan2(-dx, -dz); return { y: p.yaw, p: Math.atan2(dy, Math.hypot(dx, dz)) }; };
    r.buy(p, 'spr3'); go(1.5); p.scope = true; p.btn = BTN.SCOPE; const x = T.find((q) => q.bot.d.tembus); let n = 0; while (x.alive && n < 30) { n++; p.s.vx = p.s.vz = 0; p.burst = 0; p.nextFire = 0; p.ammo.spr3 = [5, 5]; r.fire(p, { ...bidik(x), n, s: 1, z: 1, b: 0 }); go(0.05); }
    ok(!x.alive && out.some((m) => m.t === 'hit' && m.tb) && out.some((m) => m.t === 's' && m.e?.some((e) => e.k === 'kill' && e.tb)), map + ': sasaran di balik bahan tipis bisa dilumpuhkan', n + ' tembakan');
    ok(p.lat[0] === n && p.lat[1] > 0 && p.lat[2] === 1, map + ': tembakan, kena, dan lumpuh tercatat', p.lat.join('/')); go(2); ok(x.alive, map + ': sasaran berdiri lagi');
    const a0 = T.filter((q) => q.bot.d.to).map((q) => [q.s.x, q.s.z]); let mx = [0, 0]; for (let i = 0; i < 40; i++) { go(0.25); T.filter((q) => q.bot.d.to).forEach((q, j) => (mx[j] = Math.max(mx[j], Math.hypot(q.s.x - a0[j][0], q.s.z - a0[j][1])))); } ok(mx.every((d) => d > 2.5), map + ': sasaran bergerak mondar-mandir', mx.map((d) => d.toFixed(1)).join(' / ') + ' m');
    ok(p.hp === 100 && r.phase === 'live' && r.mode === 'latih', map + ': sasaran tidak membalas');
    r.mulaiUji(p); go(3.1); p.nextFire = 0; p.ammo.spr3 = [5, 5]; r.fire(p, { ...bidik(T[0]), n: 99, b: 0 }); go(30); const u = out.filter((m) => m.t === 'uji'); ok(u.length === 1 && u[0].n[0] === 1 && !p.uji, map + ': uji 30 detik berakhir dan hasilnya dikirim', u[0]?.n.join('/'));
    p.ammo.spr3 = [0, 5]; for (let i = 0; i < 3; i++) { p.ammo.spr3[0] = 0; r.reload(p); go(WEAPONS.spr3.reload + 0.2); } ok(p.ammo.spr3[0] === WEAPONS.spr3.mag && p.ammo.spr3[1] === WEAPONS.spr3.reserve, map + ': peluru cadangan tidak habis');
    r.changeTeam(p, 'red'); ok(p.team === 'blue', map + ': tidak bisa pindah ke tim sasaran');
  }
}
// musuh di balik tembok tidak dikirim, dan voting mengeluarkan pemain
function pandanganVote() {
  const ruang = (mode, map, n) => { const r = new Room('P', { mode, map, bots: false }, () => {}); clearInterval(r.timer); const l = Array.from({ length: n }, (_, i) => { const ws = { readyState: 1, out: [], send(x) { this.out.push(JSON.parse(x)); }, close(c) { this.kode = c; } }, p = r.join(ws, 'P' + i, i % 2 ? 'red' : 'blue'); p.cid = 'c' + i; p.ip = '10.0.0.' + i; return p; }); return { r, l, go: (t) => { for (let i = 0; i < t * 60; i++) { r.last = performance.now() - 1000 / 60; r.loop(); } } }; };
  const put = (p, x, y, z) => { p.s = newState(x, y, z); }, akhir = (p) => p.ws.out.filter((m) => m.t === 's').at(-1), ada = (p, q) => akhir(p).p.find((e) => e[0] === q.id), kej = (p, k) => p.ws.out.flatMap((m) => m.e || []).filter((e) => e.k === k);
  { // Gedung Sate: dua orang di halaman depan (terbuka), lalu satu pindah ke dalam gedung
    const { r, l: [a, b, c], go } = ruang('dm', 'sate', 3); go(0.2); put(a, -8, -1.5, 60); put(b, 8, -1.5, 60); put(c, 20, -1.5, 70); b.inv[1] = 'ss1'; go(0.2);
    ok(ada(a, b) && ada(b, a), 'Musuh di tempat terbuka dikirim'); ok(ada(a, b)[8] === 0 && ada(a, c)[8] === 100, 'Nyawa musuh dirahasiakan, nyawa rekan tidak');
    put(b, -30, 1.2, -4); go(0.4); ok(ada(a, b), 'Musuh yang baru hilang masih dikirim sebentar'); go(0.6);
    ok(!ada(a, b) && ada(a, c), 'Musuh di dalam gedung tidak dikirim, rekan tetap'); ok(!JSON.stringify(akhir(a)).includes(b.s.x.toFixed(3)), 'Letaknya tidak bocor lewat bagian lain');
    a.ws.out.length = 0; r.event({ k: 'rl', id: b.id }); r.event({ k: 'bl', id: b.id, x: 1, y: 1, z: 1, h: 0 }); go(0.1); ok(!kej(a, 'rl').length && !kej(a, 'bl').length, 'Suara jauh dan darah musuh tersembunyi tidak dikirim');
    put(a, -30, 1.2, 9); put(b, -30, 6.4, 8.6); go(1); const tutup = !ada(a, b); a.ws.out.length = 0; b.budget = 9; for (let i = 0; i < 60; i++) { r.drive(b, BTN.F, 1 / 60); } go(0.05); const st = kej(a, 'st'); ok(tutup && st.length > 0 && st.every((e) => e.q.length === 3 && e.q[0] % 2 === 0 && e.q[2] % 2 === 0), 'Langkah musuh di lantai atas terdengar, letaknya kasar', st.length + ' langkah');
    put(a, -8, -1.5, 60); put(b, 8, -1.5, 60); go(0.2); a.ws.out.length = 0; r.drive(b, BTN.F, 0.05); r.event({ k: 'st', id: b.id, m: 'grass' }); go(0.05); ok(!kej(a, 'st').length, 'Langkah musuh yang terlihat tidak dikirim dobel');
    a.ws.out.length = 0; b.prot = a.prot = 0; r.damage(a, b, 10, 'body', 'ss1', { x: -8, y: 0, z: 60 }); const o = a.ws.out.find((m) => m.t === 'ouch'); ok(Math.abs(Math.hypot(o.x - a.s.x, o.z - a.s.z) - 20) < 0.2 && o.x > a.s.x, 'Korban tahu arah tembakan, bukan letak penembak');
    put(b, -30, 1.2, -4); go(1); r.damage(b, a, 500, 'head', 'g2'); go(0.05); ok(ada(a, b) && !(ada(a, b)[6] & 1), 'Musuh yang gugur dikirim supaya jasadnya ada di tempatnya');
  }
  { // mode bom: uang dan pembawa bom lawan, bom di lantai
    const { r, l: [a, b], go } = ruang('bomb', 'negara', 2); go(9); const ro = (p) => p.ws.out.filter((m) => m.ro).at(-1).ro; r.dirty = true; go(0.05); const bi = (p, q) => ro(p).find((e) => e[0] === q.id);
    ok(b.inv[5] && bi(b, b)[11] === 1 && bi(a, b)[11] === 0 && bi(a, b)[7] === 0 && bi(a, a)[7] > 0, 'Uang dan pembawa bom lawan dirahasiakan'); ok(!kej(a, 'bomb').length, 'Kabar pengambilan bom hanya untuk tim merah');
    r.dropHeld(b); if (r.bomb.st !== 'dropped') r.dropBomb(b); put(b, 60, 0, 60); go(0.05); ok(akhir(b).bm?.[0] === 1 && !akhir(a).bm, 'Bom yang jatuh jauh di balik tembok tidak dikirim ke tim biru');
  }
  for (const map of Object.keys(MAPS)) { // yang benar terlihat tidak boleh terlewat: bandingkan dengan garis pandang sesungguhnya, dengan jeda jaringan
    const r = new Room('T', { mode: 'dm', map }, () => {}); clearInterval(r.timer); const w = new World(MAPS[map].boxes), log = [], snap = r.snapshot.bind(r); r.join({ readyState: 1, send() {} }, 'A', 'blue').ws = null;
    r.snapshot = () => { snap(); const P = [...r.players.values()], S = new Set(); for (const v of P) { v.ping = 60; if (v.alive) for (const e of P) if (e.alive && e.team !== v.team && r.mata.boleh(v, e, r.time, [])) S.add(v.id + '/' + e.id); } log.push({ S, P: new Map(P.map((p) => [p.id, [p.s.x, p.s.y, p.s.z, eyeY(p.s), p.alive, p.team, 1 - 0.29 * p.s.crouch]])) }); };
    for (let i = 0; i < 60 * 60; i++) { r.last = performance.now() - 1000 / 60; r.loop(); r.ev.length = 0; } let lihat = 0, lewat = 0, semua = 0, sembunyi = 0;
    for (let i = 0; i + 5 < log.length; i++) for (const [vi, v0] of log[i].P) { const v = log[i + 5].P.get(vi); if (!v0[4] || !v?.[4] || Math.hypot(v[0] - v0[0], v[2] - v0[2]) > 3) continue; for (const [ei, e] of log[i].P) if (e[4] && e[5] !== v[5]) { const s = log[i].S.has(vi + '/' + ei); semua++; if (!s) sembunyi++; if ([1.68, 1.2, 0.4].some((h) => w.los(v[0], v[3], v[2], e[0], e[1] + h * e[6], e[2]))) { lihat++; if (!s) lewat++; } } }
    ok(lihat > 500 && lewat / lihat < 0.01 && sembunyi / semua > 0.4, map + ': musuh yang terlihat selalu sampai, sisanya disembunyikan', `terlewat ${(lewat / lihat * 100).toFixed(2)}%, tersembunyi ${Math.round(sembunyi / semua * 100)}% waktu`);
  }
  { // voting
    const { r, l, go } = ruang('dm', 'sate', 5), [a, b, c, d, e] = l, V = (p) => p.ws?.out.filter((m) => m.t === 'vote'), info = (p) => p.ws.out.filter((m) => m.t === 'info').at(-1)?.x || '';
    r.mulaiVote(a, a.id); r.mulaiVote(a, 9999); ok(!r.vote, 'Tidak bisa mengusulkan diri sendiri atau pemain yang tidak ada'); r.mulaiVote(a, e.id); ok(r.vote?.p === e && V(b).at(-1).butuh === 3, 'Voting dimulai, butuh lebih dari separuh', '3 dari 4 pemilih');
    r.suara(e, true); r.suara(a, true); r.suara(b, true); r.suara(b, true); ok(r.players.has(e.id) && r.vote.y.size === 2, 'Satu orang satu suara, yang diusulkan tidak ikut memilih'); r.mulaiVote(b, c.id); ok(/Masih ada/.test(info(b)), 'Hanya satu voting dalam satu waktu');
    const w = e.ws; r.suara(c, true); ok(!r.players.has(e.id) && !r.vote && w.kode === 4003 && /dikeluarkan/.test(V(a).at(-1).x), 'Suara cukup: pemain dikeluarkan');
    ok(r.dilarang('c4', '') > 500 && r.dilarang('', '10.0.0.4') && !r.dilarang('lain', '10.0.0.9') && !r.dilarang('', ''), 'Yang dikeluarkan tidak bisa langsung masuk lagi'); r.time += 601; ok(!r.dilarang('c4', '10.0.0.4'), 'Larangan berakhir setelah 10 menit');
    r.mulaiVote(a, d.id); r.suara(b, false); r.suara(c, false); ok(r.players.has(d.id) && !r.vote, 'Ditolak: pemain tetap'); r.mulaiVote(a, d.id); ok(!r.vote && /ditolak/.test(info(a)), 'Usulan yang gagal harus menunggu satu menit');
    r.mulaiVote(b, d.id); go(21); ok(!r.vote && r.players.has(d.id), 'Waktu habis tanpa cukup suara: pemain tetap'); r.mulaiVote(c, d.id); r.leave(d); ok(!r.vote, 'Voting batal bila yang diusulkan keluar'); r.leave(c); r.mulaiVote(a, b.id); r.time += 100; r.mulaiVote(a, b.id); ok(!r.vote && /minimal tiga/.test(info(a)), 'Berdua saja tidak bisa voting');
    const s = ruang('dm', 'sate', 4); for (const p of s.l) p.ip = '10.0.0.1'; s.r.mulaiVote(s.l[0], s.l[3].id); s.r.suara(s.l[1], true); s.r.suara(s.l[2], true); ok(!s.r.players.has(s.l[3].id) && !s.r.dilarang('baru', '10.0.0.1') && s.r.dilarang('c3', '10.0.0.1'), 'Satu wifi: hanya browsernya yang dilarang, bukan semua orang');
    const bot = new Room('B', { mode: 'dm' }, () => {}); clearInterval(bot.timer); const m = bot.join({ readyState: 1, send() {} }, 'A', 'blue'); bot.mulaiVote(m, bot.team('red')[0].id); ok(!bot.vote, 'Bot tidak bisa divoting');
  }
}
// Gun Game: naik, turun, menang
function gunGame() {
  const ok2 = TINGKAT.slice(1).every((w, i) => w !== TINGKAT[i]), senapan = WLIST.filter((w) => WEAPONS[w].mag); ok(ok2 && senapan.every((w) => TINGKAT.includes(w)) && TINGKAT.at(-1) === 'knife' && TINGKAT.indexOf('knife') === TINGKAT.length - 1, 'Urutan memakai semua senjata api, tidak kembar berurutan, dan berakhir di sangkur', TINGKAT.length + ' tingkat');
  const mk = (n, o = {}) => { const r = new Room('G', { mode: 'gg', bots: false, ...o }, () => {}); clearInterval(r.timer); const l = Array.from({ length: n }, (_, i) => r.join({ readyState: 1, out: [], send(x) { this.out.push(JSON.parse(x)); } }, 'P' + i, i % 2 ? 'red' : 'blue')); return { r, l, go: (t) => { for (let i = 0; i < t * 60; i++) { r.last = performance.now() - 1000 / 60; r.loop(); } } }; }, put = (p, x, z) => { p.s = newState(x, -1.5, z); p.prot = 0; };
  const { r, l: [a, b, c, d], go } = mk(4), mati = (e, by, w) => { if (!e.alive) r.spawn(e); r.kill(e, by, w, false); }; go(0.1);
  ok(a.w === TINGKAT[0] && a.inv[2] === null && !a.inv[4].length && a.armor === 100, 'Mulai dengan senjata tingkat pertama saja'); mati(b, a, a.w); ok(a.lv === 1 && a.w === TINGKAT[1] && a.ammo[a.w][0] === WEAPONS[a.w].mag && !a.has(TINGKAT[0]), 'Satu kill mengganti senjata dengan yang terisi penuh'); ok(!r.drops.length, 'Senjata tidak jatuh ke lantai');
  mati(b, a, TINGKAT[0]); ok(a.lv === 1, 'Kill dengan senjata lama tidak dihitung'); c.lv = 3; r.spawn(c); mati(d, c, 'knife'); ok(c.lv === 4 && d.lv === 0, 'Tusukan menaikkan tingkat; korban di tingkat pertama tidak turun lagi'); b.lv = 5; mati(b, a, 'knife'); ok(b.lv === 4 && a.lv === 2, 'Korban tusukan turun satu tingkat');
  r.buy(a, 'spr3'); r.dropHeld(a); r.setWeapon(a, 'spr3'); ok(a.w === TINGKAT[2] && !r.drops.length, 'Tidak bisa belanja, membuang, atau memilih senjata lain'); a.ammo[a.w] = [0, WEAPONS[a.w].reserve]; r.reload(a); go(4); ok(a.ammo[a.w][0] === WEAPONS[a.w].mag && a.ammo[a.w][1] === WEAPONS[a.w].reserve, 'Peluru cadangan tidak habis'); go(4); ok(b.alive && b.w === TINGKAT[4] && b.lv === 4, 'Muncul lagi di tingkat yang sama');
  { // satu tembakan SG-1 mengenai dua musuh berdempetan
    let k = 0; for (let n = 1; n < 60 && a.k !== k + 2; n++) { a.lv = TINGKAT.indexOf('sg1'); for (const p of [a, b, d]) r.spawn(p); put(a, 0, 60); put(b, -0.32, 53); put(d, 0.32, 53); b.hp = d.hp = 1; a.nextFire = 0; k = a.k; r.fire(a, { y: 0, p: -0.06, n: n * 7 }); } ok(a.k === k + 2 && a.lv === TINGKAT.indexOf('sg1') + 1, 'Dua korban dalam satu tembakan tetap naik satu tingkat', a.k - k + ' korban');
  }
  const e = r.join({ readyState: 1, out: [], send() {} }, 'Baru', 'red'); ok(e.lv === Math.min(a.lv, b.lv, c.lv, d.lv) && e.w === TINGKAT[e.lv], 'Pemain baru mulai dari tingkat terendah yang ada', 'tingkat ' + (e.lv + 1)); const lvb = b.lv; r.changeTeam(b, 'blue'); ok(b.lv === lvb, 'Pindah tim tidak mengubah tingkat');
  go(0.1); r.dirty = true; go(0.05); const s = a.ws.out.filter((m) => m.ro).at(-1); ok(s.me.lv === a.lv && s.ro.find((p) => p[0] === c.id)[13] === c.lv + 1 && s.sc[1] === Math.max(...r.team('blue').map((p) => p.lv + 1)), 'Tingkat terkirim ke layar dan daftar pemain');
  a.lv = TINGKAT.length - 2; r.spawn(a); mati(d, a, TINGKAT[a.lv]); ok(a.w === 'knife' && r.phase === 'live' && a.ws.out.some((m) => m.t === 'info' && /sangkur/.test(m.x)), 'Tingkat terakhir: tinggal sangkur, semua diberi tahu'); r.spawn(d); mati(d, a, 'knife'); a.ws.out.length = 0; go(0.1); const ov = a.ws.out.flatMap((m) => m.e || []).find((q) => q.p === 'over'); ok(r.phase === 'over' && ov?.who === a.id && ov.n === a.name, 'Tusukan terakhir memenangkan pertandingan');
  const lv = c.lv; if (!d.alive) r.spawn(d); mati(d, c, 'knife'); ok(c.lv === lv, 'Setelah selesai tingkat tidak berubah'); go(14.2); ok(r.phase === 'live' && [...r.players.values()].every((p) => p.lv === 0 && p.w === TINGKAT[0]), 'Pertandingan berikutnya mulai dari awal');
  c.lv = 2; a.lv = 2; c.lvAt = 1; a.lvAt = 2; r.until = r.time; a.ws.out.length = 0; go(0.1); ok(a.ws.out.flatMap((m) => m.e || []).find((q) => q.p === 'over')?.who === c.id, 'Waktu habis: yang lebih dulu mencapai tingkat tertinggi menang'); r.close();
  for (const map of Object.keys(MAPS)) { const { r, go } = mk(1, { bots: true, map, level: 2 }); let n = 0; while (r.phase === 'live' && n++ < 700) { go(1); for (const p of r.players.values()) p.ws && (p.ws.out.length = 0); } ok(r.juara, map + ': bot bisa menamatkan Gun Game', Math.round(n / 60 * 10) / 10 + ' menit'); r.close(); }
}
const part = process.argv[2]; if (part !== 'jaringan') { pandanganVote(); gunGame(); } if (part !== 'jaringan') tembusLatih(); if (part !== 'jaringan') await rules(); if (part !== 'aturan') await network(); // npm test -- aturan | jaringan
console.log(bad ? `\n${bad} uji gagal` : '\nSemua uji lulus'); process.exit(bad ? 1 : 0);
