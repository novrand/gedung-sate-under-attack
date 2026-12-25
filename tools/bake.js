// Bake cahaya tak langsung (langit + pantulan matahari + lampu) ke grid probe 1 m.
// Hasil: public/assets/probes-<peta>.bin → dibaca shader klien. Jalankan ulang bila denah di shared/maps/ berubah.
// npm run bake = semua peta; npm run bake -- negara = satu peta.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { World } from '../shared/physics.js';
import { LIST } from '../shared/maps/list.js';
import { spawnSync } from 'node:child_process';

if (isMainThread && !process.env.MAP) { // satu proses per peta
  const want = process.argv.slice(2), ids = want.length ? want : Object.keys(LIST);
  for (const id of ids) { if (!LIST[id]) { console.error(`Peta '${id}' tidak ada. Pilihan: ${Object.keys(LIST).join(', ')}`); process.exit(1); } const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { stdio: 'inherit', env: { ...process.env, MAP: id } }); if (r.status) process.exit(r.status || 1); }
  process.exit(0);
}
const { ID, MAP, boxes, lamps, SUN, SUNC, GRID } = await import('../shared/map.js');

const { nx: NX, ny: NY, nz: NZ } = GRID, N = NX * NY * NZ, RAYS = +process.env.RAYS || 96, PASSES = 3, AMAX = 1.5;
const ALB = { plaster: [0.8, 0.78, 0.74], ceiling: [0.8, 0.79, 0.76], tile: [0.36, 0.31, 0.26], stairtile: [0.38, 0.32, 0.26], stone: [0.3, 0.3, 0.29], andesite: [0.26, 0.26, 0.26], grass: [0.13, 0.19, 0.06], paving: [0.42, 0.41, 0.39], wood: [0.2, 0.11, 0.06], woodpanel: [0.22, 0.12, 0.06], roof: [0.07, 0.055, 0.045], metal: [0.2, 0.2, 0.2], sand: [0.35, 0.3, 0.2], water: [0.1, 0.16, 0.18], marmer: [0.6, 0.58, 0.54], tegel: [0.26, 0.11, 0.08], genteng: [0.33, 0.14, 0.08], bilik: [0.42, 0.33, 0.18], darkwood: [0.09, 0.07, 0.05], karpet: [0.2, 0.04, 0.04], asphalt: [0.1, 0.1, 0.1], ...MAP.ALB };
const sky = (d) => { const u = Math.max(0, d[1]), h = Math.pow(1 - u, 3), s = Math.max(0, d[0] * SUN[0] + d[1] * SUN[1] + d[2] * SUN[2]), g = Math.pow(s, 6) * 0.45; return [0.23 + 0.24 * h + g, 0.31 + 0.19 * h + g * 0.8, 0.45 + 0.08 * h + g * 0.5]; };

if (isMainThread) {
  const A = new SharedArrayBuffer(N * 12), V = new SharedArrayBuffer(N * 12), B = new SharedArrayBuffer(N * 12), S = new SharedArrayBuffer(N), nT = Math.max(1, os.cpus().length - 1);
  const t0 = Date.now();
  for (let pass = 0; pass < PASSES; pass++) {
    new Float32Array(B).set(new Float32Array(A));
    const ctr = new SharedArrayBuffer(4);
    await Promise.all(Array.from({ length: nT }, () => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { A, V, B, S, ctr, pass } }); w.on('error', no); w.on('exit', ok); })));
    console.log(`bake ${ID}: lintasan ${pass + 1}/${PASSES} (${((Date.now() - t0) / 1000).toFixed(1)} dtk)`);
  }
  // isi probe yang terkubur di dalam benda dari tetangga
  const a = new Float32Array(A), v = new Float32Array(V), s = new Uint8Array(S);
  for (let it = 0; it < 3; it++) { const add = []; for (let z = 0; z < NZ; z++) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const i = (z * NY + y) * NX + x; if (!s[i]) continue; const c = [0, 0, 0, 0, 0, 0]; let n = 0; for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = x + dx, Y = y + dy, Z = z + dz; if (X < 0 || Y < 0 || Z < 0 || X >= NX || Y >= NY || Z >= NZ) continue; const j = (Z * NY + Y) * NX + X; if (s[j]) continue; n++; for (let k = 0; k < 3; k++) { c[k] += a[j * 3 + k]; c[k + 3] += v[j * 3 + k]; } } if (n) add.push([i, c.map((q) => q / n)]); } for (const [i, c] of add) { for (let k = 0; k < 3; k++) { a[i * 3 + k] = c[k]; v[i * 3 + k] = c[k + 3]; } s[i] = 0; } }
  const out = new Uint8Array(N * 8);
  for (let i = 0; i < N; i++) { const l = (a[i * 3] + a[i * 3 + 1] + a[i * 3 + 2]) / 3 || 1e-6; for (let k = 0; k < 3; k++) { out[i * 4 + k] = Math.min(255, Math.round(Math.sqrt(a[i * 3 + k] / AMAX) * 255)); out[N * 4 + i * 4 + k] = Math.max(0, Math.min(255, Math.round((v[i * 3 + k] / l * 0.5 + 0.5) * 255))); } out[i * 4 + 3] = out[N * 4 + i * 4 + 3] = 255; }
  fs.mkdirSync(new URL('../public/assets/', import.meta.url), { recursive: true }); fs.writeFileSync(new URL(`../public/assets/probes-${ID}.bin`, import.meta.url), out);
  console.log(`bake ${ID} selesai:`, (out.length / 1e6).toFixed(1), 'MB');
} else {
  const { pass } = workerData, A = new Float32Array(workerData.A), V = new Float32Array(workerData.V), B = new Float32Array(workerData.B), S = new Uint8Array(workerData.S), ctr = new Int32Array(workerData.ctr), w = new World(boxes);
  const dirs = Array.from({ length: RAYS }, (_, i) => { const y = 1 - 2 * (i + 0.5) / RAYS, r = Math.sqrt(1 - y * y), p = i * 2.399963; return [Math.cos(p) * r, y, Math.sin(p) * r]; });
  const at = (x, y, z, k) => { const i = Math.max(0, Math.min(NX - 1, Math.floor(x - GRID.x))), j = Math.max(0, Math.min(NY - 1, Math.floor(y - GRID.y))), l = Math.max(0, Math.min(NZ - 1, Math.floor(z - GRID.z))); return B[((l * NY + j) * NX + i) * 3 + k]; };
  for (;;) {
    const z = Atomics.add(ctr, 0, 1); if (z >= NZ) break;
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      const i = (z * NY + y) * NX + x, px = GRID.x + x + 0.5, py = GRID.y + y + 0.5, pz = GRID.z + z + 0.5;
      if (w.overlap(px - 0.02, py - 0.02, pz - 0.02, px + 0.02, py + 0.02, pz + 0.02) >= 0 && !w.clip[w.overlap(px - 0.02, py - 0.02, pz - 0.02, px + 0.02, py + 0.02, pz + 0.02)]) { S[i] = 1; continue; }
      const a = [0, 0, 0], v = [0, 0, 0], rot = ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) % 628 / 100, c = Math.cos(rot), s = Math.sin(rot);
      for (const q of dirs) {
        const d = [q[0] * c - q[2] * s, q[1], q[0] * s + q[2] * c], h = w.ray(px, py, pz, d[0], d[1], d[2], 200); let L;
        if (!h) L = d[1] > 0 ? sky(d) : [0.08, 0.09, 0.05];
        else {
          const al = ALB[boxes[h.i].m] || ALB.stone, nl = h.nx * SUN[0] + h.ny * SUN[1] + h.nz * SUN[2], X = px + d[0] * h.t + h.nx * 0.03, Y = py + d[1] * h.t + h.ny * 0.03, Z = pz + d[2] * h.t + h.nz * 0.03, n = [h.nx, h.ny, h.nz];
          const lit = nl > 0 && !w.ray(X, Y, Z, SUN[0], SUN[1], SUN[2], 200) ? nl : 0; L = [0, 1, 2].map((k) => al[k] * (SUNC[k] * lit / Math.PI + (pass ? at(X + n[0] * 0.6, Y + n[1] * 0.6, Z + n[2] * 0.6, k) : 0)));
        }
        const l = (L[0] + L[1] + L[2]) / 3; for (let k = 0; k < 3; k++) { a[k] += L[k]; v[k] += l * d[k]; }
      }
      for (let k = 0; k < 3; k++) { a[k] /= RAYS; v[k] /= RAYS; }
      for (const m of lamps) { const dx = m.p[0] - px, dy = m.p[1] - py, dz = m.p[2] - pz, D = Math.hypot(dx, dy, dz) || 0.01; if (D > 22 || (D > 0.4 && w.ray(px, py, pz, dx / D, dy / D, dz / D, D - 0.3))) continue; const e = m.i / Math.max(1.6, D * D) / (4 * Math.PI), l = e * (m.c[0] + m.c[1] + m.c[2]) / 3; for (let k = 0; k < 3; k++) a[k] += e * m.c[k]; v[0] += l * dx / D; v[1] += l * dy / D; v[2] += l * dz / D; }
      for (let k = 0; k < 3; k++) { A[i * 3 + k] = a[k]; V[i * 3 + k] = v[k]; }
    }
  }
  parentPort.close();
}
