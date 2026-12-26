// Bahan prajurit: satu material untuk kain loreng, webbing, kulit, plastik, dan kaca. Pembagiannya dari atribut mt (kulit, keras, webbing, kaca) dan ma (keteduhan, debu).
import * as THREE from 'three';
import { gi, giU, tex } from './gfx.js';
export const CLOTH = [0, 0, 0, 0], SKIN = [1, 0, 0, 0], HARD = [0, 1, 0, 0], WEB = [0, 0, 1, 0], GLASS = [0, 0, 0, 1], LEATHER = [0, 0.7, 0.3, 0];
const VD = '\nattribute vec4 mt; attribute vec2 ma; varying vec4 vMt; varying vec2 vMa; varying vec3 vRp; varying vec3 vRn;', VB = '\nvMt = mt; vMa = ma; vRp = position; vRn = normal;';
const FD = '\nvarying vec4 vMt; varying vec2 vMa; varying vec3 vRp; varying vec3 vRn; float gNs = 1.0;';
// loreng empat warna diproyeksikan dari tiga arah, jadi tidak putus di lengan dan bahu
const COLOR = `
  { float wc = clamp(1.0-vMt.x-vMt.y-vMt.z-vMt.w,0.0,1.0); vec3 an = pow(abs(vRn),vec3(4.0)); an /= an.x+an.y+an.z; const float SC = 2.5;
    float cv = texture2D(map,vRp.zy*SC).r*an.x + texture2D(map,vRp.xz*SC).r*an.y + texture2D(map,vRp.xy*SC).r*an.z;
    vec3 cm = mix(vec3(0.17,0.16,0.17),vec3(0.6,0.6,0.6),smoothstep(0.08,0.33,cv)); cm = mix(cm,vec3(0.98),smoothstep(0.35,0.55,cv)); cm = mix(cm,vec3(1.75,1.62,1.36),smoothstep(0.62,0.85,cv));
    vec4 sn = texture2D(uN,vRp.xy*7.0+vRp.z*5.0), sf = texture2D(uN,(vRp.xy+vRp.zz)*31.0);
    vec3 sk = vec3(1.0)+vec3(0.1,0.2,0.2)*(sn.r-0.5)+vec3(0.16)*(sf.g-0.5);
    diffuseColor.rgb = mix(diffuseColor.rgb/max(sampledDiffuseColor.rgb,vec3(0.02)),vec3(1.0),vMt.x)*mix(vec3(1.0),cm,wc)*mix(vec3(1.0),sk,vMt.x);
    gDet *= 1.0-0.55*vMt.x-0.5*vMt.y-vMt.w; gRough *= 1.0-vMt.w; gNs = clamp(1.0-0.95*vMt.x-0.97*vMt.y-vMt.w-0.2*vMt.z,0.0,1.0); }`;
const ROUGH = `
  { float dn = texture2D(uN,vRp.xy*3.0+vRp.z*2.0).g; diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.2,0.165,0.12),clamp(vMa.y*(0.35+dn),0.0,0.75)); diffuseColor.rgb *= mix(1.0,vMa.x,0.5);
    roughnessFactor = mix(mix(mix(mix(roughnessFactor,0.47,vMt.x),0.46,vMt.y),0.82,vMt.z),0.07,vMt.w); }`;
// kulit meneruskan sedikit cahaya di batas terang dan gelap
const SSS = (v) => `
  #if NUM_DIR_LIGHTS > 0
  { float nl = dot(normal,directionalLights[0].direction); reflectedLight.directDiffuse += directionalLights[0].color*diffuseColor.rgb*vec3(1.0,0.3,0.16)*vMt.x*${v}*smoothstep(-0.45,0.05,nl)*(1.0-smoothstep(0.05,0.55,nl))*vMa.x; }
  #endif`;
const maps = (r) => { const t = tex('camo'), o = {}; for (const k of ['map', 'normalMap', 'roughnessMap']) { o[k] = t[k].clone(); if (k !== 'map') o[k].repeat.set(r, r); } return o; };
let body = null;
export function soldierMat() {
  return (body ||= gi(new THREE.MeshStandardMaterial({ ...maps(4.6), envMapIntensity: 0.4, vertexColors: true, roughness: 0.95, normalScale: new THREE.Vector2(0.6, 0.6) }), { key: 'sol2', det: 0.8, vdef: VD, vert: VB, fdef: FD, color: COLOR, rough: ROUGH, ns: '*gNs', lit: 'irradiance *= vMa.x; radiance *= vMa.x;' + SSS('0.05*min(1.0,dot(e,vec3(0.5)))') }));
}
// tangan sudut pandang sendiri: adegannya punya lampu sendiri, tanpa probe
export function handMat() {
  const m = new THREE.MeshStandardMaterial({ ...maps(5), vertexColors: true, roughness: 0.92, envMapIntensity: 0.5 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uN = giU.uN; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VD).replace('#include <begin_vertex>', '#include <begin_vertex>' + VB);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uN; vec2 gDet = vec2(0.0); float gRough = 0.0;' + FD).replace('#include <map_fragment>', '#include <map_fragment>' + COLOR).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + ROUGH)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale*gNs;')).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance *= vMa.x;' + SSS('0.16'));
  };
  m.customProgramCacheKey = () => 'tangan2'; return m;
}
