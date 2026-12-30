// ERROR 201: модель игрока (assets/char/error201.bin) на скелете Faceless.
// Движения считает Faceless, а кости этой модели просто едут за его частями.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { patch } from './gfx.js';
import { MOB } from './env.js';
const S = 3.1, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), g = (x, y, z) => V(x * S, y * S, z * S), UP = V(0, 1, 0), M4 = () => new THREE.Matrix4();
export const DIM = { UA: .482, FA: .543, TH: .502, SH: .679, HIP: .13, SHO: V(.263, .302, -.068), pelvis: 1.465, belly: .06, chest: .12, foot: .232, head: .165, headLow: .15, hang: .985 };
let src = null, wait = null;
const at = n => new URL('../assets/char/error201' + n, import.meta.url).href, tex = async (n, srgb) => { const t = await new THREE.TextureLoader().loadAsync(at(n)); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
export const loadError = () => wait ||= (async () => { const [b, map, normalMap, roughnessMap] = await Promise.all([fetch(at('.bin')).then(r => r.arrayBuffer()), tex('_d.webp', 1), tex('_n.webp'), tex('_r.webp')]), q = await new GLTFLoader().parseAsync(b, ''); let m; q.scene.traverse(o => { if (o.isMesh) m = o; }); Object.assign(m.material, { map, normalMap, roughnessMap }); return src = m; })().catch(e => { console.warn('error201', e); });
export const hasError = () => !!src;
// поза покоя каждой кости в осях игры: начало, ось Y вдоль кости, ось Z
const frame = (p, y, z, s) => { y = y.clone().normalize(); z = z.clone().addScaledVector(y, -z.dot(y)).normalize(); const m = M4().makeBasis(V().crossVectors(y, z), y, z).setPosition(p); return s ? m.scale(s) : m; };
function rest() {
  const F = V(0, 0, 1), D = V(0, -1, 0), z0 = .015, hd = V(.96, .8, .96), R = [];
  R[0] = frame(V(0, DIM.pelvis, z0), UP, F); R[1] = frame(V(0, DIM.pelvis + DIM.belly, z0), UP, F); R[2] = frame(V(0, DIM.pelvis + DIM.belly + DIM.chest, z0), UP, F);
  R[3] = frame(V(0, DIM.pelvis + DIM.belly + DIM.chest + .445, z0 - .008), V(0, 1, .35), F); R[4] = R[5] = R[6] = frame(g(0, .7215, .0145), UP, F, hd);
  for (const [k, e] of [[7, 1], [11, -1]]) { const s = g(e * .085, .628, -.017), l = g(e * .24, .616, -.022), w = g(e * .415, .616, -.014), n = g(e * .45, .612, -.012); R[k] = frame(s, l.clone().sub(s), F); R[k + 1] = frame(l, w.clone().sub(l), F); R[k + 2] = frame(w, V(e, 0, 0), D); R[k + 3] = frame(n, V(e, 0, 0), D); }
  for (const [k, e] of [[15, 1], [18, -1]]) { const h = g(e * .042, .445, .005), n = g(e * .041, .285, .026), a = g(e * .057, .075, -.033); R[k] = frame(h, n.clone().sub(h), F); R[k + 1] = frame(n, a.clone().sub(n), F); R[k + 2] = frame(a, V(0, -.12, 1), D); }
  return R;
}
// ---------- пасть: круги зубов уходят в глотку, края и изнанка половинок в шипах ----------
let FG = null, TG = null; const UPV = V(0, 1, 0), sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function fangGeo() {                      // клык длиной 1: гнутый, у корня в крови, кончик светлый
  if (FG) return FG; const g = FG = new THREE.ConeGeometry(1, 1, MOB ? 5 : 9, MOB ? 4 : 9, false).translate(0, .5, 0), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let k = 0; k < p.count; k++) { const y = p.getY(k), a = Math.atan2(p.getZ(k), p.getX(k)), w = 1 + .12 * Math.sin(a * 3 + y * 9); p.setXYZ(k, p.getX(k) * w * .52, y, p.getZ(k) * w * .66 + y * y * 1.1); const q = sm(.03, .3, y + .07 * Math.sin(a * 4)), n = .7 + .3 * Math.sin(a * 5 + y * 31), st = 1 - .45 * sm(.1, .75, 1 - y); c[k * 3] = (.03 + .37 * q * st) * n; c[k * 3 + 1] = (.004 + .345 * q ** 1.15 * st) * n; c[k * 3 + 2] = (.003 + .285 * q ** 1.3 * st) * n; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
function throatGeo() {                    // мокрая складчатая глотка, видна изнутри
  if (TG) return TG; const g = TG = new THREE.CylinderGeometry(1, 1, 1, MOB ? 28 : 64, MOB ? 12 : 36, true), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let k = 0; k < p.count; k++) { const d = .5 - p.getY(k), a = Math.atan2(p.getZ(k), p.getX(k)), r = (1 - .5 * d) * (1 + .06 * Math.sin(a * 7 + d * 9) + .08 * Math.sin(d * 34 + Math.sin(a * 2))); p.setXYZ(k, Math.cos(a) * r * .07, Math.sin(a) * r * .124 + .004, .016 - d * .165); const l = Math.max(0, 1 - d * 1.9); c[k * 3] = .062 * l * l; c[k * 3 + 1] = .007 * l * l; c[k * 3 + 2] = .006 * l * l; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
class Maw {
  constructor(f, lit) {
    this.f = f; let sd = 201; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647, L = this.list = [], wet = o => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, color: new THREE.Color(1.5, 1.46, 1.4), ...o }); return lit ? patch(m, { macro: 0, nocau: 1 }) : m; };
    // глотка: редкие толстые зубы вразнобой, посередине провал. Ровный круг из иголок смотрелся цветком
    const RN = MOB ? 3 : 6; for (let q = 0; q < RN; q++) { const d = q / RN, n = Math.round((MOB ? 13 : 19) * (1 - d * .45)); for (let k = 0; k < n; k++) { if (r() < .14) continue; const big = r() ** 2; L.push({ h: 0, ring: q, d, a: (k + (r() - .5) * .9) / n * 6.2832, len: (.017 + big * .036) * (1 - d * .35), w: .17 + r() * .16, s: r(), out: (q ? -.25 : .35) + r() * .5, yaw: (r() - .5) * .7 }); } }
    for (const h of [1, 2]) { const e = h === 1 ? 1 : -1;
      const EN = MOB ? 12 : 23; for (let row = 0; row < 2; row++) for (let k = 0; k < EN; k++) { const th = .2 + (k + r() * .9) / EN * 1.9, big = Math.sin((th - .1) / 2.4 * Math.PI); L.push({ h, p: V(e * (.003 + row * .011), Math.cos(th) * .142, Math.sin(th) * .1 + .1 - row * .012), v: V(-e, (r() - .5) * .8, (r() - .62) * .9 - row * .3).normalize(), len: (.02 + r() ** 1.8 * .07 * big) * (row ? .75 : 1.1), w: .1 + r() * .1, s: r() }); }
      for (let k = 0; k < (MOB ? 22 : 64); k++) { const a = r() * 1.95 - .72, c = r(), q = Math.sqrt(1 - c * c), n = V(e * q * Math.cos(a), Math.sin(a), c * Math.cos(a)); L.push({ h, p: V(n.x * .074, n.y * .122, n.z * .086 + .1), v: n.clone().multiplyScalar(-1).add(V((r() - .5) * .9, (r() - .5) * .9, (r() - .5) * .5)).normalize(), len: .01 + r() ** 2 * .03, w: .13 + r() * .12, s: r() }); } }
    // жилы: тянутся между половинками лица и рвутся одна за другой
    this.rope = Array.from({ length: MOB ? 9 : 20 }, () => { const th = .3 + r() * 1.7, q = () => .1 + (r() - .5) * .02, y = th + (r() - .5) * .5; return { a: V(.006, Math.cos(th) * .138, Math.sin(th) * q() + .09 - r() * .05), b: V(-.006, Math.cos(y) * .138, Math.sin(y) * q() + .09 - r() * .05), max: r() < .4 ? .3 + r() * .3 : .05 + r() * .16, w: .0014 + r() * .003, s: r() }; });
    const rg = new THREE.CylinderGeometry(1, 1, 1, 6, 8, true).translate(0, .5, 0), rp = rg.attributes.position; for (let k = 0; k < rp.count; k++) { const y = rp.getY(k), w = .35 + .65 * Math.abs(y * 2 - 1) ** 1.4; rp.setX(k, rp.getX(k) * w); rp.setZ(k, rp.getZ(k) * w); } rg.computeVertexNormals(); { const c = new Float32Array(rp.count * 3); for (let k = 0; k < rp.count; k++) c.set([.2, .014, .01], k * 3); rg.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    const rm = this.ropes = new THREE.InstancedMesh(rg, wet({ roughness: .16 }), this.rope.length); rm.frustumCulled = false; rm.visible = false; f.head.add(rm); this.C = V();
    const m = this.mesh = new THREE.InstancedMesh(fangGeo(), wet({ roughness: .24 }), L.length), t = this.pipe = new THREE.Mesh(throatGeo(), wet({ roughness: .2, side: THREE.DoubleSide })); for (const o of [m, t]) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.visible = false; f.head.add(o); } this.M = M4(); this.Q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.A = V(); this.B = V(); this.S = V(); this.spin = 0;
  }
  sync(dt) {
    const f = this.f, o = Math.max(f.rp, f.op * .45), on = o > .05; this.mesh.visible = this.pipe.visible = this.ropes.visible = on; if (!on) return; const { M, Q, q2, A, B, S } = this, t = f.t; this.spin += dt * (.5 + 2.6 * f.rp); const gulp = q => 1 - .16 * f.rp * Math.max(0, Math.sin(t * 9 - q * 5));
    this.list.forEach((u, i) => {
      const g = sm(u.s * .5, u.s * .5 + .4, o), j = f.rp * .1; let l = u.len * g * (1 + .06 * Math.sin(t * 19 + i));
      if (u.ring !== undefined) { const a = u.a + .05 * Math.sin(t * 13 + i), k = (1 - .5 * u.d) * gulp(u.d), c = Math.cos(a), s = Math.sin(a); A.set(c * .064 * k, s * .116 * k + .004, .012 - u.d * .15); B.set(-c + s * u.yaw, -s - c * u.yaw, u.out + .35 * Math.sin(t * 8 - u.d * 5 + u.s * 2)).normalize(); }
      else { A.copy(u.p); B.copy(u.v); B.x += Math.sin(t * 23 + i * 1.7) * j; B.y += Math.sin(t * 27 + i * 2.3) * j; B.normalize(); }
      Q.setFromUnitVectors(UPV, B); q2.setFromAxisAngle(UPV, u.s * 6.28); Q.multiply(q2); S.set(l * u.w, Math.max(1e-5, l), l * u.w); M.compose(A, Q, S); if (u.h) M.premultiply(f.hs[u.h - 1].matrix); this.mesh.setMatrixAt(i, M);
    }); this.mesh.instanceMatrix.needsUpdate = true; const k = gulp(.2); this.pipe.scale.set(k, k, 1); const C = this.C;
    this.rope.forEach((u, i) => { A.copy(u.a).applyMatrix4(f.hs[0].matrix); C.copy(u.b).applyMatrix4(f.hs[1].matrix); B.copy(C).sub(A); const l = B.length(), cut = sm(u.max, u.max * 1.12, l), w = u.w * (1 - .55 * Math.min(1, l / u.max)) * (o > .08 ? 1 : 0); B.normalize(); B.y -= cut * 1.1; B.normalize(); Q.setFromUnitVectors(UPV, B); S.set(w, Math.max(1e-5, cut >= 1 ? .008 + u.s * .012 : l * (1 - .7 * cut)), w); M.compose(A, Q, S); this.ropes.setMatrixAt(i, M); }); this.ropes.instanceMatrix.needsUpdate = true;
  }
}
let INV = null, REST = null;
export class ErrorSkin {
  constructor(f, lit) {
    REST ||= rest(); INV ||= REST.map(m => m.clone().invert()); this.f = f; const a = src.material;
    const o = { map: a.map, normalMap: a.normalMap, roughnessMap: a.roughnessMap, roughness: .78, metalness: 0, normalScale: new THREE.Vector2(1.5, 1.5), color: new THREE.Color(1.5, 1.42, 1.34) }, m = new THREE.MeshStandardMaterial(o); this.mat = lit ? patch(m, { macro: 0, nocau: 1 }) : m;
    this.bones = REST.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
    const k = this.mesh = new THREE.SkinnedMesh(src.geometry, this.mat); k.bindMode = 'detached'; k.bind(new THREE.Skeleton(this.bones, INV), M4()); k.frustumCulled = false; k.castShadow = k.receiveShadow = true; f.root.add(k);
    const im = new THREE.MeshStandardMaterial({ color: 0x33100c, roughness: .38, normalMap: a.normalMap, normalScale: new THREE.Vector2(2, 2), side: THREE.BackSide }), q = this.meat = new THREE.SkinnedMesh(src.geometry, lit ? patch(im, { macro: 0, nocau: 1 }) : im); q.bindMode = 'detached'; q.bind(k.skeleton, M4()); q.frustumCulled = false; q.visible = false; f.root.add(q);
    for (const p of [f.chest, f.belly, f.pelvis, f.neck, f.tag, ...f.limb.flat(), ...f.end]) p.visible = false; f.hs.forEach(h => h.children.slice(0, 2).forEach(c => { c.visible = false; })); f.hats.flat().forEach(h => { h.visible = false; });
    for (const q of [...f.teeth, ...f.ring, ...f.eyes, f.core]) q.visible = false; f.teeth = []; f.ring = []; f.eyes = []; f.core = new THREE.Object3D(); this.maw = new Maw(f, lit);
    this.kn = [1, -1].map(() => V(0, .035 * S, 0)); this.tmp = M4(); this.rx = M4(); this.cur = [0, 0];
  }
  sync(dt) {
    { const q = this.f.pale ?? .34; if (q !== this.pq) { this.pq = q; this.mat.color.setRGB(1.5 * q, 1.42 * q, 1.34 * q); } }
    this.meat.visible = this.f.op > .03 || this.f.rp > .03; const f = this.f, B = this.bones, set = (i, m) => B[i].matrixWorld.copy(m), T = this.tmp, one = V(1, 1, 1);
    for (const p of [f.pelvis, f.belly, f.chest, f.neck, f.head, ...f.limb.flat()]) p.updateMatrix();
    set(0, f.pelvis.matrix); set(1, f.belly.matrix); set(2, f.chest.matrix); set(3, f.neck.matrix); set(4, f.head.matrix); f.hs.forEach((h, i) => { h.updateMatrix(); B[5 + i].matrixWorld.multiplyMatrices(f.head.matrix, h.matrix).multiply(T.makeTranslation(0, 0, -h.position.z)); });
    for (let i = 0; i < 2; i++) { const k = 7 + i * 4, E = f.end[i]; set(k, f.limb[i][0].matrix); set(k + 1, f.limb[i][1].matrix); B[k + 2].matrixWorld.compose(E.position, E.quaternion, one); const gr = f.grip ?? .22; this.cur[i] += (gr + Math.sin(f.t * 7 + i * 2) * .07 - this.cur[i]) * Math.min(1, dt * 9); B[k + 3].matrixWorld.multiplyMatrices(B[k + 2].matrixWorld, T.makeTranslation(0, .035 * S, 0)).multiply(this.rx.makeRotationX(this.cur[i] * 1.15)); }
    this.maw.sync(dt);
    for (let i = 0; i < 2; i++) { const k = 15 + i * 3, E = f.end[2 + i]; set(k, f.limb[2 + i][0].matrix); set(k + 1, f.limb[2 + i][1].matrix); B[k + 2].matrixWorld.compose(E.position, E.quaternion, one); }
  }
}
