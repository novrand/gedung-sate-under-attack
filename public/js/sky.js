// Langit sore Bandung: awan kumulus (raymarching sekali saat memuat, disimpan ke tekstur) dan pegunungan utara.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { MAP, SUN, SUNC as SC } from '/shared/map.js';
import { geo } from './gfx.js';
import { fbm } from './textures.js';
const PI = Math.PI;
export const SUNC = new THREE.Color(...SC);
const GRAD = `vec3 grad(vec3 d, vec3 sun){ float u=max(d.y,0.0), s=max(dot(d,sun),0.0), hs=max(dot(normalize(d.xz+1e-5),normalize(sun.xz)),0.0);
  vec3 c=mix(vec3(0.50,0.66,0.84),vec3(0.055,0.175,0.47),pow(u,0.55)); c=mix(c,mix(vec3(0.74,0.77,0.80),vec3(1.08,0.84,0.56),hs*hs),pow(1.0-u,7.0)*0.85);
  return c+vec3(1.0,0.72,0.40)*(pow(s,7.0)*0.20+pow(s,80.0)*0.55); }`;
let cloudT = null;
// v = akar(tinggi) supaya awan dekat cakrawala lebih tajam
export function bakeClouds(r, w = 4096, steps = 56) {
  if (cloudT) return; const h = w / 4, N = 32, D = new Uint8Array(N ** 3); let a = 7; for (let i = 0; i < D.length; i++) { a = (a * 16807) % 2147483647; D[i] = a >> 8 & 255; }
  const n3 = new THREE.Data3DTexture(D, N, N, N); n3.format = THREE.RedFormat; n3.minFilter = n3.magFilter = THREE.LinearFilter; n3.wrapS = n3.wrapT = n3.wrapR = THREE.RepeatWrapping; n3.unpackAlignment = 1; n3.needsUpdate = true;
  const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }); rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.generateMipmaps = false; rt.texture.minFilter = THREE.LinearFilter;
  const q = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { tN: { value: n3 }, uSun: { value: new THREE.Vector3(...SUN) } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.0,1.0); }', fragmentShader: `
    precision highp sampler3D; varying vec2 v; uniform sampler3D tN; uniform vec3 uSun; const float R=130000.0, B=1300.0, T=3900.0; ${GRAD}
    float n(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return texture(tN,(i+f+0.5)/32.0).r; }
    float cover(vec2 p){ float sn=max(dot(normalize(p+1.0),normalize(uSun.xz)),0.0); p*=0.00033; return -0.10*sn*sn+ n(vec3(p,3.7))*0.62+n(vec3(p*2.3,9.1))*0.26+n(vec3(p*5.1,14.0))*0.12; }
    float dens(vec3 p, float hn, bool fine){ float c=smoothstep(0.47,0.76,cover(p.xz)); if(c<=0.0||hn<0.0||hn>1.0) return 0.0;
      float top=0.22+0.78*c, pr=smoothstep(0.0,0.05,hn)*(1.0-smoothstep(top*0.45,top,hn)); vec3 q=p*0.0021; float b=n(q)*0.55+n(q*2.1+3.0)*0.28+n(q*4.3+7.0)*0.17;
      float d=pr*(0.42+c*0.75)-(1.0-b)*0.66; if(fine&&d>-0.1){ vec3 e=p*0.0135; d-=(n(e)*0.6+n(e*2.3)*0.4)*0.20*(1.0-0.5*c); } return clamp(d*3.4,0.0,1.0); }
    float hit(float y, float h){ return -R*y+sqrt(R*R*y*y+2.0*R*h+h*h); }
    float hg(float c, float g){ return (1.0-g*g)/pow(1.0+g*g-2.0*g*c,1.5)*0.0796; }
    void main(){ float az=(v.x-0.5)*6.2831853, y=v.y*v.y; vec3 d=vec3(cos(az)*sqrt(1.0-y*y),y,sin(az)*sqrt(1.0-y*y)); float t0=hit(y,B), t1=min(hit(y,T),t0+16000.0), dt=(t1-t0)/float(S);
      float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))), Tr=1.0, W=0.0, Z=0.0; vec3 L=vec3(0.0); float cs=dot(d,uSun), P=mix(hg(cs,0.72),hg(cs,-0.15),0.55)*5.2+0.32;
      for(int i=0;i<S;i++){ float t=t0+(float(i)+ph)*dt; vec3 p=d*t; float h=length(p+vec3(0.0,R,0.0))-R, hn=(h-B)/(T-B), q=dens(p,hn,true); if(q<=0.002) continue;
        float o=0.0, s=70.0; vec3 l=p; for(int j=0;j<6;j++){ l+=uSun*s; o+=dens(l,(length(l+vec3(0.0,R,0.0))-R-B)/(T-B),j<2)*s; s*=1.6; }
        float be=max(exp(-o*0.0062),exp(-o*0.0016)*0.32), pw=1.0-0.55*exp(-q*3.5); vec3 c=vec3(4.1,3.2,2.2)*be*P*pw+mix(vec3(0.27,0.32,0.43),vec3(0.46,0.57,0.78),hn)*(0.55+0.45*hn);
        float a=1.0-exp(-q*dt*0.0085); L+=Tr*a*c; W+=Tr*a; Z+=Tr*a*t; Tr*=1.0-a; if(Tr<0.01) break; }
      float A=1.0-Tr; if(A>0.001){ float z=Z/max(W,1e-4), f=exp(-z/26000.0); L=mix(grad(normalize(vec3(d.x,0.06,d.z)),uSun)*A,L,f); }
      float k=smoothstep(0.0,0.10,v.y); gl_FragColor=vec4(sqrt(clamp(L*k/3.0,0.0,1.0))+(ph-0.5)/255.0,A*k); }`.replace(/S;i\+\+|float\(S\)/g, (m) => m.replace('S', steps)) }));
  // digambar per petak supaya GPU lemah tidak macet
  const ac = r.autoClear, tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; rt.scissorTest = true; const nx = 8, ny = 4; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { rt.scissor.set(i * w / nx, j * h / ny, w / nx, h / ny); r.setRenderTarget(rt); q.render(r); r.getContext().flush(); }
  rt.scissorTest = false; r.setRenderTarget(null); r.autoClear = ac; r.toneMapping = tm; q.material.dispose(); q.dispose(); n3.dispose(); cloudT = rt.texture;
}
export function makeSky() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSun: { value: new THREE.Vector3(...SUN) }, tC: { value: cloudT } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.0); gl_Position=p.xyww; }', fragmentShader: `
    varying vec3 vD; uniform vec3 uSun; uniform sampler2D tC; ${GRAD}
    void main(){ vec3 d=normalize(vD), c=grad(d,uSun); float s=max(dot(d,uSun),0.0); c+=vec3(1.0,0.82,0.55)*smoothstep(0.99935,0.9997,s)*22.0;
      vec2 w=vec2(atan(d.z,d.x)/6.2831853+0.5,sqrt(max(d.y,0.0))), e=1.0/vec2(textureSize(tC,0)); vec4 q=(textureLod(tC,w+e*vec2(1.5,0.5),0.0)+textureLod(tC,w+e*vec2(-0.5,1.5),0.0)+textureLod(tC,w+e*vec2(-1.5,-0.5),0.0)+textureLod(tC,w+e*vec2(0.5,-1.5),0.0))*0.25; c=c*(1.0-q.a)+q.rgb*q.rgb*3.0;
      gl_FragColor=vec4(c,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}
// Tiga lapis punggungan. Lapis terjauh memuat gunung khas tempatnya: Tangkuban Parahu (perahu terbalik, di belakang Gedung Sate)
// atau Tampomas (kerucut, di utara Sumedang).
export function mountains(scene) {
  const seg = 720, rows = 22, LY = [{ D: 860, k: 1, hz: 0.30, s: 9 }, { D: 640, k: 0.52, hz: 0.17, s: 21 }, { D: 480, k: 0.3, hz: 0.08, s: 33 }], sl = Math.hypot(SUN[0], SUN[2]), sx = SUN[0] / sl, sz = SUN[2] / sl;
  LY.forEach((L, li) => {
    const top = (i) => { const a = i / seg * PI * 2, u = (i % seg) / seg, back = Math.pow(Math.max(0, -Math.sin(a)), 1.2), nn = fbm(u, 0.31, 9, 5, L.s), n2 = fbm(u, 0.7, 34, 3, L.s + 1); let h = (26 + nn * 78 + n2 * 12 + back * 105 * (0.55 + nn * 0.6)) * L.k; if (!li && MAP.PEAK === 'tampomas') { let t = Math.abs(a - 1.94); if (t < 0.7) { const f = Math.pow(1 - t / 0.7, 1.35); h = Math.max(h, 250 * f / (1 + 0.12 * f) + n2 * 16 * (0.4 + f) + nn * 20 * (1 - f)); } } else if (!li) { let t = (a - PI * 1.5) / 0.62; const b = Math.abs(t); if (b < 1.25) { const f = b < 0.42 ? 1 : 1 - Math.pow((b - 0.42) / 0.83, 0.85); h = Math.max(h * (0.6 + 0.4 * Math.min(1, b)), 238 * f + n2 * 10 - (b < 0.42 ? 5 : 0) + 20 * (1 - f)); } } return h; };
    const H = Array.from({ length: seg + 1 }, (_, i) => top(i % seg)), p = [], c = [], I = [];
    for (let i = 0; i <= seg; i++) { const a = i / seg * PI * 2, u = (i % seg) / seg; for (let j = 0; j <= rows; j++) { const v = j / rows, rg = 1 - Math.abs(fbm(u, 0.2 + v * 0.05, 44, 3, L.s + 5) * 2 - 1), rf = fbm(u, v * 0.9, 90, 3, L.s + 7), out = L.D * (1 + 0.24 * v) - (Math.pow(rg, 2.2) * 120 + rf * 26) * (0.35 + 0.65 * L.k) * Math.sin(v * PI * 0.94); p.push(Math.cos(a) * out, -10 + (H[i] + 10) * Math.pow(v, 1.12), Math.sin(a) * out); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rows; j++) { const o = i * (rows + 1) + j; I.push(o, o + 1, o + rows + 1, o + rows + 1, o + 1, o + rows + 2); }
    const g = geo(p, null, new Array(p.length / 3 * 2).fill(0), I); g.computeVertexNormals(); const N = g.attributes.normal;
    for (let i = 0; i < N.count; i++) { const X = p[i * 3], Y = p[i * 3 + 1], Z = p[i * 3 + 2], r = Math.hypot(X, Z), fl = N.getX(i) * X + N.getZ(i) * Z > 0 ? -1 : 1, l = Math.max(0, fl * (N.getX(i) * SUN[0] + N.getY(i) * SUN[1] + N.getZ(i) * SUN[2])), up = Math.max(0, (X * sx + Z * sz) / r), v = Math.min(1, Math.max(0, Y / 150)), hz = Math.min(1, L.hz + (1 - v) * 0.42 * (1 - L.hz)), al = [0.032, 0.062, 0.034], f = [0.23 + 0.42 * up * up, 0.34 + 0.18 * up * up, 0.53 - 0.08 * up * up]; for (let k = 0; k < 3; k++) c.push((al[k] * ([3.6, 2.8, 1.8][k] * l * 1.15 + [0.42, 0.62, 0.95][k])) * (1 - hz) + f[k] * hz * 0.88); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = -9 + li; scene.add(m);
  });
}
