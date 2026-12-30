// Alur permainan di klien: menu, input, prediksi gerak, tembakan, dunia, dan kamera.
import * as THREE from 'three';
import { View, QUALITY } from './renderer.js';
import { loadProbes } from './gfx.js';
import { buildWorld } from './world.js';
import { Soldier, soldierGeo, soldierIdle } from './soldier.js';
import { loadFace } from './wajah.js';
import { loadBody } from './badan.js';
import { loadHands } from './tangan.js';
import { loadGuns } from './senjata.js';
import { makeGun } from './guns.js';
import { ViewModel } from './viewmodel.js';
import { FX, FakeShadows } from './fx.js';
import { Net } from './net.js';
import { Hud, $, TN } from './hud.js';
import { makeIcons } from './icons.js';
import * as A from './audio.js';
import { aksi, kodeSemua, initTombol, panelTombol, tombol, GERAK } from './tombol.js';
import { BIDIK, panelBidik, gayaBidik } from './bidikan.js';
import { World, move, newState, eyeY, hitPlayer, BTN } from '/shared/physics.js';
import { RADIO } from '/shared/radio.js';
import { lintasan } from '/shared/tembus.js';
import { MODE, TINGKAT } from '/shared/mode.js';
import { WEAPONS, WLIST, NADES, recoil, inaccuracy, shotDirs, dirFrom } from '/shared/weapons.js';
import { ID, MAP, boxes, SPAWNS, SUN, SITES, inSite } from '/shared/map.js';
import { LIST } from '/shared/maps/list.js';

const V = THREE.Vector3, world = new World(boxes), qs = new URLSearchParams(location.search), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sec = () => performance.now() / 1000;
const pref = { name: '', sens: 1, vol: 0.8, fov: 74, q: 'auto', voice: true, ruang: true, stat: false, ...BIDIK, mode: 'bomb', team: 'auto', level: 1, bots: true, ...JSON.parse(localStorage.getItem('gsua') || '{}') };
const save = () => localStorage.setItem('gsua', JSON.stringify(pref)); pref.map = ID;
initTombol(pref.tombol, (t) => { pref.tombol = t; save(); });
// tanda acak browser ini, hanya dipakai server untuk larangan masuk setelah voting
const CID = (pref.cid ||= Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')); save();
// kunci untuk kembali ke tempat semula; per tab, jadi masih ada setelah halaman dimuat ulang
let sesi = null; try { sesi = JSON.parse(sessionStorage.getItem('gsua-sesi')); } catch {}
const catat = (s = sesi) => { sesi = s; try { s ? sessionStorage.setItem('gsua-sesi', JSON.stringify({ ...s, t: Date.now() })) : sessionStorage.removeItem('gsua-sesi'); } catch {} };
// pindah tempat = muat ulang halaman, karena satu halaman hanya memuat satu peta
const travel = (map, room) => { pref.map = map; save(); G.bye = true; location.href = '/?map=' + map + (room ? '&room=' + encodeURIComponent(room) : '') + (QUALITY[qs.get('q')] ? '&q=' + qs.get('q') : ''); };

// ── kualitas ──
function pickQuality(c) {
  if (QUALITY[qs.get('q')]) return qs.get('q'); if (QUALITY[pref.q]) return pref.q;
  const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return null; const e = gl.getExtension('WEBGL_debug_renderer_info'), n = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (/swiftshader|llvmpipe|basic render|mali|adreno|powervr/i.test(n)) return 'low'; if (/nvidia|geforce|rtx|radeon rx|arc\(?tm\)? a|apple m/i.test(n)) return 'high'; return 'medium';
}

const G = (window.G = { me: null, w: 'g2', am: [0, 0], alive: false, ros: new Map(), team: 'blue', mode: 'bomb', id: 0, st: newState(), playing: false, active: false, rlT: 0, fps: 60, showStat: pref.stat });
let fshadow = null; const shl = [];
let view, scenery, fx, vm, hud, yaw = 0, pitch = 0, keys = 0, down = false, scoped = false, seq = 0, cmds = [], outbox = [], lastSend = 0, nextFire = 0, burst = 0, lastShot = 0, clicked = false, shotNo = 0, swAt = 0, lastW = 'knife', chatOn = false;
let camY = 0, punch = [0, 0], fov = 74, stepD = 0, stepped = 0, deadAt = 0, killer = 0, specId = 0, evq = [], shake = 0, flash = 0, flashD = 1, siteBeep = 0, bombMesh, lastTick = 0, dms = 0, stowFire = 0; const err = new V(), soldiers = new Map(), nades = new Map(), drops = new Map(), dropq = [], calls = new Map(), tA = new V(), tB = new V(), tC = new V();
const net = (G.net = new Net(G));

// ── pesan server ──
G.hi = (m) => { G.id = m.id; G.room = m.room; G.mode = m.mode; G.free = m.mode !== 'bomb'; document.body.classList.toggle('latih', m.mode === 'latih'); document.body.classList.toggle('gg', m.mode === 'gg'); G.lv = undefined; if (m.mode === 'latih') $('ltk').textContent = hud.c.ltk = ''; G.team = m.team; G.join = { map: ID, cid: CID, room: m.room, mode: m.mode, level: m.level, bots: m.bots, priv: m.priv, key: m.key }; G.hold = m.hold; catat({ map: ID, room: m.room, key: m.key, mode: m.mode }); history.replaceState(null, '', '?room=' + m.room + '&map=' + ID); $('rcode').textContent = m.room; vm.setTeam(G.team); };
G.spawn = (m) => { if (!vm) return; G.st = newState(m.x, m.y, m.z); yaw = m.yaw; pitch = 0; cmds = []; outbox = []; err.set(0, 0, 0); G.alive = true; camY = m.y; burst = 0; punch = [0, 0]; scoped = false; nextFire = 0; G.rlT = 0; specId = 0; G.fresh = true; hud?.dead(); G.spawnAt = performance.now(); };
G.s = (m) => {
  G.snap = m; if (m.ro) { G.ros = new Map(m.ro.map((p) => [p[0], p])); const r = G.ros.get(G.id); if (r && r[2] !== G.team) { G.team = r[2]; vm.setTeam(G.team); } } const was = G.me; G.me = m.me; if (m.dr) dropq.push([m.T, m.dr]); for (const e of m.e || []) evq.push([m.T, e]);
  if (m.me.lv !== undefined) tingkat(m.me.lv);
  if (m.me.s) {
    G.alive = true; const s = m.me.s, st = G.st, ox = st.x, oy = st.y, oz = st.z; cmds = cmds.filter((c) => c[0] > m.me.a);
    const n = { x: s[0], y: s[1], z: s[2], vx: s[3], vy: s[4], vz: s[5], ground: !!s[6], crouch: s[7], h: st.h, jumpHeld: !!s[8], fall: 0 }; for (const c of cmds) move(world, n, c[2], c[3], c[1] / 1000, WEAPONS[G.w].speed, G.snap.ph === 'freeze'); const f = st.fall; Object.assign(st, n); st.fall = f;
    const dx = ox - n.x, dy = oy - n.y, dz = oz - n.z; if (G.fresh || dx * dx + dy * dy + dz * dz > 4) { err.set(0, 0, 0); G.fresh = false; } else if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 1e-4) err.add(tA.set(dx, dy, dz));
    if (m.me.w !== G.w && sec() - swAt > 0.4) equip(m.me.w, false); if (m.me.am && m.me.w === G.w && (sec() - lastShot > 0.28 || m.me.am[0] < G.am[0])) G.am = [...m.me.am]; if (m.me.rl > 0) { if (G.rlT <= 0 && sec() - swAt > 0.3 && sec() - lastShot > 0.2) startReload(m.me.rl, false); } else if (G.rlT > 0 && G.rlT < WEAPONS[G.w].reload - 0.5) { G.rlT = 0; vm.stopReload(); }
  } else if (G.alive && was) { G.alive = false; deadAt = sec(); scoped = false; hud.buy(false); hud.radio(false); }
};
// Gun Game: tingkat berubah setelah kill, atau turun karena ditusuk
function tingkat(lv) {
  const l = G.lv, f = G.lvf; G.lv = lv; G.lvf = G.snap.ph; if (l === undefined || l === lv || f !== 'live' || G.snap.ph !== 'live') return; // pertandingan baru: kembali ke awal tanpa pesan
  const w = WEAPONS[TINGKAT[lv]].name; hud.info(lv > l ? `Naik ke tingkat ${lv + 1}: ${w}` : `Kamu ditusuk dan turun ke tingkat ${lv + 1}`, G.team);
  if (lv > l) { A.S.pick(); swAt = 0; if (lv === TINGKAT.length - 1) { hud.banner('Tinggal sangkur!', 'Tusuk satu musuh untuk menang', G.team, 3200); A.say('Tinggal sangkur!'); } }
}
G.dead = (m) => { G.killed = m; hud.dead(m, m.by && name(m.by)); };
// voting mengeluarkan pemain: m.x = selesai, selain itu keadaan terbaru
let vote = null, pilih = 0;
G.vote = (m) => {
  if (m.x) { vote = null; pilih = 0; $('vtt').textContent = m.x; $('vts').textContent = ''; $('vtb').hidden = $('vtp').hidden = true; $('vote').classList.add('on'); hud.info(m.x); clearTimeout(G.vt); G.vt = setTimeout(() => $('vote').classList.remove('on'), 4000); return; }
  if (!vote || vote.id !== m.id) { pilih = m.by === G.id ? 1 : 0; A.S.ui(); } vote = { ...m, sampai: sec() + m.s }; clearTimeout(G.vt); gambarVote();
};
function gambarVote() {
  const m = vote; if (!m) return; const aku = m.id === G.id, n = name(m.id)?.[1] || 'pemain'; $('vote').classList.add('on'); $('vtb').hidden = false; $('vtp').hidden = aku || !!pilih; $('vtb').style.transform = `scaleX(${clamp((m.sampai - sec()) / 20, 0, 1)})`;
  $('vtt').textContent = aku ? 'Pemain lain memilih untuk mengeluarkanmu' : `Keluarkan ${n}?`; $('vts').textContent = `Diusulkan ${m.by === G.id ? 'kamu' : name(m.by)?.[1] || '?'}. ${m.y} dari ${m.butuh} suara setuju, ${m.n} menolak${pilih && !aku ? `. Kamu ${pilih > 0 ? 'setuju' : 'menolak'}` : ''}`;
}
function suara(y) { if (!vote || pilih || vote.id === G.id || G.lost) return; pilih = y ? 1 : -1; net.send({ t: 'v', y: y ? 1 : 0 }); A.S.ui(); gambarVote(); }
setInterval(() => { if (vote && G.playing) { if (sec() > vote.sampai + 3) { vote = null; $('vote').classList.remove('on'); } else gambarVote(); } }, 250);
function daftarUsir() { const l = [...G.ros.values()].filter((p) => !p[3] && p[0] !== G.id), b = $('usirl'); b.textContent = l.length ? '' : 'Belum ada pemain lain di ruang ini.'; for (const p of l) { const e = document.createElement('button'); e.type = 'button'; e.textContent = p[1]; e.className = p[2]; e.onclick = () => { net.send({ t: 'vk', id: p[0] }); pause(false); }; b.append(e); } }
G.rd = (m) => { const p = name(m.id); if (!p || !RADIO[m.i]) return; hud.radioMsg(p, m.i, m.z); A.S.radio(); A.say(RADIO[m.i], true); soldiers.get(m.id)?.say(0.7 + RADIO[m.i].length * 0.05); if (m.id !== G.id) calls.set(m.id, { x: RADIO[m.i].replace(/!$/, ''), t: sec() + 3.5 }); };
// rekor uji disimpan per peta di browser ini
G.rekor = () => pref.rekor?.[ID] || 0;
G.uji = ({ n: [s, h, k, hd] }) => {
  const r = G.rekor(), baru = k > r; if (baru) { pref.rekor = { ...pref.rekor, [ID]: k }; save(); }
  hud.banner(baru ? 'Rekor baru!' : 'Uji selesai', `${k} sasaran lumpuh, akurasi ${s ? Math.round(h / s * 100) : 0}%, ${hd} kena kepala`, G.team, 7000); A.S.win(baru);
};
G.hit = (m) => { if (G.mode === 'latih') hud.kena(m); hud.hitmark(m.k, m.h); m.k ? A.S.kill() : A.S.hit(m.h); };
G.ouch = (m) => { A.S.ouch(); let a = 0; if (m.x !== undefined) a = -Math.atan2(-(m.x - G.st.x), -(m.z - G.st.z)) + yaw; hud.hurt(a, m.d); shake = Math.min(1, shake + 0.3); };
G.flash = (m) => { if (m.a <= flash) return; flash = m.a; flashD = 0.8 + m.a * 2.6; A.S.ring(m.a); }; G.info = (m) => hud.info(m.x, m.team); G.chat = (m) => hud.chat(m); G.bought = () => A.S.buy();
// koneksi putus di tengah permainan: coba lagi terus sampai tempat yang disimpan server habis waktunya
G.closed = (code) => {
  if (!G.playing) return; if (code === 4001) { catat(null); return leave('Permainan ini dilanjutkan di tab atau jendela lain.'); } if (code === 4003) return leave('Kamu dikeluarkan dari ruang ini lewat voting. Kamu masih bisa main di ruang lain.'); if (code === 1008) return leave('Koneksi ditutup server karena mengirim terlalu banyak pesan.');
  back();
};
let bangun = null; addEventListener('online', () => bangun?.());
async function back() {
  const run = (G.lost = {}), t0 = sec(), batas = (G.hold || 60) + 15, ini = () => G.playing && G.lost === run; keys = 0; down = clicked = scoped = false; G.tab = false; G.rlT = 0; cmds = []; outbox = []; hud.buy(false); hud.radio(false); if (chatOn) chat(false);
  const jam = () => { $('putust').textContent = `Tempat, skor, dan senjatamu disimpan. Mencoba lagi sampai ${Math.max(0, Math.ceil(batas - (sec() - t0)))} detik ke depan.`; }; jam(); $('putus').classList.add('on'); const tik = setInterval(() => (ini() ? jam() : clearInterval(tik)), 500);
  for (let n = 0; ini(); n++) {
    let m = null; try { m = await net.connect({ ...G.join, name: name(G.id)?.[1] || pref.name, team: G.team }); } catch (e) { if (!ini()) return; if (e.full || e.map) return leave(e.message); }
    if (!ini()) return;
    if (m) { G.lost = null; $('putus').classList.remove('on'); evq.length = dropq.length = 0; if (!m.back) { wipe(); hud.info('Tempatmu yang lama sudah tidak ada, jadi kamu mulai dari awal'); } return; }
    if (sec() - t0 > batas) return leave('Koneksi ke server terputus dan belum bisa disambung lagi.');
    await new Promise((r) => { bangun = r; setTimeout(r, Math.min(3000, 400 * 2 ** n)); });
  }
}
G.canBuy = () => { const s = G.snap; if (G.mode === 'gg' || !G.alive || !s || G.lost) return false; if (G.free || s.ph === 'freeze') return true; if (s.ph !== 'live' || (MAP.LIVE || 115) - s.tl > 20) return false; return Math.hypot(G.st.x, G.st.z - SPAWNS[G.team][0][2]) < 16; };

const name = (id) => G.ros.get(id), posOf = (id) => { const s = soldiers.get(id); return s && !s.hid ? s.g.position : null; }, late = new Set(['f', 'kn', 'bl', 'kill', 'throw', 'det', 'bnc', 'rl', 'boom', 'st', 'ld']);
// letak sumber suara: dari prajuritnya, atau letak kasar dari server bila ia tertutup tembok
const asal = (e) => (e.q ? { x: e.q[0], y: e.q[1], z: e.q[2] } : posOf(e.id));
// arah dan tenaga pukulan terakhir, supaya badan tersentak dan jatuh sesuai arah peluru atau ledakan
const POW = { g2: 2.2, pm3: 2.2, ss2: 3, ss1: 3.1, g2e: 2.5, sg1: 5, spr3: 6.2, knife: 2.4 }, struck = new Map(); let lastSh = null, lastBm = null;
function strike(e, s) {
  const b = lastBm && sec() - lastBm.t < 0.5 && Math.abs(lastBm.x - e.x) + Math.abs(lastBm.z - e.z) < 0.1 ? lastBm : null, p = s.g.position; let how, d, j;
  if (b) { const dx = p.x - b.x, dz = p.z - b.z, l = Math.hypot(dx, dz) || 1; d = [dx / l, dz / l]; j = 1.3; how = { c: [b.x, b.y, b.z], j: b.j }; } else if (lastSh) { d = [lastSh.d[0], lastSh.d[2]]; j = lastSh.j / 3.4; how = { d: lastSh.d, at: [e.x, e.y, e.z], j: lastSh.j }; } else return;
  struck.set(e.id, { how, t: sec() }); s.hit(d, j, e.h ? 'head' : e.y - p.y < 0.78 ? 'legs' : 'body');
}
function event(e) {
  const mine = e.id === G.id, sol = soldiers.get(e.id); if (e.k === 'f') { const w = WLIST[e.w]; lastSh = { d: dirFrom(e.y, e.p), j: POW[w] || 3 }; } else if (e.k === 'kn') lastSh = { d: dirFrom(mine ? yaw : sol?.p?.yaw || 0, 0), j: POW.knife }; else if (e.k === 'boom') lastBm = { x: e.x, y: e.y, z: e.z, t: sec(), j: 8.5 }; else if (e.k === 'det' && e.w === 'he') lastBm = { x: e.x, y: e.y, z: e.z, t: sec(), j: 5 }; else if (e.k === 'bl' && sol && !sol.dead) strike(e, sol);
  if (e.k === 'f') { if (mine) return; const w = WLIST[e.w], o = e.o; sol?.fire(); const m = sol && sol.g.visible ? sol.muzzle(tA).clone() : new V(...o), d = dirFrom(e.y, e.p); fx.muzzle(m, new V(...d), w === 'sg1' || w === 'spr3' ? 1.6 : 1); A.shot(w, { x: o[0], y: o[1], z: o[2] }); trace(WEAPONS[w], o, shotDirs(WEAPONS[w], e.y, e.p, e.n, e.b, e.i), m, e.id); } else if (e.k === 'kn') { if (!mine) { A.S.knife(e.h, asal(e)); sol?.fire(); } else if (e.h) A.S.knife(1); } else if (e.k === 'bl') { if (e.id !== G.id || !G.alive) { fx.hitBlood(e.x, e.y, e.z, e.h); const h = world.ray(e.x, e.y, e.z, 0, -1, 0, 4); if (h && Math.random() < 0.7) fx.blood.add(tA.set(e.x + (Math.random() - 0.5) * 0.7, e.y - h.t, e.z + (Math.random() - 0.5) * 0.7), tB.set(0, 1, 0)); } } else if (e.k === 'kill') {
    const s = soldiers.get(e.v), sk = struck.get(e.v), q = s?.hid && G.snap.P.get(e.v); if (q) { muncul(s); Object.assign((s.p ||= {}), { x: q[1], y: q[2], z: q[3], yaw: q[4], pitch: q[5], vx: 0, vz: 0, crouch: 0, ground: 4 }); s.g.visible = true; s.update(s.p, 0.016, sec()); } if (s && !s.dead) { if (e.v === G.id) s.setWeapon(G.w); s.die(sk && sec() - sk.t < 0.6 ? sk.how : e.w === 'c4' && lastBm ? { c: [lastBm.x, lastBm.y, lastBm.z], j: lastBm.j } : Math.random() < 0.65 ? 1 : -1); } if (s) { const p = s.g.position, h = world.ray(p.x, p.y + 0.6, p.z, 0, -1, 0, 5); if (h) fx.blood.add(tA.set(p.x, p.y + 0.6 - h.t, p.z), tB.set(0, 1, 0), 1.8); } hud.kill(name(e.by), name(e.v), e.w, e.h, name(e.as), e.v === G.id || e.by === G.id, e.tb); if (e.v === G.id) { killer = e.by; if (!e.by || e.by === G.id) hud.banner('Kamu gugur', G.free ? 'Muncul kembali sebentar lagi' : 'Klik untuk ganti sudut pandang rekan', '', 2600); }
    if (G.mode === 'latih') { /* tanpa lencana */ } else if (e.by === G.id && e.v !== G.id && e.n) { const x = hud.medal(e); if (x) { A.S.medal(e.n); A.say(x); } } else if (e.n >= 3 && name(e.by)) hud.info(`${name(e.by)[1]} melumpuhkan ${e.n} lawan beruntun`, e.by && name(e.by)[2]);
  } else if (e.k === 'take') { const p = mine ? null : asal(e); if (mine || p) A.S.pick(p); } else if (e.k === 'phase') phase(e); else if (e.k === 'bomb') bombEv(e); else if (e.k === 'boom') { fx.explode(e.x, e.y, e.z, 3.4); A.boom({ x: e.x, y: e.y, z: e.z }, 2); const d = Math.hypot(e.x - view.cam.position.x, e.z - view.cam.position.z); shake = Math.max(shake, 2.6 * Math.exp(-d / 38)); } else if (e.k === 'throw') { if (!mine) { A.S.throw(asal(e)); sol?.throwN(); } } else if (e.k === 'bnc') A.S.bounce(e); else if (e.k === 'rl') { const p = asal(e); if (!mine && sol && p) A.reloadSnd(sol.w, WEAPONS[sol.w]?.reload || 2, p); } else if (e.k === 'st') { if (e.q) A.S.step(asal(e), e.m); } else if (e.k === 'ld') { if (e.q) A.S.land(asal(e)); } else if (e.k === 'det') { if (e.w === 'he') { fx.explode(e.x, e.y, e.z, 1); A.boom(e, 0.9); shake = Math.max(shake, 1.1 * Math.exp(-Math.hypot(e.x - view.cam.position.x, e.z - view.cam.position.z) / 9)); } else if (e.w === 'flash') { A.S.bang(e); fx.light(e.x, e.y + 0.3, e.z, 160); fx.star.add({ x: e.x, y: e.y + 0.3, z: e.z, s0: 1.2, s1: 2.4, life: 0.09, c: [8, 8, 8], a: 1 }); } else { A.S.hiss(e); fx.smokeCloud(e.x, e.y, e.z); } }
}
const WHY = { habis: 'Semua lawan dilumpuhkan', bom: 'Bom meledak', jinak: 'Bom berhasil dijinakkan', waktu: 'Waktu habis, gedung aman' };
function phase(e) {
  if (e.p === 'freeze') { fx.reset(); hud.dead(); for (const s of soldiers.values()) if (s.dead) s.revive(); hud.banner('Ronde ' + e.r, G.team === 'red' ? `Pasang bom di ${SITES.A.label} (A) atau ${SITES.B.label} (B)` : 'Pertahankan ' + MAP.NAME, G.team, 4000); } else if (e.p === 'live') { G.mode === 'latih' ? hud.banner('Latihan menembak', `${tombol('belanja')} ganti senjata, ${tombol('uji')} uji 30 detik`, G.team, 5000) : G.mode === 'gg' ? hud.banner('Gun Game', 'Setiap kill mengganti senjatamu. Tingkat terakhir: sangkur', G.team, 5000) : hud.banner(G.free ? 'Bertempur!' : 'Mulai!', '', G.team, 1300); if (!G.free) A.say(G.team === 'red' ? 'Serbu!' : 'Pertahankan gedung!'); } else if (e.p === 'end') { hud.banner(`Tim ${TN[e.win].toLowerCase()} menang`, (WHY[e.why] || '') + (e.mvp ? ` · MVP ${e.mvp}` : ''), e.win, 4800); A.S.win(e.win === G.team); A.say(`Tim ${TN[e.win].toLowerCase()} menang`); } else if (e.p === 'over' && e.who) { const aku = e.who === G.id; hud.banner(aku ? 'Kamu menang!' : `${e.n} menang`, 'Pertandingan baru segera dimulai', e.win, 12000); A.S.win(aku); A.say(aku ? 'Kamu menang!' : `${e.n} menang`); G.over = sec() + 12; } else if (e.p === 'over') { hud.banner(e.win === 'seri' ? 'Pertandingan seri' : `Tim ${TN[e.win].toLowerCase()} memenangkan pertandingan`, 'Pertandingan baru segera dimulai', e.win, 12000); A.S.win(e.win === G.team); G.over = sec() + 12; }
}
function bombEv(e) { if (e.a === 'planted') { hud.banner('Bom terpasang di situs ' + e.site, G.team === 'blue' ? 'Jinakkan dalam 40 detik' : 'Lindungi bom', 'red', 3600); A.say('Bom telah dipasang di situs ' + e.site); } else if (e.a === 'defused') A.say('Bom berhasil dijinakkan'); else if (e.a === 'pickup' && G.team === 'red') hud.info((e.id === G.id ? 'Kamu' : name(e.id)?.[1]) + ' membawa bom', 'red'); else if (e.a === 'drop' && G.team === 'red') hud.info('Bom terjatuh!', 'red'); else if (/start/.test(e.a) && e.id !== G.id) { const p = asal(e); if (p) A.S.beep(p, 0.7); } }

// garis peluru + bekas; berhenti di pemain yang terkena
function trace(w, o, dirs, from, by) {
  const team = name(by)?.[2]; let heard = false;
  for (const d of dirs) {
    // tiap potongan garis di udara, dipisah dinding yang ditembus
    let t = 0, a = from; const S = lintasan(world, w, o, d), garis = dirs.length < 2 || Math.random() < 0.5;
    for (const g of S) {
      t = g.b; let body = false; for (const [id, s] of soldiers) { if (id === by || s.dead || !s.g.visible || s.team === team) continue; const r = hitPlayer(o[0], o[1], o[2], d[0], d[1], d[2], t, s.p, s.p.yaw); if (r && r.t >= g.a - 0.05) { t = r.t; body = true; } }
      if (g.out) { a = new V(o[0] + d[0] * g.a, o[1] + d[1] * g.a, o[2] + d[2] * g.a); fx.impact(a, tB.set(g.out.nx, g.out.ny, g.out.nz), boxes[g.out.i].m); }
      const p = tC.set(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (!body && g.hit) fx.impact(p, tB.set(g.hit.nx, g.hit.ny, g.hit.nz), boxes[g.hit.i].m); if (garis) fx.beams.add(a, p); if (body) break;
    }
    if (by !== G.id && !heard && G.alive) { const c = view.cam.position, k = clamp((c.x - o[0]) * d[0] + (c.y - o[1]) * d[1] + (c.z - o[2]) * d[2], 0, t), q = { x: o[0] + d[0] * k, y: o[1] + d[1] * k, z: o[2] + d[2] * k }; if (k > 4 && Math.hypot(q.x - c.x, q.y - c.y, q.z - c.z) < 2.2) { heard = true; A.S.whiz(q); } }
  }
}

// ── senjata ──
function equip(w, tell = true) { if (!w || !WEAPONS[w]) return; if (w === G.w && vm.w === w) return; if (tell) { net.send({ t: 'w', w }); swAt = sec(); } if (G.w !== w) lastW = G.w; G.w = w; vm.set(w, WEAPONS[w].type); scoped = false; G.rlT = 0; burst = 0; nextFire = Math.max(nextFire - 0.6, sec() + 0.4); A.S.draw(); if (G.me?.am && G.me.w === w) G.am = [...G.me.am]; else G.am = [0, 0]; }
const have = () => { const i = G.me.inv; return [i[0], i[1], 'knife', ...new Set(i[2]), i[3] ? 'c4' : null].filter(Boolean); };
function slot(n) { if (!G.me || !G.alive) return; const i = G.me.inv; if (n === 1) equip(i[0]); else if (n === 2) equip(i[1]); else if (n === 3) equip('knife'); else if (n === 4) { const l = [...new Set(i[2])]; if (l.length) equip(l[(l.indexOf(G.w) + 1) % l.length]); } else if (n === 5 && i[3]) equip('c4'); }
function startReload(d, tell = true) { const w = WEAPONS[G.w]; if (tell) { if (!w.mag || G.rlT > 0 || G.am[0] >= w.mag || G.am[1] <= 0) return; flush(); net.send({ t: 'r' }); } G.rlT = d; scoped = false; vm.reload(d); A.reloadSnd(G.w, d); }
function shoot(t) {
  const w = WEAPONS[G.w]; if (t < nextFire || G.snap.ph === 'freeze' || G.me.act || w.type === 'c4') return;
  if (w.semi && !clicked) return; const y = +yaw.toFixed(4), p = +pitch.toFixed(4); flush();
  if (w.type === 'nade') { if (!clicked) return; clicked = false; net.send({ t: 'f', y, p }); nextFire = t + w.rate; vm.throwN(); A.S.throw(); return; }
  if (w.type === 'melee') { net.send({ t: 'f', y, p, at: net.time - 0.1 }); nextFire = t + w.rate; vm.knife(); A.S.knife(0); return; }
  if (G.rlT > 0) { if (w.type === 'shotgun' && G.am[0] > 0) { G.rlT = 0; vm.stopReload(); } else return; } if (G.am[0] <= 0) { if (clicked) A.S.dry(); clicked = false; startReload(w.reload); return; } clicked = false;
  burst = Math.max(0, burst - Math.max(0, t - lastShot - w.rate * 1.25) * 16); const b = Math.floor(burst); burst++; lastShot = t; nextFire = Math.max(t - 0.03, nextFire) + w.rate; G.am[0]--; shotNo = (shotNo + 1 + Math.floor(Math.random() * 9)) & 0xfffff || 1;
  net.send({ t: 'f', n: shotNo, y, p, at: +(net.time - 0.1).toFixed(4), b }); const o = [G.st.x, eyeY(G.st), G.st.z], big = w.type === 'shotgun' || w.type === 'sniper' ? 1.7 : G.w === 'g2e' ? 1.15 : 1, m = vm.muzzle(new V()); vm.fire(big); A.shot(G.w); fx.light(m.x, m.y, m.z, 4 * big); shake = Math.min(1, shake + 0.05 * big); trace(w, o, shotDirs(w, y, p, shotNo, b, inaccuracy(w, G.st, scoped)), m, G.id); if (scoped) G.unsc = t + 0.12;
}
function flush() { if (outbox.length) { net.send({ t: 'c', c: outbox }); outbox = []; lastSend = sec(); } }

// ── input ──
// satu pintu untuk keyboard dan mouse; tombolnya diatur di tombol.js
function tekan(a) {
  if (a === 'pakai' && G.near && !(G.me?.inv[3] && G.site)) net.send({ t: 'pk' });
  if (GERAK[a]) { keys |= GERAK[a]; return; } if (/^w\d$/.test(a)) return slot(+a[1]);
  if (a === 'tembak') { if (!G.alive) specNext(); else { down = true; clicked = true; } } else if (a === 'teropong') { if (G.alive && !G.lost && WEAPONS[G.w].scope && G.rlT <= 0) { scoped = !scoped; A.S.ui(); } } else if (a === 'isi') { if (G.alive && !G.lost) startReload(WEAPONS[G.w].reload); } else if (a === 'lalu') { if (G.me && have().includes(lastW)) equip(lastW); } else if (a === 'belanja') buy(!hud.buyOpen); else if (a === 'bantu') { G.keysOn = !keysShown(); A.S.ui(); } else if (a === 'radio') { if (G.alive && !hud.buyOpen) hud.radio(true); } else if (a === 'jatuh') { if (G.alive && !G.me?.act) { net.send({ t: 'drop' }); nextFire = Math.max(nextFire, sec() + 0.25); } } else if (a === 'ya' || a === 'tidak') suara(a === 'ya'); else if (a === 'uji') { if (G.mode === 'latih' && !G.lost) { net.send({ t: 'uji' }); A.S.ui(); } } else if (a === 'skor') G.tab = true; else if (a === 'obrol' || a === 'obrolt') chat(true, a === 'obrolt');
}
function lepas(a) { if (GERAK[a]) keys &= ~GERAK[a]; else if (a === 'tembak') down = false; else if (a === 'skor') G.tab = false; }
addEventListener('keydown', (e) => {
  if (!G.playing) return; if (chatOn) { if (e.code === 'Escape') chat(false); return; } if (e.target.matches?.('input,select') || !G.active) return;
  const n = '1234567890-=\\'.indexOf(e.key), a = aksi(e.code); if (a) e.preventDefault(); if (e.repeat) { if (GERAK[a]) keys |= GERAK[a]; return; }
  if (hud.radioOpen) { if (n >= 0 && n < RADIO.length) net.send({ t: 'rd', i: n }); if (n >= 0 || a === 'radio' || e.code === 'Escape') { hud.radio(false); e.preventDefault(); return; } }
  if (hud.buyOpen && n >= 0) { hud.buyKey(e.key); e.preventDefault(); return; }
  if (a) tekan(a); else if (e.code === 'Escape') hud.buyOpen ? buy(false) : pause(true);
});
addEventListener('keyup', (e) => lepas(aksi(e.code)));
addEventListener('blur', () => { keys = 0; down = false; G.tab = false; });
addEventListener('mousemove', (e) => { if (!G.playing || !G.active || hud.buyOpen || chatOn) return; if (Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return; const k = 0.0021 * pref.sens * (fov / pref.fov); yaw -= e.movementX * k; pitch = clamp(pitch - e.movementY * k, -1.54, 1.54); });
const cv = $('c'); addEventListener('mousedown', (e) => { if (!G.playing || !G.active || e.target.closest?.('#buy,#chatf')) return; if (e.button) e.preventDefault(); if (!hud.buyOpen && !document.pointerLockElement) lock(); const a = aksi('Mouse' + e.button); if (a) tekan(a); });
addEventListener('mouseup', (e) => { if (G.playing && e.button > 2) e.preventDefault(); lepas(aksi('Mouse' + e.button)); }); addEventListener('contextmenu', (e) => { if (G.playing) e.preventDefault(); }); // tombol samping: jangan pindah halaman
addEventListener('wheel', (e) => { if (!G.playing || !G.active || !G.alive || !G.me || hud.buyOpen) return; const l = have(), i = l.indexOf(G.w); equip(l[(i + (e.deltaY > 0 ? 1 : -1) + l.length) % l.length]); }, { passive: true });
addEventListener('beforeunload', (e) => { if (G.playing && !G.bye) e.preventDefault(); });
function lock() { try { const p = cv.requestPointerLock?.({ unadjustedMovement: true }); p?.catch?.(() => { try { cv.requestPointerLock()?.catch?.(() => {}); } catch {} }); } catch {} }
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.playing && G.active && !hud.buyOpen && !chatOn && !G.relock) pause(true); });
function pause(on) { G.active = !on; $('pause').classList.toggle('on', on); if (on) { daftarUsir(); keys = 0; down = false; hud.buy(false); document.exitPointerLock?.(); } else lock(); }
function buy(on) { if (on && !G.canBuy()) { hud.info(G.mode === 'gg' ? 'Di Gun Game senjata berganti sendiri setiap kill' : 'Di luar waktu atau area belanja'); return; } hud.buy(on); if (on) { down = false; document.exitPointerLock?.(); } else lock(); }
function chat(on, team = false) { chatOn = on; const f = $('chatf'), i = $('chati'); f.classList.toggle('on', on); if (on) { G.chatT = team; keys = 0; i.placeholder = team ? 'Pesan ke tim…' : 'Pesan ke semua…'; i.value = ''; i.focus(); } else { i.blur(); } }

// petunjuk tombol: tampil sendiri 25 detik pertama, sesudah itu dibuka dan ditutup dengan H
const keysShown = () => G.keysOn ?? sec() < (G.keysT || 0);

// ── kamera penonton ──
const mates = () => [...soldiers].filter(([id, s]) => id !== G.id && !s.dead && s.g.visible && s.team === G.team).map((q) => q[0]);
function specNext() { const l = mates(); if (!l.length) return; deadAt = Math.min(deadAt, sec() - 3); specId = l[(l.indexOf(specId) + 1) % l.length]; }
function orbit(p, y, pt, dist, h) { const d = dirFrom(y, pt), hit = world.ray(p.x, p.y + h, p.z, -d[0], -d[1], -d[2], dist + 0.3), L = hit ? Math.max(0.3, hit.t - 0.25) : dist; view.cam.position.set(p.x - d[0] * L, p.y + h - d[1] * L, p.z - d[2] * L); view.cam.rotation.set(pt, y, 0); }

// ── dunia & pemain lain ──
// musuh yang datanya tidak dikirim server (tertutup tembok): disembunyikan, badannya tetap siap dipakai
function hilang(s) { if (s.dead) s.revive(); s.hid = true; s.g.visible = false; }
function muncul(s) { s.hid = false; s.px = undefined; s.air0 = false; s.acc = 0; }
function updateWorld(dt, t) {
  const rt = net.time - 0.1, pr = net.pair(rt); const list = []; if (!pr) return list; const [a, b, k] = pr; for (let i = 0; i < evq.length; i++) if (!late.has(evq[i][1].k) || evq[i][0] <= rt || evq[i][1].id === G.id) { event(evq[i][1]); evq.splice(i--, 1); }
  for (const [id, r] of G.ros) if (!soldiers.has(id)) { const s = new Soldier(view.scene, r[2], id); if (view.q.every === 0) s.shadow(false); soldiers.set(id, s); s.g.visible = false; s.hid = true; }
  for (const [id, q] of b.P) {
    const r = G.ros.get(id); if (!r) continue; const s = soldiers.get(id); if (s.hid) muncul(s); s.setTeam(r[2]);
    const p0 = a.P.get(id) || q, far = Math.abs(q[1] - p0[1]) + Math.abs(q[3] - p0[3]) > 3, p = far ? q : p0, h = b.T - a.T || 1, f = q[6], alive = !!(f & 1), kk = Math.min(1, k); let dy = q[4] - p[4]; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const w = WLIST[q[7]];
    const o = (s.p ||= {}); if (alive || !s.dead) { o.x = p[1] + (q[1] - p[1]) * k; o.y = p[2] + (q[2] - p[2]) * k; o.z = p[3] + (q[3] - p[3]) * k; o.yaw = p[4] + dy * kk; o.pitch = p[5] + (q[5] - p[5]) * kk; o.vx = far ? 0 : (q[1] - p[1]) / h; o.vz = far ? 0 : (q[3] - p[3]) / h; } if (id === G.id && G.alive) { o.x = G.st.x; o.y = G.st.y; o.z = G.st.z; o.yaw = yaw; }
    o.crouch = f & 2 ? 1 : 0; o.ground = f & 4; o.act = f & 16; o.reload = f & 32; if (alive && s.dead) s.revive(); else if (!alive && !s.dead && s.g.visible && !evq.some((e) => e[1].k === 'kill' && e[1].v === id)) s.die(1); s.g.visible = id === G.id ? !G.alive && !!s.dead : alive || !!s.dead; if (alive) s.setWeapon(w); if (id === G.id && !G.alive && !s.dead) { s.setWeapon(G.w); s.die(1); s.g.visible = true; }
    const cd = s.g.visible ? (o.x - view.cam.position.x) ** 2 + (o.z - view.cam.position.z) ** 2 : 0; if (s.g.visible) { s.skip = ((s.skip || 0) + 1) % (cd > 3600 ? 3 : cd > 1200 ? 2 : 1); s.acc = (s.acc || 0) + dt; if (!s.skip) { s.update(o, s.acc, t); s.acc = 0; } }
    if (alive && id !== G.id) { const v = Math.hypot(o.vx, o.vz); if (s.landed) { s.landed = false; if (o.ground && v > 3.1 && cd < 900) A.S.step({ x: o.x, y: o.y, z: o.z }, ground(o)); } const air = !o.ground; if (s.air0 && !air && cd < 500) A.S.land({ x: o.x, y: o.y, z: o.z }); s.air0 = air; const see = r[2] !== G.team; if (!see || t - (s.seen || -9) < 1.2) list.push({ x: o.x, z: o.z, yaw: o.yaw, team: r[2], foe: see }); }
  }
  if (fshadow) { shl.length = 0; for (const s of soldiers.values()) if (s.g.visible && s.p && !s.dead) { const o = s.p; if (((s.shn = (s.shn || 0) + 1) & 7) === 1) { s.lit = !world.ray(o.x, o.y + 0.9, o.z, SUN[0], SUN[1], SUN[2], 90); const h = world.ray(o.x, o.y + 0.4, o.z, 0, -1, 0, 6); s.fy = h ? o.y + 0.4 - h.t : o.y; } if (o.ground) s.fy = o.y; shl.push({ x: o.x, y: s.fy, z: o.z, lit: s.lit, crouch: o.crouch }); } fshadow.update(shl); }
  for (const [id, s] of soldiers) if (!b.P.has(id)) { if (G.ros.has(id)) { if (!s.hid) hilang(s); } else { s.remove(view.scene); soldiers.delete(id); } }
  // granat & bom
  const gs = new Map((b.g || []).map((q) => [q[0], q])), g0 = new Map((a.g || []).map((q) => [q[0], q])); for (const [id, q] of gs) { let m = nades.get(id); if (!m) { m = makeGun(NADES[q[1]]); view.scene.add(m); nades.set(id, m); } const p = g0.get(id) || q; m.position.set(p[2] + (q[2] - p[2]) * k, p[3] + (q[3] - p[3]) * k, p[4] + (q[4] - p[4]) * k); m.rotation.x += dt * 9; m.rotation.z += dt * 5; } for (const [id, m] of nades) if (!gs.has(id)) { view.scene.remove(m); nades.delete(id); }
  floorGuns(rt, t);
  const bm = G.snap.bm; if (!bombMesh) { bombMesh = makeGun('c4'); view.scene.add(bombMesh); } bombMesh.visible = !!bm; if (bm) { bombMesh.position.set(bm[1], bm[2] + 0.035, bm[3]); if (bm[0] === 2 && G.snap.ph === 'planted') { const tl = G.snap.tl - (sec() - G.snap.at); siteBeep -= dt; if (siteBeep <= 0) { siteBeep = clamp(tl / 40, 0.07, 1); A.S.beep({ x: bm[1], y: bm[2], z: bm[3] }, tl < 5 ? 1.25 : 1); fx.glow.add({ x: bm[1] + 0.03, y: bm[2] + 0.09, z: bm[3] - 0.02, s0: 0.16, s1: 0.22, life: 0.12, c: [5, 0.3, 0.2], a: 1 }); } } }
  return list;
}
// senjata di lantai: muncul dari tangan pemiliknya, lalu tergeletak miring
const LIE = new THREE.Euler(0, 0, Math.PI / 2, 'YXZ');
function floorGuns(rt, t) {
  while (dropq.length && dropq[0][0] <= rt) {
    const l = dropq.shift()[1], ids = new Set(l.map((q) => q[0])); for (const [id, d] of drops) if (!ids.has(id)) { view.scene.remove(d.m); drops.delete(id); }
    for (const [id, wi, x, y, z, r, v] of l) if (!drops.has(id)) {
      const w = WLIST[wi], m = makeGun(w), to = new V(x, y + (/grass|soil/.test(ground({ x, y, z })) ? 0.1 : 0.035), z), s = v ? soldiers.get(v) : null, from = to.clone(); let fly = 0;
      if (s?.g.visible) { fly = 0.45; s.g.updateMatrixWorld(true); from.setFromMatrixPosition(s.gunH.matrixWorld); if (from.distanceTo(to) > 4) from.set(x, y + 1.1, z); if (s.w === w) s.gunH.visible = false; } else if (!v) { fly = 0.35; from.y += 1; }
      m.visible = true; view.scene.add(m); drops.set(id, { m, w, from, to, r, t0: t, fly });
    }
  }
  let bd = 2; G.near = null; const st = G.st;
  for (const d of drops.values()) {
    if (d.t0 !== null) { const k = d.fly ? Math.min(1, (t - d.t0) / d.fly) : 1; d.m.position.lerpVectors(d.from, d.to, k); d.m.position.y += Math.sin(k * Math.PI) * 0.25; LIE.set((1 - k) * 2.2, d.r, Math.PI / 2 * k); d.m.rotation.copy(LIE); if (k === 1) d.t0 = null; }
    if (G.alive) { const q = Math.hypot(d.to.x - st.x, d.to.z - st.z); if (q < bd && Math.abs(d.to.y - st.y) < 1.4) { bd = q; G.near = d.w; } }
  }
}
const ground = (o) => { const h = world.ray(o.x, o.y + 0.3, o.z, 0, -1, 0, 1.2); return h ? boxes[h.i].m : 'tile'; };

// ── satu bingkai permainan ──
function play(dt, t) {
  const st = G.st, s = G.snap; let btn = 0; const py = yaw, pp = pitch; G.site = G.alive && inSite(st.x, st.y, st.z);
  if (G.alive && s && G.me && !G.lost) {
    btn = chatOn || !G.active ? 0 : keys; if (G.w === 'c4' && down) btn |= BTN.USE; if (scoped) btn |= BTN.SCOPE; dms += dt * 1000; const ms = Math.min(50, Math.round(dms * 100) / 100); if (ms >= 1) { dms = 0; const c = [++seq, ms, btn, +yaw.toFixed(4), +pitch.toFixed(4)]; move(world, st, btn, c[3], ms / 1000, WEAPONS[G.w].speed, s.ph === 'freeze'); cmds.push(c); outbox.push(c); if (cmds.length > 200) cmds.shift(); if (st.fall > 3) { A.S.land(); vm.land = Math.min(0.05, st.fall * 0.005); } st.fall = 0; } if (t - lastSend > 0.0155) flush();
    if (G.rlT > 0) { G.rlT -= dt; if (G.rlT <= 0) { G.rlT = 0; const w = WEAPONS[G.w], n = Math.min(w.mag - G.am[0], G.am[1]); if (n > 0) { G.am[0] += n; G.am[1] -= n; lastShot = Math.max(lastShot, t - 0.1); } } } if (down || clicked) { if (G.active && !hud.buyOpen) shoot(t); if (!down && t > nextFire) clicked = false; }
    const v = Math.hypot(st.vx, st.vz); if (st.ground && v > 1) { stepD += v * dt; if (stepD > (v > 3.1 ? 2.15 : 1.7)) { stepD = 0; A.S.step(null, ground(st), v > 3.1 ? 1 : 0.25); } }
  }
  const list = updateWorld(dt, t), kx = (r) => 1 - Math.exp(-r * dt), cam = view.cam, w = WEAPONS[G.w]; let show = false;
  if (G.alive) {
    err.multiplyScalar(Math.exp(-14 * dt)); const ey = eyeY(st); if (st.ground && Math.abs(ey - camY) < 0.7) camY += (ey - camY) * kx(19); else camY = ey; const eb = Math.max(0, burst - Math.max(0, t - lastShot - (w.rate || 0) * 1.25) * 16), rc = recoil(w, eb); punch[0] += (rc[0] - punch[0]) * kx(26); punch[1] += (rc[1] - punch[1]) * kx(26);
    cam.position.set(st.x + err.x, camY + err.y, st.z + err.z); cam.rotation.set(clamp(pitch + punch[1], -1.55, 1.55), yaw + punch[0], 0); show = !scoped; G.pun = punch;
  } else { const me = soldiers.get(G.id)?.p || st, dt2 = t - deadAt, kl = soldiers.get(killer); if (dt2 < 2.6 || !mates().length) { if (kl?.p && kl.g.visible && dt2 > 0.7 && dt2 < 6) { const ty = Math.atan2(-(kl.p.x - me.x), -(kl.p.z - me.z)); yaw += Math.atan2(Math.sin(ty - yaw), Math.cos(ty - yaw)) * kx(5); } orbit(me, yaw, clamp(pitch, -1.2, -0.25), 3.2, 1.3); } else { if (!mates().includes(specId)) specId = mates()[0]; const q = soldiers.get(specId).p; orbit(q, yaw, clamp(pitch, -1.1, 0.7), 2.7, 1.75); hud.set('spec', 'Menonton ' + (name(specId)?.[1] || '')); } }
  const ks = keysShown() && G.active && !hud.buyOpen && !hud.radioOpen && !G.tab; hud.cls('keys', 'on', ks); hud.cls('keyt', 'on', !ks && !keysShown() && !hud.radioOpen);
  hud.cls('specb', 'on', !G.alive && t - deadAt > 2.6 && !!mates().length); shake *= Math.exp(-(shake > 0.35 ? 3.4 : 7) * dt); if (shake > 0.01) { const q = Math.min(1.7, shake), w = (f, o) => Math.sin(t * f + o) * 0.6 + Math.sin(t * f * 2.3 + o * 1.7) * 0.4; cam.rotation.x += w(47, 0) * 0.017 * q; cam.rotation.y += w(41, 2) * 0.014 * q; cam.rotation.z += w(37, 4) * 0.022 * q; }
  const wf = scoped ? 15 : pref.fov; fov += (wf - fov) * kx(22); if (Math.abs(fov - wf) < 0.05) fov = wf; if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
  if (vm.w !== G.w) vm.set(G.w, w.type); vm.update(dt, { speed: Math.hypot(st.vx, st.vz), side: st.vx * Math.cos(yaw) - st.vz * Math.sin(yaw), vy: st.vy, ground: st.ground, crouch: st.crouch }, yaw - (play.y ?? yaw), pitch - (play.p ?? pitch), !!G.me?.act); play.y = yaw; play.p = pitch;
  // sasaran di tengah layar
  let who = null; const d = cam.getWorldDirection(tA), c = cam.position, wall = world.ray(c.x, c.y, c.z, d.x, d.y, d.z, 90); let mx = wall ? wall.t : 90; for (const [id, q] of soldiers) if (id !== G.id && !q.dead && q.g.visible && q.p) { const r = hitPlayer(c.x, c.y, c.z, d.x, d.y, d.z, mx, q.p, q.p.yaw); if (r) { mx = r.t; who = id; } if (q.team !== G.team && (play.n = (play.n || 0) + 1) % 7 === 0) { const e = tB.set(q.p.x - c.x, q.p.y + 1.4 - c.y, q.p.z - c.z), L = e.length(); if (e.dot(d) / L > 0.55 && L < 70 && world.los(c.x, c.y, c.z, q.p.x, q.p.y + 1.4, q.p.z)) q.seen = t; } }
  const tr = who && fx.inSmoke(c) < 0.3 ? name(who) : null; hud.set('tgt', tr ? tr[1] : ''); hud.cls('tgt', 'red', tr?.[2] === 'red'); const gap = G.alive && w.spread ? clamp((inaccuracy(w, st, scoped) / Math.tan(cam.fov * Math.PI / 360)) * innerHeight / 2, 3, 70) : 4; hud.sty('xh', '--g', ((pref.xm ? gap : 4) + pref.xg).toFixed(1) + 'px'); hud.cls('xh', 'off', !G.alive || scoped || !!w.scope); hud.cls('scope', 'on', scoped && G.alive);
  const sm = fx.inSmoke(c); hud.sty('smk', 'opacity', (sm * 0.93).toFixed(2)); if (flash > 0) { flashD -= dt; const o = flashD > 0.9 ? flash : flash * Math.max(0, flashD / 0.9); if (flashD <= 0) flash = 0; hud.sty('fls', 'opacity', o.toFixed(2)); } else hud.sty('fls', 'opacity', '0'); if (view.grade) view.grade.uniforms.uSat.value = G.alive ? 1 : 0.45;
  hud.board(G.tab || (G.over || 0) > sec()); const bp = s?.bm && (G.team === 'red' || s.bm[0] === 2) ? [s.bm[1], s.bm[3]] : null; if ((play.r = (play.r || 0) + dt) > 0.033) { play.r = 0; const me = G.alive ? { x: st.x, y: st.y, z: st.z, yaw } : { x: c.x, y: c.y - 1.6, z: c.z, yaw: cam.rotation.y }; hud.drawRadar(me, list, bp); if (G.me) hud.update(G, dt); hud.buyUp(); } if (s && s.ph === 'freeze' && s.tl < 3.6) { const n = Math.ceil(s.tl - (sec() - s.at)); if (n !== lastTick && n > 0) A.S.tick(); lastTick = n; }
  const mk = []; if (G.mode === 'latih' && !scoped) for (const q of MAP.LATIHAN.T) if (q.tembus) mk.push([q.n, '▥', q.at[0], q.at[1] + 2.3, q.at[2], '']); if (s && G.mode === 'bomb' && G.alive && !scoped) { if (s.ph === 'planted' && s.bm) mk.push(['bom', 'BOM', s.bm[1], s.bm[2] + 0.9, s.bm[3], 'bom']); else if (s.ph === 'live' || s.ph === 'freeze') { for (const k in SITES) { const q = SITES[k]; mk.push([k, k, q.c[0], q.c[1] + 2, q.c[2], '']); } if (s.bm && G.team === 'red') mk.push(['bom', 'BOM', s.bm[1], s.bm[2] + 0.9, s.bm[3], 'bom']); } } for (const [id, c] of calls) { const p = soldiers.get(id); if (t > c.t || !p || p.dead || p.team !== G.team) { calls.delete(id); continue; } if (G.alive && !scoped) mk.push(['rd' + id, c.x, p.p.x, p.p.y + 2.15, p.p.z, 'rd']); } hud.marks(mk, cam, st);
  A.listener(c.x, c.y, c.z, cam.rotation.y, cam.rotation.x); return show && G.alive;
}

// ── loop utama ──
let bad = 0, last = performance.now(), slow = 0, scale = 1, acc = 0, cnt = 0; const T0 = last;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0.0001, 0.1), t = sec(); acc += raw; cnt++; if (acc > 0.75) { G.fps = Math.round(cnt / acc); adapt(cnt / acc); acc = 0; cnt = 0; } let show = false;
  if (G.playing) { if (crew[0]?.[0].g.visible) for (const [s] of crew) s.g.visible = false; show = play(dt, t); } else menuView(dt, (now - T0) / 1000);
  fx.update(dt, view.cam); scenery.update((now - T0) / 1000, dt, view.cam); view.render(show, dt);
}
// latar menu: regu berjaga di alun-alun, kamera mengayun pelan
const crew = [];
function squad0() { for (const [t, w, x, z, y] of [['blue', 'ss2', -1.15, 57.3, 2.6], ['blue', 'pm3', -0.1, 56.2, 3.0], ['red', 'ss1', 1.3, 57.3, 3.75]]) { const s = new Soldier(view.scene, t); s.setWeapon(w); crew.push([s, { x: x + (MAP.MENU.x || 0), y: MAP.MENU.y, z: z + MAP.MENU.z, yaw: y, pitch: -0.1, crouch: 0, vx: 0, vz: 0, ground: 1 }]); } }
function menuView(dt, t) { const c = view.cam, wide = innerWidth > 1100; for (const [s, p] of crew) { s.g.visible = true; s.update(p, dt, t); } const a = Math.sin(t * 0.11); const { cam: C, look: L } = MAP.MENU; c.position.set(C[0] + a * 0.35, C[1] + Math.sin(t * 0.17) * 0.12, C[2]); c.lookAt(L[0] + (wide ? 0 : 3.2) + a * 0.2, L[1], L[2]); if (c.fov !== 58) { c.fov = 58; c.updateProjectionMatrix(); } fov = 58; }
// resolusi menyesuaikan diri supaya tetap lancar
function adapt(f) { if (pref.q !== 'auto' || document.hidden) return; const want = f < 42 ? scale - 0.12 : f < 52 ? scale - 0.05 : f > 58 && scale < 1 ? scale + 0.04 : scale, n = clamp(want, 0.6, 1); if (f < 6) return; if (f < 30 && scale <= 0.601) { if (++bad > 6) { bad = -1e9; view.lite(); } } else if (bad > 0) bad = 0; slow = n !== scale ? slow + 1 : 0; if (slow > 1) { slow = 0; scale = n; view.setScale(scale); } }

// ── menu ──
function bindSet() { for (const e of document.querySelectorAll('[data-p]')) { const k = e.dataset.p, chk = e.type === 'checkbox'; chk ? (e.checked = pref[k]) : (e.value = pref[k]); const lab = e.parentElement.querySelector('output'), show = () => { if (lab) lab.textContent = k === 'vol' || k === 'xa' ? Math.round(e.value * 100) + '%' : k === 'fov' ? e.value + '°' : /^x[slg]$/.test(k) ? e.value + ' px' : (+e.value).toFixed(2); }; show(); e.addEventListener(e.type === 'range' || e.type === 'color' ? 'input' : 'change', () => { pref[k] = chk ? e.checked : e.type === 'range' || k === 'level' ? +e.value : e.value; save(); show(); for (const o of document.querySelectorAll(`[data-p="${k}"]`)) if (o !== e) { chk ? (o.checked = pref[k]) : (o.value = pref[k]); const l = o.parentElement.querySelector('output'); if (l && lab) l.textContent = lab.textContent; } if (k in BIDIK) gayaBidik(pref); if (k === 'ruang') A.setRuang(pref.ruang); if (k === 'vol') A.setVolume(pref.vol); if (k === 'voice') A.setVoice(pref.voice); if (k === 'stat') G.showStat = pref.stat; if (k === 'q') { G.bye = true; location.reload(); } }); }
  for (const g of document.querySelectorAll('[data-g]')) { const k = g.dataset.g, up = () => { for (const b of g.children) b.setAttribute('aria-pressed', String(pref[k]) === b.value); $('menu').dataset[k] = pref[k]; }; up(); g.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (k === 'map') { if (b.value !== ID) travel(b.value); return; } pref[k] = b.value; save(); up(); A.S.ui(); }; } }
async function rooms() { if (G.playing) return; try { const l = (await (await fetch('/api/rooms')).json()).filter((r) => r.humans > 0); $('rooms').innerHTML = l.length ? l.map((r) => `<li><button data-r="${r.id}"><b>${r.id}</b><span>${LIST[r.map]?.name || ''} · ${MODE[r.mode] || ''}</span><span>${r.humans}/10</span></button></li>`).join('') : '<li class="none">Belum ada ruang aktif. Buat ruang pertama!</li>'; } catch {} }
async function enter(o = {}) { if (G.busy) return; G.busy = true; pref.name = $('name').value.trim(); save(); A.initAudio(); A.setVolume(pref.vol); A.setVoice(pref.voice); A.setRuang(pref.ruang); $('msg').textContent = 'Menghubungkan…'; lock(); soldierGeo('blue'); soldierGeo('red'); try { evq = []; const j = { map: ID, cid: CID, name: pref.name, room: $('room').value.trim().toUpperCase(), mode: pref.mode, level: +pref.level, bots: pref.bots, team: pref.team, ...o }; if (sesi?.room === j.room && sesi.map === ID) { j.key = sesi.key; if (!o.mode && sesi.mode) j.mode = sesi.mode; } await net.connect(j); $('msg').textContent = ''; document.body.classList.add('play'); G.playing = true; G.active = true; G.keysOn = null; G.keysT = sec() + 25; $('pause').classList.remove('on'); vm.set(G.w, WEAPONS[G.w].type); } catch (e) { document.exitPointerLock?.(); $('msg').textContent = e.message; if (e.map && e.map !== ID) { $('msg').textContent = e.message + '. Memuat tempatnya…'; travel(e.map, e.room); } } G.busy = false; }
// buang semua isi dunia yang berasal dari pertandingan
function wipe() { for (const s of soldiers.values()) s.remove(view.scene); soldiers.clear(); for (const m of nades.values()) view.scene.remove(m); nades.clear(); for (const d of drops.values()) view.scene.remove(d.m); drops.clear(); dropq.length = 0; calls.clear(); hud.dead(); $('medal').classList.remove('on'); G.near = null; if (bombMesh) bombMesh.visible = false; fx.reset(); flash = 0; $('fls').style.opacity = 0; }
function leave(msg = '') { vote = null; $('vote').classList.remove('on'); G.playing = G.active = false; G.lost = null; bangun?.(); $('putus').classList.remove('on'); net.close(); catat(null); document.exitPointerLock?.(); document.body.classList.remove('play', 'latih', 'gg'); $('pause').classList.remove('on'); hud.buy(false); G.snap = G.me = null; G.alive = false; keys = 0; down = false; wipe(); hud.radio(false); hud.c = {}; hud.marks([], view.cam, G.st); $('chat').innerHTML = $('feed').innerHTML = ''; if (view.grade) view.grade.uniforms.uSat.value = 1; history.replaceState(null, '', location.pathname); $('room').value = ''; $('msg').textContent = msg; rooms(); }

async function boot() {
  const step = (x, p) => { $('lt').textContent = x; $('lb').style.width = p + '%'; return new Promise((r) => setTimeout(r, 20)); };
  $('kota').textContent = MAP.TAG; $('name').value = pref.name; $('room').value = (qs.get('room') || '').toUpperCase().slice(0, 8); panelTombol(); panelBidik(); gayaBidik(pref); bindSet();
  $('chatf').onsubmit = (e) => { e.preventDefault(); const x = $('chati').value.trim(); if (x) net.send({ t: 'm', x, tt: G.chatT ? 1 : 0 }); chat(false); };
  $('go').onclick = () => enter(); $('lat').onclick = () => enter({ room: '', create: true, mode: 'latih', level: 1 }); $('mk').onclick = () => enter({ room: '', create: true }); $('mkp').onclick = () => enter({ room: '', create: true, priv: true }); $('rooms').onclick = (e) => { const b = e.target.closest('button'); if (b) enter({ room: b.dataset.r }); };
  $('vty').onclick = () => suara(true); $('vtn').onclick = () => suara(false); $('resume').onclick = () => pause(false); $('quit').onclick = () => leave(); $('swap').onclick = () => { net.send({ t: 'tm', team: G.team === 'red' ? 'blue' : 'red' }); pause(false); }; $('copy').onclick = async () => { const u = location.origin + '/?room=' + G.room + '&map=' + ID; try { await navigator.clipboard.writeText(u); $('copy').textContent = 'Tautan tersalin'; } catch { prompt('Salin tautan ini', u); } setTimeout(() => ($('copy').textContent = 'Salin tautan undangan'), 1800); }; $('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().then(() => navigator.keyboard?.lock?.(kodeSemua())).catch(() => {});
  await step('Menyiapkan mesin grafis', 8); const qn = pickQuality(); if (!qn) { $('lt').textContent = 'Browser ini tidak mendukung WebGL 2. Coba Chrome, Edge, atau Firefox terbaru.'; return; } G.q = qn; view = G.view = new View($('c'), QUALITY[qn]); $('qnow').textContent = pref.q === 'auto' ? `Otomatis memilih: ${QUALITY[qn].name}` : '';
  await step('Memuat pencahayaan', 20); await Promise.all([loadProbes(), loadFace(), loadBody(), loadHands(), loadGuns(qn === 'high' ? 1 : 0.5)]); await step('Membangun ' + MAP.NAME, 38); scenery = buildWorld(view.scene, view.q); await step('Menyiapkan pasukan', 66); fx = new FX(view, qn === 'low', world); if (view.q.every === 0) fshadow = new FakeShadows(view.scene); Soldier.world = world; Soldier.cam = view.cam; if (qn === 'low') Soldier.near = 3.5; const tmp = new Soldier(view.scene, 'blue'); tmp.setWeapon('ss2'); tmp.g.position.set(0, -30, 0); await step('Menyiapkan senjata', 78); vm = G.vm = new ViewModel(view, view.scene.environment); vm.setTeam('blue'); for (const w of WLIST) vm.set(w, WEAPONS[w].type); vm.set('g2', 'pistol'); await step('Memotret pasukan', 84); const ic = makeIcons(view); hud = G.hud = new Hud(G, ic); $('tb').src = $('ta1').src = ic.body.blue; $('tr').src = $('ta2').src = ic.body.red; squad0();
  await step('Memanaskan shader', 90); try { await Promise.race([Promise.all([view.r.compileAsync(view.scene, view.cam), view.r.compileAsync(view.vm, view.vmCam)]), new Promise((r) => setTimeout(r, 6000))]); } catch {} view.render(true); tmp.remove(view.scene); A.setOcclusion((p) => { const c = view.cam.position; return !world.los(c.x, c.y, c.z, p.x, p.y, p.z); });
  G.fx = fx; requestAnimationFrame(frame); soldierIdle(); await step('Siap', 100); document.body.classList.add('ready'); if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) $('msg').textContent = 'Permainan ini butuh mouse dan keyboard.';
  if (sesi && sesi.map === ID && Date.now() - sesi.t < 60000 && (!$('room').value || $('room').value === sesi.room)) { $('room').value = sesi.room; $('msg').textContent = `Kamu tadi terputus dari ruang ${sesi.room}. Tekan Main sekarang untuk kembali.`; } else sesi = null;
  setInterval(() => { if (G.playing && !G.lost) catat(); }, 5000); addEventListener('pagehide', () => { if (G.playing) catat(); }); rooms(); setInterval(rooms, 5000);
}
G.test = { equip, shoot: () => { clicked = true; down = true; }, stop: () => (down = false), key: (b, on) => (keys = on ? keys | b : keys & ~b), look: (y, p) => { yaw = y; pitch = p; }, get yaw() { return yaw; }, get err() { return err.length(); }, enter, leave, buy, soldiers, drops, scope: () => (scoped = !scoped), BTN };
boot().catch((e) => { console.error(e); $('lt').textContent = 'Gagal memuat: ' + e.message; });
