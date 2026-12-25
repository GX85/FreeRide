// Безликий: высокий манекен на шарнирах. Собран кодом, чужих файлов и чужих персонажей нет.
// Фокусник: быстрый, делает копии, на каждом этаже в новой одежде, внутри головы пусто и черно.
import * as THREE from 'three';
import { patch } from './gfx.js';
import { rng } from './map.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const UP = V(0, 1, 0), TAU = Math.PI * 2, _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;

// ---------- геометрия ----------
// оболочка по кольцам [y, rx, rz, cx, cz, угловатость]; cell: место в атласе; dent добавляет рельеф
function loft(rings, { seg = 36, sub = 7, cell = 0, dent } = {}) {
  seg = Math.max(8, Math.round(seg * .65)); sub = Math.max(2, Math.round(sub * .55));
  const R = []; for (let i = 0; i < rings.length - 1; i++) for (let s = 0; s < sub; s++) { const t = s / sub, a = rings[Math.max(0, i - 1)], b = rings[i], c = rings[i + 1], d = rings[Math.min(rings.length - 1, i + 2)]; R.push([0, 1, 2, 3, 4, 5].map(k => { const [A, B, C, D] = [a, b, c, d].map(q => q[k] ?? (k === 5 ? 1 : 0)); return .5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t * t + (3 * B - A - 3 * C + D) * t * t * t); })); } R.push([0, 1, 2, 3, 4, 5].map(k => rings.at(-1)[k] ?? (k === 5 ? 1 : 0)));
  const p = [], u = [], ix = [], y0 = R[0][0], y1 = R.at(-1)[0]; R.forEach(([y, rx, rz, cx, cz, e]) => { for (let a = 0; a <= seg; a++) { const g = a / seg * TAU, c = pw(Math.cos(g), e), s = pw(Math.sin(g), e), v = V(cx + Math.max(1e-4, rx) * c, y, cz + Math.max(1e-4, rz) * s); dent?.(v, g); p.push(v.x, v.y, v.z); u.push((cell % 4 + .02 + .96 * a / seg) / 4, (y - y0) / (y1 - y0)); } });
  const n = seg + 1; for (let r = 0; r < R.length - 1; r++) for (let a = 0; a < seg; a++) { const i = r * n + a; ix.push(i, i + n, i + 1, i + 1, i + n, i + n + 1); } return seam(mesh(p, u, ix), n, R.length);
}
const mesh = (p, u, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
const seam = (g, n, rows) => { const N = g.attributes.normal; for (let r = 0; r < rows; r++) { const a = r * n, b = a + n - 1, v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } return g; };
const merge = l => { const p = [], n = [], u = [], ix = []; for (const g of l) { const o = p.length / 3; for (const v of g.attributes.position.array) p.push(v); for (const v of g.attributes.normal.array) n.push(v); for (const v of g.attributes.uv.array) u.push(v); for (const v of g.index.array) ix.push(o + v); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; };
const gs = (x, s) => Math.exp(-((x / s) ** 2));

// половина головы: s = 1 правая, -1 левая; шов по лицу рваный, петля на затылке
const HX = .088, HY = .152, HZ = .112, jag = y => .007 * Math.sin(y * 7 + 1) + .0035 * Math.sin(y * 23) + .0022 * Math.sin(y * 61 + 2) + .0012 * Math.sin(y * 139);
function skull(P, k = 1) {                // точка единичной сферы -> гладкая голова без лица
  let { x, y, z } = P; const jaw = ss(.2, -.95, y), f = ss(-.1, .8, z), r = Math.max(1e-4, Math.hypot(x, z)), q = r ** (y < 0 ? .74 : .92) / r; x *= q; z *= q; let X = x * HX * (1 - .27 * jaw), Y = y * HY, Z = z * HZ * (1 - .2 * jaw) + .014 * jaw;
  Z -= f * (.0085 * (gs(x - .42, .24) + gs(x + .42, .24)) * gs(y - .12, .2) - .007 * gs(x, .16) * gs(y + .12, .3)); return V(X * k, Y * k, Z * k);      // еле заметные вмятины там, где должны быть глаза
}
function half(s, k, inner) {
  const NT = 72, NP = 26, p = [], u = [], ix = [], n = [], O = V(0, 0, 0), sm = (th, ph) => skull(V(s * Math.sin(ph) * Math.sin(th), Math.cos(th), Math.cos(ph) * Math.sin(th)), k); for (let j = 0; j <= NT; j++) for (let i = 0; i <= NP; i++) { const th = j / NT * Math.PI, ph = (i / NP) ** 1.5 * Math.PI, y = Math.cos(th), r = Math.sin(th), P = V(s * Math.sin(ph) * r, y, Math.cos(ph) * r), v = skull(P, k); const t1 = clamp(th, .03, Math.PI - .03), nn = sm(t1 + .02, ph).sub(sm(t1 - .02, ph)).cross(sm(t1, ph + .02).sub(sm(t1, ph - .02))).normalize(); if (nn.dot(v) < 0) nn.negate(); if (inner) nn.negate(); n.push(nn.x, nn.y, nn.z); v.x += (jag(y) + s * .0007) * ss(.4, 0, ph) * ss(0, .3, r); p.push(v.x, v.y, v.z); u.push(.5 + s * ph / Math.PI * .5, 1 - j / NT); }
  for (let j = 0; j < NT; j++) for (let i = 0; i < NP; i++) { const a = j * (NP + 1) + i, b = a + 1, c = a + NP + 1, d = c + 1; (s > 0) !== !!inner ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c); } const g = mesh(p, u, ix); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g;
}
const capsule = (r0, r1, L, cell) => loft([[-r0 * .9, 0, 0], [-r0 * .55, r0 * .82, r0 * .82], [0, r0, r0], [L * .5, mix(r0, r1, .4) * .95, mix(r0, r1, .4) * .95], [L, r1, r1], [L + r1 * .6, r1 * .75, r1 * .75], [L + r1, 0, 0]], { seg: 12, sub: 2, cell });
function handGeo(e) {                     // ладонь и пять длинных пальцев, растёт вниз по +y
  const l = [loft([[-.012, 0, 0], [0, .021, .015], [.03, .028, .015], [.075, .037, .0135], [.1, .037, .0125], [.112, .03, .009], [.116, 0, 0]], { seg: 22, sub: 4, cell: 1 })], o = new THREE.Object3D(), put = (g, x, y, z, rz, rx = 0) => { o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.updateMatrix(); l.push(g.applyMatrix4(o.matrix)); };
  for (let i = 0; i < 4; i++) { const x = e * (-.027 + i * .018), a = -e * (-.1 + i * .07), L = [.05, .058, .055, .044][i], b = .1 + i * .05, y = .106 - Math.abs(i - 1.4) * .004; let P = V(x, y, 0), rx = b; for (let k = 0; k < 3; k++) { const q = L * [1, .82, .62][k], w = .0088 - k * .0013; put(capsule(w, w * .88, q, 1), P.x, P.y, P.z, a, rx); P = P.clone().add(V(0, q + w * .9, 0).applyEuler(new THREE.Euler(rx, 0, a))); rx += .2 + i * .04; } }
  { let P = V(-e * .03, .035, .006), rx = .25; for (let k = 0; k < 3; k++) { const q = [.04, .042, .03][k], a = e * (.75 - k * .22); put(capsule(.0105 - k * .0014, .0092 - k * .0014, q, 1), P.x, P.y, P.z, a, rx); P = P.clone().add(V(0, q + .008, 0).applyEuler(new THREE.Euler(rx, 0, a))); rx += .15; } } return merge(l);
}
function limb(r, L, cell, { bulge = 0, at = .3, fz = 1, back = 0 } = {}) {   // от сустава вниз по +y, концы утоплены в шарнир
  const [a, b] = r, w = t => mix(a, b, t) * (1 + bulge * gs(t - at, .2)), k = [.0, .04, .12, .3, .5, .7, .86, .95, 1]; return loft([[.012, a * .55, a * .55 * fz], ...k.slice(1, -1).map(t => [L * t, w(t) * (t < .06 ? .92 : 1), w(t) * fz * (t < .06 ? .92 : 1), 0, -back * gs(t - at, .22)]), [L - .012, b * .55, b * .55 * fz]], { cell, seg: 30, sub: 5 });
}
const footGeo = () => loft([[-.05, 0, 0, 0, 0], [-.045, .026, .02, 0, .0], [.0, .034, .034, 0, .004], [.06, .037, .03, 0, .006], [.12, .044, .021, 0, .012], [.17, .043, .015, 0, .018], [.2, .03, .011, 0, .021], [.21, 0, 0, 0, .022]], { seg: 24, sub: 5, cell: 2 });

// ---------- пластик: желтизна, грязь в швах, трещины ----------
function maps(W, H, cols, seed, head) {
  const r = rng(seed), mk = f => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); c.width = W / 2; c.height = H / 2; g.scale(.5, .5); g.fillStyle = f; g.fillRect(0, 0, W, H); return [c, g]; }, [c, g] = mk('#b9aa8c'), [b, h] = mk('#909090'), cw = W / cols;
  const spot = (q, x, y, s, col, a) => { const G = q.createRadialGradient(x, y, 0, x, y, s); G.addColorStop(0, col + a + ')'); G.addColorStop(1, col + '0)'); q.fillStyle = G; q.fillRect(x - s, y - s, s * 2, s * 2); };
  for (let i = 0; i < 420; i++) spot(g, r() * W, r() * H, 30 + r() * 170, ['rgba(232,222,198,', 'rgba(150,118,78,', 'rgba(104,84,62,', 'rgba(184,166,134,'][i % 4], .05 + r() * .12);
  for (let i = 0; i < 34e3; i++) { const x = r() * W, y = r() * H, s = .5 + r() * 1.5; g.fillStyle = `rgba(${r() < .75 ? '58,42,28' : '244,236,216'},${.05 + r() * .16})`; g.fillRect(x, y, s, s); }
  for (let i = 0; i < 260; i++) { const x = r() * W, y = r() * H, a = r() * 6.3, L = 10 + r() * 70; for (const [q, col] of [[g, `rgba(${r() < .5 ? '70,52,36' : '240,232,214'},${.12 + r() * .25})`], [h, 'rgba(70,70,70,.4)']]) { q.strokeStyle = col; q.lineWidth = .7 + r(); q.beginPath(); q.moveTo(x, y); q.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); q.stroke(); } }
  const crack = (x, y, a, n, w, d = 0) => { const P = [[x, y]]; for (let k = 0; k < n; k++) { a += (r() - .5) * 1.1; x += Math.cos(a) * (6 + r() * 12); y += Math.sin(a) * (6 + r() * 12); P.push([x, y]); if (d < 2 && r() < .13) crack(x, y, a + (r() < .5 ? 1 : -1) * (.5 + r() * .6), n * .5 | 0, w * .6, d + 1); } for (let k = 1; k < P.length; k++) { const q = w * (1 - k / P.length * .75); for (const [ctx, col, m] of [[g, 'rgba(120,92,62,.35)', 4], [g, 'rgba(14,8,6,.95)', 1], [h, '#181818', 1.6]]) { ctx.strokeStyle = col; ctx.lineWidth = q * m; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(...P[k - 1]); ctx.lineTo(...P[k]); ctx.stroke(); } } };
  for (let i = 0; i < (head ? 9 : 15); i++) crack(r() * W, r() * H, r() * 6.3, 10 + r() * 18 | 0, 1.6 + r() * 2.4);
  for (let i = 0; i < 34; i++) { const x = r() * W, y = r() * H, n = 4 + r() * 9; for (let k = 0; k < n; k++) spot(g, x + (r() - .5) * 120, y + (r() - .5) * 150, 14 + r() * 60, 'rgba(38,26,17,', .1 + r() * .2); }     // грязь пятнами
  for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, m = 6 + r() * 20; g.fillStyle = '#8d8272'; h.fillStyle = '#4a4a4a'; for (const q of [g, h]) { q.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28, d = m * (.5 + ((i * 7 + k * 13) % 10) / 14); q.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } q.fill(); } }     // сколы до гипса
  if (head) { for (let i = 0; i < 7; i++) crack(W / 2 + (r() - .5) * 20, H * (.25 + r() * .5), r() < .5 ? r() - .5 : Math.PI + r() - .5, 7 + r() * 12 | 0, 2.4); for (const e of [-1, 1]) spot(g, W / 2 + e * W * .068, H * .44, W * .075, 'rgba(70,50,36,', .42); }     // от шва расходятся трещины
  else for (let i = 0; i < cols; i++) { for (const [y0, y1] of [[0, .1], [1, .88]]) for (const q of [g]) { const G = q.createLinearGradient(0, H * y0, 0, H * y1); G.addColorStop(0, 'rgba(18,11,7,.95)'); G.addColorStop(.35, 'rgba(52,35,22,.55)'); G.addColorStop(1, 'rgba(70,50,32,0)'); q.fillStyle = G; q.fillRect(i * cw, Math.min(y0, y1) * H, cw, Math.abs(y1 - y0) * H); } for (let k = 0; k < 16; k++) { const x = (i + r()) * cw, L = 60 + r() * 330, G = g.createLinearGradient(0, 0, 0, L); G.addColorStop(0, 'rgba(34,21,13,.55)'); G.addColorStop(1, 'rgba(50,32,20,0)'); g.fillStyle = G; g.fillRect(x, 0, 1.5 + r() * 6, L); } }
  const T = (k, s) => { const t = new THREE.CanvasTexture(k); t.anisotropy = 8; if (s) t.colorSpace = THREE.SRGBColorSpace; return t; }; return [T(c, 1), T(b)];
}
function tagTex() { const c = document.createElement('canvas'); c.width = 256; c.height = 384; const g = c.getContext('2d'); g.fillStyle = '#c9b58c'; g.fillRect(0, 0, 256, 384); g.fillStyle = '#1a120c'; g.beginPath(); g.arc(128, 40, 13, 0, 7); g.fill(); g.strokeStyle = '#7d130e'; g.lineWidth = 7; g.strokeRect(20, 78, 216, 280); g.fillStyle = '#7d130e'; g.textAlign = 'center'; g.font = '700 46px serif'; g.fillText('УЦЕНКА', 128, 150); g.fillStyle = '#23160f'; g.font = '34px serif'; g.fillText('лица нет', 128, 222); g.font = '700 58px serif'; g.fillText('0 р.', 128, 310); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

// ---------- части ----------
const UA = .47, FA = .53, TH = .6, SH = .585;
let G0; function parts() {
  if (G0) return G0; const chest = loft([[-.05, .03, .02], [-.035, .085, .06], [.02, .112, .076, 0, .002], [.12, .142, .098, 0, .01, .92], [.22, .165, .108, 0, .014, .88], [.31, .172, .096, 0, .004, .86], [.37, .15, .076, 0, -.006, .9], [.41, .085, .056, 0, -.01], [.435, .05, .045, 0, -.008], [.445, .02, .02, 0, -.008]], { cell: 3, seg: 48, dent: (v, g) => { const f = Math.max(0, Math.sin(g)), b = Math.max(0, -Math.sin(g)); v.z += f * .014 * (gs(v.x - .068, .05) + gs(v.x + .068, .05)) * gs(v.y - .235, .06); v.z += b * .012 * gs(v.x, .018) * ss(-.02, .1, v.y); } });
  const belly = loft([[-.02, .03, .03], [0, .086, .066], [.05, .094, .07], [.1, .1, .07], [.13, .09, .062], [.145, .03, .03]], { cell: 0, seg: 40 }), pelvis = loft([[-.115, .02, .02], [-.1, .062, .05], [-.05, .125, .082, 0, -.006], [.01, .142, .09, 0, -.008], [.07, .118, .078], [.1, .09, .064], [.112, .03, .03]], { cell: 2, seg: 44, dent: (v, g) => { const k = ss(-.03, -.11, v.y); v.y += .03 * k * gs(Math.abs(v.x) - .1, .05); } });
  const neck = loft([[-.02, .044, .042], [.0, .04, .039], [.05, .03, .031], [.1, .029, .031], [.13, .034, .036]], { cell: 1, seg: 28 }), ball = new THREE.SphereGeometry(1, 14, 10);
  return G0 = { chest, belly, pelvis, neck, ball, ua: limb([.047, .035], UA, 0, { bulge: .1, at: .22 }), fa: limb([.037, .023], FA, 1, { bulge: .16, at: .2 }), th: limb([.079, .05], TH, 2, { bulge: .06, at: .25, fz: 1.06 }), sh: limb([.049, .027], SH, 3, { bulge: .24, at: .26, back: .012 }), hand: [handGeo(1), handGeo(-1)], foot: footGeo(), half: [half(1, 1), half(-1, 1)], in: [half(1, .955, 1), half(-1, .955, 1)], skin: maps(2048, 1024, 4, 21), hskin: maps(1024, 1024, 1, 58, 1), tag: tagTex() };
}
// ---------- тело ----------
// верх, низ, шляпа (0 нет, 1 цилиндр, 2 шапочка, 3 колпак, 4 капюшон); null: раздет
const LOOK = [[0x17141a, 0x121014, 1], [0x6f7f8c, 0x3b4650, 0], [0xc9a227, 0x6e5a14, 4], [0x6d86b8, 0x5a70a0, 3], [0x8a5a3c, 0x3a3f55, 0], [0xe8e4da, 0x2b2b30, 3], [0xb5651d, 0x3d4a5c, 2], [0x8c1c22, 0x151218, 2], [0xd96f32, 0x8a7a55, 0], [0x0e0e12, 0x0e0e12, 1], [0x23344f, 0x161c2b, 2], [0x3f6b52, 0x2a2a2a, 0], [null, null, 0], [null, 0x1d5c8c, 0], [0x7fb8b0, 0x6aa39b, 2]];
const HIP = .088, SHO = V(.205, .335, -.004), HINGE = -.1;
export class Faceless {
  constructor(scene, lit = true) {
    const P = parts(), M = m => lit ? patch(m, { macro: 0, nocau: 1 }) : m, pl = q => M(new THREE.MeshStandardMaterial({ map: q[0], bumpMap: q[1], bumpScale: 1.6, roughness: .4 })), sk = pl(P.skin), hs = pl(P.hskin), dk = M(new THREE.MeshStandardMaterial({ color: 0x15110e, roughness: .55, metalness: .35 })), vo = new THREE.MeshBasicMaterial({ color: 0x000000 });
    this.root = new THREE.Group(); const add = (g, m, p = this.root) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; p.add(o); return o; }, B = (p, r, x = 0, y = 0, z = 0) => { const o = add(P.ball, dk, p); o.scale.setScalar(r); o.position.set(x, y, z); return o; };
    this.chest = add(P.chest, sk); this.belly = add(P.belly, sk); this.pelvis = add(P.pelvis, sk); this.neck = add(P.neck, sk); B(this.chest, .056, 0, -.045); B(this.chest, .044, 0, .435, -.008); B(this.pelvis, .058, 0, .1); for (const e of [-1, 1]) { B(this.chest, .044, e * .182, SHO.y, SHO.z); B(this.pelvis, .058, e * HIP, -.075); } { const q = add(new THREE.CylinderGeometry(.013, .013, .1, 12), dk, this.chest); q.rotation.x = Math.PI / 2; q.position.set(0, .16, -.115); }
    this.limb = [[P.ua, P.fa], [P.ua, P.fa], [P.th, P.sh], [P.th, P.sh]].map((a, i) => a.map((g, k) => { const o = add(g, sk); B(o, i < 2 ? [.045, .033][k] : [.06, .046][k]); return o; })); this.end = [0, 1, 2, 3].map(i => { const o = add(i < 2 ? P.hand[i] : P.foot, sk); if (i < 2) o.scale.setScalar(1.22); B(o, i < 2 ? .0215 : .03); return o; });
    const tg = this.tag = add(new THREE.PlaneGeometry(.075, .112).translate(0, -.075, 0), M(new THREE.MeshStandardMaterial({ map: P.tag, side: 2, roughness: .9 })));
    const H = this.head = new THREE.Group(); this.root.add(H); this.hs = [0, 1].map(i => { const g = new THREE.Group(); g.position.z = HINGE; H.add(g); for (const [q, m] of [[P.half[i], hs], [P.in[i], vo]]) add(q, m, g).position.z = -HINGE; return g; });
    this.core = add(P.ball, new THREE.MeshBasicMaterial({ color: 0x000000 }), H); this.core.scale.set(.07, .125, .06); this.core.position.z = -.03;
    this.wear = []; this.hats = []; this.floorNo = -1; this.dress(-1);
    this.pos = V(); this.vel = V(); this.yaw = 0; this.ceil = 9; this.low = 0; this.k = 0; this.open = 0; this.op = 0; this.tilt = 0; this.tl = 0; this.t = Math.random() * 9; this.look = V(0, 1.6, 5); this.lk = this.look.clone(); this.lean = 0; this.scale = 1; this.org = V(); this.reach = null; this.glint = 0; this.shake = 0; this.tw = [0, 0, 0];
    this.feet = [0, 1, 2, 3].map(() => ({ p: V(), a: V(), b: V(), t: 1, d: .2 })); this.first = 1; scene.add(this.root);
  }
  // одежда своя на каждом этаже; -1: фрак и цилиндр фокусника
  dress(n) {
    if (n === this.floorNo && this.coat) return; this.floorNo = n; const [top, legs, hat] = n < 0 ? LOOK[0] : LOOK[(n + 1) % LOOK.length];
    if (!this.coat) {
      const mat = () => new THREE.MeshStandardMaterial({ roughness: .92, side: THREE.DoubleSide }); this.coat = mat(); this.pants = mat(); this.felt = mat();
      const on = (p, m, x, y, z) => { const o = new THREE.Mesh(p.geometry, m); o.scale.set(x, y, z); o.receiveShadow = true; o.frustumCulled = false; p.add(o); this.wear.push(o); };
      for (const p of [this.chest, this.belly]) on(p, this.coat, 1.1, 1.02, 1.14); on(this.pelvis, this.pants, 1.1, 1.02, 1.14);
      this.limb.forEach((a, i) => a.forEach((p, k) => on(p, i < 2 ? this.coat : this.pants, k ? 1.28 : 1.2, .96, k ? 1.28 : 1.2)));
      const hatMesh = (g, y, m = this.felt) => { const o = new THREE.Mesh(g, m); o.position.y = y; o.frustumCulled = false; this.head.add(o); return o; };
      this.hats = [[], [hatMesh(new THREE.CylinderGeometry(.085, .078, .19, 20), .235), hatMesh(new THREE.CylinderGeometry(.135, .135, .012, 24), .142)], [hatMesh(new THREE.SphereGeometry(.097, 18, 8, 0, TAU, 0, Math.PI / 2), .085)], [hatMesh(new THREE.ConeGeometry(.08, .26, 18), .27)], [hatMesh(new THREE.SphereGeometry(.14, 20, 12, Math.PI * .8, Math.PI * 1.4, 0, Math.PI * .68), .012)]];
    }
    this.coat.color.setHex(top ?? 0); this.pants.color.setHex(legs ?? 0); this.felt.color.setHex(hat === 1 ? 0x0c0b0b : top ?? legs ?? 0x222222);
    for (const o of this.wear) o.visible = (o.material === this.coat ? top : legs) !== null;
    this.hats.forEach((a, i) => a.forEach(o => { o.visible = i === hat; }));
  }
  set visible(v) { this.root.visible = v; if (!v) this.first = 1; } get visible() { return this.root.visible; }
  at(x, z, y = 0) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return V(this.pos.x + x * c + z * s, this.pos.y + y, this.pos.z - x * s + z * c); }
  home(i, sp) { const k = this.k, e = i % 2 ? -1 : 1, q = .13 + Math.min(.12, sp * .02), h = i < 2 ? this.at(e * .3, mix(.45, .82, k)) : this.at(e * mix(.1, .27, k), mix(0, -.3, k)); h.x += this.vel.x * q; h.z += this.vel.z * q; return h; }
  update(dt) {
    dt = Math.min(.1, dt); this.t += dt;
    const t = this.t, sp = this.vel.length(), kt = clamp(Math.max(this.low, (2.42 - this.ceil + .12) / .95), 0, 1); this.k += (kt - this.k) * Math.min(1, dt * 6); if (this.first) { this.k = kt; this.lk.copy(this.look); } const k = this.k; this.lk.lerp(this.look, Math.min(1, dt * 10)); this.op += (this.open - this.op) * Math.min(1, dt * 18); this.tl += (this.tilt - this.tl) * Math.min(1, dt * 9);
    if (Math.random() < dt * .7) this.twT = [Math.random() - .5, Math.random() - .5, Math.random() - .5]; if (this.twT) this.tw = this.tw.map((v, i) => v + (this.twT[i] - v) * Math.min(1, dt * 5)); const jit = this.shake, J = (f, s) => Math.sin(t * f + s) * jit, gait = sp > .3 ? Math.sin(t * Math.min(sp, 5) * 3.2) : 0, four = k > .5;
    const pv = this.pelvis; pv.position.copy(this.at(0, mix(0, -.12, k), mix(1.255, .78, k) - Math.abs(gait) * .02 + J(47, 1) * .012)); pv.rotation.set(mix(.02, .75, k) + this.lean * .5, this.yaw + gait * .1, gait * .05 + J(39, 2) * .03, 'YXZ'); pv.updateMatrix();
    const be = this.belly; be.position.copy(V(0, .1, 0).applyMatrix4(pv.matrix)); be.rotation.set(mix(.04, .95, k) + this.lean * .8, this.yaw, this.tw[0] * .06, 'YXZ'); be.updateMatrix();
    const ch = this.chest; ch.position.copy(V(0, .19, 0).applyMatrix4(be.matrix)); ch.rotation.set(mix(.05, 1.12, k) + this.lean + J(41, 3) * .04, this.yaw - gait * .16 + this.tw[1] * .1, this.tw[2] * .1 + J(43, 5) * .05, 'YXZ'); ch.updateMatrix();
    const A = V(0, .445, -.008).applyMatrix4(ch.matrix), fw = V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), H = A.clone().addScaledVector(UP, mix(.255, .16, k)).addScaledVector(fw, mix(.02, .2, k)); H.x += J(61, 1) * .015; H.y = Math.min(H.y + J(57, 4) * .012, this.pos.y + this.ceil - .19); if (this.headAt) H.lerp(this.headAt, this.headK ?? 1);
    const hd = this.head; hd.position.copy(H); const was = hd.quaternion.clone(); hd.quaternion.setFromRotationMatrix(_m.lookAt(this.lk, H, UP)).multiply(_q.setFromAxisAngle(V(0, 0, 1), this.tl + this.tw[0] * .25 + J(37, 6) * .16)).multiply(_q.setFromAxisAngle(V(1, 0, 0), J(41, 2) * .1)); if (!this.first && !this.headAt) hd.quaternion.slerpQuaternions(was, hd.quaternion.clone(), 1 - Math.exp(-dt * 11)); hd.updateMatrix();
    const nb = V(0, -.125, -.03).applyMatrix4(hd.matrix), nd = nb.clone().sub(A), nl = nd.length(); this.neck.position.copy(A); this.neck.quaternion.setFromUnitVectors(UP, nd.normalize()); this.neck.scale.set(1, clamp(nl / .115, .5, 6), 1); const o = this.op; this.hs[0].rotation.y = o * .95; this.hs[1].rotation.y = -o * .95; this.core.visible = o > .02;
    // руки и ноги: ступни и ладони стоят на полу и переставляются
    for (let i = 0; i < 4; i++) {
      const f = this.feet[i], arm = i < 2, e = i % 2 ? -1 : 1, S = arm ? V(e * SHO.x, SHO.y, SHO.z).applyMatrix4(ch.matrix) : V(e * HIP, -.085, 0).applyMatrix4(pv.matrix), up = arm ? .03 : .075; let hang = 0;
      if (arm && this.reach?.[i]) { f.p.lerp(this.reach[i], Math.min(1, dt * 16)); f.t = 1; hang = 2; }
      else if (arm && !four) { hang = 1; const sw = -e * gait * mix(.16, .1, k), g = this.at(e * (.27 + this.tw[i] * .04), .1 + sw + k * .5, S.y - this.pos.y - mix(.955, .78, k)); f.p.lerp(g, this.first ? 1 : Math.min(1, dt * 11)); f.t = 1; }
      else { const h = this.home(i, sp); h.y = (this.floor ? this.floor(h.x, h.z) : this.pos.y) + up; if (this.first) f.p.copy(h); else if (f.t < 1) { f.t = Math.min(1, f.t + dt / f.d); f.b.lerp(h, .25); const q = f.t * f.t * (3 - 2 * f.t); f.p.lerpVectors(f.a, f.b, q); f.p.y += Math.sin(f.t * Math.PI) * (.07 + sp * .025); if (f.t >= 1) this.onStep?.(f.p, sp); } else { const nx = this.feet[i ^ 1], dd = f.p.distanceTo(h); if (dd > .2 + sp * .07 && (nx.t >= 1 || dd > .8 + sp * .1)) { f.a.copy(f.p); f.b.copy(h); f.t = 0; f.d = clamp(.34 - sp * .038, .11, .34); } } }
      const [a, b] = arm ? [UA, FA] : [TH, SH], dv = f.p.clone().sub(S), L = clamp(dv.length(), .22, (a + b) * .998), dn = dv.normalize(), side = this.at(e, 0).sub(this.pos).setY(0), pole = arm ? side.multiplyScalar(four ? 1 : .35).addScaledVector(UP, four ? .8 : 0).addScaledVector(fw, four ? -.2 : -.9) : side.multiplyScalar(mix(.08, .8, k)).addScaledVector(fw, 1).addScaledVector(UP, k * .6); pole.addScaledVector(dn, -pole.dot(dn)).normalize();
      const ca = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), kn = S.clone().addScaledVector(dn, a * ca).addScaledVector(pole, a * Math.sqrt(1 - ca * ca)), tip = S.clone().addScaledVector(dn, L), [m0, m1] = this.limb[i], bone = (m, p, q) => { const y = q.clone().sub(p).normalize(), z = pole.clone().multiplyScalar(arm ? -1 : 1); z.addScaledVector(y, -z.dot(y)).normalize(); m.position.copy(p); m.quaternion.setFromRotationMatrix(_m.makeBasis(V().crossVectors(y, z), y, z)); }; bone(m0, S, kn); bone(m1, kn, tip);
      const E = this.end[i]; E.position.copy(tip); const flat = fw.clone().addScaledVector(side.normalize(), e * .0); if (arm) { const y = hang ? (hang === 2 ? tip.clone().sub(kn).normalize() : tip.clone().sub(kn).normalize().addScaledVector(UP, -.4).normalize()) : fw.clone().addScaledVector(UP, -.12).normalize(), z = hang ? this.at(-e, .25).sub(this.pos).setY(0) : V(0, -1, 0); z.addScaledVector(y, -z.dot(y)).normalize(); E.quaternion.setFromRotationMatrix(_m.makeBasis(V().crossVectors(y, z), y, z)); } else { const y = flat.setY(0).addScaledVector(UP, -.12 - Math.sin(f.t * Math.PI) * .7).normalize(), z = V(0, -1, 0); z.addScaledVector(y, -z.dot(y)).normalize(); E.quaternion.setFromRotationMatrix(_m.makeBasis(V().crossVectors(y, z), y, z)); }
      if (i === 1) { this.tag.position.copy(tip).add(this.at(-.045, .03).sub(this.pos).setY(0)); this.tag.rotation.set(0, this.yaw + .4 + Math.sin(t * 1.7) * .3, Math.sin(t * 2.3) * .2); }
    }
    this.first = 0; const s = this.scale; this.root.scale.setScalar(s); this.root.position.copy(this.org).multiplyScalar(1 - s); this.root.updateMatrixWorld(true);
  }
}
