// Тайлящийся шум для тумана, воды, луж и грязи. Сами материалы: сканы, см. assets.js.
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
