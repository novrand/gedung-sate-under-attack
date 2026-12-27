// Pengaturan bidikan: bentuk dan warna garis di tengah layar, dengan contoh langsung.
// xc warna, xs panjang, xl tebal, xg jarak tambahan dari tengah, xa kepekatan, xd titik, xo garis tepi, xm melebar saat bergerak
export const BIDIK = { xc: '#ffffff', xs: 9, xl: 2, xg: 0, xa: 1, xd: false, xo: true, xm: true };
const WARNA = [['#ffffff', 'Putih'], ['#4dff5c', 'Hijau'], ['#3be8ff', 'Biru muda'], ['#ffe94a', 'Kuning'], ['#ff5ad6', 'Merah muda'], ['#ff4633', 'Merah']];
export function gayaBidik(p) {
  const s = document.documentElement.style, v = { xc: /^#[0-9a-f]{6}$/i.test(p.xc) ? p.xc : '#ffffff', xs: p.xs + 'px', xl: p.xl + 'px', xa: p.xa, xo: p.xo ? '1px' : '0', xd: p.xd ? 'block' : 'none', xt: Math.max(2, p.xl) + 'px' }; for (const k in v) s.setProperty('--' + k, v[k]);
  for (const e of document.querySelectorAll('.xp .xh')) e.style.setProperty('--g', 6 + p.xg + 'px'); for (const b of document.querySelectorAll('.xw button')) b.setAttribute('aria-pressed', String(b.value === p.xc));
}
export function panelBidik() {
  const x = '<div class="xh"><i></i><i></i><i></i><i></i><b></b></div>', r = (k, t, a, b, s) => `<label>${t}<output></output><input type="range" data-p="${k}" min="${a}" max="${b}" step="${s}"></label>`, c = (k, t) => `<label class="ck"><input type="checkbox" data-p="${k}">${t}</label>`;
  for (const e of document.querySelectorAll('.xset')) {
    e.innerHTML = `<div class="xp" aria-hidden="true">${x}${x}</div><div class="xw">${WARNA.map(([v, n]) => `<button type="button" value="${v}" style="background-color:${v}" aria-label="${n}" title="${n}"></button>`).join('')}</div><label>Warna lain<input type="color" data-p="xc"></label>` + r('xs', 'Panjang', 0, 24, 1) + r('xl', 'Tebal', 1, 6, 1) + r('xg', 'Jarak dari tengah', -3, 20, 1) + r('xa', 'Kepekatan', 0.2, 1, 0.05) + c('xd', 'Titik di tengah') + c('xo', 'Garis tepi gelap') + c('xm', 'Melebar saat bergerak dan menembak') + '<button type="button" class="awal">Kembalikan bidikan</button>';
    const isi = (k, v) => { const q = e.querySelector(`[data-p="${k}"]`); if (q.type === 'checkbox') q.checked = v; else q.value = v; q.dispatchEvent(new Event(q.type === 'range' || q.type === 'color' ? 'input' : 'change')); };
    e.querySelector('.xw').onclick = (q) => { const b = q.target.closest('button'); if (b) isi('xc', b.value); }; e.querySelector('.awal').onclick = () => { for (const k in BIDIK) isi(k, BIDIK[k]); };
  }
}
