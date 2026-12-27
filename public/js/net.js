// Koneksi WebSocket + sinkronisasi waktu server + buffer snapshot.
const DIAM = 6000; // selama ini tanpa kabar dari server = koneksi dianggap putus (ms)
export class Net {
  constructor(h) { this.h = h; this.snaps = []; this.off = null; this.ping = 0; this.ws = null; this.T = 0; }
  connect(join) {
    return new Promise((ok, no) => {
      const ws = (this.ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws')); let hi = false, rx = performance.now(), diam = 0; const to = setTimeout(() => { if (!hi) { ws.close(); no(new Error('Server tidak merespons')); } }, 9000);
      const lost = (code) => { if (this.ws !== ws) return; this.ws = null; clearInterval(this.pi); this.h.closed?.(code); };
      // koneksi yang mati diam-diam (ganti wifi, laptop tidur) tidak selalu memberi tahu browser
      const tick = () => { this.send({ t: 'p', c: performance.now(), l: Math.round(this.ping) }); diam = performance.now() - rx > DIAM ? diam + 1 : 0; if (diam > 1) { lost(0); ws.close(); } };
      ws.onopen = () => ws.send(JSON.stringify({ t: 'join', ...join })); ws.onerror = () => { clearTimeout(to); no(new Error('Tidak bisa terhubung ke server')); };
      ws.onclose = (e) => { clearTimeout(to); if (hi) lost(e.code); else no(new Error('Tidak bisa terhubung ke server')); };
      ws.onmessage = (e) => { if (this.ws !== ws) return; rx = performance.now(); const m = JSON.parse(e.data); if (m.t === 'hi') { hi = true; clearTimeout(to); this.snaps = []; this.off = null; clearInterval(this.pi); this.pi = setInterval(tick, 1000); this.h.hi(m); ok(m); return; } if (m.t === 'err') { clearTimeout(to); no(Object.assign(new Error(m.x), { map: m.map, room: m.room, full: m.full })); return; } if (m.t === 'p') { const r = performance.now() - m.c; this.ping = this.ping ? this.ping * 0.7 + r * 0.3 : r; return; } if (m.t === 's') this.snap(m); this.h[m.t]?.(m); };
    });
  }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  // keluar atas kemauan sendiri: server langsung melepas tempatnya
  close() { const w = this.ws; if (w?.readyState === 1) w.send('{"t":"bye"}'); this.ws = null; clearInterval(this.pi); w?.close(); }
  snap(m) { const now = performance.now() / 1000, o = m.T - now; if (this.off === null || Math.abs(o - this.off) > 0.6) this.off = o; else this.off += (o - this.off) * (o > this.off ? 0.12 : 0.02); m.at = now; m.P = new Map(m.p.map((q) => [q[0], q])); this.snaps.push(m); if (this.snaps.length > 40) this.snaps.shift(); this.T = m.T; }
  get time() { return performance.now() / 1000 + (this.off || 0); }
  // dua snapshot pengapit waktu t
  pair(t) { const s = this.snaps; for (let i = s.length - 1; i > 0; i--) if (s[i - 1].T <= t) return [s[i - 1], s[i], Math.min(1.3, Math.max(0, (t - s[i - 1].T) / (s[i].T - s[i - 1].T || 1)))]; return s.length ? [s[0], s[0], 0] : null; }
}
