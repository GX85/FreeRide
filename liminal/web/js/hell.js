// Экстрим: отдельный режиссёр ужаса. Работает только на этой сложности, поверх обычных скримеров.
import { U } from './gfx.js';
const rnd = (a, b) => a + Math.random() * (b - a), one = a => a[Math.random() * a.length | 0], $ = id => document.getElementById(id);
const WARN = ['Он идёт. Шесть секунд. Прячься!', 'Слышишь? Это за тобой. В шкаф, быстро!', 'Датчики орут. Он вышел на охоту. Прячься!'];
const FAKE = ['Обернись, я сзади.', 'Стой. Повернись ко мне.', 'Иди назад. Там выход.', 'Выключи фонарь. Так надо.'], NOTME = ['Это сказал не я. Не слушай его!', 'Эй! Это был не мой голос!', 'Я молчал. Клянусь, я молчал.'];

export class Hell {
  constructor(G) { this.G = G; this.rage = 0; }
  get on() { return ['hell', 'night'].includes(this.G.diff?.id) && !this.G.peace; }
  get night() { return this.on && this.G.diff.id === 'night'; }
  get blind() { return this.night || this.on && this.G.buddy.mode !== 'lead'; }   // карта и стрелки работают, только пока ведёт Болт
  build() {
    this.t = this.night ? 8 : 16; this.age = 0; this.come = this.night ? 35 : 75; this.warn = 0; this.rage = 0; this.last = ''; $('mini').style.opacity = ''; if (!this.on) return;
    const { fear, haunt } = this.G; fear.cool = 14; fear.spawnT = 9;
  }
  tick(dt) {
    if (!this.on) return; const { G } = this, { p, fear, haunt } = G; this.age += dt; if (this.night) this.dread(dt); this.rage = Math.min(1, this.age / 260); p.panic = Math.max(p.panic, .4 + .14 * this.rage); $('mini').style.opacity = this.blind ? 0 : 1;
    const calm = G.free && !fear.busy && !haunt.hunting && haunt.st === 'away' && !G.alarm;
    // приходит сам, по часам, но Болт успевает предупредить
    if (this.night && this.warn <= 0 && (this.come -= dt) < 0 && !fear.busy && !haunt.hunting && haunt.st === 'away' && G.free && !G.alarm) { this.come = rnd(30, 50); G.audio.sting(.8); G.say('Он уже здесь.', 1.8); haunt.force(10, 18); if (haunt.st === 'away') this.come = 5; return; }
    if (this.warn > 0) { this.warn -= dt; if ((this.tk = (this.tk || 0) - dt) < 0) { this.tk = Math.max(.22, this.warn / 7); G.audio.hit({ dry: 1, g: 0, tone: 58, tg: .8, slide: .6, d: .14 }); } if (this.warn <= 0) { this.come = rnd(80, 110) * (1 - .35 * this.rage); haunt.force(14, 24); if (haunt.st === 'away') this.come = 8; } return; }
    if (!this.night && (this.come -= dt) < 0 && calm) { this.warn = 6; this.tk = 0; G.audio.play('laugh', { dry: 1, g: .35, rate: .6, dur: 2 }); G.buddy.mode === 'stay' ? G.say(one(['Сирена. Он идёт.', 'Пол дрожит. Он идёт.']), 4) : G.buddy.talk(one(WARN), 4.5); return; }
    if ((this.t -= dt) > 0 || !calm || fear.hunted || p.hide || G.safe > 0 || G.busyHands) return;
    this.t = (this.night ? rnd(18, 32) : rnd(17, 30)) * (1 - .4 * this.rage); const E = ['turn', 'mimic', 'closer', 'closer', 'dark', 'crawl'].filter(k => k !== this.last && (k !== 'mimic' || G.buddy.mode !== 'stay')), k = this.last = one(E), self = this; fear.busy = true; G.stats.scares++; fear.run((function* () { yield* self[k](); G.lightsOut = G.dark = 0; G.spotK = 1; G.audio.mute(1, .1); fear.busy = false; })());
  }
  // фон Кошмара: сердце, дыхание за спиной, шёпот по имени
  dread(dt) {
    const { G } = this, m = G.haunt.m, d = m ? Math.hypot(m.x - G.p.x, m.z - G.p.z) : 40; if (!G.free) return;
    if ((this.hb = (this.hb || 0) - dt) < 0) { this.hb = Math.max(.32, Math.min(1.15, d / 24)); G.psyche.beat = Math.max(G.psyche.beat, d < 20 ? 1 : .45); G.audio.hit({ dry: 1, g: 0, tone: 52, tg: .7, slide: .7, d: .12 }); G.audio.hit({ dry: 1, g: 0, tone: 46, tg: .5, slide: .7, d: .1, delay: .14 }); }
    if ((this.br = (this.br ?? 12) - dt) < 0) { this.br = rnd(11, 22); G.audio.play('breath', { at: this.behind(.9), g: 1.8, dur: 2.6 }); if (Math.random() < .45) { G.audio.whisper(this.behind(.7), 1.6, 1); G.say(one([`${G.name}…`, `${G.name}, я за тобой.`, `Не прячься, ${G.name}.`]), 2.2, 1); } }
  }
  behind(d) { const b = this.G.fear.spotBehind(d); return [b[0], 1.7, b[1]]; }
  *steps(n, far, gap) { const { G } = this; for (let i = 0; i < n; i++) { const b = this.behind(far - i * (far - .8) / n); G.audio.step(G.surface(), 2.8, [b[0], 0, b[2]]); yield gap - i * gap * .06; } }
  // «Не оборачивайся»: пять секунд терпеть. Кто повернулся, за тем погоня
  *turn() {
    const { G } = this, { p, haunt } = G; G.audio.mute(.12, .5); yield 1.6; yield* this.steps(6, 7, .5); G.audio.mute(.35, .1); G.audio.whisper(this.behind(.8), 3, .9); G.say('Не оборачивайся.', 5, 1);
    let y = p.yaw, turned = 0; for (let t = 0; t < 5 && Math.abs(turned) < 2; ) { t += yield; turned += p.yaw - y; y = p.yaw; G.panic(.004); if (!G.free) return; }
    if (Math.abs(turned) < 2) { G.audio.whisper(this.behind(.6), 1.2, 1); return G.say('Молодец.', 2.4, 1); }
    G.audio.mute(1, .005); const f = G.fear.spotAhead(2, 5.5); G.audio.sting(1); G.shake(1); G.pop(0xffdfba, 3, .5); G.fear.busy = false; if (!f || haunt.st !== 'away') return void (yield* this.jump()); haunt.show(f[0], f[1]); haunt.notice(); haunt.m.stun = 1.3;
  }
  // чужой голос вместо Болта
  *mimic() { if (this.G.buddy.off) return; const { G } = this, { p, buddy } = G, y = p.yaw, s = one(FAKE); G.audio.mute(.3, .4); G.audio.load1('b_' + s); yield 1.4; G.say('Болт: ' + s, 3.4); G.audio.play('b_' + s, { at: this.behind(1.4), g: 1.3, wet: .2, rate: .96 }); yield 2.8; const d = Math.abs(Math.atan2(Math.sin(p.yaw - y), Math.cos(p.yaw - y))); if (d > 1.9) return yield* this.jump(); G.audio.mute(1, .1); buddy.note('кто-то говорил голосом Болта, чтобы обмануть игрока'); buddy.talk(one(NOTME), 3.4); yield 1.6; G.audio.play('laugh', { at: this.behind(3), g: .9, rate: .6, dur: 2 }); }
  // стоит вдалеке, и с каждой темнотой он ближе
  *closer() {
    const { G } = this, { p, haunt } = G, a = G.fear.spotAhead(11, 34); if (!a) return yield* this.dark(); haunt.show(a[0], a[1]); haunt.st = 'cross'; const m = haunt.m, dx = a[0] - p.x, dz = a[1] - p.z; G.audio.sting(.4); G.panic(.2);
    for (const k of [1, .66, .4]) { m.x = p.x + (a[0] - p.x) * k; m.z = p.z + (a[1] - p.z) * k; haunt.loc.first = 1; m.yaw = Math.atan2(-dx, -dz); haunt.loc.low = k < .5 ? .7 : 0; for (let t = 0; t < 1.5;) { t += yield; if (haunt.st !== 'cross') return; U.uDark.value[3].set(m.x, m.z, 5, .6); } G.dark = 1; G.spotK = 0; G.audio.mute(.1, .02); for (let i = 0; i < 4; i++) G.audio.play('tack', { at: [m.x, 0, m.z], g: 1.6, delay: i * .11, ref: 4 }); yield .55; G.dark = 0; G.spotK = 1; G.audio.mute(1, .02); }
    if (haunt.st !== 'cross') return; haunt.hide(); G.dark = 1; G.spotK = 0; G.audio.mute(.05, .02); yield 1.8; G.dark = 0; G.spotK = 1; if (Math.random() < .6) return yield* this.jump(); G.audio.mute(1, .05); G.haunt.say('g1', this.behind(.9), 1.6); G.panic(.4);
  }
  // свет и фонарь умирают, кто-то идёт навстречу
  *dark() { const { G } = this, { haunt } = G; G.audio.play('glass', { dry: 1, g: .8 }); G.lightsOut = 1; G.spotK = 0; G.say('Света нет. Стой.', 2.4); yield 1.2; const a = G.fear.spotAhead(3, 14) || G.fear.spotBehind(6); for (let i = 0; i < 9; i++) { const k = 1 - i / 10; G.audio.play('tack', { at: [G.p.x + (a[0] - G.p.x) * k, 0, G.p.z + (a[1] - G.p.z) * k], g: 1.5, rate: .8, wet: .8, ref: 3 }); yield .42 - i * .025; } G.audio.mute(.05, .02); yield 1.5; if (Math.random() < .65) return yield* this.jump(); G.lightsOut = 0; G.spotK = 1; G.audio.mute(1, .05); const s = G.fear.spotAhead(9, 16); if (s && haunt.st === 'away') { haunt.show(s[0], s[1]); G.audio.sting(.6); } }
  // ползёт по потолку над головой
  *crawl() { const { G } = this, { p } = G; G.say('Над головой.', 2.2); for (let i = 0; i < 14; i++) { const a = i * .9; G.audio.play('tack', { at: [p.x + Math.cos(a) * 1.6, 3, p.z + Math.sin(a) * 1.6], g: 1.3, rate: rnd(.8, 1.1), wet: .6 }); if (i % 4 === 0) G.shake(.12); yield .2; } G.audio.mute(.08, .05); yield rnd(1.5, 3); if (Math.random() < .5) return yield* this.jump(); G.audio.mute(1, .05); G.audio.slam([p.x, 3, p.z], 1); G.shake(.6); G.panic(.3); }
  // бросок в лицо без урона: одна жизнь тратится только на настоящую погоню
  *jump() { const { G } = this; if (this.night) return yield* G.psyche.scare(); G.lightsOut = G.dark = 0; G.audio.mute(1, .005); if (G.haunt.st !== 'away') return; yield* G.haunt.grab(0); G.fear.busy = true; G.safe = Math.max(G.safe, 3); G.say(one(['Показалось?', 'Он просто пугал. Пока.', 'Сердце. Дыши.']), 3); }
}
