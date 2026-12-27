// Pengaturan tombol: daftar aksi, tombol pilihan pemain, dan panel untuk mengubahnya.
import { BTN } from '/shared/physics.js';
// [aksi, nama, tombol awal, tombol cadangan yang selalu ikut]
export const AKSI = [
  ['Gerak', [['maju', 'Maju', 'KeyW', 'ArrowUp'], ['mundur', 'Mundur', 'KeyS', 'ArrowDown'], ['kiri', 'Kiri', 'KeyA', 'ArrowLeft'], ['kanan', 'Kanan', 'KeyD', 'ArrowRight'], ['lompat', 'Lompat', 'Space'], ['jongkok', 'Jongkok', 'KeyC', 'ControlLeft'], ['senyap', 'Jalan senyap', 'ShiftLeft']]],
  ['Senjata', [['tembak', 'Tembak', 'Mouse0'], ['teropong', 'Teropong (SPR-3)', 'Mouse2'], ['isi', 'Isi peluru', 'KeyR'], ['w1', 'Senapan', 'Digit1', 'Numpad1'], ['w2', 'Pistol', 'Digit2', 'Numpad2'], ['w3', 'Pisau', 'Digit3', 'Numpad3'], ['w4', 'Granat', 'Digit4', 'Numpad4'], ['w5', 'Bom', 'Digit5', 'Numpad5'], ['lalu', 'Senjata terakhir', 'KeyQ'], ['jatuh', 'Jatuhkan senjata', 'KeyG']]],
  ['Lainnya', [['pakai', 'Ambil / pasang / jinakkan', 'KeyE'], ['belanja', 'Belanja', 'KeyB'], ['radio', 'Radio tim', 'KeyZ'], ['skor', 'Papan skor', 'Tab'], ['obrol', 'Obrolan semua', 'Enter', 'KeyY'], ['obrolt', 'Obrolan tim', 'KeyT'], ['bantu', 'Petunjuk tombol', 'KeyH'], ['uji', 'Uji 30 detik (latihan)', 'KeyU'], ['ya', 'Voting: setuju', 'KeyJ'], ['tidak', 'Voting: tolak', 'KeyK']]],
];
export const GERAK = { maju: BTN.F, mundur: BTN.B, kiri: BTN.L, kanan: BTN.R, lompat: BTN.JUMP, jongkok: BTN.DUCK, senyap: BTN.WALK, pakai: BTN.USE };
const semua = AKSI.flatMap((g) => g[1]), nama = new Map(semua.map((a) => [a[0], a[1]])), awal = Object.fromEntries(semua.map((a) => [a[0], a[2]]));
// Esc untuk jeda; sisanya dipakai browser atau sistem
const LARANG = /^(Escape|F\d+|Meta.*|ContextMenu|PrintScreen|Unidentified|)$/;
let ubah = {}, peta = new Map(), kabar = () => {};
const LAIN = { Space: 'Spasi', ShiftLeft: 'Shift', ShiftRight: 'Shift kanan', ControlLeft: 'Ctrl', ControlRight: 'Ctrl kanan', AltLeft: 'Alt', AltRight: 'Alt kanan', Tab: 'Tab', Enter: 'Enter', NumpadEnter: 'Enter angka', Backspace: 'Hapus', CapsLock: 'Caps', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', IntlBackslash: '\\ kiri', Backquote: '`', Mouse0: 'Klik kiri', Mouse1: 'Klik tengah', Mouse2: 'Klik kanan', Mouse3: 'Klik samping 1', Mouse4: 'Klik samping 2', PageUp: 'PgUp', PageDown: 'PgDn', Insert: 'Ins', Delete: 'Del' };
export const sebut = (c) => LAIN[c] || c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Angka ');
const kode = (a) => ubah[a] || awal[a];
export const tombol = (a) => sebut(kode(a)); // nama tombol untuk sebuah aksi
export const aksi = (c) => peta.get(c);
export const kodeSemua = () => [...peta.keys()].filter((c) => !c.startsWith('Mouse'));
function susun() { peta = new Map(); for (const [a, , , c] of semua) if (c) peta.set(c, a); for (const [a] of semua) peta.set(kode(a), a); }
export function initTombol(simpanan, simpan) {
  ubah = {}; for (const [a, c] of Object.entries(simpanan || {})) if (a in awal && typeof c === 'string' && !LARANG.test(c)) ubah[a] = c;
  // aksi baru yang tombol awalnya sudah dipakai pemain untuk hal lain: carikan tombol kosong
  for (const [a, , c] of semua) if (!(a in ubah) && Object.entries(ubah).some(([b, k]) => b !== a && k === c)) { const pakai = new Set(semua.flatMap((q) => [kode(q[0]), q[3]])), k = [...'JKUILOPNMVXF'].map((q) => 'Key' + q).find((q) => !pakai.has(q)); if (k && ['uji', 'ya', 'tidak'].includes(a)) ubah[a] = k; }
  if (new Set(semua.map((a) => kode(a[0]))).size < semua.length) ubah = {}; // simpanan rusak: dua aksi berebut satu tombol
  susun(); kabar = () => { susun(); simpan(ubah); segar(); };
}
// pasang tombol; bila sudah dipakai aksi lain, keduanya bertukar supaya tidak ada aksi yang kehilangan tombol
function pasang(a, c) {
  const lama = kode(a); if (c === lama) return ''; const b = semua.find((q) => q[0] !== a && kode(q[0]) === c)?.[0];
  ubah[a] = c; if (b) ubah[b] = lama; for (const k in ubah) if (ubah[k] === awal[k]) delete ubah[k]; kabar(); return b ? `${nama.get(b)} sekarang memakai ${sebut(lama)}.` : '';
}

// ── daftar petunjuk ──
const K = (...a) => a.map((q) => `<kbd>${tombol(q).replace(/[&<]/g, (c) => (c === '<' ? '&lt;' : '&amp;'))}</kbd>`).join('');
const petunjuk = () => [[K('maju', 'kiri', 'mundur', 'kanan'), 'Bergerak'], [K('lompat', 'jongkok'), 'Lompat / jongkok'], [K('senyap'), 'Jalan senyap'], [K('tembak'), 'Tembak'], [K('teropong'), 'Teropong (SPR-3)'], [K('isi'), 'Isi peluru'], [K('w1', 'w2', 'w3', 'w4'), 'Senapan, pistol, pisau, granat'], [K('lalu'), 'Senjata terakhir'], [K('belanja'), 'Belanja'], [K('pakai'), 'Ambil senjata; tahan: pasang / jinakkan bom'], [K('w5', 'jatuh'), 'Pegang bom / jatuhkan yang dipegang'], [K('radio'), 'Radio tim, lalu 1–8'], [K('skor'), 'Papan skor'], [K('obrol', 'obrolt'), 'Obrolan semua / tim'], ['<kbd>Esc</kbd>', 'Jeda dan pengaturan'], [K('bantu'), 'Buka / tutup petunjuk ini']].map(([k, t]) => `<dt>${k}</dt><dd>${t}</dd>`).join('');

// ── panel ──
let tunggu = null, tahan = 0;
function segar() {
  for (const d of document.querySelectorAll('.keyl')) d.innerHTML = petunjuk();
  for (const e of document.querySelectorAll('[data-kn]')) e.textContent = tombol(e.dataset.kn);
  for (const b of document.querySelectorAll('.kset [data-a]')) { const w = tunggu === b; b.textContent = w ? 'Tekan tombol…' : tombol(b.dataset.a); b.classList.toggle('on', w); b.classList.toggle('beda', !!ubah[b.dataset.a]); }
  for (const b of document.querySelectorAll('.kset .awal')) b.hidden = !Object.keys(ubah).length;
}
const pesan = (x) => { for (const e of document.querySelectorAll('.kset .kmsg')) e.textContent = x; };
export function panelTombol() {
  for (const el of document.querySelectorAll('.kset')) {
    el.innerHTML = '<p class="kmsg" role="status">Klik tombolnya, lalu tekan tombol pengganti.</p>' + AKSI.map(([g, l]) => `<h4>${g}</h4>` + l.map(([a, n]) => `<div class="kb"><span>${n}</span><button type="button" data-a="${a}" aria-label="Ganti tombol ${n}"></button></div>`).join('')).join('') + '<button type="button" class="awal">Kembalikan semua tombol</button>';
    el.addEventListener('click', (e) => {
      if (performance.now() - tahan < 250) return; const b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('awal')) { ubah = {}; tunggu = null; kabar(); pesan('Semua tombol kembali seperti semula.'); return; }
      tunggu = b; pesan(`Tekan tombol untuk ${nama.get(b.dataset.a)}. Esc untuk batal.`); segar();
    });
  }
  const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  const selesai = (c) => { const b = tunggu, a = b.dataset.a; tunggu = null; tahan = performance.now(); if (!c) { pesan('Batal, tidak ada yang berubah.'); segar(); return; } const x = pasang(a, c); segar(); pesan(`${nama.get(a)} sekarang memakai ${sebut(c)}. ${x}`); };
  // selagi menunggu, tombol apa pun ditangkap lebih dulu dari permainan
  addEventListener('keydown', (e) => { if (!tunggu) return; stop(e); if (e.repeat) return; if (e.code === 'Escape') return selesai(''); if (LARANG.test(e.code)) { pesan(`${e.key} dipakai browser. Pilih tombol lain.`); return; } selesai(e.code); }, true);
  addEventListener('keyup', (e) => { if (tunggu || performance.now() - tahan < 1000) { e.preventDefault(); } }, true);
  addEventListener('mousedown', (e) => { if (!tunggu) return; if (e.button === 0 && e.target !== tunggu) { selesai(''); tahan = 0; return; } stop(e); selesai('Mouse' + e.button); }, true);
  for (const t of ['mouseup', 'auxclick', 'contextmenu']) addEventListener(t, (e) => { if ((tunggu || performance.now() - tahan < 600) && (e.button || t === 'contextmenu')) e.preventDefault(); }, true);
  segar();
}
