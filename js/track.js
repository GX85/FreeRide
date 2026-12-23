'use strict';
const STEP = 8, G = 1100;
function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const smooth = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Собирает трассу из секций. Высоты лежат в массиве h с шагом STEP, ось Y направлена вниз. */
function makeTrack(def) {
  const r = rng(def.seed), h = [0], gaps = [], jumps = [], coins = [], safe = [];
  let y = 0;
  const X = () => (h.length - 1) * STEP;
  const seg = (len, f) => { const n = Math.round(len / STEP), y0 = y; for (let i = 1; i <= n; i++) h.push(y = y0 + f(i / n)); };
  const slope = (len, d) => seg(len, t => d * smooth(t));
  // Монеты лежат на баллистической дуге вылета, поэтому подсказывают нужную скорость
  const arc = (ang, v) => { const x0 = X(), y0 = y; for (let i = 1; i <= 5; i++) { const t = i * .17; coins.push({ x: x0 + v * Math.cos(ang) * t, y: y0 - 60 - v * Math.sin(ang) * t + G / 2 * t * t }); } };
  const kicker = (H, L) => { const x0 = X(); seg(L, t => -H * t ** 1.8); arc(Math.atan(1.8 * H / L), 640); return x0; };

  seg(720, () => 0);
  slope(700, 190);
  for (let i = 0; i < def.parts; i++) {
    const hard = i / def.parts, kind = def.mix[Math.floor(r() * def.mix.length)];
    safe.push(X());
    slope(420 + r() * 220, 110 + r() * 60);
    seg(90, () => 0);
    if (kind === 'roll') {
      const n = 3 + Math.floor(r() * 3), a = 30 + r() * 16;
      for (let k = 0; k < n; k++) { coins.push({ x: X() + 120, y: y - a - 62 }); seg(240, t => -a * (1 - Math.cos(t * Math.PI * 2)) / 2); }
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
  seg(2400, () => 0);
  const last = h.length - 1;
  const H = x => { const p = clamp(x / STEP, 0, last - .001), i = p | 0; return h[i] + (h[i + 1] - h[i]) * (p - i); };
  for (const c of coins) c.y = Math.min(c.y, H(c.x) - 40);
  return { def, h, H, gaps, jumps, coins, safe, finish, inGap: x => gaps.find(g => x > g.x0 && x < g.x1) };
}
