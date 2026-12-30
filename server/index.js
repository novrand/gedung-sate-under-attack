// HTTP statis + WebSocket. Tanpa langkah build: node server/index.js
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { modeId } from '../shared/mode.js';
import { Room } from './room.js';
import { LIST, mapId } from '../shared/maps/list.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = +process.env.PORT || 3456, MAX_ROOMS = +process.env.MAX_ROOMS || 20;
// Pemain yang terputus: tempatnya disimpan selama ini (detik). Menutup atau memuat ulang tab memakai batas yang lebih pendek.
const HOLD = +process.env.REJOIN_SECONDS || 60, HOLD_TAB = Math.min(30, HOLD);
// Di balik proxy, batasi pemakaian per alamat pemain. TRUST_PROXY=1: X-Forwarded-For (Caddy menimpanya).
// TRUST_PROXY=cf: CF-Connecting-IP (Render; di sana X-Forwarded-For bisa dipalsukan pemain).
const PROXY = { 1: 'x-forwarded-for', cf: 'cf-connecting-ip' }[process.env.TRUST_PROXY], IP_CONN = +process.env.MAX_CONN_PER_IP || 20, IP_ROOMS = +process.env.MAX_ROOMS_PER_IP || 3, perIp = new Map();
let closing = false;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.bin': 'application/octet-stream', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon' };
const MOUNT = [['/shared/', path.join(ROOT, 'shared')], ['/vendor/three/', path.join(ROOT, 'node_modules/three')], ['/', path.join(ROOT, 'public')]];
const cache = new Map();

const server = http.createServer((req, res) => {
  let u; try { u = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (u === '/api/rooms') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return res.end(JSON.stringify([...rooms.values()].filter((r) => !r.priv).map((r) => ({ id: r.id, map: r.mapId, mode: r.mode, humans: r.humans, level: r.level, score: r.score })))); }
  if (u === '/healthz') { res.writeHead(closing ? 503 : 200, { 'cache-control': 'no-store' }); return res.end(closing ? 'tutup' : 'ok'); }
  if (u === '/') u = '/index.html';
  const m = MOUNT.find(([p]) => u.startsWith(p)), base = m[1], f = path.normalize(path.join(base, u.slice(m[0].length)));
  if (!f.startsWith(base + path.sep)) { res.writeHead(403).end(); return; }
  fs.stat(f, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404).end('404'); return; }
    const tag = `"${st.mtimeMs.toString(36)}-${st.size}"`, h = { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', etag: tag, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' };
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, h); return res.end(); }
    const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || '') && !/\.png$/.test(f), key = f + tag + gz;
    if (gz) h['content-encoding'] = 'gzip'; h.vary = 'accept-encoding';
    const c = cache.get(key); if (c) { res.writeHead(200, h); return res.end(c); }
    fs.readFile(f, (er, b) => { if (er) { res.writeHead(500).end(); return; } const o = gz ? zlib.gzipSync(b) : b; if (cache.size > 300) cache.clear(); cache.set(key, o); res.writeHead(200, h); res.end(o); });
  });
});

const rooms = new Map(), drop = (r) => { r.close(); rooms.delete(r.id); };
const code = () => { let s; do s = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join(''); while (rooms.has(s)); return s; };
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192, perMessageDeflate: false });

wss.on('connection', (ws, req) => {
  const refuse = (x) => { ws.on('error', () => {}); ws.send(JSON.stringify({ t: 'err', x })); ws.close(1013); };
  if (closing) return refuse('Server sedang diperbarui, coba lagi sebentar'); if (wss.clients.size > MAX_ROOMS * 10 + 50) return refuse('Server penuh, coba lagi nanti');
  const ip = PROXY ? String(req.headers[PROXY] || req.socket.remoteAddress).split(',')[0].trim() : '', use = PROXY ? perIp.get(ip) || { conn: 0 } : null;
  if (use) { if (use.conn >= IP_CONN) return refuse('Terlalu banyak koneksi dari jaringan ini'); use.conn++; perIp.set(ip, use); ws.on('close', () => { if (--use.conn <= 0) perIp.delete(ip); }); }
  const idle = setTimeout(() => { if (!p) ws.close(1008, 'tidak bergabung'); }, 15000); ws.on('close', () => clearTimeout(idle));
  // alamat untuk larangan masuk setelah voting; alamat komputer sendiri (misalnya lewat tunnel) dipakai bersama, jadi diabaikan
  const asal = ip || String(req.socket.remoteAddress || ''), alamat = /^(::1|(::ffff:)?127\.)/.test(asal) ? '' : asal;
  let p = null, room = null, bye = false, quota = 200, qt = Date.now(); ws.alive = true; ws.on('pong', () => (ws.alive = true));
  ws.on('error', () => {});
  ws.on('message', (raw) => {
    const now = Date.now(); quota = Math.min(300, quota + (now - qt) * 0.2); qt = now; if (--quota < 0) { bye = true; return ws.close(1008, 'terlalu banyak pesan'); }
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    if (p && p.ws !== ws) return; // sudah digantikan koneksi baru
    if (m.t === 'join' && !p) {
      const name = String(m.name || '').replace(/[<>\x00-\x1f]/g, '').trim().slice(0, 16) || 'Prajurit' + Math.floor(Math.random() * 900 + 100), mode = modeId(m.mode); const map = mapId(m.map); let id = String(m.room || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      const hi = (back) => { ws.send(JSON.stringify({ t: 'hi', id: p.id, room: room.id, map: room.mapId, mode: room.mode, team: p.team, level: room.level, bots: room.fill, priv: !!room.priv, key: p.key, hold: HOLD, back })); if (p.alive) ws.send(JSON.stringify({ t: 'spawn', x: p.s.x, y: p.s.y, z: p.s.z, yaw: p.yaw })); room.dirty = true; };
      const cid = typeof m.cid === 'string' ? m.cid.slice(0, 40) : '';
      const q = m.key && rooms.get(id)?.byKey(m.key); // kembali ke tempat semula
      if (q) { p = q; room = rooms.get(id); const gone = !q.ws, old = room.attach(q, ws); if (old) { old.close(4001, 'dilanjutkan di koneksi lain'); setTimeout(() => old.terminate(), 2000); } hi(1); if (gone) room.info(`${p.name} tersambung lagi`, p.team); return; }
      if (id) room = rooms.get(id); else if (!m.create) room = [...rooms.values()].filter((r) => !r.priv && r.mode === mode && r.mapId === map && r.humans < 10 && !r.dilarang(cid, alamat)).sort((a, b) => b.humans - a.humans)[0];
      const larang = room?.dilarang(cid, alamat); if (larang) { room = null; return ws.send(JSON.stringify({ t: 'err', x: `Kamu dikeluarkan dari ruang ini lewat voting. Bisa masuk lagi ${Math.ceil(larang / 60)} menit lagi`, full: 1 })); }
      // klien memuat satu peta; bila ruangnya di tempat lain, minta ia memuat peta itu dulu
      if (room && room.mapId !== map) { const x = room.mapId; room = null; return ws.send(JSON.stringify({ t: 'err', x: `Ruang ini ada di ${LIST[x].name}`, map: x, room: id })); }
      if (!room) { if (rooms.size >= MAX_ROOMS) return ws.send(JSON.stringify({ t: 'err', x: 'Server penuh, coba lagi nanti' })); if (use && [...rooms.values()].filter((r) => r.ip === ip).length >= IP_ROOMS) return ws.send(JSON.stringify({ t: 'err', x: 'Terlalu banyak ruang dari jaringan ini' })); id ||= code(); room = new Room(id, { mode, map, level: Number.isInteger(m.level) ? m.level : 1, bots: m.bots !== false }, drop); room.priv = !!m.priv || mode === 'latih'; room.ip = ip; rooms.set(id, room); }
      p = room.join(ws, name, m.team); if (!p) { ws.send(JSON.stringify({ t: 'err', x: 'Ruang penuh (10 pemain)', full: 1 })); room = null; return; }
      p.cid = cid; p.ip = alamat; hi(0); room.info(`${p.name} bergabung`, p.team); return;
    }
    if (!p) return;
    try { switch (m.t) {
      case 'bye': bye = true; ws.close(1000); break;
      case 'c': room.cmds(p, m.c); break; case 'f': room.fire(p, m); break; case 'r': room.reload(p); break; case 'w': room.setWeapon(p, String(m.w)); break; case 'b': room.buy(p, String(m.i)); break; case 'm': room.chat(p, m.x, m.tt); break; case 'tm': room.changeTeam(p, m.team); break;
      case 'drop': room.dropHeld(p); break; case 'pk': room.pick(p); break; case 'uji': room.mulaiUji(p); break; case 'vk': room.mulaiVote(p, m.id); break; case 'v': room.suara(p, !!m.y); break; case 'rd': room.radio(p, m.i); break;
      case 'p': p.ping = Math.max(0, Math.min(999, m.l | 0)); ws.send(JSON.stringify({ t: 'p', c: m.c })); break;
    } } catch (e) { console.error(`Pesan ${m.t}:`, e); }
  });
  ws.on('close', (code) => {
    if (!p || !room || p.ws !== ws) return; const r = room, q = p; room = p = null; if (!rooms.has(r.id)) return;
    if (bye) { r.leave(q); if (rooms.has(r.id)) r.info(`${q.name} keluar`); return; }
    r.detach(q, code === 1001 ? HOLD_TAB : HOLD); r.info(`${q.name} terputus, tempatnya disimpan sebentar`, q.team);
  });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000);

for (const s of [server, wss]) s.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `\n  Port ${PORT} sudah dipakai. Tutup server yang lama atau atur variabel PORT ke angka lain.\n` : e); process.exit(1); });
server.listen(PORT, () => {
  console.log(`\n  GEDUNG SATE UNDER ATTACK\n  Lokal   : http://localhost:${PORT}`);
  for (const l of Object.values(os.networkInterfaces())) for (const a of l) if (a.family === 'IPv4' && !a.internal) console.log(`  Jaringan: http://${a.address}:${PORT}`);
  console.log('');
});

// Layanan hosting mengirim SIGTERM saat memasang versi baru: beri tahu pemain, lalu tutup dengan rapi.
function stop() {
  if (closing) return; closing = true; for (const r of rooms.values()) r.info('Server diperbarui, sambungan akan terputus');
  setTimeout(() => { for (const ws of wss.clients) ws.close(1001, 'server diperbarui'); server.close(); setTimeout(() => process.exit(0), 1000); }, 3000);
}
process.on('SIGTERM', stop); process.on('SIGINT', () => process.exit(0));
