// Болт: шагающий складской робот. Собран кодом: крашеные панели, поршни, кабели, лицо на экране.
// Суставы названы как у людей из people.js, поэтому походка walk() работает и на нём.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { patch } from './gfx.js';
import { Mesher } from './models.js';
import { MOB } from './env.js';
const Y = '#6b5836', Y2 = '#40372a', DK = '#1d1c1b', ST = '#6f6a62', RB = '#0f0e0e', WT = '#6a6355', RD = '#4e120c', HP = Math.PI / 2;
const S = MOB ? 8 : 28, RS = MOB ? 1 : 4;
const rb = (w, h, d, r, f) => { const g = new RoundedBoxGeometry(w, h, d, RS, Math.min(r, w * .49, h * .49, d * .49)); if (f) { const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v, v.y / h + .5); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); } return g; };
const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), S);
const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), MOB ? 8 : 26, r, MOB ? 5 : 10);
const shell = (r0, r1, h, sz = 1) => { const g = lathe([[r0 * .55, -h / 2], [r0 * .92, -h / 2 + .004], [r0, -h / 2 + .018], [(r0 + r1) / 2 * 1.05, 0], [r1, h / 2 - .02], [r1 * .9, h / 2 - .004], [r1 * .5, h / 2]]); g.scale(1, 1, sz); g.computeVertexNormals(); return g; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
let seed = 7; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };

// краска: сколы до металла, царапины, подтёки. Три карты рисуются одними и теми же мазками
function paint() {
  const n = MOB ? 512 : 1024, [c, g] = cv(n, n), [m, q] = cv(n, n), [b, h] = cv(n, n), k = n / 1024; g.fillStyle = '#f1ede4'; g.fillRect(0, 0, n, n); q.fillStyle = 'rgb(255,120,20)'; q.fillRect(0, 0, n, n); h.fillStyle = '#b0b0b0'; h.fillRect(0, 0, n, n);
  for (let i = 0; i < 260; i++) { const x = rnd(0, n), y = rnd(0, n), r = rnd(20, 150) * k, d = g.createRadialGradient(x, y, 0, x, y, r), a = rnd(.02, .11); d.addColorStop(0, `rgba(48,32,16,${a})`); d.addColorStop(1, 'rgba(48,32,16,0)'); g.fillStyle = d; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 260; i++) { const x = rnd(0, n), y = rnd(0, n), l = rnd(40, 330) * k, d = g.createLinearGradient(0, y, 0, y + l); d.addColorStop(0, `rgba(40,22,10,${rnd(.1, .38)})`); d.addColorStop(1, 'rgba(40,22,10,0)'); g.fillStyle = d; g.fillRect(x, y, rnd(1, 6) * k, l); }
  // ржавчина расползается пятнами, поверх жирные чёрные потёки: масло блестит, ржавчина матовая
  for (let i = 0; i < 34; i++) { const X = rnd(0, n), Y0 = rnd(0, n), R0 = rnd(18, 85) * k; for (let j = 0; j < 46; j++) { const a = rnd(0, 6.283), d = R0 * Math.sqrt(rnd()) * rnd(.5, 1.25), x = X + Math.cos(a) * d * 1.3, y = Y0 + Math.sin(a) * d, r = rnd(1.5, 9) * k * (1.2 - d / R0 * .5); g.fillStyle = rnd() < .5 ? `rgba(74,34,14,${rnd(.25, .7)})` : `rgba(38,20,11,${rnd(.25, .75)})`; g.beginPath(); g.ellipse(x, y, r * 1.3, r, a, 0, 7); g.fill(); q.fillStyle = 'rgba(255,225,10,.5)'; q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); h.fillStyle = `rgba(${rnd() < .5 ? '90,90,90' : '205,205,205'},.45)`; h.beginPath(); h.arc(x, y, r * .7, 0, 7); h.fill(); } }
  for (let i = 0; i < 30; i++) { const x = rnd(0, n), y = rnd(0, n), l = rnd(60, 300) * k, w = rnd(3, 14) * k; for (const [t, c0, c1] of [[g, 'rgba(12,9,7,.8)', 'rgba(12,9,7,0)'], [q, 'rgba(255,48,20,.9)', 'rgba(255,48,20,0)']]) { const d = t.createLinearGradient(0, y, 0, y + l); d.addColorStop(0, c0); d.addColorStop(1, c1); t.fillStyle = d; t.beginPath(); t.ellipse(x, y + l / 2, w, l / 2, 0, 0, 7); t.fill(); } }
  const chip = (x, y, r) => { const P = []; for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, w = r * rnd(.45, 1.15); P.push([x + Math.cos(a) * w * 1.5, y + Math.sin(a) * w]); } for (const [t, s, e] of [[g, '#4a2f18', 1.35], [g, '#8d8b85', 1], [q, 'rgb(255,95,225)', 1], [h, '#6c6c6c', 1.08]]) { t.fillStyle = s; t.beginPath(); P.forEach(([a, o]) => t.lineTo(x + (a - x) * e, y + (o - y) * e)); t.fill(); } };
  for (let i = 0; i < 120; i++) { const x = rnd(0, n), y = rnd(0, n); for (let j = 0; j < 8; j++) chip(x + rnd(-40, 40) * k, y + rnd(-26, 26) * k, rnd(1, j ? 5 : 12) * k); }
  for (let i = 0; i < 210; i++) { const x = rnd(0, n), y = rnd(0, n), a = rnd(-.5, .5) + (rnd() < .3 ? 1.4 : 0), l = rnd(12, 170) * k, e = [x + Math.cos(a) * l, y + Math.sin(a) * l], deep = rnd() < .3; for (const [t, s] of [[g, deep ? 'rgba(120,115,105,.85)' : 'rgba(255,250,235,.25)'], [q, deep ? 'rgb(255,90,200)' : 'rgb(255,165,20)'], [h, deep ? '#808080' : '#a4a4a4']]) { t.strokeStyle = s; t.lineWidth = (deep ? 1.6 : 1) * k; t.beginPath(); t.moveTo(x, y); t.lineTo(...e); t.stroke(); } }
  const T = (x, s) => { const t = new THREE.CanvasTexture(x); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.1, 2.1); t.anisotropy = 16; if (s) t.colorSpace = THREE.SRGBColorSpace; return t; }; return [T(c, 1), T(m), T(b)];
}
function decal(w, h, f) { const [c, g] = cv(w, h); f(g, w, h); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < w * h / 260; i++) { g.globalAlpha = rnd(.2, 1); g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(.4, 3.4), 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return patch(new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }), { macro: 0, nocau: 1 }); }

export function robot() {
  const root = new THREE.Group(), j = {}, add = (n, p, x, y, z) => { const o = j[n] = new THREE.Group(); o.position.set(x, y, z); (p ? j[p] : root).add(o); };
  add('hips', 0, 0, .86, 0); add('spine', 'hips', 0, .1, 0); add('chest', 'spine', 0, .16, 0); add('neck', 'chest', 0, .3, 0); add('head', 'neck', 0, .085, 0);
  for (const [s, a] of [['L', 1], ['R', -1]]) { add('arm' + s, 'chest', a * .232, .2, 0); add('fore' + s, 'arm' + s, 0, -.29, 0); add('hand' + s, 'fore' + s, 0, -.265, 0); add('leg' + s, 'hips', a * .108, -.03, 0); add('shin' + s, 'leg' + s, 0, -.4, 0); add('foot' + s, 'shin' + s, 0, -.38, 0); }
  const [col, orm, bump] = paint(), std = (o, p) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), { macro: 0, nocau: 1, det: 0, ...p });
  const M = { p: std({ map: col, roughnessMap: orm, metalnessMap: orm, bumpMap: bump, bumpScale: 1.4, roughness: 1, metalness: 1 }), m: std({ roughnessMap: orm, bumpMap: bump, bumpScale: .7, roughness: .82, metalness: .78 }), r: std({ roughness: .86, metalness: 0 }) };
  const on = (n, f) => { const k = { p: new Mesher(), m: new Mesher(), r: new Mesher() }; f(k.p, k.m, k.r); for (const i in k) if (k[i].p.length) { const o = new THREE.Mesh(k[i].geo(), M[i]); o.castShadow = o.receiveShadow = true; j[n].add(o); } };
  const bolt = (m, x, y, z, rx = HP, rz = 0, r = .008) => m.cyl(r, r, .007, ST, x, y, z, rx, 0, rz, 6);

  // ---- таз и живот
  on('hips', (p, m, r) => {
    m.add(rb(.19, .1, .14, .03), DK, 0, .01, 0).cyl(.052, .052, .27, ST, 0, -.03, 0, 0, 0, HP, S); p.add(rb(.12, .1, .06, .02, (v, t) => { v.x *= .62 + t * .4; }), Y, 0, -.005, .062).add(rb(.13, .11, .05, .02), Y2, 0, 0, -.07); for (const a of [-1, 1]) { p.add(rb(.052, .105, .15, .022), Y, a * .125, .035, 0); bolt(m, a * .152, .05, .04, 0, HP); bolt(m, a * .152, .05, -.04, 0, HP); bolt(m, a * .04, .025, .094); }
    const B = [[.03, .05]]; for (let i = 0; i <= 6; i++) { const y = .055 + i * .028; B.push([.088 - Math.abs(i - 3) * .002, y], [.071, y + .014]); } B.push([.03, .245]); r.add(lathe(B), RB, 0, 0, 0);
  });
  on('spine', (p, m) => { for (const a of [-1, 1]) { m.cyl(.011, .011, .2, ST, a * .083, .06, .03, 0, 0, a * .1, 12).cyl(.018, .018, .09, DK, a * .078, .01, .03, 0, 0, a * .1, 14); } m.add(rb(.05, .17, .035, .012), DK, 0, .06, -.085); });
  // ---- грудь
  on('chest', (p, m, r) => {
    p.add(rb(.36, .29, .22, .055, (v, t) => { v.x *= .74 + t * .3; v.z *= .84 + t * .2; if (v.z > 0) v.z += .016 * Math.sin(t * Math.PI); }), Y, 0, .145, 0);
    p.add(rb(.2, .035, .19, .014), Y2, 0, .29, 0); m.add(lathe([[.04, 0], [.075, 0], [.08, .012], [.066, .03], [.05, .034]]), DK, 0, .295, 0);
    m.add(rb(.128, .088, .022, .01), DK, -.075, .2, .117).add(lathe([[.03, 0], [.038, 0], [.041, .012], [.034, .02], [.03, .012]]), ST, .092, .205, .122, HP); for (const [x, y] of [[-.128, .235], [-.022, .235], [-.128, .165], [-.022, .165]]) bolt(m, x, y, .129, HP, 0, .006);
    for (let i = 0; i < 5; i++) m.add(rb(.15, .008, .02, .003), RB, 0, .045 + i * .017, .104 + i * .003, .25);
    // ранец с батареей
    p.add(rb(.24, .23, .1, .03), Y2, 0, .15, -.15); m.add(rb(.18, .05, .09, .018), DK, 0, .275, -.15).cyl(.034, .034, .2, ST, 0, .03, -.15, 0, 0, HP, S).cyl(.037, .037, .03, DK, -.085, .03, -.15, 0, 0, HP, S).cyl(.037, .037, .03, DK, .085, .03, -.15, 0, 0, HP, S); for (let i = 0; i < 6; i++) m.add(rb(.16, .009, .012, .003), RB, 0, .09 + i * .022, -.199); for (const a of [-1, 1]) for (const b of [.06, .245]) bolt(m, a * .102, b, -.2);
    r.add(tube([[.08, .27, -.15], [.12, .37, -.12], [.085, .4, -.04], [.045, .365, -.02]], .011), RB).add(tube([[-.08, .27, -.15], [-.125, .36, -.1], [-.09, .39, -.03], [-.045, .36, -.02]], .009), RD);
    for (const a of [-1, 1]) { m.cyl(.046, .046, .07, DK, a * .185, .2, 0, 0, 0, HP, S); r.add(tube([[a * .1, .06, -.17], [a * .2, .03, -.13], [a * .21, .1, -.07], [a * .185, .17, -.045]], .008), RB); }
  });
  on('neck', (p, m, r) => { const B = [[.02, -.01]]; for (let i = 0; i < 4; i++) B.push([.043, i * .02], [.034, i * .02 + .01]); B.push([.02, .085]); r.add(lathe(B), RB); for (const a of [-1, 1]) m.cyl(.007, .007, .1, ST, a * .046, .035, .012, 0, 0, 0, 10); });
  // ---- голова: старый монитор
  on('head', (p, m, r) => {
    p.add(rb(.27, .215, .2, .05, (v, t) => { v.x *= .95 + t * .06; if (v.z < 0) { v.x *= .88; v.y *= .9; } }), Y, 0, .115, -.01); m.add(rb(.246, .19, .035, .035), DK, 0, .113, .088); p.add(rb(.255, .022, .075, .01), Y2, 0, .216, .1, .12);
    m.add(lathe([[.02, 0], [.05, 0], [.056, .01], [.05, .018], [.02, .02]]), DK, 0, 0, 0);
    for (const a of [-1, 1]) { m.add(lathe([[0, 0], [.056, 0], [.06, .012], [.05, .03], [.03, .034], [.028, .024], [0, .024]]), DK, a * .132, .115, -.01, 0, 0, -a * HP); p.add(lathe([[0, 0], [.026, 0], [.024, .012], [0, .014]]), RD, a * .156, .115, -.01, 0, 0, -a * HP); for (let i = 0; i < 6; i++) { const q = i * 1.047; bolt(m, a * .162, .115 + Math.sin(q) * .042, -.01 + Math.cos(q) * .042, 0, HP, .004); } }
    m.cyl(.0035, .0045, .15, ST, .1, .285, -.05, 0, 0, -.1, 8).cyl(.011, .013, .02, DK, .092, .222, -.05, 0, 0, -.1, 14); for (let i = 0; i < 4; i++) m.add(rb(.12, .008, .01, .003), RB, 0, .08 + i * .022, -.108);
  });
  // ---- руки
  for (const [s, a] of [['L', 1], ['R', -1]]) {
    on('arm' + s, (p, m, r) => {
      m.ball(.053, ST, 0, 0, 0).cyl(.022, .022, .26, DK, 0, -.14, 0, 0, 0, 0, 18); p.add(rb(.115, .1, .15, .04, (v, t) => { if (t < .5) v.x += a * .012; }), Y, a * .022, .035, 0).add(shell(.043, .052, .165, 1.1), Y, 0, -.145, 0); m.cyl(.045, .045, .075, DK, 0, -.29, 0, 0, 0, HP, S).cyl(.028, .028, .088, ST, 0, -.29, 0, 0, 0, HP, S); bolt(m, a * .081, .05, .035, 0, HP); bolt(m, a * .081, .05, -.035, 0, HP);
      m.cyl(.007, .007, .17, ST, 0, -.19, -.052, -.05, 0, 0, 10).cyl(.013, .013, .09, DK, 0, -.13, -.056, -.05, 0, 0, 12); r.add(tube([[a * .03, -.06, -.045], [a * .07, -.16, -.05], [a * .065, -.25, -.03], [a * .04, -.29, 0]], .007), RB);
    });
    on('fore' + s, (p, m) => { m.cyl(.02, .02, .25, DK, 0, -.13, 0, 0, 0, 0, 18); p.add(shell(.043, .058, .18, 1.08), s === 'L' ? Y : WT, 0, -.135, 0); m.add(lathe([[.03, 0], [.047, 0], [.05, .008], [.047, .016], [.03, .016]]), ST, 0, -.236, 0).cyl(.026, .026, .05, DK, 0, -.25, 0, 0, 0, 0, S); if (a > 0) { m.add(rb(.014, .06, .07, .006), DK, .059, -.12, 0); } else p.add(lathe([[.05, 0], [.054, .004], [.054, .022], [.05, .026]]), RD, 0, -.2, 0); });
    on('hand' + s, (p, m, r) => {   // ладонь и четыре пальца с резиновыми подушечками
      m.add(rb(.036, .072, .082, .013), DK, 0, -.045, 0); p.add(rb(.018, .06, .072, .008), Y2, a * .021, -.045, 0); const F = (x, y, z, rx, rz, L) => { const G = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)), at = d => new THREE.Vector3(0, -d, 0).applyMatrix4(G).add(new THREE.Vector3(x, y, z)); const A = at(L * .25), B = at(L * .55), C1 = at(L * .55), e2 = rz - a * .45, d2 = new THREE.Vector3(0, -L * .3, 0).applyEuler(new THREE.Euler(rx, 0, e2)).add(C1); m.add(rb(.016, L * .52, .017, .006), ST, A.x, A.y, A.z, rx, 0, rz).ball(.0105, DK, B.x, B.y, B.z); r.add(rb(.017, L * .55, .018, .007), RB, d2.x, d2.y, d2.z, rx, 0, e2); };
      F(0, -.08, .028, -.1, -a * .2, .075); F(0, -.084, 0, 0, -a * .24, .082); F(0, -.08, -.028, .1, -a * .3, .072); F(-a * .012, -.035, .042, -.75, -a * .25, .064);
    });
    // ---- ноги
    on('leg' + s, (p, m, r) => {
      m.ball(.058, ST, 0, 0, 0).cyl(.027, .027, .38, DK, 0, -.2, 0, 0, 0, 0, 18); p.add(shell(.056, .074, .25, 1.12), Y, 0, -.18, .004).add(rb(.02, .15, .07, .009), Y2, a * .074, -.17, 0); for (const y of [-.115, -.225]) bolt(m, a * .086, y, 0, 0, HP);
      m.cyl(.055, .055, .085, DK, 0, -.4, 0, 0, 0, HP, S).cyl(.034, .034, .1, ST, 0, -.4, 0, 0, 0, HP, S); m.cyl(.009, .009, .2, ST, 0, -.29, -.072, .1, 0, 0, 10).cyl(.017, .017, .11, DK, 0, -.23, -.079, .1, 0, 0, 14); r.add(tube([[a * .05, -.06, -.06], [a * .085, -.2, -.075], [a * .08, -.33, -.055], [a * .05, -.4, -.02]], .008), RB);
    });
    on('shin' + s, (p, m, r) => {
      p.add(rb(.09, .1, .035, .016, (v, t) => { v.z += .014 * Math.sin(t * 3.14); }), Y2, 0, -.005, .06); m.cyl(.025, .025, .34, DK, 0, -.19, 0, 0, 0, 0, 18); p.add(shell(.046, .066, .245, 1.18), Y, 0, -.185, .004); m.add(rb(.03, .17, .014, .005), RB, 0, -.18, .078).cyl(.008, .008, .2, ST, -.02, -.25, -.058, -.06, 0, 0, 10).cyl(.008, .008, .2, ST, .02, -.25, -.058, -.06, 0, 0, 10).cyl(.035, .035, .08, DK, 0, -.37, 0, 0, 0, HP, S);
      r.add(lathe([[.03, 0], [.05, .003], [.043, .014], [.05, .025], [.03, .03]]), RB, 0, -.335, 0);
    });
    on('foot' + s, (p, m, r) => { m.add(rb(.075, .05, .09, .02), DK, 0, .0, -.005); p.add(rb(.108, .062, .2, .028, (v, t) => { if (v.z > 0) { v.y -= Math.max(0, t - .3) * v.z * .28; v.x *= 1 + v.z * .5; } }), Y, 0, -.006, .045).add(rb(.09, .045, .06, .018), Y2, 0, -.008, -.075); r.add(rb(.118, .02, .27, .009, v => { v.x *= 1 + v.z * .35; }), RB, 0, -.04, .02); for (let i = 0; i < 4; i++) r.add(rb(.112, .012, .02, .004), RB, 0, -.046, -.08 + i * .062); });
  }
  // ---- наклейки
  const stick = (n, w, h, mat, x, y, z, rx = 0, ry = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); o.receiveShadow = true; j[n].add(o); return o; };
  stick('chest', .115, .076, decal(384, 256, (g, w, h) => { g.fillStyle = '#e6dfca'; g.textAlign = 'center'; g.font = '900 150px Impact, "Arial Black", sans-serif'; g.fillText('07', w / 2, 150); g.font = '900 62px Impact, "Arial Black", sans-serif'; g.fillText('БОЛТ', w / 2, 226); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 7; for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(rnd(0, w), rnd(120, h)); g.lineTo(rnd(0, w), rnd(120, h)); g.stroke(); } g.globalCompositeOperation = 'source-over'; }), -.075, .2, .1295);
  const hz = decal(512, 96, (g, w, h) => { g.fillStyle = '#17140f'; for (let x = -h; x < w; x += 74) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 37, h); g.lineTo(x + 37 + h, 0); g.lineTo(x + h, 0); g.fill(); } }); stick('chest', .2, .034, hz, 0, .205, -.2015, 0, Math.PI);
  // провода наружу, бурые потёки: чинить его некому
  { const r = new Mesher(), w = [[[.1, .2, .1], [.17, .1, .17], [.13, -.06, .15], [.16, -.2, .12]], [[-.12, .08, .1], [-.18, -.02, .16], [-.12, -.16, .15]], [[.02, .06, .12], [.05, -.06, .17], [-.01, -.22, .14]], [[-.05, .3, .06], [-.13, .34, .12], [-.16, .2, .15], [-.13, .1, .14]]]; w.forEach((q, i) => r.add(tube(q, .0045 + i % 2 * .002), i % 2 ? RD : RB)); const q = new THREE.Mesh(r.geo(), M.r); q.castShadow = true; j.chest.add(q); }
  const stain = decal(256, 256, (g, w, h) => { for (let i = 0; i < 26; i++) { const x = rnd(20, w - 20), y = rnd(0, 90), l = rnd(30, 150), a = g.createLinearGradient(0, y, 0, y + l); a.addColorStop(0, `rgba(58,8,5,${rnd(.5, .95)})`); a.addColorStop(1, 'rgba(40,6,4,0)'); g.fillStyle = a; g.fillRect(x, y, rnd(3, 16), l); } }); stick('chest', .3, .26, stain, 0, .15, .134); stick('head', .2, .1, stain, 0, .05, .108);
  // ---- лицо, лампа, огоньки
  const [fc, fg] = cv(MOB ? 256 : 512, MOB ? 192 : 384), ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 8; const sg = new THREE.PlaneGeometry(.212, .156, 16, 12), sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) { const x = sp.getX(i) / .106, y = sp.getY(i) / .078; sp.setZ(i, .012 * (1 - (x * x + y * y) * .5)); } sg.computeVertexNormals();
  const face = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: ft, color: new THREE.Color(1.5, 1.5, 1.5) })); face.position.set(0, .113, .1025); j.head.add(face);
  const lens = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.5, 1.5) }), l = new THREE.Mesh(new THREE.CircleGeometry(.031, 28), lens); l.position.set(.092, .205, .1335); j.chest.add(l);
  const led = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .25, .1) }), d = new THREE.Mesh(new THREE.SphereGeometry(.0085, 12, 10), led); d.position.set(.108, .362, -.05); j.head.add(d);
  root.traverse(o => { o.frustumCulled = false; });
  const o = { root, j, base: .86, drop: .3, lens, led, tris: 0 }; root.traverse(q => { if (q.geometry) o.tris += (q.geometry.index?.count || q.geometry.attributes.position.count) / 3; });
  // лицо: разбитый экран, две точки вместо глаз. evil: в нём уже не Болт
  const CR = Array.from({ length: 9 }, () => { let x = 392, y = 92, a = rnd(0, 6.28); return Array.from({ length: 7 }, () => { const q = [x, y]; x += Math.cos(a) * rnd(18, 70); y += Math.sin(a) * rnd(14, 60); a += rnd(-.5, .5); return q; }); });
  let last = -1, blink = 0, next = 2; o.face = (t, mood, talk, look = 0) => {
    if (t - last < (MOB ? .09 : .045) && t >= last) return; const dt = Math.min(.1, Math.max(0, t - last)); last = t; next -= dt; if (next < 0) { next = 2.5 + Math.random() * 6; blink = Math.random() < .3 ? .7 : .14; } blink = Math.max(0, blink - dt);
    const g = fg, W = 512, H = 384, R = Math.random, evil = mood === 'evil'; g.setTransform(fc.width / W, 0, 0, fc.height / H, 0, 0); g.globalAlpha = 1; g.shadowBlur = 0; g.fillStyle = evil ? '#1a0202' : '#050605'; g.fillRect(0, 0, W, H); if (mood !== 'dead') for (let i = 0; i < (evil ? 60 : 26); i++) { g.globalAlpha = R() * (evil ? .4 : .13); g.fillStyle = evil ? '#ff2010' : '#b9b7a6'; g.fillRect(R() * W, R() * H, 8 + R() * 90, 2 + R() * 3); } g.globalAlpha = 1;
    const C = evil || mood === 'angry' ? '#ff2a16' : mood === 'fear' ? '#c98a4a' : mood === 'hear' ? '#9db59a' : '#c4bda6'; g.fillStyle = g.strokeStyle = C; g.shadowColor = C; g.shadowBlur = MOB ? 0 : 18; g.lineCap = 'butt';
    if (evil) {
      const y = 140 + (R() - .5) * 14; for (const a of [-1, 1]) { const x = W / 2 + a * 104 + (R() - .5) * 12; g.beginPath(); g.ellipse(x, y, 56, 78, a * .18, 0, 7); g.fill(); g.save(); g.shadowBlur = 0; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, y + 4, 46, 66, a * .18, 0, 7); g.fill(); g.fillStyle = '#fff4e8'; g.beginPath(); g.arc(x + look * 14, y + 6, 6 + R() * 3, 0, 7); g.fill(); g.restore(); }
      const op = 34 + 40 * Math.max(talk, .35 + .3 * Math.sin(t * 13)); g.beginPath(); g.moveTo(60, 262); for (let i = 0; i <= 14; i++) g.lineTo(60 + i * 28, 262 - (i % 2 ? 0 : 16) + Math.sin(i * .45) * 18); for (let i = 14; i >= 0; i--) g.lineTo(60 + i * 28, 268 + op * Math.sin(i / 14 * 3.14) + (i % 2 ? 0 : 20)); g.closePath(); g.fill(); g.save(); g.shadowBlur = 0; g.fillStyle = '#000'; for (let i = 0; i < 14; i++) { const x = 66 + i * 28, m = 266 + op * .5 * Math.sin((i + .5) / 14 * 3.14); g.beginPath(); g.moveTo(x, m); g.lineTo(x + 12, m - 9 - op * .22); g.lineTo(x + 24, m); g.lineTo(x + 12, m + 9 + op * .22); g.fill(); } g.restore();
      if (R() < .3) { g.shadowBlur = 0; g.fillStyle = '#ff2a16'; g.fillRect(0, 150, W, 84); g.fillStyle = '#000'; g.font = '900 78px monospace'; g.textAlign = 'center'; g.fillText('ERROR 201', W / 2, 220); } for (let i = 0; i < 5; i++) { const q = R() * fc.height | 0, z = 6 + R() * 40 | 0; g.drawImage(fc, 0, q, fc.width, z, (R() - .5) * 90, q * H / fc.height, W, z * H / fc.height); }
    } else if (mood !== 'dead') {
      const jx = (mood === 'fear' ? (R() - .5) * 12 : 0) + (R() < .04 ? (R() - .5) * 60 : 0), ox = (mood === 'think' ? Math.sin(t * 2.2) * 40 : look * 40) + jx; for (const a of [-1, 1]) { if (blink > 0 || (a > 0 && Math.sin(t * 5.3) * Math.sin(t * 1.37) > .55)) continue; const x = W / 2 + a * 96 + ox, y = 158 + a * 9 + (mood === 'sad' ? 16 : 0), r = mood === 'wow' || mood === 'fear' ? 26 : mood === 'sad' ? 11 : 16; g.globalAlpha = a > 0 ? .62 : 1; g.beginPath(); if (mood === 'angry') { g.moveTo(x - 46, y - a * 13 - 7); g.lineTo(x + 46, y + a * 13 - 7); g.lineTo(x + 46, y + a * 13 + 7); g.lineTo(x - 46, y - a * 13 + 7); } else g.arc(x, y, r, 0, 7); g.fill(); } g.globalAlpha = talk > .02 ? .95 : .4;
      g.lineWidth = talk > .02 ? 7 : 4; g.beginPath(); for (let i = 0; i <= 34; i++) { const u = i / 34 * 2 - 1, y = 288 + (talk > .02 ? Math.sin(i * 2.1 + t * 37) * Math.sin(i * .7 - t * 19) * 58 * talk * (1 - u * u) : (R() - .5) * 3); i ? g.lineTo(W / 2 + u * 128, y) : g.moveTo(W / 2 + u * 128, y); } g.stroke(); g.globalAlpha = 1;
    }
    g.shadowBlur = 0; for (const P of CR) for (const [c, w, d] of [['rgba(0,0,0,.95)', 5, 0], ['rgba(210,215,205,.35)', 1.2, 2.5]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x + d, y + d) : g.moveTo(x + d, y + d)); g.stroke(); } g.fillStyle = 'rgba(0,0,0,.4)'; for (let y = (t * 40 % 6) - 6; y < H; y += 6) g.fillRect(0, y, W, 2.6); ft.needsUpdate = true;
  };
  o.face(0, 'calm', 0); return o;
}
