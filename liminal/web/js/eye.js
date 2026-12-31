// Один глаз на всю игру: и в небе дримкора, и в темноте кампании. Распахнут шире, чем может живой.
import * as THREE from 'three';
import { U } from './gfx.js';
// Это фотография (tools/build_eye.py). Шейдер только двигает зрачок, расширяет его и закрывает веко.
export const eyeTex = { get value() { return this.t ||= load(); } };
function load() { const t = new THREE.TextureLoader().load(new URL('../assets/tex/eye.webp', import.meta.url).href); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t; }
// p: место на глазу, f: номер, op: открыт 0…1, pu: зрачок 0…1, g: куда смотрит, T: время, px: сколько p в одном пикселе
export const EYE = `
uniform sampler2D uEye; const float LU[33]=float[33](0.530,0.530,0.530,0.530,0.523,0.514,0.492,0.457,0.410,0.379,0.350,0.325,0.310,0.298,0.289,0.283,0.280,0.280,0.283,0.289,0.305,0.324,0.343,0.365,0.390,0.446,0.497,0.541,0.617,0.632,0.635,0.637,0.640); const float LL[33]=float[33](0.530,0.530,0.530,0.530,0.523,0.514,0.506,0.517,0.580,0.618,0.650,0.675,0.690,0.701,0.707,0.711,0.713,0.711,0.706,0.697,0.685,0.673,0.660,0.657,0.660,0.660,0.660,0.660,0.652,0.648,0.645,0.643,0.640);
float lid(float x,bool u){ float k=clamp(x,0.,1.)*32.; int i=int(min(k,31.)); float t=k-float(i); return u?mix(LU[i],LU[i+1],t):mix(LL[i],LL[i+1],t); }
vec4 eyeC(vec2 p,float f,float op,float pu,vec2 g,float T,float px){
 float fr=floor(T*12.), sd=fract(f*.5)<.35?-1.:1.; vec2 jit=(vec2(fract(sin(fr*12.9+f)*437.),fract(sin(fr*78.2+f)*917.))-.5)*.006, uv=vec2(.51+p.x*sd*.27,.49-p.y*.356)+jit; if(uv.x<.004||uv.x>.996||uv.y<.004||uv.y>.996) return vec4(0.);
 float yu=lid(uv.x,true), yl=lid(uv.x,false), ln=mix(yl-.004,yu,op), lod=max(0.,log2(px*.27*1280.)); vec2 s=uv; float in1=0.;
 if(uv.y<ln) s.y=yu-(ln-uv.y)*yu/max(ln,.01);                                    // веко тянется вниз вместе с ресницами
 else if(uv.y<yl){ in1=1.; vec2 G=vec2(g.x*sd,-g.y*.6)*.27, c=vec2(.49,.46)+G, d=(uv-c)*vec2(1.,.758); float R=.157, r=length(d), k=1.-smoothstep(R*1.08,R*2.1,r), t=r/R; s=uv-G*k; if(t<1.){ float pr=mix(.12,.86,pu), t2=t<pr?t/pr*.25:.25+(t-pr)/(1.-pr)*.75; s=vec2(.49,.46)+(uv-c)*(t2/max(t,.001)); } }
 float L=textureLod(uEye,vec2(s.x,1.-s.y),lod).r; if(in1>.5) L*=mix(.35,1.,smoothstep(0.,.05,uv.y-ln)); else L*=1.-.35*(1.-op)*smoothstep(.2,0.,abs(uv.y-ln));
 float gr=fract(sin(dot(floor(p*170.),vec2(12.9898,78.233))+fr*7.13)*43758.5); L=max(0.,L+(gr-.5)*.085*(.4+L)); L*=.93+.07*sin(fr*2.7+f);
 vec3 c=mix(vec3(.80,.90,.92),vec3(1.,.97,.86),L)*pow(L,1.25);
 float a=smoothstep(1.02,.58,length((uv-vec2(.53,.47))/vec2(.47,.46))+(fb(p*.8+f)-.5)*.35); return vec4(c,max(a,in1*step(.002,op)*smoothstep(.012,.05,yl-yu))); }
// взгляд: держит тебя, мелко дрожит и иногда срывается в сторону
vec2 eyeG(float f,float T){ float s=floor(T*16.), j=floor(T*.55+f*.37), h=fract(sin(j*12.9+f*78.2)*4375.5); vec2 tr=vec2(fract(sin(s*17.1+f)*917.3),fract(sin(s*31.7+f)*517.9))-.5; return tr*.022*.6+(h>.80?vec2(h-.9,.05-h*.05)*3.4*step(fract(T*.55+f*.37),.16):vec2(0.)); }`;
// ---------- глаза в темноте: плоскости, которые светят сами ----------
let mt;
export const eyeMat = inst => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: !inst, side: 2, uniforms: { uNoise: U.uNoise, uEye: eyeTex, uT: { value: 0 }, uPu: { value: 0 }, uK: { value: 1 } },
  vertexShader: `attribute vec2 aE; varying vec2 vP; flat varying vec2 vE; void main(){ vP=position.xy*vec2(1.85,1.4); vE=aE; gl_Position=projectionMatrix*modelViewMatrix*${inst ? 'instanceMatrix*' : ''}vec4(position*vec3(1.,.757,1.),1.); }`,
  fragmentShader: `varying vec2 vP; flat varying vec2 vE; uniform sampler2D uNoise; uniform float uT,uPu,uK; float n(vec2 p){ return textureLod(uNoise,p,0.).r; } float fb(vec2 p){ return n(p)*.62+n(p*3.+.3)*.26+n(p*7.+.7)*.12; } ${EYE}
    void main(){ float px=max(length(dFdx(vP)),length(dFdy(vP))), op=vE.y<0.?1.-smoothstep(.985,.998,sin(uT*.31+vE.x*2.1)):vE.y; if(op<.002) discard; vec4 c=eyeC(vP,vE.x,op,uPu,eyeG(vE.x,uT),uT,px); c.a*=smoothstep(0.,.12,op); if(c.a<.01) discard; gl_FragColor=vec4(c.rgb*uK,c.a); }` });
export class Eyes {
  constructor(scene) {
    mt ||= eyeMat(true);
    const n = 26, g = new THREE.PlaneGeometry(2, 2); this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('aE', this.a); this.m = new THREE.InstancedMesh(g, mt, n); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 9999; this.n = n; this.u = mt.uniforms; this.at = Array.from({ length: n }, () => new THREE.Vector3()); this.s = new Float32Array(n); scene.add(this.m);
  }
  // расставить полукругом перед игроком на расстоянии d
  set(P, yaw, d, big = 1) {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Z = new THREE.Object3D(), put = [[0, .02, .36 * big]];
    for (let n = 0; put.length < this.n && n < 900; n++) { const s = (.07 + Math.random() ** 2 * .17) * big * (n > 500 ? .6 : 1), a = (Math.random() - .5) * 2.5, h = (Math.random() - .42) * 1.15; if (put.every(q => Math.hypot(q[0] - a, (q[1] - h) * 1.35) > (q[2] + s) * .74)) put.push([a, h, s]); }
    for (let i = 0; i < this.n; i++) { const [a0, h, s] = put[i] || [0, 0, 0], a = yaw + a0, v = this.at[i].set(P.x - Math.sin(a) * d, P.y + h * d, P.z - Math.cos(a) * d); Z.position.copy(v); Z.lookAt(P); Z.rotateZ(Math.sin(i * 5) * .2); this.m.setMatrixAt(i, M.compose(v, Q.copy(Z.quaternion), S.setScalar(s * d))); this.a.array[i * 2] = i * 1.7 + .3; }
    this.m.instanceMatrix.needsUpdate = true; this.m.visible = true; }
  open(f) { for (let i = 0; i < this.n; i++) this.a.array[i * 2 + 1] = f(i); this.a.needsUpdate = true; }
  tick(t) { this.u.uT.value = t; } hide() { this.m.visible = false; }
}
