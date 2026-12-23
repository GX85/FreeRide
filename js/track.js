'use strict';
const STEP = 8, G = 1100;
function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const smooth = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const M = 50; // единиц физики в одном метре
const HALF = 170; // половина ширины трассы
/** Собирает трассу из секций. Высоты лежат в массиве h с шагом STEP, ось Y направлена вниз. */
function makeTrack(def) {
  const r = rng(def.seed), h = [0], gaps = [], jumps = [], coins = [], safe = [], rocks = [];
  let y = 0, lane = 0;
  const X = () => (h.length - 1) * STEP;
  const seg = (len, f) => { const n = Math.round(len / STEP), y0 = y; for (let i = 1; i <= n; i++) h.push(y = y0 + f(i / n)); };
  const slope = (len, d) => seg(len, t => d * smooth(t));
  // Монеты лежат на баллистической дуге вылета, поэтому подсказывают нужную скорость
  const arc = (ang, v) => { const x0 = X(), y0 = y; for (let i = 1; i <= 5; i++) { const t = i * .17; coins.push({ d: lane, x: x0 + v * Math.cos(ang) * t, y: y0 - 60 - v * Math.sin(ang) * t + G / 2 * t * t }); } };
  const kicker = (H, L) => { const x0 = X(); seg(L, t => -H * t ** 1.8); arc(Math.atan(1.8 * H / L), 640); return x0; };

  seg(720, () => 0);
  slope(700, 190);
  for (let i = 0; i < def.parts; i++) {
    const hard = i / def.parts, kind = def.mix[Math.floor(r() * def.mix.length)];
    safe.push(X());
    lane = Math.round((r() * 2 - 1) * 95);
    // препятствие стоит в конце спуска, чтобы было время объехать, и всегда не на линии монет
    if (i > 1 && r() < .62) rocks.push({ x: X() + 370, d: clamp(lane + (lane > 0 ? -1 : 1) * (75 + r() * 60), -130, 130), r: r() });
    slope(420 + r() * 220, 110 + r() * 60);
    seg(90, () => 0);
    if (kind === 'roll') {
      const n = 3 + Math.floor(r() * 3), a = 30 + r() * 16;
      for (let k = 0; k < n; k++) { coins.push({ d: lane, x: X() + 120, y: y - a - 62 }); seg(240, t => -a * (1 - Math.cos(t * Math.PI * 2)) / 2); }
    } else if (kind === 'drop') {
      const D = 120 + hard * 90 + r() * 40, x0 = kicker(26, 130);
      jumps.push({ x0, x1: X(), kind });
      y += D; h.push(y);
      slope(1200, 470); // длинное приземление: быстрые байки улетают на 1100+
    } else {
      const H = 88 + hard * 26 + r() * 12, L = 215 + r() * 25, W = 230 + hard * 70 + r() * 30;
      const x0 = kicker(H, L), lip = X(), top = y;
      jumps.push({ x0, x1: lip, kind });
      if (kind === 'gap') {
        y += 330; seg(W - STEP, () => 0);
        gaps.push({ x0: lip + 1, x1: X() + STEP - 1, y });
        y = top + 34; h.push(y);
      } else seg(W, () => 0);
      slope(430, H + 70);
    }
  }
  safe.push(X());
  slope(500, 120);
  const finish = X() + 200;
  seg(4200, () => 0);
  const last = h.length - 1;
  const H = x => { const p = clamp(x / STEP, 0, last - .001), i = p | 0; return h[i] + (h[i + 1] - h[i]) * (p - i); };
  for (const c of coins) c.y = Math.min(c.y, H(c.x) - 40);
  // план трассы: курс плавно гуляет, координаты интегрируются по метрам
  const A = 100, total = Math.ceil(last * STEP / M) + A * 2, px = new Float32Array(total), pz = new Float32Array(total), f1 = r() * 6, f2 = r() * 6;
  const head = s => .55 * Math.sin(s / 73 + f1) + .12 * Math.sin(s / 30 + f2), kappa = s => .55 / 73 * Math.cos(s / 73 + f1) + .12 / 30 * Math.cos(s / 30 + f2);
  for (let i = 1; i < total; i++) { const a = head(i - A - .5); px[i] = px[i - 1] + Math.cos(a); pz[i] = pz[i - 1] + Math.sin(a); }
  /** Точка мира: s метров вдоль трассы, d метров вправо, y метров вверх */
  const world = (s, d, y, out) => { const q = clamp(s + A, 0, total - 1.001), i = q | 0, k = q - i, a = head(s); return out.set(px[i] + (px[i + 1] - px[i]) * k - Math.sin(a) * d, y, pz[i] + (pz[i + 1] - pz[i]) * k + Math.cos(a) * d); };
  const bank = s => -kappa(s) * 12, extra = (s, d) => bank(s) * d + .22 * (d * M / HALF) ** 4;
  const surf = (s, d) => -H(s * M) / M + extra(s, d);
  return { rocks, head, bank, extra, surf, world, len: last * STEP / M, def, h, H, gaps, jumps, coins, safe, finish, inGap: x => gaps.find(g => x > g.x0 && x < g.x1) };
}
