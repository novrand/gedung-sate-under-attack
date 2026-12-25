// Renderer, matahari + bayangan, lingkungan refleksi, dan pascaproses.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { MAP, SUN } from '/shared/map.js';
import { makeSky, bakeClouds, SUNC } from './sky.js';
import { setAniso } from './textures.js';
import { lum } from './gfx.js';
import { SU } from './fx.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Kawasan luas memakai dua peta bayangan: tajam di sekitar pemain, dan satu peta tetap untuk seluruh kawasan.
// Matahari kedua tidak memberi cahaya; hanya peta bayangannya yang dibaca di luar jangkauan yang pertama.
const WIDE = MAP.OPEN ? MAP.AREA : null;
if (WIDE) {
  const K = 'lights_fragment_begin', C = THREE.ShaderChunk, k0 = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]', a = C[K].indexOf(k0), b = C[K].indexOf(': 1.0;', a) + 6, sh = (i) => `getShadow( directionalShadowMap[ ${i} ], directionalLightShadows[ ${i} ].shadowMapSize, 1.0, directionalLightShadows[ ${i} ].shadowBias, directionalLightShadows[ ${i} ].shadowRadius, vDirectionalShadowCoord[ ${i} ] )`;
  if (a < 0) throw new Error('Potongan shader bayangan three.js berubah; sesuaikan renderer.js');
  C[K] = C[K].slice(0, a) + `
    #if NUM_DIR_LIGHT_SHADOWS > 1
      #if UNROLLED_LOOP_INDEX == 0
      if ( directLight.visible && receiveShadow ) { vec3 sc = vDirectionalShadowCoord[ 0 ].xyz; vec2 se = min( sc.xy, 1.0 - sc.xy ); float sk = sc.z < 1.0 ? smoothstep( 0.0, 0.05, min( se.x, se.y ) ) : 0.0, s0 = 1.0, s1 = 1.0; if ( sk > 0.0 ) s0 = ${sh(0)}; if ( sk < 1.0 ) s1 = ${sh(1)}; directLight.color *= mix( s1, s0, sk ); }
      #endif
    #else
    ` + C[K].slice(a, b) + '\n#endif' + C[K].slice(b);
}
const ND = 52; // setengah lebar peta bayangan dekat (m)

// Bayangan kontak (AO) setengah resolusi dari peta kedalaman; juga menyediakan kedalaman untuk efek lembut.
class AOPass extends Pass {
  constructor(cam, n) {
    super(); this.cam = cam; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); const vs = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
    const u = (this.u = { tD: { value: null }, uRes: SU.uRes, uP: { value: new THREE.Vector4() } });
    this.ao = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { N: n }, uniforms: u, vertexShader: vs, fragmentShader: `
      varying vec2 v; uniform sampler2D tD; uniform vec4 uRes; uniform vec4 uP;
      vec3 P(vec2 u){ float d=texture2D(tD,u).r, z=uRes.z*uRes.w/(uRes.w-(uRes.w-uRes.z)*d); return vec3((u*2.0-1.0)*uP.xy*z,-z); }
      void main(){ vec3 p=P(v); float z=-p.z; if(z>75.0){ gl_FragColor=vec4(1.0,z,0.0,1.0); return; }
        vec2 e=uRes.xy; vec3 r=P(v+vec2(e.x,0.0))-p,l=p-P(v-vec2(e.x,0.0)),t=P(v+vec2(0.0,e.y))-p,b=p-P(v-vec2(0.0,e.y)); vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
        float R=0.75, k=min(R/(2.0*z*uP.y),0.16), ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))*6.2832, s=0.0;
        for(int i=0;i<N;i++){ float f=(float(i)+0.6)/float(N), a=ph+f*13.2; vec3 q=P(v+vec2(cos(a)*uP.y/uP.x,sin(a))*(f*k))-p; float d2=dot(q,q); s+=max(0.0,dot(q,n)-0.012-0.0022*z)/(d2+0.02)*sqrt(d2)*max(0.0,1.0-d2/(R*R)); }
        gl_FragColor=vec4(mix(clamp(1.0-s*2.1/float(N),0.0,1.0),1.0,smoothstep(45.0,75.0,z)),z,0.0,1.0); }` }));
    this.co = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tC: { value: null }, tA: { value: this.rt.texture }, uRes: SU.uRes }, vertexShader: vs, fragmentShader: `
      varying vec2 v; uniform sampler2D tC,tA; uniform vec4 uRes;
      void main(){ vec4 c=texture2D(tC,v); vec2 a0=texture2D(tA,v).rg; float s=a0.r*0.3,w=0.3; for(int i=0;i<4;i++){ vec2 a=texture2D(tA,v+(vec2(i<2?-1.0:1.0,(i==0||i==2)?-1.0:1.0))*uRes.xy*2.0).rg; float k=max(0.0,1.0-abs(a.g-a0.g)*8.0/(0.4+a0.g*0.12)); s+=a.r*k; w+=k; }
        float o=s/w, l=dot(c.rgb,vec3(0.3,0.59,0.11)); o=mix(o,1.0,smoothstep(0.5,2.2,l)*0.55); gl_FragColor=vec4(c.rgb*mix(vec3(o),vec3(1.0),vec3(0.10,0.05,0.0)*(1.0-o)),c.a); }` }));
  }
  setSize(w, h) { this.rt.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.w = w; this.h = h; }
  render(r, wb, rb) { const c = this.cam, t = Math.tan(c.fov * Math.PI / 360); SU.uDepth.value = this.u.tD.value = rb.depthTexture; SU.uRes.value.set(1 / this.w, 1 / this.h, c.near, c.far); this.u.uP.value.set(t * c.aspect, t, 0, 0); const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(this.rt); this.ao.render(r); this.co.material.uniforms.tC.value = rb.texture; r.setRenderTarget(this.renderToScreen ? null : wb); this.co.render(r); r.autoClear = ac; }
}

export const QUALITY = {
  low: { name: 'Rendah', px: 0.75, shadow: 2048, every: 0, post: false, grass: 0, leaves: 12, sky: 3072, skyN: 48 },
  medium: { name: 'Sedang', px: 1, shadow: 3072, every: 0, post: true, msaa: 2, ao: 8, grass: 7000, leaves: 20, sky: 4096, skyN: 48 },
  high: { name: 'Tinggi', px: 1.5, shadow: 4096, every: 1, post: true, msaa: 4, ao: 14, grass: 20000, leaves: 28, sky: 4096, skyN: 64 },
};
export class View {
  constructor(canvas, q) {
    this.q = q; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: !q.post, powerPreference: 'high-performance', stencil: false }); setAniso(r.capabilities.getMaxAnisotropy());
    r.setPixelRatio(Math.min(devicePixelRatio, 2) * Math.min(1, q.px) * (devicePixelRatio > 1 && q.px > 1 ? 1 : 1)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.8; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2(0xc6c2b6, 0.0015); this.cam = new THREE.PerspectiveCamera(74, 1, 0.05, 1600); this.cam.rotation.order = 'YXZ';
    bakeClouds(r, q.sky, q.skyN); this.sky = makeSky(); this.scene.add(this.sky);
    const s = this.sun = new THREE.DirectionalLight(0xffffff, 1); s.color.copy(SUNC); s.position.set(SUN[0] * 160, SUN[1] * 160, SUN[2] * 160 + 6); s.target.position.set(0, 0, 6); s.castShadow = true; s.shadow.mapSize.set(q.shadow, q.shadow); const c = s.shadow.camera; c.left = -88; c.right = 88; c.top = 80; c.bottom = -74; c.near = 20; c.far = 300; s.shadow.bias = -0.00035; s.shadow.normalBias = 0.05; s.shadow.radius = 1.6; this.scene.add(s, s.target); if (WIDE) this.wideShadow(q);
    const pm = new THREE.PMREMGenerator(r), es = new THREE.Scene(); const sk = makeSky(); es.add(sk); const gr = new THREE.Mesh(new THREE.CircleGeometry(800, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6b6a5c })); gr.position.y = -6; es.add(gr); const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; this.scene.environment = pm.fromScene(es, 0.02, 0.1, 1000).texture; this.scene.environmentIntensity = 0.85; r.toneMapping = tm; pm.dispose();
    this.amb = new THREE.HemisphereLight(0xbcd0e6, 0x6b6650, 1.1); this.scene.add(this.amb); // hanya untuk material tanpa GI (latar kota)
    this.vm = new THREE.Scene(); this.vmCam = new THREE.PerspectiveCamera(56, 1, 0.01, 10);
    if (q.post) { const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.msaa, depthTexture: new THREE.DepthTexture(4, 4) }); this.fx = new THREE.Scene(); this.comp = new EffectComposer(r, rt); this.rs = this.comp.renderTarget2; this.rw = this.comp.renderTarget1; this.rw.depthTexture = null; this.rw.samples = Math.min(2, q.msaa); this.rp = new RenderPass(this.scene, this.cam); this.comp.addPass(this.rp); this.comp.addPass(new AOPass(this.cam, q.ao)); this.fp = new RenderPass(this.fx, this.cam); this.fp.clear = false; this.comp.addPass(this.fp); this.vp = new RenderPass(this.vm, this.vmCam); this.vp.clear = false; this.vp.clearDepth = true; this.comp.addPass(this.vp); this.comp.addPass(this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.22, 0.5, 1.0)); this.comp.addPass(this.grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uV: { value: 1 }, uSat: { value: 1 }, uHurt: { value: 0 }, uT: { value: 0 }, uW: { value: new THREE.Vector4(0, 0, 0, 0) }, uAsp: { value: 1 } }, vertexShader: 'varying vec2 vv; void main(){ vv=uv; gl_Position=vec4(position.xy,0.0,1.0); }', fragmentShader: 'uniform sampler2D tDiffuse; uniform float uV,uSat,uHurt,uT,uAsp; uniform vec4 uW; varying vec2 vv; void main(){ vec2 v=vv; if(uW.w>0.0){ vec2 q=(v-uW.xy)*vec2(uAsp,1.0); float l=length(q), k=(l-uW.z)/(0.035+uW.z*0.16); v-=q/max(l,1e-4)*vec2(1.0/uAsp,1.0)*exp(-k*k)*uW.w; } vec2 d=v-0.5; float r=dot(d,d); vec2 o=d*r*0.006; vec3 c=vec3(texture2D(tDiffuse,v+o).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v-o).b);\n#ifdef TONE_MAPPING\nc=toneMapping(c);\n#endif\nc=clamp(linearToOutputTexel(vec4(c,1.0)).rgb,0.0,1.0); float l=dot(c,vec3(0.3,0.59,0.11)); c=mix(vec3(l),c,uSat*1.17); c=mix(c,c*c*(3.0-2.0*c),0.24); c*=mix(vec3(0.95,1.0,1.07),vec3(1.03,1.005,0.955),smoothstep(0.08,0.72,l)); c*=1.0-r*0.55*uV; c=mix(c,vec3(0.5,0.0,0.0),uHurt*smoothstep(0.12,0.5,r)); c+=(fract(sin(dot(v*vec2(1920.0,1080.0)+uT,vec2(12.9898,78.233)))*43758.5453)-0.5)*0.016; gl_FragColor=vec4(c,1.0); }' })); }
    this.n = 0; this.resize(); addEventListener('resize', () => this.resize());
  }
  // peta bayangan kedua: seluruh kawasan, dibuat sekali
  wideShadow(q) {
    const D = (this.sd = new THREE.Vector3(...SUN)), X = (this.sx = new THREE.Vector3(0, 1, 0).cross(D).normalize()), Y = (this.sy = D.clone().cross(X)), [x0, z0, x1, z1] = WIDE, e = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9], mid = new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2);
    for (const x of [x0 - 12, x1 + 12]) for (const z of [z0 - 8, z1 + 4]) for (const y of [-2, 24]) { const p = new THREE.Vector3(x, y, z).sub(mid); [X, Y, D].forEach((v, i) => { const t = p.dot(v); e[i * 2] = Math.min(e[i * 2], t); e[i * 2 + 1] = Math.max(e[i * 2 + 1], t); }); }
    const f = new THREE.DirectionalLight(0xffffff, 0), c = f.shadow.camera; f.position.copy(D).multiplyScalar(e[5] + 30).add(mid); f.target.position.copy(mid); f.castShadow = true; f.shadow.mapSize.set(q.shadow, q.shadow / 2); c.left = e[0]; c.right = e[1]; c.bottom = e[2]; c.top = e[3]; c.near = 5; c.far = e[5] - e[4] + 60; f.shadow.bias = -0.0009; f.shadow.normalBias = 0.12; f.shadow.radius = 1.3; f.shadow.autoUpdate = false; f.shadow.needsUpdate = true; this.scene.add(f, f.target);
    if (q.every) { const n = this.sun.shadow.camera; n.left = n.bottom = -ND; n.right = n.top = ND; this.follow = true; }
  }
  // jendela bayangan dekat mengikuti kamera, digeser per titik peta supaya tepinya tidak bergetar
  sunFollow(f) {
    const c = this.cam.position, [x0, z0, x1, z1] = WIDE, p = (this.sp ||= new THREE.Vector3()), t = 2 * ND / this.q.shadow; p.set(Math.max(x0 + 30, Math.min(x1 - 30, c.x + f.x * 30)), 2, Math.max(z0 + 30, Math.min(z1 - 30, c.z + f.z * 30)));
    const a = p.dot(this.sx), b = p.dot(this.sy); p.addScaledVector(this.sx, Math.round(a / t) * t - a).addScaledVector(this.sy, Math.round(b / t) * t - b); this.sun.target.position.copy(p); this.sun.position.copy(p).addScaledVector(this.sd, 160);
  }
  // mode ringan darurat: tanpa pascaproses dan rumput
  lite() { if (!this.comp) return false; this.comp = null; this.grade = null; for (const o of [...this.fx.children]) { if (o.material?.userData.soft) { o.material.defines = {}; o.material.depthTest = true; o.material.needsUpdate = true; } this.scene.add(o); } this.scene.traverse((o) => { if (o.userData.grass) o.visible = false; }); return true; }
  // gelombang kejut: membiaskan gambar dan menyilaukan mata sesaat
  wave(x, y, z, big) { this.wv = { p: new THREE.Vector3(x, y, z), t: 0, big }; const d = this.cam.position.distanceTo(this.wv.p); this.exp = (this.exp || 0.86) * (1 - Math.min(0.55, 0.35 * big * Math.exp(-d / (9 * big)))); }
  shock(dt) { const u = this.grade?.uniforms, w = this.wv; if (!u) return; if (!w) { u.uW.value.w = 0; return; } w.t += dt; const L = 0.32 + 0.1 * w.big, k = w.t / L; if (k >= 1) { this.wv = null; u.uW.value.w = 0; return; } const d = this.cam.position.distanceTo(w.p), q = (this.tq ||= new THREE.Vector3()).copy(w.p).project(this.cam); if (q.z > 1) { u.uW.value.w = 0; return; } const rad = (1 - (1 - k) ** 2) * (3.2 + 2.6 * w.big) / (2 * Math.max(1, d) * Math.tan(this.cam.fov * Math.PI / 360)); u.uAsp.value = this.cam.aspect; u.uW.value.set(q.x * 0.5 + 0.5, q.y * 0.5 + 0.5, rad, 0.03 * (1 - k) * Math.min(1, 14 * w.big / (d + 4))); }
  setScale(k) { this.base ??= this.r.getPixelRatio(); this.r.setPixelRatio(this.base * k); this.resize(); }
  resize() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h); if (this.comp) { this.comp.setPixelRatio(this.r.getPixelRatio()); this.comp.setSize(w, h); } this.cam.aspect = this.vmCam.aspect = w / h; this.cam.updateProjectionMatrix(); this.vmCam.updateProjectionMatrix(); }
  // material senjata tangan memakai cahaya sendiri di scene vm
  render(showVM, dt = 0.016) { const q = this.q, c = this.cam.position, f = this.cam.getWorldDirection(this.tmp ||= new THREE.Vector3()); const L = 0.4 * lum(c.x, c.y, c.z) + 0.35 * lum(c.x + f.x * 5, c.y + f.y * 5, c.z + f.z * 5) + 0.25 * lum(c.x + f.x * 12, c.y + f.y * 12, c.z + f.z * 12); const want = Math.min(1.75, Math.max(0.86, 0.86 * Math.pow(0.42 / Math.max(0.02, L), 0.42))); this.exp = this.exp ? this.exp + (want - this.exp) * Math.min(1, dt * 2.2) : want; this.r.toneMappingExposure = this.exp; this.r.info.reset(); if (this.n === 0 || (q.every && this.n % (this.follow ? 2 : q.every) === 0)) { this.r.shadowMap.needsUpdate = true; if (this.follow) this.sunFollow(f); } this.n++; this.sky.position.copy(this.cam.position); this.shock(dt); if (this.comp) { this.fp.enabled = this.fx.children.some((o) => o.visible); this.vp.enabled = showVM; this.comp.readBuffer = this.rs; this.comp.writeBuffer = this.rw; this.comp.render(); } else { this.r.autoClear = true; this.r.render(this.scene, this.cam); if (showVM) { this.r.autoClear = false; this.r.clearDepth(); this.r.render(this.vm, this.vmCam); } } }
}
