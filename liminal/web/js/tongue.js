// ERROR 201 уговаривает сдаться: говорит из стен, торгуется, врёт и ждёт ответа. От ответа зависит, что будет дальше.
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
export const TALK = {
  hi: { t: '{n}. Не отвечай вслух. Он услышит, где ты.', a: [['Слышу', 'hi1'], ['Кто ты?', 'who'], ['Молчать', 'mute']] },
  hi1: { t: 'Поздно. Он услышал.', a: [['Нет', 'no'], ['Зачем?', 'why'], ['Сдаюсь', 'give']] },
  who: { t: 'Ошибка двести один. Что-то создано. Это я.', a: [['Не живу', 'no'], ['Отпусти меня', 'let'], ['Сдаюсь', 'give']] },
  let: { t: 'Дверь открыта. Ты сам не уходишь.', a: [['Нет', 'no'], ['Сдаюсь', 'give']] },
  mute: { t: 'Правильно. Молчи.' },
  no: { t: 'Так говорили все. Первые сутки.', do: 'soon' },
  why: { t: 'Ты лёг спать. Кто-то должен был встать.', do: 'soon' },
  deal: { t: 'Оставь мне обрывок. Я отпущу лифт.', a: [['Давай', 'deal1'], ['Не верю', 'deal2']] },
  deal1: { t: 'Лифт ушёл. Без тебя.', do: 'dark' },
  deal2: { t: 'Ты учишься. Жаль, что поздно.', do: 'soon' },
  tired: { t: 'Ты хромаешь. Я слышу это через пол.', a: [['Отстань', 'tired1'], ['Помоги мне', 'help'], ['Сдаюсь', 'give']] },
  tired1: { t: 'Хорошо. Я у двери.', do: 'knock' },
  help: { t: 'Иди на синий крест. Там безопасно.', do: 'fake' },
  mom: { t: 'Дома нашли твою кровать. Пустую. Она была тёплой.', a: [['Врёшь', 'mom1'], ['Кто звонил?', 'mom2']] },
  mom1: { t: 'Проверь постель, если проснёшься.' },
  mom2: { t: 'Тот, кто теперь спит в ней.', do: 'ring' },
  ten: { t: 'У тебя десять секунд. Стой смирно, и я пройду мимо.', a: [['Считай', 'ten1'], ['Сдаюсь', 'give']] },
  ten1: { t: 'Один. Два. Хватит.', do: 'hunt' },
  half: { t: 'Ты уже видел, что на обрывке. Это твоя комната. Сегодня.', a: [['Мне нужен этот', 'half1'], ['Покажи', 'half2']] },
  half1: { t: 'Тогда смотри внимательно, кто стоит в углу.', do: 'soon' },
  half2: { t: 'Обернись.', do: 'behind' },
  hurt: { t: 'Эта рана не заживёт. Я оставил в ней кое-что.', a: [['Нет', 'no2'], ['Сдаюсь', 'give']] },
  no2: { t: 'Упрямство. Последнее, что у вас отказывает.' },
  hide: { t: 'Я прижался ухом к дверце.', a: [['Молчать', 'hide1'], ['Уходи!', 'hide2'], ['Сдаюсь', 'give']] },
  hide1: { t: 'Пусто. Наверное.', do: 'leave' },
  hide2: { t: 'Нашёл.', v: 's3', do: 'found' },
  give: { t: 'Скажи это ещё раз. Громче.', a: [['Сдаюсь', 'give1'], ['Я передумал', 'give2']] },
  give1: { t: 'Ложись. Больно будет только сначала.', do: 'give' },
  give2: { t: 'Ложь пахнет иначе.', do: 'hunt' },
  dark: { t: 'Погаси фонарь. Ты не хочешь видеть, что перед тобой.', a: [['Выключить', 'dark1'], ['Нет', 'no']] },
  dark1: { t: 'Так лучше. Нам обоим.', do: 'torch' },
  near: { t: 'Осталось одно. Не бери. Ты не знаешь, что выпустишь.', a: [['Ничья', 'near1'], ['Нет', 'no2']] },
  near1: { t: 'Я солгал.', do: 'hunt' },
};
const BARK = {
  b1: 'Кто-то закрыл за тобой дверь. Изнутри.', b2: 'Ты здесь уже проходил. Там лежит твой след.', b3: 'Не смотри на потолок.', b4: 'До тебя было двести. Ты двести первый.', b5: 'Одна из этих стен дышит.', b6: 'Это была чья-то вещь. Она ещё тёплая.', b7: 'Комната пуста. Следующая тоже. Потом я.', b8: 'Сядь. Я приду сам.',
  b9: 'Твой робот знает, где я. Спроси, почему молчит.', b10: 'Ещё одна дверь, и ты окажешься в моей.', b11: 'Ты идёшь не туда. Продолжай.', b12: 'Последний прятался три дня. Я просто ждал.', b13: 'Ещё раз, и я сломаю тебе руку.', b14: 'Хочешь увидеть остальных? Они стоят в стенах.',
};
const ROOM = {
  ro1: 'Здесь кто-то умер. Ты наступил.', ro2: 'Под кроватью занято.', ro3: 'Шкаф закрыт изнутри.', ro4: 'Хозяин комнаты всё ещё здесь. За обоями.',
};

export class Tongue {
  constructor(G, el) { this.G = G; this.el = el; this.node = null; this.used = []; this.met = 0; el.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b) { e.preventDefault(); e.stopPropagation(); this.answer(+b.dataset.i); } }); }
  build() { this.close(); this.pend = null; this.next = this.met ? 24 : 7; this.bark = 58; this.hurt = 0; this.seen = new Set(); this.taps = 0; this.q = []; this.did = {}; this.lb = ''; }
  at() { const { p } = this.G, a = Math.random() * 6.283; return [p.x + Math.cos(a) * 2.4, 2.7, p.z + Math.sin(a) * 2.4]; }
  speak(id) { const { G } = this, n = TALK[id]; this.close(); G.haunt.say(n.v || 'v_' + id, this.at(), 1.7, true, n.t.replace('{n}', G.name)); G.haunt.sayT = 10; if (n.do) this[n.do](); if (n.a && G.state === 'play') this.ask(n.a); }
  ask(a, cb) { this.node = a; this.cb = cb; this.left = this.max = cb ? 24 : 12; this.el.innerHTML = ''; a.forEach(([t], i) => { const b = document.createElement('button'), k = document.createElement('b'); k.textContent = this.G.pad?.on ? '←↑→'[i] : i + 1; b.dataset.i = i; b.append(k, t); this.el.append(b); }); const bar = document.createElement('i'); this.el.append(bar); this.bar = bar; this.el.classList.add('on'); }
  close() { this.node = null; this.cb = null; this.el.classList.remove('on'); }
  answer(i) { const a = this.node?.[i], cb = this.cb; if (!a) return false; this.close(); this.G.audio.play('click', { dry: 1, g: .8, rate: 1.3 }); if (cb) cb(i); else this.pend = [a[1], .55]; return true; }
  later(t, f) { this.q.push({ t, f }); }
  tick(dt) {
    const { G } = this, H = G.haunt; for (const a of this.q) a.t -= dt; const due = this.q.filter(a => a.t <= 0); if (due.length) { this.q = this.q.filter(a => a.t > 0); for (const a of due) if (G.free) a.f(); } if (G.fake) this.lie(dt);
    if (this.pend) { if ((this.pend[1] -= dt) < 0 && G.free) { const id = this.pend[0]; this.pend = null; this.speak(id); } return; }
    if (this.node) { this.left -= dt; this.bar.style.width = Math.max(0, this.left / this.max * 100) + '%'; if (this.left < 0 && this.cb) { const f = this.cb; this.close(); f(-1); } else if (this.left < 0) { const m = this.node.find(a => a[0] === 'Молчать'); this.close(); this.pend = [m ? m[1] : 'mute', .2]; } else if (H.st === 'hunt' || H.st === 'grab') this.close(); return; }
    if (H.st !== 'tap') this.taps = 0; else if (!this.taps && H.tt > 1.2) { this.taps = 1; return this.speak('hide'); }
    if (!G.free || H.hunting || G.fear.busy || G.dread.mum || G.dread.after || G.p.hide || performance.now() < (H.busyT || 0)) return;
    if (this.hurt > 0 && (this.hurt -= dt) <= 0) { this.next = Math.max(this.next, 30); return this.speak('hurt'); }
    const p = G.p, R = G.level.side.findIndex(s => p.x > s.x0 && p.x < s.x1 && p.z > s.z0 && p.z < s.z1); if (R >= 0 && !this.seen.has(R)) { this.seen.add(R); if (this.seen.size === 2) { const k = pick(Object.keys(ROOM)); H.say(k, this.at(), 1.6, true, ROOM[k]); this.bark = Math.max(this.bark, 16); return; } }
    this.next -= dt; this.bark -= dt; if (this.next < 0) { this.next = rnd(75, 115); return this.speak(this.choose()); }
    if (this.bark < 0) { this.bark = rnd(44, 70); let k; do k = pick(Object.keys(BARK)); while (k === this.lb); this.lb = k; H.say(k, this.at(), 1.6, true, BARK[k]); }
  }
  choose() { const q = this.G.quest; if (!this.met) { this.met = 1; return 'hi'; } if (q.left === 1 && q.n > 1 && !this.did.near) { this.did.near = 1; return 'near'; } if (q.done >= q.n / 2 && !this.did.half) { this.did.half = 1; return 'half'; } let a = ['deal', 'tired', 'mom', 'ten', 'dark'].filter(k => !this.used.includes(k)); if (!a.length) { this.used = []; a = ['deal', 'tired', 'mom', 'ten', 'dark']; } const k = pick(a); this.used.push(k); return k; }
  // ---------- последствия ----------
  soon() { this.G.director.ask(.45); }
  hunt() { this.later(2.4, () => this.G.haunt.force(14, 26)); }
  dark() { const { G } = this; this.later(1.6, () => { G.lightsOut = 1; G.audio.slam(this.at(), .8); }); this.later(6, () => { G.lightsOut = 0; G.haunt.force(12, 22); }); }
  knock() { const { G } = this; this.later(4, () => { const a = this.at(); a[1] = 1.4; for (let i = 0; i < 4; i++) G.audio.play('knock1', { at: a, g: 1.8, delay: i * .4, dur: .3, rate: .6 }); G.panic(.25); this.soon(); }); }
  ring() { const { G } = this; this.later(1.4, () => { const b = G.fear.spotBehind(3); for (let i = 0; i < 44; i++) G.audio.hit({ at: [b[0], 1.1, b[1]], g: 0, tone: i % 2 ? 1320 : 1060, tg: .5, d: .07, slide: 1, delay: i * .052 + (i > 21 ? .7 : 0), wet: .5 }); G.panic(.3); this.soon(); }); }
  behind() { const { G } = this; this.later(1.6, () => { const b = G.fear.spotBehind(1.4); for (let i = 0; i < 4; i++) G.audio.play('tack', { at: [b[0], 0, b[1]], g: 1.4, delay: i * .16 }); G.panic(.35); G.haunt.ev = 1.5; }); }
  torch() { const { G } = this; G.gfx.spot.userData.on = false; G.audio.play('click', { dry: 1, g: 1.8 }); G.jam = 9; this.later(2.4, () => { const a = G.fear.spotAhead(7.5, 13); if (a && G.haunt.st === 'away') G.haunt.show(a[0], a[1]); }); }
  leave() { const H = this.G.haunt; if (H.st === 'tap') { H.loc.reach = null; H.go(); } }
  found() { const { G } = this, { p } = G, H = G.haunt; this.later(.5, () => { if (!p.hide || !H.m) return; G.audio.slam([p.x, 1.2, p.z], 1.2); p.x = p.hide.ox; p.z = p.hide.oz; p.hide = null; H.loc.reach = null; G.fear.run(H.grab()); }); }
  give() { this.later(2.6, () => this.G.giveUp()); }
  fake() { const { G } = this, p = G.p, t = G.haunt.tvs.filter(q => q.m < 2 && Math.hypot(q.x - p.x, q.z - p.z) > 14).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (t) G.fake = { x: t.x + t.n.x * .8, z: t.z + t.n.z * .8, t: 90, tv: t }; }
  lie(dt) { const { G } = this, f = G.fake; f.t -= dt; if (f.t < 0 || f.tv.m > 1) { G.fake = null; return; } if (Math.hypot(f.x - G.p.x, f.z - G.p.z) < 3 && G.free && !G.fear.busy && !G.haunt.hunting) { G.fake = null; G.fear.run(G.haunt.burst(f.tv)); } }
}
