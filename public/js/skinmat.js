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
// wajah dilukis per piksel dalam ruang kepala: alis, bibir, bola mata, lubang hidung, rona, dan bekas cukur. uFace: tebal alis, bekas cukur, umur, warna iris
const FACE = `
  { vec3 hp = vRp+vec3(0.0,1.55,0.01); float ax = abs(hp.x), sk1 = smoothstep(0.5,0.9,vMt.x), fr = smoothstep(-0.045,-0.066,hp.z); vec3 k = vec3(1.0);
    float sd = smoothstep(0.35,0.75,abs(vRn.x)); vec4 nA = mix(texture2D(uN,hp.xy*23.0),texture2D(uN,hp.zy*23.0),sd), nB = mix(texture2D(uN,hp.xy*71.0),texture2D(uN,hp.zy*71.0),sd); float zr;
    zr = exp(-dot(vec2(ax-0.047,hp.y-1.634)/vec2(0.02,0.017),vec2(ax-0.047,hp.y-1.634)/vec2(0.02,0.017)))*0.55 + exp(-dot(vec2(hp.x,hp.y-1.632)/vec2(0.014,0.014),vec2(hp.x,hp.y-1.632)/vec2(0.014,0.014)))*0.6 + smoothstep(0.072,0.08,ax)*0.7;
    k *= mix(vec3(1.0),vec3(1.06,0.86,0.82),clamp(zr,0.0,1.0)*(0.7+0.6*nA.r)); k *= mix(vec3(1.0),vec3(1.03,1.04,0.98),smoothstep(1.68,1.7,hp.y)); k *= 1.0+0.14*(nA.g-0.5)+0.12*(nB.r-0.5);
    vec2 el = vec2(ax-0.0318,hp.y-1.6632);
    k *= 1.0-0.24*exp(-dot(el/vec2(0.021,0.0125),el/vec2(0.021,0.0125))); k *= mix(vec3(1.0),vec3(0.86,0.78,0.8),exp(-sq((el.y+0.0128+el.x*el.x*8.0)/0.0032))*smoothstep(0.02,0.008,abs(el.x))*(0.35+0.5*uFace.z));
    k *= 1.0-0.42*exp(-sq((el.y-0.0112+el.x*el.x*16.0)/0.0011))*smoothstep(0.018,0.011,abs(el.x));
    { vec2 a = vec2(ax,hp.y)-vec2(0.0195,1.6275), b = vec2(0.0125,-0.024); float h = clamp(dot(a,b)/dot(b,b),0.0,1.0); k *= 1.0-(0.1+0.22*uFace.z)*exp(-sq(length(a-b*h)/0.0024))*(1.0-0.5*h); }
    k *= 1.0-0.22*exp(-dot(vec2(hp.x/0.0035,(hp.y-1.6125)/0.005),vec2(hp.x/0.0035,(hp.y-1.6125)/0.005))); k *= 1.0-0.25*exp(-dot(vec2(hp.x/0.014,(hp.y-1.5845)/0.0032),vec2(hp.x/0.014,(hp.y-1.5845)/0.0032)));
    { vec2 a = vec2((ax-0.0064)/0.0036,(hp.y-1.6222-(ax-0.0064)*0.25)/0.0024); k *= 1.0-0.55*fr*(1.0-smoothstep(0.4,1.2,length(a))); a = vec2((ax-0.0186)/0.0018,(hp.y-1.629)/0.006); k *= 1.0-0.3*fr*exp(-dot(a,a)); }
    float bd = smoothstep(1.617,1.6,hp.y+0.012*smoothstep(0.03,0.062,ax)-0.03*smoothstep(0.045,0.07,ax))*smoothstep(1.545,1.562,hp.y)*(1.0-0.75*exp(-sq((ax-0.043)/0.012))*smoothstep(1.59,1.605,hp.y)); { vec2 hc = floor(mix(hp.xy,hp.zy,step(0.5,sd))*1500.0); float hs = fract(sin(dot(hc,vec2(12.9898,78.233)))*43758.5453), nr = 1.0-smoothstep(0.5,1.6,length(vViewPosition)); bd *= uFace.y*(0.62+0.3*nA.b)*mix(1.0,0.55+0.9*step(0.45,hs),nr); } k = mix(k,k*vec3(0.42,0.46,0.52),clamp(bd,0.0,0.85));
    float mx = min(ax/0.0262,1.0), my = hp.y-1.5985+0.0011*cos(mx*3.0), up = 0.0074*sqrt(1.0-mx*mx)*(1.0-0.24*exp(-ax*ax/0.000012)), lo = -0.0092*pow(1.0-mx*mx,0.62), lm = smoothstep(-0.0009,0.0009,up-my)*smoothstep(-0.0012,0.0012,my-lo)*step(ax,0.0262)*fr;
    k = mix(k,vec3(0.84,0.55,0.54)*(0.86+0.16*step(my,0.0))*(1.0+0.16*(texture2D(uN,vec2(hp.x*190.0,0.3)).r-0.5)),lm*0.9); k *= 1.0-0.86*fr*exp(-sq(my/0.00115))*smoothstep(0.0285,0.0235,ax); gLip = lm;
    if (uFace.z > 0.8) { float t = ax/0.0275, dy = hp.y-(1.6103-0.0092*t*t), w = max(0.0004,mix(0.0062,0.0016,min(t*t,1.0))*smoothstep(1.04,0.93,t)); float st = texture2D(uN,vec2(ax*105.0+dy*60.0*(0.25+t),dy*16.0+ax*7.0)).r, e = 1.0-smoothstep(w*0.62,w*1.2,abs(dy)+(st-0.5)*0.0026); e *= fr*step(t,1.02)*(1.0-0.45*exp(-ax*ax/0.000002)); k = mix(k,vec3(0.05,0.04,0.038)*(0.7+0.9*st),clamp(e,0.0,0.95)); gLip *= 1.0-e; }
    { float t = clamp((ax-0.0115)/0.0415,0.0,1.0), c = 1.6805+0.0078*sin(min(t*2.05,2.5))-0.0035*t, w = mix(0.0044,0.0014,t*t)*mix(0.75,1.15,uFace.x-0.5), dy = hp.y-c; float st = texture2D(uN,vec2(ax*95.0-dy*70.0*(1.0-t*1.2),dy*26.0+ax*9.0)).r, e = 1.0-smoothstep(w*0.55,w*1.25,abs(dy)+(st-0.5)*0.0022); e *= smoothstep(0.0105,0.0165,ax)*smoothstep(0.0555,0.05,ax)*fr; k = mix(k,vec3(0.045,0.036,0.034),clamp(e*(0.62+0.5*st),0.0,0.94)); }
    // mata: celah berbentuk buah badam, sudut luar sedikit lebih tinggi
    float ex = el.x-0.0002, q = clamp(1.0-ex*ex/0.000172,0.0,1.0), ey = el.y-ex*0.07, eu = 0.0053*pow(q,0.72), eb = -0.0046*pow(q,0.85), aa = max(0.00022,fwidth(hp.y)), eo = fr*sk1*smoothstep(-aa,aa,eu-ey)*smoothstep(-aa,aa,ey-eb)*step(0.001,q);
    k *= 1.0-0.9*fr*smoothstep(0.0011+aa,0.0002,ey-eu)*step(0.0,ey-eu+aa)*smoothstep(0.0142,0.012,abs(ex)); k *= 1.0-0.4*fr*smoothstep(0.0009+aa,0.0,eb-ey)*step(0.0,eb-ey+aa)*smoothstep(0.014,0.011,abs(ex)); k *= mix(vec3(1.0),vec3(1.12,0.93,0.9),fr*smoothstep(0.0018,0.0009,eb-ey)*step(0.0009,eb-ey)*q);
    diffuseColor.rgb *= mix(vec3(1.0),k,sk1);
    if (eo > 0.001) { vec2 iv = vec2(ex,el.y-0.0003); float ir = length(iv), fb = texture2D(uN,vec2(atan(iv.y,iv.x)*1.6,ir*60.0)).r;
      vec3 w = mix(vec3(0.74,0.71,0.68),vec3(0.55,0.27,0.22),smoothstep(0.0075,0.0128,abs(ex))*0.75), ic = mix(vec3(0.03,0.014,0.007),vec3(0.13,0.062,0.028),smoothstep(0.0022,0.0048,ir)*(0.4+fb))*uFace.w; ic *= 1.0-0.75*smoothstep(0.0046,0.0057,ir);
      w = mix(ic,w,smoothstep(0.0055,0.0055+aa*1.5,ir)); w = mix(vec3(0.003),w,smoothstep(0.0021,0.0021+aa,ir)); w *= mix(0.4,1.0,smoothstep(0.0,0.003,eu-ey)); w += 0.5*smoothstep(0.0009,0.0005,length(iv-vec2(sign(hp.x)*-0.0013,0.0021)));
      diffuseColor.rgb = mix(diffuseColor.rgb,w,eo); gMt = mix(vMt,vec4(0.0,0.0,0.0,1.0),eo); gNs *= 1.0-eo; } gDet = mix(gDet,(nB.ba-0.5)*0.16+(nA.ba-0.5)*0.12,sk1); }`;
let body = null; const heads = [];
const LOOK = [[1, 0.28, 0.25, 1], [1.2, 0.3, 0.5, 0.9], [1.25, 0.75, 0.85, 0.8], [1, 0.3, 0.4, 1]];
const LIT = 'irradiance *= vMa.x; radiance *= vMa.x;' + SSS('0.05*min(1.0,dot(e,vec3(0.5)))');
const SM = (extra) => gi(new THREE.MeshStandardMaterial({ ...maps(4.6), envMapIntensity: 0.4, vertexColors: true, roughness: 0.95, normalScale: new THREE.Vector2(0.6, 0.6) }), { key: 'sol2', det: 0.8, vdef: VD, vert: VB, fdef: FD, color: COLOR, rough: ROUGH, ns: '*gNs', lit: LIT, ...extra });
export function headMat(id) {
  if (heads[id]) return heads[id]; const m = SM({ key: 'kepala', fdef: FD + ' uniform vec4 uFace; float gLip = 0.0; vec4 gMt; float sq(float x) { return x*x; } float ss(float a, float b, float x) { x = clamp((x-a)/(b-a),0.0,1.0); return x*x*(3.0-2.0*x); }', color: '\n  gMt = vMt;' + COLOR + FACE.replaceAll('smoothstep(', 'ss('), lit: LIT.replaceAll('vMt.', 'gMt.'), rough: ROUGH.replaceAll('vMt.', 'gMt.') + ' roughnessFactor = mix(roughnessFactor,0.36,gLip*vMt.x);' }), f = m.onBeforeCompile, u = { value: new THREE.Vector4(...LOOK[id]) };
  m.onBeforeCompile = (s, r) => { f(s, r); s.uniforms.uFace = u; }; return (heads[id] = m);
}
export function soldierMat() {
  return (body ||= SM());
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
