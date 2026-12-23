'use strict';
/* Общие кирпичики графики: шум, текстуры, склейка геометрии, постобработка */
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise2(x, y, wrap) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j), w = wrap ? k => ((k % wrap) + wrap) % wrap : k => k;
  return lerp(lerp(hash2(w(i), w(j)), hash2(w(i + 1), w(j)), u), lerp(hash2(w(i), w(j + 1)), hash2(w(i + 1), w(j + 1)), u), v);
}
const fbm = (x, y, o = 4, wrap = 0) => { let a = 0, k = .5; for (let i = 0; i < o; i++) { a += k * noise2(x, y, wrap); x *= 2; y *= 2; wrap *= 2; k *= .5; } return a; };
const sstep = (a, b, x) => smooth(clamp((x - a) / (b - a), 0, 1));

/** f(u,v) → [r,g,b,height], всё 0..1. Возвращает цвет и карту нормалей, обе бесшовные. */
function bakeTex(n, f, bump = 3) {
  const h = new Float32Array(n * n), col = new Uint8Array(n * n * 4), nor = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = f(x / n, y / n), i = y * n + x; h[i] = q[3]; for (let k = 0; k < 3; k++) col[i * 4 + k] = clamp(q[k], 0, 1) * 255; col[i * 4 + 3] = 255; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const g = (a, b) => h[((y + b + n) % n) * n + (x + a + n) % n], dx = (g(-1, 0) - g(1, 0)) * bump, dy = (g(0, -1) - g(0, 1)) * bump, l = 1 / Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
    nor[i] = (dx * l * .5 + .5) * 255; nor[i + 1] = (dy * l * .5 + .5) * 255; nor[i + 2] = (l * .5 + .5) * 255; nor[i + 3] = 255;
  }
  const mk = (d, srgb) => { const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: mk(col, true), normalMap: mk(nor) };
}
const texCache = {};
const TEX = {
  dirt: () => bakeTex(256, (u, v) => { const n = fbm(u * 6, v * 6, 5, 6), p = noise2(u * 40, v * 40, 40), s = p > .82 ? .25 : 0, k = .62 + n * .5 + s; return [k, k * .97, k * .93, n * .8 + p * .25 + s]; }, 5),
  wood: () => bakeTex(256, (u, v) => { const pl = Math.floor(u * 4), e = Math.abs(u * 4 - pl - .5) * 2, g = fbm(u * 64, v * 4 + pl * 7, 3, 64), gap = e > .95 ? 0 : 1, k = (.55 + .3 * hash(pl + 3) + g * .4) * (gap ? 1 : .25); return [k, k * .86, k * .68, gap * .6 + g * .3]; }, 4),
  asphalt: () => bakeTex(256, (u, v) => { const n = noise2(u * 90, v * 90, 90), m = fbm(u * 5, v * 5, 4, 5), k = .55 + n * .25 + m * .4; return [k, k, k, n * .5 + m * .5]; }, 2.5),
  cloth: () => bakeTex(128, (u, v) => { const f = fbm(u * 4, v * 3, 4, 4), w = (Math.sin(u * 400) + Math.sin(v * 400)) * .03; return [1, 1, 1, f * 1.6 + w]; }, 4),
};
const tex = k => texCache[k] ??= TEX[k]();

function textTex(txt, { color = '#fff', bg, w = 512, h = 128, font = '"Dela Gothic One","Arial Black",sans-serif', size = .72 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = h * size; x.font = `${s}px ${font}`; const m = x.measureText(txt).width; if (m > w * .94) { s *= w * .94 / m; x.font = `${s}px ${font}`; }
  x.fillText(txt, w / 2, h * .54); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* ---------- геометрия ---------- */
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
function tube(a, b, r, m, r2 = r, seg = 16) { const d = b.clone().sub(a), o = mesh(new THREE.CylinderGeometry(r2, r, d.length(), seg), m); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(UP, d.normalize()); return o; }
const pipe = (pts, r, m, n = 24, closed = false) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), n, r, 10, closed), m);
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
const ball = (r, m, p, s) => { const o = mesh(new THREE.SphereGeometry(r, 20, 14), m); if (p) o.position.copy(p); if (s) o.scale.set(...s); return o; };
/** Склеивает меши группы по материалам: меньше вызовов отрисовки */
function bakeGroup(g) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), by = new Map(), keep = [];
  g.traverse(o => { if (!o.isMesh) return; const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), m = inv.clone().multiply(o.matrixWorld); q.applyMatrix4(m); if (m.determinant() < 0) { const p = q.attributes; for (const k in p) { const a = p[k], n = a.itemSize; for (let i = 0; i < a.count; i += 3) for (let j = 0; j < n; j++) { const t = a.array[(i + 1) * n + j]; a.array[(i + 1) * n + j] = a.array[(i + 2) * n + j]; a.array[(i + 2) * n + j] = t; } } } for (const k in q.attributes) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k); (by.get(o.material) || by.set(o.material, []).get(o.material)).push(q); keep.push(o); });
  for (const o of keep) o.geometry.dispose(); g.clear();
  for (const [m, l] of by) g.add(mesh(THREE.mergeGeometries(l), m));
  return g;
}
function paintGeo(g, f) { const p = g.attributes.position, c = new Float32Array(p.count * 3), k = new THREE.Color(); for (let i = 0; i < p.count; i++) { f(k, p.getX(i), p.getY(i), p.getZ(i), i); c.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
function dispose(o) { o.traverse(x => { x.geometry?.dispose(); for (const m of [x.material].flat()) if (m && !m.shared) m.dispose(); x.isInstancedMesh && x.dispose(); }); o.removeFromParent(); }

/* ---------- небо ---------- */
const GLSL_NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=0.,k=.5;for(int i=0;i<5;i++){a+=k*vn(p);p=p*2.03+17.;k*=.5;}return a;}`;
function makeSky(s) {
  const C = x => new THREE.Color(x);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { top: { value: C(s.sky[0]) }, mid: { value: C(s.sky[1]) }, low: { value: C(s.fog) }, sunC: { value: C(s.sunC) }, sunD: { value: s.sunDir }, sunI: { value: s.sunI }, night: { value: s.night ? 1 : 0 }, cl: { value: C(s.cloud) }, t: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 top,mid,low,sunC,sunD,cl;uniform float sunI,night,t;${GLSL_NOISE}
    void main(){vec3 n=normalize(d);float h=n.y;vec3 c=mix(low,mid,smoothstep(-.02,.22,h));c=mix(c,top,smoothstep(.15,.75,h));
    float s=max(dot(n,sunD),0.);c+=sunC*(pow(s,7.)*.22+pow(s,60.)*.5);
    if(h>.015){vec2 q=n.xz/(h+.12);float f=fb(q*1.1+t*.006)+.35*fb(q*4.+9.)-.12;float k=smoothstep(.56,.95,f)*smoothstep(.015,.2,h);c=mix(c,cl+sunC*pow(s,5.)*.9,k*mix(.85,.35,night));
    if(night>.5){vec2 g=n.xz/(h+.4)*90.;float z=h21(floor(g));c+=step(.988,z)*smoothstep(.45,.0,length(fract(g)-.5))*(1.-k)*1.6;}}
    c+=sunC*sunI*smoothstep(mix(.9988,.9991,night),mix(.9993,.9994,night),s);gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}

/* ---------- частицы ---------- */
function makeDots(max, additive) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(max * 3), col = new Float32Array(max * 4), siz = new Float32Array(max), P = [];
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('c', new THREE.BufferAttribute(col, 4)); g.setAttribute('s', new THREE.BufferAttribute(siz, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { px: { value: 600 } },
    vertexShader: 'attribute vec4 c;attribute float s;varying vec4 v;uniform float px;void main(){v=c;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(s*px/max(-p.z,.3),px*.5);}',
    fragmentShader: `varying vec4 v;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,${additive ? '.0' : '.1'},r);gl_FragColor=vec4(v.rgb,v.a*a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; let head = 0;
  const k = new THREE.Color();
  return { o, clear() { P.length = 0; },
    add(p, v, size, life, color, a = 1, grav = 0, grow = 1) { k.set(color); P[head++ % max] = { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, size, life, t: life, r: k.r, g: k.g, b: k.b, a, grav, grow }; },
    step(dt) { for (let i = 0; i < max; i++) { const q = P[i]; if (!q || q.t <= 0) { siz[i] = 0; continue; } q.t -= dt; const f = Math.max(0, q.t / q.life), dr = Math.exp(-dt * 1.6); q.vx *= dr; q.vz *= dr; q.vy = q.vy * dr - q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; pos[i * 3] = q.x; pos[i * 3 + 1] = q.y; pos[i * 3 + 2] = q.z; siz[i] = q.size * (1 + (1 - f) * q.grow); col[i * 4] = q.r; col[i * 4 + 1] = q.g; col[i * 4 + 2] = q.b; col[i * 4 + 3] = q.a * f; }
      for (const a of ['position', 'c', 's']) g.attributes[a].needsUpdate = true; } };
}

/* ---------- кадр ---------- */
const GRADE = { uniforms: { tDiffuse: { value: null }, blur: { value: 0 }, t: { value: 0 }, flash: { value: 0 }, sat: { value: 1.08 } },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform float blur,t,flash,sat;void main(){vec2 d=u-vec2(.5,.52);float r=dot(d,d);vec3 c=vec3(0.);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);
  for(int i=0;i<8;i++){float k=(float(i)+j)/8.;c+=texture2D(tDiffuse,u-d*k*blur*smoothstep(.02,.3,r)).rgb;}c/=8.;
  float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);c=mix(c,c*c*(3.-2.*c),.22);c*=1.-smoothstep(.16,.85,r)*.42;c+=(j-.5)*.012;c=mix(c,vec3(1.,.96,.86),flash);gl_FragColor=vec4(c,1.);}` };
function makeStage(canvas) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  let comp, rp, gt, bloom, out, grade, q = 1, res = 1, W = 1, H = 1;
  const size = () => { W = innerWidth; H = innerHeight; const pr = Math.min(devicePixelRatio || 1, [1, 1.5, 2][q]) * res; R.setPixelRatio(pr); R.setSize(W, H, false); if (comp) { comp.setPixelRatio(pr); comp.setSize(W, H); } };
  return { R, get aspect() { return W / H; }, get w() { return W; }, get h() { return H; }, get q() { return q; }, size,
    quality(v) { q = v; res = 1; comp?.dispose?.(); comp = null;
      if (q > 0) { comp = new THREE.EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); rp = new THREE.RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera()); comp.addPass(rp);
        gt = null; if (q > 1) { gt = new THREE.GTAOPass(rp.scene, rp.camera, 4, 4); gt.updateGtaoMaterial({ radius: .6, distanceExponent: 1.4, thickness: 1, scale: 1.1, samples: 12 }); gt.blendIntensity = .9; comp.addPass(gt); }
        bloom = new THREE.UnrealBloomPass(new THREE.Vector2(4, 4), .3, .55, 1); comp.addPass(bloom); out = new THREE.OutputPass(); comp.addPass(out); grade = new THREE.ShaderPass(GRADE); comp.addPass(grade); }
      size(); },
    slower() { if (res > .6) { res *= .82; size(); } },
    render(scene, cam, fx, dt) { if (!comp) return R.render(scene, cam); rp.scene = scene; rp.camera = cam; if (gt) { gt.scene = scene; gt.camera = cam; gt.enabled = !fx.noAO; } bloom.strength = fx.bloom; bloom.threshold = fx.thr ?? 1; const u = grade.uniforms; u.blur.value = fx.blur; u.flash.value = fx.flash; comp.render(dt); } };
}
