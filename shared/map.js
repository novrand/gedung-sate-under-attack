// Peta yang sedang dipakai. Klien: ?map= di alamat, lalu pilihan terakhir di menu. Node (bake): variabel MAP.
import { mapId, siteAt } from './maps/list.js';
const pick = () => { if (typeof location === 'undefined') return process.env.MAP; const q = new URLSearchParams(location.search).get('map'); if (q) return q; try { return JSON.parse(localStorage.getItem('gsua') || '{}').map; } catch { return ''; } };
export const ID = mapId(pick());
export const MAP = await import(`./maps/${ID}.js`);
export const { boxes, walls, props, lamps, SITES, SPAWNS, ZONES, SUN, SUNC, GRID } = MAP;
export const inSite = (x, y, z) => siteAt(SITES, x, y, z);
export const zoneAt = (x, y, z) => { for (const q of ZONES) if (x >= q[1] && x <= q[4] && y >= q[2] && y <= q[5] && z >= q[3] && z <= q[6]) return q[0]; return ''; };
