// Режим «Дримкор»: десять красивых мест без погонь. Описания, задания, предметы и чуть-чуть странного.
import * as THREE from 'three';
import { patch, U } from './gfx.js';
import { Mesher } from './models.js';
import { eyeMat } from './eye.js';
export const CORE_Q = [
  { t: 'Собрать звёзды', kind: 'bring', n: 5, item: '#star', verb: 'Взять звезду', what: 'Звёзды', to: 'vintage_suitcase', put: 'Сложить в чемодан', end: 'Небо стало чуть ниже.' },
  { t: 'Разнести письма', kind: 'bring', n: 5, item: 'clipboard', sc: 1.2, verb: 'Взять письмо', what: 'Письма', to: 'painted_wooden_nightstand', put: 'Сложить письма', end: 'Все письма были тебе. От тебя.' },
  { t: 'Собрать уточек', kind: 'bring', n: 5, item: 'rubber_duck_toy', sc: 2, verb: 'Взять уточку', what: 'Уточки', to: 'wooden_bucket_01', put: 'Посадить в ведро', end: 'Теперь им не одиноко.' },
  { t: 'Включить музыку', kind: 'use', n: 4, item: 'boombox', hold: 1.4, verb: 'Держите, чтобы включить', what: 'Магнитофоны', end: 'Эту песню ты слышал ещё до рождения.' },
  { t: 'День рождения', kind: 'bring', n: 5, item: 'cardboard_box_01', sc: .8, verb: 'Взять подарок', what: 'Подарки', to: 'round_wooden_table_01', put: 'Положить подарки', end: 'Тебе снова семь лет.' },
  { t: 'Завести часы', kind: 'use', n: 4, item: 'vintage_grandfather_clock_01', hold: 1.6, verb: 'Держите, чтобы завести', what: 'Часы', end: 'На всех ровно вчера.' },
  { t: 'Полить цветы', kind: 'use', n: 5, item: 'potted_plant_01', hold: 1.4, verb: 'Держите, чтобы полить', what: 'Цветы', end: 'Они повернулись к тебе.' },
  { t: 'Зажечь лампы', kind: 'use', n: 5, item: 'desk_lamp_arm_01', sc: 1.4, hold: 1.2, verb: 'Держите, чтобы зажечь', what: 'Лампы', end: 'Кто-то внизу помахал.' },
  { t: 'Вернуть звёзды', kind: 'bring', n: 6, item: '#star', verb: 'Взять звезду', what: 'Звёзды', to: 'vintage_suitcase', put: 'Сложить в чемодан', end: 'Глаза закрылись. Им больше не надо следить.' },
  { t: 'Последний сеанс', kind: 'bring', n: 5, item: 'portable_cassette_player', sc: 1.5, verb: 'Взять кассету', what: 'Кассеты', to: 'vintage_video_camera', on: 'painted_wooden_nightstand', put: 'Запустить сеанс', end: 'На плёнке лето, которого не было.' },
];
const geos = {}, memo = (k, f) => geos[k] ||= f(), RB = ['#ff3b4e', '#ff8a1f', '#ffd91f', '#37d65a', '#22b8ff', '#4a5bff', '#b04bff'], PA = ['#ff8fc4', '#8fd0ff', '#fff08a', '#a8f0b0', '#d0a4ff'];
const arc = (R, r, col, m, z = 0, y = 0, a = Math.PI) => m.add(new THREE.TorusGeometry(R, r, 12, 56, a), col, 0, y, z);
const GEO = {
  rain: () => { const m = new Mesher(); RB.forEach((c, i) => arc(6 - i * .42, .23, c, m)); for (const s of [-1, 1]) for (const [x, y, r] of [[0, .3, 1.2], [.9, .1, .9], [-.9, .1, .95], [.3, .9, .85]]) m.ball(r, '#ffffff', s * 4.75 + x, y, (x + y) * .2); return m.geo(); },
  mush: () => { const m = new Mesher().lathe([[.0, 0], [.34, 0], [.26, .3], [.2, .9], [.24, 1.35], [0, 1.4]], '#fff4e2', 0, 0, 0, 26).lathe([[0, 1.3], [.5, 1.22], [.98, 1.18], [1.05, 1.28], [.9, 1.62], [.55, 1.92], [0, 2.05]], '#ff2f45', 0, 0, 0, 36); for (let i = 0; i < 12; i++) { const a = i * 2.4, k = .22 + (i % 4) * .2, x = Math.sin(a) * k, z = Math.cos(a) * k, y = 2.0 - k * k * .78; m.ball(.1 + (i % 3) * .035, '#ffffff', x, y, z, .55); } return m.geo(); },
  smile: () => { const m = new Mesher().ball(1, '#ffdc1a', 0, 1, 0); for (const s of [-1, 1]) m.add(new THREE.SphereGeometry(.13, 18, 14).scale(.8, 1.7, .5), '#120c02', s * .3, 1.3, .9); const c = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - .5) * 2, x = a * .62, y = -.34 + a * a * .34, z = Math.sqrt(Math.max(.05, 1 - x * x - y * y)) + .005; return new THREE.Vector3(x, y, z); })); return m.add(new THREE.TubeGeometry(c, 40, .045, 8), '#120c02', 0, 1, 0).geo(); },
  slide: () => { const m = new Mesher(); for (const x of [-.55, .55]) for (const z of [-.5, .5]) m.cyl(.06, .06, 3.3, '#ff3b4e', x, 1.65, z); m.box(1.3, .1, 1.2, '#ffd91f', 0, 1.9, 0); for (let i = 0; i < 6; i++) m.box(1.0, .06, .12, '#22b8ff', 0, .3 + i * .3, -.62 - (6 - i) * .06, 0, 0, 0); m.add(new THREE.ConeGeometry(1.15, .9, 4, 1).rotateY(Math.PI / 4), '#4a5bff', 0, 3.7, 0); const g = new THREE.CylinderGeometry(.5, .5, 3.9, 20, 1, true, Math.PI / 2, Math.PI); m.add(g, '#ffd91f', 0, 1.12, 2.15, -Math.PI / 2 + .53, 0, 0); for (const s of [-1, 1]) m.box(.06, .5, 1.1, '#37d65a', s * .6, 2.2, 0); return m.geo(); },
  puff: () => { // шары помельче на шарах покрупнее: силуэт клубится, а не блестит как пластик
    const m = new Mesher(), B = [[0, .55, 0, 1], [1, .35, .1, .75], [-1.05, .4, 0, .8], [.45, .95, -.1, .75], [-.5, .9, .2, .7], [1.7, .15, 0, .5], [-1.8, .18, .1, .5]]; for (const [x, y, z, r] of B) { m.add(new THREE.IcosahedronGeometry(r, 3).scale(1, .85, 1), '#ffffff', x, y, z); for (let i = 0; i < 9; i++) { const a = i * 2.4 + x, h = -.2 + (i % 5) * .24, q = Math.sqrt(1 - h * h) * r * .82; m.add(new THREE.IcosahedronGeometry(r * (.3 + (i % 3) * .07), 2), '#ffffff', x + Math.cos(a) * q, y + h * r * .75, z + Math.sin(a) * q); } } return m.geo(); },
  door: () => { const m = new Mesher(); for (const s of [-1, 1]) m.box(.12, 2.3, .16, '#ffffff', s * .56, 1.15, 0); m.box(1.24, .12, .16, '#ffffff', 0, 2.3, 0); m.box(.98, 2.18, .06, '#ff8fc4', -.1, 1.1, .42, 0, -1.02, 0); m.ball(.05, '#ffd91f', .1, 1.05, .85); return m.geo(); },
  glow: () => new THREE.PlaneGeometry(1, 2.18).translate(0, 1.1, -.02),
  daisy: () => { const m = new Mesher().cyl(.05, .07, 2, '#2fc24a', 0, 1, 0, 0, 0, .04).add(new THREE.SphereGeometry(.4, 12, 8).scale(1, .12, .45), '#2fc24a', .38, .8, 0, 0, 0, .5); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; m.add(new THREE.SphereGeometry(.32, 12, 8).scale(1, .5, .14), '#ffffff', Math.cos(a) * .5, 2.1 + Math.sin(a) * .5, 0, 0, 0, a); } return m.add(new THREE.SphereGeometry(.3, 18, 12).scale(1, 1, .5), '#ffc81a', 0, 2.1, .02).geo(); },
  ball: () => { const g = new THREE.SphereGeometry(.7, 36, 24), m = new Mesher(); for (let i = 0; i < 6; i++) m.add(new THREE.SphereGeometry(.7, 10, 22, i * 1.0472, 1.0472), [...PA, '#ffffff'][i], 0, .7, 0, .5, 0, .3); return m.geo(); },
  // глаз висит в воздухе плоским снимком и всегда повёрнут к тебе
  eye: () => new THREE.PlaneGeometry(2, 2),
};
// что стоит на уровне: [предмет, сколько, радиус, масштаб от, до, высота]
const SET = {
  hills: [['door', 26, 1, 1, 1.1], ['puff', 22, 0, 1.6, 3.6, 9], ['daisy', 60, .2, .7, 1.5], ['smile', 8, 1, .8, 1.4]],
  pastel: [['smile', 12, .8, .5, 1], ['ball', 34, .7, .6, 1.2], ['puff', 26, 0, 1.5, 3, 13], ['daisy', 40, .2, .7, 1.2]],
  pink: [['door', 14, 1, 1, 1.1], ['puff', 40, 0, 1, 3, 5], ['mush', 24, .6, .7, 1.6], ['daisy', 40, .2, .7, 1.4]],
  play: [['slide', 26, 1.6, 1, 1.35], ['ball', 60, .7, .6, 1.7], ['smile', 18, 1, .7, 1.7], ['rain', 6, .6, .7, 1], ['mush', 20, .6, .6, 1.2]],
  rainbow: [['rain', 14, .6, .8, 1.7], ['daisy', 220, .15, .5, 1.7], ['mush', 30, .6, .5, 1.5], ['puff', 20, 0, 1.6, 3.4, 11]],
  heaven: [['door', 40, 1, 1, 1.2], ['puff', 190, 0, .8, 3.8, 0], ['rain', 5, .6, 1, 1.6], ['daisy', 20, .2, .8, 1.4]],
  eyes: [['eye', 46, .6, .35, 1.5, 1], ['mush', 50, .6, .6, 2], ['door', 8, 1, 1, 1], ['puff', 16, 0, 1.4, 3, 12]],
  pool: [['ball', 40, .7, .5, 1], ['smile', 10, .8, .4, .7]],
  cloud: [['puff', 46, 0, .45, 1, 1.9], ['daisy', 50, .2, .6, 1], ['door', 18, 1, 1, 1], ['ball', 18, .7, .5, .9]],
  mall: [['ball', 22, .7, .6, 1.1], ['smile', 14, .8, .5, .9], ['mush', 16, .6, .6, 1.1], ['rain', 6, .6, .42, .5], ['eye', 6, .6, .3, .6, 1]],
};
// места раздаются ещё при сборке карты, чтобы дороги к заданиям их обходили
export function coreStage(L, spot) { const r = L.r; L.core = []; for (const [k, n, R, a, b, y = 0] of SET[L.def.core]) for (let i = 0; i < n; i++) { const s = a + r() * (b - a), q = spot(y > 4 || !R ? 1 : Math.ceil(R * s / .5) + 1); if (!q) continue; L.core.push({ k, x: q[0], z: q[1], s, r: r() * 6.283, y: k === 'puff' && y ? y * (.8 + r() * .7) : k === 'puff' ? -.5 : k === 'eye' ? 1.6 + r() * 3 : 0 }); if (R) L.block(q[0], q[1], k === 'rain' ? .3 : R * s * .7); } }
let photo;
let mat, glow, fluff; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
export function buildCore(world) {
  const L = world.l, by = {}, out = world.core = { eyes: [], puffs: [], balls: [] }; mat ||= patch(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, clearcoat: .7, clearcoatRoughness: .12, side: 2 }), { macro: 0, nocau: 1 }); glow ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.5, 2.2), side: 2 });
  fluff ||= patch(new THREE.MeshStandardMaterial({ roughness: 1, color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .34 }), { macro: 0, nocau: 1 }); fluff.emissiveIntensity = L.def.core === 'heaven' ? .10 : .34; const ground = o => (L.def.gen === 'dream' ? L.gy(o.x, o.z) : Math.max(L.floorAt(o.x, o.z), L.hasWater ? L.waterY - .15 : -9)) + o.y;
  for (const o of L.core || []) { o.gy = ground(o); const S0 = o.k + '|' + Math.floor(o.x / 48) + '|' + Math.floor(o.z / 48); (by[S0] ||= []).push(o); if (o.k === 'eye') { const m = new THREE.Mesh(memo('eye', GEO.eye).clone(), photo ||= eyeMat(false)); m.geometry.setAttribute('aE', new THREE.BufferAttribute(new Float32Array([0, 1, 2, 3].flatMap(() => [out.eyes.length * 1.7 + 5, -1])), 2)); m.renderOrder = 8; m.scale.setScalar(o.s * 1.9); m.position.set(o.x, o.gy, o.z); world.root.add(m); out.eyes.push({ m, o }); } }
  for (const [k0, a] of Object.entries(by)) { const k = k0.split('|')[0]; if (k === 'eye') continue; for (const [g, mt] of [[memo(k, GEO[k]), k === 'puff' ? fluff : mat], ...k === 'door' ? [[memo('glow', GEO.glow), glow]] : []]) { const m = new THREE.InstancedMesh(g, mt, a.length); a.forEach((o, i) => m.setMatrixAt(i, M.compose(P.set(o.x, o.gy, o.z), Q.setFromAxisAngle(Y, o.r), S.setScalar(o.s)))); m.castShadow = k !== 'puff' && mt !== glow; m.receiveShadow = true; m.computeBoundingSphere(); world.root.add(m); if (k === 'puff') out.puffs.push(m); } }
}
export const coreGeos = () => Object.values(geos).filter(g => g.isBufferGeometry);
// глаза следят: поворот не плавный, а рывком, и дрожат. Небо отвечает на взгляд
const D = new THREE.Vector3(), Z = new THREE.Vector3(); let last = 0;
export function liveCore(c, t, cam, world, G) {
  const dt = Math.min(.1, Math.max(0, t - last)); last = t; if (photo) photo.uniforms.uT.value = t; for (const { m, o } of c.eyes) { if (!(o.nt > t)) { o.nt = t + .12 + Math.random() * .9; D.copy(cam).sub(m.position); o.a = [-Math.atan2(D.y, Math.hypot(D.x, D.z)), Math.atan2(D.x, D.z)]; } const k = 1 - Math.exp(-dt * 26), w = Math.atan2(Math.sin(o.a[1] - m.rotation.y), Math.cos(o.a[1] - m.rotation.y)); m.rotation.order = 'YXZ'; m.rotation.x += (o.a[0] - m.rotation.x) * k + (Math.random() - .5) * .014; m.rotation.y += w * k + (Math.random() - .5) * .014; m.position.y = o.gy + Math.sin(t * .6 + o.r) * .1; }
  for (const p of c.puffs) p.position.y = Math.sin(t * .25 + p.id) * .25; const sky = world.dream?.sky; if (!sky || sky.material.uniforms.uK.value !== 11) return;
  const u = sky.material.uniforms.uSt.value, s = c.st ||= { v: 0, shut: 0, n: 0 }; world.g.cam.getWorldDirection(Z); let q = 0; for (let f = 0; f < 9; f++) { const a = f * .698 + .3, e = .20 + .40 * ((f * .618 + .2) % 1); q = Math.max(q, Z.x * Math.sin(a) * Math.cos(e) + Z.y * Math.sin(e) - Z.z * Math.cos(a) * Math.cos(e)); }
  if (s.shut > 0) { s.shut -= dt; if (s.shut <= 0) { s.n = Math.min(4, s.n + 1); s.v = .35; G?.audio.play('whisper1', { dry: 1, g: .9, dur: 1.4, off: Math.random() * 6 }); G?.shake(.25); } } else { s.v = Math.max(0, Math.min(1, s.v + (q > .955 ? dt * .34 : -dt * .22))); if (s.v >= 1) { s.shut = 1.5; G?.nosig(1.5); G?.audio.play('flesh', { dry: 1, g: 1.1, rate: .7 }); } }
  u.x = s.v; u.y += ((s.shut > 0 ? 0 : 1) - u.y) * (1 - Math.exp(-dt * (s.shut > 0 ? 16 : 30))); u.z += (s.n * .22 - u.z) * Math.min(1, dt * 6);
}
