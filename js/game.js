'use strict';
{
const $ = id => document.getElementById(id), DT = 1 / 120, TAU = Math.PI * 2;
const norm = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, fmt = n => Math.round(n).toLocaleString('ru-RU');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;

/* ---------- сохранение ---------- */
const KEY = 'freeride-save-1';
const save = { cash: 0, bikes: ['kink'], bike: 'kink', parts: [], fit: {}, track: 'forest', best: {}, mute: false, q: touch ? 0 : 1 };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* хранилище недоступно: играем без него */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* см. выше */ } };
const bikeOf = id => BIKES.find(b => b.id === id), trackOf = id => TRACKS.find(t => t.id === id);
const medal = t => t.medals.filter(m => (save.best[t.id] || 0) >= m).length;
const isOpen = i => i === 0 || medal(TRACKS[i - 1]) > 0;
const fitted = () => SLOTS.flatMap(s => s.parts.filter(p => save.fit[s.id] === p.id));
function statsOf(b) { const s = { ...b.s }; for (const p of fitted()) for (const k in p.add) s[k] += p.add[k]; return s; }

/* ---------- звук ---------- */
let ac, wind, tyre;
function snd(f, d = .12, type = 'triangle', vol = .12, to = f) {
  if (save.mute || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
}
function wake() {
  try { if (!ac) { ac = new AudioContext(); const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, Q) => { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; s.loop = true; q.type = type; q.frequency.value = f; q.Q.value = Q; g.gain.value = 0; s.connect(q).connect(g).connect(ac.destination); s.start(); return { g: g.gain, f: q.frequency }; }; wind = loop('bandpass', 500, .6); tyre = loop('lowpass', 180, .8); }
    if (ac.state === 'suspended') ac.resume().catch(() => {}); } catch { /* без звука */ }
}
function hum() { if (!wind) return; const on = mode === 'ride' && !save.mute, v = p ? Math.abs(p.air ? p.vx : p.v) / 900 : 0, t = ac.currentTime; wind.g.setTargetAtTime(on ? v * v * .09 : 0, t, .1); wind.f.setTargetAtTime(350 + v * 900, t, .1); tyre.g.setTargetAtTime(on && !p.air && !p.dead ? Math.min(1, v) * .3 : 0, t, .04); }

/* ---------- состояние ---------- */
const stage = makeStage($('cv')), cam = new THREE.PerspectiveCamera(60, 1, .08, 1600), R = stage.R;
let mode = 'menu', tr, p, run, bike, phys, world, b3, rider, rag, crashG, time = 0, shake = 0, tab = 'bikes', view = bikeOf(save.bike), garage, slow = 1, flash = 0, built = '', manual = false;
const key = {}, fresh = {};

function reset() {
  const s = statsOf(bike = bikeOf(save.bike)), f = fitted();
  phys = { max: 640 + s.speed * 28, acc: 260 + s.accel * 24, spin: 5 + s.spin * .36, hit: 800 + s.susp * 56, pop: 220 + s.pop * 20, ang: .85 + f.reduce((a, q) => a + (q.angle || 0), 0) };
  const lives = 3 + f.reduce((a, q) => a + (q.life || 0), 0);
  run = { score: 0, coins: 0, mult: 1, idle: 0, flow: 30, lives, maxLives: lives, tricks: 0, bestJump: 0, over: false };
  p = { x: 330, y: tr.H(330), d: 0, vd: 0, vx: 0, vy: 0, v: 0, ang: 0, av: 0, yaw: 0, yv: 0, air: false, airT: 0, rot: 0, off: 0, log: [], tr: null, next: null, charge: 0, comp: 0, compV: 0, crank: 0, wheel: 0, lean: 0, turn: 0, dead: 0, safe: 1, plan: 0 };
  for (const c of tr.coins) c.got = false; for (const r of tr.rocks) r.near = false; Object.assign(cv, { x: 0, d: 0, y: 0, dist: 0, side: 0, fov: 60, intro: 1, slope: 0 }); prevP = null;
}
/** Строит мир, байк и гонщика. Пересборка только когда поменялась трасса или качество. */
function build() {
  const k = save.track + save.q; if (stage.q !== save.q || !built) stage.quality(save.q);
  if (built !== k) { world?.dispose(); tr = makeTrack(trackOf(save.track)); world = makeWorld(tr, R, save.q); built = k; b3 = rider = null; }
  bike = bikeOf(save.bike);
  const gear = save.fit.gear, id = bike.id + gear; if (!b3 || b3.id !== id) {
    if (b3) { dispose(b3.group); dispose(crashG); }
    const kit = gear === 'fox' ? { jersey: '#e8702a', sleeve: '#f6f1e6', pants: '#23262b', helmet: '#f4f1ea', label: 'FOX RACING' } : gear === 'tld' ? { jersey: '#1b52a4', sleeve: '#f6f1e6', pants: '#1f2530', helmet: '#f2b632', label: 'TROY LEE' } : { jersey: '#d63d22', sleeve: '#f6ecd8', pants: '#253037', helmet: '#f6f1e6', label: 'FREERIDE' };
    const g = new THREE.Group(), inner = new THREE.Group(), bk = buildBike(bike); rider = buildRider(kit); inner.add(bk.root); bk.root.add(rider.group); g.add(inner); world.scene.add(g); crashG = new THREE.Group(); world.scene.add(crashG); b3 = { id, group: g, inner, bk };
  }
  rag = null; b3.bk.root.add(rider.group);
  if (b3.bk.root.parent !== b3.inner) b3.inner.add(b3.bk.root); b3.bk.root.position.set(0, 0, 0); b3.bk.root.quaternion.identity();
}
const slopeBack = x => Math.atan2(tr.H(x) - tr.H(x - 6), 6), slopeMid = x => Math.atan2(tr.H(x + 10) - tr.H(x - 10), 20);

const veil = f => { $('fade').classList.add('on'); if (manual) { f(); $('fade').classList.remove('on'); return; } setTimeout(() => { f(); requestAnimationFrame(() => requestAnimationFrame(() => $('fade').classList.remove('on'))); }, 260); };
function begin() { build(); reset(); mode = 'ride'; document.body.dataset.screen = 'ride'; $('modal').classList.remove('on'); $('call').className = ''; for (const k in key) key[k] = false; document.activeElement?.blur(); hud(true); call('Поехали!'); }
function start() { wake(); veil(begin); }
function toMenu() { wake(); veil(() => { mode = 'menu'; document.body.dataset.screen = 'menu'; $('modal').classList.remove('on'); view = bikeOf(save.bike); if (tab === 'tracks') build(), reset(); garage.show(view); menu(); }); }
function call(html, bad) { const e = $('call'); e.innerHTML = html; e.className = ''; void e.offsetWidth; e.className = 'on' + (bad ? ' bad' : ''); }

const tv = V(0, 0, 0), tv2 = V(0, 0, 0);
const at = (x, d, y, o) => tr.world(x / M, d / M, -y / M + tr.extra(x / M, d / M), o);
function puff(n, col, sp = 2, spread = 1) { const a = tr.head(p.x / M), vx = (p.air ? p.vx : p.v) / M; for (let i = 0; i < n; i++) { at(p.x - 25 + (Math.random() - .5) * 60 * spread, p.d + (Math.random() - .5) * 26 * spread, p.y - 4, tv); const q = (Math.random() - .5) * sp, f = vx * .25 * Math.random(); tv2.set(Math.cos(a) * f - Math.sin(a) * q, Math.random() * sp * .7, Math.sin(a) * f + Math.cos(a) * q); world.dust.add(tv, tv2, .35 + Math.random() * .6, .6 + Math.random() * .8, col || world.skin.dust, .38, .8, 2.2); } }
function sparks(n, col, pos, sp = 4) { for (let i = 0; i < n; i++) world.spark.add(pos, tv2.set((Math.random() - .5) * sp, Math.random() * sp * .8, (Math.random() - .5) * sp), .1 + Math.random() * .12, .5 + Math.random() * .4, col, 1, 6, 0); }

/* ---------- трюки ---------- */
function takeoff(vx, vy) { p.air = true; p.airT = 0; p.rot = 0; p.yaw = 0; p.yv = 0; p.log = []; p.tr = p.next = null; p.vx = vx; p.vy = vy; for (const k of ['gas', 'left', 'right']) fresh[k] = false; let t = 0, x = p.x, y = p.y - 2, v = vy; while (y < tr.H(x) && t < 4) { t += .03; v += G * .03; x += vx * .03; y += v * .03; } p.plan = t; }
function jump() {
  if (mode !== 'ride' || p.dead || run.over) return;
  if (!p.air) { const a = slopeBack(p.x), k = phys.pop * (.5 + .5 * p.charge); p.y -= 1; takeoff(p.v * Math.cos(a), p.v * Math.sin(a) - k); snd(180, .16, 'triangle', .14, 420); }
  p.charge = 0;
}
function trick(id) {
  if (mode !== 'ride' || p.dead || !p.air) return;
  if (p.tr) { p.next = id; return; }
  p.tr = { id, t: 0, ext: 0, held: 0, paid: false }; snd(300, .1, 'sine', .08, 600);
}
function stepTrick(dt) {
  const q = p.tr; if (!q) return; const d = TRICKS[q.id];
  if (d.hold) {
    q.ext = clamp(q.ext + (key[q.id] ? dt / .16 : -dt / .14), 0, 1);
    if (q.ext > .85) { q.held += dt; if (!q.paid && q.held > .1) { q.paid = true; p.log.push({ id: q.id, name: d.name, pts: 150 }); q.rec = p.log.at(-1); } if (q.rec) q.rec.pts = 150 + d.pts * q.held; }
    if (q.ext === 0) p.tr = null;
  } else { q.t += dt / (d.dur * (1.25 - phys.spin * .035)); if (q.t >= 1) { p.log.push({ id: q.id, name: d.name, pts: d.pts }); p.tr = null; snd(520, .08, 'sine', .08, 780); } }
  if (!p.tr && p.next) { const n = p.next; p.next = null; trick(n); }
}

/* ---------- падение ---------- */
function crash(why) {
  if (p.dead) return; const vx = p.air ? p.vx : p.v; p.dead = 1.9; run.lives--; run.mult = 1; run.flow = Math.max(0, run.flow - 25); shake = calm ? 0 : .5; slow = calm ? 1 : .35;
  pose3d(1, 0); const bk = b3.bk; bk.root.updateWorldMatrix(true, true);
  // система координат места падения: X вдоль трассы, Z вправо
  const a = tr.head(p.x / M), s0 = p.x / M, d0 = p.d / M; tr.world(s0, 0, 0, crashG.position); crashG.rotation.set(0, -a, 0); crashG.updateMatrixWorld(true);
  const m = crashG.matrixWorld.clone().invert().multiply(bk.root.matrixWorld); for (const k in rider.J) rider.J[k].applyMatrix4(m); rider.side.set(0, 0, 1).transformDirection(m);
  const vel = V(vx / M * .72, Math.min(6, Math.abs(p.air ? p.vy : 0) / M * .3 + 2.2), p.vd / M * .5 + (Math.random() - .5) * 2), gnd = (x, z) => { const q = s0 + x; return Math.abs(z) < HW ? tr.surf(q, z) : world.land(q, z); };
  crashG.attach(bk.root); crashG.add(rider.group); rider.group.position.set(0, 0, 0); rider.group.quaternion.identity(); rider.free = true;
  rag = { step: makeRagdoll(rider.J, vel, gnd), gnd, bv: vel.clone().multiplyScalar(1.12).add(V(.8, 1.2, 0)), ax: V(.25 + Math.random() * .4, Math.random() * .7, 1).normalize(), w: 9, d0 };
  puff(28, 0, 5, 2); snd(140, .4, 'sawtooth', .16, 40); snd(70, .3, 'sine', .3, 30); call(why, true);
}
function stepRag(dt) { rag.step(dt); const o = b3.bk.root, c = rag; c.bv.y -= G / M * dt; o.position.addScaledVector(c.bv, dt); o.rotateOnWorldAxis(c.ax, -c.w * dt * .9); const y = c.gnd(o.position.x, o.position.z) - .05; if (o.position.y < y) { o.position.y = Math.min(y, o.position.y + 5 * dt + .02); if (c.bv.y < 0) c.bv.y *= -.38; c.bv.x *= .985; c.bv.z *= .985; c.w *= .975; } }
function respawn() {
  if (run.lives <= 0) return finish(false);
  const x = tr.safe.find(s => s >= p.x - 60) ?? tr.finish - 300;
  Object.assign(p, { x, y: tr.H(x), d: 0, vd: 0, v: 460, vx: 460, vy: 0, ang: slopeMid(x), av: 0, yaw: 0, yv: 0, air: false, rot: 0, off: 0, tr: null, next: null, log: [], charge: 0, dead: 0, comp: 0, compV: 0, safe: 1.2 });
  rider.side.set(0, 0, 1); build(); cv.intro = 0; prevP = null; flash = calm ? 0 : .8; cv.jump = true;
}

function land(a) {
  const d = norm(p.ang - a), yd = norm(p.yaw), vn = -p.vx * Math.sin(a) + p.vy * Math.cos(a), v = p.vx * Math.cos(a) + p.vy * Math.sin(a), q = p.tr;
  if (p.airT > .14) {
    if (Math.abs(d) > phys.ang) return crash(d < 0 ? 'Перекрутил назад' : 'Воткнулся рулём');
    if (Math.abs(yd) > .95) return crash('Приземлился боком');
    if (vn > phys.hit) return crash('Слишком жёстко');
    if (q && (TRICKS[q.id].hold ? q.ext > .5 : q.t < .82)) return crash('Не успел докрутить');
    if (q && !TRICKS[q.id].hold) p.log.push({ id: q.id, name: TRICKS[q.id].name, pts: TRICKS[q.id].pts });
    const n = Math.floor((Math.abs(p.rot) + .75) / TAU), sp = Math.round(Math.abs(p.yaw) / TAU);
    if (sp) p.log.unshift({ id: 'spin', name: String(360 * sp), pts: 600 * sp * sp });
    if (n) p.log.unshift({ id: p.rot < 0 ? 'back' : 'front', name: (n > 1 ? ['', '', 'Двойной ', 'Тройной '][Math.min(n, 3)] : '') + (n > 1 ? (p.rot < 0 ? 'бэкфлип' : 'фронтфлип') : p.rot < 0 ? 'Бэкфлип' : 'Фронтфлип'), pts: 500 * n * n });
    p.air = false; p.y = tr.H(p.x); p.v = v; score(Math.abs(d) < .2 && Math.abs(yd) < .3);
    if (vn > 230) { puff(Math.min(22, vn / 32), 0, 3.4, 1.4); snd(95, .16, 'sine', .22, 45); shake = calm ? 0 : Math.min(.22, vn / 4500); }
    p.v = v * (Math.abs(d) > .45 || Math.abs(yd) > .5 ? .75 : 1);
  } else p.v = v;
  p.safe = Math.max(p.safe, .45); // сразу после приземления объехать препятствие нельзя, поэтому оно не засчитывается
  p.v = Math.max(p.v, 60); p.compV += vn / 75; p.air = false; p.y = tr.H(p.x); p.tr = p.next = null; p.rot = 0; p.yaw = yd; p.av = 0;
}
function score(perfect) {
  let sum = 0; const kinds = new Set(), n = {}, names = [];
  for (const l of p.log) { n[l.id] = (n[l.id] || 0) + 1; sum += l.pts / n[l.id]; kinds.add(l.id); if (n[l.id] === 1) names.push(l); }
  if (p.airT > .8) sum += (p.airT - .5) * 120;
  if (!sum) return;
  if (kinds.size) { sum *= 1 + .5 * (kinds.size - 1); if (perfect) sum *= 1.25; }
  const pts = Math.round(sum * run.mult / 10) * 10; run.score += pts; run.bestJump = Math.max(run.bestJump, pts);
  if (kinds.size) {
    run.tricks += p.log.length; run.flow = Math.min(100, run.flow + 10 + sum / 60); run.idle = 0; run.mult = Math.min(5, run.mult + 1);
    at(p.x + 20, p.d, p.y - 20, tv); sparks(Math.min(60, 14 + sum / 40), '#ffd052', tv.clone(), 7); if (perfect && !calm) flash = .16;
    call(names.map(l => l.name + (n[l.id] > 1 ? ' ×' + n[l.id] : '')).join(' + ') + `<br><b>+${fmt(pts)}</b>${perfect ? ' чисто!' : ''}`); [523, 659, 784].forEach((f, i) => setTimeout(snd, i * 70, f, .16, 'triangle', .1));
  }
}

function finish(ok) {
  if (run.over) return; run.over = true; mode = 'end';
  if (ok) run.score += run.lives * 500;
  const t = tr.def, before = medal(t), cash = Math.round(run.score / 40) + run.coins * 5, rec = ok && run.score > (save.best[t.id] || 0);
  if (rec) save.best[t.id] = run.score; save.cash += cash; store();
  const m = medal(t), i = TRACKS.indexOf(t), names = ['нет', 'бронза', 'серебро', 'золото'];
  modal(ok ? (rec ? 'Новый рекорд' : 'Финиш') : 'Сход с трассы',
    `<div class="sum"><span>Очки${ok && run.lives ? ` (+${run.lives * 500} за сохранённые попытки)` : ''}</span><b>${fmt(run.score)}</b></div><div class="sum"><span>Лучший прыжок</span><b>${fmt(run.bestJump)}</b></div><div class="sum"><span>Трюков</span><b>${run.tricks}</b></div><div class="sum"><span>Медаль трассы</span><b>${names[m]}</b></div><div class="sum"><span>Заработано</span><b>${fmt(cash)} $</b></div>` +
    (!before && m && TRACKS[i + 1] ? `<p>Открыта трасса «${TRACKS[i + 1].name}».</p>` : ok ? (m < 3 ? `<p>До следующей медали: ${fmt(t.medals[m] - (save.best[t.id] || 0))}.</p>` : '') : '<p>Рекорд засчитывается только на финише.</p>'),
    [['Ещё раз', start], ['Гараж', toMenu]]);
}
function modal(title, body, acts) {
  $('mt').textContent = title; $('mb').innerHTML = body; $('ma').replaceChildren(...acts.map(([n, f]) => { const b = document.createElement('button'); b.className = 'cta'; b.textContent = n; b.onclick = f; return b; }));
  $('modal').classList.add('on'); $('ma').firstChild.focus();
}
function pause() {
  if (mode === 'ride') { mode = 'pause'; modal('Пауза', '<p>Трасса подождёт.</p>', [['Дальше', pause], ['Заново', start], ['Гараж', toMenu]]); }
  else if (mode === 'pause') { mode = 'ride'; $('modal').classList.remove('on'); }
}

/* ---------- физика, фиксированный шаг ---------- */
let prevP = null;
function step(dt) {
  time += dt; shake *= .955; flash = Math.max(0, flash - dt * 2.4);
  if (p.dead) { stepRag(dt); p.dead -= dt; if (p.dead <= 0) { p.dead = 0; respawn(); } return; }
  prevP = { x: p.x, y: p.y, d: p.d, ang: p.ang, yaw: p.yaw }; p.safe = Math.max(0, p.safe - dt);
  const boost = key.boost && run.flow > 0 && !run.over, st = (key.right ? 1 : 0) - (key.left ? 1 : 0); if (boost) { run.flow = Math.max(0, run.flow - 34 * dt); if (Math.random() < .5) { at(p.x - 38, p.d, p.y - 14, tv); sparks(1, '#ffb02e', tv, 1.6); } }
  // руление: вбок по полотну, край мягко возвращает
  const wd = p.air ? (fresh.left || fresh.right ? 0 : st * 150) : st * clamp(Math.abs(p.v) * .55, 0, 330); p.vd += (wd - p.vd) * Math.min(1, dt * (p.air ? 1.2 : 7)); p.d += p.vd * dt; const lim = HALF - 22; if (Math.abs(p.d) > lim) { p.d = clamp(p.d, -lim, lim); if (p.vd * p.d > 0) p.vd = 0; if (!p.air) p.v *= 1 - .25 * dt; }
  p.turn += (clamp(p.vd / 330, -1, 1) - p.turn) * Math.min(1, dt * 9);
  if (!p.air) {
    const a = slopeBack(p.x); let v = p.v; const top = boost ? phys.max * 1.3 : phys.max;
    v += G * .55 * Math.sin(a) * dt;
    const pedal = key.gas || boost;
    if (pedal && v < top) v += (phys.acc * (v < 260 ? 2.2 : 1 - .6 * v / top) + (boost ? 700 : 0)) * dt;
    if (key.back) { v -= Math.min(Math.max(v, 0), 780 * dt); if (v > 200 && Math.random() < .35) puff(1, 0, 2.4); }
    v -= v * .05 * dt; if (v > top) v -= (v - top) * 2.4 * dt;
    p.v = v = clamp(v, -220, 1500); if (v > 420 && Math.random() < .07 + Math.abs(p.turn) * .3) puff(1, 0, 1.2, .4);
    const nx = Math.max(60, p.x + v * Math.cos(a) * dt), vx = v * Math.cos(a), vy = v * Math.sin(a), by = p.y + vy * dt + G / 2 * dt * dt, gy = tr.H(nx);
    p.x = nx;
    if (gy - by > .35 && v > 60) { p.y = by; takeoff(vx, vy + G * dt); } else p.y = gy;
    p.ang += norm(slopeMid(p.x) - p.ang) * Math.min(1, dt * 26); p.off = Math.max(0, p.off - dt * 9); p.yaw *= 1 - Math.min(1, dt * 7);
    if (key.jump) p.charge = Math.min(1, p.charge + dt / .3);
    if (pedal) p.crank += (4 + v * .009) * dt; else { const e = norm(p.crank * 2) / 2; p.crank -= e * Math.min(1, dt * 5); }
    p.lean += ((key.gas ? .5 : 0) - (key.back ? .7 : 0) - p.lean) * dt * 8;
    run.idle += dt; if (run.idle > 7 && run.mult > 1) { run.mult = 1; }
    if (tr.inGap(p.x) && p.y > tr.inGap(p.x).y - 5) return crash('Недолёт');
  } else {
    p.airT += dt; p.vy += G * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.off = Math.min(1, p.off + dt * 7);
    const dir = (fresh.gas && key.gas ? 1 : 0) - (key.back ? 1 : 0), sp = (fresh.right && key.right ? 1 : 0) - (fresh.left && key.left ? 1 : 0);
    // без ввода байк мягко доворачивается к склону приземления
    const want = dir ? dir * phys.spin : p.airT > .05 ? clamp(norm(slopeMid(p.x + p.vx * .25) - p.ang) * 2.4, -1.5, 1.5) : 0;
    p.av += (want - p.av) * Math.min(1, dt * 9); p.ang += p.av * dt; p.rot += p.av * dt; p.lean += (dir * .6 - p.lean) * dt * 6;
    const yw = sp ? sp * phys.spin * .95 : clamp((Math.round(p.yaw / TAU) * TAU - p.yaw) * 4, -4, 4); p.yv += (yw - p.yv) * Math.min(1, dt * 9); p.yaw += p.yv * dt; { const e = norm(p.crank * 2) / 2; p.crank -= e * Math.min(1, dt * 6); }
    stepTrick(dt); if (boost) p.vx += 260 * dt;
    const g = tr.H(p.x);
    if (p.y >= g) { const gap = tr.inGap(p.x); if (gap || p.y - g > 46) return crash('Недолёт'); land(slopeMid(p.x)); if (p.dead) return; }
  }
  p.wheel += (p.air ? p.vx : p.v) / M / FRAME[bike.type].R * dt;
  p.compV += (-p.comp * 170 - p.compV * 15) * dt; p.comp = clamp(p.comp + p.compV * dt, -.3, 1.4);
  for (const k of tr.coins) if (!k.got && Math.abs(k.x - p.x) < 52 && Math.abs(k.d - p.d) < 62 && Math.abs(k.y - (p.y - 45)) < 70) { k.got = true; run.coins++; snd(880, .1, 'square', .04, 1320); at(k.x, k.d, k.y, tv); sparks(9, '#ffc23c', tv, 4); }
  if (!p.safe) for (const r of tr.rocks) { const dx = Math.abs(r.x - p.x); if (dx < 34 && p.y > tr.H(r.x) - 34) { const dd = Math.abs(r.d - p.d); if (dd < 36) return crash('Препятствие!'); if (dd < 75 && !r.near && p.v > 420) { r.near = true; run.score += 100; run.flow = Math.min(100, run.flow + 8); call('Впритирку <b>+100</b>'); } } }
  if (p.x > tr.finish) finish(true);
}

/* ---------- сцена из состояния ---------- */
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), aX = V(1, 0, 0), aY = V(0, 1, 0), aZ = V(0, 0, 1), up = V(0, 1, 0);
function pose3d(k, dt) {
  const o = prevP || p, x = lerp(o.x, p.x, k), y = lerp(o.y, p.y, k), d = lerp(o.d, p.d, k), ang = lerp(o.ang, p.ang, k), yaw = lerp(o.yaw, p.yaw, k), s = x / M, dm = d / M, C = .85, t = p.tr, T = t && TRICKS[t.id];
  const bankA = Math.atan((tr.extra(s, dm + .1) - tr.extra(s, dm - .1)) / .2), roll = p.turn * .42 * (1 - p.off * .5) - bankA * (1 - p.off);
  const g = b3.group; tr.world(s, dm, -y / M + tr.extra(s, dm), g.position);
  qA.setFromAxisAngle(aY, -tr.head(s) - yaw - p.turn * .1).multiply(qB.setFromAxisAngle(aZ, -ang)).multiply(qB.setFromAxisAngle(aX, roll)); g.quaternion.copy(qA);
  // на земле вращаемся вокруг точки контакта, в воздухе вокруг центра масс
  up.set(0, 1, 0).applyQuaternion(qA).lerp(aY, p.off); g.position.addScaledVector(up, C); b3.inner.position.y = -C;
  const e = t && !T.hold ? smooth(clamp(t.t, 0, 1)) * TAU : 0, whip = t?.id === 'whip' ? e : 0, bar = t?.id === 'bar' ? e : 0, comp = clamp(p.comp + .12, 0, 1), tuck = p.air ? clamp(p.airT * 3, 0, 1) * .55 : 0;
  b3.bk.set({ crank: p.crank, wheel: p.wheel, comp: p.air ? 0 : comp, whip, bar, steer: p.turn * .16 });
  rider.pose({ crouch: clamp(.22 + p.charge * .75 + p.comp * .8 + tuck, 0, 1.25), lean: p.lean, turn: p.turn, sup: t?.id === 'sup' ? smooth(t.ext) : 0, noh: t?.id === 'noh' ? smooth(t.ext) : 0, whip, bar, air: p.air, t: time, look: p.air ? 0 : .08 }, b3.bk);
  return { x, y, d };
}
const cv = {}, look = V(0, 0, 0);
function chase(q, dt) {
  const k = r => 1 - Math.exp(-dt * r), sp = Math.abs(p.air ? p.vx : p.v), jumpy = cv.jump || !cv.set; cv.set = true; cv.jump = false;
  const h = p.air ? clamp((tr.H(p.x) - p.y) / M, 0, 6) : 0, boost = key.boost && run.flow > 0, dist = 3.25 + sp / 900 * .75 + h * .13 + (boost ? .5 : 0), sl = Math.tan(clamp(slopeMid(q.x - 100), -.2, .5));
  const y = -q.y / M + tr.extra(q.x / M, q.d / M); if (jumpy) Object.assign(cv, { d: q.d / M, y, dist, slope: sl, side: 0 });
  cv.d += (q.d / M * .82 - cv.d) * k(6); cv.y += (y - cv.y) * k(p.air ? 9 : 14); cv.dist += (dist - cv.dist) * k(3); cv.slope += (sl - cv.slope) * k(3); cv.side += ((p.air && p.plan > .95 && !calm ? 1.7 : 0) - cv.side) * k(2.2);
  const s = q.x / M, cs = s - cv.dist, cd = cv.d + cv.side; let cy = cv.y + 1.6 + cv.slope * cv.dist * .62 - cv.side * .35; const g = Math.abs(cd) < HW ? tr.surf(cs, cd) : world.land(cs, cd); cy = Math.max(cy, g + .7);
  tr.world(cs, cd, cy, cam.position); tr.world(s + 3.2, cv.d * .92, cv.y + 1.0 - cv.slope * 2.2, look);
  if (cv.intro > 0) { cv.intro = Math.max(0, cv.intro - dt / 2.1); const e = smooth(cv.intro), a = e * 2.5, r = lerp(cv.dist, 2.7, e); tr.world(s - Math.cos(a) * r, q.d / M + Math.sin(a) * r, lerp(cy, y + .8, e), cam.position); tr.world(s + lerp(3.2, 0, e), q.d / M, lerp(look.y, y + .95, e), look); }
  if (shake > .004) cam.position.add(tv.set((Math.random() - .5) * shake, (Math.random() - .5) * shake, (Math.random() - .5) * shake));
  cam.up.set(0, 1, 0); cam.lookAt(look); if (!calm) cam.rotateZ(-p.turn * .035);
  const fov = (stage.aspect < 1 ? 74 : 58) + clamp((sp - 300) / 700, 0, 1) * 14 + (boost ? 9 : 0) - cv.intro * 14; cv.fov += (fov - cv.fov) * (jumpy ? 1 : k(4)); cam.fov = cv.fov;
}
function crashCam(dt) { const h = rider.J.hip; crashG.localToWorld(look.copy(h)); const a = tr.head(p.x / M) + .5, r = 5.4; tv.set(look.x - Math.cos(a) * r, look.y + 2.2, look.z - Math.sin(a) * r); const s = p.x / M + h.x - 4.6, gy = Math.max(tr.surf(clamp(s, 0, tr.len), 0), world.land(s, HW)); tv.y = Math.max(tv.y, Math.min(gy + 1, look.y + 4)); cam.position.lerp(tv, 1 - Math.exp(-dt * 3.5)); cam.up.set(0, 1, 0); cam.lookAt(look); cam.fov += (54 - cam.fov) * dt * 3; }

/* гараж: байк крутится сам, его можно повернуть мышью */
let spin = -.35, spinV = .22, drag = null;
$('cv').addEventListener('pointerdown', e => { if (mode === 'menu') { drag = e.clientX; $('cv').setPointerCapture(e.pointerId); } });
$('cv').addEventListener('pointermove', e => { if (drag !== null) { spinV = (e.clientX - drag) * .5; spin += (e.clientX - drag) * .009; drag = e.clientX; } });
for (const t of ['pointerup', 'pointercancel']) $('cv').addEventListener(t, () => { drag = null; });
function menuCam(dt) {
  const tall = stage.w < 820 && stage.h > 520, wide = stage.aspect;
  if (tab === 'tracks') { // облёт выбранной трассы
    const s = 26 + (time * 7) % (tr.len - 160); tr.world(s, Math.sin(time * .17) * 4, Math.max(tr.surf(s, 0), tr.surf(s + 5, 0), tr.surf(s - 5, 0)) + 4.2, tv); if (cv.fly && Math.abs(cv.fly - s) < 30) { cam.position.x = tv.x; cam.position.z = tv.z; cam.position.y += (tv.y - cam.position.y) * (1 - Math.exp(-dt * 1.4)); } else cam.position.copy(tv); cv.fly = s;
    tr.world(s + 26, 0, tr.surf(s + 26, 0) + 2, look); cv.look ??= look.clone(); cv.look.lerp(look, cv.look.distanceTo(look) > 40 ? 1 : 1 - Math.exp(-dt * 2)); cam.up.set(0, 1, 0); cam.lookAt(cv.look); cam.fov = 62;
  } else { cam.up.set(0, 1, 0); cam.position.set(0, tall ? 1.15 : .95, tall ? 4.6 : 4.1); cam.lookAt(0, .56, 0); cam.fov = 38; }
  garage.word.position.y = stage.h < 620 ? 1.05 : 1.93; garage.word.visible = !tall;
  // сдвигаем центр кадра из-под панели
  if (tall) cam.setViewOffset(stage.w, stage.h, 0, stage.h * .3, stage.w, stage.h); else cam.setViewOffset(stage.w, stage.h, tab === 'tracks' ? 0 : Math.min(230, stage.w * .2), stage.h < 620 ? stage.h * .17 : stage.h * .06, stage.w, stage.h);
  if (tall) cam.fov = tab === 'tracks' ? 70 : 2 * Math.atan(Math.tan(.31) / Math.min(1, wide * 1.35)) * 57.3 * .88;
}

let last = {};
function put(id, v, f) { if (last[id] !== v) { last[id] = v; f($(id), v); } }
const text = (e, v) => { e.textContent = v; }, width = (e, v) => { e.firstElementChild.style.width = v + '%'; };
function hud(force) {
  if (force) last = {};
  put('score', fmt(run.score), text); put('mult', run.mult > 1 ? '×' + run.mult : '', text); put('cash', run.coins * 5, text);
  put('spd', Math.round(Math.abs(p.air ? p.vx : p.v) / M * 3.6), text); put('flow', Math.round(run.flow), width); put('prog', Math.round(p.x / tr.finish * 200) / 2, width);
  put('lives', run.lives, e => { e.innerHTML = Array.from({ length: run.maxLives }, (_, i) => `<i class="${i < run.lives ? '' : 'off'}"></i>`).join(''); });
  const deg = (a, n) => Math.abs(a) > 1.2 ? [n + ' ' + Math.round(Math.abs(a) * 18 / Math.PI) * 10 + '°'] : [], live = p.air && !p.dead ? [...deg(p.rot, 'Сальто'), ...deg(p.yaw, 'Спин'), ...p.log.map(l => l.name).slice(-3)].join(' + ') : '';
  put('air', live, text);
}

let prev = 0, acc = 0, slowN = 0, cool = 3;
const fx = { blur: 0, flash: 0, bloom: .2 };
function render(dt) {
  if (mode === 'menu') {
    if (!drag) { spinV += (.22 - spinV) * dt * 1.5; if (!calm && drag === null) spin += Math.max(spinV, -.5) * dt; }
    menuCam(dt); const w = tab === 'tracks'; cam.aspect = stage.aspect; cam.updateProjectionMatrix(); R.toneMappingExposure = w ? world.skin.exp : .95; fx.blur = fx.flash = 0; fx.bloom = w ? world.skin.bloom : .12; fx.noAO = false;
    if (w) { b3 && (b3.group.visible = false); world.step(dt, time, cv.fly, cam); world.light(look, cam); world.pix(stage.h * R.getPixelRatio()); } else garage.step(dt, spin);
    return stage.render(w ? world.scene : garage.scene, cam, fx, dt);
  }
  cam.clearViewOffset(); b3.group.visible = true;
  if (p.dead && rag) { rider.place(); crashCam(dt); } else { const q = pose3d(mode === 'ride' ? acc / DT : 1, dt); chase(q, dt); }
  cam.aspect = stage.aspect; cam.updateProjectionMatrix(); const sp = p.dead ? 0 : Math.abs(p.air ? p.vx : p.v), boost = key.boost && run.flow > 0;
  world.step(mode === 'pause' ? 0 : dt * slow, time, p.x / M, cam); p.dead ? world.light(look, cam) : world.light(b3.group.position, cam); world.pix(stage.h * R.getPixelRatio());
  R.toneMappingExposure = world.skin.exp; fx.blur = calm ? 0 : clamp((sp - 520) / 700, 0, 1) * .09 + (boost ? .1 : 0); fx.flash = flash; fx.bloom = world.skin.bloom; stage.render(world.scene, cam, fx, dt);
}
function frame(now) {
  requestAnimationFrame(frame); if (manual) return;
  const raw = (now - prev) / 1000 || 0, dt = Math.min(.05, raw); prev = now;
  // разрешение снижается само, если кадры не успевают
  if (mode === 'ride' && raw < .5) { cool -= raw; slowN = raw > 1 / 38 ? slowN + 1 : Math.max(0, slowN - 1); if (slowN > 50 && cool < 0) { stage.slower(); slowN = 0; cool = 3; } }
  if (mode === 'ride') { slow += ((p.dead ? (p.dead > 1.25 ? .35 : 1) : p.tr && p.plan > 1.1 && !calm ? .72 : 1) - slow) * Math.min(1, dt * 7); acc += dt * slow; while (acc >= DT && mode === 'ride') { step(DT); acc -= DT; } hud(); } else if (mode !== 'pause' && !calm) time += dt;
  hum(); render(dt);
}

/* ---------- меню ---------- */
const bikeRow = b => { const own = save.bikes.includes(b.id); return `<button class="item" data-bike="${b.id}" aria-pressed="${view.id === b.id}" style="--c:${b.color}"><i></i><span><b>${b.brand} ${b.model}</b><small>${b.cls}</small></span><em>${save.bike === b.id ? 'Выбран' : own ? 'В гараже' : fmt(b.price) + ' $'}</em></button>`; };
const partRow = (s, q) => { const own = save.parts.includes(q.id), on = save.fit[s.id] === q.id; return `<button class="item" data-part="${q.id}" data-slot="${s.id}" aria-pressed="${on}" style="--c:${on ? '#ffd52e' : '#d9c7b4'}" ${!own && save.cash < q.price ? 'disabled' : ''}><i></i><span><b>${q.brand}</b><small>${q.text}</small></span><em>${on ? 'Стоит' : own ? 'Поставить' : fmt(q.price) + ' $'}</em></button>`; };
const trackRow = (t, i) => { const m = medal(t); return `<button class="item" data-track="${t.id}" aria-pressed="${save.track === t.id}" style="--c:${['#d9c7b4', '#b8703a', '#a9b4ba', '#f0b90f'][m]}" ${isOpen(i) ? '' : 'disabled'}><i></i><span><b>${t.name}</b><small>${isOpen(i) ? t.text : `Нужна бронза: «${TRACKS[i - 1].name}»`}</small></span><em>${save.best[t.id] ? fmt(save.best[t.id]) : ''}</em></button>`; };
const QN = ['Быстро', 'Красиво', 'Ультра'], QT = ['Для телефонов и слабых видеокарт', 'Сглаживание, свечение, трава', 'Мягкие тени в углах, полная детализация'];
const helpHtml = () => `<h3>Графика</h3>${QN.map((n, i) => `<button class="item" data-q="${i}" aria-pressed="${save.q === i}" style="--c:${['#d9c7b4', '#17706f', '#d63d22'][i]}"><i></i><span><b>${n}</b><small>${QT[i]}</small></span><em></em></button>`).join('')}<button class="item" data-mute="1" style="--c:#0d5c5a"><i></i><b>Звук</b><em>${save.mute ? 'Выключен' : 'Включён'}</em></button><h3>Управление</h3><dl><dt>W / ↑</dt><dd>газ, в воздухе сальто вперёд</dd><dt>S / ↓</dt><dd>тормоз, в воздухе сальто назад</dd><dt>A D / ← →</dt><dd>руль, в воздухе вращение 360</dd><dt>Пробел</dt><dd>зажми и отпусти на кромке: прыжок выше</dd><dt>Z / J</dt><dd>барспин</dd><dt>X / K</dt><dd>тейлвип</dd><dt>C / L</dt><dd>супермен, держать</dd><dt>V / I</dt><dd>без рук, держать</dd><dt>Shift</dt><dd>ускорение за счёт потока</dd><dt>Esc, R, M</dt><dd>пауза, рестарт, звук</dd></dl><p>Для сальто вперёд и 360 нажми клавишу заново уже в воздухе. Разные трюки в одном прыжке умножают очки.</p>`;
function menu() {
  $('bank').textContent = fmt(save.cash); document.body.dataset.tab = tab;
  const own = save.bikes.includes(view.id), s = statsOf(view), t = $('list').scrollTop;
  $('bikeInfo').innerHTML = `<h2>${view.brand} ${view.model}</h2><p>${view.cls}</p><div class="stats">${Object.keys(STATS).map(k => `<div class="stat"><span>${STATS[k]}</span><i style="--v:${Math.min(100, s[k] / 13 * 100)}%"></i></div>`).join('')}</div>`;
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.t === tab);
  $('list').innerHTML = tab === 'bikes' ? BIKES.map(bikeRow).join('') : tab === 'parts' ? SLOTS.map(q => `<h3>${q.name}</h3>` + q.parts.map(x => partRow(q, x)).join('')).join('') : tab === 'tracks' ? TRACKS.map(trackRow).join('') : helpHtml();
  $('list').scrollTop = t;
  const g = $('go'); g.classList.toggle('buy', !own); g.disabled = !own && save.cash < view.price;
  g.textContent = own ? 'Поехали' : save.cash < view.price ? `Не хватает ${fmt(view.price - save.cash)} $` : `Купить за ${fmt(view.price)} $`;
}
$('tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; const go = () => { tab = b.dataset.t; cv.fly = 0; $('list').scrollTop = 0; menu(); }; if (b.dataset.t === 'tracks' && tab !== 'tracks') veil(() => { build(); reset(); go(); }); else go(); };
$('list').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset; wake();
  if (d.bike && d.bike !== view.id) { view = bikeOf(d.bike); garage.show(view); spin = -.9; spinV = 2.2; if (save.bikes.includes(d.bike)) save.bike = d.bike; }
  if (d.part) { const q = SLOTS.find(s => s.id === d.slot).parts.find(x => x.id === d.part); if (!save.parts.includes(q.id)) { if (save.cash < q.price) return; save.cash -= q.price; save.parts.push(q.id); save.fit[d.slot] = q.id; } else save.fit[d.slot] = save.fit[d.slot] === q.id ? null : q.id; }
  if (d.track && d.track !== save.track) { save.track = d.track; veil(() => { build(); reset(); cv.fly = 0; }); }
  if (d.q) { save.q = +d.q; stage.quality(save.q); }
  if (d.mute) save.mute = !save.mute;
  snd(420, .07, 'sine', .08, 620); store(); menu();
  const k = Object.keys(d)[0]; $('list').querySelector(`[data-${k}="${d[k]}"]`)?.focus({ preventScroll: true });
};
$('go').onclick = () => {
  if (save.bikes.includes(view.id)) return start();
  if (save.cash >= view.price) { save.cash -= view.price; save.bikes.push(view.id); save.bike = view.id; store(); wake(); snd(520, .3, 'triangle', .12, 1040); spinV = 7; menu(); }
};
$('pauseBtn').onclick = pause;

/* ---------- управление ---------- */
const MAP = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'back', KeyS: 'back', ArrowRight: 'right', KeyD: 'right', ArrowLeft: 'left', KeyA: 'left', Space: 'jump', KeyZ: 'bar', KeyJ: 'bar', KeyX: 'whip', KeyK: 'whip', KeyC: 'sup', KeyL: 'sup', KeyV: 'noh', KeyI: 'noh', ShiftLeft: 'boost', ShiftRight: 'boost' };
function press(k, on) { if (!!key[k] === on) return; key[k] = on; if (on && p?.air) fresh[k] = true; if (on && TRICKS[k]) trick(k); if (k === 'jump' && !on) jump(); }
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyM' && !e.repeat) { save.mute = !save.mute; store(); if (mode === 'menu') menu(); }
  if (e.code === 'Escape' && !e.repeat) return pause();
  if (e.code === 'KeyR' && !e.repeat && (mode === 'ride' || mode === 'end' || mode === 'pause')) return start();
  if (mode === 'ride' && MAP[e.code]) { e.preventDefault(); if (!e.repeat) press(MAP[e.code], true); }
});
addEventListener('keyup', e => { if (MAP[e.code]) press(MAP[e.code], false); });
addEventListener('blur', () => { for (const k in key) key[k] = false; if (mode === 'ride' && !manual) pause(); });
if (touch) document.body.classList.add('is-touch');
for (const b of document.querySelectorAll('#touch button')) {
  const set = on => { b.classList.toggle('on', on); press(b.dataset.k, on); };
  b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); set(true); };
  b.onpointerup = b.onpointercancel = () => set(false); b.oncontextmenu = e => e.preventDefault();
}

garage = makeGarage(R); stage.quality(save.q); garage.show(view); addEventListener('resize', stage.size); menu();
tr = makeTrack(trackOf(save.track)); reset(); document.body.dataset.screen = 'menu'; requestAnimationFrame(frame);
window.FR = { step, start: () => { manual = true; begin(); cv.intro = 0; }, press, save, render: (dt = 1 / 60) => render(dt), chase: () => { cv.jump = true; }, set manual(v) { manual = v; }, get info() { return R.info.render; }, get s() { return { mode, p, run, tr, phys, world, stage, cam, rider, b3, cv }; } }; // для автотестов
}
