// Режим админа: бег без усталости, патроны без счёта, убить нельзя, и пугает теперь игрок.
const pick = a => a[Math.random() * a.length | 0];
const CRY = ['ERROR 201: Не надо!', 'ERROR 201: Отойди от меня!', 'ERROR 201: Кто тебя сюда пустил?', 'ERROR 201: Я больше не буду!'], DOG = ['Болт: Ты чего орёшь? Я чуть не перезагрузился!', 'Болт: Всё, всё, я ушёл!', 'Болт: Предупреждать надо!'];
export class Admin {
  constructor(G) { this.G = G; this.cd = 0; }
  get on() { return !!this.G.set.admin; }
  // крик игрока: разбегаются все, кто есть на этаже. Возвращает, сколько испугалось
  scare() {
    const { G } = this, { p } = G, A = G.audio, L = G.level, H = G.haunt; if (this.cd > 0 || !G.free) return 0; this.cd = 1.4; let n = 0;
    A.play('roar1', { dry: 1, g: 2, rate: .8, dur: 1.6 }); A.scream(null, 1.1, .6, 1.2); A.slam([p.x, 1, p.z], 1.2); G.shake(1); if (!G.set.flash) G.pop(0xfff0d8, 9, .3); G.fx.fov = 12; setTimeout(() => { G.fx.fov = 0; }, 260);
    const him = H.fright(), at = (x, z, g = 1, r = 1.6) => A.scream([x, 1.7, z], g, r, .9); if (him) n++;
    for (const m of [...G.fear.mobs]) { if (m.type === 'locust') continue; n++; at(m.x, m.z, .9, 1.5); const a = this.far(m.x, m.z); if (!a || !m.rig || ['gap', 'neighbour', 'drowned'].includes(m.type)) { G.fear.kill(m); continue; } m.scare = 5; m.flee = a; m.st = 'roam'; m.goal = null; m.fd = null; m.stun = 0; }
    const b = G.buddy; if (!b.off && b.m) { n++; if (b.evil > 0) b.calm(1); else { const a = this.far(b.pos.x, b.pos.z, 7, 14, 1); if (a) { b.scared = 4; [b.ax, b.az] = a; } b.feel?.('sad', 4); } }
    for (const s of G.folk.souls) { if (s.gone || s.dist() > 40 || !['wait', 'sit', 'stand', 'follow'].includes(s.mode)) continue; n++; const was = s.mode; s.mode = 'cower'; s.v = 0; at(s.x, s.z, .6, 1.8); setTimeout(() => { if (s.mode === 'cower' && !G.folk.lost) s.mode = was; }, 3500); }
    G.say(him ? pick(CRY) : !b.off && b.m ? pick(DOG) : n ? 'Разбежались все.' : 'Пугать некого. Все уже боятся.', 3); return n;
  }
  far(x, z, a = 22, b = 45, see) { const { G } = this, L = G.level, { p } = G; let o = null, bd = 0; for (let k = 0; k < 30; k++) { const s = L.randomSpot(x, z, a, b); if (!s || see && !L.los(x, z, s[0], s[1])) continue; const d = Math.hypot(s[0] - p.x, s[1] - p.z); if (d > bd) { bd = d; o = s; } } return o; }
  tick(dt) { this.cd -= dt; if (!this.on) return; const { p } = this.G; p.st = 1; p.winded = false; p.air = 20; p.slow = Math.max(1, p.slow); this.G.refillAll(); }
}
