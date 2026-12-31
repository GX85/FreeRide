// Глаза игрока: старый телевизор. Держит силу помех: спокойно, рядом ERROR 201, случайный перебой. Картинку рисует последний проход в gfx.js
const rnd = (a, b) => a + Math.random() * (b - a), ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export class Tube {
  constructor(G) { this.G = G; this.sig = 0; this.next = 12; this.t = 9; this.k = null; this.roll = 0; }
  // tear: рвёт строки, roll: уезжает кадр, lost: сигнал пропал
  glitch(k, d) { this.k = k; this.d = d; this.t = 0; const g = { tear: .22, roll: .3, lost: .5 }[k]; this.G.audio.play('static', { dry: 1, g: g * (this.G.set.tv || 0), off: rnd(0, 1.5), dur: d, rate: rnd(.85, 1.15) }); if (k === 'roll') this.G.audio.play('click', { dry: 1, g: .3, rate: .5 }); }
  tick(dt) {
    const { G } = this, u = G.gfx.fin.uniforms, tv = G.set.tv ?? 1, soft = G.set.flash, m = G.haunt.m; u.uTv.value = tv; if (!tv) { u.uSig.value = u.uRoll.value = u.uLost.value = 0; return; }
    const near = m && m.visible !== false && G.haunt.st !== 'away' ? 1 - ss(2.5, 17, Math.hypot(m.x - G.p.x, m.z - G.p.z)) : 0, want = Math.min(1, near * .62 + (G.haunt.hunting ? .12 : 0) + G.p.panic * .16 + (G.fx.hit > 0 ? .3 : 0));
    this.sig += (want - this.sig) * Math.min(1, dt * (want > this.sig ? 2.4 : .8)); this.t += dt;
    if ((this.next -= dt * (1 + near * 3)) < 0 && G.free) { const r = Math.random(); this.next = rnd(9, 24); if (r < .55) this.glitch('tear', rnd(.15, .45)); else if (r < .85 || soft) this.glitch('roll', rnd(.5, .9)); else this.glitch('lost', rnd(.1, .22)); }
    const on = this.k && this.t < this.d, e = on ? Math.sin(Math.min(1, this.t / this.d) * Math.PI) : 0; u.uSig.value = Math.min(soft ? .45 : 1, this.sig * (.8 + .2 * Math.sin(G.stats.t * 3.1)) + (on && this.k === 'tear' ? .75 * e : on && this.k === 'roll' ? .35 * e : 0)) * tv;
    const x = on && this.k === 'roll' ? this.t / this.d : 0; u.uRoll.value = x * x * (3 - 2 * x) * (tv > .5 ? 1 : 0); u.uLost.value = on && this.k === 'lost' && !soft ? .8 * tv : 0;
  }
}
