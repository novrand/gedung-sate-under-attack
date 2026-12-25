// Potret prajurit dan gambar senjata untuk HUD, difoto sekali dari model 3D saat memuat.
import * as THREE from 'three';
import { Soldier } from './soldier.js';
import { makeGun } from './guns.js';
import { WLIST } from '/shared/weapons.js';
export function makeIcons(view) {
  const r = view.r, out = { face: { red: [], blue: [] }, body: {}, w: {} }, ac = r.autoClear, cc = r.getClearColor(new THREE.Color()).clone(), ca = r.getClearAlpha(); r.autoClear = true; r.setClearColor(0, 0);
  const shot = (sc, cam, w, h, k) => {
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }), px = new Uint16Array(w * h * 4); r.setRenderTarget(rt); r.clear(); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, w, h, px); r.setRenderTarget(null); rt.dispose();
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h), F = THREE.DataUtils.fromHalfFloat; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const s = ((h - 1 - j) * w + i) * 4, d = (j * w + i) * 4, a = Math.min(1, F(px[s + 3])); if (a <= 0) continue; for (let q = 0; q < 3; q++) im.data[d + q] = 255 * Math.pow(1 - Math.exp(-F(px[s + q]) / a * k), 1 / 2.2); im.data[d + 3] = a * 255; } x.putImageData(im, 0, 0); return c.toDataURL('image/png');
  };
  const S = new THREE.Scene(); S.environment = view.scene.environment; S.environmentIntensity = 0.7; const key = new THREE.DirectionalLight(0xffdca8, 4.2), rim = new THREE.DirectionalLight(0x9cc4ff, 3); key.position.set(-1.6, 1.3, 3); rim.position.set(2.5, 1.4, -2.5); S.add(key, rim, new THREE.HemisphereLight(0xe8f0ff, 0x9a8468, 2.2));
  const P = new THREE.PerspectiveCamera(20, 1, 0.1, 20);
  for (const t of ['blue', 'red']) {
    const s = new Soldier(S, t), p = { x: 0, y: 0, z: 30, yaw: Math.PI, pitch: 0, crouch: 0, vx: 0, vz: 0, ground: 1, act: 1 }; s.mesh.castShadow = false; s.setWeapon('g2'); for (let i = 0; i < 6; i++) s.update(p, 0.4, 1); s.gunH.visible = false;
    for (const a of [-0.55, 0.12, 0.6]) { P.aspect = 1; P.fov = 15.5; P.updateProjectionMatrix(); P.position.set(Math.sin(a) * 1.35, 1.66, 30 + Math.cos(a) * 1.35); P.lookAt(0, 1.68, 30); out.face[t].push(shot(S, P, 112, 112, 1.7)); }
    p.act = 0; s.gunH.visible = true; s.setWeapon(t === 'red' ? 'ak47' : 'ss2'); for (let i = 0; i < 6; i++) s.update(p, 0.4, 1); const a = t === 'red' ? -0.5 : 0.62; P.aspect = 0.8; P.fov = 24; P.updateProjectionMatrix(); P.position.set(Math.sin(a) * 2.9, 1.55, 30 + Math.cos(a) * 2.9); P.lookAt(0, 1.33, 30); out.body[t] = shot(S, P, 288, 360, 1.6); s.remove(S);
  }
  const W = new THREE.Scene(), wm = new THREE.MeshLambertMaterial({ color: 0xffffff }), l = new THREE.DirectionalLight(0xffffff, 2.6); l.position.set(-1, 2.4, 1.2); W.add(l, new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 1.5)); W.overrideMaterial = wm; const O = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 10), bb = new THREE.Box3();
  for (const id of WLIST) { const g = makeGun(id); W.add(g); bb.setFromObject(g); const L = bb.max.z - bb.min.z, H = bb.max.y - bb.min.y, k = Math.max(L / 2.6, H, 0.09) * 0.54, cy = (bb.max.y + bb.min.y) / 2, cz = (bb.max.z + bb.min.z) / 2; O.left = -k * 2.6; O.right = k * 2.6; O.top = k; O.bottom = -k; O.updateProjectionMatrix(); O.position.set(-3, cy, cz); O.lookAt(0, cy, cz); out.w[id] = shot(W, O, 234, 90, 1.5); W.remove(g); }
  wm.dispose(); r.autoClear = ac; r.setClearColor(cc, ca); return out;
}
