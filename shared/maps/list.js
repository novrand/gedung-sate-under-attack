// Daftar tempat. Menambah peta: buat berkasnya di folder ini, tampilannya di public/js/scenes/, daftarkan di sini dan di index.js.
export const LIST = { sate: { name: 'Gedung Sate', city: 'Bandung' }, negara: { name: 'Gedung Negara', city: 'Sumedang' } };
export const mapId = (v) => (Object.hasOwn(LIST, v) ? v : 'sate');
const inBox = (b, x, y, z) => x > b[0] && x < b[3] && y > b[1] && y < b[4] && z > b[2] && z < b[5];
export const siteAt = (sites, x, y, z) => { for (const k in sites) if (inBox(sites[k].box, x, y, z)) return k; return null; };
