// Боссы: на последнем этаже каждой главы лифт не едет, пока ERROR 201 не проиграет.
// Бьём светом в пустое лицо. От главы к главе ударов больше, а фокусов у него прибавляется.
import { CHAPTERS } from './story.js';
const ACTS = [
  { n: 'Первый выход', hp: 2, say: 'Представление начинается. Ты в первом ряду.' },
  { n: 'Двойники', hp: 2, clones: 1, say: 'Угадай, который я.' },
  { n: 'Гаснет свет', hp: 3, dark: 1, say: 'Смотри внимательно. Раз, и темно.' },
  { n: 'Запертый зал', hp: 3, locks: 1, clones: 1, say: 'Выхода из зала нет. Я проверял.' },
  { n: 'Ложный друг', hp: 3, dark: 1, locks: 1, fast: .06, say: 'Твой робот уже мой. Шучу. Или нет.' },
  { n: 'Под землёй', hp: 4, clones: 1, dark: 1, fast: .1, say: 'Здесь тебя никто не услышит.' },
  { n: 'Последний номер', hp: 5, clones: 1, dark: 1, locks: 1, fast: .14, say: 'Последний номер. Исчезаешь ты.' },
];
export class Boss {
  constructor(G) { this.G = G; const e = this.el = document.createElement('div'); e.style.cssText = 'position:fixed;left:50%;top:22px;transform:translateX(-50%);z-index:6;display:none;text-align:center;pointer-events:none;color:#f3e7c9;font:600 22px Pangolin,cursive;text-shadow:0 2px 6px #000'; document.body.append(e); this.build(); }
  build() { this.on = false; this.done = false; this.ch = -1; this.el.style.display = 'none'; }
  get act() { return ACTS[this.ch]; }
  get speed() { return this.on ? 1 + (this.act.fast || 0) + .05 * (this.act.hp - this.left) : 1; }
  draw() { this.el.textContent = ''; const a = document.createElement('div'), b = document.createElement('div'); a.textContent = `ERROR 201: ${this.act.n}`; b.style.cssText = 'color:#c22318;font-size:26px;letter-spacing:6px'; b.textContent = '●'.repeat(this.left) + '○'.repeat(this.act.hp - this.left); this.el.append(a, b); }
  // босс крупнее, лицо раскрыто, красные всполохи и сердце
  horror(dt) { const { G } = this, H = G.haunt, m = H.m; if (m) m.boost = 1.22 + .04 * this.ch; if (!G.free || G.state !== 'play') return; if ((this.red = (this.red ?? 1) - dt) < 0) { this.red = .9 + Math.random() * 2; if (!G.set.flash) G.pop(0xff1408, 2.2, .18); if (m) G.audio.scream([m.x, 2, m.z], .6, .45, 1.2); G.shake(.25); } if ((this.beat = (this.beat ?? 0) - dt) < 0) { this.beat = .55; G.audio.hit({ dry: 1, g: 0, tone: 50, tg: .9, slide: .7, d: .14 }); } }
  calm() { for (const m of [this.G.haunt.loc]) if (m) m.boost = 0; }
  tick(dt) {
    const { G } = this, H = G.haunt; if (this.on) this.horror(dt); else this.calm(); if (G.set.peace) { if (this.on) { this.on = false; this.done = true; this.el.style.display = 'none'; } return; }
    if (!this.on) { if (this.done || !G.havePiece || !G.free) return; const i = CHAPTERS.findIndex(c => c.to === G.mapN); if (i < 0) return; this.ch = i; return this.start(); }
    this.el.style.display = G.state === 'play' ? 'block' : 'none'; if (!G.free) return; if ((this.tire -= dt) < 0) { this.tire = { soft: 20, norm: 28, hard: 35 }[G.diff.id] ?? 40; if (H.m) return this.hit(); this.left--; this.draw(); if (this.left <= 0) return this.win(); G.say('Он выдыхается. Продержись ещё немного!', 2.6); }
    const a = this.act; if (!a.clones) H.ct = 9; if (!a.dark) H.snap = 9; if (!a.locks) H.lockT = 9; else H.lockT = Math.min(H.lockT ?? 9, 9);
    if (H.st === 'leave' || H.st === 'statue' || H.st === 'mimic') H.hide(); if (H.st === 'away' && !G.fear.busy) { if ((this.back -= dt) < 0) { this.back = 2.5; H.force(10, 20); } } else this.back = 2.5;
  }
  start() { const { G } = this; this.on = true; this.left = this.act.hp; this.tire = { soft: 22, norm: 30, hard: 38 }[G.diff.id] ?? 45; this.back = 3; G.refill(); this.draw(); G.audio.sting(1.3); G.shake(1.4); G.blackout(.8); G.fear.run(G.fear.face('boss', 1.1)); G.haunt.hide(); G.haunt.blind = 0; G.haunt.snap = 5; G.say(this.act.say, 4, 1); setTimeout(() => { if (this.on) G.say('Свети ему в лицо или стреляй. Он сдастся, и лифт поедет!', 4); }, 4200); G.buddy.note('начался бой с боссом, ERROR 201 не пускает к лифту, его бьют фонарём в лицо'); }
  hit() {                                 // свет попал: он исчезает и выходит в другом месте, уже злее
    const { G } = this, H = G.haunt, m = H.m; if (!this.on || !m) return; this.left--; this.tire = { soft: 20, norm: 28, hard: 35 }[G.diff.id] ?? 40; this.draw(); G.audio.scream([m.x, 2, m.z], 1, 1.1, 1.2); G.pop(0xfff0d0, 6, .35); G.shake(.6); G.refill(); H.hide(); H.dropCopies(); H.blind = 0; this.back = 3.5;
    if (this.left > 0) return G.say(['Ещё раз, ещё!', 'Он отступил. Жди его.', 'Больно? Мне тоже было.'][this.left % 3], 2.6);
    this.win();
  }
  win() {
    const { G } = this, H = G.haunt; this.on = false; this.done = true; this.el.style.display = 'none'; H.cool = 40; H.ev = 60; G.alarm = 0; G.audio.sting(.4); G.say('Занавес. Лифт свободен.', 5); G.buddy.talk('Да! Мы его сделали! Бегом в лифт!', 4);
  }
}
