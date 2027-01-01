// Вырванная страница дневника на уровне: одна на каждом, и каждую надо взять по-своему.
import * as THREE from 'three';
import { patch } from './gfx.js';
import { texture } from './env.js';
import { propMesh, getProp } from './assets.js';
import { wallSpot } from './haunt.js';
import { PAGE, KINDS, kindOf } from './pages.js';
import { person, getPerson } from './people.js';
import { lang } from './i18n.js';
const RELIC = [['painted_wooden_chair_01', 'wooden_bucket_01'], ['rubber_boots', 'vintage_crutches_01'], ['standing_picture_frame_01', 'tea_set_01']];   // у каждого уровня свой набор чужих вещей
export const sheetProps = n => ['cardboard_box_01', 'russian_food_cans_01', 'trashbag', 'vintage_suitcase', ...RELIC[n % RELIC.length]];
const rnd = (a, b) => a + Math.random() * (b - a), TALL = .34;
let paper; const load = () => paper ||= texture('tex/page.webp').then(t => { t.colorSpace = THREE.SRGBColorSpace; return t; });
// лист: чуть загнут, строки написаны от руки
function geo(half = 0) { const g = new THREE.PlaneGeometry(.25, TALL, 8, 12), p = g.attributes.position; if (half) { const u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const v = (u.getY(i) + (half > 0 ? 1 : 0)) / 2 + (Math.abs(u.getY(i) - (half > 0 ? 0 : 1)) < .01 ? Math.sin(u.getX(i) * 23) * .03 : 0); u.setY(i, v); p.setY(i, (v - (half > 0 ? .75 : .25)) * TALL); } } for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.max(0, x + y * .6 - .1) ** 2 * 2.4 + Math.max(0, -x - y - .16) ** 2 * 3 + .004); } g.computeVertexNormals(); return g; }
function ink(img, n) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 512; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 384, 512); g.strokeStyle = 'rgba(70,95,140,.28)'; for (let y = 84; y < 500; y += 30) { g.beginPath(); g.moveTo(0, y); g.lineTo(384, y); g.stroke(); } g.strokeStyle = 'rgba(160,40,30,.4)'; g.beginPath(); g.moveTo(44, 0); g.lineTo(44, 512); g.stroke();
  const q = PAGE[n], en = lang === 'en'; g.fillStyle = '#1b2238'; g.font = '600 30px "TLT Hand",cursive'; g.fillText(en ? q[2] : q[0], 54, 60); g.font = '25px "TLT Hand",cursive'; let x = 54, y = 108; for (const w of (en ? q[3] : q[1]).split(' ')) { const W = g.measureText(w + ' ').width; if (x + W > 372) { x = 54; y += 30; if (y > 500) break; } g.fillText(w, x, y + Math.sin(x) * 1.2); x += W; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// зарубки на стене: попытки по пять штук
function tally(n) { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.lineCap = 'round'; g.strokeStyle = 'rgba(14,11,9,.9)'; for (let i = 0, X = 20, Y = 24; i < n; i++) { const k = i % 5; g.lineWidth = rnd(2.4, 4.2); g.beginPath(); if (k < 4) { g.moveTo(X + k * 10 + rnd(-2, 2), Y + rnd(-3, 3)); g.lineTo(X + k * 10 + rnd(-2, 2), Y + 44 + rnd(-3, 3)); } else { g.moveTo(X - 7, Y + 36); g.lineTo(X + 38, Y + 8); X += 62; if (X > 470) { X = 20; Y += 62; } } g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
// исписанные клочки: четыре разных на одной картинке
function scraps(img) { const c = document.createElement('canvas'); c.width = 512; c.height = 704; const g = c.getContext('2d'); for (let i = 0; i < 4; i++) { const X = i % 2 * 256, Y = (i >> 1) * 352; g.save(); g.beginPath(); g.rect(X, Y, 256, 352); g.clip(); g.drawImage(img, i * 90, i * 60, 500, 690, X, Y, 256, 352); g.strokeStyle = i === 2 ? 'rgba(120,20,12,.85)' : 'rgba(24,28,46,.8)'; g.lineWidth = 1.8; if (i === 2) for (let k = 0; k < 60; k++) { g.beginPath(); g.ellipse(X + 128 + rnd(-6, 6), Y + 170 + rnd(-6, 6), rnd(30, 74), rnd(40, 96), rnd(0, 3), 0, 6.3); g.stroke(); } else for (let y = Y + 44; y < Y + 320; y += 21 + i * 3) { g.beginPath(); let x = X + 24; g.moveTo(x, y); const e = X + rnd(170, 236); while (x < e) { x += rnd(3, 8); g.lineTo(x, y + rnd(-6, 5)); if (Math.random() < .16) { x += 8; g.moveTo(x, y); } } g.stroke(); } g.restore(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
export class Sheets {
  constructor(G) { this.G = G; this.list = []; load(); }
  get left() { return this.list.filter(s => !s.got); }
  build(world, L) {
    const { G } = this, n = L.def.n; this.L = L; this.list = []; this.him = null; this.n = n; this.t = 0; this.root = world.root; this.tl = this.nt = null; if (!(n >= 0 && n < PAGE.length) || L.def.lim || L.def.core || G.beast?.on) return; if ((G.diary || []).includes(n)) return this.relics(G.gfx.q.lite);
    this.kind = kindOf(n); this.f = L.field(L.start.gx, L.start.gz, null, 30000); const two = this.kind === 4;
    const mat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .86, side: 2, emissive: this.kind === 5 ? 0x7fd8b0 : 0xffffff, emissiveIntensity: this.kind === 5 ? .9 : .05 }), { macro: 0, nocau: 1 }); this.mat = mat; load().then(t => document.fonts.load('25px "TLT Hand"').catch(() => {}).then(() => { mat.map = mat.emissiveMap = ink(t.image, n); mat.needsUpdate = true; }));
    for (let i = 0; i < (two ? 2 : 1); i++) this.put(mat, two ? i ? -1 : 1 : 0, i);
    this.relics(G.gfx.q.lite);
  }
  ok(x, z) { const i = this.L.nearWalk(x, z); return i >= 0 && this.f[i] >= 0 && this.L.floorAt(x, z) > -.3; }
  spot(lo, hi) { const { L } = this, a = L.start; for (let k = 0; k < 40; k++) { const o = L.randomSpot(a.gx, a.gz, lo, hi + k * 2); if (o && this.ok(...o) && !L.hit(o[0], o[1], .5)) return o; } return null; }
  put(mat, half, i) {
    const { L } = this, a = L.start; let w = null; for (let k = 0; k < 14 && !w; k++) { const q = wallSpot(L, a.gx, a.gz, 16 + i * 14, 62 + k * 5 + i * 20, 10); if (q && this.ok(q.x - q.dx * 1.1, q.z - q.dz * 1.1) && !L.hit(q.x - q.dx * 1.1, q.z - q.dz * 1.1, .6) && (!i || Math.hypot(q.x - this.list[0].x, q.z - this.list[0].z) > 14)) w = q; }
    const o = w ? [w.x - w.dx * .95, w.z - w.dz * .95] : this.spot(16, 70); if (!o) return; const y = L.floorAt(...o), m = new THREE.Mesh(geo(half), mat), g = new THREE.Group(); m.castShadow = m.receiveShadow = true; m.rotation.x = -Math.PI / 2; g.add(m); g.position.set(o[0], y + .012, o[1]); g.rotation.y = rnd(0, 6.28); this.root.add(g);
    const s = { x: o[0], z: o[1], y: y + .012, g, m, w, cry: rnd(1, 4) }; this.list.push(s); if (w) this.camp(s, i);
  }
  // стоянка прошлой попытки: картонка, подушка, консервы, зарубки на стене
  camp(s, i) {
    const { w, L } = { w: s.w, L: this.L }, sx = -w.dz, sz = w.dx, y = L.floorAt(s.x, s.z), yaw = Math.atan2(-w.dx, -w.dz), at = (along, out, h = 0) => [w.x - w.dx * out + sx * along, y + h, w.z - w.dz * out + sz * along], free = (a, o, r) => { const p = at(a, o); return !L.hit(p[0], p[2], r) && Math.abs(L.floorAt(p[0], p[2]) - y) < .03; };
    const prop = (n, a, o, r, k = 1, tip = 0) => { if (!getProp(n) || !free(a, o, .18)) return; const m = propMesh(n), b = getProp(n).box; m.scale.setScalar(k); m.position.set(...at(a, o, tip ? -b.min.x * k : -b.min.y * k)); m.rotation.set(0, yaw + r, tip); m.traverse(q => { if (!q.isMesh) return; q.castShadow = q.receiveShadow = true; }); this.root.add(m); return m; };
    this.at = at; this.prop = prop; if (s.relic) return this.scene(s, i, yaw, y);
    if (free(-.1, .55, .3)) { const mat = Sheets.card ||= patch(new THREE.MeshStandardMaterial({ color: 0x7c6242, roughness: .95 }), { macro: 0, nocau: 1 }), c = new THREE.Mesh(new THREE.BoxGeometry(1.5, .012, .72), mat); c.position.set(...at(-.2, .5, .008)); c.rotation.y = yaw + .05; c.receiveShadow = c.castShadow = true; this.root.add(c); }
    prop('trashbag', -1.2, .36, .4, .62); prop('russian_food_cans_01', .85, .34, 1.1); prop(i ? 'cardboard_box_01' : 'vintage_suitcase', 1.5, .32, .25);
    const k = 40 + this.n * 3 % 61, t = new THREE.Mesh(new THREE.PlaneGeometry(1.25, .625), patch(new THREE.MeshStandardMaterial({ map: tally(Math.min(k, 105)), transparent: true, depthWrite: false, roughness: .9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -6 }), { macro: 0, nocau: 1 })); t.position.set(w.x - w.dx * .016, y + 1.02, w.z - w.dz * .016); t.rotation.y = yaw; t.renderOrder = 2; t.receiveShadow = true; this.root.add(t);
    if (this.kind === 3 && getPerson('mannequin')) {    // он сидит у стены и держит лист двумя руками
      const o = person(getPerson('mannequin')), j = o.j; o.root.position.set(...at(-.15, .3)); o.root.rotation.y = yaw; j.hips.position.y = .17; j.hips.rotation.x = -.18; for (const [n, a] of [['L', 1], ['R', -1]]) { j['leg' + n].rotation.set(-1.95, 0, a * -.05); j['shin' + n].rotation.set(2.2, 0, 0); j['arm' + n].rotation.set(-.95, 0, a * -.02); j['fore' + n].rotation.set(-.75, 0, a * -.5); } j.spine.rotation.x = .2; j.chest.rotation.x = .2; j.neck.rotation.x = .25; j.head.rotation.x = .3; this.root.add(o.root); o.root.updateMatrixWorld(true); this.him = { o, st: 'sit', t: 0 };
      const a = j.handL.getWorldPosition(new THREE.Vector3()).add(j.handR.getWorldPosition(new THREE.Vector3())).multiplyScalar(.5); s.g.position.set(a.x - w.dx * .07, a.y - .02, a.z - w.dz * .07); s.g.rotation.y = yaw; s.m.rotation.x = -.85; s.held = 1;
    }
  }
  // места, где кто-то долго ждал: ни страницы, ни дела, просто чужая жизнь у стены
  relics(lite) {
    const { L } = this, a = L.start, got = this.list.map(s => [s.x, s.z]), N = lite ? 4 : 8, far = Math.max(L.W, L.H) * .32; for (let k = 0, i = 0; k < N * 4 && i < N; k++) { const q = wallSpot(L, a.gx, a.gz, 9, k < 3 ? 34 : far, 8); if (!q || got.some(p => Math.hypot(p[0] - q.x, p[1] - q.z) < 11)) continue; const x = q.x - q.dx * .8, z = q.z - q.dz * .8; if (L.hit(x, z, .45)) continue; got.push([q.x, q.z]); this.camp({ relic: 1, w: q, x, z }, i++); }
  }
  scene(s, i, yaw, y) {
    const { at, prop } = this, w = s.w, set = RELIC[this.n % RELIC.length], k = (i + this.n) % 4, wall = (t, a, h, W, H, rot = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), t); m.position.set(...at(a, .016, h)); m.rotation.set(0, yaw, rot, 'YXZ'); m.renderOrder = 2; m.receiveShadow = true; this.root.add(m); return m; };
    const line = this.tl ||= patch(new THREE.MeshStandardMaterial({ map: tally(60), transparent: true, depthWrite: false, roughness: .9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -6 }), { macro: 0, nocau: 1 }), note = this.nt ||= (() => { const m = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, side: 2 }), { macro: 0, nocau: 1 }); load().then(t => { m.map = scraps(t.image); m.needsUpdate = true; }); return m; })();
    const pin = (a, h) => { const m = wall(note, a, h, .2, .27, rnd(-.16, .16)), u = m.geometry.attributes.uv, c = Math.random() * 4 | 0; for (let q = 0; q < 4; q++) u.setXY(q, (u.getX(q) + c % 2) / 2, (u.getY(q) + (c >> 1)) / 2); };
    if (k === 0) { prop(set[0], 0, .42, Math.PI + rnd(-.2, .2)); prop('russian_food_cans_01', .7, .3, rnd(0, 6)); wall(line, .1, 1.25, 1.1, .55); }                // сидел лицом к стене и считал
    else if (k === 1) { for (let q = 0; q < 9; q++) pin(rnd(-.66, .66), rnd(.9, 1.9)); prop('cardboard_box_01', -.8, .34, rnd(-.3, .3)); prop(set[1], .75, .32, rnd(-.5, .5)); }   // записывал всё, что видел
    else if (k === 2) { prop('vintage_suitcase', -.35, .34, rnd(-.2, .2)); prop(set[0], .8, .36, rnd(-.4, .4)); prop(set[1], 1.35, .3, rnd(-.4, .4)); pin(.1, 1.5); pin(.42, 1.42); }   // собрался домой
    else { prop('trashbag', -.9, .36, rnd(0, 6), .8); prop('russian_food_cans_01', -.2, .28, rnd(0, 6)); prop('russian_food_cans_01', .15, .36, rnd(0, 6)); prop(set[1], .8, .34, rnd(-.4, .4)); wall(line, .2, .72, .9, .45, -.05); }   // жил тут месяц
  }
  hint() { const q = KINDS[this.kind]; return lang === 'en' ? `Diary page: ${q[1]}` : `Страница дневника: ${q[0]}`; }
  seen(x, y, z) { const c = this.G.gfx.cam, v = Sheets.v ||= new THREE.Vector3(); v.set(x, y, z).project(c); return v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1; }
  near(p) {
    for (const s of this.left) { if (!s.g.visible || s.fly) continue; const d = Math.hypot(s.x - p.x, s.z - p.z); if (d > 1.5) continue; return { t: 'Взять страницу', f: () => this.take(s) }; } return null;
  }
  take(s) {
    const { G } = this, A = G.audio; s.got = 1; s.g.removeFromParent(); A.play('page1', { dry: 1, g: 1.3 }); if (this.him) { const h = this.him; h.st = 'look'; h.t = 0; A.creak?.([s.x, .6, s.z], 1, .4); }
    if (this.left.length) return G.say('Половина есть. Вторая где-то ещё.', 3.5);
    if (this.kind === 2) setTimeout(() => { A.slam([s.x, 2, s.z], .5); G.fear.noise(s.x, s.z, 70); }, G.net.on ? 300 : 900); G.gotSheet(this.n, this.kind);
  }
  tick(dt) {
    const { G } = this, p = G.p; if (!this.list.length) return; this.t += dt; const h = this.him;
    if (h && h.st === 'look') { h.t += dt; const r = h.o.root, a = Math.atan2(p.x - r.position.x, p.z - r.position.z) - r.rotation.y, q = Math.atan2(Math.sin(a), Math.cos(a)), e = 1 - Math.exp(-dt * 5); h.o.j.neck.rotation.y += (Math.max(-1.2, Math.min(1.2, q)) * .5 - h.o.j.neck.rotation.y) * e; h.o.j.neck.rotation.x += (-.25 - h.o.j.neck.rotation.x) * e; h.o.j.head.rotation.x += (-.35 - h.o.j.head.rotation.x) * e; if (h.t > 1.2 && (Math.hypot(r.position.x - p.x, r.position.z - p.z) > 22 || !this.seen(r.position.x, r.position.y + .6, r.position.z))) { h.st = 'gone'; r.removeFromParent(); G.audio.play('scratch', { at: [r.position.x, .5, r.position.z], g: .8, dur: .8 }); } }
    for (const s of this.left) {
      const d = Math.hypot(s.x - p.x, s.z - p.z); if (this.kind === 5) s.g.visible = !G.gfx.spot.userData.on || G.L?.def?.gen === 'dream';
      if ((s.cry -= dt) < 0) { s.cry = rnd(3.5, 7); if (d < 15 && s.g.visible) G.audio.play('page2', { at: [s.x, .3, s.z], g: .9, rate: rnd(.9, 1.1) }); }
      if (this.kind === 1 && !s.fly && d < 4.6 && !p.crouch && G.speed > 1.1 && (s.tries = s.tries || 0) < 4) { let o = null; for (let k = 0; k < 20 && !o; k++) { const q = this.L.randomSpot(s.x, s.z, 7, 15); if (q && this.ok(...q) && Math.hypot(q[0] - p.x, q[1] - p.z) > d + 3) o = q; } if (o) { s.tries++; s.fly = { a: s.g.position.clone(), b: new THREE.Vector3(o[0], this.L.floorAt(...o) + .012, o[1]), t: 0 }; G.audio.play('page1', { at: [s.x, .5, s.z], g: 1.2 }); G.audio.play('whoosh', { at: [s.x, .5, s.z], g: .4, rate: 1.5 }); if (s.tries === 1) G.say('Страницу сдуло. К ней надо подкрасться.', 3.5); } }
      if (s.fly) { const f = s.fly; f.t += dt / 1.7; const k = Math.min(1, f.t), e = k * k * (3 - 2 * k); s.g.position.lerpVectors(f.a, f.b, e); s.g.position.y += Math.sin(k * Math.PI) * 1.1 + Math.sin(k * 16) * .09 * (1 - k); s.g.rotation.set(Math.sin(k * 11) * .9 * (1 - k), s.g.rotation.y + dt * 5 * (1 - k), Math.sin(k * 8.5) * .8 * (1 - k)); s.x = s.g.position.x; s.z = s.g.position.z; if (k >= 1) { s.fly = null; s.g.rotation.x = s.g.rotation.z = 0; } }
      else if (!s.held) { const w = Math.max(0, Math.sin(this.t * 1.3 + s.x) - .7) * .35; s.m.rotation.x = -Math.PI / 2 + w; }
    }
  }
  dispose() { this.list = []; }
}
