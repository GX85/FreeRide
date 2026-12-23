'use strict';
// Локальные координаты: земля под колёсами y=0, вверх минус, перед справа.
const GEO = {
  bmx: { R: 17, wb: 62, hx: 18, hy: -46, seat: -47, bar: 16, tire: 5 },
  dj:  { R: 20, wb: 68, hx: 18, hy: -54, seat: -46, bar: 11, tire: 6 },
  dh:  { R: 23, wb: 78, hx: 19, hy: -62, seat: -60, bar: 8,  tire: 7.5 },
};
const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const disc = (c, col, x, y, r) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

function drawWheel(c, x, y, g, rot, rim, disk) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.strokeStyle = '#15110f'; c.lineWidth = g.tire; c.beginPath(); c.arc(0, 0, g.R - g.tire / 2, 0, 7); c.stroke();
  if (g.tire > 5) { c.setLineDash([2.4, 2.6]); c.lineWidth = 2; c.beginPath(); c.arc(0, 0, g.R, 0, 7); c.stroke(); c.setLineDash([]); }
  c.strokeStyle = rim; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, g.R - g.tire - .6, 0, 7); c.stroke();
  c.strokeStyle = '#ffffff70'; c.lineWidth = .6; c.beginPath();
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.moveTo(0, 0); c.lineTo(Math.cos(a) * (g.R - g.tire), Math.sin(a) * (g.R - g.tire)); }
  c.stroke();
  if (disk) { c.strokeStyle = '#c9ccd0'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.stroke(); }
  disc(c, '#33302e', 0, 0, 2.6); c.restore();
}

/** p: {crank, wheel, comp 0..1, whip рад, bar рад} */
function drawBike(c, b, p) {
  const g = GEO[b.type], dh = b.type === 'dh', rx = -g.wb / 2, fx = g.wb / 2, ay = -g.R, sag = (p.comp || 0) * (dh ? 9 : b.type === 'dj' ? 4 : 1);
  const bb = [-5, ay + 2 + sag], hd = [g.hx, g.hy + sag], hb = [g.hx + 5, g.hy + 13 + sag], st = [-15, g.seat + 8 + sag];
  c.lineCap = c.lineJoin = 'round';
  // задняя часть вращается вокруг рулевой колонки (тейлвип)
  c.save(); c.translate(hd[0], 0); c.scale(p.whip ? Math.cos(p.whip) || .02 : 1, 1); c.translate(-hd[0], 0);
  drawWheel(c, rx, ay, g, p.wheel, b.accent, b.type !== 'bmx');
  const dark = '#1c1917';
  line(c, dark, 1.2, rx, ay - 3, bb[0], bb[1] - 6); line(c, dark, 1.2, rx, ay + 3, bb[0], bb[1] + 6);
  if (dh) {
    const pv = [-9, ay - 13 + sag], rk = [-13, ay - 25 + sag];
    line(c, b.color, 4.5, rx, ay, pv[0], pv[1]); line(c, b.color, 3.6, rx, ay, rk[0], rk[1]);
    line(c, '#2a2624', 6, rk[0] + 1, rk[1], 5, ay - 21 + sag * .6);
    line(c, b.accent, 3.4, rk[0] + 3, rk[1], 3, ay - 21.6 + sag * .6);
    line(c, b.color, 5, bb[0], bb[1], -9, ay - 24 + sag);
    line(c, dark, 2.6, -9, ay - 24 + sag, st[0], st[1]);
    line(c, b.color, 5.5, -9, ay - 24 + sag, hd[0], hd[1]);
  } else {
    line(c, b.color, 3.4, rx, ay, bb[0], bb[1]); line(c, b.color, 2.8, rx, ay, -11, g.seat + 17 + sag);
    line(c, b.color, 4, bb[0], bb[1], -11, g.seat + 17 + sag); line(c, dark, 2.6, -11, g.seat + 17 + sag, st[0] + 2, st[1]);
    line(c, b.color, 4, -11, g.seat + 17 + sag, hd[0], hd[1] + 1);
  }
  line(c, b.color, dh ? 8 : 5.4, bb[0], bb[1], hb[0], hb[1]);
  // название бренда простым шрифтом на нижней трубе
  c.save(); c.translate((bb[0] + hb[0]) / 2, (bb[1] + hb[1]) / 2); c.rotate(Math.atan2(hb[1] - bb[1], hb[0] - bb[0]));
  c.font = `700 ${dh ? 6 : 4.6}px "Golos Text",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = b.accent;
  c.fillText(b.brand, 0, .3, 29); c.restore();
  line(c, dark, 4.5, st[0] - 8, st[1] - 1.5, st[0] + 7, st[1]);
  line(c, b.color, dh ? 9 : 7, hd[0] + 1, hd[1] + 2, hb[0] - 1, hb[1] - 1); // рулевой стакан
  const cx = Math.cos(p.crank) * 9, cy = Math.sin(p.crank) * 9;
  line(c, '#57514d', 2.6, bb[0] - cx, bb[1] - cy, bb[0] + cx, bb[1] + cy);
  disc(c, b.accent, bb[0], bb[1], b.type === 'bmx' ? 5 : 6.5); disc(c, dark, bb[0], bb[1], 3);
  line(c, dark, 3, bb[0] + cx - 4, bb[1] + cy, bb[0] + cx + 4, bb[1] + cy); line(c, dark, 3, bb[0] - cx - 4, bb[1] - cy, bb[0] - cx + 4, bb[1] - cy);
  c.restore();
  // руль, вилка и переднее колесо (барспин)
  c.save(); c.translate(hd[0] + 3, 0); c.scale(p.bar ? Math.cos(p.bar) || .02 : 1, 1); c.translate(-hd[0] - 3, 0);
  drawWheel(c, fx, ay, g, p.wheel, b.accent, b.type !== 'bmx');
  const mx = lerp(hb[0], fx, .42), my = lerp(hb[1], ay, .42);
  if (b.type === 'bmx') line(c, b.color, 3.6, hb[0], hb[1], fx, ay);
  else { line(c, '#d8b25a', 3, dh ? hd[0] - 1 : hb[0], dh ? hd[1] - 3 : hb[1], mx, my); line(c, dark, 5.4, mx, my, fx, ay); }
  if (dh) line(c, dark, 5, hd[0] - 2, hd[1] - 1, hd[0] + 5, hd[1] - 2);
  line(c, dark, 3.4, hd[0], hd[1], hd[0] + 6, hd[1] - 5);
  line(c, b.type === 'bmx' ? b.color : dark, 3, hd[0] + 6, hd[1] - 5, hd[0] + 3, hd[1] - 5 - g.bar);
  line(c, b.accent, 4.6, hd[0] + 3, hd[1] - 5 - g.bar, hd[0] - 4, hd[1] - 5.5 - g.bar);
  c.restore();
}

function joint(ax, ay, bx, by, l1, l2, s) {
  const dx = bx - ax, dy = by - ay, d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - .01), a = Math.atan2(dy, dx);
  const k = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  return [ax + Math.cos(a + s * k) * l1, ay + Math.sin(a + s * k) * l1, ax + Math.cos(a) * d, ay + Math.sin(a) * d];
}
const KIT = { jersey: '#d63d22', sleeve: '#fff4e2', pants: '#22333b', shoe: '#f4f1ea', helmet: '#fff4e2', stripe: '#d63d22', glove: '#1c1917', skin: '#c98d68' };

/** Поза гонщика. o: {crouch, sup, noh, whip, bar, lean, crank, loose, t} */
function drawRider(c, b, o) {
  const g = GEO[b.type], ay = -g.R, sag = (o.comp || 0) * (b.type === 'dh' ? 9 : 2), cr = o.crouch || 0, sup = o.sup || 0, noh = o.noh || 0;
  const ped = s => [-5 + s * Math.cos(o.crank) * 9, ay + 0 + sag + s * Math.sin(o.crank) * 9];
  let hip = [-15 - cr * 9 + (o.lean || 0) * 9, ay - 55 + cr * 17 + sag], sh = [hip[0] + 25 + cr * 4, hip[1] - 25 + cr * 8];
  const grip = [g.hx, g.hy - 6 - g.bar + sag];
  let f1 = ped(1), f2 = ped(-1), h1 = grip, h2 = [grip[0] + 3, grip[1] + 1];
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  if (sup) { hip = mix(hip, [-34, ay - 66], sup); sh = mix(sh, [-7, ay - 72], sup); f1 = mix(f1, [-94, ay - 74], sup); f2 = mix(f2, [-90, ay - 60], sup); }
  if (noh) { sh = mix(sh, [hip[0] + 12, hip[1] - 33], noh); h1 = mix(h1, [sh[0] + 26, sh[1] - 26], noh); h2 = mix(h2, [sh[0] - 27, sh[1] - 23], noh); }
  if (o.whip) { const k = Math.sin(o.whip / 2); f1 = mix(f1, [6, ay - 26], k); f2 = mix(f2, [-10, ay - 22], k); hip = mix(hip, [-14, ay - 62], k); }
  if (o.bar) { const k = Math.sin(o.bar / 2); h1 = mix(h1, [grip[0] - 7, grip[1] - 18], k); h2 = mix(h2, [grip[0] + 13, grip[1] - 15], k); }
  if (o.loose) { const w = Math.sin(o.t * 14) * 10; hip = [-5, -50]; sh = [6, -78]; f1 = [16 + w, -12]; f2 = [-24 - w, -14]; h1 = [36, -86 - w]; h2 = [-18, -98 + w]; }
  c.lineCap = c.lineJoin = 'round';
  const leg = (f, far) => { const k = joint(hip[0], hip[1], f[0], f[1] - 4, 30, 30, -1);
    line(c, far ? '#16232a' : KIT.pants, 11, hip[0], hip[1], k[0], k[1]); line(c, far ? '#16232a' : KIT.pants, 8, k[0], k[1], k[2], k[3]);
    if (!far) disc(c, '#0f181c', k[0] + 1, k[1], 5); line(c, far ? '#aaa59b' : KIT.shoe, 6, k[2] - 3, k[3] + 1, k[2] + 7, k[3] + 2); };
  const arm = (h, far) => { const k = joint(sh[0], sh[1] + 3, h[0], h[1], 20, 20, 1);
    line(c, far ? '#8f2412' : KIT.jersey, 8.5, sh[0], sh[1] + 3, k[0], k[1]); line(c, far ? '#b9ad9b' : KIT.sleeve, 6.5, k[0], k[1], k[2], k[3]); disc(c, KIT.glove, k[2], k[3], 4); };
  leg(f2, true); arm(h2, true);
  line(c, KIT.jersey, 17, hip[0] + 2, hip[1] - 4, sh[0] - 1, sh[1] + 3);
  line(c, KIT.sleeve, 3, hip[0] - 1, hip[1] - 12, hip[0] + 11, hip[1] - 9);
  leg(f1); arm(h1);
  // фуллфейс
  c.save(); c.translate(sh[0] + 9, sh[1] - 15); c.rotate((sup ? .1 : .16) - (o.look || 0));
  c.fillStyle = KIT.helmet; c.beginPath(); c.arc(0, 0, 11.5, 2.3, 6.1); c.lineTo(14, 5); c.quadraticCurveTo(16, 12, 9, 12.5); c.lineTo(-6, 10); c.closePath(); c.fill();
  c.fillStyle = '#1c1917'; c.beginPath(); c.moveTo(4, -4); c.lineTo(12.5, -3); c.lineTo(13.5, 4); c.lineTo(5, 4); c.closePath(); c.fill();
  line(c, '#38c6c0', 2.6, 8.5, -1, 11.6, -.6);
  line(c, KIT.stripe, 3, -9, -4, 3, -8.6); line(c, KIT.stripe, 3.4, 5, -9.5, 18, -11);
  c.restore();
}
