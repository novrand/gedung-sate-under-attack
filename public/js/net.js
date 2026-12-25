// Koneksi WebSocket + sinkronisasi waktu server + buffer snapshot.
export class Net {
  constructor(h) { this.h = h; this.snaps = []; this.off = null; this.ping = 0; this.ws = null; this.T = 0; }
  connect(join) {
    return new Promise((ok, no) => {
      const ws = (this.ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws')); let hi = false; const to = setTimeout(() => { if (!hi) { ws.close(); no(new Error('Server tidak merespons')); } }, 9000);
      ws.onopen = () => ws.send(JSON.stringify({ t: 'join', ...join })); ws.onerror = () => { clearTimeout(to); no(new Error('Tidak bisa terhubung ke server')); };
      ws.onclose = () => { clearInterval(this.pi); if (hi && this.ws === ws) this.h.closed?.(); };
      ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'hi') { hi = true; clearTimeout(to); this.snaps = []; this.off = null; this.pi = setInterval(() => this.send({ t: 'p', c: performance.now(), l: Math.round(this.ping) }), 1000); this.h.hi(m); ok(m); return; } if (m.t === 'err') { clearTimeout(to); no(Object.assign(new Error(m.x), { map: m.map, room: m.room })); return; } if (m.t === 'p') { const r = performance.now() - m.c; this.ping = this.ping ? this.ping * 0.7 + r * 0.3 : r; return; } if (m.t === 's') this.snap(m); this.h[m.t]?.(m); };
    });
  }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() { const w = this.ws; this.ws = null; clearInterval(this.pi); w?.close(); }
  snap(m) { const now = performance.now() / 1000, o = m.T - now; if (this.off === null || Math.abs(o - this.off) > 0.6) this.off = o; else this.off += (o - this.off) * (o > this.off ? 0.12 : 0.02); m.at = now; m.P = new Map(m.p.map((q) => [q[0], q])); this.snaps.push(m); if (this.snaps.length > 40) this.snaps.shift(); this.T = m.T; }
  get time() { return performance.now() / 1000 + (this.off || 0); }
  // dua snapshot pengapit waktu t
  pair(t) { const s = this.snaps; for (let i = s.length - 1; i > 0; i--) if (s[i - 1].T <= t) return [s[i - 1], s[i], Math.min(1.3, Math.max(0, (t - s[i - 1].T) / (s[i].T - s[i - 1].T || 1)))]; return s.length ? [s[0], s[0], 0] : null; }
}
