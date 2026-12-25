// Выгружает этаж из браузерной игры в JSON для Unreal. node unreal/export_level.mjs [номер этажа с нуля]
import fs from 'node:fs';
const { Level, defFor, CS } = await import('../web/js/map.js');
const n = +(process.argv[2] || 0), def = defFor(n), L = new Level(def, 965739);
// прямоугольники вместо клеток: в Unreal будет в сотни раз меньше объектов
function rects(key) {
  const used = new Uint8Array(L.W * L.H), out = [];
  for (let z = 0; z < L.H; z++) for (let x = 0; x < L.W; x++) {
    const k = key(L.i(x, z)); if (k === null || used[L.i(x, z)]) continue;
    let w = 1; while (x + w < L.W && !used[L.i(x + w, z)] && key(L.i(x + w, z)) === k) w++;
    let h = 1; grow: while (z + h < L.H) { for (let a = 0; a < w; a++) if (used[L.i(x + a, z + h)] || key(L.i(x + a, z + h)) !== k) break grow; h++; }
    for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) used[L.i(x + a, z + b)] = 1;
    out.push([+(x * CS).toFixed(2), +(z * CS).toFixed(2), +(w * CS).toFixed(2), +(h * CS).toFixed(2), ...k.split(',').map(Number)]);
  }
  return out;
}
const open = i => !!L.open[i];
const floors = rects(i => open(i) ? `${L.fy[i].toFixed(2)},${L.cy[i].toFixed(2)}` : null);
const nearOpen = i => { const x = i % L.W, z = i / L.W | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const X = x + a, Z = z + b; if (X >= 0 && Z >= 0 && X < L.W && Z < L.H && open(L.i(X, Z))) return true; } return false; };
const walls = rects(i => !open(i) && nearOpen(i) ? String(def.ch) : null);
const R = 40, s = L.start, near = ([x, z, w, h]) => Math.hypot(Math.max(x - s.x, 0, s.x - x - w), Math.max(z - s.z, 0, s.z - z - h)) < R;
const out = { name: def.name, start: s, floors: floors.filter(near), walls: walls.filter(near), lamps: L.lamps.filter(l => Math.hypot(l.x - s.x, l.z - s.z) < 28).map(l => [+l.x.toFixed(2), +l.z.toFixed(2), +l.h.toFixed(2)]) };
fs.writeFileSync(new URL('./floor1.json', import.meta.url), JSON.stringify(out));
console.log(def.name, 'floors', out.floors.length, 'walls', out.walls.length, 'lamps', out.lamps.length, JSON.stringify(L.start));
