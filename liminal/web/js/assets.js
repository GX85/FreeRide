// Загрузка сканов по требованию: листы материалов и предметы. Всё CC0, список в assets/CREDITS.md.
import * as THREE from 'three';
import { patch } from './gfx.js';
import { MOB, texture } from './env.js';
const shrink = im => { const k = Math.max(im.width, im.height) / 256; if (!MOB || k <= 1) return im; const c = document.createElement('canvas'); c.width = Math.round(im.width / k); c.height = Math.round(im.height / k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im.close?.(); return c; };   // телефону хватит мелких текстур
export const progress = { got: 0, need: 0 };
const track = p => { progress.need++; return p.finally(() => { progress.got++; }); };
const SIZE = { wallpaper: [2.4, 2.6], paint: [3.6, 2.9], tile: [3, 3], pooltile: [3, 3], checker: [3.2, 3.2], white: [2.4, 2.4], concrete: [4, 4], concretef: [4, 4], panel: [2.4, 2.4], plaster: [3, 3], black: [1.2, 1.2], drape: [2.4, 2.6], marble: [3, 3], carpet: [1.6, 1.6], lino: [2, 2], asphalt: [4, 4], grass: [3, 3], hedge: [2, 2], grate: [1, 1], acoustic: [2.4, 2.4], facade: [6, 5.6], prop: [1, 1], wood: [1, 1], path: [2, 2], siding: [2.4, 2.4], cloud: [6.8, 3.4], candy: [2, 2] };
const sheets = new Map(), props = new Map();
async function one(n) {
  const [map, normalMap, roughnessMap] = await Promise.all(['d', 'n', 'r'].map(s => texture(`tex/${n}_${s}.webp`))), size = SIZE[n]; map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, normalMap, roughnessMap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; t.repeat.set(1 / size[0], 1 / size[1]); } return { map, normalMap, roughnessMap, size };
}
export const loadSheet = n => { if (!sheets.has(n)) { const o = { p: track(one(n)) }; o.p.then(v => o.v = v); sheets.set(n, o); } return sheets.get(n).p; };
export const sheet = n => sheets.get(n).v;
export function dropSheets(keep) { for (const [k, o] of sheets) if (o.v && !keep.includes(k)) { o.v.map.dispose(); o.v.normalMap.dispose(); o.v.roughnessMap.dispose(); sheets.delete(k); } }
async function prop(n) {
  const b = await (await fetch(`assets/prop/${n}.bin`)).arrayBuffer(), hl = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl)).trim()), o = 4 + hl, box = new THREE.Box3();
  const seenX = new Map(), tx = (r, srgb) => { if (!r) return null; const k = r[0] + '|' + !!srgb; if (!seenX.has(k)) seenX.set(k, tx1(r, srgb)); return seenX.get(k); }, tx1 = async (r, srgb) => { const im = shrink(await createImageBitmap(new Blob([new Uint8Array(b, o + r[0], r[1])], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })), t = new THREE.Texture(im); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t; };
  const parts = await Promise.all(h.parts.map(async p => {
    const geo = p.lod.map(l => { const g = new THREE.BufferGeometry(), at = (T, a, c) => new T(b.slice(o + a, o + a + c * T.BYTES_PER_ELEMENT)); g.setAttribute('position', new THREE.BufferAttribute(at(Float32Array, l.p, l.nv * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(at(Int16Array, l.n, l.nv * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(at(Float32Array, l.u, l.nv * 2), 2)); g.setIndex(new THREE.BufferAttribute(at(l.s ? Uint16Array : Uint32Array, l.i, l.ni), 1)); g.computeBoundingBox(); return g; });
    box.union(geo[0].boundingBox); const [d, nm, a] = await Promise.all([tx(p.tex.d, 1), tx(p.tex.n), tx(p.tex.a)]);
    return { geo, mv: p.mv, mat: patch(new THREE.MeshStandardMaterial({ map: d, normalMap: nm, roughnessMap: a, metalnessMap: a, color: new THREE.Color().fromArray(p.col), roughness: p.r, metalness: a ? p.m : 0, alphaTest: p.cut ? .5 : 0, side: p.two || p.cut ? 2 : 0 }), { macro: .15, nocau: 1, det: .2, arm: a ? 1 : 0 }) };
  }));
  const c = box.getCenter(new THREE.Vector3()); if (Math.abs(c.z) > 1) { for (const p of parts) for (const g of p.geo) { g.translate(-c.x, 0, -c.z); } box.translate(new THREE.Vector3(-c.x, 0, -c.z)); } return { parts, mv: h.mv, box, size: box.getSize(new THREE.Vector3()) };
}
export const loadProp = n => { if (!props.has(n)) { const o = { p: track(prop(n)) }; o.p.then(v => o.v = v); props.set(n, o); } return props.get(n).p; };
export const getProp = n => props.get(n)?.v;
export function propMesh(n) { const g = new THREE.Group(), q = getProp(n), piv = (q?.mv || []).map(v => { const o = new THREE.Group(); o.position.fromArray(v.at); g.add(o); return { o, ...v, t: 0, to: 0 }; }); if (piv.length) g.userData.mv = piv; if (q) for (const p of q.parts) { const m = new THREE.Mesh(p.geo[0], p.mat); m.castShadow = m.receiveShadow = true; if (p.mv !== undefined) { m.position.fromArray(q.mv[p.mv].at).negate(); piv[p.mv].o.add(m); } else g.add(m); } return g; }
