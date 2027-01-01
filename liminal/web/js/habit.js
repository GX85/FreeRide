// Повадки ERROR 201. В каждой главе он охотится по-своему, и у каждой повадки своё слабое место.
// 1 слепой: идёт на звук. 2 каменный: ходит, пока на него не смотрят. 3 мотылёк: видит только свет фонаря. 4 ищейка: идёт по следам.
import * as THREE from 'three';
import { printGeo, printMat } from './folk.js';
const rnd = (a, b) => a + Math.random() * (b - a), N = 110, STEP = .72;
export const TELL = {
  1: 'Он слепой и идёт на звук. Присядь или замри, и он пройдёт мимо.',
  2: 'Он стоит, пока ты на него смотришь. Отходи спиной и не отворачивайся.',
  3: 'Он видит только твой свет. Погаси фонарь и уйди в сторону.',
  4: 'Он идёт по твоим следам. Сделай круг и перейди свой след: он запутается.',
};
const WIN = { 1: 'Он потерял тебя на слух. Ушёл.', 2: 'Ты его переглядел. Ушёл.', 3: 'Без света он слепой. Ушёл.', 4: 'След остыл. Ушёл.' };
export class Habit {
  constructor(H) { this.H = H; this.G = H.G; this.met = {}; this.missed = {}; }
  build(L, root) {
    const d = L.def, n = this.G.mapN; this.L = L; this.id = d.core ? 0 : d.niz ? n % 4 + 1 : d.lim ? [2, 4][n % 2] : d.act || 0;
    this.P = []; this.len = 0; this.mesh = null; this.start();
    if (this.id === 4) { const m = this.mesh = new THREE.InstancedMesh(printGeo.g ||= printGeo(), printMat(0), N); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 2; m.visible = false; root.add(m); }
  }
  get on() { return this.H.G.boss.on ? 0 : this.id; }
  start() { this.frz = 0; this.stare = 0; this.slip = 0; this.ti = -1; this.knot = null; this.said = 0; this.wait = 0; this.gt = null; this.wk = 0; this.won = 0; }
  // пока игрок не услышал правило, он идёт медленнее
  ease(t) { return this.on && !this.met[this.on] ? .55 : this.on && t < 3 ? .8 : 1; }
  // как далеко сейчас слышно игрока
  get loud() { const { G } = this, { p } = G, v = G.speed; return (v < .35 ? 0 : v > 3.2 ? 32 : p.crouch ? 2.2 : 10) * (G.gear.quiet || 1); }
  // чувствует ли он игрока. los: прямая видимость
  sense(los, d, F) {
    const { G } = this, k = F.eye / 22; if (this.on === 1) return d < this.loud * k; if (this.on === 3) return G.torch ? d < 48 * k : los && d < (G.speed > 3.2 ? 5 : G.speed > .35 ? 2.4 : 1.1) * k;
    if (this.on === 4) return this.ti >= 0 || (los && d < 9); return los && d < F.eye;
  }
  heard(x, z, r) { const m = this.H.m; if (this.on === 1 && m && Math.hypot(m.x - x, m.z - z) < r * 1.5) { this.H.kn = [x, z]; this.gt = null; this.wait = 0; } }
  // след пишется всегда, чтобы к началу погони он уже был
  track(dt) {
    if (this.id !== 4 || !this.L) return; const { p } = this.G, P = this.P, l = P.at(-1), d = l ? Math.hypot(l.x - p.x, l.z - p.z) : 9; if (p.swim || (l && d > 5)) { if (P.length) { P.length = 0; this.ti = -1; this.knot = null; if (this.mesh) this.mesh.count = 0; } return; } if (d < STEP || p.hide) return;
    P.push({ x: p.x, z: p.z, k: this.len++ }); if (P.length > N) { P.shift(); if (this.ti > 0) this.ti--; } this.draw();
    // пересёк собственный след, до которого он ещё не дошёл
    if (this.H.st === 'hunt' && !this.knot && this.ti >= 0) for (let i = Math.max(0, this.ti + 3); i < P.length - 17; i++) if (Math.hypot(P[i].x - p.x, P[i].z - p.z) < .95) { this.knot = P[i]; this.G.audio.play('pick', { dry: 1, g: 1.2, rate: .6 }); this.G.say('Следы пересеклись. Он сейчас запутается.', 2.6); break; }
  }
  draw() {
    const m = this.mesh; if (!m) return; const { P, L } = this, M = this.M ||= new THREE.Matrix4(), q = this.q ||= new THREE.Quaternion(), v = this.v ||= new THREE.Vector3(), Y = this.Y ||= new THREE.Vector3(0, 1, 0), S = this.S ||= new THREE.Vector3(1, 1, 1); let c = 0;
    for (let i = 1; i < P.length; i++) { const dx = P[i].x - P[i - 1].x, dz = P[i].z - P[i - 1].z, d = Math.hypot(dx, dz) || 1, s = P[i].k % 2 ? 1 : -1; v.set(P[i].x + dz / d * s * .1, L.floorAt(P[i].x, P[i].z) + .017, P[i].z - dx / d * s * .1); m.setMatrixAt(c++, M.compose(v, q.setFromAxisAngle(Y, Math.atan2(-dx, -dz) - s * .1), S)); }
    m.count = c; m.instanceMatrix.needsUpdate = true;
  }
  // примета: по ней слышно, кто идёт, ещё до погони
  *omen(s) {
    const { G } = this, A = G.audio, { p } = G, at = [s[0], 1.4, s[1]], id = this.on;
    if (id === 1) for (let i = 0; i < 4; i++) { const k = i / 5; A.play('knock1', { at: [at[0] + (p.x - at[0]) * k * .5, 1.1, at[2] + (p.z - at[2]) * k * .5], g: 1.5 + i * .3, dur: .25, rate: .8, wet: .8, ref: 5 }); yield .62 - i * .07; }   // ощупывает стены
    else if (id === 2) { A.mute(.02, .4); yield 1.6; const b = G.fear.spotBehind(3); for (let i = 0; i < 2; i++) A.play('tack', { at: [b[0], 0, b[1]], g: 1.6, delay: i * .26 }); yield .8; }   // тишина и два шага за спиной
    else if (id === 3) { const t = G.spotK; for (let i = 0; i < 5; i++) { G.spotK = i % 2 ? t : .25; if (!(i % 2)) A.play('click', { dry: 1, g: 1.2, rate: .5 }); yield .1 + Math.random() * .22; } G.spotK = t; yield .5; }   // фонарь тянет к нему
    else if (id === 4) for (let i = 0; i < 5; i++) { const q = this.P.at(-14 + i * 2) || { x: s[0], z: s[1] }; A.play('tack', { at: [q.x, 0, q.z], g: 1 + i * .2, rate: .7, wet: .6, ref: 4 }); yield .5; }   // повторяет твои шаги
  }
  begin() { this.start(); if (this.on === 4) { const m = this.H.m; let b = -1, bd = 1e9; this.P.forEach((q, i) => { if (i && i > this.P.length - 20) return; const d = Math.hypot(q.x - m.x, q.z - m.z) + (this.P.length - i) * .06; if (d < bd) { bd = d; b = i; } }); this.ti = b; } }
  // голос и правило: в первый раз и после каждой поимки
  teach(t) {
    const id = this.on; if (!id || this.said > 1) return; const { G, H } = this;
    if (!this.said && t > 1.1) { this.said = 1; if (!this.met[id]) H.say('x' + id, [H.m.x, 2, H.m.z], 1.7); } else if (this.said === 1 && t > 4.6) { this.said = 2; if (!this.met[id] || this.missed[id]) { this.met[id] = 1; this.missed[id] = 0; G.say(TELL[id], 5); } }
  }
  // лифт стоит, пока идёт погоня: сказать почему и что делать
  lift() { const { G } = this, id = this.on; if (!id) return G.say('Лифт не едет, пока он на сцене. Свети ему в лицо или стреляй!', 3); G.say('Лифт не поедет, пока он за тобой гонится.', 2.6); setTimeout(() => { if (this.H.st === 'hunt' && G.state === 'play') G.say(TELL[id], 4); }, 2700); }
  caught() { if (this.on) this.missed[this.on] = 1; }
  // второй глаз держит на нём взгляд: он не двигается. Долго держать не даст, моргнёт свет
  watched(dt, d, F) {
    const { G, H } = this, m = H.m, s = !G.p.hide && !G.lightsOut && d < 34 && G.fear.seen(m.x, m.z, 2); this.slip -= dt; if (!s || this.slip > 0) { if (this.frz) this.frz = 0; return 0; }
    if (!this.frz) { this.frz = 1; if (d < 14) G.audio.bones([m.x, 1.7, m.z], .9); this.next = rnd(4.5, 7.5) * F.trick; } this.stare += dt;
    if (this.stare > (F.shots > 2 ? 20 : 14)) { this.won = 1; return 2; }
    if ((this.next -= dt) < 0) { this.slip = .42 + .12 * F.shots; this.next = rnd(4.5, 7.5) * F.trick; G.lightsOut = 1; H.blink = this.slip; G.audio.play('click', { dry: 1, g: 2, rate: .45 }); return 0; }
    return 1;
  }
  // куда ему сейчас идти. null: стоит и прислушивается
  goal(dt, see, d) {
    const { H, L, G } = this, m = H.m, id = this.on;
    if (id === 4) {
      const P = this.P; if (this.ti >= 0 && this.ti < P.length) {
        let q = P[this.ti]; for (let g = 0; g < 3 && Math.hypot(q.x - m.x, q.z - m.z) < .5; g++) { if (this.knot === q) return 'knot'; if (++this.ti >= P.length) { this.ti = P.length - 1; break; } q = P[this.ti]; }
        if (d < 2.6 && L.los(m.x, m.z, G.p.x, G.p.z)) return [G.p.x, G.p.z]; return [q.x, q.z]; } return [G.p.x, G.p.z];
    }
    if (see) { this.wait = 0; this.gt = null; return [G.p.x, G.p.z]; }
    if (d < 1.55 && !G.p.hide) { this.wait += dt; if (this.wait < 2.6) return null; }   // вплотную. Стой и не дыши
    if (this.gt) { if (Math.hypot(this.gt[0] - m.x, this.gt[1] - m.z) < .9 || (this.wk -= dt) < 0) this.gt = null; else return this.gt; }
    if (Math.hypot(H.kn[0] - m.x, H.kn[1] - m.z) > 1.3 && this.wait < 2.6) return H.kn;
    this.wait += dt; if (this.wait < 2.2) return null;   // пришёл на место, а тут никого
    for (let k = 0; k < 12; k++) { const s = L.randomSpot(m.x, m.z, 4, 9); if (s && (s[0] - m.x) * (G.p.x - m.x) + (s[1] - m.z) * (G.p.z - m.z) < 0) { this.gt = s; this.wk = 3.5; this.wait = 0; return s; } } return null;
  }
  win() { if (!this.on) return; this.G.say(WIN[this.on], 2.6); this.G.stats.slips = (this.G.stats.slips || 0) + 1; this.met[this.on] = 1; }
}
