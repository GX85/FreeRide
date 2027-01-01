// Люди: сетки MakeHuman (CC0) со скелетом, одеждой, зубами и глазами.
import * as THREE from 'three';
import { texture } from './env.js';
import { patch } from './gfx.js';
const A = 'assets/char/', cache = new Map();
export const tex = (url, srgb) => { if (!cache.has(url)) cache.set(url, texture(url.replace('assets/', '')).then(t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })); return cache.get(url); };
const HASN = ['female_casualsuit02', 'female_elegantsuit01', 'male_casualsuit04', 'male_casualsuit06', 'shoes04'];
const TINT = { male_elegantsuit01: [0x5a554e, .92], female_elegantsuit01: [0xffffff, .92], shoes06: [0x3c3a38, .8], male_casualsuit04: [0xb8beb4, .55], male_casualsuit06: [0x7a7a78, .9], mannequinfemale_elegantsuit01: [0xb08a80, .9], armsmale_elegantsuit01: [0x8a8f94, .95], fedora01: [0x3a3632, .95] };
// живые странники из других групп
export const LIVE = ['rita', 'pavel', 'kira', 'oleg'];
const LN = ['female_casualsuit01', 'female_casualsuit02', 'male_casualsuit03', 'male_worksuit01', 'shoes01', 'short02'], HAIR = { ponytail01: 0xb08a62, short02: 0x8a7a6c, braid01: 0x6a5a50, short04: 0x5a5450 };
async function living(kind, part) {
  const ph = (m, k = {}) => patch(m, { macro: 0, nocau: 1, ...k }), o = { vertexColors: true };
  if (part === 'body') { const [d, n] = await Promise.all([tex(A + kind + '_skin.webp', true), tex(A + kind + '_skin_n.webp')]); return ph(new THREE.MeshPhysicalMaterial({ ...o, map: d, normalMap: n, color: { kira: 0xc4d6d2, pavel: 0xaebcc4 }[kind] || 0xb4c4cc, normalScale: new THREE.Vector2(.75, .75), roughness: kind === 'kira' ? .56 : .64, specularIntensity: .42, sheen: .2, sheenRoughness: .5, sheenColor: new THREE.Color(.16, .08, .07) }), { skin: 2 }); }
  if (part === 'high-poly') return ph(new THREE.MeshPhysicalMaterial({ ...o, map: await tex(A + 'eye_' + kind + '.webp', true), color: 0xa8a49e, roughness: .42, specularIntensity: .5, clearcoat: .3, clearcoatRoughness: .1 }));
  if (part === 'teeth_base') return ph(new THREE.MeshPhysicalMaterial({ ...o, map: await tex(A + 'teeth.webp', true), color: 0xc9bda6, roughness: .25, clearcoat: .5 }));
  const [d, n] = await Promise.all([tex(A + part + '_d.webp', true), LN.includes(part) ? tex(A + part + '_n.webp') : null]);
  if (/eyebrow|eyelash/.test(part)) return ph(new THREE.MeshStandardMaterial({ ...o, map: d, color: /lash/.test(part) ? 0x201814 : HAIR[{ rita: 'ponytail01', pavel: 'short02', kira: 'braid01', oleg: 'short04' }[kind]], transparent: true, depthWrite: false, side: 2, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 }));
  if (HAIR[part]) return ph(new THREE.MeshStandardMaterial({ ...o, map: d, normalMap: n, color: HAIR[part], alphaTest: .4, side: 2, roughness: .6 }));
  return ph(new THREE.MeshStandardMaterial({ ...o, map: d, normalMap: n, color: 0x9d9890, roughness: /shoes/.test(part) ? .7 : .88, side: 2 }));
}
async function material(kind, part) {
  if (LIVE.includes(kind)) return living(kind, part);
  const o = { vertexColors: true }, ph = (m, k = {}) => patch(m, { macro: 0, nocau: 1, ...k });
  if (kind === 'mannequin' && part === 'body') { const [n, d] = await Promise.all([tex('assets/tex/prop_n.webp'), tex('assets/tex/prop_d.webp', true)]); return ph(new THREE.MeshPhysicalMaterial({ ...o, map: d, color: 0xd8c8b4, normalMap: n, normalScale: new THREE.Vector2(.25, .25), roughness: .34, clearcoat: .4, clearcoatRoughness: .3 })); }
  if (part === 'body') { const own = kind === 'arms'; if (own) kind = 'neighbour'; const [d, n] = await Promise.all([tex(A + kind + '_skin.webp', true), tex(A + (kind === 'neighbour' ? 'drowned' : kind) + '_skin_n.webp')]); return ph(new THREE.MeshPhysicalMaterial({ ...o, map: d, normalMap: n, normalScale: new THREE.Vector2(1.5, 1.5), roughness: kind === 'drowned' ? .3 : .5, sheen: own ? 0 : .5, sheenRoughness: .5, sheenColor: kind === 'neighbour' ? new THREE.Color(.32, .09, .05) : new THREE.Color(.1, .1, .12), specularIntensity: .8, clearcoat: kind === 'drowned' ? .4 : 0, clearcoatRoughness: .3 }), { skin: kind === 'neighbour' ? 1 : 2 }); }
  if (part === 'high-poly') { const blind = kind === 'nurse' || kind === 'drowned'; return ph(new THREE.MeshPhysicalMaterial({ ...o, map: blind ? null : await tex(A + 'eye_ice.webp', true), color: blind ? 0x8f8d84 : 0xffffff, roughness: .07, clearcoat: 1, clearcoatRoughness: .03 })); }
  if (part === 'teeth_base') return ph(new THREE.MeshPhysicalMaterial({ ...o, map: await tex(A + 'teeth.webp', true), color: 0x6e6046, roughness: .22, clearcoat: .6 }));
  const d = await tex(A + (kind === 'nurse' && part === 'female_elegantsuit01' ? 'nurse_dress' : part) + '_d.webp', true), [c, r] = TINT[kind + part] || TINT[part] || [0xffffff, .55];
  if (/bob|long/.test(part)) return ph(new THREE.MeshStandardMaterial({ ...o, map: d, color: kind === 'nurse' ? 0x1a1715 : 0x2a2a26, alphaTest: .35, side: 2, roughness: kind === 'drowned' ? .42 : .75 }));
  return ph(new THREE.MeshStandardMaterial({ ...o, map: d, color: c, roughness: r, side: 2, normalMap: HASN.includes(part) ? await tex(A + part + '_n.webp') : null }));
}
const data = new Map();
async function fetchBin(kind) {
  const b = await (await fetch(A + kind + '.bin')).arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)).trim()), o = 4 + n;
  h.geos = h.parts.map(p => { const g = new THREE.BufferGeometry(), s = (T, at, k, norm) => new THREE.BufferAttribute(new T(b.slice(o + at, o + at + k * p.nv * T.BYTES_PER_ELEMENT)), k, norm); g.setAttribute('position', s(Float32Array, p.p, 3)); g.setAttribute('normal', s(Int16Array, p.n, 3, true)); g.setAttribute('uv', s(Float32Array, p.u, 2)); g.setAttribute('skinIndex', s(Uint8Array, p.j, 4)); g.setAttribute('skinWeight', s(Uint8Array, p.w, 4, true)); g.setAttribute('color', s(Uint8Array, p.c, 3, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(b.slice(o + p.i, o + p.i + p.ni * 4)), 1)); return g; });
  if (LIVE.includes(kind)) await faceOf(kind, h);
  h.mats = await Promise.all(h.parts.map(p => material(kind, p.name))); h.kind = kind; return h;
}
// мимика: морфы лица из <имя>_f.bin и отдельные кости для глаз, чтобы взгляд был живым
async function faceOf(kind, h) {
  const e = h.parts.findIndex(p => p.name === 'high-poly'), hd = h.joints.findIndex(q => q.n === 'head'), at = [0, 0, 0]; for (let q = h.joints[hd]; q; q = h.joints.find(k => k.n === q.p)) q.at.forEach((v, i) => { at[i] += v; });
  const g = h.geos[e], p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, lo = { 1: [9, 9, 9], '-1': [9, 9, 9] }, hi = { 1: [-9, -9, -9], '-1': [-9, -9, -9] };
  for (let i = 0; i < p.count; i++) { const s = p.getX(i) > 0 ? 1 : -1; [p.getX(i), p.getY(i), p.getZ(i)].forEach((v, k) => { lo[s][k] = Math.min(lo[s][k], v); hi[s][k] = Math.max(hi[s][k], v); }); }
  const uv = g.attributes.uv, ix0 = g.index.array, keep = []; for (let i = 0; i < ix0.length; i += 3) if (!(uv.getX(ix0[i]) > .87 && uv.getY(ix0[i]) < .135)) keep.push(ix0[i], ix0[i + 1], ix0[i + 2]); g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1));   // мутная плёнка роговицы закрывала радужку
  const n0 = h.joints.length; for (const s of [1, -1]) h.joints.push({ n: s > 0 ? 'eyeL' : 'eyeR', p: 'head', at: lo[s].map((v, k) => (k === 2 ? hi[s][2] - (hi[s][0] - v0(lo, s)) / 2 : (v + hi[s][k]) / 2) - at[k]) });
  for (let i = 0; i < p.count; i++) { si.setXYZW(i, p.getX(i) > 0 ? n0 : n0 + 1, 0, 0, 0); sw.setXYZW(i, 1, 0, 0, 0); }
  try {
    const r = await fetch(A + kind + '_f.bin'); if (!r.ok) return; const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), f = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)).trim()), o = 4 + n; h.face = f.names;
    for (const q of f.parts) { const G = h.geos[h.parts.findIndex(z => z.name === q.name)], N = G.attributes.position.count, ix = new Uint16Array(b.slice(o + q.i, o + q.i + q.n * 2)), d = new Int16Array(b.slice(o + q.d, o + q.d + q.n * 6 * f.names.length)), k = q.s / 32767; G.morphTargetsRelative = true; G.morphAttributes.position = f.names.map((_, m) => { const a = new Float32Array(N * 3); for (let i = 0; i < q.n; i++) for (let c2 = 0; c2 < 3; c2++) a[ix[i] * 3 + c2] = d[(m * q.n + i) * 3 + c2] * k; return new THREE.BufferAttribute(a, 3); }); }
  } catch { /* без мимики лицо просто неподвижно */ }
}
const v0 = (lo, s) => lo[s][0];
export const KINDS = ['measurer', 'giant', 'nurse', 'drowned', 'neighbour', 'mannequin', 'arms'];
export const loadPerson = k => { if (!data.has(k)) { const o = { p: fetchBin(k) }; o.p.then(v => o.v = v); data.set(k, o); } return data.get(k).p; };
export const getPerson = k => data.get(k)?.v;
export function person(h, { headProp } = {}) {
  const root = new THREE.Group(), j = {}, bones = h.joints.map(q => { const b = new THREE.Bone(); b.name = q.n; b.position.fromArray(q.at); j[q.n] = b; return b; }); h.joints.forEach((q, i) => (q.p ? j[q.p] : root).add(bones[i])); root.updateMatrixWorld(true);
  const sk = new THREE.Skeleton(bones), face = h.face ? h.face.map(() => 0) : null; h.geos.forEach((g, i) => { const m = new THREE.SkinnedMesh(g, h.mats[i]); m.name = h.parts[i].name; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (face && g.morphAttributes.position) m.morphTargetInfluences = face; root.add(m); m.bind(sk, new THREE.Matrix4()); });
  for (const s of 'LR') for (let i = 0; i < 5; i++) { j['f' + s + i].userData.tip = j['t' + s + i]; } if (headProp) { headProp.position.set(0, .13, .03); j.head.add(headProp); }
  const o = { kind: h.kind, root, j, face, names: h.face, h: h.h, base: j.hips.position.y, pose(ps) { for (const [n, r] of Object.entries(ps)) j[n]?.rotation.set(r[0], r[1], r[2]); return o; } }; root.updateMatrixWorld(true); axes(o); relax(o); return o;
}
// сгиб пальца i кисти s: вокруг линии костяшек, в сторону ладони
export function curl(o, s, i, a, b = a) { const x = i === 4 ? o.thumb[s] : o.knuck[s]; o.j['f' + s + i].quaternion.setFromAxisAngle(x, a); o.j['t' + s + i].quaternion.setFromAxisAngle(x, b); }
export function relax(o, k = 1) { for (const s of 'LR') for (let i = 0; i < 5; i++) curl(o, s, i, (i === 4 ? .1 : .16 + i * .05) * k, (.28 + i * .05) * k); }
function axes(o) { o.palm = {}; o.knuck = {}; o.thumb = {}; const at = n => o.j[n].getWorldPosition(new THREE.Vector3()); for (const s of 'LR') { const across = at(`f${s}3`).sub(at(`f${s}0`)).normalize(), down = at(`f${s}1`).sub(at('hand' + s)).normalize(), n = new THREE.Vector3().crossVectors(across, down).normalize(), th = at(`t${s}4`).sub(at(`f${s}1`)); if (n.dot(th) < 0) n.negate(); o.palm[s] = n; o.knuck[s] = new THREE.Vector3().crossVectors(down, n).normalize(); const td = at(`t${s}4`).sub(at(`f${s}4`)).normalize(); o.thumb[s] = new THREE.Vector3().crossVectors(td, n).normalize(); } }
// Манекены на картах: поза запекается в неподвижную сетку
export function bakePerson() {
  if (bakePerson.cache) return bakePerson.cache; const h = data.get('mannequin').v, o = person(h).pose({ armL: [.1, 0, .06], armR: [-.55, 0, -.1], foreR: [-.7, 0, 0], head: [.05, .3, 0] }); o.root.updateMatrixWorld(true); const v = new THREE.Vector3(), out = [];
  o.root.traverse(m => { if (!m.isSkinnedMesh) return; m.skeleton.update(); const g = m.geometry.clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); m.applyBoneTransform(i, v); p.setXYZ(i, v.x, v.y, v.z); } g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); g.computeVertexNormals(); out.push([g, m.material]); }); return bakePerson.cache = out;
}
