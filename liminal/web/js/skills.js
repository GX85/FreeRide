// Навыки: очки за уровни и роутеры, семь умений по пять ступеней. Каждое меняет числа, которые игра уже считает.
import { LIM } from './map.js';
import { Gear, GEAR, TOPG } from './gear.js';
export const SKILLS = [
  ['eng', 'Инженерия', 'Без неё роутер не собрать. Детали встают быстрее'],
  ['end', 'Выносливость', 'Дольше бежишь и быстрее отдыхаешь'],
  ['sneak', 'Скрытность', 'Шумишь тише, он раньше теряет тебя из виду'],
  ['def', 'Оборона', 'Свет и пуля держат его дольше, вырваться легче'],
  ['med', 'Медицина', 'Раны понемногу затягиваются сами'],
  ['eye', 'Внимательность', 'Детали и батарейки рядом подсвечены'],
  ['calm', 'Хладнокровие', 'Паника растёт медленнее'],
];
const TOP = 5, COST = [1, 1, 2, 2, 3], FREE = { tech: 'eng', elec: 'eng', runner: 'end', sound: 'sneak', cop: 'def', medic: 'med' }, NEED = { 5: 1, 11: 2, 17: 2, 23: 3, 32: 3, 41: 4, 49: 5 }, $ = id => document.getElementById(id);
export const ROUTERS = Object.keys(NEED).map(Number);   // на каких этажах (с нуля) стоят роутеры
export class Skills {
  constructor(G) { this.G = G; this.gear = G.gear = new Gear(this); this.set(); this.heal = 0; }
  set(s) { this.s = { pts: 0, lv: {}, done: [], net: [], parts: 0, ...s, gear: { ...s?.gear } }; this.badge(); }
  keep() { this.G.keepSkills(this.s); this.badge(); }
  badge() { const b = $('b-skills'); if (b) b.textContent = this.s.pts ? `Навыки и снаряга: ${this.s.pts}` : 'Навыки и снаряга'; }
  lv(k) { return Math.min(TOP, (this.s.lv[k] || 0) + (FREE[this.G.profile.role] === k ? 1 : 0)); }
  k(id, per) { return 1 + per * this.lv(id); }
  cost(k) { const n = this.lv(k); return n >= TOP ? 0 : COST[n]; }
  get can() { return this.gear.can || SKILLS.some(([k]) => this.cost(k) && this.cost(k) <= this.s.pts); }
  need(n) { return NEED[n] || 0; }
  short(n) { return Math.max(0, this.need(n) - this.lv('eng')); }
  get left() { return ROUTERS.filter(n => !this.s.net.includes(n)).length; }
  // очко даём один раз за этаж, и ещё два за роутер
  gain(n) { if (this.s.done.includes(n)) return 0; this.s.done.push(n); this.s.pts++; this.keep(); return 1; }
  reboot(n) { if (n >= LIM || this.s.net.includes(n)) return 0; this.s.net.push(n); this.s.pts += 2; this.keep(); return 2; }
  learn(k) { if (this.lv(k) >= TOP) return; this.s.lv[k] = (this.s.lv[k] || 0) + 1; this.keep(); }
  // числа ERROR 201 с поправкой на навыки
  tune(f) { const a = this.lv('sneak'), d = this.lv('def'); return a || d || this.gear.stun > 1 ? { ...f, eye: f.eye * (1 - .06 * a), lost: f.lost * (1 - .08 * a), stun: f.stun * (1 + .12 * d) * this.gear.stun, mash: Math.max(4, f.mash - Math.round(d * .7)) } : f; }
  // лечит: одна жизнь за 4 минуты на первой ступени, за полторы на пятой
  tick(dt, hurt) { const n = this.lv('med'); if (!n || !hurt) { this.heal = 0; return false; } if ((this.heal += dt) < 275 - 37 * n) return false; this.heal = 0; return true; }
  screen() { return new Promise(done => { this.done = done; this.draw(); }); }
  draw() {
    const box = $('sk'), at = document.activeElement?.dataset?.k; box.innerHTML = ''; $('sk-p').textContent = `Запчасти лежат на уровнях и в ящиках. Роутеров осталось: ${this.left} из ${ROUTERS.length}.`;
    const head = (t, s) => { const e = document.createElement('h3'), q = document.createElement('span'); e.textContent = t; q.textContent = s; e.append(q); box.append(e); }, row = (k, n, d, l, top, c, cant, go) => { const b = document.createElement('button'), t = document.createElement('b'), v = document.createElement('i'), m = document.createElement('small'), e = document.createElement('em'); b.dataset.k = k; t.textContent = n; m.textContent = d; v.setAttribute('aria-label', `${l} из ${top}`); for (let i = 0; i < top; i++) { const q = document.createElement('u'); if (i < l) q.className = 'on'; v.append(q); } e.textContent = c ? `${c} шт.` : 'максимум'; b.disabled = cant; b.append(t, v, e, m); b.onclick = () => { go(); this.G.audio.play('click', { dry: 1, g: 1.2, rate: 1.2 }); this.draw(); }; box.append(b); if (k === at) b.focus(); };
    const q = this.gear; head('Снаряга', `Запчастей: ${q.n}`); for (const [k, n, d] of GEAR) { const l = q.lv(k), c = q.cost(k); row(k, n, d[Math.min(l, TOPG - 1)], l, TOPG, c, !c || c > q.n, () => q.buy(k)); } head('Навыки', `Очков: ${this.s.pts}`);
    for (const [k, n, d] of SKILLS) {
      const b = document.createElement('button'), t = document.createElement('b'), v = document.createElement('i'), m = document.createElement('small'), c = this.cost(k), l = this.lv(k); b.dataset.k = k; t.textContent = n; m.textContent = d; v.setAttribute('aria-label', `${l} из ${TOP}`);
      for (let i = 0; i < TOP; i++) { const q = document.createElement('u'); if (i < l) q.className = 'on'; v.append(q); } const e = document.createElement('em'); e.textContent = c ? `+1 за ${c}` : 'максимум'; b.disabled = !c || c > this.s.pts; b.append(t, v, e, m);
      b.onclick = () => { this.s.pts -= c; this.learn(k); this.G.audio.play('click', { dry: 1, g: 1.2, rate: 1.2 }); this.draw(); }; box.append(b); if (k === at) b.focus();
    }
  }
  close() { const f = this.done; this.done = null; f?.(); }
}
