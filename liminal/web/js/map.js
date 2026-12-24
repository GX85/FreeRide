// Карты: описания 20 уровней, генерация по сетке 0.5 м, запечка света, навигация.
export const CS = 0.5;               // размер клетки, м
export const LT = 2;                 // текселей карты света на клетку
const M = 36;                        // поле вокруг карты, клеток
const LINE = 16;                     // на сколько клеток за краем лежит граница

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = (a, b) => a + Math.floor(f() * (b - a + 1));
  f.pick = a => a[Math.floor(f() * a.length)];
  return f;
}

// gen: lattice (коридоры), halls (залы), open (одно большое пространство)
// scatter: предметы вдоль стен, grid: предметы рядами [имя, шаг X, шаг Z, вероятность]
export const DEFS = [
  { name: 'Корпус «Волна»', act: 1, gen: 'lattice', w: 250, h: 210, step: 30, cw: 6, ch: 2.9, wall: 'paint', floor: 'lino', ceil: 'plaster', lamp: 'tube', col: [1, .93, .74], every: 5.5, dead: .3, fog: .016, rooms: 3, doors: 1, scatter: { bench: 16, plant: 14, cart: 8, chair: 18, gurney: 5 }, line: 'План на стене пока не врёт.' },
  { name: 'Ночной парк', act: 1, gen: 'park', w: 380, h: 330, ch: 4, wall: 'hedge', floor: 'grass', ceil: null, lamp: 'post', col: [1, .72, .4], every: 15, dead: .35, fog: .035, rooms: 3, scatter: { bench: 30 }, grid: ['tree', 13, 13, .55], line: 'Корпус видно с любой точки. Дойти до него нельзя.' },
  { name: 'Прачечная', act: 1, gen: 'halls', w: 260, h: 220, min: 34, ch: 3.1, wall: 'tile', floor: 'concrete', ceil: 'concrete', lamp: 'tube', col: [.86, 1, .82], every: 7, dead: .45, fog: .03, rooms: 3, scatter: { washer: 60, cart: 16 }, grid: ['sheet', 7, 5, .6], line: 'Простыни мокрые. Их кто-то развесил сегодня.' },
  { name: 'Столовая', act: 1, gen: 'halls', w: 280, h: 240, min: 52, ch: 4.2, wall: 'paint', floor: 'checker', ceil: 'plaster', lamp: 'tube', col: [1, .9, .68], every: 8, dead: .35, fog: .02, rooms: 3, scatter: { cart: 14, plant: 16, cabinet: 12 }, grid: ['table', 7, 7, .8], line: 'Накрыто на восемьсот человек. Суп ещё горячий.' },
  { name: 'Лифтовая шахта', act: 1, gen: 'halls', w: 230, h: 230, min: 44, ch: 3.4, wall: 'concrete', floor: 'grate', ceil: 'concrete', lamp: 'bulb', col: [1, .62, .34], every: 8, dead: .4, fog: .04, rooms: 3, pit: .55, scatter: { barrel: 20, cabinet: 10 }, line: 'Этажи внизу одинаковые. Все до одного.' },
  { name: 'Отель без окон', act: 2, gen: 'lattice', w: 400, h: 400, step: 30, cw: 6, ch: 2.6, wall: 'wallpaper', floor: 'carpet', ceil: 'acoustic', lamp: 'troffer', col: [1, .8, .5], every: 6, dead: .42, fog: .022, rooms: 4, doors: 1, scatter: { cart: 18, chair: 26, plant: 22, console: 20 }, line: 'Девятьсот дверей. Номер на всех один.' },
  { name: 'Банкетный зал', act: 2, gen: 'halls', w: 300, h: 260, min: 80, ch: 7, wall: 'wallpaper', floor: 'carpet', ceil: 'plaster', lamp: 'bulb', col: [1, .74, .42], every: 9, dead: .45, fog: .024, rooms: 3, scatter: { plant: 24, console: 16 }, grid: ['round', 9, 9, .85], line: 'Под одним из столов кто-то сидит.' },
  { name: 'Парковка', act: 2, gen: 'open', w: 390, h: 300, ch: 2.6, wall: 'concrete', floor: 'asphalt', ceil: 'concrete', lamp: 'tube', col: [.85, 1, .8], every: 12, dead: .5, fog: .035, rooms: 4, columns: 14, grid: ['car', 9, 14, .5], line: 'Одна и та же машина. На каждом месте.' },
  { name: 'Торговая галерея', act: 2, gen: 'halls', w: 330, h: 270, min: 46, ch: 4.5, wall: 'panel', floor: 'marble', ceil: 'acoustic', lamp: 'troffer', col: [.95, .95, 1], every: 8, dead: .4, fog: .018, rooms: 4, wide: 1, scatter: { mannequin: 60, bench: 16, plant: 20, shelf: 30 }, line: 'Витрины смотрят. Покупателей нет.' },
  { name: 'Сорок залов', act: 2, gen: 'halls', w: 300, h: 260, min: 40, ch: 5, wall: 'drape', floor: 'carpet', ceil: 'black', lamp: 'bulb', col: [1, .5, .34], every: 10, dead: .5, fog: .03, rooms: 4, screens: 1, scatter: { console: 10 }, grid: ['seats', 6, 3, .9], line: 'На всех экранах съёмка с вашей камеры.' },
  { name: 'Бассейны', act: 3, gen: 'halls', w: 400, h: 340, min: 48, ch: 5, wall: 'tile', floor: 'pooltile', ceil: 'tile', lamp: 'troffer', col: [.72, 1, .95], every: 8, dead: .2, fog: .02, rooms: 4, wide: 1, water: .75, scatter: { bench: 24 }, line: 'Вода по пояс. Тёплая, как человек.' },
  { name: 'Водолечебница', act: 3, gen: 'halls', w: 260, h: 230, min: 28, ch: 3, wall: 'tile', floor: 'pooltile', ceil: 'plaster', lamp: 'tube', col: [.82, 1, .9], every: 7, dead: .35, fog: .035, rooms: 4, water: .3, scatter: { tub: 40, bench: 14, gurney: 10, cabinet: 12 }, line: 'Ванны набираются. Одна за другой, следом за вами.' },
  { name: 'Коллектор', act: 3, gen: 'lattice', w: 400, h: 260, step: 36, cw: 10, ch: 3.6, wall: 'concrete', floor: 'concrete', ceil: 'concrete', lamp: 'bulb', col: [1, .7, .4], every: 11, dead: .5, fog: .045, rooms: 4, flood: 1, scatter: { barrel: 26, pipe: 40 }, line: 'Течение тянет к краю. Не слушайте его.' },
  { name: 'Аквапарк', act: 3, gen: 'halls', w: 360, h: 300, min: 78, ch: 9, wall: 'tile', floor: 'pooltile', ceil: 'panel', lamp: 'troffer', col: [.8, 1, 1], every: 11, dead: .35, fog: .022, rooms: 4, wide: 1, water: .85, scatter: { bench: 24, plant: 16 }, grid: ['slide', 26, 26, .6], line: 'Горки выходят не туда, куда входят.' },
  { name: 'Насосная', act: 3, gen: 'halls', w: 250, h: 250, min: 46, ch: 6, wall: 'concrete', floor: 'grate', ceil: 'concrete', lamp: 'bulb', col: [1, .66, .36], every: 10, dead: .45, fog: .04, rooms: 4, pit: .7, scatter: { pump: 30, barrel: 18, pipe: 30 }, line: 'Воду откачали. Лучше бы не откачивали.' },
  { name: 'Лаборатория', act: 4, gen: 'lattice', w: 320, h: 270, step: 28, cw: 6, ch: 2.8, wall: 'panel', floor: 'lino', ceil: 'acoustic', lamp: 'troffer', col: [.92, .98, 1], every: 5, dead: .3, fog: .012, rooms: 4, doors: 1, scatter: { gurney: 14, desk: 26, cabinet: 26 }, line: 'Они изучали этаж ниже. Он уже был построен.' },
  { name: 'Архив', act: 4, gen: 'halls', w: 330, h: 270, min: 70, ch: 5, wall: 'concrete', floor: 'concrete', ceil: 'concrete', lamp: 'bulb', col: [1, .82, .55], every: 9, dead: .45, fog: .028, rooms: 4, scatter: { desk: 20 }, grid: ['rack', 7, 5, .85], line: 'На вас есть папка. Толстая.' },
  { name: 'Метро «Типовая»', act: 4, gen: 'halls', w: 420, h: 220, min: 60, ch: 5.5, wall: 'marble', floor: 'marble', ceil: 'plaster', lamp: 'troffer', col: [1, .94, .8], every: 8, dead: .35, fog: .02, rooms: 4, wide: 1, columns: 12, scatter: { bench: 44, console: 10 }, line: 'Следующая станция «Типовая». И следующая тоже.' },
  { name: 'Микрорайон', act: 4, gen: 'blocks', w: 440, h: 420, ch: 26, wall: 'facade', floor: 'asphalt', ceil: 'concrete', lamp: 'post', col: [1, .7, .42], every: 14, dead: .4, fog: .022, rooms: 5, scatter: { bench: 40, car: 26 }, line: 'Вместо неба бетон. В тёмных окнах кто-то стоит.' },
  { name: 'Эталон', act: 4, gen: 'lattice', w: 440, h: 440, step: 22, cw: 6, ch: 2.7, wall: 'plaster', floor: 'white', ceil: 'white', lamp: 'troffer', col: [1, 1, 1], every: 4.5, dead: .06, fog: .008, rooms: 5, doors: 1, scatter: {}, line: '6000 × 3000 × 2700. Расхождений нет.' },
];

export function defFor(n) {            // после двадцатой карты спуск не кончается
  const base = DEFS[n % 20], loop = Math.floor(n / 20);
  if (!loop) return { ...base, n };
  const skin = DEFS[(n * 7 + 3) % 20];
  return { ...base, n, name: `${base.name}, минус ${loop}`, wall: skin.wall === 'facade' || skin.wall === 'hedge' ? base.wall : skin.wall, col: skin.col, dead: Math.min(.75, base.dead + .1 * loop), rooms: Math.min(9, base.rooms + loop), line: 'Этого этажа нет ни в одном плане.' };
}

export class Level {
  constructor(def, seed) {
    this.def = def; this.r = rng(seed * 7919 + def.n * 104729 + 17);
    const W = this.W = def.w + M * 2, H = this.H = def.h + M * 2, n = W * H;
    this.open = new Uint8Array(n); this.zone = new Uint8Array(n); this.blk = new Uint8Array(n);
    this.fy = new Float32Array(n); this.cy = new Float32Array(n).fill(def.ch);
    this.lamps = []; this.props = []; this.doors = []; this.rooms = []; this.leaves = []; this.stubs = []; this.screens = [];
    this.hasWater = false; this.waterY = -.14;
    ({ lattice: () => this.lattice(), halls: () => this.halls(), open: () => this.openField(), park: () => this.park(), blocks: () => this.blocks() })[def.gen]();
    this.connect();
    this.placeStart(); this.placeRooms(); this.connect(); this.border(); this.scatter(); this.placeDoors();
    this.line = { x0: (M - LINE) * CS, z0: (M - LINE) * CS, x1: (W - M + LINE) * CS, z1: (H - M + LINE) * CS };
    this.buildNav();
  }
  i(x, z) { return z * this.W + x; }
  in(x, z) { return x >= 0 && z >= 0 && x < this.W && z < this.H; }
  isOpen(x, z) { return this.in(x, z) && this.open[z * this.W + x] === 1; }
  carve(x0, z0, x1, z1, o = {}) {
    x0 = Math.max(1, x0); z0 = Math.max(1, z0); x1 = Math.min(this.W - 2, x1); z1 = Math.min(this.H - 2, z1);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const i = this.i(x, z); if (o.keep && this.open[i]) continue;
      this.open[i] = 1; if (o.zone !== undefined) this.zone[i] = o.zone; if (o.ch) this.cy[i] = o.ch; if (o.fy !== undefined) this.fy[i] = o.fy; if (o.blk) this.blk[i] = 1;
    }
  }
  fill(x0, z0, x1, z1) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.open[this.i(x, z)] = 0; }
  lamp(x, z, o = {}) {
    const d = this.def, r = this.r;
    const h = o.h ?? (d.lamp === 'post' ? 3.6 : d.lamp === 'bulb' ? Math.min(d.ch - .5, 4.2) : Math.min(d.ch, 9));
    let g = r() < d.dead ? -1 : r() < .2 ? 1 + (r() < .5 ? 0 : 1) : 0; if (o.g !== undefined) g = o.g;
    this.lamps.push({ x: x * CS, z: z * CS, h, g, rot: o.rot || 0, kind: o.kind || d.lamp, pw: (o.pw || 1) * (d.ch > 3.5 && d.lamp !== 'post' ? Math.min(4.5, d.ch / 2.6) : 1) * (d.lamp === 'post' ? 2.6 : 1) });
  }

  // ---------- генераторы ----------
  lattice() {
    const { def: d, r } = this, st = d.step, cw = d.cw, nx = Math.floor((d.w - cw) / st) + 1, nz = Math.floor((d.h - cw) / st) + 1;
    const X = i => M + i * st, Z = j => M + j * st, seen = new Set(['0,0']), edges = [], all = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (i + 1 < nx) all.push([i, j, i + 1, j]); if (j + 1 < nz) all.push([i, j, i, j + 1]); }
    const stack = [[0, 0]];
    while (stack.length) {                // остовное дерево, чтобы всё было связано
      const [i, j] = stack[stack.length - 1];
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [i + a, j + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < nx && b < nz && !seen.has(a + ',' + b));
      if (!nb.length) { stack.pop(); continue; }
      const [a, b] = r.pick(nb); seen.add(a + ',' + b); edges.push([i, j, a, b]); stack.push([a, b]);
    }
    for (const e of all) if (r() < .5) edges.push(e);
    const fy = d.flood ? -.75 : 0; if (d.flood) { this.hasWater = true; this.waterY = -.2; }
    const done = new Set();
    for (const [a, b, c, e] of edges) {
      const i0 = Math.min(a, c), i1 = Math.max(a, c), j0 = Math.min(b, e), j1 = Math.max(b, e), k = [i0, j0, i1, j1].join(); if (done.has(k)) continue; done.add(k);
      this.carve(X(i0), Z(j0), X(i1) + cw - 1, Z(j1) + cw - 1, { zone: 0 });
      const horiz = i1 > i0, len = st * CS, k2 = Math.max(1, Math.round(len / d.every));
      for (let q = 0; q < k2; q++) { const t = (q + .5) / k2 * st + cw / 2; this.lamp(horiz ? X(i0) + t : X(i0) + cw / 2, horiz ? Z(j0) + cw / 2 : Z(j0) + t, { rot: horiz ? 0 : 1 }); }
    }
    if (d.flood) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {  // русло посередине, бортики по краям
      for (let z = Z(j) - st; z < Z(j) + st; z++) for (let x = X(i) - st; x < X(i) + st; x++) if (this.isOpen(x, z)) {
        let near = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (!this.isOpen(x + a, z + b)) near = 1; if (!near) this.fy[this.i(x, z)] = fy;
      }
    }
    const b = st - cw;                     // внутри кварталов: залы и комнаты
    for (let i = 0; i + 1 < nx; i++) for (let j = 0; j + 1 < nz; j++) {
      const x0 = X(i) + cw, z0 = Z(j) + cw, q = r();
      if (d.wall === 'plaster' && d.act === 4) { this.blocksFree(x0, z0, b); continue; }
      if (q < .2 && b > 14) {              // зал на весь квартал
        const big = { x0: x0 + 1, z0: z0 + 1, x1: x0 + b - 2, z1: z0 + b - 2 };
        this.carve(big.x0, big.z0, big.x1, big.z1, { zone: 0, ch: d.ch + .6 });
        this.doorway(x0 + (b >> 1), z0, 0, -1, 4); this.doorway(x0 + (b >> 1), z0 + b - 1, 0, 1, 4);
        for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) this.lamp(big.x0 + b * (.25 + a * .45), big.z0 + b * (.25 + c * .45), { h: d.ch + .6 });
        if (b > 18) for (const [a, c] of [[.33, .33], [.66, .33], [.33, .66], [.66, .66]]) { const px = x0 + Math.round(b * a), pz = z0 + Math.round(b * c); this.fill(px, pz, px + 1, pz + 1); }
        this.leaves.push(big);
      } else this.blocksFree(x0, z0, b);
    }
  }
  blocksFree(x0, z0, b) { (this.free ||= []).push({ x0, z0, b }); }
  doorway(x, z, dx, dz, w) {               // пробить проём шириной w через стену
    const a = -(w >> 1), px = dz ? 1 : 0, pz = dx ? 1 : 0;
    for (let k = 0; k < w; k++) for (let t = -1; t <= 1; t++) { const X = x + px * (a + k) + dx * t, Z = z + pz * (a + k) + dz * t; if (this.in(X, Z)) { const i = this.i(X, Z); if (!this.open[i]) { this.open[i] = 1; this.zone[i] = 0; this.cy[i] = Math.min(this.def.ch, 2.4); this.fy[i] = 0; } } }
  }
  halls() {
    const { def: d, r } = this, L = [], min = d.min;
    const split = (x0, z0, x1, z1, k) => {
      const w = x1 - x0, h = z1 - z0;
      if ((w < min * 2 && h < min * 2) || (k > 2 && w < min * 2.6 && h < min * 2.6 && r() < .3)) return L.push({ x0, z0, x1, z1 });
      if (w > h ? w >= min * 2 : h < min * 2) { const c = x0 + r.int(min, w - min); split(x0, z0, c, z1, k + 1); split(c, z0, x1, z1, k + 1); }
      else { const c = z0 + r.int(min, h - min); split(x0, z0, x1, c, k + 1); split(x0, c, x1, z1, k + 1); }
    };
    split(M, M, M + d.w, M + d.h, 0);
    for (const l of L) {
      const w = l.x1 - l.x0, h = l.z1 - l.z0, big = Math.min(w, h) > min * 1.15;
      l.ch = big ? d.ch * (d.ch > 4 ? 1 : 1.15) : Math.max(2.5, d.ch * (.62 + r() * .3));
      this.carve(l.x0 + 1, l.z0 + 1, l.x1 - 1, l.z1 - 1, { zone: 0, ch: l.ch });
      l.kind = '';
      if (d.water && r() < d.water && w > 22 && h > 22) this.basin(l);
      else if (d.pit && r() < d.pit && w > 30 && h > 30) this.pit(l);
      const sx = Math.max(1, Math.round(w * CS / d.every)), sz = Math.max(1, Math.round(h * CS / d.every));
      for (let a = 0; a < sx; a++) for (let c = 0; c < sz; c++) this.lamp(l.x0 + (a + .5) * w / sx, l.z0 + (c + .5) * h / sz, { h: d.lamp === 'bulb' ? Math.min(l.ch - .5, 4.2) : l.ch, rot: w > h ? 0 : 1 });
      const cs = d.columns || (big && !l.kind ? 16 : 0);
      if (cs) for (let x = l.x0 + cs; x < l.x1 - 6; x += cs) for (let z = l.z0 + cs; z < l.z1 - 6; z += cs) this.fill(x, z, x + 1, z + 1);
      if (d.screens && w > 24) this.screens.push({ x: (l.x0 + w / 2) * CS, z: (l.z0 + 1.08) * CS, w: Math.min(9, w * CS * .6), h: Math.min(4, l.ch * .7) });
      this.leaves.push({ x0: l.x0 + 1, z0: l.z0 + 1, x1: l.x1 - 1, z1: l.z1 - 1, kind: l.kind });
    }
    for (let a = 0; a < L.length; a++) for (let c = a + 1; c < L.length; c++) {   // проёмы между соседями
      const A = L[a], B = L[c], ww = d.wide ? r.int(6, 14) : r.int(4, 7);
      const vert = A.x1 === B.x0 || B.x1 === A.x0, hor = A.z1 === B.z0 || B.z1 === A.z0;
      if (vert) { const z0 = Math.max(A.z0, B.z0), z1 = Math.min(A.z1, B.z1); if (z1 - z0 > ww + 6) this.gate(A.x1 === B.x0 ? A.x1 : A.x0, r.int(z0 + 3 + (ww >> 1), z1 - 3 - (ww >> 1)), 1, 0, ww); }
      else if (hor) { const x0 = Math.max(A.x0, B.x0), x1 = Math.min(A.x1, B.x1); if (x1 - x0 > ww + 6) this.gate(r.int(x0 + 3 + (ww >> 1), x1 - 3 - (ww >> 1)), A.z1 === B.z0 ? A.z1 : A.z0, 0, 1, ww); }
    }
  }
  gate(x, z, dx, dz, w) {
    const h = Math.min(this.def.ch * .8, this.def.wide ? 3 : 2.4), a = -(w >> 1);
    for (let k = 0; k < w; k++) { const X = x + (dz ? a + k : 0), Z = z + (dx ? a + k : 0), i = this.i(X, Z); this.open[i] = 1; this.fy[i] = 0; this.cy[i] = h; this.blk[i] = 0; }
  }
  basin(l) {
    const m = 6; this.hasWater = true; l.kind = 'water';
    for (let z = l.z0 + m; z <= l.z1 - m; z++) for (let x = l.x0 + m; x <= l.x1 - m; x++) { const i = this.i(x, z), s = Math.min(x - l.x0 - m, 5); this.fy[i] = -.25 - s * .17; }
  }
  pit(l) {
    const m = 8; l.kind = 'pit';
    for (let z = l.z0 + m; z <= l.z1 - m; z++) for (let x = l.x0 + m; x <= l.x1 - m; x++) { const i = this.i(x, z); this.fy[i] = -38; this.blk[i] = 1; }
    this.pits = (this.pits || []); this.pits.push({ x0: (l.x0 + m) * CS, z0: (l.z0 + m) * CS, x1: (l.x1 - m + 1) * CS, z1: (l.z1 - m + 1) * CS });
  }
  openField() {
    const d = this.def; this.carve(M, M, M + d.w - 1, M + d.h - 1, { zone: 0 });
    for (let x = M + 10; x < M + d.w - 6; x += d.columns) for (let z = M + 10; z < M + d.h - 6; z += d.columns) this.fill(x, z, x + 1, z + 1);
    const e = Math.round(d.every / CS); for (let x = M + 6; x < M + d.w; x += e) for (let z = M + 6; z < M + d.h; z += e >> 1) this.lamp(x, z, { rot: 0 });
    for (let k = 0; k < 14; k++) { const x = this.r.int(M + 12, M + d.w - 50), z = this.r.int(M + 12, M + d.h - 50); this.r() < .5 ? this.fill(x, z, x + this.r.int(12, 40), z) : this.fill(x, z, x, z + this.r.int(12, 40)); }
    this.leaves.push({ x0: M, z0: M, x1: M + d.w - 1, z1: M + d.h - 1, kind: '' });
  }
  park() {
    const { def: d, r } = this; this.carve(M, M, M + d.w - 1, M + d.h - 1, { zone: 2 });
    const path = (x0, z0, x1, z1) => this.carve(x0, z0, x1, z1, { zone: 0 });
    const s = 54; for (let x = M + 24; x < M + d.w - 10; x += s) path(x, M, x + 5, M + d.h - 1); for (let z = M + 24; z < M + d.h - 10; z += s) path(M, z, M + d.w - 1, z + 5);
    for (let k = 0; k < 46; k++) { const x = r.int(M + 4, M + d.w - 30), z = r.int(M + 4, M + d.h - 30), a = r() < .5, len = r.int(12, 34); for (let q = 0; q < len; q++) for (let t = 0; t < 3; t++) { const i = this.i(x + (a ? q : t), z + (a ? t : q)); if (this.zone[i] === 2) this.open[i] = 0; } }
    const e = Math.round(d.every / CS); for (let x = M + 24; x < M + d.w - 10; x += s) for (let z = M + 10; z < M + d.h; z += e) this.lamp(x - .6, z); for (let z = M + 24; z < M + d.h - 10; z += s) for (let x = M + 18; x < M + d.w; x += e) this.lamp(x, z - .6);
    this.leaves.push({ x0: M, z0: M, x1: M + d.w - 1, z1: M + d.h - 1, kind: '' });
  }
  blocks() {
    const { def: d, r } = this; this.carve(M, M, M + d.w - 1, M + d.h - 1, { zone: 0 });
    for (let x = M + 26; x < M + d.w - 40; x += 74) for (let z = M + 26; z < M + d.h - 40; z += 62) { const a = r() < .5; a ? this.fill(x, z, x + 50, z + 20) : this.fill(x + 10, z - 8, x + 30, z + 40); }
    const e = Math.round(d.every / CS); for (let x = M + 14; x < M + d.w; x += e) for (let z = M + 14; z < M + d.h; z += e) if (this.isOpen(x, z)) this.lamp(x, z);
    this.leaves.push({ x0: M, z0: M, x1: M + d.w - 1, z1: M + d.h - 1, kind: '' });
  }

  // ---------- общие шаги ----------
  connect() {                              // оставить одну связную область, лишнее замуровать
    const { W, H } = this, c = new Int32Array(W * H).fill(-1); let best = -1, bs = 0, id = 0; const q = new Int32Array(W * H);
    for (let s = 0; s < W * H; s++) if (this.open[s] && !this.blk[s] && c[s] < 0) {
      let a = 0, b = 0; q[b++] = s; c[s] = id;
      while (a < b) { const i = q[a++]; for (const n of [i - 1, i + 1, i - W, i + W]) if (this.open[n] && !this.blk[n] && c[n] < 0) { c[n] = id; q[b++] = n; } }
      if (b > bs) { bs = b; best = id; } id++;
    }
    for (let i = 0; i < W * H; i++) if (this.open[i] && !this.blk[i] && c[i] !== best) this.open[i] = 0;
    this.lamps = this.lamps.filter(l => this.isOpen(Math.floor(l.x / CS), Math.floor(l.z / CS)));
    this.rooms = this.rooms.filter(o => this.isOpen(Math.floor(o.x / CS), Math.floor(o.z / CS)));
  }
  area(x0, z0, x1, z1, f) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (!f(x, z)) return false; return true; }
  placeStart() {                           // лифт: ниша 2 × 2 м, вырезанная в стене или своя кабина
    const { r } = this, cand = [];
    for (let k = 0; k < 9000 && cand.length < 60; k++) {
      const x = r.int(M + 8, this.W - M - 9), z = r.int(M + 8, this.H - M - 9), [dx, dz] = r.pick([[0, 1], [0, -1], [1, 0], [-1, 0]]);
      const at = (a, b) => [x + dx * b + (dz ? a : 0), z + dz * b + (dx ? a : 0)];
      let ok = true; for (let a = -3; a <= 2 && ok; a++) for (let b = -6; b <= 5 && ok; b++) { const [X, Z] = at(a, b), i = this.i(X, Z), o = this.isOpen(X, Z) && !this.blk[i] && this.fy[i] === 0; if (b < 0 ? (this.def.gen === 'lattice' ? this.isOpen(X, Z) : !o) : !o) ok = false; }
      if (ok) cand.push([x, z, dx, dz]);
    }
    const [x, z, dx, dz] = cand[0] || [M + 8, M + 8, 0, 1], at = (a, b) => [x + dx * b + (dz ? a : 0), z + dz * b + (dx ? a : 0)];
    for (let a = -3; a <= 2; a++) for (let b = -6; b <= -1; b++) { const [X, Z] = at(a, b); this.open[this.i(X, Z)] = 0; }
    for (let a = -2; a <= 1; a++) for (let b = -5; b <= -1; b++) { const [X, Z] = at(a, b), i = this.i(X, Z); this.open[i] = 1; this.zone[i] = 3; this.cy[i] = 2.35; this.fy[i] = 0; this.blk[i] = 0; }
    const c = [0, 0]; for (let a = -2; a <= 1; a++) for (let b = -5; b <= -1; b++) { const p = at(a, b); c[0] += p[0] + .5; c[1] += p[1] + .5; }
    this.start = { x: c[0] / 20 * CS, z: c[1] / 20 * CS, dx, dz }; this.start.gx = this.start.x + dx * 1.35; this.start.gz = this.start.z + dz * 1.35;
    this.lamps.push({ x: this.start.x, z: this.start.z, h: 2.33, g: 3, rot: 0, kind: 'troffer', pw: .55 });
  }
  placeRooms() {                           // номера 214: ровно 6 × 3 м
    const { r, def: d } = this, got = [], L = 12, Wd = 6, need = d.rooms, sx = this.start.x / CS, sz = this.start.z / CS;
    const tryAt = (x, z, dx, dz, lat, wet) => {     // x,z: клетка стены с дверью; комната уходит в (dx,dz)
      const at = (a, b) => [x + dx * b + (dz ? a : 0), z + dz * b + (dx ? a : 0)];
      for (let a = -4; a <= 4; a++) for (let b = lat ? 0 : -4; b <= L + 1; b++) { const [X, Z] = at(a, b); if (!this.in(X, Z) || X < M || Z < M || X >= this.W - M || Z >= this.H - M) return false; const i = this.i(X, Z), o = this.open[i]; if (lat ? o : (!o || this.blk[i] || (this.fy[i] !== 0 && !(wet && this.fy[i] > -2)) || this.zone[i] === 3 || this.zone[i] === 1)) return false; }
      if (lat) for (let a = -1; a <= 1; a++) { const [X, Z] = at(a, -1); if (!this.isOpen(X, Z) || this.fy[this.i(X, Z)] !== 0) return false; }
      return at;
    };
    const minD = [70, 48, 30, 18, 10];
    for (const md of minD) for (let k = 0; k < 14000 && got.length < need; k++) {
      const x = r.int(M + 4, this.W - M - 5), z = r.int(M + 4, this.H - M - 5), [dx, dz] = r.pick([[0, 1], [0, -1], [1, 0], [-1, 0]]), lat = d.gen === 'lattice';
      if (Math.hypot(x - sx, z - sz) < md * 1.1 || got.some(g => Math.hypot(g.cx - x, g.cz - z) < md * 1.6)) continue;
      const at = tryAt(x, z, dx, dz, lat, md < 40); if (!at) continue;
      if (!lat) for (let a = -4; a <= 3; a++) for (let b = 0; b <= L + 1; b++) { const [X, Z] = at(a, b); this.open[this.i(X, Z)] = 0; }
      for (let a = -3; a <= 2; a++) for (let b = 1; b <= L; b++) { const [X, Z] = at(a, b), i = this.i(X, Z); this.open[i] = 1; this.zone[i] = 1; this.cy[i] = 2.7; this.fy[i] = 0; this.blk[i] = 0; }
      for (let a = -2; a <= 1; a++) { const [X, Z] = at(a, 0), i = this.i(X, Z); this.open[i] = 1; this.zone[i] = 1; this.cy[i] = 2.15; this.fy[i] = 0; this.blk[i] = 0; }
      const P = (a, b) => { const X = x + dx * b + (dz ? a : 0) + (dz ? 0 : .5) + (dz ? 0 : 0), Z = z + dz * b + (dx ? a : 0) + (dx ? 0 : .5); return [(dz ? X : X) * CS, (dx ? Z : Z) * CS]; };
      const [mx, mz] = P(0, L / 2 + .5 * (dx + dz)), room = { cx: x, cz: z, x: mx, z: mz, dx, dz, done: false };
      const [ex, ez] = P(0, dx + dz > 0 ? L + 1 : L); room.wx = ex; room.wz = ez;      // дальняя стена, которую надо испортить
      const [oX, oZ] = P(0, -2.5); room.ox = oX; room.oz = oZ;
      const rot = Math.atan2(dx, dz), side = (a, b) => P(a, b + .5);
      const put = (p, a, b, ry) => { const [X, Z] = side(a, b); this.props.push({ p, x: X, z: Z, r: rot + ry, room: 1 }); };
      put('bed', -1.85, 8.6, 0); put('night', -2.35, 5.4, Math.PI / 2); put('chair', 1.9, 4.4, -Math.PI / 2); put('ward', 2.1, 9.4, -Math.PI / 2);
      this.lamps.push({ x: mx, z: mz, h: 2.68, g: 3, rot: dx ? 0 : 1, kind: 'dome', pw: .5 });
      room.idx = got.length; got.push(room);
    }
    this.rooms = got;
  }
  border() {                               // выходы за край: там стоит граница
    const { r, W, H, def: d } = this;
    if (['open', 'park', 'blocks'].includes(d.gen)) {
      for (let z = 6; z < H - 6; z++) for (let x = 6; x < W - 6; x++) if (x < M || z < M || x >= W - M || z >= H - M) { const i = this.i(x, z); this.open[i] = 1; this.zone[i] = d.gen === 'park' ? 2 : 0; }
      return;
    }
    let n = 0;
    for (let k = 0; k < 4000 && n < 12; k++) {
      const s = r.int(0, 3), v = s < 2, t = r.int(M + 6, (v ? H : W) - M - 12), inX = v ? (s ? W - M - 3 : M + 2) : t, inZ = v ? t : (s === 3 ? H - M - 3 : M + 2);
      if (!this.area(v ? inX : t - 1, v ? t - 1 : inZ, v ? inX : t + 6, v ? t + 6 : inZ, (x, z) => this.isOpen(x, z) && this.zone[this.i(x, z)] === 0 && !this.blk[this.i(x, z)] && this.fy[this.i(x, z)] > -1)) continue;
      if (this.stubs.some(o => o.s === s && Math.abs(o.t - t) < 40)) continue;
      const o = { zone: 0, ch: Math.min(d.ch, 3), fy: 0, keep: 1 };
      if (s === 0) this.carve(6, t, M + 3, t + 5, o); if (s === 1) this.carve(W - M - 4, t, W - 7, t + 5, o); if (s === 2) this.carve(t, 6, t + 5, M + 3, o); if (s === 3) this.carve(t, H - M - 4, t + 5, H - 7, o);
      this.stubs.push({ s, t, x: (v ? (s ? W - M - 2 : M + 2) : t + 3) * CS, z: (v ? t + 3 : (s === 3 ? H - M - 2 : M + 2)) * CS }); n++;
    }
  }
  block(x, z, rad) { const a = Math.floor((x - rad) / CS), b = Math.floor((x + rad) / CS), c = Math.floor((z - rad) / CS), e = Math.floor((z + rad) / CS); for (let Z = c; Z <= e; Z++) for (let X = a; X <= b; X++) if (this.in(X, Z)) this.blk[this.i(X, Z)] = 1; }
  scatter() {
    const { r, def: d } = this, RAD = { car: 1.3, tree: .3, table: .55, round: .9, rack: .5, seats: 0, sheet: 0, slide: 1.2, tub: .6, washer: .35, pump: .7, bench: .3, plant: .2, cabinet: .3, console: .3, desk: .5, barrel: .25, gurney: .4, cart: .35, shelf: .35, chair: .2, mannequin: .2, pipe: .15, ward: .5 };
    for (const p of this.props) this.block(p.x, p.z, p.p === 'bed' ? .55 : p.p === 'ward' ? .35 : .15);
    const clear = (x, z, m) => this.rooms.every(o => Math.hypot(o.ox - x, o.oz - z) > 2.4) && Math.hypot(this.start.gx - x, this.start.gz - z) > m;
    if (d.grid) for (const l of this.leaves) {
      const [p, sx, sz, pr] = d.grid; if (l.kind === 'pit' || (l.kind === 'water' && p !== 'slide')) continue;
      const rot = p === 'seats' ? 0 : p === 'car' ? 0 : null; let i = 0;
      for (let z = l.z0 + 5; z < l.z1 - 4; z += sz) for (let x = l.x0 + 5; x < l.x1 - 4; x += sx) {
        i++; if (r() > pr || !clear(x * CS, z * CS, 5)) continue; if (p === 'car' && Math.floor((z - l.z0) / sz) % 2) continue; if (p === 'tree' && this.zone[this.i(x, z)] !== 2) continue;
        const k = p === 'car' || p === 'slide' ? 4 : 2; if (!this.area(x - k, z - k, x + k, z + k, (a, b) => this.isOpen(a, b) && this.zone[this.i(a, b)] !== 1 && !this.blk[this.i(a, b)])) continue;
        const X = (x + .5) * CS, Z = (z + .5) * CS; this.props.push({ p, x: X, z: Z, r: rot ?? (p === 'rack' || p === 'sheet' ? (i % 7 === 0 ? Math.PI / 2 : 0) : r() * 6.28), s: p === 'tree' ? .8 + r() * .7 : 1 }); this.block(X, Z, RAD[p] || 0);
      }
    }
    for (const [p, n] of Object.entries({ ward: 22, ...d.scatter })) for (let k = 0, c = 0; k < n * 60 && c < n; k++) {
      const x = r.int(M + 1, this.W - M - 2), z = r.int(M + 1, this.H - M - 2), i = this.i(x, z); if (!this.open[i] || this.blk[i] || this.zone[i] === 1 || this.zone[i] === 3 || this.fy[i] < -.01) continue;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => !this.isOpen(x + a, z + b)); if (nb.length !== 1) continue; const [a, b] = nb[0];
      if (!this.isOpen(x + b, z + a) || !this.isOpen(x - b, z - a) || this.isOpen(x + a + b, z + b + a) || this.isOpen(x + a - b, z + b - a) || !this.isOpen(x - a * 5, z - b * 5)) continue;
      const rad = RAD[p] ?? .3, off = .27 - Math.max(.05, rad), X = (x + .5) * CS + a * off, Z = (z + .5) * CS + b * off; if (!clear(X, Z, 2.5)) continue;
      this.props.push({ p, x: X, z: Z, r: Math.atan2(-a, -b) + (p === 'mannequin' ? (r() < .75 ? Math.PI : 0) : p === 'cart' ? Math.PI / 2 : 0), s: 1 }); this.block(X, Z, rad); c++;
    }
    this.props = this.props.filter(p => this.isOpen(Math.floor(p.x / CS), Math.floor(p.z / CS)));
  }
  placeDoors() {                           // фальшивые двери вдоль коридоров
    if (!this.def.doors) return; const { r, W, H } = this;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const v = a !== 0;
      for (let u = M; u < (v ? W : H) - M; u++) for (let t = M + 1, run = 0; t < (v ? H : W) - M; t++) {
        const x = v ? u : t, z = v ? t : u, ok = this.isOpen(x, z) && this.zone[this.i(x, z)] === 0 && !this.isOpen(x + a, z + b) && !this.isOpen(x + 2 * a, z + 2 * b) && !this.blk[this.i(x, z)];
        run = ok ? run + 1 : 0; if (run === 8) { this.doors.push({ x: (v ? u + (a > 0 ? 1 : 0) : t - 2) * CS, z: (v ? t - 2 : u + (b > 0 ? 1 : 0)) * CS, a, b, n: r() < .12 ? 214 : 200 + this.doors.length % 98 }); run = 0; }
      }
    }
    for (const o of this.rooms) this.doors.push({ x: o.cx * CS + (o.dx < 0 ? CS : 0), z: o.cz * CS + (o.dz < 0 ? CS : 0), plate: 1, a: o.dx, b: o.dz, n: 214 });
  }

  // ---------- навигация ----------
  buildNav() {
    const { W, H } = this, w = this.walk = new Uint8Array(W * H);
    for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) { const i = this.i(x, z); if (!this.open[i] || this.blk[i]) continue; if (this.open[i - 1] & this.open[i + 1] & this.open[i - W] & this.open[i + W]) w[i] = 1; }
    this.q = new Int32Array(W * H);
  }
  field(tx, tz, out, max = 400) {          // расстояние до цели для всех клеток рядом
    const { W, walk, q } = this; out ||= new Int16Array(W * this.H); out.fill(-1);
    const s = this.nearWalk(tx, tz); if (s < 0) return out; let a = 0, b = 0; q[b++] = s; out[s] = 0;
    while (a < b) { const i = q[a++], d = out[i] + 1; if (d > max) break; for (const n of [i - 1, i + 1, i - W, i + W]) if (walk[n] && out[n] < 0) { out[n] = d; q[b++] = n; } }
    return out;
  }
  nearWalk(x, z) { const cx = Math.floor(x / CS), cz = Math.floor(z / CS); for (let k = 0; k < 8; k++) for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) if (Math.max(Math.abs(a), Math.abs(b)) === k && this.in(cx + a, cz + b) && this.walk[this.i(cx + a, cz + b)]) return this.i(cx + a, cz + b); return -1; }
  descend(f, x, z) {                       // направление к цели по полю
    const i = this.nearWalk(x, z); if (i < 0 || f[i] < 0) return null; const { W } = this; let c = i;
    for (let k = 0; k < 5; k++) { let best = c; for (const n of [c - 1, c + 1, c - W, c + W, c - 1 - W, c + 1 - W, c - 1 + W, c + 1 + W]) if (f[n] >= 0 && f[n] < f[best]) best = n; if (best === c) break; c = best; }
    const X = (c % W + .5) * CS, Z = (Math.floor(c / W) + .5) * CS; if (this.los(x, z, X, Z)) return [X, Z];
    let best = i; for (const n of [i - 1, i + 1, i - W, i + W]) if (f[n] >= 0 && f[n] < f[best]) best = n; return [(best % W + .5) * CS, (Math.floor(best / W) + .5) * CS];
  }
  los(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / .2); for (let k = 1; k < n; k++) if (!this.isOpen(Math.floor((x0 + (x1 - x0) * k / n) / CS), Math.floor((z0 + (z1 - z0) * k / n) / CS))) return false; return true;
  }
  ray(x, z, dx, dz, max = 60) { for (let t = 0; t < max; t += .04) if (!this.isOpen(Math.floor((x + dx * t) / CS), Math.floor((z + dz * t) / CS))) return t; return max; }
  floorAt(x, z) { const X = Math.floor(x / CS), Z = Math.floor(z / CS); return this.in(X, Z) ? this.fy[this.i(X, Z)] : 0; }
  zoneAt(x, z) { const X = Math.floor(x / CS), Z = Math.floor(z / CS); return this.in(X, Z) ? this.zone[this.i(X, Z)] : 0; }
  ceilAt(x, z) { const X = Math.floor(x / CS), Z = Math.floor(z / CS); return this.in(X, Z) ? this.cy[this.i(X, Z)] : 3; }
  solidAt(x, z) { const X = Math.floor(x / CS), Z = Math.floor(z / CS); if (!this.in(X, Z)) return true; const i = this.i(X, Z); return !this.open[i] || this.blk[i] === 1; }
  hit(x, z, rad) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (this.solidAt(x + a * rad, z + b * rad)) return true; return false; }
  edgeDist(x, z) { const l = this.line; return Math.min(x - l.x0, z - l.z0, l.x1 - x, l.z1 - z); }
  randomSpot(x, z, a, b) { for (let k = 0; k < 400; k++) { const t = Math.random() * 6.283, d = a + Math.random() * (b - a), X = x + Math.cos(t) * d, Z = z + Math.sin(t) * d, cx = Math.floor(X / CS), cz = Math.floor(Z / CS); if (this.in(cx, cz) && this.walk[this.i(cx, cz)] && this.edgeDist(X, Z) > 9 && this.zone[this.i(cx, cz)] !== 1 && this.zone[this.i(cx, cz)] !== 3) return [X, Z]; } return null; }

  // ---------- запечка света ----------
  bake() {
    const { W, H, open } = this, w = W * LT, h = H * LT, ts = CS / LT, A = new Float32Array(w * h * 4), B = new Float32Array(w * h * 4);
    for (const l of this.lamps) {
      if (l.g < 0) continue; const R = l.kind === 'post' ? 15 : Math.min(17, 8 + l.h * .9), F = 9 * l.pw, dy = Math.max(1, l.h - 1), y2 = dy * dy;
      const x0 = Math.max(0, Math.floor((l.x - R) / ts)), x1 = Math.min(w - 1, Math.floor((l.x + R) / ts)), z0 = Math.max(0, Math.floor((l.z - R) / ts)), z1 = Math.min(h - 1, Math.floor((l.z + R) / ts));
      const lx = l.x / CS, lz = l.z / CS;
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const cx = (x + .5) / LT, cz = (z + .5) / LT; if (!open[Math.floor(cz) * W + Math.floor(cx)]) continue;
        const dx = (lx - cx) * CS, dz = (lz - cz) * CS, d2 = dx * dx + dz * dz; if (d2 > R * R) continue;
        const D = Math.sqrt(d2), n = Math.ceil(D / CS * 1.35); let vis = 1;
        for (let k = 1; k < n; k++) { const t = k / n; if (!open[Math.floor(cz + (lz - cz) * t) * W + Math.floor(cx + (lx - cx) * t)]) { vis = 0; break; } }
        if (!vis) continue; const e = 1 - d2 / (R * R), I = F * e * e / (d2 + y2), len = Math.sqrt(d2 + y2), o = (z * w + x) * 4;
        A[o + l.g] += I; B[o] += I * dx / len; B[o + 1] += I * dz / len;
      }
    }
    const cell = new Float32Array(W * H); let sum = 0, cnt = 0;
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (open[z * W + x]) { const o = ((z * LT) * w + x * LT) * 4, t = A[o] + A[o + 1] + A[o + 2] + A[o + 3]; cell[z * W + x] = t; sum += t; cnt++; }
    this.meanLight = sum / Math.max(1, cnt);
    let cur = cell.slice(), nxt = new Float32Array(W * H);          // отскок: свет растекается по открытым клеткам
    for (let k = 0; k < 26; k++) { for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) { const i = z * W + x; if (!open[i]) continue; let s = cur[i], c = 1; if (open[i - 1]) { s += cur[i - 1]; c++; } if (open[i + 1]) { s += cur[i + 1]; c++; } if (open[i - W]) { s += cur[i - W]; c++; } if (open[i + W]) { s += cur[i + W]; c++; } nxt[i] = s / c * .985 + cell[i] * .012; } [cur, nxt] = [nxt, cur]; }
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
      const o = (z * w + x) * 4, i = Math.floor(z / LT) * W + Math.floor(x / LT); if (!open[i]) continue; const t = A[o] + A[o + 1] + A[o + 2] + A[o + 3] + 1e-4; B[o] /= t; B[o + 1] /= t; B[o + 2] = cur[i];
      let c = 0, a = 0; for (let b = -2; b <= 2; b += 2) for (let e = -2; e <= 2; e += 2) { const X = Math.floor((x + e) / LT), Z = Math.floor((z + b) / LT); c++; a += X >= 0 && Z >= 0 && X < W && Z < H ? open[Z * W + X] : 0; } B[o + 3] = a / c;
    }
    for (let pass = 0; pass < 2; pass++) for (const T of [A, B]) {   // растянуть свет в стены, чтобы не было чёрной каймы
      const src = T.slice(); for (let z = 1; z < h - 1; z++) for (let x = 1; x < w - 1; x++) { const o = (z * w + x) * 4; if (open[Math.floor(z / LT) * W + Math.floor(x / LT)]) continue; let c = 0; const s = [0, 0, 0, 0]; for (const n of [o - 4, o + 4, o - w * 4, o + w * 4]) if (src[n] + src[n + 1] + src[n + 2] + src[n + 3] !== 0) { c++; for (let k = 0; k < 4; k++) s[k] += src[n + k]; } if (c) for (let k = 0; k < 4; k++) T[o + k] = s[k] / c; }
    }
    this.lm = { A, B, w, h, ts }; return this.lm;
  }
  lightAt(x, z, G) { const { A, B, w, h, ts } = this.lm, X = Math.min(w - 1, Math.max(0, Math.floor(x / ts))), Z = Math.min(h - 1, Math.max(0, Math.floor(z / ts))), o = (Z * w + X) * 4; return A[o] * G[0] + A[o + 1] * G[1] + A[o + 2] * G[2] + A[o + 3] * G[3] + B[o + 2] * .3 * G[0]; }
}
