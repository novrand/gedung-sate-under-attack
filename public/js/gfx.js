// Material dengan iluminasi global dari grid probe + pembuat geometri dasar.
import * as THREE from 'three';
import { LIB, noiseTex } from './textures.js';
import { ID, MAP, GRID as G } from '/shared/map.js';
export const giU = { uP0: { value: null }, uP1: { value: null }, uTime: { value: 0 }, uFlash: { value: new THREE.Vector4(0, -99, 0, 0) }, uFlashC: { value: new THREE.Color(1, 0.7, 0.35) }, uBoom: { value: new THREE.Vector4(0, -99, 0, 0) }, uN: { value: null }, uO0: { value: new THREE.Vector3(0.3, 0.3, 0.3) }, uO1: { value: new THREE.Vector3() } };
const OPEN = !!MAP.OPEN, RIM = 7; // kawasan melewati grid probe: di tepi grid cahaya beralih ke cahaya langit terbuka

let RAW = null;
// kecerahan rata-rata di suatu titik (untuk adaptasi mata)
export function lum(x, y, z) { if (!RAW) return 0.3; const i = Math.max(0, Math.min(G.nx - 1, Math.floor(x - G.x))), j = Math.max(0, Math.min(G.ny - 1, Math.floor(y - G.y))), k = Math.max(0, Math.min(G.nz - 1, Math.floor(z - G.z))), o = ((k * G.ny + j) * G.nx + i) * 4, s = (v) => (v / 255) ** 2 * 1.5; const l = (s(RAW[o]) + s(RAW[o + 1]) + s(RAW[o + 2])) / 3; if (!OPEN) return l; const e = Math.min(x - G.x, G.x + G.nx - x, z - G.z, G.z + G.nz - z) / RIM, w = Math.max(0, Math.min(1, e)), O = giU.uO0.value; return l * w + (O.x + O.y + O.z) / 3 * (1 - w); }
// cahaya khas tempat terbuka: rata-rata probe paling terang di lajur tepi, setinggi orang
function openLight(b, n) { const L = [], y0 = Math.max(0, Math.ceil(1 - G.y)); for (let k = 2; k < G.nz - 2; k++) for (let i = 2; i < G.nx - 2; i++) { if (i > 9 && i < G.nx - 10 && k > 9 && k < G.nz - 10) continue; for (let j = y0; j < y0 + 3; j++) { const o = ((k * G.ny + j) * G.nx + i) * 4, q = [0, 1, 2].map((c) => (b[o + c] / 255) ** 2 * 1.5); L.push([q[0] + q[1] + q[2], ...q, ...[0, 1, 2].map((c) => b[n + o + c] / 127.5 - 1)]); } } L.sort((p, q) => p[0] - q[0]); const T = L.slice(Math.floor(L.length * 0.55), Math.floor(L.length * 0.95)), m = [1, 2, 3, 4, 5, 6].map((c) => T.reduce((a, q) => a + q[c], 0) / T.length); giU.uO0.value.set(m[0], m[1], m[2]); giU.uO1.value.set(m[3], m[4], m[5]); }
export async function loadProbes(onProgress) {
  const res = await fetch(`/assets/probes-${ID}.bin`); if (!res.ok) throw new Error('Berkas cahaya peta ini belum ada. Jalankan: npm run bake');
  const buf = new Uint8Array(await res.arrayBuffer()), n = G.nx * G.ny * G.nz * 4; RAW = buf;
  const mk = (d) => { const t = new THREE.Data3DTexture(d, G.nx, G.ny, G.nz); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  giU.uP0.value = mk(buf.slice(0, n)); giU.uP1.value = mk(buf.slice(n, n * 2)); if (OPEN) openLight(buf, n); onProgress?.();
}
const PARS = `
varying vec3 vGW;
uniform highp sampler3D uP0; uniform highp sampler3D uP1; uniform vec4 uFlash; uniform vec4 uBoom; uniform vec3 uFlashC; uniform sampler2D uN; uniform vec3 uO0; uniform vec3 uO1; vec2 gDet=vec2(0.0); float gRough=0.0;
vec3 giE(vec3 p, vec3 gn, vec3 n){
  vec3 q = (p + gn*0.85 - vec3(${G.x}.0,${G.y}.0,${G.z}.0)) / vec3(${G.nx}.0,${G.ny}.0,${G.nz}.0);
  vec3 a = texture(uP0,q).rgb; a = a*a*1.5; vec3 v = texture(uP1,q).rgb*2.0-1.0;
  ${OPEN ? `vec2 eg = min(q.xz,1.0-q.xz)*vec2(${G.nx}.0,${G.nz}.0); float ew = smoothstep(0.0,${RIM}.0,min(eg.x,eg.y)); a = mix(uO0,a,ew); v = mix(uO1,v,ew);` : ''}
  return 3.14159*a*max(0.12, 1.0+1.9*dot(v,n));
}`;
// detail: butiran saat dekat + variasi luas supaya pola tekstur tidak terlihat berulang
const DET = `
  { float near = 1.0-smoothstep(2.0,11.0,length(vViewPosition)); vec4 n1=texture2D(uN,vMapUv*2.7), n2=texture2D(uN,vMapUv*0.093+0.37);
    diffuseColor.rgb *= 1.0 + DK*((n1.r-0.5)*0.34*near + (n2.g-0.5)*0.42); gDet=(n1.ba*2.0-1.0)*(0.17*near*DK); gRough=(n2.r-0.5)*0.28*DK; }`;
export function gi(m, extra = {}) {
  m.onBeforeCompile = (s) => {
    giU.uN.value ||= noiseTex(); Object.assign(s.uniforms, giU);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW; uniform float uTime;' + (extra.vdef || '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (extra.vert || '')).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 gw = vec4(transformed,1.0);
      #ifdef USE_INSTANCING
        gw = instanceMatrix*gw;
      #endif
      vGW = (modelMatrix*gw).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS + (extra.fdef || '')).replace('#include <map_fragment>', '#include <map_fragment>\n' + (extra.det ? DET.replaceAll('DK', extra.det.toFixed(2)) : '') + (extra.color || '')).replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy = mapN.xy*normalScale' + (extra.ns || '') + ' + gDet;')).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+gRough,0.05,1.0);' + (extra.rough || '')).replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      { vec3 gN = transformNormalByInverseViewMatrix(nonPerturbedNormal, viewMatrix), pN = transformNormalByInverseViewMatrix(normal, viewMatrix);
      vec3 e = giE(vGW, gN, pN); ${extra.trans ? 'e = max(e, 0.8*giE(vGW,-gN,-pN));' : ''}
      vec3 fl = uFlash.xyz - vGW; float fd = dot(fl,fl); e += uFlashC*uFlash.w*(0.35+0.65*max(0.0,dot(pN,normalize(fl))))/(1.0+fd);
      vec3 bl = uBoom.xyz - vGW; float bd = dot(bl,bl); e += vec3(1.0,0.56,0.24)*uBoom.w*(0.25+0.75*max(0.0,dot(pN,normalize(bl))))/(1.5+bd)*smoothstep(1600.0,100.0,bd);
      irradiance = e;
      #if defined( RE_IndirectSpecular )
        radiance *= clamp(e/1.15, 0.0, 1.25);
      #endif
      ${extra.lit || ''}
      }`);
  };
  m.customProgramCacheKey = () => 'gi' + (extra.key || '') + (extra.det || '') + (extra.trans ? 't' : '');
  return m;
}
const cache = {};
// cat tembok khas peta selain Gedung Sate: noda, lumut di kaki tembok, dan pelipit hitam bangunan keraton
const PLASTER = { negara: `
    { float y = vGW.y; vec2 wp = vec2(vGW.x+vGW.z,y); vec4 a = texture2D(uN,wp*vec2(0.043,0.057)), b = texture2D(uN,wp*vec2(0.34,0.016)), c = texture2D(uN,wp*0.21); vec3 q = diffuseColor.rgb*vec3(1.02,1.02,1.0);
      bool gn = abs(vGW.x)<15.75 && vGW.z<17.7 && vGW.z>-25.7, sm = vGW.x<-36.9 && vGW.x>-59.1 && vGW.z>13.9 && vGW.z<30.1, smi = sm && vGW.x<-37.4 && vGW.x>-58.6 && vGW.z>14.35 && vGW.z<26.35, kt = vGW.x>34.3 && vGW.x<43.75 && vGW.z>-9.75 && vGW.z<23.75, sl = vGW.x>-26.75 && vGW.x<-22.5 && vGW.z>-27.75 && vGW.z<13.75;
      float cr = (1.0-smoothstep(0.0,0.014,abs(c.g-0.5)))*smoothstep(0.54,0.72,a.g);
      if(gn||smi||kt||sl){ float base = gn||smi ? 0.6 : (kt && y>3.8 ? 3.9 : 0.3), k = y-base; if(gn) q *= vec3(1.0,0.975,0.90); q *= mix(vec3(1.0),vec3(0.66,0.61,0.52),exp(-max(k,0.0)*1.6)*(0.2+0.5*c.r)); q *= 1.0-cr*0.16; float sk = smoothstep(0.0,0.02,k)*(1.0-smoothstep(0.17,0.185,k)); q = mix(q, gn?vec3(0.13,0.085,0.06):vec3(0.035), sk); diffuseColor.rgb = q; }
      else { float top = vGW.x<-30.0 ? (sm?4.6:2.5) : (vGW.x>31.0&&vGW.z>-12.0?10.4:5.0), s = smoothstep(2.0,0.0,top-y)*step(y,top+0.3); float st = smoothstep(0.5,0.88,b.r*0.6+b.g*0.5)*(0.16+0.75*s); q *= mix(vec3(1.0),vec3(0.48,0.47,0.41),clamp(st,0.0,1.0)*0.5);
        float g = smoothstep(1.5+a.r*1.5,0.0,y); q *= mix(vec3(1.0),vec3(0.55,0.56,0.42),g*(0.18+0.5*c.r)); q *= 1.0-cr*0.24; q *= mix(vec3(0.94,0.93,0.9),vec3(1.03),smoothstep(0.25,0.75,a.g));
        if(sm) q = mix(q,vec3(0.03),smoothstep(0.58,0.6,y)*(1.0-smoothstep(1.12,1.14,y))); else if(abs(vGW.x)<16.2 && vGW.z<18.1 && vGW.z>-26.2) q = mix(q,vec3(0.2,0.2,0.2),1.0-smoothstep(0.98,1.0,y)); diffuseColor.rgb = q; } }` };
// M('plaster') → material; skala UV dalam 1/meter pada geometri (UV = meter)
const DEF = {
  plaster: { sc: 4, rough: 1, ex: { key: 'pl', color: PLASTER[ID] || `
    { float y = vGW.y; float d = 1.0;
      float f1 = smoothstep(0.0,0.02,y-1.2)*(1.0-smoothstep(0.2,0.215,y-1.2)), f2 = smoothstep(0.0,0.02,y-6.4)*(1.0-smoothstep(0.2,0.215,y-6.4));
      bool inside = abs(vGW.x)<49.95 && vGW.z<12.96 && vGW.z>-12.9 || (abs(vGW.x)<11.9 && vGW.z<-13.0 && vGW.z>-41.7);
      if(inside) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045,0.04,0.038), max(f1,f2));
      vec2 wp = vec2(vGW.x+vGW.z, y); vec4 a = texture2D(uN,wp*vec2(0.043,0.057)), b = texture2D(uN,wp*vec2(0.34,0.016)), c = texture2D(uN,wp*0.21); vec3 q = diffuseColor.rgb;
      float cr = (1.0-smoothstep(0.0,0.014,abs(c.g-0.5)))*smoothstep(0.52,0.7,a.g);
      if(inside){ float k = y<6.0 ? y-1.2 : y-6.4; float g = exp(-max(k,0.0)*1.5); q *= mix(vec3(1.0),vec3(0.62,0.57,0.49),g*(0.25+0.6*c.r)); q *= mix(vec3(1.0),vec3(0.8,0.77,0.7),smoothstep(0.55,0.85,a.r)*0.6); q *= 1.0-cr*0.22; diffuseColor.rgb = mix(q, diffuseColor.rgb, max(f1,f2)); }
      else {
        float s = step(y,6.95)*smoothstep(3.6,0.0,6.95-y) + step(y,10.5)*step(7.1,y)*smoothstep(2.6,0.0,10.5-y) + step(11.0,y)*step(y,17.1)*smoothstep(3.5,0.0,17.1-y) + step(17.6,y)*step(y,21.4)*smoothstep(4.0,0.0,21.4-y);
        float st = smoothstep(0.46,0.86,b.r*0.6+b.g*0.5)*(0.22+0.9*s); q *= mix(vec3(1.0),vec3(0.50,0.475,0.41),clamp(st,0.0,1.0)*0.55);
        float g = smoothstep(2.3+a.r*2.4,1.0,y); q *= mix(vec3(1.0),vec3(0.60,0.565,0.44),g*(0.3+0.5*c.r)); q *= mix(vec3(0.92,0.905,0.875),vec3(1.03),smoothstep(0.25,0.75,a.g));
        q *= 1.0-cr*0.32;
        float ch = c.g*0.5+c.r*0.12+a.r*0.6 - max(0.0,y-3.2)*0.05, e = smoothstep(0.945,0.957,ch), rim = smoothstep(0.915,0.945,ch)*(1.0-e);
        vec2 bk = vec2(wp.x*4.2+floor(y*13.0)*0.5, y*13.0), bf = fract(bk); float mt = min(smoothstep(0.0,0.07,min(bf.x,1.0-bf.x)),smoothstep(0.0,0.16,min(bf.y,1.0-bf.y))); vec3 br = mix(vec3(0.34,0.31,0.28),mix(vec3(0.34,0.13,0.075),vec3(0.42,0.2,0.12),c.r),mt)*(0.7+0.5*c.b);
        q = mix(q*(1.0-rim*0.45),br,e); gRough += e*0.15; gDet += (c.ba-0.5)*e*1.1; diffuseColor.rgb = q; } }` } },
  genteng: { sc: 2.8, d: 1.2 }, tegel: { sc: 2, d: 0.6 }, marmer: { sc: 2.4, d: 0.5 }, bilik: { sc: 1.6 }, kali: { sc: 1.8 }, karpet: { sc: 1.5 },
  ceiling: { t: 'plaster', sc: 5, d: 0.6 }, tile: { sc: 2.4, d: 0.55 }, stairtile: { sc: 2 }, stone: { sc: 2.6 }, andesite: { sc: 4 }, paving: { sc: 6 }, roof: { sc: 3.2, d: 1.3 }, darkwood: { sc: 1.6 }, wood: { sc: 1.6 }, woodpanel: { t: 'wood', sc: 1.6 },
  grass: { sc: 5, ex: { key: 'gr', color: `{ float n = sin(vGW.x*0.21+sin(vGW.z*0.17)*2.0)*sin(vGW.z*0.19+1.3); diffuseColor.rgb *= 0.92+0.16*n; }` } }, asphalt: { sc: 7 }, concrete: { sc: 3 }, soil: { sc: 3 }, sand: { sc: 1.2 }, crate: { sc: 1 }, bark: { sc: 1.5 }, palmbark: { sc: 1.6 }, metal: { sc: 2 }, fabric: { sc: 1 }, camo: { sc: 1 },
};
const texs = {};
export const tex = (k) => (texs[k] ||= LIB[k]());
export function M(k, o = {}) {
  const key = k + JSON.stringify(o); if (cache[key]) return cache[key];
  const d = DEF[k], t = tex(d.t || k); const m = new THREE.MeshStandardMaterial({ ...t, roughness: 1, ...o }); m.userData.sc = 1 / d.sc; m.userData.k = k;
  return (cache[key] = gi(m, { det: d.d ?? 1, ...(d.ex || {}) }));
}
export function plain(color, rough = 0.6, metal = 0, o = {}) { const key = 'p' + color + rough + metal + JSON.stringify(o); return (cache[key] ||= gi(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o }), o.trans ? { trans: 1 } : {})); }

// ── geometri: semua UV dalam meter, digandakan skala material saat digabung ──
const V3 = THREE.Vector3;
export function boxG(x0, y0, z0, x1, y1, z1) {
  const p = [], n = [], u = [], idx = [];
  const f = (a, b, c, d, N, uv) => { const i = p.length / 3; for (const q of [a, b, c, d]) { p.push(...q); n.push(...N); u.push(...uv(q)); } idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], (q) => [q[0], q[1]]); f([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], (q) => [-q[0], q[1]]);
  f([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], (q) => [-q[2], q[1]]); f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], (q) => [q[2], q[1]]);
  f([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], (q) => [q[0], -q[2]]); f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], (q) => [q[0], q[2]]);
  return geo(p, n, u, idx);
}
export function geo(p, n, u, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (n) g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); if (!n) g.computeVertexNormals(); return g; }
export const at = (g, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) => { const m = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new V3(...s) : new V3(s, s, s)); g.applyMatrix4(m); return g; };
export const cbox = (w, h, d) => boxG(-w / 2, -h / 2, -d / 2, w / 2, h / 2, d / 2);
export function lathe(prof, seg = 12) { const g = new THREE.LatheGeometry(prof.map((q) => new THREE.Vector2(q[0], q[1])), seg); const u = g.attributes.uv, p = g.attributes.position; let r = 0; for (const q of prof) r = Math.max(r, q[0]); for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * r * 6.28, p.getY(i)); return g; }
export const cyl = (r0, r1, h, s = 12, open = false) => { const g = new THREE.CylinderGeometry(r0, r1, h, s, 1, open), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(r0, r1) * 6.28, u.getY(i) * h); return g; };
// bidang segi empat a-b-c-d (CCW) dengan UV meter
export function quad(a, b, c, d) { const A = new V3(...a), B = new V3(...b), C = new V3(...c), D = new V3(...d); let U = B.clone().sub(A); if (U.lengthSq() < 1e-6) U = C.clone().sub(D); U.normalize(); const N = B.clone().sub(A).cross(C.clone().sub(A)); if (N.lengthSq() < 1e-9) N.copy(C.clone().sub(A).cross(D.clone().sub(A))); N.normalize(); const W = N.clone().cross(U), uv = []; for (const q of [A, B, C, D]) { const e = q.clone().sub(A); uv.push(e.dot(U), e.dot(W)); } const n = [N, N, N, N].flatMap((q) => [q.x, q.y, q.z]); return geo([...a, ...b, ...c, ...d], n, uv, [0, 1, 2, 0, 2, 3]); }
export function extrude(pts, depth, o = {}) { const s = pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map((q) => new THREE.Vector2(q[0], q[1]))); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10, ...o }); }

// Penggabung: kumpulkan per material lalu jadikan satu mesh
export class Batch {
  constructor() { this.m = new Map(); this.noShadow = new Set(); }
  add(mat, ...gs) { if (!this.m.has(mat)) this.m.set(mat, []); const l = this.m.get(mat); for (const g of gs.flat()) l.push(g.index ? g : idx(g)); return this; }
  // cell > 0: pecah per petak agar yang di luar pandangan tidak digambar
  build(scene, cell = 0) {
    const out = [], sets = [], c = new V3();
    for (const [mat, l] of this.m) { let n = 0; for (const g of l) n += g.index.count; if (!cell || n < 2400) { sets.push([mat, l]); continue; } const by = new Map(); for (const g of l) { g.computeBoundingBox(); g.boundingBox.getCenter(c); const big = g.boundingBox.max.x - g.boundingBox.min.x > cell * 1.5 || g.boundingBox.max.z - g.boundingBox.min.z > cell * 1.5, k = big ? 'x' : Math.round(c.x / cell) + ',' + Math.round((c.z - 4) / cell); if (!by.has(k)) by.set(k, []); by.get(k).push(g); } for (const q of by.values()) sets.push([mat, q]); }
    for (const [mat, l] of sets) {
      let nv = 0, ni = 0; for (const g of l) { nv += g.attributes.position.count; ni += g.index.count; }
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni), sc = mat.userData.sc || 1; let a = 0, b = 0; const hasC = mat.vertexColors, C = hasC ? new Float32Array(nv * 3).fill(1) : null;
      for (const g of l) { const c = g.attributes.position.count, q = g.index.array; P.set(g.attributes.position.array, a * 3); N.set(g.attributes.normal.array, a * 3); const u = g.attributes.uv.array; for (let i = 0; i < c * 2; i++) U[a * 2 + i] = u[i] * sc; if (hasC && g.attributes.color) C.set(g.attributes.color.array, a * 3); for (let i = 0; i < q.length; i++) I[b + i] = q[i] + a; a += c; b += q.length; g.dispose(); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (C) g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
      const mesh = new THREE.Mesh(g, mat); mesh.castShadow = !this.noShadow.has(mat); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; scene?.add(mesh); out.push(mesh);
    }
    return out;
  }
}
const idx = (g) => { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); return g; };
