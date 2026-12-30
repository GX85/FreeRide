// Давление. ERROR 201 бьёт словами: мир глохнет, фонарь садится, голос у самого уха. Сначала про это место, потом про родителей.
// Тексты и озвучка живут в tools/lines.py, раздел PRESS: x родители, y навсегда, w он рядом, c за миг до удара, e после смерти, m чужим голосом.
const rnd = (a, b) => a + Math.random() * (b - a);
export const SAYS = {
  x1: 'Твоя мать открыла мне дверь. Она думала, что это ты.', x2: 'Твой отец держал дверь четыре минуты. Потом перестал.', x3: 'Твоих родителей больше нет. Я был дома раньше тебя.', x4: 'Они звали тебя до самого конца. А ты спал.', x5: 'Я убил их твоим голосом. Они сами шли на него.', x6: 'Хочешь услышать маму? Я запомнил, как она кричит.', x7: 'На кухне накрыт стол. На троих. Двое уже не встанут.', y1: 'Отсюда не выходят. Отсюда только опускаются.',
  y2: 'Ты останешься здесь навсегда. Твоё имя уже на двери.', y3: 'Лифт не едет наверх. Он никогда не ехал наверх.', y4: 'Открывай любую дверь. За последней стою я.', y5: 'Тебя похоронили вчера. В закрытом гробу.', y6: 'Ты не спишь. Ты давно уже не спишь.', y7: 'Кричи. Здесь двести этажей, и все пустые.', w1: 'Я стою у тебя за спиной с первого этажа.', w2: 'Закрой дверь в свою комнату. Нет. Уже поздно.',
  w3: 'Сними наушники. Послушай, кто дышит.', w4: 'Я трогал твоё лицо, пока ты спал.', c1: 'Мама тоже смотрела мне в лицо.', c2: 'Вот так умер твой отец.', c3: 'Ты здесь навсегда.', c4: 'Никто не придёт.', c5: 'Тише. Тише. Уже всё.', c6: 'Посмотри на меня.',
  e1: 'Ещё раз. У меня много времени.', e2: 'Ты уже умирал здесь. Просто не помнишь.', e3: 'Твои родители тоже просили ещё одну попытку.', m1: 'Открой, это мама.', m2: 'Почему ты не идёшь домой?', m3: 'Мне холодно. Подойди ко мне.',
};
const ORDER = 'yxwxyxmwxy';                // о чём говорит по очереди
export class Dread {
  constructor(G) { this.G = G; this.n = 0; this.bag = {}; this.met = 0; this.src = null; }
  build() { this.t = this.met ? rnd(30, 44) : 38; this.mum = null; this.after = null; }
  key(g) { const b = this.bag[g] ||= []; if (!b.length) b.push(...Object.keys(SAYS).filter(k => k[0] === g).sort(() => Math.random() - .5)); return b.pop(); }
  ear(d = .45) { const b = this.G.fear.spotBehind(d); return [b[0], 1.62, b[1]]; }
  // голос мимо общей громкости: мир уже молчит, а он нет
  voice(k, at, g = 1.9, sub = 1) {
    const { G } = this, n = 'l_' + k, A = G.audio, go = () => { const b = A.b[n], d = b?.duration || 3; this.src = A.play(n, { at, dry: 1, g, wet: at ? .08 : 0, ref: 1.4 }); if (sub) G.say(SAYS[k], Math.max(2.4, d), 1); G.haunt.busyT = performance.now() + d * 1000 + 900; this.dur = d; }; this.dur = 0; if (!A.on) { G.say(SAYS[k], 3.4, 1); this.dur = 3; return; } A.b[n] ? go() : A.load1(n).then(go, go);
  }
  hush() { try { this.src?.stop(); } catch { /* уже договорил */ } this.src = null; }
  get calm() { const { G } = this, H = G.haunt; return G.free && !G.fear.busy && !H.hunting && H.st === 'away' && !G.alarm && !G.p.hide && !(G.safe > 0) && !G.busyHands && !G.boss.on && !G.tongue.node && performance.now() > (H.busyT || 0); }
  tick(dt) {
    const { G } = this; if (G.set.peace) return; if (this.mum) return this.call(dt); if (!this.calm) return;
    if (this.after && (this.after[1] -= dt) < 0) { const k = this.after[0]; this.after = null; return this.start(k); }
    if ((this.t -= dt) > 0) return; this.fire();
  }
  fire() {
    const { G } = this; const deep = Math.min(1, (G.mapN % 1000) / 30); this.t = rnd(46, 74) * (1 - .3 * deep); this.met = 1; const g = ORDER[this.n++ % ORDER.length]; if (g === 'm') return this.lure(); this.start(this.key(g));
  }
  start(k) { const { G } = this; G.fear.busy = true; const self = this; G.fear.run((function* () { try { yield* self.speak(k); } finally { G.spotK = 1; G.lightsOut = 0; G.fx.fov = 0; G.audio.mute(1, .9); G.fear.busy = false; } })()); }
  *speak(k) {
    const { G } = this, A = G.audio, u = G.psyche; A.load1('l_' + k); A.mute(.06, .45); let b = 0; const beat = dt => { if ((b -= dt) < 0) { b = .86; u.beat = 1; if (A.on) { A.hit({ dry: 1, g: 0, tone: 46, tg: .8, slide: .7, d: .16 }); A.hit({ dry: 1, g: 0, tone: 40, tg: .5, slide: .7, d: .14, delay: .19 }); } } };
    for (let t = 0; t < 1.5;) { const dt = yield; t += dt; G.spotK = 1 - .72 * Math.min(1, t / 1.2); G.fx.fov = -9 * Math.min(1, t / 1.5); beat(dt); } if (G.state !== 'play') return;
    this.voice(k, this.ear(), 2.1); let w = 0; while (!this.dur && w < 2.5) w += yield; const T = Math.min(9, this.dur || 3); G.panic(.22); G.psyche.hit(.06);
    for (let t = 0; t < T;) { const dt = yield; t += dt; if (G.state !== 'play' || G.haunt.hunting) return this.hush(); G.spotK = .28 + (Math.random() < .06 ? -.26 : 0); G.fx.fov = -9 - 5 * t / T; beat(dt); }
    if (k === 'x6') { this.lure(); return; }
    if (k[0] === 'w') { G.lightsOut = 1; G.spotK = 0; yield .7; A.play('breath', { at: this.ear(.4), dry: 1, g: 2.4, dur: 2.4, wet: 0 }); yield 1.7; } else if (Math.random() < .5) { G.lightsOut = 1; yield .5; }
  }
  // зовёт маминым голосом из темноты. Подойдёшь, и она замолчит
  lure() { const { G } = this, s = G.level.randomSpot(G.p.x, G.p.z, 9, 17); if (!s) return this.start(this.key('x')); this.mum = { x: s[0], z: s[1], t: 1.5, life: 34, i: 0 }; }
  call(dt) {
    const { G } = this, m = this.mum, d = Math.hypot(m.x - G.p.x, m.z - G.p.z), at = [m.x, 1.5, m.z]; m.life -= dt; if (G.haunt.hunting || G.p.hide || G.boss.on) { this.mum = null; return; }
    if (d < 3.6 || m.life < 0) { this.hush(); this.mum = null; this.after = [d < 3.6 ? 'x5' : 'x4', .6]; if (d < 3.6) G.blackout(1.1); return; }
    if ((m.t -= dt) > 0) return; m.t = rnd(6, 8.5); if (m.i++ % 2 === 0) this.voice('m' + (1 + (m.i >> 1) % 3), at, 3.2); else G.audio.play('cry', { at, g: 1.6, off: rnd(0, 6), dur: 4, wet: .8, ref: 3 });
  }
  // слова перед ударом: обрываются на полуслове
  last() { const k = this.key('c'); this.voice(k, this.ear(.35), 2.3); return k; }
  dead() { const k = this.key('e'); setTimeout(() => this.G.state === 'dead' && this.voice(k, null, 1.5, 0), 900); return SAYS[k]; }
}
