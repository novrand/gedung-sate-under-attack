// Pemain otomatis untuk pengujian (dimuat manual dari konsol: import('/js/autopilot.js')).
const G = window.G, B = G.test.BTN, S = (window.stat = { hits: 0, kills: 0, deaths: 0, err: 0, shots: 0, fps: [], e: [] });
addEventListener('error', (e) => S.e.push(e.message + ' ' + e.filename + ':' + e.lineno + ':' + e.colno)); addEventListener('unhandledrejection', (e) => S.e.push('' + e.reason));
const h = G.hit; G.hit = (m) => { S.hits++; if (m.k) S.kills++; S.last = performance.now(); h(m); };
let al = false, mate = 0, crumbs = [], hold = 0;
window.AP = setInterval(() => {
  if (al && !G.alive) S.deaths++; if (!al && G.alive) { mate = 0; crumbs = []; } al = G.alive; if (!G.alive || !G.snap || window.APoff) return; S.err = Math.max(S.err, G.test.err); S.fps.push(G.fps); const st = G.st, now = performance.now(), D = (s) => Math.hypot(s.p.x - st.x, s.p.z - st.z, s.p.y - st.y);
  const all = [...G.test.soldiers].filter(([id, s]) => id !== G.id && !s.dead && s.g.visible && s.p); let foe = null, bd = 90; for (const [, s] of all) if (s.team !== G.team && now / 1000 - (s.seen || -9) < 0.25 && D(s) < bd) { bd = D(s); foe = s; }
  if (foe) { hold = now; const o = foe.p, dx = o.x + o.vx * 0.02 - st.x, dz = o.z + o.vz * 0.02 - st.z, dy = o.y + (o.crouch ? 0.9 : 1.25) - st.y - (st.crouch ? 1.16 : 1.64), p = G.pun || [0, 0]; G.test.look(Math.atan2(-dx, -dz) - p[0], Math.atan2(dy, Math.hypot(dx, dz)) - p[1]); G.test.key(255, false); if (Math.hypot(st.vx, st.vz) < 1.8) { S.shots++; G.test.shoot(); } } else { G.test.stop();
    let m = G.test.soldiers.get(mate); if (!m || m.dead || !m.p) { const l = all.filter(([, s]) => s.team === G.team).sort((a, b) => D(a[1]) - D(b[1]))[0]; mate = l?.[0] || 0; crumbs = []; m = l?.[1]; } if (!m) return; const c = crumbs[crumbs.length - 1]; if (!c || Math.hypot(c[0] - m.p.x, c[1] - m.p.z) > 0.5) crumbs.push([m.p.x, m.p.z]); while (crumbs.length && Math.hypot(crumbs[0][0] - st.x, crumbs[0][1] - st.z) < 0.55) crumbs.shift(); const go = crumbs.length > 4; if (go) G.test.look(Math.atan2(-(crumbs[0][0] - st.x), -(crumbs[0][1] - st.z)), 0); G.test.key(B.F, go); G.test.key(B.JUMP, go && Math.hypot(st.vx, st.vz) < 0.3 && Math.random() < 0.2); }
}, 30);
// jeda otomatis tepat setelah peluru mengenai lawan, untuk tangkapan layar
window.untilHit = (ms = 25000) => new Promise((r) => { const t0 = performance.now(), n = S.hits, i = setInterval(() => { if (S.hits > n || performance.now() - t0 > ms) { clearInterval(i); r(S.hits - n); } }, 15); });
