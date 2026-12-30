// Дела на этажах: найти, принести, включить, дозвониться, выключить. За каждое кусок рисунка с кодом.
import * as THREE from 'three';
import { propMesh, getProp } from './assets.js';
import { patch } from './gfx.js';
import { Mesher } from './models.js';
import { rng, CS } from './map.js';
import { wallSpot } from './haunt.js';
import { crayon, pen, doodleTex } from './studio.js';
import { QUESTS2 } from './floors2.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
export const PIECES = 24;                 // кусков рисунка; ниже 24-го этажа вместо кусков страницы его дневника
// kind: bring собрать и отнести, use сделать на месте, order по порядку, phone трубки, find на звук, tvs экраны, code цифры и замок
export const QUESTS = [
  { t: 'Вернуть свет', kind: 'bring', n: 3, item: '#fuse', verb: 'Взять предохранитель', what: 'Предохранители', to: 'power_box_01', put: 'Вставить предохранители', wall: 1, end: 'Свет есть. Ненадолго.' },
  { t: 'Выключить музыку', kind: 'use', n: 4, item: 'boombox', hold: 1.6, verb: 'Держите, чтобы выключить', what: 'Магнитофоны', snd: 'laugh', end: 'Тихо. Стало хуже.' },
  { t: 'Чаепитие', kind: 'bring', n: 4, item: 'rubber_duck_toy', sc: 1.5, verb: 'Взять гостя', what: 'Гости', to: 'tea_set_01', on: 'coffee_table_round_01', put: 'Рассадить гостей', end: 'Все сидят. Одного не хватает.' },
  { t: 'Открыть шкафчик', kind: 'code', n: 4, what: 'Цифры на стенах', to: 'metal_tool_chest', put: 'Набрать цифры', end: 'Внутри рисунок. И чьи-то волосы.' },
  { t: 'Накормить его', kind: 'bring', n: 4, item: 'pot_enamel_01', verb: 'Взять кастрюлю', what: 'Кастрюли', to: 'WoodenTable_01', put: 'Поставить на стол', end: 'Он поел. Он ещё хочет.' },
  { t: 'Отпустить тормоза', kind: 'order', n: 4, item: '#valve', hold: 2.2, verb: 'Держите, чтобы крутить', what: 'Вентили по порядку', wall: 1, end: 'Где-то внизу поехало.' },
  { t: 'Ответить на звонки', kind: 'phone', n: 4, item: '#phone', verb: 'Снять трубку', what: 'Звонки', end: 'Больше никто не позвонит.' },
  { t: 'День рождения', kind: 'bring', n: 5, item: 'cardboard_box_01', sc: .8, verb: 'Взять подарок', what: 'Подарки', to: 'round_wooden_table_01', put: 'Положить подарки', end: 'С днём рождения. Тебе сегодня ноль.' },
  { t: 'Погасить гостей', kind: 'tvs', n: 5, what: 'Выключить телевизоры', end: 'Экраны чёрные. В каждом отражаешься ты.' },
  { t: 'Кто-то сигналит', kind: 'find', n: 4, item: 'vintage_suitcase', snd: 'horn', verb: 'Открыть чемодан', what: 'Найти, откуда звук', end: 'Он всё это время стоял за машиной.' },
  { t: 'Лишний манекен', kind: 'find', n: 4, item: 'marble_bust_01', snd: 'breath', verb: 'Потрогать', what: 'Найти, кто дышит', end: 'Тёплый.' },
  { t: 'Последний сеанс', kind: 'bring', n: 4, item: 'portable_cassette_player', sc: 1.5, verb: 'Взять плёнку', what: 'Плёнки', to: 'vintage_video_camera', on: 'painted_wooden_nightstand', put: 'Запустить сеанс', end: 'На плёнке ты спишь.' },
  { t: 'Спустить воду', kind: 'use', n: 5, item: '#valve', hold: 2.6, verb: 'Держите, чтобы крутить', what: 'Вентили', wall: 1, end: 'Уходит. Под водой кто-то сидел.' },
  { t: 'Закрыть краны', kind: 'use', n: 5, item: '#valve', hold: 1.8, verb: 'Держите, чтобы закрыть', what: 'Краны', wall: 1, snd: 'splash', end: 'Капает всё равно. Это не из крана.' },
  { t: 'Собрать звёзды', kind: 'bring', n: 5, item: '#star', verb: 'Взять звезду', what: 'Звёзды', to: 'vintage_suitcase', put: 'Сложить в чемодан', end: 'Небо стало чёрное.' },
  { t: 'Закрыть заслонки', kind: 'order', n: 5, item: '#valve', hold: 2.4, verb: 'Держите, чтобы крутить', what: 'Заслонки по порядку', wall: 1, end: 'Течение остановилось. Кто-то шёл по нему.' },
  { t: 'Потерялся ребёнок', kind: 'find', n: 5, item: 'rubber_duck_toy', sc: 1.6, snd: 'kid', verb: 'Позвать', what: 'Идти на голос', end: 'Это был не ребёнок.' },
  { t: 'Запустить насосы', kind: 'use', n: 4, item: 'old_military_compressor', hold: 4, verb: 'Держите, чтобы запустить', what: 'Насосы', loud: 1, end: 'Работают. Он услышал.' },
  { t: 'Открыть сейф', kind: 'code', n: 5, what: 'Цифры на стенах', to: 'medical_box', on: 'painted_wooden_nightstand', put: 'Набрать цифры', end: 'Образец номер ноль. На бирке ваше имя.' },
  { t: 'Сжечь свою папку', kind: 'bring', n: 5, item: 'clipboard', sc: 1.2, verb: 'Взять лист дела', what: 'Листы дела', to: 'metal_trash_can', put: 'Бросить и поджечь', end: 'Горит плохо. Пахнет волосами.' },
  { t: 'Дозвониться наверх', kind: 'phone', n: 5, item: '#phone', verb: 'Снять трубку', what: 'Звонки', end: 'Наверху тоже он.' },
  { t: 'Стучат из двери', kind: 'find', n: 4, item: 'vintage_grandfather_clock_01', snd: 'knock', verb: 'Открыть часы', what: 'Идти на стук', end: 'Стучали изнутри. Теперь снаружи.' },
  { t: 'Погасить окна', kind: 'tvs', n: 7, what: 'Выключить телевизоры', end: 'Во всём доме темно. Кроме одного окна.' },
  { t: 'Найти отличия', kind: 'use', n: 6, item: ['rubber_boots', 'wooden_bucket_01', 'vintage_electric_kettle', 'vintage_crutches_01', 'throw_pillows_01', 'boombox', 'desk_lamp_arm_01'], hold: 1.5, verb: 'Держите, чтобы убрать лишнее', what: 'Лишние вещи', end: 'Осталось одно отличие. Ты.' },
  ...QUESTS2,
];
export const questFor = n => QUESTS[n % QUESTS.length], prize = n => n >= 1000 ? 'кассету' : n < PIECES ? 'кусок рисунка' : 'страницу дневника';
const MODELS = {
  '#fuse': () => new Mesher().cyl(.028, .028, .15, '#cfc7b4', 0, .03, 0, 0, 0, Math.PI / 2, 14).cyl(.031, .031, .03, '#a5843c', -.07, .03, 0, 0, 0, Math.PI / 2, 14).cyl(.031, .031, .03, '#a5843c', .07, .03, 0, 0, 0, Math.PI / 2, 14).geo(),
  '#valve': () => { const m = new Mesher().cyl(.06, .07, .3, '#4b443b', 0, 0, .1, Math.PI / 2, 0, 0, 16).cyl(.075, .075, 2.6, '#5c5247', .0, .1, .02, 0, 0, 0, 14).cyl(.11, .11, .1, '#403a33', 0, .1, .02, 0, 0, 0, 14); return m.geo(); },
  '#wheel': () => { const m = new Mesher(), n = 22; for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.283; m.cyl(.017, .017, .062, '#7d1c14', Math.cos(a) * .2, Math.sin(a) * .2, 0, 0, 0, a, 8); } for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; m.cyl(.011, .011, .2, '#7d1c14', Math.cos(a) * .1, Math.sin(a) * .1, 0, 0, 0, a - Math.PI / 2, 8); } return m.ball(.032, '#4b443b', 0, 0, .01).geo(); },
  '#phone': () => { const m = new Mesher().box(.23, .075, .2, '#6e120f', 0, .04, 0).box(.17, .05, .13, '#7d1512', 0, .1, -.02).cyl(.062, .066, .014, '#1a1613', 0, .092, .05, .35, 0, 0, 22).cyl(.03, .03, .016, '#cfc4a8', 0, .097, .05, .35, 0, 0, 16).box(.24, .032, .042, '#5e0f0c', 0, .158, -.03).ball(.036, '#5e0f0c', -.11, .14, -.03, .9).ball(.036, '#5e0f0c', .11, .14, -.03, .9); for (let i = 0; i < 9; i++) { const a = -.4 + i * .62; m.cyl(.007, .007, .018, '#cfc4a8', Math.cos(a) * .045, .097 + Math.sin(a) * -.014, .05 + Math.sin(a) * .042, .35, 0, 0, 8); } return m.geo(); },
  '#lever': () => new Mesher().box(.26, .46, .05, '#4b443b', 0, .1, .03).box(.05, .3, .03, '#1a1613', 0, .1, .06).box(.3, .06, .06, '#a5843c', 0, -.13, .05).box(.3, .06, .06, '#a5843c', 0, .33, .05).geo(),
  '#arm': () => new Mesher().cyl(.014, .014, .26, '#8f8a7c', 0, .13, 0, 0, 0, 0, 12).cyl(.03, .026, .13, '#7d1c14', 0, .29, 0, 0, 0, 0, 14).ball(.03, '#7d1c14', 0, .355, 0, 1).ball(.032, '#403a33', 0, 0, 0, 1).geo(),
  '#mask': () => { const m = new Mesher().ball(.17, '#e8dfc8', 0, .2, 0, 1.25); for (const s of [-1, 1]) m.ball(.042, '#0d0908', s * .06, .25, .135, 1.5); m.box(.13, .018, .02, '#0d0908', 0, .1, .143); for (let i = -2; i <= 2; i++) m.box(.006, .05, .02, '#0d0908', i * .026, .1, .145); return m.geo(); },
  '#star': () => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + Math.PI / 2, r = i % 2 ? .1 : .24; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const g = new THREE.ExtrudeGeometry(s, { depth: .04, bevelSize: .02, bevelThickness: .02, bevelSegments: 3 }); g.translate(0, .28, -.02); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([.95, .78, .3], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; },
};
const cache = {}, geoOf = k => cache[k] ||= MODELS[k](); let vm; const mat = () => vm ||= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .48, metalness: .12 }), { macro: .7, nocau: 1 }); let sm; const starMat = () => sm ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, emissive: 0xc9962a, emissiveIntensity: 1.4 });
export const questProps = def => { const q = questFor(def.n); return ['Television_01', 'television_02', 'painted_wooden_nightstand', 'painted_wooden_chair_01', q.to, q.on, 'cardboard_box_01', ...[q.item].flat()].filter(n => n && n[0] !== '#'); };
function model(n, sc = 1) { const g = new THREE.Group(); let m; if (n[0] === '#') { m = new THREE.Mesh(geoOf(n), n === '#star' ? starMat() : mat()); m.castShadow = m.receiveShadow = true; if (n === '#valve') { const w = new THREE.Mesh(geoOf('#wheel'), mat()); w.castShadow = true; w.position.set(0, 0, .26); g.add(w); g.userData.wheel = w; } if (n === '#lever') { const w = new THREE.Mesh(geoOf('#arm'), mat()); w.castShadow = true; w.position.set(0, .1, .08); w.rotation.x = .5; g.add(w); g.userData.arm = w; } } else { m = propMesh(n); m.position.y = -getProp(n).box.min.y * sc; } m.scale.setScalar(sc); g.add(m); return g; }
const top = n => { const b = getProp(n).box; return b.max.y - b.min.y; };
export function tileCanvas(code, i) {    // один кусок общего рисунка 6 × 4, цифра лежит на четырёх кусках
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), x = i % 6, y = i / 6 | 0; g.fillStyle = '#c4b796'; g.fillRect(0, 0, 256, 256); g.translate(-x * 256, -y * 256); const { S, ln, ring, R, him, fill } = pen(4471); for (let k = 0; k < 26; k++) ln(R(0, 1536), R(0, 1024), R(0, 1536), R(0, 1024), k % 3 ? '#8f7f5c' : '#7d6a49', 4); him(250, 150, 1.1); him(1240, 120, 1.15); ring(768, 512, 700, 470, '#6b5636', 9); ln(0, 1000, 1536, 985, '#3c6130', 14); g.globalAlpha = 1; crayon(g, S.map(s => ({ ...s, c: s.c === '#100c0b' ? '#8d7f63' : s.c })));
  g.textAlign = 'center'; g.textBaseline = 'middle'; for (let k = 0; k < 6; k++) { const X = (k % 3) * 512 + 256, Y = (k / 3 | 0) * 512 + 262; for (const [o, a] of [[0, 1], [5, .5], [-4, .4]]) { g.globalAlpha = a; g.fillStyle = '#7e130e'; g.font = '520px Pangolin, cursive'; g.fillText(code[k], X + o, Y + o * .6); } } g.globalAlpha = 1; return c;
}
const REACH = 3;
export class Quest {
  constructor(G) { this.G = G; this.pts = []; }
  build(world, L, keep) {
    const { G } = this, q = this.q = questFor(L.def.n), r = rng(G.seed * 31 + 5), rooms = [...L.rooms].sort((a, b) => r() - .5); this.w = world; this.L = L; this.pts = []; this.piece = null; this.done = 0; this.got = new Set(); this.digits = Array.from({ length: q.n }, () => Math.floor(r() * 10)); this.ring = 1; this.hint = 0; this.over = 0; this.extra = [];
    const tvs = q.kind === 'tvs', fd = L.field(L.start.gx, L.start.gz, null, 30000), far = o => { const i = L.nearWalk(o.ox, o.oz); return i < 0 || fd[i] < 0 ? 1e6 : fd[i]; }; this.fd = fd;
    // берём только ближние комнаты, до которых есть дорога; дальше 170 м вещь не кладём, ставим у стены поближе
    if (!tvs) { const ok = rooms.filter(o => far(o) < 1e6).sort((a, b) => far(a) - far(b)), pool = (ok.length ? ok : rooms).slice(0, q.n + 1); for (let i = 0; i < q.n + 1; i++) if (!pool[i] || far(pool[i]) > 340) { const c = this.close(fd, 60, 320, pool); if (c) pool[i] = c; } for (let i = pool.length; i--;) if (!pool[i]) pool.splice(i, 1); rooms.length = 0; rooms.push(...pool.sort(() => r() - .5)); }
    const last = tvs ? null : rooms.pop(), n = Math.min(q.n, rooms.length); if (last && ['bring', 'code'].includes(q.kind)) this.goal = this.at(last, { goal: 1 }); else { this.goal = null; if (last) rooms.push(last); } this.n = tvs ? Math.min(q.n, G.haunt.tvs.length) : n; this.digits.length = Math.min(this.digits.length, Math.max(1, n)); if (tvs) { this.clear(G.haunt.tvs.map(t => [t.x + t.n.x * .9, t.z + t.n.z * .9, t.x, t.z])); return; } { rooms.sort((a, b) => far(a) - far(b)); const c = this.close(fd); if (c) rooms.unshift(c); }   // первое дело рядом с лифтом, дальше всё дальше
    for (let i = 0; i < n; i++) this.pts.push(this.at(rooms[i], { i })); if (keep) for (const i of keep) { const o = this.pts[i]; if (o) this.finish(o, 1); }
    this.clear([...this.pts, this.goal].filter(Boolean).map(o => [o.ox, o.oz, o.x, o.z]));
  }
  // дорога к каждой цели всегда свободна: вещи, которые перегородили проход, убираем
  clear(list) {
    const { L, fd } = this, W = L.W, C = CS; let n = 0; const free = (x, z) => { n += L.unblock(x, z, .46); };
    for (const [ox, oz, x, z] of list) {
      let i = L.nearWalk(ox, oz); if (i < 0) continue; const X = k => (k % W + .5) * C, Z = k => ((k / W | 0) + .5) * C, sx = X(i), sz = Z(i);
      for (let k = 0; k <= 6; k++) { const t = k / 6 * .8; free(sx + (x - sx) * t, sz + (z - sz) * t); }
      for (let g = 0; g < 30000 && fd[i] > 0; g++) { free(X(i), Z(i)); let b = i; for (const m of [i - 1, i + 1, i - W, i + W]) if (fd[m] >= 0 && fd[m] < fd[b]) b = m; if (b === i) break; free((X(i) + X(b)) / 2, (Z(i) + Z(b)) / 2); i = b; }
    }
    this.cleared = n;
  }
  // встать у цели: свободная клетка ближе 2 м, с которой её видно. Нет такой, значит вещи вокруг убираем
  spot(x, z) { const { L } = this, W = L.W, a = Math.floor(x / CS), b = Math.floor(z / CS); for (let k = 0; k < 5; k++) for (let v = -k; v <= k; v++) for (let u = -k; u <= k; u++) { if (Math.max(Math.abs(u), Math.abs(v)) !== k || !L.in(a + u, b + v) || !L.walk[(b + v) * W + a + u]) continue; const X = (a + u + .5) * CS, Z = (b + v + .5) * CS; if (Math.hypot(X - x, Z - z) < 2.1 && L.los(X, Z, x, z)) return 1; } return 0; }
  build2() {
    const { L } = this, all = this.q.kind === 'tvs' ? this.G.haunt.tvs.map(t => [t.x + t.n.x * .9, t.z + t.n.z * .9]) : [...this.pts, this.goal].filter(Boolean).map(o => [o.x, o.z]); this.fixed = 0;
    for (let r = 0; r < 3; r++) { const bad = all.filter(([x, z]) => !this.spot(x, z)); if (!bad.length) break; for (const [x, z] of bad) for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (L.los(x, z, x + a * .4, z + b * .4)) this.fixed += L.unblock(x + a * .4, z + b * .4, .3); L.furnish(); }
    if (this.q.kind === 'tvs') { const T = this.G.haunt.tvs; let ok = 0; T.forEach((t, i) => { const c = L.nearWalk(...all[i]); t.no = c < 0 || !(this.fd[c] >= 0) || !this.spot(...all[i]) ? 1 : 0; ok += 1 - t.no; }); if (ok) this.n = Math.min(this.n, ok); else T.forEach(t => { t.no = 0; }); }   // экран, к которому не подойти, целью не бывает
  }
  close(fd, lo = 24, hi = 150, near = []) { const { L } = this, a = L.start, wide = lo > 24; for (let k = 0; k < (wide ? 60 : 14); k++) { const q = wallSpot(L, a.gx, a.gz, wide ? 20 : 12, wide ? 120 : 34, 30); if (q && near.some(o => o && Math.hypot(o.wx - q.x, o.wz - q.z) < 14)) continue; if (!q || this.G.haunt.tvs.some(t => Math.hypot(t.x - q.x, t.z - q.z) < 3)) continue; const i = L.nearWalk(q.x - q.dx, q.z - q.dz); if (i < 0 || fd[i] < lo || fd[i] > hi) continue; return { wx: q.x, wz: q.z, dx: q.dx, dz: q.dz, ox: q.x - q.dx * 1.2, oz: q.z - q.dz * 1.2, x: q.x - q.dx, z: q.z - q.dz }; } return null; }
  at(R, o) {                              // вещь у дальней стены комнаты
    const { q } = this, rot = Math.atan2(-R.dx, -R.dz), wall = q.wall && !(o.goal && q.on), pt = { ...o, ox: R.ox, oz: R.oz, R, x: R.wx - R.dx * .55, z: R.wz - R.dz * .55, done: false }, g = pt.g = new THREE.Group(); let y = 0; const name = o.goal ? q.to : Array.isArray(q.item) ? q.item[o.i % q.item.length] : q.item;
    if (q.kind === 'code' && !o.goal) { const m = this.sign(String(this.digits[o.i]), '№' + (o.i + 1)); m.position.set(R.wx - R.dx * .02, 1.45, R.wz - R.dz * .02); m.rotation.y = rot; this.w.root.add(m); pt.sign = m; pt.y = 1.45; return pt; }
    if (o.goal && q.on) { g.add(model(q.on)); y = top(q.on); } else if (!wall && !o.goal && ['bring', 'phone'].includes(q.kind) && this.L.def.gen !== 'x') { g.add(model('painted_wooden_nightstand')); y = top('painted_wooden_nightstand'); }
    const m = model(name, o.goal ? 1 : q.sc || 1); m.position.y = y; pt.m = m; g.add(m); if (wall) { g.position.set(R.wx - R.dx * (/^#(valve|lever)$/.test(name) ? .02 : .06), 1.15, R.wz - R.dz * (/^#(valve|lever)$/.test(name) ? .02 : .06)); if (name === 'ornate_mirror_01') m.position.y = -.15; else if (name[0] !== '#') m.position.y = -.35; pt.y = 1.2; } else { g.position.set(pt.x, 0, pt.z); pt.y = y + .15; } g.rotation.y = rot + (wall || o.goal ? 0 : .35); this.w.root.add(g);
    if (q.kind === 'order') { const s = this.sign('I'.repeat(o.i + 1), ''); s.position.set(R.wx - R.dx * .02 + R.dz * .75, 1.55, R.wz - R.dz * .02 + R.dx * .75); s.rotation.y = rot; this.w.root.add(s); } pt.h = pt.y; return pt;
  }
  sign(s, sub) { const c = document.createElement('canvas'); c.width = c.height = 384; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [o, a] of [[0, 1], [4, .5], [-3, .4]]) { g.globalAlpha = a; g.fillStyle = '#7e130e'; g.font = `${s.length > 2 ? 190 : 270}px Pangolin, cursive`; g.fillText(s, 192 + o, 176 + o); g.fillStyle = '#120d0b'; g.font = '58px Pangolin, cursive'; g.fillText(sub, 192 + o * .4, 342); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Mesh(new THREE.PlaneGeometry(.95, .95), patch(new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .95, polygonOffset: true, polygonOffsetFactor: -3 }), { macro: 0, nocau: 1 })); }
  get left() { return this.n - this.done; }
  get saved() { return this.pts.filter(o => o.done).map(o => o.i); }
  text() { const { q } = this; return this.over ? [this.G.havePiece ? 'К лифту. Бегом.' : 'Забрать ' + prize(this.L.def.n), ''] : this.left > 0 ? [q.what, `${this.done} из ${this.n}`] : [q.put || q.what, '']; }
  targets() { if (this.piece) return [this.piece]; if (this.over) return []; if (this.q.kind === 'tvs') return this.G.haunt.tvs.filter(t => t.m < 2 && !t.no).map(t => ({ x: t.x, z: t.z, ox: t.x, oz: t.z, t })); if (this.left > 0) { const a = this.pts.filter(o => !o.done); return ['find', 'phone'].includes(this.q.kind) ? a.slice(0, 1) : a; } return this.goal ? [this.goal] : []; }
  near(p) {
    if (this.piece && Math.hypot(this.piece.x - p.x, this.piece.z - p.z) < REACH && this.L.los(p.x, p.z, this.piece.x, this.piece.z)) return { t: 'Взять ' + prize(this.L.def.n), f: () => this.take() }; if (this.over) return null; const { q } = this;
    const L = this.L, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); let o = null, bd = 9;    // ближайшая цель перед глазами: дотянуться можно и через мебель, но не через стену
    for (const a of this.targets()) { if (a.t) continue; const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz); if (d > REACH || (d > 1.1 && (dx * fx + dz * fz) / d < .45) || !L.los(p.x, p.z, a.x, a.z)) continue; const v = d + (q.kind === 'order' && !a.goal && a.i !== this.done ? 1 : 0); if (v < bd) { bd = v; o = a; } }
    if (o) { if (o.goal) return { t: q.put, f: () => q.kind === 'code' ? this.G.keypad(this.digits.join(''), () => this.end(o), 0, this.digits.join(' ')) : this.end(o) }; if (q.kind === 'code') return { t: 'Запомнить цифру', f: () => this.finish(o) }; if (q.hold) { if (q.kind === 'order' && o.i !== this.done) return { t: `Не этот. Сначала ${this.done + 1}`, f: () => { this.G.audio.play('knock2', { at: [o.x, 1.2, o.z], g: 1.2, rate: .7 }); this.G.fear.noise(o.x, o.z, 20); } }; return { t: q.verb, hold: q.hold, o }; } return { t: q.verb, f: () => this.finish(o) }; } return null;
  }
  turn(o, dt) { const w = o.m?.userData.wheel, h = o.m?.userData.arm; if (w) w.rotation.z -= dt * 3.4; if (h) h.rotation.x = Math.min(2.6, h.rotation.x + dt * 2.1 / this.q.hold); if (this.q.loud) { o.m.position.x = Math.sin(performance.now() / 14) * .008; this.G.fear.noise(o.x, o.z, 40); } }
  finish(o, quiet) {
    const { G, q } = this; if (o.done) return; o.done = true; this.done++; if (['bring', 'find'].includes(q.kind) && o.m) o.m.visible = false; if (quiet) return; const at = [o.x, 1.2, o.z]; if (q.kind === 'phone') { G.audio.play('click', { at, g: 2, rate: .8 }); const k = 'f' + (1 + (this.done - 1) % 4); setTimeout(() => G.state === 'play' && G.haunt.say(k, null, .9), 600); } else if (q.kind === 'find') { G.audio.play('laugh', { at, g: .6, rate: 1.3, dur: 1.4 }); G.audio.sting(.35); } else { G.audio.play('click', { dry: 1, g: 1.6, rate: .7 }); if (q.hold) G.audio.slam(at, .5); } G.fear.noise(o.x, o.z, 22); G.panic(.08); if (q.kind === 'code') G.say(`Цифра №${o.i + 1}: ${this.digits[o.i]}`, 4); G.mark(); if (this.left <= 0) { if (!this.goal) this.end(o); else G.say('Всё. Теперь ' + q.put[0].toLowerCase() + q.put.slice(1) + '.', 4); } else if (Math.random() < .35) G.haunt.ev = Math.min(G.haunt.ev, 4);
  }
  end(o) { if (this.over) return; const { G, q } = this; this.over = 1; G.audio.slam([o.x, 1, o.z], .7); G.say(q.end, 5); G.shake(.35); if (q.t === 'Вернуть свет') G.relight = 14; const R = o.R, x = R ? R.wx - R.dx * .03 : o.wx - o.dx * .03, z = R ? R.wz - R.dz * .03 : o.wz - o.dz * .03; const has = G.pieces.includes(this.L.def.n), m = new THREE.Mesh(new THREE.PlaneGeometry(.42, .42), patch(new THREE.MeshStandardMaterial({ map: this.pt = has || this.L.def.n >= PIECES ? doodleTex(6, '', 2, 256, 1) : new THREE.CanvasTexture(tileCanvas(G.code, this.L.def.n)), roughness: .9, side: 2 }), { macro: 0, nocau: 1 })); this.pt.colorSpace = THREE.SRGBColorSpace; const d = R || o; m.position.set(x + d.dz * .62, 1.42, z + d.dx * .62); m.rotation.set(0, Math.atan2(-d.dx, -d.dz), .09, 'YXZ'); if (o.kind === 2) m.position.set(o.x, o.P.y + .5, o.z); this.w.root.add(m); this.piece = { x: m.position.x - d.dx * .5, z: m.position.z - d.dz * .5, ox: o.ox ?? o.x, oz: o.oz ?? o.z, m, has }; G.mark(); }
  take() { const { G } = this; this.piece.m.visible = false; const has = this.piece.has; this.piece = null; G.havePiece = 1; G.gotPiece(this.L.def.n, has); }
  tick(dt) {                              // звонки, голос, гудки: идти на звук
    const { G, q } = this; if (this.over || !G.free) return; this.ring -= dt; if (this.ring > 0) return; const o = this.targets()[0]; if (!o || o.t) return; const at = [o.x, 1.3, o.z], A = G.audio, d = Math.hypot(o.x - G.p.x, o.z - G.p.z), g = Math.min(4, 1 + d / 22);
    if (q.kind === 'phone') { this.ring = 3.4; for (let i = 0; i < 22; i++) A.hit({ at, g: 0, tone: i % 2 ? 1320 : 1060, tg: .16 * g, d: .07, slide: 1, delay: i * .052 + (i > 10 ? .3 : 0), wet: .5 }); return; } if (!q.snd) { this.ring = 9; return; }
    if (q.snd === 'kid') { this.ring = 5.5; G.haunt.say(d < 12 ? 'g3' : Math.random() < .5 ? 'g1' : 'g2', at, 1.6 * g, d < 30); } else if (q.snd === 'horn') { this.ring = 4.2; for (const f of [311, 392]) A.hit({ at, g: 0, tone: f, tg: .3 * g, d: 1.1, slide: .99, wave: 'sawtooth', atk: .02, wet: .8 }); } else if (q.snd === 'knock') { this.ring = 3.6; for (let i = 0; i < 3; i++) A.play('knock1', { at, g: 1.5 * g, delay: i * .34, dur: .3, wet: .8, ref: 4 }); } else if (q.snd === 'breath') { this.ring = 4.4; A.play('breath', { at, g: 2.4 * g, dur: 3.2, wet: .5, ref: 4 }); } else { this.ring = 6; A.play(q.snd, { at, g: .8 * g, rate: q.snd === 'laugh' ? .8 : 1, dur: 3, wet: .8, ref: 5 }); }
  }
}
