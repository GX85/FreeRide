// Кошмар: рассудок. Чем он ниже, тем сильнее врут глаза, уши, подсказки и сам дом. На других сложностях выключен.
import { U } from './gfx.js';
const rnd = (a, b) => a + Math.random() * (b - a), one = a => a[Math.random() * a.length | 0], clamp = (v, a, b) => Math.min(b, Math.max(a, v)), $ = id => document.getElementById(id);
const LIES = [['Выйти из игры', 'Эта кнопка не работает'], ['Не оборачивайся', 'Он за тобой'], ['Это не твой дом', 'Ты тут живёшь'], ['Ты уже был здесь', 'Двести один раз'], ['Лифта нет', 'И не было'], ['Он читает это', 'Вместе с тобой']];
const THINK = ['Я уже проходил эту дверь.', 'Почему я помню этот коридор?', 'Кто дышит? Я не дышу.', 'Руки не мои.', 'Стены стали ближе.', 'Я же сижу. Я сейчас сижу за столом.', 'Кто-то смотрит моими глазами.', 'Мама звала. Или не мама.'];
const BOLT = ['Ты давно ходишь один. Меня списали.', 'Зачем ты взял меня с собой? Я же просил оставить.', 'За тобой кто-то идёт. Нет. Показалось. Нет.', 'Тут двое. Я считаю только живых.', 'Ты разговариваешь с выключенным экраном.'];

export class Psyche {
  constructor(G) { this.G = G; this.s = 1; const e = this.el = document.createElement('div'); e.id = 'wake'; $('osd').after(e); }
  get on() { return this.G.hell.night; }
  build() { this.s = 1; this.t = 26; this.mad = 0; this.beat = 0; this.ph = 0; this.jumpT = 45; this.last = ''; this.count = 0; this.woke = 0; this.lie = 0; this.el.className = ''; this.shade(0); }
  hit(k) { if (this.on) this.s = clamp(this.s - k, 0, 1); }
  shade(dt) {
    const u = this.G.gfx.fin.uniforms, on = this.on; U.uMad.value = on ? this.mad : 0; u.uMad.value = on ? .34 + .66 * this.mad : 0; u.uSoft.value = this.G.set.flash || this.G.set.shake ? 1 : 0; this.beat = Math.max(0, this.beat - dt * 2.6); u.uBeat.value = this.beat;
  }
  tick(dt) {
    if (!this.on) return this.shade(dt); const { G } = this, { p, haunt } = G, m = haunt.m, d = m ? Math.hypot(m.x - p.x, m.z - p.z) : 99, dark = !G.torch || G.spotK < .5 || G.lightsOut, B = G.buddy.m, near = B?.visible && Math.hypot(B.position.x - p.x, B.position.z - p.z) < 5;
    // темнота и он съедают рассудок, свет и живой голос рядом возвращают
    this.s = clamp(this.s + dt * ((dark ? -.014 : .0016) + (d < 16 ? -.022 : 0) + (G.relight > 0 ? .03 : 0) + (near ? .0035 : -.003) - (p.hide ? .006 : 0) - .0012), .02, 1); this.mad += (1 - this.s - this.mad) * Math.min(1, dt * .8);
    this.shade(dt); this.jumpT -= dt; if (this.lie > 0 && (this.lie -= dt) <= 0) G.mark();
    if (!G.free || G.fear.busy || haunt.hunting || haunt.st !== 'away' || G.alarm || p.hide || G.safe > 0 || G.busyHands || G.boss.on) return;
    if ((this.t -= dt) > 0) return; this.t = rnd(20, 34) * (1 - .45 * this.mad);
    const E = ['think', 'lies', 'bolt', 'doors', 'figure']; if (this.mad > .3) E.push('counting', 'silence', 'figure'); if (this.mad > .5 && !this.woke) E.push('wake', 'wake');
    const k = this.last = one(E.filter(q => q !== this.last)), self = this; G.fear.busy = true; G.fear.run((function* () { try { yield* self[k](); } finally { G.lightsOut = G.dark = 0; G.spotK = 1; G.audio.mute(1, .3); self.el.className = ''; G.fear.busy = false; } })());
  }
  behind(d, y = 1.7) { const b = this.G.fear.spotBehind(d); return [b[0], y, b[1]]; }
  *think() { const { G } = this; G.audio.whisper(this.behind(.6), 2, .5); G.say(one(THINK), 4.2, 1); yield 3; }
  // список задач пишет не то
  *lies() { const q = one(LIES), e = $('todo'), b = document.createElement('b'); b.textContent = q[0]; e.textContent = ''; e.append(b, q[1]); this.lie = 7; this.G.audio.hit({ dry: 1, g: 0, tone: 41, tg: .5, slide: .9, d: 1.6 }); yield 2; }
  // Болт говорит то, чего не говорил
  *bolt() { const { G } = this; if (G.buddy.mode === 'stay') return yield* this.think(); G.audio.mute(.25, .6); const s = one(BOLT); G.audio.load1('b_' + s); yield 1.3; G.say('Болт: ' + s, 4.6); G.audio.play('b_' + s, { g: .9, wet: .35, rate: .93, dry: 1 }); yield 4.8; G.audio.mute(1, .4); G.buddy.talk('Ты чего так смотришь? Я молчал.', 3); this.hit(.05); yield 2; }
  // двери вокруг тихо закрываются одна за другой
  *doors() { const { G } = this, { p } = G, D = G.level.swing.filter(q => q.to > .2 && Math.hypot(q.x - p.x, q.z - p.z) > 2.2 && Math.hypot(q.x - p.x, q.z - p.z) < 18).slice(0, 5); if (!D.length) return yield* this.think(); for (const q of D) { q.to = 0; q.v = -.4; G.audio.creak([q.x, 1.2, q.z], 1.4, .4); yield .9; } yield .6; G.say('Я их не закрывал.', 2.6, 1); }
  // стоит вдалеке. Моргнул, и никого
  *figure() {
    const { G } = this, { p, haunt } = G, a = G.fear.spotAhead(8, 30); if (!a) return yield* this.think(); haunt.show(a[0], a[1]); haunt.st = 'cross'; haunt.loc.first = 1; haunt.m.yaw = Math.atan2(p.x - a[0], p.z - a[1]) + (Math.random() < .5 ? Math.PI : 0); G.audio.mute(.3, 1.2);
    for (let t = 0; t < 4;) { t += yield; if (haunt.st !== 'cross') return; if (Math.hypot(a[0] - p.x, a[1] - p.z) < 5) break; } G.dark = 1; G.spotK = 0; yield .22; haunt.hide(); G.dark = 0; G.spotK = 1; this.hit(.07); yield 1.4; G.audio.play('breath', { at: this.behind(.7), g: 1.5, dur: 2 });
  }
  // считает до нуля. На нуле ничего. Потом, когда отпустило
  *counting() { const { G } = this; for (let i = 5; i > 0; i--) { G.audio.whisper(this.behind(.4 + i * .5), .8, .9); G.say(String(i), 1.1, 1); this.beat = 1; yield 1.25; } G.audio.mute(0, .1); yield 2.2; G.audio.mute(1, .8); G.say('Ничего.', 2, 1); yield rnd(3, 6); yield* this.scare(); }
  // мир глохнет, остаётся только сердце, потом и оно
  *silence() { const { G } = this; G.audio.mute(.04, .8); for (let i = 0; i < 6; i++) { this.beat = 1; G.audio.hit({ dry: 1, g: 0, tone: 48, tg: 1, slide: .7, d: .16 }); yield .7 + i * .16; } G.audio.mute(0, .05); G.say('Сердце не бьётся.', 3, 1); yield 3; G.audio.mute(1, 1.4); yield* this.scare(); }
  // будто проснулся. Нет
  *wake() {
    const { G } = this, e = this.el; this.woke = 1; G.lock = 1; try { G.audio.mute(0, 1); G.dark = 1; G.spotK = 0; e.textContent = ''; e.className = 'on'; yield 2.6; e.textContent = 'Игра закрыта.'; yield 2.8; e.textContent = 'Утро. Твоя комната.'; yield 2.8; e.textContent = 'Всё хорошо.'; yield 2.4; G.audio.play('breath', { dry: 1, g: 1.6, dur: 2.4 }); yield 1.4; e.textContent = 'Кто сидит в твоём кресле?'; yield 2.6; e.textContent = ''; e.className = ''; } finally { G.lock = 0; }
    if (G.haunt.st === 'away') { this.jumpT = rnd(70, 110); yield* G.haunt.grab(0); G.fear.busy = true; } this.hit(-.25); G.say('Ты всё ещё в игре.', 4, 1);
  }
  // громкий скример редко: всё остальное время его только ждёшь
  *scare() { const { G } = this; if (this.jumpT > 0 || G.haunt.st !== 'away') { G.audio.play('breath', { at: this.behind(.5), g: 2, dur: 2.4 }); this.hit(.05); yield 1.5; return; } this.jumpT = rnd(70, 110); yield* G.haunt.grab(0); G.fear.busy = true; G.safe = Math.max(G.safe, 4); this.hit(-.2); }
  // подводка к захвату: он уже стоит вплотную и молчит. Лицо расходится медленно и без звука
  *stare(o, f, long, say) {
    const { G } = this, c = G.gfx.cam, A = G.audio; let T = long ? 3.4 : 1.5; A.mute(0, .25); G.dark = 1; G.spotK = 0; o.visible = false; if (say) { G.dread.last(); let w = 0; while (!G.dread.dur && w < 1.6) w += yield; if (G.dread.dur) T = Math.max(1.1, G.dread.dur * rnd(.34, .62)) + (long ? 1 : 0); } yield long ? 1.3 : .4; G.dark = 0; G.spotK = .55; o.visible = true; o.shake = 0; o.reach = null; o.open = 0; o.op = 0; o.rip = o.rp = 0; o.glue = 1; o.low = o.k = .2; o.lean = .3; o.first = 1; G.popLow = 1;
    for (let t = 0; t < T;) { const dt = yield; t += dt; const k = t / T, P = c.position, w = .62 - .32 * k * k, d = c.getWorldDirection(P.clone()), H = G.haunt; H.emp ||= P.clone(); H.emp.copy(P).addScaledVector(d, w * .42); H.emp.y -= .24; H.eml = ((t * 7 | 0) % 9 === 4 ? .02 : .34) + .2 * k; o.pos.set(P.x + f.x * (w + .5), G.p.y - .1, P.z + f.z * (w + .5)); o.vel.set(0, 0, 0); o.yaw = Math.atan2(-f.x, -f.z); o.headAt = P.clone().addScaledVector(d, w); o.headK = 1; o.look.copy(P); o.lk.copy(P); o.tilt = k * .55; o.open = Math.max(0, k - .45) * .5; if (this.beat < .05) { this.beat = 1; A.world && A.hit({ dry: 1, g: 0, tone: 44, tg: .9, slide: .7, d: .16 }); } G.fx.fov = -12 - 12 * k; G.pop(0xcfd6c8, .05 + .05 * k, .2); }
    o.tilt = 0; G.haunt.eml = 0;
  }
}
