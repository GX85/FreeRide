// Побочные дела: на каждом этаже деталь Болта и ещё два случайных задания.
import * as THREE from 'three';
import { store } from './story.js';
const pick = (a, r) => a[r() * a.length | 0];
const POOL = [
  { id: 'orbs', t: 'Собрать потерянные огоньки', n: 5, orbs: 5 },
  { id: 'race', t: 'Добежать до синего огня, пока он горит', n: 1, race: 45 },
  { id: 'hide', t: 'Отсидеться в укрытии', n: 12, u: 'с', tick: (s, dt, G) => G.p.hide ? dt : 0 },
  { id: 'throw', t: 'Кинуть вещи, чтобы отвлечь', n: 3 },
  { id: 'use', t: 'Потрогать вещи вокруг', n: 6 },
  { id: 'items', t: 'Подобрать припасы или записки', n: 5 },
  { id: 'dark', t: 'Идти без фонаря', n: 40, u: 'с', tick: (s, dt, G) => !G.gfx.spot.userData.on && G.speed > .5 ? dt : 0 },
  { id: 'quiet', t: 'Идти пригнувшись', n: 30, u: 'м', tick: (s, dt, G) => G.p.crouch ? G.speed * dt : 0 },
  { id: 'walk', t: 'Разведать уровень пешком', n: 250, u: 'м', tick: (s, dt, G) => G.p.hide ? 0 : G.speed * dt },
  { id: 'talk', t: 'Поболтать с Болтом', n: 2 },
];
const PRIZE = [['tape', 'кассета'], ['bat', 'батарейка'], ['heal', 'бинт']];
const orbGeo = new THREE.IcosahedronGeometry(.11, 2), partGeo = new THREE.TorusGeometry(.15, .05, 10, 24);
const glow = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) });
const MAT = { orbs: glow([2.4, 1.5, .4]), race: glow([.4, 1.2, 3]), part: glow([.5, 2.2, 1.5]) };
export const parts = () => store.get().bolt?.parts || [];

export class Side {
  constructor(G, el) { this.G = G; this.el = el; this.list = []; this.marks = []; }
  build(world, L) {
    this.root = world.root; this.marks = []; this.held = null; this.dirty = 1; this.t = 0;
    const n = L.def.n; let sd = (n * 7919 + this.G.seed) >>> 0; const r = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
    this.f = L.field(L.start.gx, L.start.gz, null, 30000); this.L = L;
    const solo = this.G.set.solo, pool = POOL.filter(q => !solo || q.id !== 'talk'), a = []; while (a.length < 2) a.push(pool.splice(pool.indexOf(pick(pool, r)), 1)[0]);
    if (!solo && !parts().includes(n)) a.unshift({ id: 'part', t: 'Найти деталь для Болта', n: 1 });
    this.list = a.map(q => ({ ...q, k: 0 }));
    for (const s of this.list) {
      if (s.id === 'orbs') for (let i = 0; i < s.orbs; i++) this.put(s, orbGeo, 10, 70);
      if (s.id === 'part') this.put(s, partGeo, 25, 90);
      if (s.id === 'race') this.put(s, orbGeo, 25, 50, 1.8);
      if (['orbs', 'part', 'race'].includes(s.id)) { s.n = this.marks.filter(m => m.s === s).length; if (!s.n) s.skip = 1; }
    }
    this.list = this.list.filter(s => !s.skip); this.draw();
  }
  put(s, geo, a, b, sc = 1) {
    const { L } = this, q = L.start;
    for (let k = 0; k < 40; k++) {
      const o = L.randomSpot(q.gx, q.gz, a, b + k * 2); if (!o) continue; const i = L.nearWalk(o[0], o[1]); if (i < 0 || this.f[i] < 0 || L.floorAt(o[0], o[1]) < -.3) continue;
      const m = new THREE.Mesh(geo, MAT[s.id]); m.scale.setScalar(sc); m.position.set(o[0], L.floorAt(o[0], o[1]) + 1.05, o[1]); this.root.add(m); this.marks.push({ s, x: o[0], z: o[1], y: m.position.y, m }); return;
    }
  }
  on(id, k = 1) { const s = this.list.find(q => q.id === id && !q.ok); if (s) this.add(s, k); }
  add(s, k) { const a = Math.floor(s.k); s.k = Math.min(s.n, s.k + k); if (Math.floor(s.k) !== a) this.dirty = 1; if (s.k >= s.n - 1e-6) this.win(s); }
  win(s) {
    if (s.ok) return; s.ok = 1; this.dirty = 1; const { G } = this; G.audio.beep(1200, .09, .12); setTimeout(() => G.audio.beep(1800, .16, .12), 110);
    const b = store.get().bolt || {}; if (s.id === 'part') { store.set({ bolt: { ...b, parts: [...(b.parts || []), G.mapN], done: (b.done || 0) + 1 } }); return G.buddy.grown(); }
    store.set({ bolt: { ...b, done: (b.done || 0) + 1 } }); const p = PRIZE.filter(q => q[0] !== 'tape' || G.diff.tapes)[Math.random() * (G.diff.tapes ? 3 : 2) | 0]; G.give(p[0]); G.say(`Побочка закрыта. Награда: ${p[1]}.`, 3);
  }
  tick(dt) {
    const { G } = this, p = G.p; if (G.state !== 'play') return; this.t += dt;
    for (const s of this.list) { if (s.ok) continue; if (s.tick) { const k = s.tick(s, dt, G); if (k) this.add(s, k); } if (s.race && s.left === undefined && G.speed > .5) s.left = s.race; if (s.left > 0) { s.left -= dt; this.dirty ||= Math.ceil(s.left) !== s.shown; if (s.left <= 0) { s.left = undefined; s.race += 20; this.dirty = 1; G.say('Синий огонь мигнул и загорелся снова.', 2.5); } } }
    if (!!this.held && !G.toys.held) this.on('throw'); this.held = G.toys.held;
    for (const m of this.marks) { if (m.got) continue; m.m.position.y = m.y + Math.sin(this.t * 2 + m.x) * .09; m.m.rotation.y += dt * 1.6; if (!p.hide && Math.hypot(m.x - p.x, m.z - p.z) < 1.15) { m.got = 1; m.m.removeFromParent(); G.audio.beep(1500, .08, .1); this.add(m.s, 1); } }
    if (this.dirty) this.draw();
  }
  draw() {
    this.dirty = 0; this.el.textContent = ''; if (this.G.sheets?.left.length) { const e = document.createElement('div'); e.className = 'pg'; e.textContent = this.G.sheets.hint(); this.el.append(e); } for (const s of this.list) { const e = document.createElement('div'); if (s.ok) e.className = 'ok'; if (s.left > 0) s.shown = Math.ceil(s.left); e.textContent = `${s.ok ? '✓ ' : ''}${s.t}${s.ok ? '' : s.left > 0 ? `: ${s.shown} с` : s.n > 1 ? `: ${Math.floor(s.k)} из ${s.n}${s.u ? ' ' + s.u : ''}` : ''}`; this.el.append(e); }
  }
}
