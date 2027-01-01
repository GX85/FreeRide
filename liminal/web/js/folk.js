// Другие группы странников: рация, следы, стоянки, выжившие и тот, кто притворяется одним из них.
// Quest отдаёт сюда задания с полем folk. Каждое можно закончить при любом ответе, от ответов зависит, кто из людей доедет.
import * as THREE from 'three';
import { person, getPerson } from './people.js';
import { walk, Mesher } from './models.js';
import { Face, Body } from './face.js';
import { propMesh, getProp } from './assets.js';
import { patch } from './gfx.js';
import { CS } from './map.js';
import { SAID } from './said.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const NAME = { rita: 'Рита', pavel: 'Павел', kira: 'Кира', oleg: 'Олег' }, OF = { r: 'rita', p: 'pavel', k: 'kira', o: 'oleg' }, C1 = { rita: 'r', pavel: 'p', kira: 'k', oleg: 'o' };
const RADIO = { kind: 'radio', item: '#radio', hold: 3, verb: 'Держите, чтобы поймать волну', what: 'Идти на сигнал', folk: 1 }, TRAIL = { kind: 'trail', n: 4, hold: 1, verb: 'Держите, чтобы осмотреть', what: 'Идти по следам', folk: 1, props: ['vintage_suitcase', 'pot_enamel_01'] }, CAMP = { kind: 'camp', n: 3, item: '#camp', hold: 1.4, verb: 'Держите, чтобы обыскать', what: 'Стоянки', folk: 1, props: ['vintage_suitcase', 'pot_enamel_01', 'russian_food_cans_01'] }, LEAD = { kind: 'escort', n: 1, item: '#soul', what: 'Найти живого', folk: 1 }, FAKE = { kind: 'fake', n: 1, item: '#soul', what: 'Найти подделку', folk: 1 };
// номер этажа (с нуля): задание. say реплики по шагам, note записки, scare что будет после шага
export const STORY = {
  0: { ...RADIO, t: 'Чужая волна', n: 3, say: ['a1', 'a2', 'a3'], scare: [0, 'behind', 0], end: 'Ты здесь не один. До тебя кто-то шёл.' },
  1: { ...TRAIL, t: 'По следам «Маяка»', item: ['rubber_boots', 'vintage_flashlight', 'clipboard', '#camp'], camp: 'МАЯК', say: [0, 0, 0, 'b4'], note: ['Ботинок Олега. Он разулся, чтобы не стучать.', 'Фонарь ещё тёплый. Его бросили включённым.', 'Список группы: Рита, Олег, Павел. Павел зачёркнут.'], scare: [0, 'knock', 0, 0], end: 'На стоянке три спальника. Один пустой и мокрый.' },
  3: { ...CAMP, t: 'Стоянка у стены', camp: 'МАЯК', who: 'pavel', note: ['«Не спим вторую ночь. Кто-то ходит кругами и считает нас вслух».', '«Он досчитал до пяти. Нас четверо».'], first: 'c1', ask: [['Тебя считают мёртвым', 'c2'], ['Рита жива', 'c3'], ['Отдай патроны', 'c4', 'ammo']], scare: ['torch', 'behind', 0], end: 'Павел останется ждать тебя ниже.' },
  6: { ...LEAD, t: 'Вывести Павла', who: 'pavel', first: 'd1', ask: [['Держись рядом', 'd2'], ['Только тихо', 'd3', 'quiet'], ['Отдай фонарь', 'd4', 'bat']], bye: 'd9', slow: .82, end: 'Павел уехал. За ним в кабину вошёл ещё кто-то.' },
  8: { ...RADIO, t: 'Волна Киры', n: 3, say: ['e1', 'e2', 'e3'], scare: [0, 'behind', 'knock'], end: 'Стук слышно и без рации.' },
  10: { ...FAKE, t: 'Лишний в группе', who: ['rita', 'oleg', 'pavel'], end: 'В списке группы стало на одного меньше.' },
  13: { ...TRAIL, t: 'Двойные следы', item: ['throw_pillows_01', 'vintage_flashlight', 'clipboard', '#camp'], camp: 'КИРА', twin: 1, say: [0, 0, 0, 'i4'], note: ['Подушка. Киру учили: в темноте обними что-нибудь и молчи.', 'Стекло разбито изнутри.', '«Если найдёшь это, не зови меня по имени. Оно уже умеет».'], scare: [0, 'behind', 'torch', 'knock'], end: 'Вторые следы обрываются у тебя за спиной.' },
  15: { ...LEAD, t: 'Вывести Киру', who: 'kira', first: 'j1', ask: [['Два', 'j2'], ['Отсюда не вижу', 'j3', 'quiet'], ['Три', 'j4']], bye: 'j9', end: 'Двери закрылись. Кто-то вежливо постучал в них снаружи.' },
  19: { ...CAMP, t: 'Пустая стоянка', camp: 'МАЯК', who: 'rita', note: ['«Олег вернулся в два ночи. И в три. И в четыре».', '«Они все спрашивают, почему я не открываю. Очень вежливо».'], first: 'k1', ask: [['Пойдём к лифту', 'k2'], ['Как их отличить?', 'k3'], ['Он мёртв', 'k4']], scare: ['knock', 'behind', 0], end: 'Рита осталась ждать. Лампу она не гасит.' },
  22: { ...RADIO, t: 'Голоса пропавших', n: 4, say: ['l1', 'l2', 'l3', 'l4'], scare: ['behind', 'torch', 'dark', 0], end: 'Один из них был настоящий. Наверное.' },
  26: { ...LEAD, t: 'Вывести Олега', who: 'oleg', twist: 1, first: 'm1', ask: [['Пойдём', 0], ['Что тебе снилось?', 'm2'], ['Где Рита?', 'm3']], end: 'Настоящий Олег всё ещё сидит в шкафу.' },
  29: { ...FAKE, t: 'Перекличка', who: ['rita', 'kira', 'pavel'], end: 'Перекличка закончена. Отозвались не все.' },
  34: { ...TRAIL, t: 'Твои следы', item: ['portable_cassette_player', 'vintage_flashlight', 'clipboard', '#camp'], camp: '{n}', twin: 1, say: [0, 0, 0, 'n4'], note: ['Плеер. На плёнке твоё дыхание.', 'Этот фонарь ты уже держал. Царапина на том же месте.', '«Не иди дальше». Почерк твой.'], scare: ['behind', 'dark', 'torch', 0], end: 'Записка в твоём кармане. Ты её не писал. Ещё.' },
  38: { ...CAMP, save: 1, t: 'Последняя стоянка', camp: 'МАЯК', who: 'oleg', note: ['Одиннадцать полосок на стене. Двенадцатая начата.', '«Рита, если ты читаешь это, я правда я».'], first: 'o1', ask: [['Верю', 'o2'], ['Не верю', 'o3'], ['Идём со мной', 'o4']], scare: ['behind', 'dark', 0], end: 'Олег пойдёт следом. Он обещал не отставать.' },
  43: { ...LEAD, t: 'Вывести Риту', who: 'rita', first: 'p1', ask: [['Жив', 'p2'], ['Не знаю', 'p3', 'quiet'], ['Нет', 'p4']], bye: 'p9', end: 'Рита держала дверь, пока могла.' },
  47: { ...RADIO, t: 'Все на связи', n: 4, say: ['q1', 'q2', 'q3', 'q4'], need: ['pavel', 'kira', 'rita', 0], scare: [0, 0, 0, 'dark'], end: 'Волна пустая. Осталось спуститься.' },
};
const FACTS = { rita: 'Рита боится высоты', oleg: 'Олег левша', pavel: 'Павел хромает', kira: 'Кира спит сидя' };
export const folkOf = n => { const q = STORY[n]; return q ? [q.who].flat().filter(Boolean) : []; };
// ---------- вещи ----------
const geos = {}; let vm; const mat = () => vm ||= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .08 }), { macro: .7, nocau: 1 });
const mesh = (k, f) => { const m = new THREE.Mesh(geos[k] ||= f(new Mesher()).geo(), mat()); m.castShadow = m.receiveShadow = true; return m; }, glowM = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) });
export function radioSet() {                // полевая рация: кожух, решётка, ручки, шкала, антенна, трубка на витом шнуре
  const g = new THREE.Group(); g.add(mesh('radio', m => {
    m.box(.36, .24, .16, '#3f4634', 0, .13, 0).box(.38, .03, .18, '#2c3125', 0, .015, 0).box(.38, .03, .18, '#2c3125', 0, .25, 0).box(.15, .15, .012, '#191b16', -.085, .13, .083); for (let i = 0; i < 9; i++) m.box(.13, .005, .012, '#565e48', -.085, .07 + i * .015, .09);
    m.box(.13, .055, .012, '#15140f', .085, .185, .082); for (const [x, y, r] of [[.045, .1, .022], [.12, .1, .022], [.082, .05, .014]]) m.cyl(r, r * 1.1, .03, '#1a1a18', x, y, .095, Math.PI / 2, 0, 0, 18).box(.004, r * 1.5, .006, '#b9ad8a', x, y, .112);
    m.cyl(.006, .012, .05, '#1a1a18', -.15, .285, -.03, 0, 0, 0, 10).cyl(.002, .004, .78, '#8d918d', -.15, .69, -.03, 0, 0, -.06, 8).box(.05, .03, .2, '#1d1d1b', .24, .02, .02, 0, .3, 0).box(.055, .045, .055, '#1d1d1b', .215, .03, -.06, 0, .3, 0).box(.055, .045, .055, '#1d1d1b', .265, .03, .1, 0, .3, 0);
    for (let i = 0; i < 26; i++) { const a = i * 1.3; m.ball(.006, '#0f0f0e', .185 + i * .002 + Math.cos(a) * .012, .1 - i * .003 + Math.sin(a) * .012, .02 + i * .002); } for (const s of [-1, 1]) for (const y of [.03, .235]) m.cyl(.006, .006, .01, '#8d918d', s * .165, y, .084, Math.PI / 2, 0, 0, 8); return m;
  })); const d = new THREE.Mesh(new THREE.PlaneGeometry(.115, .04), glowM([2.2, 1.1, .25])); d.position.set(.085, .185, .0895); const n = new THREE.Mesh(new THREE.PlaneGeometry(.0035, .036), new THREE.MeshBasicMaterial({ color: 0x100804 })); n.position.set(.05, .185, .0902); g.add(d, n); g.userData.dial = d; g.userData.needle = n; return g;
}
const wick = [];                            // огоньки свечей: дрожат в tick
function camp(L, R, name, seed, sign) {     // спальник, чемодан, котелок, банки, свечи, имя группы на стене
  const g = new THREE.Group(), tx = R.dz, tz = R.dx, at = (o, a, b, r, y = 0) => { const x = R.wx - R.dx * b + tx * a, z = R.wz - R.dz * b + tz * a; if (!L.los(R.x, R.z, x, z) || L.hit(x, z, .12)) return null; o.position.set(x, L.floorAt(x, z) + y, z); o.rotation.y = r; g.add(o); return o; }, prop = (n, a, b, r, s = 1) => { const m = propMesh(n), h = new THREE.Group(); m.scale.setScalar(s); m.position.y = -getProp(n).box.min.y * s; h.add(m); return at(h, a, b, r); };
  const al = Math.atan2(tx, tz), bed = c => { const m = mesh('bag' + c, m => { m.box(.72, .05, 1.9, '#2a2c28', 0, .025, 0).box(.62, .13, 1.45, c, 0, .1, .18).box(.6, .05, .3, '#8a8371', 0, .165, -.38).box(.46, .11, .28, '#6f6a5a', 0, .105, -.72); for (let i = 0; i < 6; i++) m.box(.63, .012, .02, '#1c1d1a', 0, .168, -.12 + i * .2); m.box(.012, .012, 1.35, '#a5843c', .2, .17, .2); return m; }); return m; };
  at(bed(seed % 2 ? '#3d2a22' : '#28352f'), -1.05, .5, al + .06); at(bed('#33352c'), 1.15, .56, al + Math.PI - .1); prop('vintage_suitcase', .25, .34, al + 1.7, .8); prop('pot_enamel_01', -.12, 1.08, .4); prop('russian_food_cans_01', .55, .98, 1.1);
  for (const [a, b] of [[-.42, .3], [.68, .3], [.1, .85]]) { const c = new THREE.Group(), h = .06 + ((seed * 7 + a * 31) % 5 + 5) % 5 * .012; c.add(mesh('wax' + h, m => m.cyl(.022, .026, h, '#d8cdb0', 0, h / 2, 0, 0, 0, 0, 14).cyl(.045, .05, .006, '#b9ad8a', 0, .003, 0, 0, 0, 0, 16))); const f = new THREE.Mesh(flame.g ||= flame(), glowM([5, 2.1, .5])); f.position.y = h + .022; c.add(f); if (at(c, a, b, 0)) wick.push(f); }
  const s = sign(name, 'стоянка'); s.scale.setScalar(1.25); s.position.set(R.wx - R.dx * .02, 1.62, R.wz - R.dz * .02); s.rotation.y = Math.atan2(-R.dx, -R.dz); g.add(s); return g;
}
function flame() { const g = new THREE.SphereGeometry(.009, 8, 10); g.scale(1, 2.4, 1); return g; }
const printTex = bare => {                  // подошва или босая ступня с длинными пальцами
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'), E = (x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); }; g.fillStyle = '#fff';
  if (bare) { E(66, 208, 24, 30); E(52, 158, 13, 40); E(66, 112, 34, 26); for (let i = 0; i < 5; i++) { const a = -.34 + i * .17; g.save(); g.translate(40 + i * 13, 88 + Math.abs(i - 1) * 3); g.rotate(a); E(0, -30, 5.4, 34); E(0, -66, 6.6, 9); g.restore(); } }
  else { E(64, 74, 36, 58); E(62, 200, 27, 36); g.fillRect(40, 118, 40, 52); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 6; for (let y = 26; y < 128; y += 15) { g.beginPath(); g.moveTo(24, y); g.lineTo(64, y + 8); g.lineTo(104, y); g.stroke(); } for (let y = 178; y < 232; y += 14) g.fillRect(30, y, 66, 6); }
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 150; i++) { g.globalAlpha = Math.random() * .7; E(Math.random() * 128, Math.random() * 256, Math.random() * 7, Math.random() * 5); } const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
};
const PM = {}; export const printMat = bare => PM[bare] ||= patch(new THREE.MeshStandardMaterial({ alphaMap: printTex(bare), transparent: true, depthWrite: false, color: bare ? 0x050404 : 0x3a0906, emissive: bare ? 0x000000 : 0x7a120a, emissiveIntensity: .22, roughness: .22, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), { macro: 0, nocau: 1 });
// ---------- человек ----------
export class Soul {
  constructor(F, kind, x, z, yaw, mode) { const { G } = F; this.F = F; this.G = G; this.kind = kind; this.c = C1[kind]; this.o = person(getPerson(kind)); this.x = x; this.z = z; this.yaw = yaw; this.mode = mode; this.type = 'folk'; this.ph = 0; this.v = 0; this.t = Math.random() * 9; this.hy = 0; this.hx = 0; this.fc = new Face(this.o); this.bd = new Body(this.o); F.root.add(this.o.root); this.o.root.traverse(m => { if (m.isSkinnedMesh) m.renderOrder = /eyebrow|eyelash/.test(m.name) ? 3 : 0; }); this.place(); }
  place() { const r = this.o.root; r.position.set(this.x, this.G.level.floorAt(this.x, this.z), this.z); r.rotation.y = this.yaw; }
  get at() { return [this.x, this.G.level.floorAt(this.x, this.z) + (this.mode === 'sit' || this.mode === 'cower' ? .95 : 1.6), this.z]; }
  dist(p = this.G.p) { return Math.hypot(this.x - p.x, this.z - p.z); }
  to(x, z, sp, dt) { const { G } = this, L = G.level; if ((this.ref = (this.ref || 0) - dt) < 0) { this.ref = .6; this.fd = null; } for (const d of L.swing || []) if (d.open < .5 && Math.abs(d.x - this.x) < 1.2 && Math.abs(d.z - this.z) < 1.2) d.to = 1; const ox = this.x, oz = this.z, r = G.fear.go(this, x, z, sp, dt, false); this.v = Math.hypot(this.x - ox, this.z - oz) / Math.max(dt, 1e-3); this.stuck = this.v < .15 ? (this.stuck || 0) + dt : 0; if (this.nc > 0) { this.nc -= dt; this.jam = (this.jam || 0) + dt; } if ((this.ct = (this.ct ?? 1.5) - dt) < 0) { this.ct = 1.5; const m = this.ck ? Math.hypot(this.x - this.ck[0], this.z - this.ck[1]) : 9; this.ck = [this.x, this.z]; if (m > .6) this.jam = 0; else if (Math.hypot(x - this.x, z - this.z) > 2.8) { this.nc = 3; this.fd = null; if ((this.jam || 0) > 2.5) this.stuck = 3.1; } } return r; }
  pose(dt) {
    const { G } = this, o = this.o, j = o.j, p = G.p, d = this.dist(), low = this.mode === 'sit' || this.mode === 'cower'; o.root.visible = d < 60 && !this.gone; if (!o.root.visible) return; this.t += dt; const k = clamp(this.v / 2.3, 0, 1.25); this.ph += dt * (3.2 + this.v * 2.1) * (k > .04 ? 1 : 0);
    if (this.weird && k > .05) walk(o, 0, 0); else walk(o, this.ph, low ? 0 : k * .8, this.mode === 'panic' ? 'hunt' : '');
    if (low) { const s = this.cw = (this.cw ?? 1) + ((this.mode === 'cower' && this.F.hold !== this && !this.env ? 1 : .35) - (this.cw ?? 1)) * Math.min(1, dt * 4), tr = Math.sin(this.t * 31) * .012 * s; j.hips.position.y = .2; j.hips.rotation.set(-.12, 0, tr); for (const [n, a] of [['L', 1], ['R', -1]]) { j['leg' + n].rotation.set(-2.05 - s * .1, 0, a * -.1); j['shin' + n].rotation.set(2.25 + s * .1, 0, 0); j['foot' + n].rotation.set(-.2, 0, 0); j['arm' + n].rotation.set(-.95 - s * .18, 0, a * -.16); j['fore' + n].rotation.set(-1.0 - s * .25, a * -.5, a * -.35); } j.spine.rotation.set(.32 + s * .12 + tr, 0, 0); j.chest.rotation.set(.22 + s * .14, 0, 0); if (o.sm) o.sm = {}; o.sy = .2; }
    if (this.kind === 'pavel' && !low && k > .1 && !this.weird) { j.hips.rotation.z += Math.max(0, Math.sin(this.ph)) * .14; j.spine.rotation.x += .1; }
    const scared = this.mode === 'panic' || this.G.haunt.hunting && d < 20 ? 1 : this.mode === 'cower' ? .8 : this.mode === 'follow' ? .35 : 0; if (!low && !this.weird) this.bd.tick(dt, { k: k * .8, talk: this.env ? Math.max(.03, this.jw || 0) : 0, fear: this.fake ? 0 : scared, on: this.mode === 'panic' ? 0 : 1, rest: this.fake ? 0 : undefined });
    if (this.weird) { j.spine.rotation.x = 0; j.armL.rotation.set(0, 0, .05); j.armR.rotation.set(0, 0, -.05); }
    // голова следит за игроком; подделка не моргает и поворачивает её дальше, чем можно
    const h = o.h - .14, a = turn(Math.atan2(p.x - this.x, p.z - this.z), this.yaw), wide = this.weird || this.fake ? 2.4 : 1.05, see = d < 9 && (Math.abs(a) < wide + .5 || this.weird); let ty = see ? clamp(a, -wide, wide) : Math.sin(this.t * .37) * .5, tx = see ? clamp(-Math.atan2(p.eye + p.y - (this.o.root.position.y + (low ? .95 : h)), Math.max(.6, d)), -.6, .5) : .12; const up = this.F.hold === this || this.env; if (this.mode === 'cower' && !up) { tx = .55; ty *= .2; } if (low) tx -= up ? .62 : .4;
    const e = 1 - Math.exp(-dt * (this.fake ? 2.2 : 6)); this.hy += (ty - this.hy) * e; this.hx += (tx - this.hx) * e; if (!this.fake && !this.weird) { this.hx += Math.sin(this.t * 1.7) * .0016; } j.neck.rotation.y = this.hy * .4; j.head.rotation.set(this.hx, this.hy * .6, this.weird ? .22 : Math.sin(this.t * .6) * .03);
    // губы по громкости реплики
    let m = 0, zc = 0; const v = this.env; if (v?.b) { const t = (performance.now() - v.t) / 1000; if (t > v.b.duration) this.env = null; else { const c = v.b.getChannelData(0), q = t * v.b.sampleRate | 0; for (let i = 0, l = 0; i < 900; i += 3) { const a = c[q + i] || 0; m = Math.max(m, Math.abs(a)); if (a * l < 0) zc++; if (a) l = a; } } } this.jw = (this.jw || 0) + (Math.min(1, m * 1.5) - (this.jw || 0)) * (1 - Math.exp(-dt * 20)); j.jaw.rotation.x = this.jw * .13 + (this.mode === 'panic' ? .1 : 0);
    // лицо: настроение по делу, глаза доводят то, до чего не довернулась голова
    if (d < 26) { const f = this.fc, grin = this.weird || this.fake && d < 2.6 && !this.env; f.mood = grin ? 'fake' : this.fake ? 'calm' : scared > .9 ? 'panic' : this.mode === 'cower' ? this.env || this.F.hold === this ? 'fear' : 'cry' : this.saved ? 'glad' : this.env ? 'think' : scared ? 'worry' : d < 5 ? 'calm' : 'worry'; f.tick(dt, { yaw: see ? ty - this.hy : 0, pitch: see ? tx - this.hx : 0, env: this.jw, hi: Math.min(1, zc / 70), stare: this.fake || this.weird ? 1 : 0 }); }
    this.place();
  }
}
// ---------- задания ----------
export class Folk {
  constructor(G) { this.G = G; this.souls = []; this.q = null; this.jobs = []; const e = this.el = document.createElement('div'); e.id = 'sig'; document.getElementById('todo').after(e); e.innerHTML = '<span></span><i></i>'.replace('<i></i>', '<i></i>'.repeat(14)); this.bars = [...e.querySelectorAll('i')]; this.lab = e.querySelector('span'); }
  get st() { return this.G.folkS ||= {}; }
  get on() { return !!this.q; }
  dies(k) { this.st[k] = 'dead'; this.st['_' + k] = this.G.mapN; this.G.keepFolk?.(); }
  // погиб выше по игре, а стоит здесь: значит, это не он
  ghost(k) { return this.st[k] === 'dead' && (this.st['_' + k] ?? -1) < this.L.def.n; }
  get twist() { return !!this.q?.twist || this.q?.kind === 'escort' && !!this.esc?.fake; }
  bare(s) { s.fake = 1; s.o.root.traverse(m => { m.castShadow = false; }); }
  // сигнал и следы ищешь сам: карта покажет крест, только если долго не выходит
  get hid() { return !!this.q && !['soft', 'norm'].includes(this.G.diff?.id) && ['radio', 'trail'].includes(this.q.kind) && !this.Q.over && this.Q.own > 0 && this.idle < (this.G.set.solo ? 150 : 80) && this.G.buddy.mode !== 'lead'; }
  start(Q, world, L) { this.stop(); this.esc = null; this.hold = null; this.busy = 0; this.endT = 0; const q = Q.q; if (!q.folk) return; this.Q = Q; this.q = q; this.L = L; this.root = new THREE.Group(); world.root.add(this.root); this.idle = 0; this.sn = 0; this.lost = 0; this.fail = 0; this.tw = 0; this.say1 = 0; }
  stop() { this.q = null; this.souls = []; this.jobs = []; wick.length = 0; this.trail = null; this.el.className = ''; }
  soul(k, x, z, yaw, mode) { const s = new Soul(this, k, x, z, yaw, mode); this.souls.push(s); return s; }
  // что поставить на место цели i. Возвращает true, если обошлись без обычной вещи
  put(o, R, g) {
    const { q, L } = this, rot = Math.atan2(-R.dx, -R.dz), last = o.i === q.n - 1, item = Array.isArray(q.item) ? q.item[o.i] : q.item, sign = (a, b) => this.Q.sign(a.replace('{n}', this.G.name), b); if (o.goal) { const s = sign('СБОР', 'ждать у лифта'); s.position.set(R.wx - R.dx * .02, 1.6, R.wz - R.dz * .02); s.rotation.y = rot; this.root.add(s); o.y = 1.4; return true; }
    if (item === '#radio') { const t = propMesh('painted_wooden_nightstand'), b = getProp('painted_wooden_nightstand').box; t.position.y = -b.min.y; const r = radioSet(); r.position.set(0, b.max.y - b.min.y, 0); r.rotation.y = -.2; g.add(t, r); o.m = r; o.y = b.max.y - b.min.y + .15; return true; }
    if (item === '#camp' && !(q.kind === 'camp' && last && 0)) { this.root.add(camp(L, R, q.camp, o.i + this.G.mapN, sign)); o.y = .3; if (q.kind === 'camp' && last) { const s = o.s = this.soul(q.who, R.x + R.dz * .1, R.z + R.dx * .1, rot, 'sit'); this.free(s, R); o.y = 1; if (this.ghost(q.who)) this.bare(s); } return true; }
    if (q.kind === 'escort') { const s = o.s = this.soul(q.who, R.x, R.z, rot, q.twist ? 'stand' : 'cower'); this.free(s, R); this.esc = s; if (q.twist) s.fake = 1; else if (this.ghost(q.who)) this.bare(s); o.y = 1.1; return true; }
    if (q.kind === 'fake') { const dd = q.who.findIndex(k => this.ghost(k)), f = dd >= 0 ? dd : Math.random() * q.who.length | 0; o.all = q.who.map((k, i) => { const a = [[0, .95], [-1.25, 1.35], [1.25, 1.35]][i]; let x = R.wx - R.dx * a[1] + R.dz * a[0], z = R.wz - R.dz * a[1] + R.dx * a[0]; for (let t = 0; t < 40 && (L.hit(x, z, .24) || !L.los(R.x, R.z, x, z)); t++) { const w = t * 2.4, r = .5 + t * .06; x = R.ox + Math.cos(w) * r; z = R.oz + Math.sin(w) * r; } const s = this.soul(k, x, z, rot, 'stand'); if (i === f) this.bare(s); return s; }); const b = this.board(q.who); b.position.set(R.wx - R.dx * .02, 1.75, R.wz - R.dz * .02); b.rotation.y = rot; this.root.add(b); o.y = 1.4; return true; }
    return false;
  }
  free(s, R) { const { L } = this; for (let t = 0; t < 40 && L.hit(s.x, s.z, .2); t++) { const w = t * 2.4, r = .3 + t * .05; s.x = R.x + Math.cos(w) * r; s.z = R.z + Math.sin(w) * r; } s.place(); }
  board(who) { const c = document.createElement('canvas'); c.width = 768; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#b9ab88'; g.fillRect(0, 0, 768, 512); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${40 + Math.random() * 40 | 0},30,16,${Math.random() * .08})`; g.fillRect(Math.random() * 768, Math.random() * 512, rnd(2, 60), rnd(1, 9)); } g.fillStyle = '#6e120c'; g.font = '62px Pangolin, cursive'; g.fillText('Проверяй каждого', 44, 86); g.fillStyle = '#17110c'; g.font = '50px Pangolin, cursive'; who.forEach((k, i) => g.fillText(FACTS[k], 60, 180 + i * 78)); g.fillStyle = '#6e120c'; g.font = '44px Pangolin, cursive'; g.fillText('У него нет тени', 60, 462); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(1.15, .77), patch(new THREE.MeshStandardMaterial({ map: t, roughness: .95, polygonOffset: true, polygonOffsetFactor: -3 }), { macro: 0, nocau: 1 })); m.receiveShadow = true; return m; }
  // ---------- следы ----------
  way(a, b) { const { L } = this, W = L.W, f = L.field(b[0], b[1], null, 30000), P = [a]; let i = L.nearWalk(a[0], a[1]); for (let k = 0; k < 4000 && i >= 0 && f[i] > 0; k++) { let n = i; for (const m of [i - 1, i + 1, i - W, i + W]) if (f[m] >= 0 && f[m] < f[n]) n = m; if (n === i) break; i = n; P.push([(i % W + .5) * CS, ((i / W | 0) + .5) * CS]); } P.push(b); const s = P.map((_, k) => { let x = 0, z = 0, c = 0; for (let t = Math.max(0, k - 4); t <= Math.min(P.length - 1, k + 4); t++) { x += P[t][0]; z += P[t][1]; c++; } return [x / c, z / c]; }); return s; }
  prints(k) {
    const { L, Q } = this, o = Q.pts[k]; if (!o) return; const pr = Q.pts[k - 1], a = pr ? [pr.ox, pr.oz] : [L.start.gx, L.start.gz], P = this.way(a, [o.ox, o.oz]), T = this.trail ||= [0, 1].map(b => { const m = new THREE.InstancedMesh(printGeo.g ||= printGeo(), printMat(b), 900); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 2; this.root.add(m); return m; });
    for (const bare of this.q.twin || k > 1 ? [0, 1] : [0]) { const m = T[bare], st = bare ? .74 : .4, sh = bare ? .34 : 0, M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = V(0, 1, 0), S = bare ? V(1.25, 1, 1.45) : V(1, 1, 1); let w = 0, s = 1; for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], d = Math.hypot(dx, dz); w += d; if (w < st || !d || m.count >= 900) continue; w = 0; s = -s; const nx = dz / d, nz = -dx / d, x = P[i][0] + nx * (s * .1 + sh), z = P[i][1] + nz * (s * .1 + sh), y = L.floorAt(x, z); if (y < -.25 && L.hasWater || Math.random() < .07 || L.wallAt(x, z, .1)) continue; m.setMatrixAt(m.count++, M.compose(V(x, y + .016 + bare * .003, z), q.setFromAxisAngle(Y, Math.atan2(-dx, -dz) + s * -.1 + rnd(-.06, .06)), S)); } m.instanceMatrix.needsUpdate = true; }
  }
  // после того как всё расставлено
  ready() { const { q, Q } = this; if (!q) return; if (q.kind === 'trail') for (let i = 0; i <= Math.min(Q.done, q.n - 1); i++) this.prints(i); if (q.kind === 'escort' && Q.done) { this.esc.mode = 'cower'; this.lost = 1; } }
  // ---------- голоса ----------
  say(k, at, from) {
    const { G } = this, r = SAID[k]; if (!r) return 0; const w = r[2][0], n = 'u_' + k, him = w === 'x', soul = from; const go = () => { const b = G.audio.b[n], d = b?.duration || 1.6 + r[0].length * .06; G.audio.play(n, { at, g: him ? 1.6 : soul ? 1.9 : 2.1, wet: soul ? .3 : .12, ref: soul ? 2.4 : 4 }); if (soul) soul.env = { b, t: performance.now() }; if (G.state === 'play') G.say(him ? r[0] : `${NAME[OF[w]]}: ${r[0]}`, Math.max(2.4, d + .7), him); G.haunt.voT = (G.stats.t || 0) + d + 6; G.haunt.busyT = performance.now() + d * 1000 + 400; };
    if (G.audio.b[n]) go(); else G.audio.load1(n).then(go, go); return 1.4 + r[0].length * .068;
  }
  later(t, f) { this.jobs.push({ t, f }); }
  // разговор: реплика и три ответа
  talk(s) { const { q } = this, o = this.Q.pts[this.Q.base - 1]; if (this.busy > 0) return; if (q.kind === 'fake') return this.quiz(s, o); this.busy = 3; this.hold = s; const d = this.say(q.first, s.at, s); this.later(Math.min(2.6, d * .5), () => this.menu(s, q.ask.map(a => a[0]), i => { const a = q.ask[i < 0 ? 0 : i], t = a[1] ? this.say(a[1], s.at, s) : 0; this.gift(a[2], s); this.hold = null; this.busy = t; this.agreed(s, o, t); })); }
  menu(s, list, f) { if (s.dist() > 6) { this.hold = null; this.busy = 0; return; } this.hold = s; this.G.tongue.ask(list.map(t => [t]), i => { this.hold = null; f(i); }); }
  gift(k, s) { const { G } = this; if (k === 'ammo') { G.addAmmo?.(4); s.sour = 1; } if (k === 'bat') { G.addBat?.(.5); s.sour = 1; } if (k === 'quiet') s.quiet = 1; }
  agreed(s, o, t) { const { q, G } = this; if (this.Q.over || o.done) return; if (!this.ghost(s.kind) && this.st[s.kind] !== 'saved') this.st[s.kind] = q.save && !s.fake ? 'saved' : 'met'; G.keepFolk?.(); this.Q.finish(o); if (q.kind === 'escort') { s.mode = 'follow'; this.lost = 0; this.wt = t + 9; } else if (s.fake) this.later(t + .5, () => this.unmask(s)); }
  quiz(s, o) {
    this.busy = .4; const c = s.c, x = s.fake ? 'x' : ''; this.menu(s, ['Назови себя', 'Посветить в лицо', 'Это он'], i => { if (i < 0) return; if (i === 0) this.busy = this.say('f_' + c + x, s.at, s) * .6; if (i === 1) { this.G.pop(0xfff0d8, 5, .35); this.busy = this.say('g_' + c + x, s.at, s) * .6; } if (i === 2) return this.accuse(s, o); this.later(this.busy, () => { if (!this.Q.over && !this.G.haunt.hunting && s.dist() < 4) this.quiz(s, o); }); });
  }
  accuse(s, o) {
    const { G } = this, fake = o.all.find(a => a.fake), ok = s === fake; this.busy = 9; G.shake(.6); G.audio.sting(1); for (const a of o.all) if (a !== fake && a !== s) this.st[a.kind] ||= 'met'; if (!ok) this.dies(s.kind); G.keepFolk?.();
    G.lightsOut = 1; G.audio.slam(s.at, 1.2); this.later(1.1, () => { G.lightsOut = 0; fake.gone = 1; fake.o.root.visible = false; if (!ok) { s.gone = 1; s.o.root.visible = false; } this.say(ok ? 'h1' : 'h2', fake.at); G.pop(0xff2010, 5, .4); G.panic(.35); if (!G.peace) { G.haunt.hide(); G.haunt.show(fake.x, fake.z); } for (const a of o.all) if (!a.gone) a.mode = 'cower'; });
    this.later(3.1, () => { if (!G.peace && G.haunt.st === 'stand') G.haunt.notice(); }); if (ok) { const a = o.all.find(a => a.c === 'r' && !a.fake); if (a) this.later(12, () => this.say('h3', a.at, a)); } this.Q.finish(o);
  }
  // шаг сделан
  step(o) {
    const { q, G, Q } = this, i = o.i; this.idle = 0; let k = q.say?.[i]; if (k && q.need?.[i] && this.st[q.need[i]] === 'dead') k = 'qx'; const t = k ? this.say(k, [o.x, o.y || 1, o.z]) : q.note?.[i] ? (G.say(q.note[i], 6), G.audio.play('dry', { dry: 1, g: .8 }), 4) : 0; this.busy = Math.max(this.busy || 0, t);
    if (q.kind === 'trail') { if (o.m) o.m.visible = false; if (i + 1 < q.n) this.prints(i + 1); } if (q.kind === 'radio' && o.m) { o.m.userData.dial.material.color.setRGB(.5, 2.4, .7); }
    const s = q.scare?.[i]; if (s && !G.peace) this.later(t + .6, () => { if (G.free && !G.haunt.hunting && !G.fear.busy) G.tongue[s]?.(); }); this.endT = t; G.buddy.note?.(`квест про других странников: ${q.t}`);
  }
  // ---------- кого и как брать ----------
  near(p) {
    const { q, Q, L } = this; if (!q || Q.over || this.hold || this.busy > 0) return this.hold ? null : undefined; const s = this.esc, by = a => a.dist(p) < 2.3 && L.los(p.x, p.z, a.x, a.z) && (a.dist(p) < .9 || (-Math.sin(p.yaw) * (a.x - p.x) - Math.cos(p.yaw) * (a.z - p.z)) / a.dist(p) > .45);
    if (q.kind === 'escort') { if (!Q.done) return by(s) ? { t: 'Поговорить', f: () => this.talk(s), soul: s } : null; if (this.lost && by(s)) return { t: 'Взять за руку', f: () => { this.lost = 0; s.mode = 'follow'; s.sure = 12; this.G.audio.play('pant', { at: s.at, g: 1.2 }); this.G.mark(); }, soul: s }; return null; }
    const o = Q.pts[Q.base - 1]; if (q.kind === 'fake') { if (Q.done) return null; let b = null, bd = 9; for (const a of o.all) if (by(a) && a.dist(p) < bd) { b = a; bd = a.dist(p); } return b ? { t: 'Проверить: ' + NAME[b.kind], f: () => this.talk(b), soul: b } : null; }
    if (q.kind === 'camp' && o && !o.done && by(o.s)) return { t: 'Поговорить', f: () => this.talk(o.s), soul: o.s }; return undefined;
  }
  // куда вести стрелку: к потерявшемуся, потом к месту сбора
  targets(def) { const { q, Q } = this; if (!q || Q.over) return def; if (q.kind === 'escort' && Q.done) return this.lost ? [{ x: this.esc.x, z: this.esc.z, ox: this.esc.x, oz: this.esc.z }] : def; return ['radio', 'trail'].includes(q.kind) ? def.slice(0, 1) : def; }
  text() { const { q, Q } = this; if (!q || Q.over) return null; if (q.kind === 'escort' && Q.done) { const n = NAME[q.who]; return this.lost ? [`Найти: ${n}`, 'пока не поздно'] : [`Довести: ${n}`, 'к лифту']; } if (q.kind === 'fake') return [q.what, 'спросить каждого']; return null; }
  get power() { const { G, Q } = this, o = Q.targets()[0]; if (!o) return 0; const p = G.p, d = Math.max(0, G.guide.len || Math.hypot(o.x - p.x, o.z - p.z)), a = Math.cos(turn(Math.atan2(-(o.x - p.x), -(o.z - p.z)), p.yaw)); return clamp((1 - d / 170) * .72 + Math.max(0, a) * .28 * clamp(1.4 - d / 150, .35, 1), .04, 1); }
  tick(dt) {
    if (!this.q) return; const { G, q, Q } = this, L = this.L; this.busy = Math.max(0, (this.busy || 0) - dt); this.idle += dt; for (const a of [...this.jobs]) if ((a.t -= dt) <= 0) { this.jobs.splice(this.jobs.indexOf(a), 1); a.f(); }
    if (this.hold && (this.hold.dist() > 6 || G.haunt.hunting)) { this.hold = null; this.busy = 0; this.jobs.length = 0; G.tongue.close(); } if (this.hold) G.safe = Math.max(G.safe, 1.5);
    const now = performance.now() / 1000; for (let i = 0; i < wick.length; i++) { const f = .75 + .25 * Math.sin(now * 9 + i * 2.1) * Math.sin(now * 5.3 + i); wick[i].scale.set(1, .8 + f * .4, 1); }
    if (q.kind === 'radio' && !Q.over && Q.own > 0) this.wave(dt); else if (this.el.className) this.el.className = ''; if (this.esc && q.kind === 'escort') this.lead(dt); for (const s of this.souls) { if (!['follow', 'panic', 'go'].includes(s.mode)) s.v = 0; if (s.mode === 'stand' && s.dist() < 7 && !s.fake) s.yaw += turn(Math.atan2(G.p.x - s.x, G.p.z - s.z), s.yaw) * Math.min(1, dt * 1.6); s.pose(dt); }
  }
  wave(dt) {                               // шкала сигнала и сам эфир: чем ближе и точнее смотришь, тем меньше шипит
    const { G, q, Q } = this, k = this.k = (this.k || 0) + (this.power - (this.k || 0)) * Math.min(1, dt * 5), o = Q.targets()[0]; this.el.className = 'on'; this.bars.forEach((b, i) => b.classList.toggle('on', i < k * 14 + (Math.random() - .5) * 1.4)); const t = 'Сигнал'; if (this.lab.textContent !== t && this.lab.dataset.k !== '1') { this.lab.textContent = t; this.lab.dataset.k = '1'; }
    if ((this.sn -= dt) > 0 || G.haunt.hunting || this.busy > 0) return; this.sn = 2.2 - k * .7; const A = G.audio; A.play('static', { dry: 1, g: .05 + (1 - k) * .11, off: rnd(0, 1.5), dur: 1.1, rate: rnd(.8, 1.2) }); if (o) { const at = [o.x, 1, o.z]; A.play('static', { at, g: 1.2 + k * 1.4, off: rnd(0, 1.5), dur: .9, ref: 5, wet: .4 }); if (Math.random() < .4 + k * .4) A.hit({ at, g: 0, tone: 1150, tg: .22, d: .09, slide: 1, wet: .4 }); if (k > .55 && Math.random() < .5) A.play(pick(['whisper1', 'whisper2']), { at, g: 1.1 * k, dur: 1.6, rate: 1.25, ref: 4 }); }
  }
  lead(dt) {                               // идёт за тобой, боится, теряется, ждёт. Долго ждать не сможет
    const { G, q, Q, L } = this, s = this.esc, p = G.p, d = s.dist(), hunt = G.haunt.hunting || G.fear.hunted; if (s.gone) return; if (s.mode === 'go') { if (s.to(L.start.x, L.start.z, 1.9, dt) || s.stuck > 2 || (s.goT = (s.goT || 0) + dt) > 14) { s.gone = 1; s.o.root.visible = false; } return; } if (!Q.done || Q.over) return; s.sure = Math.max(0, (s.sure || 0) - dt); const n = s.c;
    if (s.mode === 'follow') {
      const want = d > 9 ? 3.9 : d > 4 ? 3 : 2.1; if (d > (s.weird ? 2.6 : 1.9)) s.to(p.x, p.z, want * (q.slow && d < 9 ? q.slow : 1), dt); else { s.v = 0; s.yaw += turn(Math.atan2(p.x - s.x, p.z - s.z), s.yaw) * Math.min(1, dt * 3); }
      if (s.stuck > 3 && d > 5) { const b = G.fear.spotBehind?.(2.5); if (b && !G.fear.seen(s.x, s.z, 1) && !L.hit(b[0], b[1], .25)) { s.x = b[0]; s.z = b[1]; } s.stuck = 0; }
      if (!this.twist) { if (hunt && !s.sure && d < 30) { this.scared = (this.scared || 0) + dt * (s.quiet ? .45 : s.sour ? 1.6 : 1); if (this.scared > 1.5) { this.scared = 0; const a = L.randomSpot(s.x, s.z, 6, 14); if (a) { s.mode = 'panic'; s.ax = a[0]; s.az = a[1]; s.run = 0; this.say('pa' + n, s.at, s); } } } else this.scared = 0; if (d > 34) { this.lose(); } }
      if ((this.wt -= dt) < 0 && !hunt) { this.wt = rnd(16, 26); if (this.twist) this.uncanny(s); else { const a = ['w1', 'w2', 'w3'].filter(k => k !== this.lw), k = this.lw = pick(a); this.say(k + n, s.at, s); if (k === 'w3' && !G.peace) { G.lightsOut = 1; this.later(.7, () => { G.lightsOut = 0; }); } if (k === 'w2') for (let i = 0; i < 5; i++) { const b = G.fear.spotBehind(5 - i * .5); if (b) G.audio.play('tack', { at: [b[0], 0, b[1]], g: 1.1, delay: 1.6 + i * .42 }); } } }
      const g = Q.goal; if (g && Math.hypot(s.x - g.x, s.z - g.z) < 4 && d < 8 && !hunt) this.arrive(s, g); else if (g && this.twist && !s.weird && Math.hypot(s.x - g.x, s.z - g.z) < 26) { this.wt = 0; }
    } else if (s.mode === 'panic') { s.run += dt; if (s.to(s.ax, s.az, 4.1, dt) || s.stuck > 1 || s.run > 7) this.lose(); }
    else if (this.lost) { this.lost += dt * (hunt ? 0 : 1); if ((this.lt = (this.lt || 0) - dt) < 0 && !hunt) { this.lt = rnd(6, 9); if (d < 45) this.say('lo' + n, s.at, s); } if (this.lost > 150) this.taken(s); }
  }
  lose() { const s = this.esc; if (this.lost) return; s.mode = 'cower'; s.v = 0; this.lost = 1; this.lt = 5; s.fd = null; this.G.mark(); }
  uncanny(s) { const { G } = this; this.tw++; if (this.tw === 1) { this.wt = 11; s.weird = 1; G.audio.play('static', { dry: 1, g: .5, dur: .8 }); return void this.say(this.q.twist ? 'm4' : 'l2', [G.p.x, 1.5, G.p.z]); } if (this.tw === 2) { this.wt = 13; G.panic(.3); return void this.say('m5', s.at); } this.wt = 12; G.lightsOut = 1; this.later(.5, () => { G.lightsOut = 0; }); }
  arrive(s, g) {
    const { G, q } = this; if (this.Q.over) return; if (this.twist) { this.unmask(s); this.endT = 4; return this.Q.end(g); }
    this.st[s.kind] = 'saved'; G.keepFolk?.(); this.endT = this.say(q.bye, s.at, s); this.Q.end(g); this.later(this.endT, () => { s.mode = 'go'; s.fd = null; });
  }
  unmask(s) { const { G } = this; this.say('m6', s.at); G.audio.sting(1.2); G.shake(.8); G.lightsOut = 1; this.later(1.3, () => { G.lightsOut = 0; s.gone = 1; s.o.root.visible = false; if (!G.peace) { G.haunt.hide(); G.haunt.show(s.x, s.z); G.pop(0xff2010, 6, .5); this.later(1.1, () => { if (G.haunt.st === 'stand') G.haunt.notice(); }); } }); }   // под лицом друга ERROR 201
  taken(s) { const { G } = this; this.dies(s.kind); G.audio.scream(s.at, 1.4, 1.15, 1.6); G.lightsOut = 1; G.shake(.5); G.panic(.4); s.gone = 1; this.later(1.6, () => { G.lightsOut = 0; }); this.endT = 3; this.fail = 1; this.Q.end(this.Q.goal); }
  get end() { return !this.q.twist && (this.esc?.fake || this.souls.some(s => s.fake && this.q.kind === 'camp')) ? `${NAME[this.q.who]}. Смерть была раньше, чем ты вошёл.` : this.fail ? `${NAME[this.q.who]}. Больше не отзывается.` : this.q.end; }
  // строка для заставки этажа и финала
  get rescued() { return Object.keys(NAME).filter(k => this.st[k] === 'saved').length; }
  fates() { const a = this.st, T = { saved: ['на свободе', 'на свободе'], dead: ['погиб', 'погибла'], met: ['ждёт', 'ждёт'] }; return Object.keys(NAME).filter(k => a[k]).map(k => `${NAME[k]}: ${T[a[k]][k === 'rita' || k === 'kira' ? 1 : 0]}`).join(', '); }
}
export function printGeo() { return new THREE.PlaneGeometry(.13, .29).rotateX(-Math.PI / 2); }
