// Seluruh suara disintesis dengan WebAudio — tanpa berkas audio.
let C = null, master, dry, wet, noise, vol = 0.8, ruang = true; const L = { x: 0, y: 0, z: 0, yaw: 0 };
export let occluded = null; export const setOcclusion = (f) => (occluded = f);
export function initAudio() {
  if (C) { C.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; C = new AC();
  const cmp = C.createDynamicsCompressor(); cmp.threshold.value = -14; cmp.ratio.value = 5; cmp.attack.value = 0.002; cmp.release.value = 0.16; master = C.createGain(); master.gain.value = vol; cmp.connect(master); master.connect(C.destination); dry = C.createGain(); dry.connect(cmp);
  noise = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = C.createBuffer(2, C.sampleRate * 1.6, C.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let lp = 0; for (let i = 0; i < q.length; i++) { const t = i / q.length; lp += (Math.random() * 2 - 1 - lp) * (0.55 - 0.45 * t); q[i] = lp * Math.pow(1 - t, 3.2); } } const cv = C.createConvolver(); cv.buffer = ir; wet = C.createGain(); wet.gain.value = 0.5; wet.connect(cv); cv.connect(cmp); ambience(); posisi(L.x, L.y, L.z, L.yaw, 0);
  const w = C.createPanner(); w.panningModel = 'HRTF'; w.connect(dry); // memancing browser memuat data HRTF sebelum tembakan pertama
}
export const setVolume = (v) => { vol = v; if (master) master.gain.value = v; };
export const listener = (x, y, z, yaw, pitch = 0) => { L.x = x; L.y = y; L.z = z; L.yaw = yaw; if (C) posisi(x, y, z, yaw, pitch); };
// suara 3D: arah depan, belakang, dan atas ikut terdengar lewat headphone; bila dimatikan, hanya kiri dan kanan
export const setRuang = (v) => (ruang = v);
const isi = (o, k, v) => { o[k].value = v; };
function posisi(x, y, z, yaw, pitch) {
  const l = C.listener, s = Math.sin(yaw), c = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch), f = [-s * cp, sp, -c * cp], u = [s * sp, cp, c * sp];
  if (!l.positionX) { l.setPosition(x, y, z); l.setOrientation(...f, ...u); return; } // Firefox
  isi(l, 'positionX', x); isi(l, 'positionY', y); isi(l, 'positionZ', z); isi(l, 'forwardX', f[0]); isi(l, 'forwardY', f[1]); isi(l, 'forwardZ', f[2]); isi(l, 'upX', u[0]); isi(l, 'upY', u[1]); isi(l, 'upZ', u[2]);
}
// [masuk, keluar]
function arah(p, r, d) {
  const st = C.createStereoPanner(), k = r * Math.min(1, d / 2.5); st.pan.value = ruang ? k * 0.45 : Math.max(-0.92, Math.min(0.92, k)); if (!ruang) return [st, st]; // sedikit geseran biasa tetap ditambahkan supaya kiri-kanan jelas juga di speaker
  const n = C.createPanner(); n.panningModel = 'HRTF'; n.distanceModel = 'linear'; n.rolloffFactor = 0; if (n.positionX) { isi(n, 'positionX', p.x); isi(n, 'positionY', p.y); isi(n, 'positionZ', p.z); } else n.setPosition(p.x, p.y, p.z); n.connect(st); return [n, st]; // redaman jarak dihitung sendiri di out()
}
// keluaran berposisi: arah, redaman jarak, dan teredam bila terhalang dinding
const TARAF = [1, 0.5]; // penyama keras suara: [kiri-kanan, 3D]
function out(p, ref = 6, send = 0.3) {
  const g = C.createGain(); if (!p) { g.connect(dry); if (send) { const s = C.createGain(); s.gain.value = send; g.connect(s); s.connect(wet); } return g; }
  const dx = p.x - L.x, dy = p.y - L.y, dz = p.z - L.z, d = Math.hypot(dx, dy, dz), r = (dx * Math.cos(L.yaw) - dz * Math.sin(L.yaw)) / (d || 1), oc = d > 2 && occluded?.(p) ? 1 : 0, lp = C.createBiquadFilter(), [pi, pn] = arah(p, r, d), a = C.createGain();
  // data HRTF bersifat umum, jadi bunyi dari belakang dibuat sedikit lebih redup supaya mudah dibedakan
  const bk = ruang && d > 1 ? Math.max(0, (dx * Math.sin(L.yaw) + dz * Math.cos(L.yaw)) / d) : 0;
  lp.type = 'lowpass'; lp.frequency.value = Math.max(320, 17000 * Math.exp(-d / 38) * (oc ? 0.17 : 1) * (1 - 0.55 * bk)); a.gain.value = (ref / (ref + d)) * (oc ? 0.6 : 1) * (1 - 0.12 * bk) * TARAF[+ruang]; g.connect(lp); lp.connect(a); a.connect(pi); pn.connect(dry); const s = C.createGain(); s.gain.value = send * (0.6 + Math.min(1, d / 30)); pn.connect(s); s.connect(wet); return g;
}
const now = () => C.currentTime;
function nz(o, t, dur, vol, type, f0, f1 = f0, q = 0.8, att = 0.001) { const s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(o); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02); }
function tone(o, t, dur, vol, type, f0, f1 = f0, att = 0.002) { const s = C.createOscillator(), g = C.createGain(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(15, f1), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(g); g.connect(o); s.start(t); s.stop(t + dur + 0.02); }
const GUN = { g2: [0.5, 2600, 0.09, 190, 0.16], g2e: [0.58, 2350, 0.1, 172, 0.19], pm3: [0.42, 3000, 0.07, 210, 0.12], sg1: [1.05, 1150, 0.22, 85, 0.42], ss2: [0.68, 2500, 0.11, 150, 0.24], ss1: [0.74, 2200, 0.12, 136, 0.26], spr3: [1.2, 1500, 0.24, 75, 0.6] };
export function shot(w, p) { if (!C) return; const [v, f, d, lo, tail] = GUN[w] || GUN.ss2, t = now(), o = out(p, 13, 0.55); nz(o, t, 0.018, v * 1.1, 'highpass', 3200); nz(o, t, d, v, 'lowpass', f * 2.6, f * 0.4, 0.7); nz(o, t, tail, v * 0.42, 'bandpass', f * 0.6, f * 0.16, 0.6); tone(o, t, d * 1.1, v * 0.95, 'sine', lo * 1.9, lo * 0.4); if (!p) { nz(o, t + 0.035, 0.03, 0.09, 'bandpass', 4200, 3000, 3); if (w === 'sg1') { nz(o, t + 0.07, 0.03, 0.2, 'bandpass', 1900, 1200, 3); nz(o, t + 0.13, 0.03, 0.18, 'bandpass', 2600, 1700, 3); } if (w === 'spr3') { nz(o, t + 0.55, 0.05, 0.16, 'bandpass', 2600, 1800, 3); nz(o, t + 0.85, 0.05, 0.2, 'bandpass', 2000, 1500, 3); } } }
export function boom(p, big = 1) { if (!C) return; const t = now(), o = out(p, 26 * big, 0.8); nz(o, t, 0.05, 1.4, 'highpass', 1200); nz(o, t, 0.9 * big, 1.6, 'lowpass', 1500, 60, 0.6); tone(o, t, 0.7 * big, 1.5, 'sine', 95, 22); nz(o, t + 0.12, 1.9 * big, 0.5, 'lowpass', 500, 70, 0.5, 0.08); }
const click = (o, t, f, v) => { nz(o, t, 0.028, v, 'bandpass', f, f * 0.7, 4); tone(o, t, 0.02, v * 0.3, 'square', f * 0.4, f * 0.3); };
export function reloadSnd(w, dur, p) { if (!C) return; const t = now(), o = out(p, 3, 0.12), v = p ? 0.4 : 0.34; if (w === 'sg1') { for (let i = 0; i < 5; i++) click(o, t + 0.35 + i * (dur - 0.9) / 5, 1700 + i * 60, v * 0.8); click(o, t + dur - 0.35, 1400, v); click(o, t + dur - 0.2, 2000, v); return; } click(o, t + dur * 0.16, 1800, v); nz(o, t + dur * 0.2, 0.12, v * 0.25, 'bandpass', 900, 500, 1); click(o, t + dur * 0.55, 1300, v * 1.2); click(o, t + dur * 0.8, 2300, v); click(o, t + dur * 0.87, 1700, v * 1.1); }
export const S = {
  dry: () => click(out(null, 1, 0), now(), 2600, 0.3), draw: () => { const o = out(null, 1, 0.05), t = now(); nz(o, t, 0.11, 0.08, 'bandpass', 700, 1500, 1); click(o, t + 0.12, 1900, 0.16); },
  hit: (h) => { const o = out(null, 1, 0), t = now(); if (h) { tone(o, t, 0.12, 0.3, 'triangle', 2100, 1600); tone(o, t, 0.09, 0.2, 'sine', 3150, 2900); } else tone(o, t, 0.05, 0.22, 'triangle', 900, 620); },
  kill: () => { const o = out(null, 1, 0.1), t = now(); tone(o, t, 0.1, 0.24, 'triangle', 660, 660); tone(o, t + 0.07, 0.2, 0.26, 'triangle', 990, 985); },
  ouch: () => { const o = out(null, 1, 0.05), t = now(); nz(o, t, 0.12, 0.5, 'lowpass', 900, 200); tone(o, t, 0.1, 0.4, 'sine', 160, 70); },
  step: (p, m, v = 1) => { const o = out(p, 3.2, 0.12), t = now(), k = (p ? 0.55 : 0.16) * v, g = m === 'grass' || m === 'soil'; nz(o, t, g ? 0.09 : 0.055, k, g ? 'bandpass' : 'lowpass', (g ? 1500 : 900) * (0.85 + Math.random() * 0.3), g ? 700 : 260, 0.8); tone(o, t, 0.05, k * 0.8, 'sine', 120 + Math.random() * 25, 55); },
  land: (p) => { const o = out(p, 4, 0.15), t = now(); nz(o, t, 0.12, 0.4, 'lowpass', 700, 150); tone(o, t, 0.1, 0.4, 'sine', 110, 45); },
  knife: (h, p) => { const o = out(p, 3, 0.1), t = now(); nz(o, t, 0.16, 0.24, 'bandpass', 900, 3600, 1.4, 0.05); if (h) nz(o, t + 0.09, 0.1, 0.5, 'lowpass', 1100, 250); }, bounce: (p) => { const o = out(p, 5, 0.25), t = now(); tone(o, t, 0.06, 0.3, 'triangle', 1500 + Math.random() * 500, 900); nz(o, t, 0.04, 0.3, 'bandpass', 3000, 1800, 3); },
  throw: (p) => { const o = out(p, 3, 0.05), t = now(); click(o, t, 3200, 0.2); nz(o, t + 0.06, 0.2, 0.16, 'bandpass', 500, 1500, 1, 0.06); }, bang: (p) => { const o = out(p, 24, 0.6), t = now(); nz(o, t, 0.06, 1.8, 'highpass', 1500); nz(o, t, 0.3, 1.2, 'lowpass', 5000, 200); tone(o, t, 0.2, 1, 'sine', 220, 50); }, hiss: (p) => { const o = out(p, 7, 0.15), t = now(); nz(o, t, 3.6, 0.4, 'bandpass', 3800, 1600, 0.6, 0.12); },
  ring: (a) => { const o = out(null, 1, 0), t = now(); tone(o, t, 1 + a * 3, 0.14 * a, 'sine', 3900, 3850, 0.05); }, beep: (p, f = 1) => { const o = out(p, 9, 0.2), t = now(); tone(o, t, 0.09, 0.5, 'square', 2300 * f, 2300 * f); }, ui: () => tone(out(null, 1, 0), now(), 0.04, 0.12, 'triangle', 880, 1100), buy: () => { const o = out(null, 1, 0), t = now(); click(o, t, 1700, 0.3); click(o, t + 0.09, 2400, 0.25); }, whiz: (p) => { const o = out(p, 2, 0.05), t = now(); nz(o, t, 0.11, 0.5, 'bandpass', 5200, 1500, 2.5, 0.02); }, tick: () => tone(out(null, 1, 0), now(), 0.06, 0.16, 'square', 700, 700),
  // makin panjang beruntunnya, makin tinggi nadanya
  medal: (n) => { const o = out(null, 1, 0.35), t = now(), b = [523, 587, 659, 784, 1047][Math.min(5, n) - 1]; nz(o, t, 0.05, 0.16, 'highpass', 3500); for (let i = 0; i < Math.min(4, n + 1); i++) { tone(o, t + i * 0.075, 0.3, 0.17, 'triangle', b * [1, 1.25, 1.5, 2][i], b * [1, 1.25, 1.5, 2][i], 0.004); tone(o, t + i * 0.075, 0.2, 0.05, 'square', b * [1, 1.25, 1.5, 2][i]); } },
  radio: () => { const o = out(null, 1, 0), t = now(); nz(o, t, 0.09, 0.13, 'bandpass', 1900, 1700, 2.5); tone(o, t, 0.05, 0.07, 'square', 1250); nz(o, t + 0.13, 0.05, 0.07, 'bandpass', 2300, 2100, 2.5); },
  pick: (p) => { const o = out(p, 3, 0.05), t = now(); nz(o, t, 0.08, 0.14, 'bandpass', 900, 1700, 1); click(o, t + 0.07, 1500, 0.24); click(o, t + 0.15, 2200, 0.2); },
  win: (w) => { const o = out(null, 1, 0.5), t = now(); (w ? [392, 494, 587, 784] : [392, 349, 311, 262]).forEach((f, i) => { tone(o, t + i * 0.16, i === 3 ? 1.1 : 0.3, 0.2, 'sawtooth', f, f, 0.03); tone(o, t + i * 0.16, i === 3 ? 1.1 : 0.3, 0.16, 'triangle', f / 2, f / 2, 0.03); }); },
};
for (const k in S) { const f = S[k]; S[k] = (...a) => { if (C) f(...a); }; }
function ambience() { const o = C.createGain(); o.gain.value = 0.022; const s = C.createBufferSource(), f = C.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 340; s.connect(f); f.connect(o); o.connect(dry); s.start(); const far = () => { if (C.state === 'running' && !document.hidden) { const a = Math.random() * 6.28, p = { x: L.x + Math.cos(a) * 95, y: 12, z: L.z + Math.sin(a) * 95 }, k = occluded; occluded = null; if (Math.random() < 0.35) boom(p, 0.5); else { const n = 2 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) setTimeout(() => shot('ss1', p), i * 105); } occluded = k; } setTimeout(far, 7000 + Math.random() * 14000); }; setTimeout(far, 5000); }
let voice; export const setVoice = (v) => (voice = v);
// low: pesan ringan (radio) yang mengalah bila pengumuman lain sedang diucapkan
export function say(t, low = false) { if (low && window.speechSynthesis?.speaking) return; if (!voice || !window.speechSynthesis) return; const v = speechSynthesis.getVoices().find((q) => /^id/i.test(q.lang)); if (!v) return; const u = new SpeechSynthesisUtterance(t); u.voice = v; u.lang = v.lang; u.rate = 1.12; u.pitch = low ? 1.05 : 0.75; u.volume = Math.min(1, vol); speechSynthesis.cancel(); speechSynthesis.speak(u); }
