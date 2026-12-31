// Один глаз на всю игру: и в небе дримкора, и в темноте кампании. Распахнут шире, чем может живой.
import * as THREE from 'three';
import { U } from './gfx.js';
// нужна fb(vec2). p: место на глазу, f: номер, op: открыт 0…1, pu: зрачок 0…1, g: куда смотрит
export const EYE = `
vec4 eyeC(vec2 p,float f,float op,float pu,vec2 g,float T){
 float k0=max(0.,1.-pow(abs(p.x)*.72,2.4)), yU=(.80*pow(k0,.60)+.06*p.x*k0)*mix(-.42,1.,op), yL=-.56*pow(k0,.72)*mix(.62,1.,op), up=p.y-yU, dn=yL-p.y, d0=max(up,dn), nz=fb(p*.9+f), nf=fb(p*4.+f*3.), nh=fb(p*11.+f);
 float fe=smoothstep(.95,.10,d0+.30*p.x*p.x-.16+(nz-.5)*.8)*smoothstep(1.9,1.2,abs(p.x));
 vec3 sk=mix(vec3(.20,.115,.125),vec3(.52,.40,.37),nz*.6+nf*.4)*(.65+.5*nh); sk*=1.-.75*smoothstep(.05,.0,abs(up-.13-.05*k0))*step(0.,up)*k0; sk*=1.-.55*smoothstep(.05,.0,abs(up-.27-.07*k0+(nf-.5)*.05))*step(0.,up)*k0; sk*=1.-.6*smoothstep(.05,.0,abs(dn-.12-(nf-.5)*.04))*step(0.,dn)*k0; sk*=1.-.45*smoothstep(.05,.0,abs(dn-.25-(nf-.5)*.06))*step(0.,dn)*k0; sk*=mix(1.,.30,smoothstep(.26,.0,d0)); sk=mix(sk,vec3(.34,.04,.035),smoothstep(.07,.015,d0)*.85);
 vec2 q=p-g; float rr=length(q), an=atan(q.y,q.x), sph=sqrt(max(0.,1.-dot(p,p)*.30));
 vec3 w=mix(vec3(.92,.86,.76),vec3(.72,.26,.22),smoothstep(.35,1.35,length(p*vec2(1.,1.25))))*(.30+.72*sph);
 float v1=1.-smoothstep(.0,.030,abs(fb(vec2(an*.9+f,rr*.42)+nf*.07)-.5)), v2=1.-smoothstep(.0,.022,abs(fb(vec2(an*2.1-f,rr*.8)+nh*.05)-.52)); w=mix(w,vec3(.50,.02,.02),clamp(v1*.85+v2*.55,0.,1.)*smoothstep(.30,.62,rr)*(.55+.45*smoothstep(.4,1.2,rr))); w=mix(w,vec3(.55,.05,.04),smoothstep(.56,.70,fb(p*1.4+f*5.))*smoothstep(.4,.8,rr)*.7);
 float R0=.31, t=rr/R0, f1=fb(vec2(an*2.6,t*.35+f)), f2=fb(vec2(an*7.3+f1*.8,t*.9)), fi=smoothstep(.28,.74,f1*.55+f2*.5); vec3 I=mix(vec3(.10,.12,.13),vec3(.74,.80,.78),fi); I=mix(I,vec3(.45,.30,.12),smoothstep(.75,.4,t)*.45); I*=1.-.92*smoothstep(.76,1.,t); w=mix(w,I,smoothstep(1.05,.95,t+(f2-.5)*.04)); float pr=mix(.20,1.02,pu); w=mix(w,vec3(.0),smoothstep(pr+.06,pr-.03,t+(f2-.5)*.08));
 w*=mix(.10,1.,smoothstep(.0,.30,-up))*mix(.45,1.,smoothstep(.0,.14,-dn));
 w+=vec3(1.5,1.45,1.4)*smoothstep(.030,.012,length((q-vec2(-.09,.11))*vec2(1.,1.3)))+vec3(.35)*smoothstep(.02,.0,abs(dn+.02))*(.3+.7*nh);
 vec3 c=sk; float a=fe; float in1=smoothstep(.012,-.012,d0)*step(.001,k0); c=mix(c,w,in1); a=max(a,in1);
 if(up>-.02&&up<.30&&k0>.12){ float l0=p.x*11.+up*p.x*7., hh=fract(sin(floor(l0)*91.7+f)*437.5), ln=(.08+.17*hh)*smoothstep(.12,.5,k0)*step(.25,hh)+.004, tt=up/ln; c=mix(c,vec3(.008),step(tt,1.)*smoothstep(.20*(1.-tt)+.05,.06*(1.-tt),abs(fract(l0)-.5-(hh-.5)*.5))*(1.-tt*tt*.8)); } c=mix(c,vec3(.010,.003,.003),smoothstep(.035,.0,abs(up))*step(.02,k0)*.95);
 // чёрное, что вытекло и засохло
 float dx=p.x*3.1+(fb(vec2(p.y*.7,f))-.5)*.7, id=floor(dx), h=fract(sin(id*41.3+f*7.7)*913.7), len=.25+1.25*h*h, tr=smoothstep(.16,.02,abs(fract(dx)-.5)-.05*nf)*step(.0,dn)*smoothstep(len,len*.55,dn)*step(.38,h)*step(abs(p.x),.95); c=mix(c,vec3(.018,.004,.004)*(1.+3.*nh),tr*.93); a=max(a,tr*.9);
 return vec4(c,clamp(a,0.,1.)); }
// взгляд: держит тебя, мелко дрожит и иногда срывается в сторону
vec2 eyeG(float f,float T){ float s=floor(T*16.), j=floor(T*.55+f*.37), h=fract(sin(j*12.9+f*78.2)*4375.5); vec2 tr=vec2(fract(sin(s*17.1+f)*917.3),fract(sin(s*31.7+f)*517.9))-.5; return tr*.022+(h>.80?vec2(h-.9,.05-h*.05)*2.4*step(fract(T*.55+f*.37),.16):vec2(0.)); }`;
// ---------- глаза в темноте: плоскости, которые светят сами ----------
let mt; const D = new THREE.Vector3();
export class Eyes {
  constructor(scene) {
    mt ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { uNoise: U.uNoise, uT: { value: 0 }, uPu: { value: 0 }, uK: { value: 0 } },
      vertexShader: 'attribute vec2 aE; varying vec2 vP; varying vec2 vE; void main(){ vP=position.xy*2.2; vE=aE; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vP; varying vec2 vE; uniform sampler2D uNoise; uniform float uT,uPu,uK; float n(vec2 p){ return textureLod(uNoise,p,0.).r; } float fb(vec2 p){ return n(p)*.62+n(p*3.+.3)*.26+n(p*7.+.7)*.12; } ${EYE}
        void main(){ float op=vE.y; if(op<.002) discard; vec4 c=eyeC(vP,vE.x,op,uPu,eyeG(vE.x,uT),uT); c.a*=smoothstep(2.1,1.3,length(vP))*smoothstep(0.,.12,op); if(c.a<.01) discard; gl_FragColor=vec4(c.rgb*uK,c.a); }` });
    const n = 26, g = new THREE.PlaneGeometry(2, 2); this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('aE', this.a); this.m = new THREE.InstancedMesh(g, mt, n); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 9; this.n = n; this.u = mt.uniforms; this.at = Array.from({ length: n }, () => new THREE.Vector3()); this.s = new Float32Array(n); scene.add(this.m);
  }
  // расставить полукругом перед игроком на расстоянии d
  set(P, yaw, d, big = 1) { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Z = new THREE.Object3D(); for (let i = 0; i < this.n; i++) { const c = i === 0, a = yaw + (c ? 0 : ((i * .618) % 1 - .5) * 2.3), h = c ? .02 : ((i * .37) % 1 - .42) * 1.5, r = d * (c ? 1 : .85 + (i * .29 % 1) * .5), s = d * (c ? .34 : .07 + (i * .53 % 1) * .13) * big; const v = this.at[i].set(P.x - Math.sin(a) * r, P.y + h * r * .55, P.z - Math.cos(a) * r); Z.position.copy(v); Z.lookAt(P); Z.rotateZ(Math.sin(i * 5) * .22); this.m.setMatrixAt(i, M.compose(v, Q.copy(Z.quaternion), S.setScalar(s))); this.a.array[i * 2] = i * 1.7 + .3; } this.m.instanceMatrix.needsUpdate = true; this.m.visible = true; }
  open(f) { for (let i = 0; i < this.n; i++) this.a.array[i * 2 + 1] = f(i); this.a.needsUpdate = true; }
  tick(t) { this.u.uT.value = t; } hide() { this.m.visible = false; }
}
