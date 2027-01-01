// Живое лицо: моргание, взгляд, страх, речь. И поза: вес с ноги на ногу, жесты, руки не висят плетьми.
const cl = (x, a, b) => Math.min(b, Math.max(a, x)), rnd = (a, b) => a + Math.random() * (b - a);
// спокойное лицо: в сетке уже зашит испуг, здесь он снимается
const MOOD = {
  calm: { inner: -.5, sad: -.35, wide: -.25, press: .1 }, worry: { inner: .1, sad: -.05, frown: .25 }, fear: { inner: .45, wide: .9, sad: .1, ee: .35, open: .1, nose: .2 },
  panic: { inner: .6, wide: 1.1, open: .45, ee: .6, nose: .5 }, cry: { inner: .8, sad: .5, slit: .6, press: .2, frown: .2 }, glad: { inner: -.5, sad: -.6, smile: .5, slit: .25 }, think: { inner: -.5, sad: -.2, frown: .45, slit: .2, press: .3 }, fake: { inner: -.9, sad: -.7, wide: .5, smile: 1.05 },
};
export class Face {
  constructor(o) { this.o = o; this.v = {}; this.mood = 'calm'; this.bl = rnd(1, 4); this.b = 0; this.gx = this.gy = 0; this.sx = this.sy = 0; this.st = 0; this.m = this.w = 0; this.t = rnd(0, 50); }
  // yaw, pitch: куда смотреть относительно головы; env: громкость голоса 0..1, hi: звонкость 0..1
  tick(dt, { yaw = 0, pitch = 0, env = 0, hi = 0, stare = 0 } = {}) {
    const { o } = this, F = o.face; if (!F) return; this.t += dt; const M = MOOD[this.mood] || MOOD.calm, e = 1 - Math.exp(-dt * 5), N = o.names, fear = this.mood === 'fear' || this.mood === 'panic';
    // глаза скачут, а не плывут: цель меняется рывком
    if (!stare && (this.st -= dt) < 0) { this.st = rnd(fear ? .25 : .6, fear ? 1.1 : 2.8); const k = Math.random() < (fear ? .45 : .22); this.sx = k ? rnd(-.34, .34) : rnd(-.035, .035); this.sy = k ? rnd(-.12, .16) : rnd(-.02, .02); if (k && Math.random() < .4) this.bl = 0; } if (stare) this.sx = this.sy = 0;
    const q = 1 - Math.exp(-dt * 38); this.gx += (cl(yaw + this.sx, -.55, .55) - this.gx) * q; this.gy += (cl(pitch + this.sy, -.36, .36) - this.gy) * q;
    for (const s of ['eyeL', 'eyeR']) o.j[s].rotation.set(this.gy, this.gx + (s === 'eyeL' ? -.018 : .018), 0);
    if (!stare && (this.bl -= dt) < 0) { this.b = 1; this.bl = Math.random() < .15 ? .22 : rnd(fear ? 1 : 2.2, fear ? 3 : 5.6); } this.b = Math.max(0, this.b - dt * 5.5);
    const lid = this.b > .62 ? (1 - this.b) / .38 : this.b / .62, down = Math.max(0, this.gy) * .75; this.m += (env - this.m) * (1 - Math.exp(-dt * 22)); this.w += (hi - this.w) * (1 - Math.exp(-dt * 14));
    const talk = { open: this.m * .5, oo: this.m * (1 - this.w) * .55, ee: this.m * this.w * .5, brow: Math.max(0, this.m - .5) * .5, press: -this.m * .3 };
    for (let i = 0; i < N.length; i++) { const n = N[i]; if (n[0] === 'b' && n[1] === 'l') { F[i] = Math.max(lid, down + (M.slit || 0) * .1); continue; } const v = this.v[n] = (this.v[n] || 0) + ((M[n] || 0) - (this.v[n] || 0)) * e; F[i] = v * (n === 'wide' ? 1 - lid : 1) + (talk[n] || 0) + (n === 'inner' || n === 'brow' ? Math.sin(this.t * .7) * .05 : 0); }
  }
}
// Тело поверх походки. st: стоит и слушает, talk 0..1 говорит, fear 0..1 боится
const REST = [
  null,                                                                                                // руки вдоль тела
  { armL: [-.34, 0, .06], foreL: [-1.3, 0, -1.2], armR: [-.52, 0, -.06], foreR: [-1.22, 0, 1.15] },   // обнял себя
  { armR: [-.3, 0, -.04], foreR: [-1.1, 0, 1.25] },                                                    // держит локоть
  { armR: [-.92, 0, .02], foreR: [-2.3, 0, .5] },                                                   // рука у шеи
];
export class Body {
  constructor(o) { this.o = o; this.r = 0; this.rt = rnd(3, 8); this.k = [0, 0, 0, 0]; this.w = rnd(-1, 1); this.wt = this.w; this.wn = rnd(2, 5); this.g = 0; this.ga = [0, 0]; this.gt = 0; this.gv = [0, 0, 0, 0]; this.t = rnd(0, 20); }
  tick(dt, { k = 0, talk = 0, fear = 0, on = 1, rest } = {}) {
    const j = this.o.j, e = 1 - Math.exp(-dt * 3.2), idle = on * (1 - Math.min(1, k * 4)); this.t += dt;
    if ((this.wn -= dt) < 0) { this.wn = rnd(3, 7); this.wt = this.wt > 0 ? -rnd(.5, 1) : rnd(.5, 1); } this.w += (this.wt - this.w) * (1 - Math.exp(-dt * 1.6));
    const w = this.w * idle, n = w > 0 ? 'L' : 'R', m = w > 0 ? 'R' : 'L', a = Math.abs(w), s = w > 0 ? 1 : -1;   // опорная нога прямая, вторая чуть согнута
    j.hips.position.x = w * .028; j.hips.rotation.z += w * .045; j.legL.rotation.z -= w * .045 + .05 * idle; j.legR.rotation.z -= w * .045 - .05 * idle; j['leg' + m].rotation.x -= a * .13; j['shin' + m].rotation.x += a * .2; j['leg' + m].rotation.y += -s * a * .16; j.spine.rotation.z -= w * .05; j.chest.rotation.z -= w * .012; j.chest.rotation.y += Math.sin(this.t * .43) * .05 * idle; void n;
    if ((this.rt -= dt) < 0) { this.rt = rnd(6, 14); this.r = Math.random() * REST.length | 0; } const r = rest ?? (fear > .5 ? 1 : this.r), G = cl(talk * 1.6, 0, 1); this.g += ((talk > .02 ? 1 : 0) - this.g) * (1 - Math.exp(-dt * 2.4));
    REST.forEach((p, i) => { if (!p) return; const q = this.k[i] += ((i === r ? idle * (1 - this.g * .92) : 0) - this.k[i]) * e; if (q < .005) return; for (const b in p) { const R = j[b].rotation; R.x += (p[b][0] - R.x) * q; R.y += (p[b][1] - R.y) * q; R.z += (p[b][2] - R.z) * q; } });
    // жесты: рука поднимается на ударных слогах и ходит кистью
    if (this.g > .02) { if ((this.gt -= dt) < 0) { this.gt = rnd(.5, 1.3); this.ga = [rnd(.15, 1), Math.random() < .45 ? rnd(.2, .8) : 0, rnd(-.4, .5), rnd(-.3, .5)]; } const V = this.gv; for (let i = 0; i < 4; i++) V[i] += ((this.ga[i] || 0) * this.g * idle - V[i]) * (1 - Math.exp(-dt * 6)); const b = G * .1; j.armR.rotation.x -= V[0] * .55 + b; j.foreR.rotation.x -= V[0] * 1.05 + b; j.foreR.rotation.z += V[0] * .4; j.handR.rotation.set(-V[0] * .3 + b, V[2], 0); j.armL.rotation.x -= V[1] * .5; j.foreL.rotation.x -= V[1] * 1.0; j.foreL.rotation.z -= V[1] * .35; j.handL.rotation.set(-V[1] * .25, V[3], 0); j.head.rotation.x += G * .05 * Math.sin(this.t * 7); } else { j.handR.rotation.set(0, 0, 0); j.handL.rotation.set(0, 0, 0); }
    if (fear > 0) { const q = Math.sin(this.t * 34) * .006 * fear; j.chest.rotation.x += .1 * fear + q; j.neck.rotation.x -= .08 * fear; j.armL.rotation.z += q * 2; j.armR.rotation.z -= q * 2; }
  }
}
