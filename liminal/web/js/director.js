// Режиссёр. Один на всю игру: держит тишину, выбирает сцену и следит, чтобы две одинаковые не шли подряд.
// Остальные системы (haunt, fear, dread, tongue, hell, psyche) сами больше ничего не запускают, их зовёт он.
// Сцена проверяет, есть ли ей место, и отдаёт генератор. Нет места: null, берём другую.
import * as THREE from 'three';
import { U } from './gfx.js';
import { getProp } from './assets.js';
import { wallSpot } from './haunt.js';
import { Eyes } from './eye.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), one = a => a[Math.random() * a.length | 0], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = q => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); };
const PACE = { soft: 1.35, norm: .78, hard: .68, none: .62, hell: .52, night: .46 };
// [сила, вес]. 1: показалось, 2: он тут, 3: удар или погоня
const SCENES = {
  breath: [1, 3], follow: [1, 5], knock: [1, 3], prop: [1, 3], bolt: [1, 2], runner: [1, 3],
  hush: [2, 7], eyes: [2, 7], peek: [2, 6], corner: [2, 4], door: [2, 4], lampman: [2, 5], cross: [2, 3], statue: [2, 3], far: [2, 2], words: [2, 4], talk: [2, 2], mimic: [2, 2], phobia: [2, 2], mind: [2, 5],
  charge: [3, 4], closer: [3, 4], lamps: [3, 3], crowd: [3, 3], hunt: [3, 7], emerge: [3, 2], possess: [3, 1],
};
const DAY = ['breath', 'follow', 'runner', 'prop', 'statue', 'far', 'words', 'hunt', 'mimic', 'talk'];   // днём на поляне темнотой не напугать
// удары идут через волну: после погони одна волна только пугает и копит страх
const WAVES = [[1, 2, 3], [1, 1, 3], [2, 1, 3], [2, 3], [1, 2, 2, 3], [1, 2, 1, 3]], QUIET = [[1, 2], [2, 1], [1, 1, 2], [2], [1, 2, 2]];

export class Director {
  constructor(G) { this.G = G; this.old = []; this.maps = 0; }
  get pace() { return PACE[this.G.diff?.id] || 1; }
  build() { this.t = (this.maps ? rnd(12, 24) : 16) * this.pace; this.wave = this.maps ? one(WAVES).slice() : [1, 2, 3]; this.big = 1; this.maps++; this.busy = 0; this.now = ''; this.age = 0; this.was = 0; this.askT = 0; this.said = 0; this.wordT = 0; this.lull = 0; this.G.fx.roll = 0; this.G.haunt.eye = null; }
  // шаг задания или наглый ответ: придёт раньше, но не по секундомеру
  ask(k = .6) { if (this.askT > 0 || this.busy) return; this.askT = 22; this.t *= k; }
  after(k = 1) { this.t = rnd(38, 58) * this.pace * k; this.big = this.big ? 0 : 1; this.wave = one(this.big ? WAVES : QUIET).slice(); this.lull = 0; }
  tick(dt) {
    const { G } = this, { haunt: H, fear: F, dread: D, tongue: T, hell: E, psyche: P } = G; if (G.peace) return;
    if (H.ev < 5) this.ask(); H.ev = 9; F.cool = F.spawnT = 99; if (!D.after && !D.mum) D.t = 99; T.next = T.bark = 99; E.t = P.t = 99; this.age += dt; this.askT -= dt; this.wordT -= dt;
    const h = H.hunting || H.st === 'leave' ? 1 : 0; if (this.was && !h && !this.busy) this.after(); this.was = h; if (h || this.busy) return;
    if (G.boss.on || G.alarm || G.mash || !G.free || F.busy || H.st !== 'away' || G.p.hide || G.safe > 0 || T.node || T.pend || D.mum || performance.now() < (H.busyT || 0)) return;
    this.t -= dt; if (this.t < 5) { this.lull = 1; G.audio.next = Math.max(G.audio.next || 0, 4); } if (this.t > 0) return;
    const lv = this.wave[0] || 1; if (G.busyHands && lv > 1) return; if (!this.pick(lv) && !this.pick(1)) { this.t = 3; return; }
    this.wave.shift(); if (!this.wave.length) this.after(); else this.t = rnd(13, 26) * this.pace;
  }
  pick(lv) {
    const day = this.G.level.def.gen === 'dream', a = Object.keys(SCENES).filter(k => SCENES[k][0] === lv && !this.old.includes(k) && (!day || DAY.includes(k))).map(k => [k, Math.random() ** (1 / SCENES[k][1])]).sort((x, y) => y[1] - x[1]);
    for (const [k] of a) if (this.play(k)) return true; return false;
  }
  play(k) {
    const g = this[k](); if (!g) return false; const self = this, { G } = this; this.old.push(k); if (this.old.length > 7) this.old.shift(); this.busy = 1; this.now = k; G.stats.scares++;
    G.fear.run((function* () { try { yield* g; if (G.haunt.struck) yield* self.shot(); } finally { self.clean(); } })()); return true;
  }
  clean() {
    const { G } = this, H = G.haunt; this.ey?.hide(); this.busy = 0; this.now = ''; this.lull = 0; H.eye = null; if (H.st === 'stage') H.hide(); for (const c of H.copies) if (c.life <= 0) c.o.visible = false; if (G.buddy) G.buddy.eye = null; H.eml = 0; if (G.state !== 'play' && G.state !== 'pause') return;
    if (!G.lock) { G.dark = 0; G.spotK = 1; G.fx.fov = 0; G.fx.roll = 0; if (!(H.blink > 0)) G.lightsOut = 0; G.audio.mute(1, .6); }
  }
  // в него попали, пока он стоял и смотрел: крик, темнота, пусто
  *shot() { const { G } = this, H = G.haunt; H.struck = 0; if (H.st !== 'stage') return; const m = H.m; H.loc.crackle?.(12, G.gfx.cam.position); G.audio.scream([m.x, 2, m.z], 1, 1.25, .8); yield .12; yield* this.black(.5); H.hide(); yield* this.gone(.9); }
  // ---------- общее ----------
  cut(stage) { const { G } = this, H = G.haunt; return G.state !== 'play' || H.hunting || G.alarm || G.boss.on || !!(stage && H.st !== 'stage') || H.struck; }
  ear(d = .45) { const b = this.G.fear.spotBehind(d), { p } = this.G, s = Math.random() < .5 ? -.3 : .3; return [b[0] + Math.cos(p.yaw) * s, p.y + p.eye, b[1] - Math.sin(p.yaw) * s]; }
  dist(o) { const { p } = this.G; return Math.hypot(o.x - p.x, o.z - p.z); }
  lit(o, r = .3) { const H = this.G.haunt; return H.look(o || H.loc.head.position, r); }
  spotLos(a, b, need = 1) { const { G } = this, { p } = G; for (let k = 0; k < 60; k++) { const s = G.level.randomSpot(p.x, p.z, a, b); if (s && !!need === G.level.los(p.x, p.z, s[0], s[1]) && !G.level.hit(s[0], s[1], .3) && Math.abs(G.level.floorAt(s[0], s[1]) - p.y) < .3) return s; } return null; }
  shade(x, z, r, k) { U.uDark.value[3].set(x, z, r, k); }
  *black(T, snap = 1) { const { G } = this; G.dark = 1; G.spotK = 0; G.audio.mute(.02, .015); yield T; if (snap) { G.dark = 0; G.spotK = 1; G.audio.mute(1, .03); } }
  // свет моргает, как плохой контакт
  *stutter(T, end = 1) { const { G } = this; for (let t = 0; t < T;) { const on = Math.random() < .5; G.spotK = on ? rnd(.25, .8) : 0; const w = G.set.flash ? rnd(.16, .3) : rnd(.03, .11); if (!on) G.audio.play('tick', { dry: 1, g: .5, rate: rnd(1.2, 1.8) }); yield w; t += w; } G.spotK = end; }
  *strike() { const { G } = this, H = G.haunt; if (H.st === 'stage') H.hide(); if (H.st !== 'away' || !G.free || G.p.hide) return; G.lightsOut = 0; yield* H.grab(0, 'cut'); G.safe = Math.max(G.safe, 3); }
  // он пропал. Тишина, потом дышит там, куда ты не смотришь
  *gone(w = rnd(1.1, 2.6)) { const { G } = this, A = G.audio; if (G.haunt.st === 'stage') G.haunt.hide(); A.mute(.08, .05); yield w; if (this.cut()) return; A.mute(1, .8); A.play('breath', { at: this.ear(.4), dry: 1, g: 2, rate: rnd(.7, .85), dur: 2.4, wet: 0 }); G.panic(.22); yield 2; }

  // ========== 1. показалось ==========
  // всё глохнет, и кто-то выдыхает в самое ухо
  breath() { const { G } = this, A = G.audio, self = this; return (function* () { A.mute(.05, .7); yield rnd(2.6, 4.6); if (self.cut()) return; A.play('breath', { at: self.ear(.35), dry: 1, g: 2.3, rate: rnd(.68, .85), dur: 2.6, wet: 0 }); G.panic(.2); yield 1.6; if (Math.random() < .35) A.play('gasp2', { at: self.ear(.3), dry: 1, g: 1.4, rate: .6 }); A.mute(1, 1.4); yield 1.4; })(); }
  // чужие шаги в такт твоим. Остановился, а они ещё два раза
  follow() {
    const { G } = this, { p } = G, A = G.audio, F = G.fear, self = this; if (G.speed < .9) return null;
    return (function* () {
      let n0 = Math.floor(p.ph / Math.PI), d = 6.5, y = p.yaw, idle = 0, extra = 0; const q = [], foot = g => { const b = F.spotBehind(d); A.step(G.surfaceAt(b[0], b[1]), 2.5 * g, [b[0], p.y, b[1]]); };
      for (let t = 0; t < 24;) {
        const dt = yield; t += dt; if (self.cut()) return; if (p.hide || !G.free) return; const n = Math.floor(p.ph / Math.PI); if (n !== n0) { n0 = n; if (G.speed > .5) { d = Math.max(1.4, d - .32); q.push(.27 + Math.random() * .05); } }
        for (let i = q.length - 1; i >= 0; i--) if ((q[i] -= dt) <= 0) { q.splice(i, 1); foot(1); }
        if (G.speed > .5) { idle = extra = 0; y += wrap(p.yaw - y) * Math.min(1, dt * 1.1); } else if ((idle += dt) > .36 + extra * .46 && extra < 2) { extra++; foot(1.15); if (extra === 2) G.panic(.12); }
        if (Math.abs(wrap(p.yaw - y)) > 1.9) return yield* self.turned();
        if (d < 1.5 && t > 8) break;
      }
      A.mute(.06, .1); yield .9; if (self.cut()) return; A.play('breath', { at: self.ear(.3), dry: 1, g: 2.4, rate: .72, dur: 2.4, wet: 0 }); G.panic(.28); yield 1.7; A.mute(1, .5); yield .5;
    })();
  }
  *turned() {
    const { G } = this, { p } = G, H = G.haunt, F = G.fear, r = Math.random(), a = F.spotAhead(1.5, 2.7); if (r < .38 || !a || H.st !== 'away') return yield* this.gone();
    H.stage(a[0], a[1], Math.atan2(p.x - a[0], p.z - a[1]), { tilt: rnd(.4, .8), shake: .05 }); G.audio.mute(.03, .02); G.panic(.3); for (let t = 0; t < .5;) { t += yield; if (this.cut(1)) return; }
    if (r < .72) { yield* this.black(.5); return yield* this.gone(1.5); } yield* this.black(.4, 0); yield* this.strike();
  }
  // стучат в дверь рядом. Изнутри
  knock() {
    const { G } = this, { p } = G, A = G.audio, D = G.level.swing.filter(q => !q.dbl && q.to < .5 && !(q.lock > 0) && this.dist(q) > 1.4 && this.dist(q) < 7.5); if (!D.length) return null; const d = one(D), at = [d.x, 1.3, d.z], self = this;
    return (function* () { A.mute(.4, .6); yield .8; for (let i = 0; i < 3; i++) { A.play('knock1', { at, g: 1.5, rate: .8, dur: .24, ref: 3 }); d.jig = .16; yield .62; } yield rnd(2.4, 4); if (self.cut()) return; const near = self.dist(d) < 4.5; A.slam(at, 1.5); d.jig = 1; if (near) { G.shake(.5); G.panic(.28); } yield .34; A.slam(at, 1.2); d.jig = .8; yield .9; A.play('scratch', { at, g: 1.4, rate: .6, dur: 2 }); A.mute(1, .8); yield 1.5; })();
  }
  // вещь едет сама. Второй раз сильнее
  prop() {
    const { G } = this, { p } = G, L = G.level, A = G.audio, F = G.fear, T = G.toys, self = this, C = G.world.stuff.filter(o => { if (o.dead || o.rx || (!o.o && !o.im?.length)) return false; const d = this.dist(o); if (d < 2 || d > 7.5) return false; const q = getProp(o.n)?.size; if (!q) return false; const m = Math.max(q.x, q.z) * (o.s || 1); return m > .2 && m < 1.1 && q.y * (o.s || 1) > .25 && Math.abs(o.y - L.floorAt(o.x, o.z)) < .2 && F.seen(o.x, o.z); });
    const o = C.length ? one(C) : null; if (!o) return null; const go = (k, T0) => { const a = Math.atan2(o.x - p.x, o.z - p.z) + rnd(.7, 1.5) * (Math.random() < .5 ? -1 : 1); let x = o.x + Math.sin(a) * k, z = o.z + Math.cos(a) * k; if (L.hit(x, z, .25)) { x = o.x - Math.sin(a) * k; z = o.z - Math.cos(a) * k; } if (L.hit(x, z, .25)) { x = o.x; z = o.z; } T.mv.push({ o, t: 0, d: T0, a: [o.x, o.z, o.r], b: [x, z, o.r + rnd(-.5, .5)] }); };
    return (function* () { const at = [o.x, .3, o.z]; A.mute(.3, .5); yield .7; go(.22, 1.1); A.play('creak2', { at, g: 1.3, rate: .7, dur: 1 }); A.play('scratch', { at, g: 1.1, rate: .5, dur: 1.1 }); yield rnd(2.6, 4); if (self.cut()) return; go(.55, .22); A.slam(at, .9); A.play('knock2', { at, g: 1.6, rate: .7 }); G.panic(.25); G.shake(.22); A.mute(1, .4); yield 1; })();
  }
  // Болт замолкает и смотрит тебе за спину
  bolt() {
    const { G } = this, { p } = G, B = G.buddy, F = G.fear, A = G.audio, H = G.haunt, self = this; if (B.off || B.evil || B.mode === 'stay' || !B.m?.visible || this.dist(B.pos) > 6 || !F.seen(B.pos.x, B.pos.z)) return null;
    return (function* () {
      const b = F.spotBehind(5), y = p.yaw; B.eye = { x: b[0], z: b[1] }; B.zip = 6; A.mute(.12, .9); A.play('servo', { at: [B.pos.x, 1.2, B.pos.z], g: .6, rate: .6, dur: .5 }); let turned = 0;
      for (let t = 0; t < 5 && !turned;) { t += yield; if (self.cut()) return; if (Math.abs(wrap(p.yaw - y)) > 1.5) turned = 1; } B.eye = null; if (!turned) return yield* self.gone(.3);
      const a = F.spotAhead(3, 6); if (Math.random() < .4 || !a || H.st !== 'away') { A.mute(1, 1); return; } H.stage(a[0], a[1], Math.atan2(p.x - a[0], p.z - a[1]), { low: 0, tilt: .6 }); for (let t = 0; t < .75;) { t += yield; if (self.cut(1)) return; } yield* self.black(.45); H.hide(); A.mute(1, .8); yield 1;
    })();
  }
  // пробежал на четвереньках мимо, в темноте. Только звук
  runner() {
    const { G } = this, { p } = G, A = G.audio, self = this, s = Math.random() < .5 ? 1 : -1; return (function* () { A.mute(.3, .5); yield 1.1; const n = 26; for (let i = 0; i < n; i++) { if (self.cut()) return; const k = i / (n - 1) * 2 - 1, side = s * (1.1 + Math.abs(k) * .8), x = p.x + Math.sin(p.yaw) * k * -11 + Math.cos(p.yaw) * side, z = p.z + Math.cos(p.yaw) * k * -11 - Math.sin(p.yaw) * side; A.play('tack', { at: [x, .1, z], g: 2, rate: rnd(.75, 1.05), wet: .7, ref: 3 }); if (i % 5 === 0) A.play('rattle', { at: [x, .8, z], g: 1.1, off: rnd(0, 3), dur: .35, ref: 2.5 }); if (Math.abs(k) < .12) { G.shake(.16); G.panic(.1); } yield .075; } A.mute(1, .7); yield 1; })();
  }

  // ========== 2. он тут ==========
  // угол, из-за которого можно выглянуть: тело спрятано, голова на виду
  front(x, z, k) { const { p } = this.G, dx = x - p.x, dz = z - p.z; return (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / (Math.hypot(dx, dz) || 1) > k && this.G.level.los(p.x, p.z, x, z); }
  nook(a, b) {
    const { G } = this, { p } = G, L = G.level, F = G.fear; for (let k = 0; k < 220; k++) {
      const s = L.randomSpot(p.x, p.z, a, b); if (!s || L.hit(s[0], s[1], .22) || Math.abs(L.floorAt(...s) - p.y) > .2 || L.los(p.x, p.z, s[0], s[1])) continue; const vx = s[0] - p.x, vz = s[1] - p.z, d = Math.hypot(vx, vz);
      for (const e of [1, -1]) { const nx = -vz / d * e, nz = vx / d * e; for (const w of [.42, .54, .66]) { const x = s[0] + nx * w, z = s[1] + nz * w; if (!L.clearAt(x, z) || L.wallAt(x, z, .1) || !L.los(p.x, p.z, x, z) || !L.los(s[0], s[1], x, z) || !L.los(p.x, p.z, x + nx * .4, z + nz * .4) || L.hit(x + nx * .36, z + nz * .36, .16) || !this.front(x, z, .82)) continue; return { x: s[0], z: s[1], hx: x, hz: z, e, nx, nz, d }; } }
    } return null;
  }
  peek() {
    const { G } = this, { p } = G, H = G.haunt, A = G.audio, L = G.level, self = this, q = this.nook(2.4, 5) || this.nook(4.5, 8); if (!q) return null;
    return (function* () {
      const y = L.floorAt(q.x, q.z), at = [q.hx, y + 1.6, q.hz]; A.mute(.35, .5); for (let i = 0; i < 3; i++) { A.play('tack', { at, g: 1.5, rate: .8, ref: 3 }); yield .13; } A.play('scratch', { at, g: .9, rate: .55, dur: 1 }); yield .35; if (self.cut()) return;
      const m = H.stage(q.x, q.z, Math.atan2(p.x - q.x, p.z - q.z), { tilt: 0, glint: 1, lean: .1, pale: .8 }), o = H.loc, hand = V(q.hx - q.nx * .2, y + 1.22, q.hz - q.nz * .2); let look = 0, k = 0; const X = q.hx + q.nx * .36, Z = q.hz + q.nz * .36, slide = v => { m.x = q.x + (X - q.x) * v; m.z = q.z + (Z - q.z) * v; o.pos.x = m.x; o.pos.z = m.z; };
      H.emp ||= V(); const lamp = v => { H.emp.set(q.hx + (p.x - q.hx) / q.d * .7, y + 2.15, q.hz + (p.z - q.hz) / q.d * .7); H.eml = v; };
      for (let t = 0; t < 10;) { const dt = yield; t += dt; if (self.cut(1)) break; k = ease(t / 1.9); m.yaw = Math.atan2(p.x - m.x, p.z - m.z); slide(k); o.tilt = -q.e * .7 * k; const g = o.reach = [null, null]; g[q.e > 0 ? 0 : 1] = hand; lamp(1.1 * k); if (t > 1.9 && self.lit(null, .34)) look += dt; if (look > .8 || self.dist(m) < 3.2) break; }
      if (!H.struck && H.st !== 'stage') return; for (let t = 0; t < .16;) { t += yield; if (H.st !== 'stage') return; slide(k * (1 - ease(t / .15))); lamp(1.1 * (1 - t / .16)); } H.hide(); G.panic(.3); A.sting(.3); for (let i = 0; i < 9; i++) A.play('tack', { at: [q.x + (q.x - p.x) * i * .06, .1, q.z + (q.z - p.z) * i * .06], g: 1.8 - i * .14, delay: i * .075, ref: 3 }); A.mute(1, .8); yield 1.6;
      if (look > .5 && Math.random() < .3 && !self.cut()) yield* self.gone(.6);
    })();
  }
  // свет гаснет, и в темноте открываются глаза. Моргнули все разом, и они уже ближе
  eyes() {
    const { G } = this, { p } = G, A = G.audio, self = this; if (this.age < 30) return null;
    return (function* () {
      const E = self.ey ||= new Eyes(G.gfx.scene), P = V(), soft = G.set.flash; let T = 0; const at = (d, big) => { P.set(p.x, p.y + p.eye, p.z); E.set(P, p.yaw, d, big); }, u = E.u;
      A.play('tick', { dry: 1, g: 1.1, rate: .6 }); G.lightsOut = 1; A.mute(.1, .05); yield* self.stutter(.5, 0); if (self.cut()) return; G.dark = 1; G.spotK = 0; yield rnd(1.4, 2.4); if (self.cut()) return; const slow = G.p.slow; p.slow = .25;
      try {
        for (const [d, hold, big, pu, k] of [[7, 2.1, .42, 0, .3], [4.4, 1.3, .66, .1, .42], [2.6, .9, .95, .2, .6], [1.3, 1.25, 1.45, .15, .95]]) {
          at(d, big); u.uPu.value = pu; u.uK.value = k; const last = d < 2, end = hold + (last ? .1 : .16); if (last) { A.play('gasp2', { dry: 1, g: 1.2, rate: .55, dur: 1.6 }); G.panic(.35); }
          for (let t = 0; t < end;) { const dt = yield; t += dt; T += dt; if (self.cut()) return; E.tick(T); if (last) { u.uPu.value = clamp((t - .55) * 2.6, .15, 1); G.shake(dt * 1.4); } E.open(i => { const o = clamp((t - (d > 6 ? (i * .37 % 1) * 1.1 : 0)) / (d > 6 ? .22 : .05), 0, 1), c = clamp((end - t) / .07, 0, 1); return ease(Math.min(o, c)); }); if (d < 7 && t < .05) A.play('flesh', { dry: 1, g: .8 + big * .4, rate: rnd(.7, .9), dur: .4 }); }
          E.open(() => 0); if (!last) { if (d < 3) { A.mute(0, .01); G.nosig(1.1); yield 1.1; A.mute(.1, .01); } else yield rnd(.22, .4); }
        }
        E.hide(); A.mute(1, .01); A.scream(null, .95, .6, .9); A.sting(.8); G.panic(.3); yield .5;
      } finally { E.hide(); p.slow = slow; }
      if (self.cut()) return; G.dark = 0; G.lightsOut = 0; yield* self.stutter(.7); yield* self.gone(1.5);
    })();
  }
  // гул ламп обрывается. Долгая тишина, фонарь садится, и вдруг свет: он стоит вплотную
  hush() {
    const { G } = this, { p } = G, H = G.haunt, A = G.audio, F = G.fear, self = this; if (this.age < 40 || !F.spotAhead(1.5, 2.8)) return null;
    return (function* () {
      A.play('tick', { dry: 1, g: 1.1, rate: .6 }); G.lightsOut = 1; A.mute(.22, .04); for (let t = 0, T = rnd(4, 7); t < T;) { const dt = yield; t += dt; if (self.cut()) return; G.spotK = 1 - .72 * Math.min(1, t / T) - (Math.random() < .05 ? .15 : 0); if (p.hide) return; }
      const a = F.spotAhead(1.35, 2.7); if (!a || H.st !== 'away') return yield* self.gone(); G.dark = 1; G.spotK = 0; A.mute(0, .02); G.nosig(1); yield 1; if (self.cut()) return;
      const m = H.stage(a[0], a[1], Math.atan2(p.x - a[0], p.z - a[1]), { tilt: rnd(.5, .95) * (Math.random() < .5 ? -1 : 1), lean: .34, glint: 1, pale: .9 }), o = H.loc, d = self.dist(m) || 1; H.emp ||= V(); H.emp.set(m.x + (p.x - m.x) / d * .8, p.y + 1.1, m.z + (p.z - m.z) / d * .8); H.eml = 3.2; G.dark = 0; G.spotK = 1; A.mute(1, .01); A.sting(.9); G.panic(.45); G.shake(.5);
      for (let t = 0; t < .5;) { t += yield; if (self.cut(1)) return; } o.open = 1; o.rip = 1; o.shake = .4; A.scream([m.x, 1.7, m.z], 1.25, .75, .9); const h0 = o.head.position.clone(), E = V(p.x, p.y + p.eye, p.z), T1 = h0.clone().sub(E).normalize().multiplyScalar(.52).add(E).add(V(0, -.05, 0)); T1.y = E.y - .05; o.glue = 1; for (let t = 0; t < .42;) { const dt = yield; t += dt; const k = Math.min(1, t / .2); o.headAt = h0.clone().lerp(T1, 1 - (1 - k) ** 3); o.look?.copy(E); o.lk.copy(E); H.emp.copy(E).lerp(T1, .4).add(V(.12, .12, 0)); if (self.cut(1)) { o.headAt = null; o.glue = 0; return; } } o.headAt = null; o.glue = 0;
      yield* self.black(.8, 0); H.hide(); yield .5; G.dark = 0; G.lightsOut = 0; yield* self.stutter(.7); yield* self.gone(1.4);
    })();
  }
  // стоит лицом в угол и плачет. Подошёл: замолчал, и голова поворачивается задом наперёд
  corner() {
    const { G } = this, { p } = G, H = G.haunt, A = G.audio, L = G.level, F = G.fear, self = this; let q = null; for (let k = 0; k < 8 && !q; k++) { const w = wallSpot(L, p.x, p.z, 6, 15, 12); if (w && L.floorAt(w.x - w.dx * .5, w.z - w.dz * .5) > -.1) q = w; } if (!q) return null; const x = q.x - q.dx * .52, z = q.z - q.dz * .52; if (F.seen(x, z) || L.hit(x, z, .2)) return null;
    return (function* () {
      const y = L.floorAt(x, z), at = [x, y + 1.5, z], m = H.stage(x, z, Math.atan2(q.dx, q.dz), { lean: .32, tilt: .2, shake: .16, glint: 0 }), o = H.loc, eye = H.eye = V(q.x + q.dx, y + 1.2, q.z + q.dz); let src = A.play('cry', { at, g: 2, rate: .82, off: rnd(0, 3), wet: .7, ref: 3.4 }), T = 0, close = 0;
      for (; T < 30;) { const dt = yield; T += dt; if (self.cut(1)) { try { src?.stop(); } catch { /* доиграл */ } if (H.struck) return yield* self.black(.6); return; } eye.y = y + 1.2 + Math.sin(T * 9) * .03; const d = self.dist(m), s = L.los(p.x, p.z, x, z); if (s && d < 9 && self.lit(null, .4)) close += dt; if ((s && d < 4) || close > 2.2) break; if (d > 26) break; }
      try { src?.stop(); } catch { /* доиграл */ } if (T >= 30 || self.dist(m) > 16) return; o.shake = 0; o.lean = .1; A.mute(.03, .03); yield rnd(1, 1.7); if (self.cut(1)) return;
      H.eye = null; o.lk.set(p.x, p.y + p.eye, p.z); A.bones(at, 1.6); A.play('knock2', { at, g: 2, rate: .5 }); G.panic(.4); G.shake(.25); for (let t = 0; t < .95;) { t += yield; if (self.cut(1)) return; } yield* self.black(.55); H.hide(); if (Math.random() < .5 && self.dist(m) < 6) return yield* self.strike(); yield* self.gone();
    })();
  }
  // дверь приоткрывается сама. Он стоит за ней и смотрит в щель
  door() {
    const { G } = this, { p } = G, H = G.haunt, A = G.audio, L = G.level, F = G.fear, self = this, C = []; for (const d of L.swing) { if (d.dbl || d.to > .5 || d.open > .02 || d.fake || d.lock > 0) continue; const r = this.dist(d); if (r < 2.4 || r > 9) continue; const nd = ((p.x - d.x) * d.a + (p.z - d.z) * d.b) / r, s = Math.sign(nd) || 1; if (Math.abs(nd) < .55) continue; const x = d.x - s * d.a * .95, z = d.z - s * d.b * .95; if (!L.isOpen(Math.floor(x / .5), Math.floor(z / .5)) || L.hit(x, z, .16) || !this.front(d.x + s * d.a * .5, d.z + s * d.b * .5, .76)) continue; C.push([d, s, x, z]); } if (!C.length) return null; const [d, s, x, z] = one(C);
    return (function* () {
      const y = L.floorAt(x, z), at = [d.x, 1.1, d.z], m = H.stage(x, z, Math.atan2(s * d.a, s * d.b), { tilt: .5, glint: 1, lean: .16, pale: .8 }), o = H.loc, rx = Math.cos(d.y), rz = -Math.sin(d.y), hx = d.x + rx * .27 - s * d.a * .16, hz = d.z + rz * .27 - s * d.b * .16; H.emp ||= V(); H.emp.set(hx + s * d.a * .9, y + 2, hz + s * d.b * .9); A.mute(.25, .5); yield .7; const pl = () => { const q = self.dist(d) || 1; m.x = d.x + (d.x - p.x) / q * .5; m.z = d.z + (d.z - p.z) / q * .5; o.pos.x = m.x; o.pos.z = m.z; }; pl(); G.openDoor(d, .45, .95); let seen = 0;
      for (let t = 0; t < 9;) { const dt = yield; t += dt; if (self.cut(1)) break; o.tilt = .5 + Math.sin(t * .8) * .12; H.eml = Math.min(1, t) * 1.1; if (t > 1 && self.lit(null, .45)) seen += dt; if (seen > .85 || self.dist(d) < 2.4) break; } if (H.st !== 'stage' && !H.struck) return;
      H.eml = 0; d.to = 0; d.v = -8.5; yield .1; H.hide(); G.shake(.55); G.panic(.35); if (seen || self.dist(d) < 3) A.sting(.55); A.mute(.05, .1); yield rnd(1.4, 2.6); if (self.cut()) return; A.mute(1, .03); for (let i = 0; i < 3; i++) { A.slam(at, 1.35); d.jig = .7; if (self.dist(d) < 5) G.shake(.4); yield .3; } yield 1;
    })();
  }
  // лампа над ним мигает, и с каждой вспышкой он стоит иначе
  lampman() {
    const { G } = this, { p } = G, H = G.haunt, A = G.audio, L = G.level, F = G.fear, self = this, a = F.spotAhead(4.5, 8); if (!a || L.hit(a[0], a[1], .3) || L.floorAt(a[0], a[1]) < -.2) return null;
    return (function* () {
      const dx = (p.x - a[0]) / a[2], dz = (p.z - a[1]) / a[2], back = Math.atan2(-dx, -dz), y = L.floorAt(a[0], a[1]), at = [a[0], y + 2.3, a[1]], soft = G.set.flash; A.play('tick', { dry: 1, g: .8, rate: .7 }); yield* self.stutter(.7, 0); if (self.cut()) return; G.lightsOut = 1; A.mute(.12, .2); yield 1.1;
      const m = H.stage(a[0], a[1], back, { tilt: .1, lean: .22, glint: .2, pale: .7 }), o = H.loc; H.emp ||= V(); H.eye = V(a[0] - dx * 2, y + .9, a[1] - dz * 2);
      // [горит, темно, что он делает]
      const F0 = [[.5, .35, 0], [.16, .3, 0], [.42, .5, 1], [.1, .24, 1], [.36, .55, 2], [.12, .2, 2], [.34, .7, 3], [.5, 0, 4]];
      for (const [on, off, k] of F0) {
        if (self.cut(1)) return; if (k === 1) { H.eye = null; o.lean = .1; o.tilt = .7; } if (k === 2) { m.yaw = back + Math.PI; o.tilt = -.5; } if (k === 3) { m.x = a[0] + dx * a[2] * .42; m.z = a[1] + dz * a[2] * .42; o.low = .5; o.tilt = .9; } if (k === 4) { m.x = p.x - dx * 1.7; m.z = p.z - dz * 1.7; o.low = 0; o.open = 1; o.rip = .35; o.shake = .4; } o.first = 1; if (k >= 1) o.lk.set(p.x, p.y + p.eye, p.z);
        H.emp.set(m.x + dx * .75, y + 2.35, m.z + dz * .75); H.eml = k === 4 ? 3.4 : 5.5; A.play('static', { at, g: .9, off: rnd(0, 2), dur: on, ref: 3 }); A.play('tick', { at, g: 1.4, rate: .8 }); for (let t = 0; t < (soft ? on + .25 : on);) { const dt = yield; t += dt; if (self.cut(1)) return; H.eml = (k === 4 ? 3.4 : 5.5) * (soft ? 1 : .7 + Math.random() * .3); if (k === 4) { if (t < .05) { A.sting(.8); G.shake(.8); G.panic(.4); } o.headAt = null; } } H.eml = 0; G.panic(.05); yield off;
      }
      H.hide(); A.play('glass', { at, g: 1.4 }); G.dark = 1; A.mute(.02, .02); yield .9; G.dark = 0; G.lightsOut = 0; yield* self.stutter(.5); yield* self.gone(1.2);
    })();
  }
  cross() { const { G } = this, H = G.haunt, a = G.fear.spotAhead(7, 20); if (!a) return null; const { p } = G, L = G.level, sx = Math.cos(p.yaw), sz = -Math.sin(p.yaw), l = L.ray(a[0], a[1], -sx, -sz, 7), r = L.ray(a[0], a[1], sx, sz, 7); if (l + r < 4.2) return null; return H.cross(); }
  *hold(st) { while (this.G.haunt.st === st) yield; }
  statue() { const { G } = this, a = G.fear.spotAhead(8, 24), self = this; if (!a) return null; return (function* () { G.haunt.pretend(a[0], a[1]); yield* self.hold('statue'); })(); }
  far() { const { G } = this, a = G.fear.spotAhead(13, 40), self = this; if (!a) return null; return (function* () { G.haunt.show(a[0], a[1]); yield* self.hold('stand'); })(); }
  mimic() { const { G } = this, self = this; if (this.age < 70 || this.didMimic === G.mapN || !G.haunt.lure()) return null; this.didMimic = G.mapN; return self.hold('mimic'); }
  // слова в темноте: про родителей и про то, что отсюда не выйти
  words() { const { G } = this; if (this.wordT > 0) return null; this.wordT = 75; return (function* () { G.dread.fire(); yield; while (G.fear.busy) yield; })(); }
  talk() { const { G } = this, T = G.tongue; if (this.said || this.age < 90) return null; this.said = 1; return (function* () { T.speak(T.choose()); yield; while (T.node || T.pend) yield; })(); }
  phobia() { const { G } = this, F = G.fear, a = G.pool.phobias.filter(k => k !== 'dolls' && k !== F.last && (k !== 'water' || !G.level.hasWater)); if (!a.length) return null; const k = one(a); return (function* () { F.scare(k); yield; while (F.busy) yield; })(); }
  // сцены «Экстрима» и «Кошмара»
  mind() {
    const { G } = this, E = G.hell, P = G.psyche, F = G.fear; if (!E.on) return null; const a = [[E, 'turn'], [E, 'mimic'], [E, 'dark'], [E, 'crawl']]; if (E.night) { a.push([P, 'think'], [P, 'lies'], [P, 'bolt'], [P, 'doors'], [P, 'counting'], [P, 'silence']); if (P.mad > .5 && !P.woke) a.push([P, 'wake'], [P, 'wake']); }
    const [o, k] = one(a.filter(q => q[1] !== this.lm && (q[1] !== 'mimic' || G.buddy.mode !== 'stay'))); this.lm = k; return (function* () { F.busy = true; try { yield* o[k](); } finally { F.busy = false; P.el.className = ''; } })();
  }

  // ========== 3. удар ==========
  // сидит в конце коридора на четвереньках. Срывается с места и летит в лицо
  charge() {
    const { G } = this, { p } = G, H = G.haunt, A = G.audio, L = G.level, F = G.fear, self = this, a = F.spotAhead(8, 13); if (!a || L.hit(a[0], a[1], .3) || L.floorAt(a[0], a[1]) < -.2) return null;
    return (function* () {
      const m = H.stage(a[0], a[1], Math.atan2(p.x - a[0], p.z - a[1]), { low: 1, k: 1, glint: 1, tilt: 1, pale: .5 }), o = H.loc, soft = G.set.flash, lamp = (v, h = 1.9) => { const d = self.dist(m) || 1; H.emp.set(m.x + (p.x - m.x) / d * 1.1, L.floorAt(m.x, m.z) + h, m.z + (p.z - m.z) / d * 1.1); H.eml = v; }; H.emp ||= V(); A.mute(.1, .4); A.play('rattle', { at: [a[0], 1, a[1]], g: 1.8, off: rnd(0, 3), dur: 1.2, ref: 4, wet: .9 }); let seen = 0;
      for (let t = 0; t < 2.6 && seen < .45;) { const dt = yield; t += dt; if (self.cut(1)) return; m.yaw = Math.atan2(p.x - m.x, p.z - m.z); lamp(Math.min(2.2, t * 3) * (Math.random() < .12 && !soft ? .2 : 1)); if (t > .7 && self.lit(null, .8)) seen += dt; } o.tilt = 0; A.mute(1, .01); A.scream([m.x, 1.4, m.z], 1.5, .55, 1.4); G.shake(.3); G.panic(.35); let v = 4, st = 0, d = 9, fl = 0, on = 1;
      for (let t = 0; t < 4.5;) { const dt = yield; t += dt; if (self.cut(1)) return; d = self.dist(m); if (d < 1.55 || p.hide) break; v = Math.min(11, v + dt * 9); F.go(m, p.x, p.z, v, dt, true); o.shake = .3; o.open = d < 6 ? 1 : 0; if ((st -= dt) < 0) { st = .075; A.play('tack', { at: [m.x, .1, m.z], g: 2.2, rate: rnd(.8, 1.1), ref: 4 }); G.shake(clamp(.5 - d * .04, .04, .4)); } if (!soft && (fl -= dt) < 0) { on = !on; fl = on ? rnd(.09, .16) : rnd(.03, .07); } G.spotK = on ? 1 : .05; lamp(on ? 2.8 : 0, d < 4 ? 1.5 : 1.9); }
      yield* self.black(rnd(.5, 1.2), 0); if (d < 2.4 && Math.random() < .55) return yield* self.strike(); H.hide(); yield .5; G.dark = 0; yield* self.stutter(.6); yield* self.gone(1.4);
    })();
  }
  // каждый раз, когда гаснет свет, он ближе
  closer() {
    const { G } = this, { p } = G, H = G.haunt, A = G.audio, L = G.level, F = G.fear, self = this, a = F.spotAhead(7, 15); if (!a) return null;
    return (function* () {
      const D0 = Math.min(a[2], 13), pose = [[1, 1.3, { tilt: .1 }], [.58, .8, { tilt: .55, lean: .15 }], [.3, .5, { tilt: -.7, low: .35, k: .35 }], [.11, .3, { tilt: .9, open: 1, op: 1, rip: .4, rp: .4, shake: .5 }]]; yield* self.stutter(.5); A.mute(.15, .2);
      for (const [k, T, o] of pose) {
        const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), d = Math.max(1.25, Math.min(L.ray(p.x, p.z, fx, fz, 16) - .5, D0 * k)); H.stage(p.x + fx * d, p.z + fz * d, p.yaw, o); G.panic(.08 + (1 - k) * .1); if (k === .11) { A.mute(1, .005); A.scream(null, .7, .6, .5); A.sting(.7); G.shake(1); } for (let t = 0; t < T;) { t += yield; if (self.cut(1)) return; } if (!G.free) return;
        G.dark = 1; G.spotK = 0; A.mute(.02, .015); A.play('tick', { dry: 1, g: 1.1, rate: .6 }); yield rnd(.45, .85); for (let i = 0; i < 3; i++) A.play('tack', { at: [p.x + fx * d * .6, .1, p.z + fz * d * .6], dry: 1, g: 1.2, rate: .75, delay: i * .12 }); yield .42; if (self.cut(1)) return; if (k > .11) { G.dark = 0; G.spotK = 1; }
      }
      H.hide(); yield rnd(.8, 2.2); if (Math.random() < .5) return yield* self.strike(); G.dark = 0; yield* self.stutter(.5); yield* self.gone(.8);
    })();
  }
  // лампы лопаются одна за другой, к тебе
  lamps() {
    const { G } = this, { p } = G, H = G.haunt, A = G.audio, F = G.fear, self = this, a = F.spotAhead(9, 40); if (!a) return null;
    return (function* () {
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), D = U.uDark.value[1]; try {
        for (let d = Math.min(a[2], 22) + 2; d > 1.5; d -= 3) { D.set(p.x + fx * (d + 16), p.z + fz * (d + 16), 17.5, 1); const at = [p.x + fx * d, 2.4, p.z + fz * d]; A.play('glass', { at, g: 1.7, rate: rnd(.8, 1.05), wet: .9, ref: 4 }); A.hit({ at, g: 0, tone: 110, tg: .6, d: .16 }); G.shake(clamp(.3 - d * .012, 0, .3)); yield .36; if (self.cut()) return; }
        A.play('glass', { dry: 1, g: 1.5 }); G.lightsOut = 1; G.spotK = 0; G.dark = 1; A.mute(.02, .02); yield rnd(1.6, 2.6); if (self.cut()) return; for (let i = 0; i < 3; i++) { A.play('tack', { at: [p.x + fx * (2.4 - i * .5), .1, p.z + fz * (2.4 - i * .5)], dry: 1, g: 1.3, rate: .7 }); yield .5; }
        const q = F.spotAhead(1.3, 1.9); if (!q || H.st !== 'away') { G.dark = 0; return yield* self.gone(.4); } H.stage(q[0], q[1], p.yaw, { tilt: .7, lean: .2 }); G.dark = 0; G.spotK = 1; for (let t = 0; t < .42;) { t += yield; if (self.cut(1)) return; } G.dark = 1; G.spotK = 0; yield rnd(.25, .8); if (Math.random() < .6) return yield* self.strike(); H.hide(); G.dark = 0; G.lightsOut = 0; G.spotK = 1; yield* self.gone(1);
      } finally { D.w = 0; }
    })();
  }
  // их трое, стоят вокруг. Погас свет: стоят ближе
  crowd() {
    const { G } = this, { p } = G, H = G.haunt, A = G.audio, L = G.level, self = this, S = [], a0 = G.fear.spotAhead(3.6, 6.5); if (!a0 || L.hit(a0[0], a0[1], .3)) return null; S.push(a0); for (let k = 0; k < 60 && S.length < 3; k++) { const s = this.spotLos(3.2, 8.5); if (s && S.every(q => Math.abs(wrap(Math.atan2(q[0] - p.x, q[1] - p.z) - Math.atan2(s[0] - p.x, s[1] - p.z))) > .5)) S.push(s); } if (S.length < 3) return null;
    return (function* () {
      const R = [H.loc, ...H.copies.map(c => c.o)]; yield* self.stutter(.6, 0); A.mute(.04, .1); G.dark = 1; yield 1; if (self.cut()) return; H.stage(S[0][0], S[0][1], 0, {}); const set = k => R.forEach((o, i) => { const x = p.x + (S[i][0] - p.x) * k, z = p.z + (S[i][1] - p.z) * k, yaw = Math.atan2(p.x - x, p.z - z); if (!i) { H.m.x = x; H.m.z = z; H.m.yaw = yaw; } Object.assign(o, { first: 1, low: 0, k: 0, open: 0, rip: 0, rp: 0, shake: .03, tilt: rnd(-.8, .8), lean: rnd(0, .25), headAt: null, reach: null, ceil: 9 }); o.pos.set(x, L.floorAt(x, z), z); o.yaw = yaw; o.vel.set(0, 0, 0); o.visible = true; });
      for (const [k, T] of [[1, 2.2], [.62, 1.4], [.36, .8]]) { set(k); const back = k === .62; H.emp ||= V(); if (back) { const d = Math.hypot(S[0][0] - p.x, S[0][1] - p.z) || 1; H.emp.set(p.x + (S[0][0] - p.x) * (k + 1.7 / d), p.y + 1.5, p.z + (S[0][1] - p.z) * (k + 1.7 / d)); } H.eml = back ? 7 : 0; G.dark = back ? 1 : 0; G.spotK = back ? 0 : 1; A.bones([p.x, 1.5, p.z], .7); G.panic(.14); for (let t = 0; t < T;) { const dt = yield; t += dt; if (self.cut(1)) return; for (let i = 1; i < 3; i++) { R[i].look.set(p.x, p.y + p.eye, p.z); R[i].pale = .34 * clamp(self.dist(R[i].pos) / 3.4, .38, 1); R[i].update(dt); } } H.eml = 0; G.dark = 1; G.spotK = 0; A.play('tick', { dry: 1, g: 1, rate: .6 }); yield .55; }
      for (const c of H.copies) c.o.visible = false; H.hide(); yield rnd(.4, 1.6); yield* self.strike();
    })();
  }
  // настоящая погоня: сначала слышно, потом видно
  hunt() {
    const { G } = this, { p } = G, A = G.audio, H = G.haunt, F = G.fear, L = G.level, self = this; let s = null; for (let k = 0; k < 24 && !s; k++) { const q = L.randomSpot(p.x, p.z, 15, 27); if (q && !F.seen(q[0], q[1]) && !L.los(p.x, p.z, q[0], q[1])) s = q; } if (!s) return null;
    return (function* () { const at = [s[0], 1.6, s[1]]; A.mute(.05, .6); yield rnd(1.4, 2.4); if (self.cut()) return; A.mute(.5, .05); yield* H.hb.omen(s); if (self.cut()) return; A.mute(1, .01); A.slam(at, 1.8); A.play('roar1', { at, g: 2, rate: .6, wet: 1, ref: 7, dur: 2.2 }); G.shake(.35); G.panic(.35); yield .5; if (self.cut() || H.st !== 'away' || !G.free) return; H.begin(s[0], s[1]); })();
  }
  emerge() { const { G } = this, H = G.haunt; if (this.maps > 1 && Math.random() < .7 || H.born || G.level.def.gen === 'dream') return null; const a = G.fear.spotAhead(3.4, 5.6); if (!a || G.level.hit(a[0], a[1], .5) || G.level.floorAt(...a) < -.2 || !G.free) return null; return H.emerge(); }
  possess() { const { G } = this; if (!G.mapN || this.age < 60 || !G.buddy.turn('him')) return null; return (function* () { yield 1; })(); }
}
