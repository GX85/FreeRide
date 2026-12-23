'use strict';
{
const $ = id => document.getElementById(id), cv = $('cv'), c = cv.getContext('2d'), DT = 1 / 120, TAU = Math.PI * 2;
const norm = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, fmt = n => Math.round(n).toLocaleString('ru-RU');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- сохранение ---------- */
const KEY = 'freeride-save-1';
const save = { cash: 0, bikes: ['kink'], bike: 'kink', parts: [], fit: {}, track: 'forest', best: {}, mute: false };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* хранилище недоступно: играем без него */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* см. выше */ } };
const bikeOf = id => BIKES.find(b => b.id === id), trackOf = id => TRACKS.find(t => t.id === id);
const medal = t => t.medals.filter(m => (save.best[t.id] || 0) >= m).length;
const open = i => i === 0 || medal(TRACKS[i - 1]) > 0;
const fitted = () => SLOTS.flatMap(s => s.parts.filter(p => save.fit[s.id] === p.id));
function statsOf(b) { const s = { ...b.s }; for (const p of fitted()) for (const k in p.add) s[k] += p.add[k]; return s; }

/* ---------- звук ---------- */
let ac;
function snd(f, d = .12, type = 'triangle', vol = .12, to = f) {
  if (save.mute || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
}
const wake = () => { try { ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume().catch(() => {}); } catch { /* без звука */ } };

/* ---------- состояние заезда ---------- */
let mode = 'menu', tr, p, run, bike, view = bikeOf(save.bike), phys, dust = [], cam = { x: 0, y: 0, z: 1 }, time = 0, shake = 0, tab = 'bikes';
const key = {};

function setup() {
  tr = makeTrack(trackOf(save.track)); bike = bikeOf(save.bike);
  const s = statsOf(bike), f = fitted();
  phys = { max: 640 + s.speed * 28, acc: 260 + s.accel * 24, spin: 5 + s.spin * .36, hit: 800 + s.susp * 56, pop: 220 + s.pop * 20, ang: .85 + f.reduce((a, q) => a + (q.angle || 0), 0) };
  const lives = 3 + f.reduce((a, q) => a + (q.life || 0), 0);
  run = { score: 0, coins: 0, mult: 1, idle: 0, flow: 30, lives, maxLives: lives, tricks: 0, bestJump: 0, over: false };
  p = { x: 260, y: tr.H(260), vx: 0, vy: 0, v: 0, ang: 0, av: 0, air: false, airT: 0, rot: 0, off: 0, log: [], tr: null, next: null, charge: 0, comp: 0, compV: 0, crank: 0, wheel: 0, lean: 0, dead: 0 };
  dust = []; cam.x = p.x; cam.y = p.y; cam.z = 1;
}
const slopeBack = x => Math.atan2(tr.H(x) - tr.H(x - 6), 6), slopeMid = x => Math.atan2(tr.H(x + 10) - tr.H(x - 10), 20);

function start() { wake(); setup(); mode = 'ride'; document.body.dataset.screen = 'ride'; $('modal').classList.remove('on'); $('call').className = ''; for (const k in key) key[k] = false; document.activeElement?.blur(); hud(true); }
function toMenu() { mode = 'menu'; document.body.dataset.screen = 'menu'; $('modal').classList.remove('on'); setup(); view = bike; menu(); }
function call(html, bad) { const e = $('call'); e.innerHTML = html; e.className = ''; void e.offsetWidth; e.className = 'on' + (bad ? ' bad' : ''); }
function puff(x, y, n, col, sp = 160) { for (let i = 0; i < n; i++) dust.push({ x, y, vx: (Math.random() - .6) * sp, vy: -Math.random() * sp * .7, r: 4 + Math.random() * 9, t: .7, col }); if (dust.length > 160) dust.splice(0, dust.length - 160); }

function takeoff(vx, vy) { p.air = true; p.airT = 0; p.rot = 0; p.log = []; p.tr = p.next = null; p.vx = vx; p.vy = vy; }
function jump() {
  if (mode !== 'ride' || p.dead || run.over) return;
  if (!p.air) { const a = slopeBack(p.x), k = phys.pop * (.5 + .5 * p.charge); takeoff(p.v * Math.cos(a), p.v * Math.sin(a) - k); p.y -= 1; snd(180, .16, 'triangle', .14, 420); }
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

function crash(why) {
  p.dead = 1.5; p.air = true; run.lives--; run.mult = 1; run.flow = Math.max(0, run.flow - 25); shake = calm ? 0 : 14;
  p.bx = { x: p.x + 20, y: p.y, vx: p.vx * .6 + 80, vy: -340, a: p.ang, av: 7 }; p.rx = { x: p.x, y: p.y, vx: p.vx * .45, vy: -260, a: p.ang, av: 5 };
  puff(p.x, p.y, 26, SKIN[tr.def.id].soil[0], 380); snd(140, .4, 'sawtooth', .16, 40); call(why, true);
}
function respawn() {
  if (run.lives <= 0) return finish(false);
  const x = tr.safe.find(s => s >= p.x - 60) ?? tr.finish - 300;
  Object.assign(p, { x, y: tr.H(x), v: 460, vx: 460, vy: 0, ang: slopeMid(x), av: 0, air: false, rot: 0, off: 0, tr: null, next: null, log: [], charge: 0, dead: 0, comp: 0, compV: 0 });
}

function land(a) {
  const d = norm(p.ang - a), vn = -p.vx * Math.sin(a) + p.vy * Math.cos(a), v = p.vx * Math.cos(a) + p.vy * Math.sin(a), q = p.tr;
  if (p.airT > .14) {
    if (Math.abs(d) > phys.ang) return crash(d < 0 ? 'Перекрутил назад' : 'Воткнулся рулём');
    if (vn > phys.hit) return crash('Слишком жёстко');
    if (q && (TRICKS[q.id].hold ? q.ext > .5 : q.t < .82)) return crash('Не успел докрутить');
    if (q && !TRICKS[q.id].hold) p.log.push({ id: q.id, name: TRICKS[q.id].name, pts: TRICKS[q.id].pts });
    const flips = Math.floor((Math.abs(p.rot) + .75) / TAU);
    if (flips) p.log.unshift({ id: p.rot < 0 ? 'back' : 'front', name: (flips > 1 ? ['', '', 'Двойной ', 'Тройной '][Math.min(flips, 3)] : '') + (flips > 1 ? (p.rot < 0 ? 'бэкфлип' : 'фронтфлип') : p.rot < 0 ? 'Бэкфлип' : 'Фронтфлип'), pts: 500 * flips * flips });
    score(Math.abs(d) < .2);
    if (vn > 250) { puff(p.x, p.y, 10, SKIN[tr.def.id].soil[0]); snd(95, .16, 'sine', .22, 45); shake = calm ? 0 : vn / 160; }
    p.v = v * (Math.abs(d) > .45 ? .75 : 1);
  } else p.v = v;
  p.v = Math.max(p.v, 60); p.compV += vn / 75; p.air = false; p.y = tr.H(p.x); p.tr = p.next = null; p.rot = 0; p.av = 0;
}
function score(perfect) {
  let sum = 0; const kinds = new Set(), n = {}, names = [];
  for (const l of p.log) { n[l.id] = (n[l.id] || 0) + 1; sum += l.pts / n[l.id]; kinds.add(l.id); if (n[l.id] === 1) names.push(l); }
  if (p.airT > .8) sum += (p.airT - .5) * 120;
  if (!sum) return;
  if (kinds.size) { sum *= 1 + .5 * (kinds.size - 1); if (perfect) sum *= 1.25; }
  const pts = Math.round(sum * run.mult / 10) * 10; run.score += pts; run.bestJump = Math.max(run.bestJump, pts);
  if (kinds.size) {
    run.tricks += p.log.length; run.flow = Math.min(100, run.flow + 10 + sum / 40); run.idle = 0; run.mult = Math.min(5, run.mult + 1);
    call(names.map(l => l.name + (n[l.id] > 1 ? ' ×' + n[l.id] : '')).join(' + ') + `<br><b>+${fmt(pts)}</b>${perfect ? ' чисто!' : ''}`); [523, 659, 784].forEach((f, i) => setTimeout(snd, i * 70, f, .16, 'triangle', .1));
  }
}

function finish(ok) {
  if (run.over) return; run.over = true; mode = 'end';
  if (ok) run.score += run.lives * 500;
  const t = tr.def, before = medal(t), cash = Math.round(run.score / 60) + run.coins * 5, rec = ok && run.score > (save.best[t.id] || 0);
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
function step(dt) {
  time += dt;
  for (const d of dust) { d.t -= dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 260 * dt; } if (dust.length && dust[0].t <= 0) dust = dust.filter(d => d.t > 0);
  shake *= .95;
  if (p.dead) {
    for (const o of [p.bx, p.rx]) { o.vy += G * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.av * dt; const g = tr.H(o.x); if (o.y > g) { if (o.y - g > 50) { o.x -= o.vx * dt * 2; o.vx *= -.2; } else { o.y = g; o.vy *= -.35; o.vx *= .8; o.av *= .7; } } }
    p.dead -= dt; if (p.dead <= 0) { p.dead = 0; respawn(); } return;
  }
  const boost = key.boost && run.flow > 0 && !run.over; if (boost) { run.flow = Math.max(0, run.flow - 34 * dt); if (Math.random() < .3) puff(p.x - 30, p.y - 8, 1, '#ffd52e', 90); }
  if (!p.air) {
    const a = slopeBack(p.x); let v = p.v; const top = boost ? phys.max * 1.3 : phys.max;
    v += G * .55 * Math.sin(a) * dt;
    const pedal = key.right || boost;
    if (pedal && v < top) v += (phys.acc * (v < 260 ? 2.2 : 1 - .6 * v / top) + (boost ? 700 : 0)) * dt;
    if (key.left) v -= Math.min(Math.max(v, 0), 780 * dt);
    v -= v * .05 * dt; if (v > top) v -= (v - top) * 2.4 * dt;
    p.v = v = clamp(v, -220, 1500);
    const nx = Math.max(60, p.x + v * Math.cos(a) * dt), vx = v * Math.cos(a), vy = v * Math.sin(a), by = p.y + vy * dt + G / 2 * dt * dt, gy = tr.H(nx);
    p.x = nx;
    if (gy - by > .35 && v > 60) { takeoff(vx, vy + G * dt); p.y = by; } else p.y = gy;
    p.ang += norm(slopeMid(p.x) - p.ang) * Math.min(1, dt * 26); p.off = Math.max(0, p.off - dt * 9);
    if (key.jump) p.charge = Math.min(1, p.charge + dt / .3);
    if (pedal) p.crank += (6 + v * .012) * dt;
    p.lean += ((key.right ? .5 : 0) - (key.left ? .7 : 0) - p.lean) * dt * 8;
    run.idle += dt; if (run.idle > 7 && run.mult > 1) { run.mult = 1; }
    if (tr.inGap(p.x) && p.y > tr.inGap(p.x).y - 5) crash('Недолёт');
  } else {
    p.airT += dt; p.vy += G * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.off = Math.min(1, p.off + dt * 7);
    const dir = (key.right ? 1 : 0) - (key.left ? 1 : 0);
    // без ввода байк мягко доворачивается к склону приземления
    const want = dir ? dir * phys.spin : p.airT > .05 ? clamp(norm(slopeMid(p.x + p.vx * .25) - p.ang) * 2.4, -1.5, 1.5) : 0;
    p.av += (want - p.av) * Math.min(1, dt * 9); p.ang += p.av * dt; p.rot += p.av * dt; p.lean += (dir * .6 - p.lean) * dt * 6;
    stepTrick(dt); if (boost) p.vx += 260 * dt;
    const g = tr.H(p.x);
    if (p.y >= g) {
      const gap = tr.inGap(p.x);
      if (gap || p.y - g > 46) crash('Недолёт'); else land(slopeMid(p.x));
    }
  }
  p.wheel += (p.air ? p.vx : p.v) / GEO[bike.type].R * dt;
  p.compV += (-p.comp * 170 - p.compV * 15) * dt; p.comp = clamp(p.comp + p.compV * dt, -.3, 1.4);
  for (const k of tr.coins) if (!k.got && Math.abs(k.x - p.x) < 52 && Math.abs(k.y - (p.y - 45)) < 62) { k.got = true; run.coins++; snd(880, .1, 'square', .04, 1320); }
  if (p.x > tr.finish) finish(true);
}

/* ---------- кадр ---------- */
let W, H, dpr;
function size() { dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; }
addEventListener('resize', size); size();

function draw(dt) {
  const menuOn = mode === 'menu', tall = W < 820 && H > 520; let z, ax, ay;
  const fx = p.dead ? p.rx.x : p.x, fy = p.dead ? p.rx.y : p.y;
  if (menuOn) { z = tall ? Math.min(W / 230, H * .3 / 160) : Math.min((W - 500) / 230, H / 270); ax = tall ? W / 2 : (W - 460) / 2; ay = tall ? H * .3 : H * .56; cam.x = fx; cam.y = fy; }
  else {
    const h = p.air ? clamp((tr.H(p.x) - p.y) / 520, 0, .3) : 0, want = 1 - h - clamp((Math.abs(p.air ? p.vx : p.v) - 500) / 2600, 0, .2), k = 1 - Math.exp(-dt * 3);
    cam.z += (want - cam.z) * k; z = Math.max(Math.min(H / 640, W / 900), .5) * cam.z;
    cam.x += (fx - cam.x) * (1 - Math.exp(-dt * 14)); cam.y += (fy - cam.y) * (1 - Math.exp(-dt * 7)); ax = W * .33; ay = H * .6;
  }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawSky(c, W, H, tr.def.id, cam, time);
  const q = shake > .3 ? shake : 0;
  c.translate(ax + (Math.random() - .5) * q, ay + (Math.random() - .5) * q); c.scale(z, z); c.translate(-cam.x, -cam.y);
  const a = cam.x - ax / z - 20, b = cam.x + (W - ax) / z + 20, bot = cam.y + (H - ay) / z + 20;
  drawProps(c, tr, a, b); drawGround(c, tr, a, b, bot);
  if (a < 600) drawFlag(c, tr, menuOn ? 700 : 480, 'FREERIDE'); if (b > tr.finish - 200) drawFlag(c, tr, tr.finish, 'ФИНИШ');
  for (const k of tr.coins) if (!k.got && k.x > a && k.x < b) { c.save(); c.translate(k.x, k.y + Math.sin(time * 4 + k.x) * 3); c.scale(Math.cos(time * 3 + k.x * .01) * .85 + .15 || .1, 1); disc(c, '#b8790c', 0, 0, 14); disc(c, '#ffd52e', 0, 0, 11); c.fillStyle = '#b8790c'; c.fillRect(-2, -6, 4, 12); c.restore(); }
  for (const d of dust) { c.globalAlpha = clamp(d.t, 0, 1) * .8; disc(c, d.col, d.x, d.y, d.r * (1.6 - d.t)); } c.globalAlpha = 1;
  const B = menuOn ? view : bike;
  if (p.dead) {
    for (const [o, f] of [[p.bx, () => drawBike(c, B, { crank: 0, wheel: p.wheel })], [p.rx, () => drawRider(c, B, { crank: 0, loose: true, t: p.dead })]]) { c.save(); c.translate(o.x, o.y - 32); c.rotate(o.a); c.translate(0, 32); f(); c.restore(); }
  } else {
    // тень
    const gy = tr.H(p.x); c.globalAlpha = clamp(.35 - (gy - p.y) / 1400, .06, .35); c.fillStyle = '#000'; c.save(); c.translate(p.x, gy + 2); c.rotate(slopeMid(p.x)); c.beginPath(); c.ellipse(0, 0, 46, 5, 0, 0, 7); c.fill(); c.restore(); c.globalAlpha = 1;
    // на земле крутимся вокруг точки контакта, в воздухе вокруг центра масс
    const C = 44, k = p.off, cx = p.x + Math.sin(p.ang) * C * (1 - k), cy = p.y - lerp(Math.cos(p.ang), 1, k) * C, t = p.tr, d = t && TRICKS[t.id];
    const e = t && !d.hold ? smooth(clamp(t.t, 0, 1)) * TAU : 0, whip = t?.id === 'whip' ? e : 0, bar = t?.id === 'bar' ? e : 0, comp = clamp(p.comp, 0, 1);
    c.save(); c.translate(cx, cy); c.rotate(p.ang); c.translate(0, C);
    const o = { crank: p.crank, wheel: p.wheel, comp, whip, bar, crouch: clamp(p.charge + comp * .8 + (p.air ? .45 : 0), 0, 1.2) + (menuOn ? Math.sin(time * 2) * .05 : 0), lean: p.lean, sup: t?.id === 'sup' ? smooth(t.ext) : 0, noh: t?.id === 'noh' ? smooth(t.ext) : 0 };
    drawBike(c, B, o); if (!menuOn) drawRider(c, B, o); c.restore();
  }
}
let last = {};
function put(id, v, f) { if (last[id] !== v) { last[id] = v; f($(id), v); } }
const text = (e, v) => { e.textContent = v; }, width = (e, v) => { e.firstElementChild.style.width = v + '%'; };
function hud(force) {
  if (force) last = {};
  put('score', fmt(run.score), text); put('mult', run.mult > 1 ? '×' + run.mult : '', text); put('cash', run.coins * 5, text);
  put('spd', Math.round(Math.abs(p.air ? p.vx : p.v) * .062), text); put('flow', Math.round(run.flow), width); put('prog', Math.round(p.x / tr.finish * 200) / 2, width);
  put('lives', run.lives, e => { e.innerHTML = Array.from({ length: run.maxLives }, (_, i) => `<i class="${i < run.lives ? '' : 'off'}"></i>`).join(''); });
  const live = p.air && !p.dead ? [...(Math.abs(p.rot) > 1.2 ? [Math.round(Math.abs(p.rot) * 180 / Math.PI / 10) * 10 + '°'] : []), ...p.log.map(l => l.name).slice(-3)].join(' + ') : '';
  put('air', live, text);
}
let prev = 0, acc = 0;
function frame(now) {
  const dt = Math.min(.05, (now - prev) / 1000 || 0); prev = now;
  if (mode === 'ride') { acc += dt; while (acc >= DT && mode === 'ride') { step(DT); acc -= DT; } hud(); } else if (mode === 'menu' && !calm) time += dt;
  draw(dt); requestAnimationFrame(frame);
}

/* ---------- меню ---------- */
const bikeRow = b => { const own = save.bikes.includes(b.id); return `<button class="item" data-bike="${b.id}" aria-pressed="${view.id === b.id}" style="--c:${b.color}"><i></i><span><b>${b.brand} ${b.model}</b><small>${b.cls}</small></span><em>${save.bike === b.id ? 'Выбран' : own ? 'В гараже' : fmt(b.price) + ' $'}</em></button>`; };
const partRow = (s, q) => { const own = save.parts.includes(q.id), on = save.fit[s.id] === q.id; return `<button class="item" data-part="${q.id}" data-slot="${s.id}" aria-pressed="${on}" style="--c:${on ? '#ffd52e' : '#d9c7b4'}" ${!own && save.cash < q.price ? 'disabled' : ''}><i></i><span><b>${q.brand}</b><small>${q.text}</small></span><em>${on ? 'Стоит' : own ? 'Поставить' : fmt(q.price) + ' $'}</em></button>`; };
const trackRow = (t, i) => { const m = medal(t); return `<button class="item" data-track="${t.id}" aria-pressed="${save.track === t.id}" style="--c:${['#d9c7b4', '#b8703a', '#a9b4ba', '#f0b90f'][m]}" ${open(i) ? '' : 'disabled'}><i></i><span><b>${t.name}</b><small>${open(i) ? t.text : `Нужна бронза: «${TRACKS[i - 1].name}»`}</small></span><em>${save.best[t.id] ? fmt(save.best[t.id]) : ''}</em></button>`; };
const HELP = `<dl><dt>→ / D</dt><dd>крутить педали, в воздухе вращение вперёд</dd><dt>← / A</dt><dd>тормоз, в воздухе вращение назад</dd><dt>Пробел</dt><dd>зажми и отпусти на кромке: прыжок выше</dd><dt>Z / J</dt><dd>барспин</dd><dt>X / K</dt><dd>тейлвип</dd><dt>C / L</dt><dd>супермен, держать</dd><dt>V / I</dt><dd>без рук, держать</dd><dt>Shift</dt><dd>ускорение за счёт потока</dd><dt>Esc, R, M</dt><dd>пауза, рестарт, звук</dd></dl><p>Разные трюки в одном прыжке умножают очки. Приземляйся колёсами вдоль склона и заканчивай трюк до касания.</p><p><button class="item" data-mute style="--c:#0d5c5a"><i></i><b>Звук</b><em>MUTE</em></button></p>`;
function menu() {
  $('bank').textContent = fmt(save.cash);
  const own = save.bikes.includes(view.id), s = statsOf(view), t = $('list').scrollTop;
  $('bikeInfo').innerHTML = `<h2>${view.brand} ${view.model}</h2><p>${view.cls}</p><div class="stats">${Object.keys(STATS).map(k => `<div class="stat"><span>${STATS[k]}</span><i style="--v:${Math.min(100, s[k] / 13 * 100)}%"></i></div>`).join('')}</div>`;
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.t === tab);
  $('list').innerHTML = tab === 'bikes' ? BIKES.map(bikeRow).join('') : tab === 'parts' ? SLOTS.map(q => `<h3>${q.name}</h3>` + q.parts.map(x => partRow(q, x)).join('')).join('') : tab === 'tracks' ? TRACKS.map(trackRow).join('') : HELP.replace('MUTE', save.mute ? 'Выключен' : 'Включён');
  $('list').scrollTop = t;
  const g = $('go'); g.classList.toggle('buy', !own); g.disabled = !own && save.cash < view.price;
  g.textContent = own ? 'Поехали' : save.cash < view.price ? `Не хватает ${fmt(view.price - save.cash)} $` : `Купить за ${fmt(view.price)} $`;
}
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; $('list').scrollTop = 0; menu(); } };
$('list').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset; wake();
  if (d.bike) { view = bikeOf(d.bike); if (save.bikes.includes(d.bike)) save.bike = d.bike; }
  if (d.part) { const q = SLOTS.find(s => s.id === d.slot).parts.find(x => x.id === d.part); if (!save.parts.includes(q.id)) { if (save.cash < q.price) return; save.cash -= q.price; save.parts.push(q.id); save.fit[d.slot] = q.id; } else save.fit[d.slot] = save.fit[d.slot] === q.id ? null : q.id; }
  if (d.track) { save.track = d.track; const v = view; setup(); view = v; }
  if ('mute' in d) save.mute = !save.mute;
  snd(420, .07, 'sine', .08, 620); store(); menu();
  $('list').querySelector(d.bike ? `[data-bike="${d.bike}"]` : d.part ? `[data-part="${d.part}"]` : d.track ? `[data-track="${d.track}"]` : '[data-mute]')?.focus();
};
$('go').onclick = () => {
  if (save.bikes.includes(view.id)) return start();
  if (save.cash >= view.price) { save.cash -= view.price; save.bikes.push(view.id); save.bike = view.id; store(); wake(); snd(520, .3, 'triangle', .12, 1040); menu(); }
};
$('pauseBtn').onclick = pause;

/* ---------- управление ---------- */
const MAP = { ArrowRight: 'right', KeyD: 'right', ArrowUp: 'right', KeyW: 'right', ArrowLeft: 'left', KeyA: 'left', ArrowDown: 'left', KeyS: 'left', Space: 'jump', KeyZ: 'bar', KeyJ: 'bar', KeyX: 'whip', KeyK: 'whip', KeyC: 'sup', KeyL: 'sup', KeyV: 'noh', KeyI: 'noh', ShiftLeft: 'boost', ShiftRight: 'boost' };
function press(k, on) { if (key[k] === on) return; key[k] = on; if (on && TRICKS[k]) trick(k); if (k === 'jump' && !on) jump(); }
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyM' && !e.repeat) { save.mute = !save.mute; store(); if (mode === 'menu') menu(); }
  if (e.code === 'Escape' && !e.repeat) return pause();
  if (e.code === 'KeyR' && !e.repeat && (mode === 'ride' || mode === 'end' || mode === 'pause')) return start();
  if (mode === 'ride' && MAP[e.code]) { e.preventDefault(); if (!e.repeat) press(MAP[e.code], true); }
});
addEventListener('keyup', e => { if (MAP[e.code]) press(MAP[e.code], false); });
addEventListener('blur', () => { for (const k in key) key[k] = false; if (mode === 'ride') pause(); });
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('is-touch');
for (const b of document.querySelectorAll('#touch button')) {
  const set = on => { b.classList.toggle('on', on); press(b.dataset.k, on); };
  b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); set(true); };
  b.onpointerup = b.onpointercancel = () => set(false); b.oncontextmenu = e => e.preventDefault();
}

setup(); view = bike; menu(); requestAnimationFrame(frame);
window.FR = { step, start, press, save, snap() { cam.x = p.x; cam.y = p.y; mode = 'test'; }, get s() { return { mode, p, run, tr, phys }; } }; // для автотестов
}
