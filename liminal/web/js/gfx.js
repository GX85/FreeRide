// Рендер: запечённый направленный свет, отражения, объёмный туман, SSAO, bloom, DV-камера.
import * as THREE from 'three';
import { MOB } from './env.js';
// фонарь и лампы не взрываются вплотную к стене: у источника есть размер, а не точка
{ const C = THREE.ShaderChunk, k = 'lights_pars_begin', t = C[k], i = t.indexOf('void getSpotLightInfo'), m = 'getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay )'; if (i > 0 && t.includes(m, i)) C[k] = t.slice(0, i) + t.slice(i).replace(m, m + ' * ( lightDistance * lightDistance / ( lightDistance * lightDistance + clamp( spotLight.color.g * .02, .15, 7. ) ) )'); else console.warn('spot chunk'); }
export const QUALITY = {
  fast: { name: 'Без лагов', px: .6, msaa: 0, shadow: 256, steps: 0, ao: 0, refl: 0, far: 30, lamp: 0, lite: 1 },
  low: { name: 'Низкое', px: .6, msaa: 0, shadow: 512, steps: 6, ao: 0, refl: 0, far: 38, lamp: 0 },
  mid: { name: 'Высокое', px: .85, msaa: 2, shadow: 1024, steps: 10, ao: 6, refl: .4, far: 52, lamp: 512, pom: 8 },
  ultra: { name: 'Ультра', px: 1, msaa: 4, shadow: 2048, steps: 24, ao: 16, refl: .6, far: 75, lamp: 1024, gi: 14, pom: 16 },
  max: { name: 'Максимум', px: 1.3, msaa: 8, shadow: 4096, steps: 44, ao: 28, refl: 1, far: 105, lamp: 2048, gi: 30, vr: .75, pom: 24 },   // игровой ПК: рисует с запасом и сжимает
  real: { name: 'Реализм', px: 1.55, msaa: 8, shadow: 4096, steps: 60, ao: 40, refl: 1, far: 150, lamp: 2048, gi: 44, vr: .9, pom: 34 },   // только мощный ПК
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const U = {                       // общие для всех материалов
  uA: { value: null }, uB: { value: null }, uLM: { value: new THREE.Vector2(1, 1) }, uG: { value: new THREE.Vector4(1, 1, 1, 1) }, uCol: { value: new THREE.Color(1, 1, 1) },
  uDark: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uLine: { value: new THREE.Vector4() }, uTime: { value: 0 }, uNoise: { value: null }, uCh: { value: 3 },
  uSq: { value: new THREE.Vector4() }, uSqA: { value: 0 }, uPit: { value: new THREE.Vector4() }, uCau: { value: 0 }, uAlarm: { value: 0 }, uWaterY: { value: -.14 }, uRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uReflOn: { value: 0 }, uAmb: { value: .019 }, uDay: { value: new THREE.Vector4(0, 1, 0, 0) }, uSunC: { value: new THREE.Color() }, uSkyC: { value: new THREE.Color() }, uGndC: { value: new THREE.Color() }, uSunSh: { value: 0 }, uMad: { value: 0 }, uPom: { value: 0 }, uGrit: { value: 1 },
};
const LIGHT = /* glsl */`
uniform sampler2D uA,uB; uniform vec2 uLM; uniform vec4 uG; uniform vec3 uCol; uniform vec4 uDark[4]; uniform float uAlarm;
float darkAt(vec2 p){ float d=1.; for(int i=0;i<4;i++) d*= mix(1., smoothstep(uDark[i].z*.35,uDark[i].z,distance(p,uDark[i].xy)), uDark[i].w); return d; }
vec3 lampCol(){ return mix(uCol, vec3(1.,.05,.03), uAlarm); }`;

// объём поверхности: луч идёт вглубь по карте высот (она лежит в альфе карты нормалей), швы и сколы сдвигаются и затеняются по-настоящему
const UV = n => THREE.ShaderChunk[n].replace(/texture2D\( (map|normalMap|roughnessMap), v\w+Uv \)/g, 'textureGrad( $1, pUv, pDx, pDy )');
const POM = d => /* glsl */`vec2 pUv=vMapUv, pDx=dFdx(vMapUv), pDy=dFdy(vMapUv); float pH=1., pK=uPom>0. ? smoothstep(7.5,2.5,distance(cameraPosition,vWp)) : 0.;
 if(pK>0.){ vec3 pN=normalize(vWn), p1=dFdx(vWp), p2=dFdy(vWp), V=normalize(vWp-cameraPosition); if(dot(V,pN)>0.) pN=-pN; vec3 c1=cross(p2,pN), c2=cross(pN,p1); float dt=dot(p1,c1);
  if(abs(dt)>1e-12){ vec3 T=V-pN*dot(V,pN); T/=max(.22,-dot(V,pN)); vec2 full=vec2(dot(T,c1*pDx.x+c2*pDy.x),dot(T,c1*pDx.y+c2*pDy.y))/dt*${d.toFixed(4)}*pK;
   vec2 tz=vec2(textureSize(normalMap,0)); float lod=max(0.,.5*log2(max(dot(pDx*tz,pDx*tz),dot(pDy*tz,pDy*tz)))-1.), n=ceil(mix(uPom,uPom*.4,abs(dot(V,pN)))), s=1./n, z=0., a=0., b=0.; vec2 u=vMapUv; for(int i=0;i<40;i++){ a=2.-textureLod(normalMap,u,lod).a*2.; if(z>=a||float(i)>n) break; b=a-z; z+=s; u+=full*s; }
   float over=z-a, w=over/max(1e-4,over+b); pUv=u-full*s*clamp(w,0.,1.); pH=textureLod(normalMap,pUv,lod).a*2.-1.; } }
`;
// жизнь поверхности: v ломает повтор рисунка, p лужи, s разводы на глянце, d грязь в углах, брызги у пола и потёки
const n2 = v => (v || 0).toFixed(3), RICH = r => /* glsl */`
 float pud=0., damp=0.; { float gr=uGrit, flo=step(.5,wN0.y), wal=step(abs(wN0.y),.5);
 ${r.v ? `float lb=dot(texture2D(map,mat2(.8,.6,-.6,.8)*vMapUv*.29+.37).rgb,vec3(.333)), la=dot(textureLod(map,vMapUv,11.).rgb,vec3(.333)); diffuseColor.rgb*=mix(1.,clamp(lb/max(la,.02),.42,1.7),${n2(r.v)}*gr);` : ''}
 ${r.d ? `float opn=texture2D(uB,(vWp.xz+wN0.xz*.3)/uLM).a, cor=(1.-smoothstep(.12,.72,opn))*flo; float fi2=texture2D(uNoise,mp*.62+.13).g; float spl=wal*smoothstep(.12+.75*fi2*fi2,0.,vWp.y); float stx=texture2D(uNoise,vec2(mp.x*.42,mp.y*.021+.2)).g, stk=wal*smoothstep(.52,.72,stx)*smoothstep(.25,1.1,vWp.y+(mg-.5)*2.); float dirt=clamp(max(max(cor*(.35+fi2),spl*.95),stk*.75),0.,1.)*${n2(r.d)}*gr; diffuseColor.rgb*=mix(vec3(1.),vec3(.36,.31,.24),dirt); grime=max(grime,dirt*.8);` : ''}
 ${r.p ? `if(flo>.5){ float pn=mc+(mg-.5)*.22${r.pom ? '+(1.-pH)*.07*pK' : ''}, th=${(.6 - r.p * .045).toFixed(3)}; damp=smoothstep(th-.055,th,pn)*gr; pud=smoothstep(th,th+.012,pn)*gr*step(-.03,vWp.y); diffuseColor.rgb*=1.-.5*damp; wet=max(wet,pud*1.17); }` : ''} }`;
export function patch(mat, o = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.uniforms.uPT = mat.userData.uPT ||= { value: new THREE.Vector4(o.gloss || 0, o.wall ? 1 : 0, o.floor ? 1 : 0, o.macro ?? 1) };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vWp; varying vec3 vWn; uniform vec4 uSq; uniform float uSqA;${o.wall ? ' varying float vUm;' : ''}`)
      .replace('#include <project_vertex>', `${o.wall ? 'vUm = uv.x; ' : ''}vec4 wp4 = vec4(transformed,1.);
#ifdef USE_INSTANCING
 wp4 = instanceMatrix*wp4; vWn = mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal;
#else
 vWn = mat3(modelMatrix)*objectNormal;
#endif
 wp4 = modelMatrix*wp4; ${o.wall ? 'float sq = uSqA*(1.-smoothstep(uSq.w*.5,uSq.w,distance(wp4.xz,uSq.xz)))*(.75+.25*sin(wp4.y*7.+wp4.x*3.+wp4.z*3.)); wp4.xyz += normalize(vWn)*sq;' : ''}
 vWp = wp4.xyz; vec4 mvPosition = viewMatrix*wp4; gl_Position = projectionMatrix*mvPosition;`)
      .replace('#include <worldpos_vertex>', `#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
 vec4 worldPosition = vec4(vWp,1.);
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWp; varying vec3 vWn;${o.wall ? ' varying float vUm;' : ''} ${LIGHT} uniform vec4 uLine,uPT,uPit; uniform float uTime,uCh,uCau,uReflOn,uAmb,uWaterY; uniform sampler2D uNoise,uRefl; uniform mat4 uReflM; uniform vec4 uDay; uniform vec3 uSunC,uSkyC,uGndC; uniform float uSunSh,uMad,uPom,uGrit;
float cau(vec2 p){ float t=uTime*.55; vec2 q=p*.9; float c=0.; for(int i=0;i<3;i++){ q+=vec2(sin(q.y*1.7+t),cos(q.x*1.5-t*1.1))*.55; c+=abs(sin(q.x+t*.7)*cos(q.y-t*.6)); } return pow(max(0.,1.15-c*.75),5.)*1.6; }
vec3 shaft(vec3 ro, vec3 rd, vec2 c, float r){ // пол исчез, внизу одинаковые этажи
 vec3 inv=1./rd; float tx=((rd.x>0.?c.x+r:c.x-r)-ro.x)*inv.x, tz=((rd.z>0.?c.y+r:c.y-r)-ro.z)*inv.z; float t=min(tx,tz); vec3 p=ro+rd*t; float d=-p.y; float fl=fract(d/3.); float n=floor(d/3.); float strip=smoothstep(.1,.06,abs(fl-.18)); float u=tx<tz?p.z:p.x; float door=step(.35,fract(u*.55))*step(fract(u*.55),.65)*step(.32,fl)*step(fl,.96); vec3 col=vec3(.09,.085,.07)*(1.-door*.75)+vec3(1.,.72,.4)*strip*1.6; return col*exp(-d*.085)*step(.04,abs(fract(u*.55)-.02)); }`)
      .replace('#include <map_fragment>', `${o.pom ? POM(o.pom) + UV('map_fragment') : '#include <map_fragment>'}
${o.pom ? ' diffuseColor.rgb*=mix(1.,.5+.56*smoothstep(0.,.75,pH),pK);\n' : ''} vec3 wN0 = normalize(vWn); vec2 mp = abs(wN0.y)>.5? vWp.xz : vec2(${o.wall ? 'vUm' : 'dot(vWp.xz,vec2(-wN0.z,wN0.x))'},vWp.y);
 float mc = texture2D(uNoise,mp*.043).r, mg = texture2D(uNoise,mp*.11+.3).g;
 diffuseColor.rgb *= mix(1., .7+mc*.6, uPT.w);
 float grime = uPT.w*smoothstep(.45,.78,mg)*(abs(wN0.y)>.5?.35:.25+.4*smoothstep(1.,0.,vWp.y)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.42,.36,.27), grime);
 if(uMad>.02 && uPT.w>0.){ float vn=abs(texture2D(uNoise,mp*.085+vec2(0.,uTime*.0035)).r-.5)*2., v2=abs(texture2D(uNoise,mp*.23+.41).g-.5)*2., br=.5+.5*sin(uTime*1.1+mc*9.), rt=smoothstep(.16*uMad+.03*br*uMad,.0,vn*.8+v2*.2), st=smoothstep(1.-uMad*.75,1.,mg+.22*(1.-clamp(vWp.y/2.6,0.,1.))); diffuseColor.rgb*=mix(vec3(1.),vec3(.1,.035,.03),max(rt*.95,st*.7)*smoothstep(0.,.25,uMad)); }
 float nd = ${o.skin || o.steel || mat.userData.held ? '0.' : 'smoothstep(6.5,1.2,distance(cameraPosition,vWp))'}; vec2 dgr=vec2(0.);
 if(nd>0.){ vec2 q=mp*1.35; vec4 t0=texture2D(uNoise,q); float hx=texture2D(uNoise,q+vec2(.0022,0.)).b, hy=texture2D(uNoise,q+vec2(0.,.0022)).b, fi=texture2D(uNoise,mp*4.7+.37).b; dgr=vec2(t0.b-hx,t0.b-hy)*nd; diffuseColor.rgb*=1.+((t0.b-.5)*.75+(fi-.5)*.55)*nd*.8*${(o.det ?? (o.macro === 0 ? 0 : 1)).toFixed(2)}; dgr*=${(o.det ?? (o.macro === 0 ? 0 : 1)).toFixed(2)}; diffuseColor.rgb*=1.-nd*.35*smoothstep(.035,.0,abs(texture2D(uNoise,mp*.31+.6).g-.52))*uPT.w; }
 ${o.steel ? 'float br=texture2D(uNoise,vec2(mp.x*3.1,mp.y*.03)).b*.6+texture2D(uNoise,vec2(mp.x*.9,mp.y*.015)).r*.4; diffuseColor.rgb*=.72+br*.5; diffuseColor.rgb*=1.-.45*smoothstep(.35,0.,vWp.y)*mc; float ru=smoothstep(.5,.66,texture2D(uNoise,vec2(mp.x*.8,mp.y*.22)).g+.16*smoothstep(1.1,0.,vWp.y)), sc=smoothstep(.02,.0,abs(texture2D(uNoise,vec2(mp.x*.5+mp.y*.9,mp.y*.12)).g-.5)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.085,.055)*(.5+mc),ru*.34*uGrit); diffuseColor.rgb*=1.+sc*.22; grime=max(grime,ru*.45*uGrit); ' : ''}float wet = 0.; if(uCau>0.) wet = smoothstep(.62,.5,mc)*step(.5,wN0.y);${o.rich ? RICH({ ...o.rich, pom: o.pom }) : ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${mat.userData.held ? '\n reflectedLight.directDiffuse /= 1.+reflectedLight.directDiffuse*22.; reflectedLight.directSpecular /= 1.+reflectedLight.directSpecular*14.;' + (mat.userData.held === 2 ? ' reflectedLight.directSpecular*=.4; reflectedLight.indirectSpecular*=.5;' : '') : '\n { vec3 iE=reflectedLight.directDiffuse/max(material.diffuseColor,vec3(.004)); float iM=max(iE.r,max(iE.g,iE.b)); reflectedLight.directDiffuse/=1.+max(iM-.4,0.)*' + (o.steel ? '2.6' : '.7') + '; } reflectedLight.directSpecular /= 1.+reflectedLight.directSpecular*.8;'}`)
      .replace('#include <normal_fragment_maps>', `${o.pom ? UV('normal_fragment_maps') : '#include <normal_fragment_maps>'}
 if(nd>0.){ vec3 Tn=abs(wN0.y)>.5?vec3(1.,0.,0.):vec3(-wN0.z,0.,wN0.x), Bn=abs(wN0.y)>.5?vec3(0.,0.,1.):vec3(0.,1.,0.); normal=normalize(normal+(viewMatrix*vec4((Tn*dgr.x+Bn*dgr.y)*.75,0.)).xyz); }
${o.rich?.p ? ` if(pud>.001){ vec2 rp2=vWp.xz*2.1, rc=floor(rp2); float rh=fract(sin(dot(rc,vec2(12.98,78.23)))*43758.5), rt2=fract(uTime*.55+rh*7.); vec2 rd2=fract(rp2)-.5-(vec2(rh,fract(rh*57.))-.5)*.5; float rl=length(rd2), wv=step(.72,rh)*sin((rl-rt2*.55)*70.)*smoothstep(.1,0.,abs(rl-rt2*.55))*(1.-rt2); vec2 rg2=rl>.001?rd2/rl*wv*.16:vec2(0.); vec2 rn=vec2(texture2D(uNoise,vWp.xz*.23+uTime*.006).r,texture2D(uNoise,vWp.xz*.23+.5-uTime*.005).r)-.5; vec3 fl3=normalize((viewMatrix*vec4(normalize(vec3(rn.x*.05+rg2.x,1.,rn.y*.05+rg2.y)),0.)).xyz); normal=normalize(mix(normal,fl3,pud*.96)); }` : ''}
 { vec3 dn=fwidth(normal); roughnessFactor=min(1.,sqrt(roughnessFactor*roughnessFactor+min(.5,dot(dn,dn)*1.4))); }`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>${mat.userData.held === 2 ? /* рукоять: тёмный бакелит с потёртостями; металл: затёртые грани */ `
 { float nm=smoothstep(.75,.35,metalnessFactor), wr=texture2D(uNoise,vMapUv*2.3).r, lu=dot(diffuseColor.rgb,vec3(.333)); diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.3,.32,.36)*(.55+wr*.9),vec3(.23,.1,.05)*(.35+lu*1.5)*(.6+wr*.8),nm); roughnessFactor=mix(roughnessFactor*(.62+wr*.5),.34+wr*.3,nm); float eg=smoothstep(.12,.6,length(fwidth(normalize(vNormal)))*3.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.4,.37),eg*(1.-nm)*.7); roughnessFactor=mix(roughnessFactor,.28,eg*(1.-nm)); }` : ''}`)
      .replace('#include <roughnessmap_fragment>', `${o.pom ? UV('roughnessmap_fragment') : '#include <roughnessmap_fragment>'}${o.arm ? '\n float pAo=1.;\n#ifdef USE_ROUGHNESSMAP\n pAo=mix(1.,texelRoughness.r,.85); diffuseColor.rgb*=mix(1.,texelRoughness.r,.55);\n#endif' : ''}
 ${o.rich?.s ? `{ float sm=texture2D(uNoise,mp*.55+.7).r, s2=texture2D(uNoise,vec2(mp.x*.19+mp.y*.31,mp.y*1.7)).b; roughnessFactor*=1.+((sm-.5)*3.2+(s2-.5)*.6+.25)*${n2(o.rich.s)}*uGrit; }` : ''}
 roughnessFactor = clamp(mix((roughnessFactor+grime*.25)${o.rich?.p ? '*(1.-.35*damp)' : ''}, .05, min(1.,wet*.85)), .04, 1.);`)
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
 { vec3 wN = inverseTransformDirection(normal, viewMatrix); vec3 gN=normalize(vWn);
   vec2 lp = vWp.xz + gN.xz*.3; vec2 luv = lp/uLM; vec4 A=texture2D(uA,luv), B=texture2D(uB,luv); float od=0.; if(uDay.w>0.){ od=clamp((B.a-1.2)*3.,0.,1.); if(vWp.y>2.85||luv.x<0.||luv.y<0.||luv.x>1.||luv.y>1.) od=1.; B.a=mix(B.a,1.,od); } float dk=darkAt(lp); float al=uAlarm*(.55+.45*sin(uTime*3.2));
   float tot = dot(A,uG)*dk; float room = clamp(A.a/(dot(A,vec4(1.))+1e-3),0.,1.); vec3 lc = mix(lampCol(), vec3(1.,.72,.42), room*(1.-uAlarm)); tot = mix(tot, dot(A,vec4(1.))*al, uAlarm);
   float up = clamp((uCh-vWp.y)/1.1, .06, 1.); vec2 dxz = clamp(B.rg,-1.,1.); vec3 L = normalize(vec3(dxz.x, max(.12,sqrt(max(0.,1.-dot(dxz,dxz))))*up, dxz.y));
   IncidentLight bl; bl.color = lc*tot*1.95; bl.direction = (viewMatrix*vec4(L,0.)).xyz; bl.visible=true; RE_Direct(bl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
   float ao = mix(1., smoothstep(.1,.95,B.a), abs(gN.y)>.5?.65:.0) * (abs(gN.y)<.5 ? .55+.45*smoothstep(0.,.35,vWp.y)*smoothstep(uCh+.02,uCh-.4,vWp.y) : 1.);
   float gm = mix(uG.x, al, uAlarm); reflectedLight.indirectDiffuse += BRDF_Lambert(material.diffuseColor)*( mix(lc,vec3(dot(lc,vec3(.33))),.25)*(B.b*gm*dk*.62+tot*.13) + uAmb )*ao*(.8+.2*wN.y)${o.arm ? '*pAo' : ''};
   { vec3 vW=normalize(cameraPosition-vWp), R=reflect(-vW,wN); vec2 ru=(lp+R.xz*1.6)/uLM; vec4 A2=texture2D(uA,ru); float e2=min((dot(A2,uG)*.55+texture2D(uB,ru).b*gm)*dk,(dot(A,uG)*.55+B.b*gm)*dk*1.8+.012); float sky=mix(.16,1.,smoothstep(-.35,.75,R.y)); float nv=saturate(dot(wN,vW)); float rg=material.roughness;
     vec4 rr=rg*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float a4=min(rr.x*rr.x,exp2(-9.28*nv))*rr.x+rr.y; vec2 ab=vec2(-1.04,1.04)*a4+rr.zw; vec3 f0=mix(vec3(.04),diffuseColor.rgb,metalnessFactor); reflectedLight.indirectSpecular += (f0*ab.x+ab.y)*lc*e2*sky*mix(1.1,.38,rg)*ao${o.rich?.p ? '*(1.-pud*(uReflOn>0.?.9:.35))' : ''}; ${o.skin ? 'reflectedLight.indirectDiffuse += material.diffuseColor*' + (o.skin === 2 ? 'vec3(.085,.08,.09)' : 'vec3(.24,.075,.045)') + '*(tot+e2)*.4*(1.-nv*.5);' : ''} }
   if(od>0.){ float sh=1.;
#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 1
    if(uSunSh>.5 && receiveShadow) sh=getShadow(spotShadowMap[1], spotLightShadows[1].shadowMapSize, spotLightShadows[1].shadowIntensity, spotLightShadows[1].shadowBias, spotLightShadows[1].shadowRadius, vSpotLightCoord[1]);
#endif
    float dy=od*(.02+.98*uG.x)*dk; vec3 rc=mix(vec3(1.),vec3(1.2,.08,.05),uAlarm*.9); IncidentLight sl; sl.color=uSunC*rc*sh*dy*2.4; sl.direction=normalize((viewMatrix*vec4(uDay.xyz,0.)).xyz); sl.visible=true; RE_Direct(sl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
    reflectedLight.indirectDiffuse += material.diffuseColor*mix(uGndC,uSkyC,wN.y*.5+.5)*rc*dy*.98*(${o.wall ? '.5+.5*smoothstep(0.,.5,vWp.y)' : '1.'}); float fr=pow(1.-saturate(dot(wN,normalize(cameraPosition-vWp))),5.); reflectedLight.indirectSpecular += uSkyC*rc*dy*(.04+.5*fr)*(1.-material.roughness); }
   ${o.nocau ? '' : 'if(uCau>0.){ float c = cau(gN.y<-.5? vWp.xz*.8 : (abs(gN.y)<.5? vec2(dot(vWp.xz,vec2(1.)),vWp.y*1.4) : vWp.xz)); reflectedLight.directDiffuse += material.diffuseColor*vec3(.45,.95,.9)*c*(B.b*gm*dk+tot*.35)*uCau*(vWp.y<uWaterY?1.1:(gN.y<-.5?.34:.16)); }'} }`)
      .replace('#include <opaque_fragment>', `
 float pX=${o.rich?.p ? 'max(uPT.x,pud*1.25)' : 'uPT.x'}; if(pX>0. && uReflOn>0. && vWn.y>.5 && vWp.y>-.05 && vWp.y<.05){ vec4 rp = uReflM*vec4(vWp,1.); vec3 wn2=inverseTransformDirection(normal,viewMatrix); vec2 ruv=rp.xy/rp.w+wn2.xz*.045; float lod=1.+roughnessFactor*4.5; vec3 rc=textureLod(uRefl,ruv,lod).rgb; float f=.04+.96*pow(1.-saturate(dot(normalize(vViewPosition),normal)),5.); outgoingLight += rc*f*pX*(1.-roughnessFactor*.75); }
 if(uPT.z>.5 && uPit.w>.01){ vec2 q=abs(vWp.xz-uPit.xy); if(max(q.x,q.y)<uPit.z){ vec3 sc=shaft(vec3(vWp.x,0.,vWp.z), normalize(vWp-cameraPosition), uPit.xy, uPit.z); vec2 gr=abs(fract(vWp.xz*7.)-.5); float bar=step(.41,max(gr.x,gr.y)); outgoingLight = mix(outgoingLight, mix(sc, vec3(.05,.045,.04), bar*.85), uPit.w); } }
 { float od = max(max(uLine.x-vWp.x, vWp.x-uLine.z), max(uLine.y-vWp.z, vWp.z-uLine.w)); if(od>-4.5){ vec2 g=abs(fract(mp*1.)-.5); float ln=smoothstep(.485,.497,max(g.x,g.y)); vec2 g2=abs(fract(mp*.1666)-.5); ln=max(ln*.35,smoothstep(.494,.499,max(g2.x,g2.y))); float k=smoothstep(-4.5,-.2,od+(mc-.5)*3.); outgoingLight = mix(outgoingLight, vec3(.012,.013,.014)+vec3(.2,.24,.26)*ln*exp(-max(od,0.)*.12), k); } }
 if(any(isnan(outgoingLight))||any(isinf(outgoingLight))) outgoingLight=vec3(0.); outgoingLight=clamp(outgoingLight,0.,40.);
 #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => JSON.stringify(o) + (mat.userData.held || ''); return mat;
}
export function lampMaterial() {         // светящиеся трубки, яркость та же, что в карте света
  return new THREE.ShaderMaterial({ uniforms: { ...U, uE: { value: 20 } }, vertexShader: `attribute float aG; varying float vG; varying vec3 vW; varying vec2 vU; void main(){ vG=aG; vU=uv; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying float vG; varying vec3 vW; varying vec2 vU; uniform float uE; ${LIGHT} uniform float uTime; void main(){ float on = vG<-.5?0.: vG<.5?uG.x : vG<1.5?uG.y : vG<2.5?uG.z : uG.w; on = mix(on, vG<-.5?0.:.55+.45*sin(uTime*3.2), uAlarm); on*=darkAt(vW.xz); vec3 c = vG>2.5? vec3(1.,.74,.45):lampCol(); gl_FragColor=vec4(mix(vec3(.05,.052,.05), c*uE, clamp(on,0.,1.4)),1.); }` });
}
export function waterMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { ...U, uDeep: { value: new THREE.Color(.05, .19, .18) }, uFlash: { value: new THREE.Vector4() } }, transparent: true, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW; ${LIGHT} uniform sampler2D uNoise,uRefl; uniform mat4 uReflM; uniform float uTime,uReflOn; uniform vec3 uDeep; uniform vec4 uFlash;
    float h(vec2 p){ return texture2D(uNoise,p*.09+uTime*.012).r+texture2D(uNoise,p*.21-uTime*.017).g*.5; }
    void main(){ vec2 e=vec2(.05,0.); float c=h(vW.xz); vec3 n=normalize(vec3(c-h(vW.xz+e.xy),.05*2.2,c-h(vW.xz+e.yx))); vec3 v=normalize(cameraPosition-vW); float f=.03+.97*pow(1.-clamp(abs(dot(n,v)),0.,1.),5.);
     vec4 rp=uReflM*vec4(vW,1.); vec3 r = uReflOn>0.? textureLod(uRefl, rp.xy/rp.w+n.xz*.09, 1.).rgb : uDeep*.4; vec2 luv=vW.xz/uLM; vec4 A=texture2D(uA,luv),B=texture2D(uB,luv); float dk=darkAt(vW.xz); float t=(dot(A,uG)*.5+B.b*uG.x)*dk; t=mix(t,B.b*(.5+.5*sin(uTime*3.2)),uAlarm); t/=1.+max(0.,t-.35)*1.6; t*=.8+.45*c;
     vec3 body=uDeep*lampCol()*t*.9; vec3 L=normalize(vec3(B.r,.7,B.g)); float sp=pow(max(dot(n,normalize(L+v)),0.),240.)*t*3.; gl_FragColor=vec4(mix(body,r,f)+lampCol()*sp, mix(.42,.97,f)); }` });
}

// Пыль: висит вокруг камеры, видна в луче фонаря и под лампами
function dust(n = 900) {
  const p = new Float32Array(n * 3), k = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * 9; p[i * 3 + 1] = Math.random() * 3; p[i * 3 + 2] = Math.random() * 9; k[i] = Math.random(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aK', new THREE.BufferAttribute(k, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uSp2: { value: V(0, 0, 0) }, uSd2: { value: V(0, 0, 1) }, uSpP2: { value: new THREE.Vector4() }, uPx: { value: 700 } }, vertexShader: `attribute float aK; varying vec3 vC; ${LIGHT} uniform float uTime,uPx; uniform vec3 uSp2,uSd2; uniform vec4 uSpP2; void main(){ vec3 b=vec3(9.,3.,9.); vec3 q=position+vec3(sin(uTime*.13+aK*40.)*.5,-uTime*.018*(aK+.3)+sin(uTime*.21+aK*17.)*.12,cos(uTime*.11+aK*23.)*.5); vec3 w=mod(q-cameraPosition+b*.5,b)-b*.5+cameraPosition; vec4 e=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*e; float d=-e.z; gl_PointSize=clamp(uPx*(.0016+.0022*aK*aK)/max(d,.2),1.,9.); vec3 r=w-uSp2; float l=length(r); float c=smoothstep(uSpP2.y,uSpP2.z,dot(r/l,uSd2)); vec4 A=texture2D(uA,w.xz/uLM); vC=(vec3(1.,.86,.66)*uSpP2.x*c*.075/(1.+l*l*.5)+lampCol()*dot(A,uG)*darkAt(w.xz)*.03)*smoothstep(4.5,3.,d)*smoothstep(.25,.7,d); }`, fragmentShader: 'varying vec3 vC; void main(){ float a=smoothstep(.5,.1,length(gl_PointCoord-.5)); gl_FragColor=vec4(vC*a,1.); }' })); m.frustumCulled = false; m.renderOrder = 6; return m;
}

// ---------- постобработка ----------
const FS = `varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader: `varying vec2 vU; ${frag}`, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
const T = v => ({ value: v });
const HAND = `float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`;

export class Gfx {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false;
    { const c = r.getContext(), e = c.getExtension('WEBGL_debug_renderer_info'); this.gpu = String(c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER)).replace(/^ANGLE \([^,]*, */, '').replace(/ *\(0x.*| Direct3D.*|, .*$/g, '').slice(0, 60); }
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0, 0, 0); this.cam = new THREE.PerspectiveCamera(86, 1, .07, 90); this.scene.add(this.cam);
    const s = this.spot = new THREE.SpotLight(0xffe2b8, 60, 34, .64, .4, 1.7); s.castShadow = true; s.shadow.camera.near = .25; s.shadow.camera.far = 26; s.shadow.bias = -.0006; s.shadow.normalBias = .025; s.shadow.radius = 3; s.map = this.cookie(); this.scene.add(s, s.target);
    const l = this.lamp = new THREE.SpotLight(0xffffff, 0, 13, 1.12, .9, 1.4); l.castShadow = true; l.shadow.camera.near = .15; l.shadow.camera.far = 13; l.shadow.bias = -.0012; l.shadow.normalBias = .03; l.shadow.radius = 5; l.shadow.autoUpdate = false; this.scene.add(l, l.target); s.shadow.autoUpdate = false; this.scene.add(this.dust = dust());
    this.bounce = new THREE.PointLight(0xffd9a8, 0, 7, 1.8); this.pop = new THREE.PointLight(0xffc890, 0, 14, 1.6); this.tv = new THREE.PointLight(0x9fb6c8, 0, 9, 1.7); this.scene.add(this.bounce, this.pop, this.tv);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.qs = new THREE.Scene(); this.qs.add(this.quad);
    this.scale = 1; this.exp = 1; this.warm = 0;
    const cm = { uD: T(null), uIP: T(new THREE.Matrix4()), uIV: T(new THREE.Matrix4()) };
    this.vol = pass(`${HAND} ${LIGHT} uniform sampler2D uD,uNoise; uniform mat4 uIP,uIV; uniform vec3 uCam,uSp,uSd; uniform vec4 uSpP; uniform float uTime,uFog,uCh,uF,uMax; uniform vec2 uRes;
      vec3 vp(vec2 u){ float d=texture2D(uD,u).x; vec4 p=uIP*vec4(vec3(u,d)*2.-1.,1.); return p.xyz/p.w; }
      void main(){ vec3 P=vp(vU); float j=ign(gl_FragCoord.xy+uF*5.588); vec3 W=(uIV*vec4(P,1.)).xyz; vec3 rd=W-uCam; float L=length(rd); rd/=L; float m=min(L,uMax); float st=m/float(STEPS); vec3 s=vec3(0.); float tr=1.;
       for(int i=0;i<STEPS;i++){ float t=(float(i)+j)*st; vec3 p=uCam+rd*t; vec2 luv=p.xz/uLM; vec4 A=texture2D(uA,luv); float bi=texture2D(uB,luv).b; float dk=darkAt(p.xz); float n=.55+.9*texture2D(uNoise,p.xz*.05+vec2(uTime*.006,p.y*.07-uTime*.004)).r; float den=uFog*n; float g=mix(uG.x,.55+.45*sin(uTime*3.2),uAlarm);
        float tot=mix(dot(A,uG),dot(A,vec4(1.))*g,uAlarm)*dk; vec3 li=lampCol()*(tot*(.25+.75*smoothstep(0.,uCh,p.y))+bi*g*dk*.7)*.36;
        vec3 q=p-uSp; float ql=length(q); float ca=dot(q/ql,uSd); float dn=texture2D(uNoise,p.xz*.21+vec2(p.y*.17+uTime*.011,-uTime*.007)).g; li+=vec3(1.,.88,.7)*uSpP.x*smoothstep(uSpP.y-.03,uSpP.z+.02,ca)*smoothstep(.8,4.5,ql)*(.03+.3*smoothstep(.42,.86,dn))*.42/(1.+ql*ql*.22); s+=tr*li*den*st; tr*=exp(-den*st*.6); }
       #if AO>0
       vec3 N=normalize(cross(dFdx(P),dFdy(P))); float o=0.; float a0=j*6.283; for(int i=0;i<AO;i++){ float f=(float(i)+.5)/float(AO); float a=a0+f*17.; vec2 of=vec2(cos(a),sin(a))*f*.42/max(-P.z,.4)*vec2(uRes.y/uRes.x,1.); vec3 d=vp(vU+of)-P; float l=length(d); o+=max(0.,dot(N,d/l)-.06)*smoothstep(.8,.1,l); } float ao=clamp(1.-o/float(AO)*2.3,0.,1.);
       #else
       float ao=1.;
       #endif
       gl_FragColor=vec4(s,ao); }`, { ...U, ...cm, uCam: T(V()), uSp: T(V()), uSd: T(V()), uSpP: T(new THREE.Vector4()), uFog: T(.03), uF: T(0), uMax: T(45), uRes: T(new THREE.Vector2()) });
    this.vol.defines = { STEPS: 18, AO: 12 };
    // отражённый свет: яркое пятно на стене подсвечивает то, что рядом, своим цветом
    this.gip = pass(`${HAND} uniform sampler2D uD,uS; uniform mat4 uIP; uniform vec2 uRes; uniform float uF; vec3 vp(vec2 u){ vec4 p=uIP*vec4(vec3(u,texture2D(uD,u).x)*2.-1.,1.); return p.xyz/p.w; }
      void main(){ vec3 P=vp(vU), a=dFdx(P), b=dFdy(P), N=normalize(cross(a,b)), s=vec3(0.); float j=ign(gl_FragCoord.xy+uF*5.588), R=min(.55,2.4/max(-P.z,.5)); if(-P.z<60.) for(int i=0;i<GI;i++){ float f=(float(i)+j)/float(GI), q=j*6.283+float(i)*2.39996; vec2 u=vU+vec2(cos(q),sin(q))*(.02+f*R)*vec2(uRes.y/uRes.x,1.); if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) continue; vec3 d=vp(u)-P; float l=dot(d,d); s+=min(texture2D(uS,u).rgb,vec3(3.))*max(0.,dot(N,d)/sqrt(l+1e-4)-.03)*f/(1.+l*.55); } gl_FragColor=vec4(s/float(GI),1.); }`, { uD: cm.uD, uS: T(null), uIP: cm.uIP, uRes: this.vol.uniforms.uRes, uF: this.vol.uniforms.uF }); this.gip.defines = { GI: 14 };
    this.comp = pass(`${HAND} uniform sampler2D uS,uV,uD,uGi; uniform float uGiK; uniform vec2 uRes; uniform mat4 uIP; uniform float uFog,uFar,uUnder; uniform vec4 uHaze; float z(vec2 u){ vec4 p=uIP*vec4(vec3(u,texture2D(uD,u).x)*2.-1.,1.); return -p.z/p.w; }
      void main(){ vec3 c=texture2D(uS,vU).rgb; if(any(isnan(c))||any(isinf(c))) c=vec3(0.); c=min(c,vec3(40.)); float d=z(vU); vec4 v=vec4(0.); float w=0.; vec2 px=2./uRes; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ vec2 u=vU+vec2(i,j)*px; float k=1./(.05+abs(z(u)-d)/max(d,.2)); v+=texture2D(uV,u)*k; w+=k; } v/=w; if(uGiK>0.){ vec3 gs=vec3(0.); float gw=0.; for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++){ vec2 u=vU+vec2(i,j)*px*1.6; float k=1./(.04+abs(z(u)-d)/max(d,.2)); gs+=texture2D(uGi,u).rgb*k; gw+=k; } c+=gs/gw*c/(max(c.r,max(c.g,c.b))+.05)*uGiK; } float t=exp(-d*uFog*.62)*smoothstep(uFar,uFar*.6,d); if(uHaze.a>0.){ float raw=texture2D(uD,vU).x, k=raw>=.999999?0.:1.-exp(-pow(d*uHaze.a,1.35)); c=mix(c*(raw>=.999999?1.:v.a),uHaze.rgb,k)+v.rgb; } else c=c*v.a*t+v.rgb; c=mix(c,c*vec3(.18,.5,.46)+vec3(.0,.012,.012),uUnder); gl_FragColor=vec4(c,1.); }`, { uS: T(null), uV: T(null), uGi: T(null), uGiK: T(0), uD: cm.uD, uIP: cm.uIP, uRes: this.vol.uniforms.uRes, uFog: this.vol.uniforms.uFog, uFar: T(70), uUnder: T(0), uHaze: T(new THREE.Vector4()) });
    this.down = pass(`uniform sampler2D uS; uniform vec2 uP; uniform float uK; void main(){ vec3 a=vec3(0.); float w=0.; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ vec3 c=texture2D(uS,vU+vec2(i,j)*uP).rgb; float k=(i==0?2.:1.)*(j==0?2.:1.); if(uK>0.) k/=1.+dot(c,vec3(.3)); a+=c*k; w+=k; } a/=w; if(uK>0.){ float l=max(a.r,max(a.g,a.b)); a*=smoothstep(uK*.5,uK*2.,l); } gl_FragColor=vec4(a,1.); }`, { uS: T(null), uP: T(new THREE.Vector2()), uK: T(0) });
    this.up = pass(`uniform sampler2D uS; uniform vec2 uP; void main(){ vec3 a=texture2D(uS,vU).rgb*4.; a+=(texture2D(uS,vU+uP*vec2(1,0)).rgb+texture2D(uS,vU-uP*vec2(1,0)).rgb+texture2D(uS,vU+uP*vec2(0,1)).rgb+texture2D(uS,vU-uP*vec2(0,1)).rgb)*2.; a+=texture2D(uS,vU+uP).rgb+texture2D(uS,vU-uP).rgb+texture2D(uS,vU+uP*vec2(1,-1)).rgb+texture2D(uS,vU+uP*vec2(-1,1)).rgb; gl_FragColor=vec4(a/16.,1.); }`, { uS: T(null), uP: T(new THREE.Vector2()) }); this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.fin = pass(`uniform sampler2D uS,uB,uOld; uniform vec2 uRes; uniform float uT,uExp,uFish,uFov,uCA,uGr,uDrop,uBand,uSatu,uFlashW,uHit,uNight,uDream,uMad,uBeat,uSoft,uTv,uSig,uRoll,uLost; uniform vec4 uWarp; uniform vec3 uTint;
      float hs(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y); }
      vec3 aces(vec3 x){ mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777); mat3 b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
      void main(){ float As=uRes.x/uRes.y; float n=sqrt(As*As+1.);
       // стекло кинескопа выпуклое: кадр гнётся, углы скруглены. Потом то, что портит антенна: срыв кадра, рваные строки, дрожь
       vec2 tb=vU*2.-1.; tb*=1.+tb.yx*tb.yx*vec2(.035,.055)*uTv; vec2 sc=tb*.5+.5, tq=abs(tb)-vec2(1.)+.09; float bez=uTv>0.?1.-smoothstep(-.012,.004,length(max(tq,0.))+min(max(tq.x,tq.y),0.)-.09):1.; float bar=0.;
       if(uTv>0.){ float y0=sc.y; sc.y=fract(sc.y+uRoll); if(uRoll>0.) bar=smoothstep(.045,.03,min(sc.y,1.-sc.y));
        float ln=floor(sc.y*240.), q=floor(uT*24.); sc.x+=(hs(vec2(ln,q))-.5)*(.0009*uTv+.006*uSig); sc.x+=sin(sc.y*5.+uT*1.7)*.0012*uSig;
        float bd=ns(vec2(sc.y*7.+uT*2.3,floor(uT*9.))); sc.x+=(bd-.5)*smoothstep(.62,.8,bd)*uSig*.26; float hd=smoothstep(.045,.0,y0); sc.x+=hd*hd*(.035+.05*uSig)*uTv*(.7+.3*sin(uT*31.)); }
       vec2 p=(sc*2.-1.)*vec2(As,1.)/n; float r=max(length(p),1e-5); float td=tan(uFov*.5)*n; float th=atan(td); float rs=mix(r,tan(r*th)/td,uFish); vec2 q=p*(rs/r)*n/vec2(As,1.); vec2 uv=q*.5+.5;
       vec2 wd=(uv-uWarp.xy)*vec2(As,1.); float wl=length(wd); if(uWarp.w>0.&&wl<uWarp.z){ float k=1.-wl/uWarp.z; float a=k*k*uWarp.w*3.; uv=uWarp.xy+mat2(cos(a),-sin(a),sin(a),cos(a))*wd*(1.-k*uWarp.w*.7)/vec2(As,1.); }
       float nz=0.; if(uMad>0.){ float mv=1.-uSoft*.75; vec2 e=uv-.5; float a=atan(e.y,e.x); uv+=e*(sin(uT*.9)*.012+uBeat*.018)*uMad*mv; uv+=vec2(sin(uv.y*9.+uT*.7),cos(uv.x*7.-uT*.55))*.0055*uMad*uMad*mv*smoothstep(.1,.8,r);
        nz=ns(vec2(a*2.6,r*3.-uT*.12))*.6+ns(vec2(a*7.+3.,r*8.-uT*.2))*.4; }
       float line=floor(vU.y*288.); uv.x+=(hs(vec2(line,floor(uT*25.)))-.5)*(uHit*.03*step(.7,hs(vec2(floor(vU.y*22.),floor(uT*18.)))));
       vec2 cd=(uv-.5)*uCA*(1.+uMad*3.5)*(r*r+.15); vec3 c; c.r=texture2D(uS,uv+cd).r; c.g=texture2D(uS,uv).g; c.b=texture2D(uS,uv-cd).b;
#ifndef LITE
 vec3 sh=(texture2D(uS,uv+vec2(1.2,0.)/uRes).rgb+texture2D(uS,uv-vec2(1.2,0.)/uRes).rgb+texture2D(uS,uv+vec2(0.,1.2)/uRes).rgb+texture2D(uS,uv-vec2(0.,1.2)/uRes).rgb)*.25; c=max(c+(c-sh)*.28,0.);
 if(uTv>0.){ // цвет в телевизоре шире и ленивее яркости: растекается вправо
  float px=uRes.x/640.*(1.+uSig*2.5); vec3 cb=(texture2D(uS,uv-vec2(px,0.)/uRes).rgb+texture2D(uS,uv-vec2(px*2.4,0.)/uRes).rgb+texture2D(uS,uv-vec2(px*4.,0.)/uRes).rgb+c)*.25; float ly=dot(c,vec3(.299,.587,.114)), lb=dot(cb,vec3(.299,.587,.114)); c=mix(c,max(ly+(cb-lb)*1.12,0.),.45*uTv); float gh=dot(texture2D(uS,uv-vec2(.018,0.)).rgb,vec3(.33)); c+=gh*.09*uSig; }
#endif

       vec3 bl=texture2D(uB,uv).rgb; c=c+bl*.085; if(uDream>0.){ vec2 o1=vec2(2.6,0.)/uRes, o2=vec2(0.,2.6)/uRes; vec3 sf=(texture2D(uS,uv+o1).rgb+texture2D(uS,uv-o1).rgb+texture2D(uS,uv+o2).rgb+texture2D(uS,uv-o2).rgb)*.25; float ly=dot(c,vec3(.3,.59,.11)); vec3 smr=(texture2D(uS,uv+o1*3.).rgb+texture2D(uS,uv+o1*6.).rgb+sf)/3.; smr*=ly/max(dot(smr,vec3(.3,.59,.11)),1e-3); c=mix(c,smr,.45*uDream); c=mix(c,sf,.4*uDream)+bl*.10*uDream; } c*=uExp; c*=mix(1.,.56,smoothstep(.46,1.15,r)); c=aces(c*uTint);
       float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,uSatu*(.8+.2*smoothstep(0.,.3,l))); c=mix(c,c*c*(3.-2.*c),.6*smoothstep(.0,.22,l)); c=c*(1.+.55*(1.-smoothstep(0.,.10,l))); c*=mix(vec3(.9,1.02,1.1),vec3(1.12,1.01,.88),smoothstep(.04,.55,l)); c+=(vec3(.0002,.0005,.0007)-c*vec3(.0,.012,.03))*(1.-smoothstep(0.,.5,l)); c=mix(c,l*vec3(.62,1.15,.72)*1.25,uNight);
       if(uMad>0.){ // холодная гниль в тенях, красное остаётся красным, по краям шевелится темнота
        float m=uMad, L2=dot(c,vec3(.299,.587,.114)), red=smoothstep(.08,.4,c.r-max(c.g,c.b)); vec3 cold=L2*mix(vec3(.82,1.02,.93),vec3(1.12,.98,.8),smoothstep(.15,.8,L2)); c=mix(c,cold,(.5+.35*m)*(1.-red)); c=pow(max(c,0.),vec3(1.+.3*m))*(1.-.12*m);
        float ed=r+ (nz-.5)*(.28+.3*m)+uBeat*.05; c*=mix(1.,.015,smoothstep(1.02-.34*m,1.16-.12*m,ed)*(.75+.25*m)); c+=vec3(.05,.0,.0)*uBeat*m*smoothstep(.4,1.,r);
        float ep=floor(uT/5.3), sd=hs(vec2(ep,3.7)), lf=fract(uT/5.3); if(m>.55&&sd>.45){ vec2 fc=vec2(sd>.72?.93:.07,.42+.25*hs(vec2(ep,9.1))), h=(vU-fc)*vec2(As,1.)/vec2(.075,.115); float hd=length(h), sl=smoothstep(.16,.05,abs(h.x+.12*sin(h.y*5.)))*smoothstep(.9,.6,abs(h.y)); float al=smoothstep(1.,.7,hd)*sin(lf*3.1416)*(m-.55)*.75; c=mix(c,vec3(.17,.155,.135)*(1.-hd*.45)*(1.-sl*.96),al); }
        float sc=step(.9985-.0015*m,hs(vec2(floor(vU.x*uRes.x*.5),floor(uT*12.)))); c+=sc*.035*m; }
       vec2 gp=floor(vU*uRes); float g1=hs(gp+fract(uT)*991.)-.5, g2=hs(gp*.5+fract(uT)*577.)-.5; float ga=uGr*mix(1.7,.55,smoothstep(0.,.5,l)); vec3 grn=vec3(g1*.8+g2*.5)*ga+vec3(g2,-g2*.4,g1)*ga*.12; 
       if(uDrop>0.){ float ln=floor(vU.y*110.), q=floor(uT*11.), h=hs(vec2(ln,q)), hb=hs(vec2(floor(ln/7.),q+3.)); if(h<uDrop*.55||hb<uDrop*.4){ vec3 o=texture2D(uOld,vU+vec2((hs(vec2(ln,q+9.))-.5)*.09,0.)).rgb; c=mix(c,max(o,c*.55),.85); } }
       c=mix(c,vec3(1.,.97,.9),uFlashW); c=pow(max(c,0.),vec3(1./2.2))+grn;
       if(uTv>0.){ float q=floor(uT*30.); vec2 sp=vec2(floor(vU.x*uRes.x/uRes.y*150.),floor(vU.y*260.)); float sn=hs(sp+q*vec2(17.3,9.1)), st=hs(vec2(floor(vU.x*26.+hs(vec2(sp.y,q))*26.),sp.y+q*3.7));
        float lm=dot(c,vec3(.299,.587,.114)); c+=(sn-.5)*(.016*uTv+.2*uSig)*(1.-.5*lm); c+=step(.9992-.022*uSig,st)*(.06*uTv+.44*uSig)*sn;
        c=mix(c,vec3(sn*.62+.05)*vec3(.93,.98,1.05),uLost); c*=1.-bar*.92; c+=vec3(.003,.0035,.0045)*uTv;
        float hb=fract(vU.y*.8+uT*.11); c*=1.+(smoothstep(.0,.12,hb)*smoothstep(.34,.12,hb)-.3)*.09*uTv*(1.+uSig);
        float per=max(3.,floor(uRes.y/300.)), sl=.5+.5*cos(6.28318*gp.y/per), lw=1.-.55*lm; c*=1.+uTv*(.085-.10*sl*lw); float cm=mod(gp.x,3.); c*=mix(vec3(1.),vec3(cm<.5?1.13:.945,cm>.5&&cm<1.5?1.13:.945,cm>1.5?1.13:.945),.3*uTv);
        vec2 gl=tb-vec2(-.62,.66); c+=vec3(.05,.055,.06)*exp(-dot(gl,gl)*7.)*.35*uTv; c*=mix(1.,1.-.5*pow(clamp(dot(tb,tb)*.5,0.,1.),2.2),uTv); c*=bez; }
       gl_FragColor=vec4(c,1.); }`, { uS: T(null), uB: T(null), uOld: T(null), uRes: T(new THREE.Vector2()), uT: T(0), uExp: T(1), uFish: T(.3), uFov: T(1.4), uCA: T(.0007), uGr: T(.014), uDrop: T(0), uBand: T(1), uSatu: T(.86), uFlashW: T(0), uHit: T(0), uNight: T(0), uDream: T(0), uMad: T(0), uBeat: T(0), uSoft: T(0), uTv: T(0), uSig: T(0), uRoll: T(0), uLost: T(0), uWarp: T(new THREE.Vector4()), uTint: T(V(1, 1, 1)) });
    this.copy = pass(`uniform sampler2D uS; void main(){ gl_FragColor=texture2D(uS,vU); }`, { uS: T(null) });
    this.rcam = new THREE.PerspectiveCamera(); this.hideInRefl = [];
  }
  cookie() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const r0 = Math.hypot(x - 128, y - 128) / 128, r = r0 * 1.5, a = Math.atan2(y - 128, x - 128); let v = Math.exp(-r * r * 5) * .8 + .2 * Math.max(0, 1 - r) + .13 * Math.pow(Math.max(0, 1 - r0), 1.3) + .16 * Math.exp(-((r - .62) ** 2) * 180) + .1 * Math.exp(-((r - .36) ** 2) * 260); v *= .94 + .06 * Math.sin(a * 5 + r * 9); v *= Math.min(1, Math.max(0, (.98 - r0) * 9)); const i = (y * 256 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.min(255, v * 255); d.data[i + 3] = 255; } g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); return t; }
  setQuality(k) { this.q = QUALITY[k] || QUALITY.low; this.qk = k; const lite = !!this.q.lite; U.uPom.value = this.q.pom || 0; this.spot.castShadow = this.lamp.castShadow = !lite; this.dust.visible = !lite; this.fin.defines = lite ? { LITE: 1 } : {}; this.fin.needsUpdate = true; const s = this.spot.shadow; if (s.mapSize.x !== this.q.shadow) { s.mapSize.set(this.q.shadow, this.q.shadow); s.map?.dispose(); s.map = null; } const ls = this.lamp.shadow, lz = this.q.lamp || 256; if (ls.mapSize.x !== lz) { ls.mapSize.set(lz, lz); ls.map?.dispose(); ls.map = null; } this.vol.defines = { STEPS: this.q.steps || 1, AO: this.q.ao }; this.vol.needsUpdate = true; this.gip.defines = { GI: this.q.gi || 1 }; this.gip.needsUpdate = true; this.comp.uniforms.uGiK.value = this.q.gi ? 2.6 : 0; if (!U.uDay.value.w) this.cam.far = this.q.far + 8; this.comp.uniforms.uFar.value = this.q.far; this.scale = 1; this.size = null; this.resize(); }
  resize() {
    const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, MOB || this.qk === 'ultra' || this.qk === 'max' || this.qk === 'real' ? 2 : 1.25), cap = Math.min(1, Math.sqrt((this.qk === 'max' || this.qk === 'real' ? 8.3e6 / this.q.px ** 2 : this.qk === 'ultra' ? 3.7e6 : 1.6e6) / (w * h * dpr * dpr))), k = dpr * this.q.px * this.scale * cap, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)), key = [w, h, W, H, this.qk].join();
    if (key === this.size) return; this.size = key; this.r.setPixelRatio(1); this.r.setSize(W, H, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    for (const t of this.rts || []) t.dispose(); this.rts = []; const rt = (a, b, o = {}) => { const t = new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o }); this.rts.push(t); return t; };
    this.main = rt(W, H, { depthBuffer: true, samples: this.q.msaa }); this.main.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); this.half = rt(W * (this.q.vr || .5), H * (this.q.vr || .5)); this.gir = this.q.gi ? rt(W / 2, H / 2) : null; this.cmp = rt(W, H); this.old = rt(W / 2, H / 2);
    this.refl = rt(Math.max(4, W * (this.q.refl || .1)), Math.max(4, H * (this.q.refl || .1)), { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.bl = []; let a = W / 2, b = H / 2; for (let i = 0; i < (this.q.lite ? 1 : 6) && b > 6; i++) { this.bl.push(rt(a, b)); a /= 2; b /= 2; }
    this.vol.uniforms.uRes.value.set(W, H); this.fin.uniforms.uRes.value.set(W, H); this.W = W; this.H = H;
  }
  day(Q) {                                // Q: описание неба или null
    const f = this.fin.uniforms, z = this.comp.uniforms.uHaze.value, l = this.lamp; f.uDream.value = Q ? 1 : 0; U.uDay.value.w = Q ? 1 : 0; this.hz = Q; this.cam.far = Q ? 1100 : this.q.far + 8; this.cam.near = Q ? .07 : .05; this.cam.updateProjectionMatrix(); z.w = Q ? Q.fog : 0; this.sunMode(0); const s = Q && (this.qk === 'max' || this.qk === 'real') ? 4096 : Q && this.qk === 'ultra' ? 2048 : this.q.lamp || 256; if (l.shadow.mapSize.x !== s) { l.shadow.mapSize.set(s, s); l.shadow.map?.dispose(); l.shadow.map = null; }
  }
  sunMode(on, x, y, z, d) {               // тот же прожектор: в комнате лампа, на улице солнце
    const l = this.lamp, s = l.shadow; if (!on) { if (U.uSunSh.value) { U.uSunSh.value = 0; l.distance = 13; l.angle = 1.12; l.decay = 1.4; s.camera.near = .15; s.bias = -.0012; s.normalBias = .03; s.radius = 5; this.lampNew = 1; } return; }
    const far = !this.sunAt || Math.hypot(this.sunAt[0] - x, this.sunAt[1] - z) > 5; if (U.uSunSh.value && !far) return; this.sunAt = [x, z]; U.uSunSh.value = 1; l.intensity = 0; l.distance = 230; l.angle = .27; s.camera.near = 60; s.bias = -.0004; s.normalBias = .09; s.radius = 2.2; l.position.set(x + d.x * 140, y + d.y * 140, z + d.z * 140); l.target.position.set(x, y, z); l.target.updateMatrixWorld(); l.updateMatrixWorld(); this.lampNew = 1;
  }
  draw(m, t) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.qs, this.oc); }
  freeze() { this.copy.uniforms.uS.value = this.cmp.texture; this.draw(this.copy, this.old); }
  reflect(y) {                            // плоское зеркало на уровне воды
    const c = this.cam, m = this.rcam; c.updateMatrixWorld(); m.projectionMatrix.copy(c.projectionMatrix); const p = c.getWorldPosition(V()), d = c.getWorldDirection(V()), u = V(0, 1, 0).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion()));
    m.position.set(p.x, 2 * y - p.y, p.z); m.up.set(u.x, -u.y, u.z).negate(); m.lookAt(m.position.x + d.x, m.position.y - d.y, m.position.z + d.z); m.updateMatrixWorld(); m.matrixWorldInverse.copy(m.matrixWorld).invert();
    U.uReflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    const pl = new THREE.Plane(V(0, 1, 0), -(y + .01)).applyMatrix4(m.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = m.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w;
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert(); const on = U.uReflOn.value; U.uReflOn.value = 0; this.dust.visible = false; const vis = this.hideInRefl.map(o => o.visible); this.hideInRefl.forEach(o => o.visible = false); U.uRefl.value = null; this.r.setRenderTarget(this.refl); this.r.clear(); this.r.render(this.scene, m); this.hideInRefl.forEach((o, i) => o.visible = vis[i]); U.uRefl.value = this.refl.texture; U.uReflOn.value = on;
  }
  render(t, o) {
    const r = this.r, c = this.cam, f = this.fin.uniforms; r.info.reset(); if (this.hz) { const h = this.comp.uniforms.uHaze.value, k = this.void ? 0 : .02 + .98 * U.uG.value.x, a = U.uAlarm.value * .85, q = this.hz.haze, m = (q[0] + q[1] + q[2]) / 3; h.x = k * (q[0] * (1 - a) + m * 1.1 * a); h.y = k * (q[1] * (1 - a) + m * .06 * a); h.z = k * (q[2] * (1 - a) + m * .03 * a); } U.uTime.value = t; r.shadowMap.needsUpdate = true; this.spot.shadow.needsUpdate = this.spot.intensity > 0 || !this.spot.shadow.map; const ls = this.lamp.shadow; ls.needsUpdate = !ls.map || (U.uSunSh.value > .5 ? this.lampNew || this.vol.uniforms.uF.value % 3 === 0 : this.lamp.intensity > .01 && (this.lampNew || this.vol.uniforms.uF.value % 2 === 0)); this.lampNew = 0; this.dust.visible = !!this.q.ao; const du = this.dust.material.uniforms; du.uSpP2.value.copy(this.vol.uniforms.uSpP.value); du.uSp2.value.copy(this.vol.uniforms.uSp.value); du.uSd2.value.copy(this.vol.uniforms.uSd.value); du.uPx.value = this.H || 700;
    U.uReflOn.value = o.refl && this.q.refl ? 1 : 0; if (U.uReflOn.value) this.reflect(o.y ?? U.uWaterY.value);
    r.setRenderTarget(this.main); r.clear(); r.render(this.scene, c); const v = this.vol.uniforms; v.uD.value = this.main.depthTexture; v.uIP.value.copy(c.projectionMatrixInverse); v.uIV.value.copy(c.matrixWorld); c.getWorldPosition(v.uCam.value); this.spot.getWorldPosition(v.uSp.value); v.uSd.value.copy(this.spot.target.position).sub(this.spot.position).normalize(); v.uSpP.value.set((this.spot.intensity > 0) ? this.spot.intensity * .03 : 0, Math.cos(this.spot.angle), Math.cos(this.spot.angle * .25), 0); v.uFog.value = this.void ? 0 : o.fog; v.uF.value = (v.uF.value + 1) % 64; v.uMax.value = Math.min(48, this.q.far); if (this.q.steps) this.draw(this.vol, this.half); else { const a = r.getClearAlpha(), k = r.getClearColor(this.cc ||= new THREE.Color()).getHex(); r.setRenderTarget(this.half); r.setClearColor(0, 1); r.clear(); r.setClearColor(k, a); }
    if (this.gir) { this.gip.uniforms.uS.value = this.main.texture; this.draw(this.gip, this.gir); this.comp.uniforms.uGi.value = this.gir.texture; }
    this.comp.uniforms.uS.value = this.main.texture; this.comp.uniforms.uV.value = this.half.texture; this.draw(this.comp, this.cmp);
    let s = this.cmp; this.bl.forEach((b, i) => { this.down.uniforms.uS.value = s.texture; this.down.uniforms.uP.value.set(1 / s.width, 1 / s.height); this.down.uniforms.uK.value = i ? 0 : .8; this.draw(this.down, b); s = b; });
    r.autoClear = false; for (let i = this.bl.length - 1; i > 0; i--) { const b = this.bl[i]; this.up.uniforms.uS.value = b.texture; this.up.uniforms.uP.value.set(1 / b.width, 1 / b.height); this.draw(this.up, this.bl[i - 1]); } r.autoClear = true;
    f.uS.value = this.cmp.texture; f.uB.value = this.bl[0].texture; f.uOld.value = this.old.texture; f.uT.value = t % 1000; f.uFov.value = THREE.MathUtils.degToRad(c.fov); this.draw(this.fin, null);
  }
}
