// Снаряжение: пять вещей по четыре ступени, платятся запчастями с уровней. Состояние лежит рядом с навыками.
import { Mesher } from './models.js';
export const GEAR = [
  ['lamp', 'Фонарь', ['Ярче, батарея живёт дольше', 'Шире луч', 'Ещё ярче, слепит дольше', 'Прожектор']],
  ['gun', 'Пистолет', ['Магазин на 20', 'Стреляет быстрее', 'Магазин на 28, бьёт дальше', 'Держит его вдвое дольше']],
  ['met', 'Прибор', ['Пищит, когда он в 14 метрах', 'Слышит его за 22 метра', 'Показывает сторону', 'Слышит за 40 метров']],
  ['bag', 'Рюкзак', ['Патронов из ящика больше', 'Две запчасти вместо одной', 'Лишний патронный ящик на уровень', 'Кассета в начале уровня']],
  ['boot', 'Ботинки', ['Шаги тише', 'Бежишь быстрее', 'Ещё тише', 'Бесшумный шаг']],
];
export const TOPG = 4, PRICE = [3, 6, 10, 16];
let geo; export const partGeo = () => geo ||= (() => { const m = new Mesher(), n = 12; for (let i = 0; i < n; i++) { const a = i / n * 6.283; m.box(.026, .022, .03, '#8d8775', Math.cos(a) * .078, .016, Math.sin(a) * .078, 0, -a, 0); } m.cyl(.07, .07, .02, '#a39b84', 0, .016, 0, 0, 0, 0, 28).cyl(.026, .026, .05, '#5b564a', 0, .03, 0, 0, 0, 0, 18).box(.15, .008, .1, '#1d3a2a', .1, .006, .07, 0, .5, 0).box(.035, .016, .035, '#15161a', .09, .016, .06, 0, .5, 0).cyl(.01, .01, .03, '#b0763a', .14, .022, .08, 0, 0, 0, 12).cyl(.01, .01, .03, '#31465e', .12, .022, .105, 0, 0, 0, 12); return m.geo(); })();
export class Gear {
  constructor(skills) { this.K = skills; }
  get s() { return this.K.s.gear ||= {}; }
  get n() { return this.K.s.parts || 0; }
  lv(k) { return Math.min(TOPG, this.s[k] || 0); }
  add(n) { this.K.s.parts = this.n + n; this.K.keep(); }
  cost(k) { const n = this.lv(k); return n >= TOPG ? 0 : PRICE[n]; }
  get can() { return GEAR.some(([k]) => this.cost(k) && this.cost(k) <= this.n); }
  buy(k) { const c = this.cost(k); if (!c || c > this.n) return false; this.K.s.parts = this.n - c; this.s[k] = this.lv(k) + 1; this.K.keep(); return true; }
  // числа, которые берёт игра
  get light() { return [1, 1.35, 1.35, 1.8, 2.3][this.lv('lamp')]; }
  get cone() { return [1, 1, 1.18, 1.18, 1.3][this.lv('lamp')]; }
  get drain() { return [1, .8, .7, .6, .45][this.lv('lamp')]; }
  get stun() { return [1, 1, 1, 1.25, 1.35][this.lv('lamp')] * [1, 1, 1, 1.1, 2][this.lv('gun')]; }
  get mag() { return [16, 20, 20, 28, 32][this.lv('gun')]; }
  get rate() { return [.45, .45, .32, .32, .26][this.lv('gun')]; }
  get reach() { return [34, 34, 34, 48, 60][this.lv('gun')]; }
  get hear() { return [0, 14, 22, 26, 40][this.lv('met')]; }
  get ammo() { return [4, 6, 7, 8, 10][this.lv('bag')]; }
  get find() { return this.lv('bag') > 1 ? 2 : 1; }
  get quiet() { return [1, .8, .8, .55, .3][this.lv('boot')]; }
  get speed() { return [1, 1, 1.08, 1.08, 1.14][this.lv('boot')]; }
}
