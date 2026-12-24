// Процедурные PBR-текстуры: цвет, нормаль и шероховатость считаются из одной карты высот.
import * as THREE from 'three';
import { rng } from './map.js';
const S = 1024, m = S - 1;
let N1, N2, N3;                         // тайлящиеся шумы: крупный, мелкий, трещины

function noise(seed, oct, base) {
  const r = rng(seed), out = new Float32Array(S * S); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const n = base << o, g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = r(); tot += amp; const k = n / S;
    for (let y = 0; y < S; y++) { const fy = y * k, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = y0 * n, b = ((y0 + 1) % n) * n; for (let x = 0; x < S; x++) { const fx = x * k, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % n, p = g[a + x0] + (g[a + x1] - g[a + x0]) * sx, q = g[b + x0] + (g[b + x1] - g[b + x0]) * sx; out[y * S + x] += (p + (q - p) * sy) * amp; } }
    amp *= .5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
export function initNoise() {
  N1 = noise(11, 6, 4); N2 = noise(23, 3, 128); N3 = noise(37, 5, 6);
  const d = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { d[i * 4] = N1[i] * 255; d[i * 4 + 1] = N3[i] * 255; d[i * 4 + 2] = N2[i] * 255; d[i * 4 + 3] = 255; }
  return tex(d, false);
}
function tex(d, srgb, clampY) { const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.wrapT = clampY ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
const n1 = (x, y) => N1[(y & m) * S + (x & m)], n2 = (x, y) => N2[(y & m) * S + (x & m)], n3 = (x, y) => N3[(y & m) * S + (x & m)];
const mix = (a, b, t) => a + (b - a) * t, sat = x => x < 0 ? 0 : x > 1 ? 1 : x, ss = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const crack = (x, y) => { const v = Math.abs(n3(x, y) - .5) * 2; return 1 - ss(0, .022, v); };

// f(x, y, o): o.c = [r,g,b] 0..1, o.h высота, o.r шероховатость. y растёт вверх.
function build(size, f, { bump = 1, clampY = false } = {}) {
  const C = new Uint8Array(S * S * 4), R = new Uint8Array(S * S * 4), N = new Uint8Array(S * S * 4), H = new Float32Array(S * S), o = { c: [0, 0, 0], h: 0, r: .5 };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { f(x, y, o); const i = (y * S + x) * 4; C[i] = sat(o.c[0]) * 255; C[i + 1] = sat(o.c[1]) * 255; C[i + 2] = sat(o.c[2]) * 255; C[i + 3] = 255; R[i] = 255; R[i + 1] = sat(o.r) * 255; R[i + 2] = 0; R[i + 3] = 255; H[y * S + x] = o.h; }
  const k = bump * S / size[0] / 100;     // высота в сантиметрах
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const l = H[y * S + ((x - 1) & m)], r = H[y * S + ((x + 1) & m)], d = H[(clampY ? Math.max(0, y - 1) : (y - 1) & m) * S + x], u = H[(clampY ? Math.min(m, y + 1) : (y + 1) & m) * S + x]; const nx = (l - r) * k, ny = (d - u) * k, q = 1 / Math.sqrt(nx * nx + ny * ny + 1), i = (y * S + x) * 4; N[i] = (nx * q * .5 + .5) * 255; N[i + 1] = (ny * q * .5 + .5) * 255; N[i + 2] = (q * .5 + .5) * 255; N[i + 3] = 255; }
  return { size, map: tex(C, true, clampY), roughnessMap: tex(R, false, clampY), normalMap: tex(N, false, clampY) };
}
const set = (o, r, g, b, k = 1) => { o.c[0] = r * k; o.c[1] = g * k; o.c[2] = b * k; };

const tiles = (n, col, grout, gl) => (x, y, o) => {        // кафель: у каждой плитки свой наклон и тон
  const u = x / S * n, v = y / S * n, i = u | 0, j = v | 0, fu = u - i, fv = v - j, e = Math.min(fu, fv, 1 - fu, 1 - fv), g = ss(.018, .045, e), a = hash(i, j), b = hash(j + 9, i), t = .93 + a * .09, d = n1(x, y), dirt = sat((1 - g) * .8 + ss(.52, .75, d) * .35);
  const chip = b > .965 && e < .16 + n2(x, y) * .1 ? 1 : 0;
  set(o, mix(grout[0], col[0] * t, g), mix(grout[1], col[1] * t, g), mix(grout[2], col[2] * t, g)); for (let k = 0; k < 3; k++) o.c[k] = mix(o.c[k], [.34, .3, .22][k], dirt * .5); if (chip) set(o, .5, .44, .38);
  o.h = g * .22 + (fu - .5) * (a - .5) * .12 + (fv - .5) * (b - .5) * .12 - chip * .2; o.r = mix(.9, gl + d * .16, g) + chip * .5;
};
const SHEETS = {
  wallpaper: () => build([1.2, 2.6], (x, y, o) => {
    const Y = y / S * 2.6, X = x / S * 1.2, d = n1(x, y >> 1), f = n2(x, y);
    if (Y < .16) { set(o, .23, .13, .075, .8 + f * .3); o.h = .9 - ss(.13, .16, Y) * .5; o.r = .42 + d * .2; }
    else if (Y < .86) { const p = (X / .4) % 1, q = (Y - .16) / .7, e = Math.min(p, 1 - p) * .4, e2 = Math.min(q, 1 - q) * .7, b = ss(.035, .055, Math.min(e, e2)), g = n1(x * 5, y >> 2); set(o, .33, .19, .1, .62 + g * .55 + f * .08); o.h = b * .5 + g * .04; o.r = .3 + d * .3; }
    else if (Y < .93) { set(o, .27, .155, .085, .75 + f * .25); o.h = .9 - Math.abs(Y - .895) * 9; o.r = .33 + d * .2; }
    else { const px = (X / .3) % 1 - .5, py = ((Y - .93) / .38) % 1 - .5, st = ss(.44, .47, Math.abs(px)), a = Math.atan2(py, px * .8), rr = Math.hypot(px * .8, py), da = ss(.02, .0, Math.abs(rr - .2 - .085 * Math.cos(a * 4)) - .012) + ss(.02, 0, rr - .05) + ss(.015, 0, Math.abs(rr - .11) - .008), pat = sat(da), stain = ss(.5, .72, n1(x + 200, (y >> 1) + 90)); set(o, mix(.70, .60, pat), mix(.57, .45, pat), mix(.31, .2, pat), .92 + f * .1); if (st > 0) for (let k = 0; k < 3; k++) o.c[k] *= 1 - st * .16; for (let k = 0; k < 3; k++) o.c[k] *= 1 - stain * [.22, .3, .38][k]; const seam = X < .006 ? 1 : 0; o.h = pat * .05 + f * .02 - seam * .08; o.r = .62 + pat * -.14 + d * .2; }
  }, { clampY: true, bump: .9 }),
  paint: () => build([3, 2.9], (x, y, o) => {
    const Y = y / S * 2.9, d = n1(x, y), f = n2(x, y), chip = ss(.62, .645, n3(x + 77, y) * .72 + f * .28), line = Y > 1.6 && Y < 1.64;
    if (Y < .12) { set(o, .2, .12, .07, .8 + f * .3); o.h = .8; o.r = .5; }
    else if (Y < 1.6) { set(o, .29, .42, .32, .86 + d * .28); o.h = .09 + n1(x * 2, y * 8) * .05; o.r = .2 + d * .22; if (chip) { set(o, .66, .63, .54, .8 + f * .3); o.h = 0; o.r = .92; } }
    else if (line) { set(o, .19, .25, .2); o.h = .1; o.r = .3; }
    else { set(o, .74, .72, .63, .85 + d * .2); o.h = f * .04; o.r = .9; }
    const run = ss(.6, .8, n1(x * 3, y >> 4)) * ss(0, 1.2, Y) * .3; for (let k = 0; k < 3; k++) o.c[k] *= 1 - run * [.35, .5, .65][k]; const c = crack(x, y); o.h -= c * .16; for (let k = 0; k < 3; k++) o.c[k] *= 1 - c * .6;
  }, { clampY: true }),
  tile: () => build([1.2, 1.2], tiles(8, [.8, .87, .82], [.42, .41, .36], .08)),
  pooltile: () => build([1.2, 1.2], tiles(24, [.62, .8, .78], [.5, .52, .48], .16)),
  checker: () => build([1.6, 1.6], (x, y, o) => { tiles(4, [1, 1, 1], [.3, .28, .24], .14)(x, y, o); const c = ((x * 4 / S | 0) + (y * 4 / S | 0)) & 1; for (let k = 0; k < 3; k++) o.c[k] *= c ? [.62, .57, .46][k] : [.3, .15, .11][k]; }),
  white: () => build([1.2, 1.2], (x, y, o) => { tiles(2, [.86, .87, .86], [.74, .75, .74], .22)(x, y, o); }, { bump: .3 }),
  concrete: () => build([3, 3], (x, y, o) => { const d = n1(x, y), f = n2(x, y), p = ss(.76, .8, f) * .5, e = Math.min((x / S * 2) % 1, (y / S) % 1), j = 1 - ss(.004, .01, e), hole = Math.hypot(((x / S * 2) % 1) - .5, ((y / S * 2) % 1) - .5) < .016 ? 1 : 0, c = crack(x + 300, y + 111), w = ss(.5, .75, n1(x * 2 + 50, (y >> 3) + 400)); set(o, .43, .42, .385, .68 + d * .5 + f * .12); for (let k = 0; k < 3; k++) o.c[k] *= 1 - w * [.35, .42, .5][k] - j * .3 - c * .5 - hole * .7; o.h = d * .25 + f * .05 - p * .3 - j * .3 - hole * .9 - c * .3; o.r = .82 + d * .15 - w * .3; }),
  panel: () => build([2.4, 2.4], (x, y, o) => { const u = (x / S * 2) % 1, v = y / S, e = Math.min(u, 1 - u) * 1.2, e2 = Math.min(v, 1 - v) * 2.4, g = ss(.004, .01, Math.min(e, e2)), d = n1(x, y), f = n2(x, y), sc = ss(.74, .78, n1(x * 7, y >> 3)) * .1; set(o, .74, .78, .77, (.35 + .65 * g) * (.93 + d * .12) - sc); o.h = g * .4 + f * .006; o.r = .24 + d * .25 + (1 - g) * .4; }),
  plaster: () => build([3, 3], (x, y, o) => { const d = n1(x, y), f = n2(x, y); set(o, .82, .82, .79, .93 + d * .1); o.h = f * .05 + d * .08; o.r = .86; }, { bump: .7 }),
  black: () => build([3, 3], (x, y, o) => { set(o, .05, .045, .045, .7 + n1(x, y) * .6); o.h = n2(x, y) * .05; o.r = .95; }),
  drape: () => build([1.6, 3], (x, y, o) => { const w = x / S * Math.PI * 2, a = Math.sin(w * 8 + n1(x, y >> 4) * 3), f = n2(x, y); set(o, .42, .045, .05, .45 + a * .3 + f * .25); o.h = a * 3 + f * .06; o.r = .95; }, { clampY: true, bump: .8 }),
  marble: () => build([1.8, 1.8], (x, y, o) => { const t = n1(x, y), v = Math.abs(Math.sin((n1(x + 100, y) * 6 + x / S * 6.283) + t * 5)), l = 1 - ss(0, .14, v), e = Math.min((x / S * 2) % 1, (y / S * 2) % 1), j = 1 - ss(.003, .008, e); set(o, .72, .67, .6, .82 + t * .3 - l * .35 - j * .4); o.h = -j * .2; o.r = .1 + t * .2 + j * .5; }),
  carpet: () => build([1.8, 1.8], (x, y, o) => {
    const u = (x / S * 2) % 1 - .5, v = (y / S * 2) % 1 - .5, f = n2(x * 2, y * 2), d = n1(x, y), a = Math.abs(u) + Math.abs(v), r = Math.hypot(u, v), ring = Math.abs(a - .4) < .035 || Math.abs(a - .22) < .018, th = Math.atan2(v, u), fl = r < .12 + .045 * Math.cos(th * 8), cor = Math.hypot(Math.abs(u) - .5, Math.abs(v) - .5) < .13;
    let c = [.27, .05, .045]; if (ring) c = [.55, .38, .15]; if (fl) c = [.5, .3, .1]; if (cor) c = [.1, .13, .1]; const w = ss(.48, .72, d); set(o, c[0], c[1], c[2], .62 + f * .75); for (let k = 0; k < 3; k++) o.c[k] *= 1 - w * .45; o.h = f * .35 + ((x ^ y) & 1) * .03; o.r = .97 - w * .12;
  }),
  lino: () => build([2, 2], (x, y, o) => { const d = n1(x, y), f = n2(x, y), s = n2(x * 3 + 7, y * 3), sc = ss(.75, .8, n1(x * 9, y >> 2)) * .12, e = x / S < .004 ? 1 : 0; set(o, .42, .29, .19, .76 + d * .32 + (s > .7 ? .22 : s < .3 ? -.18 : 0) + sc); o.h = f * .015 - e * .1; o.r = .24 + d * .4 + sc; }, { bump: .6 }),
  asphalt: () => build([3, 3], (x, y, o) => { const d = n1(x, y), f = n2(x, y), w = ss(.47, .6, d), c = crack(x, y + 50); set(o, .13, .13, .135, .7 + f * .7); for (let k = 0; k < 3; k++) o.c[k] *= 1 - w * .45 - c * .5; o.h = f * .4 * (1 - w) - c * .5; o.r = mix(.93, .1, w); }),
  grass: () => build([2.4, 2.4], (x, y, o) => { const d = n1(x, y), f = n2(x * 2, y), g = n2(x, y * 3 + 40); set(o, .1 + g * .1, .125 + f * .1, .05 + g * .03, .6 + d * .8); if (n3(x + 9, y + 9) > .63) set(o, .24, .15, .07, .5 + f * .7); o.h = f * 1.6 + g; o.r = .95; }),
  hedge: () => build([2, 2], (x, y, o) => { const f = n2(x, y), g = n2(x + 51, y + 13), d = n1(x * 2, y * 2), l = f * g; set(o, .07, .115, .045, .25 + l * 2.6 * (.5 + d)); o.h = l * 5 + d * 5; o.r = .75; }, { bump: .5 }),
  grate: () => build([.8, .8], (x, y, o) => { const u = (x / S * 20) % 1, v = (y / S * 5) % 1, b = u < .32 || v < .13, d = n1(x, y), f = n2(x, y), ru = ss(.48, .62, d); if (b) { set(o, mix(.33, .3, ru), mix(.33, .16, ru), mix(.32, .08, ru), .7 + f * .4); o.h = 1.2; o.r = mix(.35, .9, ru); } else { set(o, .012, .012, .012); o.h = 0; o.r = 1; } }, { bump: .5 }),
  acoustic: () => build([1.2, 1.2], (x, y, o) => { const u = (x / S * 2) % 1, v = (y / S * 2) % 1, e = Math.min(u, v, 1 - u, 1 - v), g = ss(.02, .034, e), f = n2(x, y), d = n1(x, y), h = f > .66 ? 1 : 0, st = ss(.6, .68, d) * (1 - ss(.7, .82, d) * .6); set(o, .76, .74, .67, .9 + d * .12 - h * .3); if (g < .5) set(o, .82, .82, .8); for (let k = 0; k < 3; k++) o.c[k] *= 1 - st * [.22, .38, .56][k]; o.h = g * -.5 - h * .15; o.r = g < .5 ? .4 : .95; }),
  facade: () => build([6, 5.6], (x, y, o) => {
    const u = (x / S * 2) % 1, v = (y / S * 2) % 1, i = x / S * 2 | 0, j = y / S * 2 | 0, d = n1(x, y), f = n2(x, y), e = Math.min(u, v, 1 - u, 1 - v), g = ss(.006, .014, e), w = u > .28 && u < .72 && v > .32 && v < .82, fr = w && (u < .3 || u > .7 || v < .345 || v > .795 || Math.abs(u - .52) < .009); set(o, .5, .49, .44, (.4 + .6 * g) * (.72 + d * .45 + f * .08)); o.h = g * 1.5; o.r = .9;
    const run = u > .27 && u < .73 && v < .32 ? ss(.4, .7, n1(x * 4, y >> 5)) * .4 : 0; for (let k = 0; k < 3; k++) o.c[k] *= 1 - run; if (w) { o.h = -3; o.r = .06; set(o, .03, .035, .04, .7 + d); if ((i + j) === 1) set(o, .3, .2, .09, .5 + v * .5); if (fr) { set(o, .55, .52, .45); o.r = .6; o.h = -1.5; } }
  }, { bump: .5 }),
  skin: () => build([.5, .5], (x, y, o) => { const d = n1(x * 2, y * 2), f = n2(x, y), v = Math.abs(n3(x, y) - .5), ve = 1 - ss(0, .03, v); set(o, .56, .5, .44, .6 + d * .55); o.c[0] -= ve * .12; o.c[1] -= ve * .16; o.c[2] -= ve * .07; o.h = f * .1 + ve * .1 + d * .12; o.r = .34 + d * .3; }),
  prop: () => build([1, 1], (x, y, o) => { const d = n1(x, y), f = n2(x, y), sc = ss(.75, .8, n1(x * 8, y >> 2)); set(o, 1, 1, 1, .74 + d * .34 - sc * .15 + f * .05); o.h = f * .02 + d * .05; o.r = .55 + d * .45; }),
};
const cache = new Map();
export function sheet(name) { if (!cache.has(name)) cache.set(name, SHEETS[name]()); return cache.get(name); }
export function dropSheets(keep) { for (const [k, v] of cache) if (!keep.includes(k)) { v.map.dispose(); v.normalMap.dispose(); v.roughnessMap.dispose(); cache.delete(k); } }
