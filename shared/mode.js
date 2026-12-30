// Mode permainan dan urutan senjata Gun Game. Dipakai server dan klien.
export const MODE = { bomb: 'Jinak Bom', dm: 'Deathmatch', gg: 'Gun Game', latih: 'Latihan menembak' };
export const modeId = (m) => (Object.hasOwn(MODE, m) ? m : 'bomb');
// Satu kill naik satu tingkat. Dua putaran semua senjata api, lalu sangkur; tidak ada senjata yang sama berurutan.
export const TINGKAT = ['ss2', 'pm3', 'ss1', 'sg1', 'spr3', 'g2e', 'g2', 'pm3', 'sg1', 'ss2', 'ss1', 'g2e', 'spr3', 'g2', 'knife'];
