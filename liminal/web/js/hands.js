// Рук нет: прибор и пистолет парят перед камерой. Движение на пружинах: вес, отдача, рывок при повороте.
import * as THREE from 'three';
import { propMesh } from './assets.js';
const held = (g, k) => g.traverse(m => { if (m.isMesh) { m.castShadow = false; if (m.material.isMeshStandardMaterial) m.material.userData.held = k; } });
const NEAR = .55;                       // тот же вид, но вдвое ближе к глазу: не протыкает стены
export const POSE = {
  meter: { s: 1.1, k: .62, at: [-.2, -.235, -.46], rot: [-.28, .3, .05] },
  gun: { s: 2.05, k: .62, at: [.2, -.262, -.4], rot: [.05, .1, -.03] },
};
export function makeHands(lcdT) {
  const out = {};
  for (const [k, prop] of [['meter', 'retro_multimeter'], ['gun', 'service_pistol']]) {
    const P = POSE[k], m = new THREE.Group(), b = propMesh(prop); held(b, k === 'gun' ? 2 : 1); b.scale.setScalar(P.s); m.add(b); m.position.set(...P.at); m.rotation.set(...P.rot); m.scale.setScalar(P.k * NEAR); m.userData.P = P; out[k] = m;
    if (k === 'gun') b.rotation.y = Math.PI / 2; else { const scr = new THREE.Mesh(new THREE.PlaneGeometry(.112 * P.s, .055 * P.s), new THREE.MeshBasicMaterial({ map: lcdT, color: 0xb8b8b8 })); scr.position.set(0, .185 * P.s, .0302 * P.s); m.add(scr); }
  }
  return out;
}
const spring = (s, to, k, c, dt) => { s.v += ((to - s.x) * k - s.v * c) * dt; s.x += s.v * dt; return s.x; };
export class Float {                      // одна пружина на каждое движение
  constructor() { this.s = {}; for (const n of ['yaw', 'pit', 'side', 'run', 'kick', 'twist', 'up', 'show']) this.s[n] = { x: 0, v: 0 }; this.s.show.x = 1; this.t = 0; }
  kick(k = 1) { const { s } = this; s.kick.v += 17 * k; s.up.v += 26 * k; s.twist.v += (Math.random() - .5) * 26 * k; }
  bump(k = 1) { this.s.up.v -= 5 * k; this.s.twist.v += 3 * k; }      // взял, открыл, приземлился
  update(m, dt, o) {
    const { s } = this, P = m.userData.P, n = Math.min(4, Math.max(1, Math.ceil(dt * 120))), h = Math.min(dt, .05) / n; this.t += dt; const t = this.t;
    for (let i = 0; i < n; i++) { spring(s.yaw, o.dx, 150, 15, h); spring(s.pit, o.dy, 150, 15, h); spring(s.side, o.side, 70, 11, h); spring(s.run, o.run, 60, 13, h); spring(s.kick, 0, 260, 19, h); spring(s.up, 0, 210, 17, h); spring(s.twist, 0, 190, 15, h); spring(s.show, o.hide ? 1 : 0, 85, 14, h); }
    const a = o.calm ? .35 : 1, e = P.at[0] < 0 ? -1 : 1, b = o.bob * a, w = Math.sin(o.ph), w2 = Math.abs(Math.cos(o.ph)), r = s.run.x;
    m.position.set(P.at[0] * o.fit + s.yaw.x * .09 + s.side.x * -.016 + w * .013 * b - e * r * .035, P.at[1] + s.pit.x * .08 - w2 * .017 * b + Math.sin(t * 1.25 + e) * .0045 * a - r * .045 + s.up.x * .008 - s.show.x * .4, P.at[2] + s.kick.x * .055 + Math.sin(t * .9) * .002 * a);
    m.position.multiplyScalar(NEAR); m.rotation.set(P.rot[0] + s.pit.x * .55 + s.up.x * .085 - r * .32 - s.show.x * .9 + w2 * .02 * b, P.rot[1] + s.yaw.x * .7 + e * r * .42 + Math.sin(t * .7 + e) * .012 * a, P.rot[2] + s.yaw.x * .5 - s.side.x * .05 + s.twist.x * .03 + w * .03 * b + e * r * .12); m.visible = s.show.x < .97;
  }
}
