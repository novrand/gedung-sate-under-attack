// Efek: ledakan, asap bercahaya, percikan, puing, garis peluru, bekas tembakan, darah.
import * as THREE from 'three';
import { giU, gi, lum } from './gfx.js';
import { SUN, SUNC, boxes } from '/shared/map.js';
import { puffTex, glowTex, flashTex, holeTex, bloodTex, scorchTex } from './textures.js';
const R = Math.random, V = THREE.Vector3, rr = (a, b) => a + (b - a) * R();

// Uniform bersama. SOFT = efek digambar setelah adegan dan diuji sendiri terhadap kedalaman (tepi lembut).
export const SU = { uDepth: { value: null }, uRes: { value: new THREE.Vector4(1, 1, 0.05, 1600) }, uSunV: { value: new V() }, uUpV: { value: new V() }, uSunC: { value: new THREE.Color(...SUNC) }, uBoom: giU.uBoom };
const DEPTH = 'uniform sampler2D uDepth; uniform vec4 uRes; varying float vZ;\nfloat gapZ(){\n#ifdef SOFT\nfloat d=texture2D(uDepth,gl_FragCoord.xy*uRes.xy).r; return uRes.z*uRes.w/(uRes.w-(uRes.w-uRes.z)*d)-vZ;\n#else\nreturn 9.0;\n#endif\n}\n';
const OUT = '\nvec3 fin(vec3 c){\n#ifdef TONE_MAPPING\nc=toneMapping(c);\n#endif\nreturn linearToOutputTexel(vec4(c,1.0)).rgb; }\n';
const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const mat = (soft, o) => { const m = new THREE.ShaderMaterial({ ...PRE, ...o, depthTest: !soft, defines: soft ? { SOFT: 1 } : {}, uniforms: { ...SU, ...(o.uniforms || {}) } }); m.userData.soft = soft; return m; };
const QUAD = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const inst = (g, n, k, max) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
const push = (g, mesh, n, as) => { g.instanceCount = n; mesh.visible = n > 0; if (n) for (const a of as) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } };
function step(p, dt) { p.t += dt; p.vy = (p.vy || 0) - (p.g || 0) * dt; const d = p.drag ? Math.exp(-p.drag * dt) : 1; p.vx = (p.vx || 0) * d; p.vy *= d; p.vz = (p.vz || 0) * d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }

// Gumpalan api/asap: permukaannya diterangi matahari dan cahaya ledakan, lalu terkikis perlahan.
class Puffs {
  constructor(scene, max, soft) {
    const g = (this.g = QUAD()); this.P = inst(g, 'iP', 4, max); this.C = inst(g, 'iC', 4, max); this.Q = inst(g, 'iQ', 4, max); this.L = inst(g, 'iL', 2, max); this.max = max; this.list = [];
    this.mesh = new THREE.Mesh(g, mat(soft, { uniforms: { uM: { value: puffTex() } }, vertexShader: 'attribute vec4 iP; attribute vec4 iC; attribute vec4 iQ; attribute vec2 iL; uniform vec4 uBoom; varying vec2 v; varying vec4 vC; varying vec4 vQ; varying vec2 vL; varying vec2 vR; varying float vZ; varying float vS; varying float vG; void main(){ v=uv; vC=iC; vQ=vec4(mod(iQ.y,2.0),floor(iQ.y*0.5),iQ.zw); vL=iL; float c=cos(iQ.x),s=sin(iQ.x); vR=vec2(c,s); vS=iP.w; vec3 b=uBoom.xyz-iP.xyz; vG=uBoom.w*0.1/(1.0+dot(b,b)); vec4 m=modelViewMatrix*vec4(iP.xyz,1.0); m.xy+=mat2(c,s,-s,c)*position.xy*iP.w; vC.a*=smoothstep(0.1,0.25+iP.w*0.4,-m.z); vZ=-m.z; gl_Position=projectionMatrix*m; }',
      fragmentShader: DEPTH + OUT + 'uniform sampler2D uM; uniform vec3 uSunV,uUpV,uSunC; varying vec2 v; varying vec4 vC; varying vec4 vQ; varying vec2 vL; varying vec2 vR; varying float vS; varying float vG; void main(){ vec4 t=texture2D(uM,(v*0.96+0.02+vQ.xy)*0.5); float d=t.a*(0.5+t.b), a=smoothstep(vQ.w*0.8,vQ.w*0.8+0.62,d)*vC.a; a*=smoothstep(0.0,clamp(vS*0.45,0.04,0.9),gapZ()); if(a<0.004) discard; vec2 q=t.xy*2.0-1.0; q=mat2(vR.x,vR.y,-vR.y,vR.x)*q*0.62+(v*2.0-1.0)*mat2(vR.x,-vR.y,vR.y,vR.x)*0.34; vec3 N=vec3(q,sqrt(max(0.04,1.0-dot(q,q)))); float w=clamp(dot(N,uSunV)*0.5+0.5,0.0,1.0), u=dot(N,uUpV)*0.5+0.5; vec3 S=vC.rgb*(vL.x*(0.4+0.75*u)*(0.75+0.5*t.b)+uSunC*(vL.y*w*w*0.36)+vec3(1.0,0.5,0.2)*vG*(1.2-0.5*u)); float T=vQ.z*smoothstep(0.05,1.15,d+(vQ.z-1.0)*0.3)*(0.62+0.85*t.b); vec3 E=vec3(pow(T,1.7)*2.6,pow(T,2.7)*1.0,pow(T,4.2)*0.3);\n#ifdef TONE_MAPPING\nE*=vec3(1.3,2.1,1.6);\n#endif\n gl_FragColor=vec4(fin(S*(1.0-min(1.0,T)))*a+fin(E)*a*step(0.001,T),a*(1.0-min(0.7,T*0.55))); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
  }
  // p: x,y,z,v*,s0,s1,ease,life,c albedo,l cahaya sekitar,sun,a,heat,hk,er (kikis akhir),hold,fin
  add(p) { if (this.list.length >= this.max) this.list.shift(); p.t = 0; p.rot ??= R() * 6.28; p.k ??= Math.floor(R() * 4); this.list.push(p); return p; }
  update(dt, cam) {
    const l = this.list, c = cam.position; let n = 0; for (const p of l) { step(p, dt); if (p.t >= p.life) continue; if (p.floor !== undefined && p.y < p.floor) { p.y = p.floor; p.vy = 0; } p.rot += (p.vr || 0) * dt * Math.max(0.15, 1 - p.t * 0.5); p.d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2 + (p.z - c.z) ** 2; l[n++] = p; }
    l.length = n; l.sort((a, b) => b.d - a.d); const P = this.P.array, C = this.C.array, Q = this.Q.array, L = this.L.array;
    for (let i = 0, j = 0; i < n; i++, j += 4) { const p = l[i], k = p.t / p.life, e = p.ease ? 1 - Math.exp(-3 * p.t / p.ease) + k * 0.25 : k, fi = p.fin ? Math.min(1, p.t / p.fin) : 1, h = p.hold ?? 0.35, fo = k < h ? 1 : (1 - k) / (1 - h); P[j] = p.x; P[j + 1] = p.y; P[j + 2] = p.z; P[j + 3] = p.s0 + (p.s1 - p.s0) * e; C[j] = p.c[0]; C[j + 1] = p.c[1]; C[j + 2] = p.c[2]; C[j + 3] = p.a * fi * Math.min(1, fo * 1.3); Q[j] = p.rot; Q[j + 1] = p.k; Q[j + 2] = p.heat ? p.heat * Math.exp(-(p.hk || 5) * p.t) : 0; Q[j + 3] = (p.er ?? 0.5) * (1 - fo) ** 0.8; L[i * 2] = p.l ?? 0.5; L[i * 2 + 1] = p.sun || 0; }
    push(this.g, this.mesh, n, [this.P, this.C, this.Q, this.L]);
  }
}
class Glows { // sprite bercahaya (aditif)
  constructor(scene, max, map, soft) { const g = (this.g = QUAD()); this.P = inst(g, 'iP', 4, max); this.C = inst(g, 'iC', 4, max); this.Q = inst(g, 'iQ', 1, max); this.max = max; this.list = [];
    this.mesh = new THREE.Mesh(g, mat(soft, { uniforms: { uM: { value: map } }, vertexShader: 'attribute vec4 iP; attribute vec4 iC; attribute float iQ; varying vec2 v; varying vec4 vC; varying float vZ; void main(){ v=uv; vC=iC; vec4 m=modelViewMatrix*vec4(iP.xyz,1.0); float c=cos(iQ),s=sin(iQ); m.xy+=mat2(c,s,-s,c)*position.xy*iP.w; vC.a*=smoothstep(0.15,0.9,-m.z); vZ=-m.z; gl_Position=projectionMatrix*m; }', fragmentShader: DEPTH + OUT + 'uniform sampler2D uM; varying vec2 v; varying vec4 vC; void main(){ vec4 t=texture2D(uM,v); gl_FragColor=vec4(fin(vC.rgb*t.rgb)*t.a*vC.a*smoothstep(-0.03,0.12,gapZ()),0.0); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh); }
  add(p) { if (this.list.length >= this.max) this.list.shift(); p.t = 0; p.rot ??= R() * 6.28; this.list.push(p); return p; }
  update(dt) { const l = this.list, P = this.P.array, C = this.C.array; let n = 0; for (const p of l) { step(p, dt); if (p.t >= p.life) continue; if (p.sw) { p.x += Math.sin(p.t * 5 + p.rot) * p.sw * dt; p.z += Math.cos(p.t * 4 + p.rot * 2) * p.sw * dt; } l[n] = p; const k = p.t / p.life, j = n * 4; P[j] = p.x; P[j + 1] = p.y; P[j + 2] = p.z; P[j + 3] = p.s0 + (p.s1 - p.s0) * k; C[j] = p.c[0]; C[j + 1] = p.c[1]; C[j + 2] = p.c[2]; C[j + 3] = p.a * (1 - k); this.Q.array[n] = p.rot; n++; } l.length = n; push(this.g, this.mesh, n, [this.P, this.C, this.Q]); }
}
class Lines { // segi empat memanjang yang menghadap kamera: garis peluru & percikan
  constructor(scene, max, soft) { const g = (this.g = new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.A = inst(g, 'iA', 4, max); this.B = inst(g, 'iB', 4, max); this.C = inst(g, 'iC', 3, max); this.max = max; this.beams = []; this.sparks = [];
    this.mesh = new THREE.Mesh(g, mat(soft, { side: THREE.DoubleSide, vertexShader: 'attribute vec4 iA; attribute vec4 iB; attribute vec3 iC; varying vec2 v; varying float a; varying vec3 c; varying float vZ; void main(){ v=position.xy; a=iB.w; c=iC; vec4 p=modelViewMatrix*vec4(iA.xyz,1.0), q=modelViewMatrix*vec4(iB.xyz,1.0); vec4 m=mix(p,q,position.x); vec3 d=normalize(q.xyz-p.xyz+vec3(1e-5)), s=normalize(cross(d,normalize(m.xyz))); m.xyz+=s*position.y*(iA.w+0.0011*-m.z); vZ=-m.z; gl_Position=projectionMatrix*m; }', fragmentShader: DEPTH + OUT + 'varying vec2 v; varying float a; varying vec3 c; void main(){ float k=(1.0-abs(v.y))*v.x; gl_FragColor=vec4(fin(c*k)*a*k*step(-0.02,gapZ()),0.0); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; scene.add(this.mesh); }
  add(a, b) { const d = b.clone().sub(a), L = d.length(); if (L < 1.5) return; if (this.beams.length >= 60) this.beams.shift(); this.beams.push({ a: a.clone(), d: d.multiplyScalar(1 / L), L, t: 0 }); }
  spark(p) { if (this.sparks.length >= this.max - 60) this.sparks.shift(); p.t = 0; this.sparks.push(p); }
  update(dt) {
    let n = 0, m = 0; const A = this.A.array, B = this.B.array, C = this.C.array, v = 260, len = 9, put = (x, y, z, w, X, Y, Z, a, r, g, b) => { const j = n * 4, q = n * 3; A[j] = x; A[j + 1] = y; A[j + 2] = z; A[j + 3] = w; B[j] = X; B[j + 1] = Y; B[j + 2] = Z; B[j + 3] = a; C[q] = r; C[q + 1] = g; C[q + 2] = b; n++; };
    for (const p of this.beams) { p.t += dt; const h = Math.min(p.L, p.t * v), t = Math.max(0, p.t * v - len); if (t >= p.L) continue; this.beams[m++] = p; put(p.a.x + p.d.x * t, p.a.y + p.d.y * t, p.a.z + p.d.z * t, 0.012, p.a.x + p.d.x * h, p.a.y + p.d.y * h, p.a.z + p.d.z * h, 0.85, 3, 1.9, 0.85); } this.beams.length = m; m = 0;
    for (const p of this.sparks) { step(p, dt); if (p.t >= p.life) continue; if (p.y < p.floor) { p.y = p.floor + 0.01; p.vy = Math.abs(p.vy) * 0.42; p.vx *= 0.6; p.vz *= 0.6; } this.sparks[m++] = p; const k = 1 - p.t / p.life, h = k * k, s = 0.022; put(p.x - p.vx * s, p.y - p.vy * s, p.z - p.vz * s, p.w || 0.008, p.x, p.y, p.z, Math.min(1, k * 2.5), 2 + 6 * k, 0.5 + 4 * h, 0.1 + 1.7 * h * k); } this.sparks.length = m;
    push(this.g, this.mesh, n, [this.A, this.B, this.C]);
  }
}
class Debris { // pecahan batu 3D yang memantul
  constructor(scene, max, fx) { const g = new THREE.IcosahedronGeometry(1, 0).toNonIndexed(), p = g.attributes.position, h = (x, y, z) => { const q = Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5; return 0.62 + (q - Math.floor(q)) * 0.6; }; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = h(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50)); p.setXYZ(i, x * k, y * k * 0.72, z * k); } g.computeVertexNormals(); this.fx = fx; this.max = max; this.list = []; this.mesh = new THREE.InstancedMesh(g, gi(new THREE.MeshStandardMaterial({ roughness: 0.95 })), max); this.mesh.setColorAt(0, new THREE.Color(1, 1, 1)); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; scene.add(this.mesh); this.o = new THREE.Object3D(); this.c = new THREE.Color(); this.ax = new V(); this.q = new THREE.Quaternion(); }
  add(p) { if (this.list.length >= this.max) this.list.shift(); p.t = 0; p.q = new THREE.Quaternion(R(), R(), R(), R()).normalize(); p.w = [rr(-9, 9), rr(-9, 9), rr(-9, 9)]; p.tr = 0; this.list.push(p); }
  update(dt) {
    const l = this.list, o = this.o, W = this.fx.world; let n = 0;
    for (const p of l) {
      p.t += dt; if (p.t >= p.life) continue; if (!p.rest) {
        p.vy -= 13 * dt; const v = Math.hypot(p.vx, p.vy, p.vz), L = v * dt, h = L > 1e-5 && W ? W.ray(p.x, p.y, p.z, p.vx / v, p.vy / v, p.vz / v, L + p.s * 0.6) : null;
        if (h) { const d = p.vx * h.nx + p.vy * h.ny + p.vz * h.nz, b = 1.34; p.vx = (p.vx - d * h.nx * b) * 0.68; p.vy = (p.vy - d * h.ny * b) * 0.68; p.vz = (p.vz - d * h.nz * b) * 0.68; for (let i = 0; i < 3; i++) p.w[i] *= 0.6; if (h.ny > 0.5 && Math.hypot(p.vx, p.vy, p.vz) < 0.9) p.rest = true; } else { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
        const a = Math.hypot(...p.w); if (a > 0.01) p.q.premultiply(this.q.setFromAxisAngle(this.ax.set(p.w[0] / a, p.w[1] / a, p.w[2] / a), a * dt));
        if (p.trail && p.t < 0.8 && (p.tr -= dt) <= 0) { p.tr = 0.015; const k = 1 - p.t / 0.8; this.fx.smoke.add({ x: p.x, y: p.y, z: p.z, vx: p.vx * 0.08, vy: p.vy * 0.08 + 0.2, vz: p.vz * 0.08, drag: 2, g: -0.15, s0: p.s * 1.4 + 0.06, s1: (0.3 + p.s * 2.6) * (0.4 + k), life: 0.5 + k * 1.2, c: p.tc, l: p.l, sun: p.sun, a: 0.26 * k + 0.05, er: 0.7, heat: p.hot ? 1.1 * k : 0, hk: 6 }); }
      }
      l[n] = p; o.position.set(p.x, p.y, p.z); o.quaternion.copy(p.q); o.scale.setScalar(p.s * Math.min(1, (p.life - p.t) * 2)); o.updateMatrix(); this.mesh.setMatrixAt(n, o.matrix); this.mesh.setColorAt(n, this.c.setRGB(...p.c)); n++;
    }
    l.length = n; this.mesh.count = n; this.mesh.visible = n > 0; if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
  }
}
class Decals {
  constructor(scene, map, max, size, o = {}) { const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...o }); this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, max); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.max = max; this.i = 0; this.size = size; scene.add(this.mesh); this.o = new THREE.Object3D(); }
  add(p, n, s = 1) { const o = this.o; o.position.copy(p).addScaledVector(n, 0.006); o.lookAt(o.position.x + n.x, o.position.y + n.y, o.position.z + n.z); o.rotateZ(R() * 6.28); o.scale.setScalar(this.size * s * (0.8 + R() * 0.5)); o.updateMatrix(); this.mesh.setMatrixAt(this.i, o.matrix); this.i = (this.i + 1) % this.max; this.mesh.count = Math.min(this.max, Math.max(this.mesh.count, this.i || this.max)); this.mesh.instanceMatrix.needsUpdate = true; }
  clear() { this.mesh.count = 0; this.i = 0; }
}


// bayangan prajurit yang diproyeksikan ke lantai (dipakai saat peta bayangan statis)
export class FakeShadows {
  constructor(scene, max = 12) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); g.filter = 'blur(6px)'; g.fillStyle = '#000'; g.beginPath(); g.ellipse(64, 38, 13, 18, 0, 0, 6.3); g.fill(); g.beginPath(); g.ellipse(64, 95, 31, 46, 0, 0, 6.3); g.fill(); g.fillRect(44, 120, 16, 118); g.fillRect(69, 120, 16, 118); const t = new THREE.CanvasTexture(c), b = document.createElement('canvas'); b.width = b.height = 64; const q = b.getContext('2d'), r = q.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); const t2 = new THREE.CanvasTexture(b);
    const mk = (map, o) => { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), max); m.frustumCulled = false; m.renderOrder = 1; m.count = 0; scene.add(m); return m; };
    this.sun = mk(t, 0.5); this.ao = mk(t2, 0.55); this.o = new THREE.Object3D(); const h = Math.hypot(SUN[0], SUN[2]); this.d = [-SUN[0] / h, -SUN[2] / h]; this.L = 1.75 * h / SUN[1]; this.a = Math.atan2(-this.d[0], -this.d[1]); this.max = max;
  }
  update(list) { let n = 0, k = 0; const o = this.o; for (const p of list) { if (k >= this.max) break; o.rotation.set(0, 0, 0); o.position.set(p.x, p.y + 0.015, p.z); o.scale.set(0.95, 1, 0.95); o.updateMatrix(); this.ao.setMatrixAt(k++, o.matrix); if (p.lit) { const L = this.L * (p.crouch ? 0.72 : 1); o.position.set(p.x + this.d[0] * L * 0.46, p.y + 0.02, p.z + this.d[1] * L * 0.46); o.rotation.set(0, this.a, 0); o.scale.set(1.05, 1, L * 1.08); o.updateMatrix(); this.sun.setMatrixAt(n++, o.matrix); } } this.ao.count = k; this.sun.count = n; this.ao.instanceMatrix.needsUpdate = this.sun.instanceMatrix.needsUpdate = true; }
}
const DUST = { plaster: [0.72, 0.69, 0.63], tile: [0.5, 0.4, 0.32], stairtile: [0.5, 0.42, 0.35], stone: [0.42, 0.41, 0.39], andesite: [0.42, 0.41, 0.4], paving: [0.55, 0.53, 0.49], metal: [0.42, 0.42, 0.42], wood: [0.42, 0.29, 0.18], grass: [0.24, 0.19, 0.12], soil: [0.26, 0.2, 0.13], sand: [0.6, 0.5, 0.35], asphalt: [0.3, 0.29, 0.28], genteng: [0.52, 0.28, 0.18], tegel: [0.46, 0.25, 0.18], marmer: [0.66, 0.64, 0.6], bilik: [0.55, 0.45, 0.28], karpet: [0.35, 0.12, 0.1], darkwood: [0.32, 0.23, 0.16], water: [0.55, 0.62, 0.64] };
export class FX {
  constructor(view, low, world) {
    this.view = view; this.low = low; this.world = world; const s = view.fx || view.scene, soft = !!view.fx; this.k = low ? 0.55 : 1;
    this.smoke = new Puffs(s, low ? 340 : 820, soft); this.glow = new Glows(s, 260, glowTex(), soft); this.star = new Glows(s, 24, flashTex(), soft); this.beams = new Lines(s, 320, soft); this.debris = new Debris(view.scene, low ? 50 : 110, this);
    this.holes = new Decals(view.scene, holeTex(), 220, 0.085); this.blood = new Decals(view.scene, bloodTex(), 60, 0.7); this.scorch = new Decals(view.scene, scorchTex(), 20, 3.4, { opacity: 0.92 });
    this.fl = 0; this.fp = new V(); this.boom = null; this.clouds = []; this.queue = []; this.fires = []; this.v = new V();
  }
  lit(x, y, z) { return Math.min(1.1, 0.14 + lum(x, y, z) * 1.35); }
  sunny(x, y, z) { return this.world && !this.world.ray(x, y, z, SUN[0], SUN[1], SUN[2], 90) ? 1 : 0; }
  light(x, y, z, i) { if (i >= this.fl) { this.fl = i; this.fp.set(x, y, z); } }
  after(t, f) { this.queue.push([t, f]); }
  muzzle(p, d, big = 1) {
    this.star.add({ x: p.x + d.x * 0.1, y: p.y + d.y * 0.1, z: p.z + d.z * 0.1, s0: 0.2 * big, s1: 0.32 * big, life: 0.05, c: [5, 3.2, 1.5], a: 1 }); this.light(p.x, p.y, p.z, 5 * big);
    const l = this.lit(p.x, p.y, p.z); for (let i = 0; i < 2; i++) this.smoke.add({ x: p.x + d.x * 0.08 * i, y: p.y + d.y * 0.08 * i, z: p.z + d.z * 0.08 * i, vx: d.x * (2.4 + i * 2), vy: d.y * 2.4 + 0.3, vz: d.z * (2.4 + i * 2), drag: 5, s0: 0.05, s1: 0.26 * big, ease: 0.25, life: 0.45 + R() * 0.3, c: [0.6, 0.6, 0.6], l, a: 0.24, er: 0.8, heat: 1.2, hk: 45 });
  }
  impact(p, n, mt = 'plaster') {
    this.holes.add(p, n); const c = DUST[mt] || DUST.plaster, l = this.lit(p.x + n.x * 0.5, p.y + n.y * 0.5, p.z + n.z * 0.5), sun = this.sunny(p.x + n.x * 0.1, p.y + n.y * 0.1, p.z + n.z * 0.1), m = mt === 'metal';
    for (let i = 0; i < (m ? 2 : 4); i++) { const v = (i ? 1.2 : 3) + R() * 2.2; this.smoke.add({ x: p.x + n.x * 0.03, y: p.y + n.y * 0.03, z: p.z + n.z * 0.03, vx: n.x * v + (R() - 0.5) * 0.9, vy: n.y * v + R() * 0.5, vz: n.z * v + (R() - 0.5) * 0.9, drag: 5, g: 0.4, s0: 0.04, s1: 0.18 + R() * 0.2, ease: 0.3, life: 0.5 + R() * 0.7, c, l, sun, a: 0.62, er: 0.85 }); }
    const fl = p.y - 3; for (let i = 0; i < (m ? 12 : 3); i++) this.beams.spark({ x: p.x, y: p.y, z: p.z, vx: n.x * 4 + rr(-3, 3), vy: n.y * 4 + rr(-1, 3.5), vz: n.z * 4 + rr(-3, 3), g: 11, life: 0.12 + R() * 0.28, w: 0.004, floor: fl });
    if (!m) for (let i = 0; i < 3; i++) this.debris.add({ x: p.x + n.x * 0.05, y: p.y + n.y * 0.05, z: p.z + n.z * 0.05, vx: n.x * rr(1, 3) + rr(-1, 1), vy: n.y * 2 + rr(0.3, 2), vz: n.z * rr(1, 3) + rr(-1, 1), s: rr(0.007, 0.018), life: rr(1, 2.4), c });
  }
  hitBlood(x, y, z, head) { const l = this.lit(x, y, z), sun = this.sunny(x, y, z); for (let i = 0; i < (head ? 9 : 5); i++) this.smoke.add({ x, y, z, vx: rr(-1.3, 1.3), vy: R() * 1.6, vz: rr(-1.3, 1.3), g: 5, drag: 2, s0: 0.03, s1: 0.13 + R() * 0.12, life: 0.3 + R() * 0.3, c: [0.3, 0.012, 0.01], l, sun: sun * 0.6, a: 0.9, er: 0.9 }); }
  // kecepatan dibatasi supaya gumpalan tidak menembus tembok
  fit(x, y, z, dx, dy, dz, v, drag, r) { const far = v / drag, h = this.world?.ray(x, y, z, dx, dy, dz, far + r); return h ? Math.max(0.05, h.t - r) * drag : v; }
  burst(x, y, z, n, big, o) { // gumpalan ke segala arah atas
    for (let i = 0; i < n; i++) { const a = R() * 6.283, e = o.lo + (o.hi - o.lo) * Math.pow(R(), o.pw || 1), ce = Math.cos(e), dx = Math.cos(a) * ce, dy = Math.sin(e), dz = Math.sin(a) * ce, s1 = rr(...o.s) * big, v = this.fit(x, y, z, dx, dy, dz, rr(...o.v), o.drag, Math.min(0.9, s1 * 0.5)), g = o.g ? rr(...o.g) : 1; this.smoke.add({ x: x + dx * o.r * big, y: y + dy * o.r * big, z: z + dz * o.r * big, vx: dx * v, vy: dy * v, vz: dz * v, drag: o.drag, g: o.rise ? -rr(o.rise * 0.6, o.rise) : 0.25, floor: o.floor, s0: s1 * o.s0, s1, ease: o.ease, life: rr(...o.life), c: o.c.map((q) => q * g), l: o.l, sun: o.sun, a: o.a, er: o.er ?? 0.75, heat: o.heat ? rr(...o.heat) : 0, hk: o.hk, hold: o.hold, fin: o.fin, vr: rr(-0.9, 0.9) }); }
  }
  explode(x, y, z, big = 1) {
    const W = this.world, K = this.k, c4 = big > 2, q = c4 ? 2.5 : Math.sqrt(big), dn = W?.ray(x, y + 0.4, z, 0, -1, 0, 8), fy = dn ? y + 0.4 - dn.t : y, air = y - fy, C = DUST[dn && boxes[dn.i]?.m] || DUST.paving, Y = Math.max(y, fy + 0.25) + 0.1, l = this.lit(x, Y + 0.6, z), sun = this.sunny(x, Y + 1.2, z), up = W?.ray(x, Y, z, 0, 1, 0, 12)?.t ?? 99, B = { l, sun };
    // kilat + cahaya
    this.boom = { x, y: Y + 0.7 * q, z, i: 120 * big, t: 0, d: c4 ? 1.1 : 2.6 }; this.star.add({ x, y: Y + 0.25 * q, z, s0: 1.1 * q, s1: 3.2 * q, life: 0.085, c: [9, 6.5, 3.6], a: 1 }); this.glow.add({ x, y: Y + 0.3, z, s0: 2.4 * q, s1: 4.5 * q, life: 0.16, c: [5, 2.7, 1], a: 0.9 }); this.view.wave?.(x, Y + 0.4, z, big);
    // bola api yang mendingin jadi asap hitam
    this.burst(x, Y, z, Math.round(17 * K * (c4 ? 1.5 : 1)), q, { ...B, lo: 0.05, hi: 1.5, r: 0.18, v: [4 * q, 9 * q], drag: 5.5, rise: 1.5, s: [0.85, 1.5], s0: 0.3, ease: 0.42, life: [1.4 * q, 2.7 * q], c: [0.085, 0.077, 0.07], g: [0.6, 1.5], a: 0.97, heat: [1.25, 1.75], hk: 4.6 / q, er: 0.8, hold: 0.25 });
    // tiang asap
    this.burst(x, Y, z, Math.round(13 * K * (c4 ? 1.7 : 1)), q, { ...B, lo: 0.5, hi: 1.55, r: 0.3, v: [1.6 * q, 5.2 * q], drag: 2.1, rise: 0.85 * q, s: [1.0, 1.9], s0: 0.22, ease: 1.1, life: [2.4 * q, 4.8 * q], c: [0.17, 0.16, 0.148], g: [0.5, 1.3], a: 0.72, fin: 0.12, er: 0.85, hold: 0.2 });
    if (air < 1.3) { // debu menyapu tanah
      this.burst(x, fy + 0.25, z, Math.round(20 * K * (c4 ? 1.6 : 1)), q, { ...B, lo: 0.0, hi: 0.13, r: 0.25, v: [6 * q, 12 * q], drag: 4.4, s: [0.7, 1.4], s0: 0.2, ease: 0.7, life: [1.3 * q, 2.7 * q], c: C, g: [0.75, 1.1], a: 0.5, floor: fy + 0.2, er: 0.85, hold: 0.15 });
      this.scorch.add(this.v.set(x, fy + 0.012, z).clone(), new V(0, 1, 0), q);
    }
    if (up < 9) this.after(0.12, () => { const cy = Y + up; for (let i = 0; i < 12 * K; i++) { const a = R() * 6.28, r = R() * 2.8 * q; this.smoke.add({ x: x + Math.cos(a) * r, y: cy - 0.15, z: z + Math.sin(a) * r, vy: -rr(0.3, 1.4), g: 0.9, drag: 1.6, s0: 0.12, s1: rr(0.35, 0.8), ease: 1.2, life: rr(1.4, 2.8), c: DUST.plaster, l, sun: 0, a: 0.5, er: 0.85, fin: 0.15 }); } });
    // percikan, bara, puing
    const dir = (lo, hi) => { const a = R() * 6.283, e = rr(lo, hi), c = Math.cos(e); return [Math.cos(a) * c, Math.sin(e), Math.sin(a) * c]; };
    for (let i = 0; i < 62 * K * q; i++) { const d = dir(-0.1, 1.45), v = rr(7, 24) * Math.pow(q, 0.6); this.beams.spark({ x, y: Y, z, vx: d[0] * v, vy: d[1] * v, vz: d[2] * v, g: 13, drag: 1.1, life: rr(0.3, 1.15) * q, w: rr(0.005, 0.013) * q, floor: fy }); }
    for (let i = 0; i < 22 * K * q; i++) { const d = dir(0.2, 1.5), v = rr(1.5, 6) * q; this.glow.add({ x, y: Y + 0.3, z, vx: d[0] * v, vy: d[1] * v, vz: d[2] * v, drag: 1.9, g: -0.25, sw: 0.9, s0: rr(0.018, 0.035), s1: 0.008, life: rr(1, 3) * q, c: [7, 2.4, 0.5], a: 1 }); }
    for (let i = 0; i < 20 * K * q; i++) { const d = dir(0.15, 1.35), t = i < 7 * q, v = rr(5, 13) * Math.pow(q, 0.7) * (t ? 1.15 : 0.8), g = rr(0.6, 1.05); this.debris.add({ x, y: Y + 0.1, z, vx: d[0] * v, vy: d[1] * v, vz: d[2] * v, s: rr(0.025, t ? 0.09 : 0.06) * q, life: rr(5, 10), c: C.map((w) => w * g), trail: t, tc: t && i % 2 ? [0.12, 0.11, 0.1] : C, hot: i % 2, l, sun }); }
    if (c4) {
      for (const [t, r] of [[0.13, 1.6], [0.3, 2.6], [0.52, 2.1]]) this.after(t, () => { const a = R() * 6.28, h = W?.ray(x, Y, z, Math.cos(a), 0, Math.sin(a), r + 0.5), k = h ? Math.max(0, h.t - 0.5) : r, X = x + Math.cos(a) * k, Z = z + Math.sin(a) * k; this.star.add({ x: X, y: Y + 0.7, z: Z, s0: 0.9, s1: 2.6, life: 0.08, c: [8, 5, 2.5], a: 1 }); this.burst(X, Y + 0.3, Z, Math.round(9 * K), q, { ...B, lo: 0.2, hi: 1.5, r: 0.1, v: [5, 11], drag: 5, rise: 1.8, s: [0.5, 1], s0: 0.3, ease: 0.5, life: [2, 3.8], c: [0.12, 0.105, 0.09], g: [0.6, 1.4], a: 0.95, heat: [1.2, 1.7], hk: 3, er: 0.8, hold: 0.25 }); });
      for (let i = 0; i < 6; i++) { const a = i + R(), r = rr(0.8, 4), h = W?.ray(x, fy + 0.3, z, Math.cos(a), 0, Math.sin(a), r + 0.4), k = h ? Math.max(0.2, h.t - 0.4) : r; this.fires.push({ x: x + Math.cos(a) * k, y: fy, z: z + Math.sin(a) * k, t: -0.4, life: rr(5, 10), s: rr(0.6, 1.2), n: 0, l, sun }); }
    }
  }
  smokeCloud(x, y, z, life = 17) {
    const l = this.lit(x, y + 1.5, z), sun = this.sunny(x, y + 2.6, z), n = this.low ? 34 : 58;
    for (let i = 0; i < n; i++) { const a = R() * 6.28, u = R() * 2 - 0.75, r = 2.7 * Math.cbrt(R()), q = Math.sqrt(Math.max(0, 1 - u * u)), h = Math.max(0.05, u * r + 1), k = 0.62 + 0.2 * Math.min(1, h / 2.6) + rr(-0.05, 0.05); this.smoke.add({ x: x + Math.cos(a) * r * q * 0.4, y: y + 0.5, z: z + Math.sin(a) * r * q * 0.4, vx: Math.cos(a) * r * q * 1.1, vy: h * 0.95, vz: Math.sin(a) * r * q * 1.1, drag: 1.7, s0: 0.3, s1: 1.65 + R() * 0.6, ease: 1.8, life: life - R() * 1.5, hold: 0.86, fin: 0.25, er: 0.8, c: [k * 0.97, k * 0.98, k], l: l * (0.6 + 0.4 * Math.min(1, h / 2)), sun: sun * (0.3 + 0.6 * Math.min(1, h / 2.4)), a: 0.98, vr: rr(-0.12, 0.12) }); }
    this.clouds.push({ x, y: y + 1.4, z, t: 0, life });
  }
  inSmoke(c) { let m = 0; for (const s of this.clouds) { const d = Math.hypot(c.x - s.x, (c.y - s.y) * 1.1, c.z - s.z); m = Math.max(m, Math.min(1, Math.max(0, (3.1 - d) / 1.1)) * Math.min(1, s.t / 1.2) * Math.min(1, (s.life - s.t) / 1.8)); } return m; }
  reset() { for (const q of [this.smoke, this.glow, this.star, this.debris]) q.list.length = 0; this.beams.sparks.length = 0; this.clouds.length = this.queue.length = this.fires.length = 0; this.boom = null; this.holes.clear(); this.blood.clear(); this.scorch.clear(); }
  update(dt, cam) {
    if (this.queue.length) { const due = []; this.queue = this.queue.filter((q) => (q[0] -= dt) > 0 || (due.push(q[1]), false)); for (const f of due) f(); }
    let glowing = 0; for (const f of this.fires) { f.t += dt; if (f.t < 0) continue; const k = Math.min(1, (f.life - f.t) / 2) * f.s; glowing += k; f.n -= dt; if (f.n <= 0) { f.n = this.low ? 0.11 : 0.055; this.smoke.add({ x: f.x + rr(-0.22, 0.22) * f.s, y: f.y + 0.1, z: f.z + rr(-0.22, 0.22) * f.s, vy: rr(0.7, 1.5), g: -0.6, s0: 0.24 * k, s1: 0.08, life: rr(0.4, 0.8), c: [0.1, 0.09, 0.08], l: f.l, a: 0.9, heat: 1.35, hk: 1.4, er: 0.6, fin: 0.07 }); if (R() < 0.22) this.smoke.add({ x: f.x, y: f.y + 0.7, z: f.z, vx: rr(-0.1, 0.3), vy: rr(0.7, 1.2), g: -0.1, s0: 0.12, s1: rr(0.5, 0.9), life: rr(1.6, 2.8), c: [0.12, 0.11, 0.1], l: f.l, sun: f.sun, a: 0.45, fin: 0.25, er: 0.8 }); if (R() < 0.12) this.glow.add({ x: f.x, y: f.y + 0.2, z: f.z, vx: rr(-0.4, 0.4), vy: rr(1, 2.4), vz: rr(-0.4, 0.4), sw: 0.8, s0: 0.018, s1: 0.006, life: rr(0.7, 1.6), c: [7, 2.4, 0.5], a: 1 }); } } this.fires = this.fires.filter((f) => f.t < f.life);
    SU.uUpV.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse); SU.uSunV.value.set(...SUN).transformDirection(cam.matrixWorldInverse);
    this.debris.update(dt); this.smoke.update(dt, cam); this.glow.update(dt); this.star.update(dt); this.beams.update(dt); this.fl *= Math.exp(-22 * dt); if (this.fl < 0.02) this.fl = 0; giU.uFlash.value.set(this.fp.x, this.fp.y, this.fp.z, this.fl);
    const b = this.boom; if (b) { b.t += dt; const fk = 0.8 + 0.2 * Math.sin(b.t * 37) * Math.sin(b.t * 23), i = b.i * (Math.exp(-15 * b.t) + 0.16 * Math.exp(-b.d * b.t) * fk) + glowing * 2.2 * fk; giU.uBoom.value.set(b.x, b.y, b.z, i); if (i < 0.05 && !this.fires.length) this.boom = null; } else giU.uBoom.value.w = 0;
    for (const s of this.clouds) s.t += dt; this.clouds = this.clouds.filter((s) => s.t < s.life);
  }
}
