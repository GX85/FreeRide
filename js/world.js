'use strict';
const SKIN = {
  forest: { sky: ['#1b6a78', '#7dbcae', '#ffe3a3'], sun: '#fff6cf', sunY: .4, far: ['#8fbfae', '#5a9787', '#2f6d62'], soil: ['#8fae3c', '#7a4a2a', '#5f3720', '#46281a'], line: '#c9dc5c', pit: '#2a7f8c', wood: '#d9a463' },
  canyon: { sky: ['#0f8f9c', '#8ed3c2', '#ffd7a0'], sun: '#fffbe2', sunY: .3, far: ['#eeb287', '#dc7f55', '#b8482f'], soil: ['#f0a35e', '#cf5a32', '#a83c24', '#7f2a1c'], line: '#ffd08a', pit: '#1aa3a5', wood: '#f0c078' },
  city:   { sky: ['#04161f', '#0c3a48', '#d9793b'], sun: '#ffe9c4', sunY: .2, far: ['#1d4a55', '#12343f', '#0a222b'], soil: ['#8d9aa0', '#4c5a61', '#37434a', '#263037'], line: '#dfe9ea', pit: '#0c2b36', wood: '#e08b3e' },
};
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const noise = x => { const i = Math.floor(x); return lerp(hash(i), hash(i + 1), smooth(x - i)); };

function drawSky(c, W, H, id, cam, t) {
  const s = SKIN[id], u = H / 700, g = c.createLinearGradient(0, 0, 0, H * .85);
  s.sky.forEach((k, i) => g.addColorStop(i / 2, k)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (id === 'city') for (let i = 0; i < 70; i++) { c.globalAlpha = .3 + .6 * hash(i + 5); c.fillStyle = '#fff'; c.fillRect(hash(i) * W, hash(i + 90) * H * .45, 1.8 * u, 1.8 * u); }
  c.globalAlpha = 1;
  const sx = W * .68, sy = H * s.sunY, r = (id === 'city' ? 38 : 58) * u, gl = c.createRadialGradient(sx, sy, r * .5, sx, sy, r * 6);
  gl.addColorStop(0, s.sun + 'aa'); gl.addColorStop(1, s.sun + '00'); c.fillStyle = gl; c.fillRect(0, 0, W, H);
  disc(c, s.sun, sx, sy, r);
  c.fillStyle = '#ffffff'; c.globalAlpha = id === 'city' ? .06 : .4;
  for (let i = 0; i < 6; i++) { const w = (150 + hash(i) * 190) * u, x = ((hash(i + 3) * 2400 * u - cam.x * .03 * u - t * 5) % (W + w * 2) + W + w * 2) % (W + w * 2) - w, y = (60 + hash(i + 8) * 190) * u; c.beginPath(); c.ellipse(x, y, w / 2, 7 * u, 0, 0, 7); c.ellipse(x + w * .12, y - 8 * u, w / 4, 10 * u, 0, 0, 7); c.fill(); }
  c.globalAlpha = 1;
  // три плана с параллаксом
  for (let L = 0; L < 3; L++) {
    const par = [.06, .14, .28][L] * u, base = H * [.56, .67, .8][L] - clamp(cam.y * .004, -20, 20) * u, amp = [130, 120, 100][L] * u, off = cam.x * par, col = s.far[L];
    c.fillStyle = col;
    if (id === 'city') {
      const bw = [92, 120, 160][L] * u, i0 = Math.floor(off / bw) - 1;
      for (let i = i0; i * bw - off < W + bw; i++) {
        const k = i + L * 500, bh = amp * (.5 + 1.7 * hash(k)), x = i * bw - off, w = bw * (.7 + .28 * hash(k + 9));
        c.fillStyle = col; c.fillRect(x, base - bh, w, H);
        if (L && hash(k + 4) > .72) { line(c, col, 5 * u, x + w * .5, base - bh, x + w * .5, base - bh - 90 * u, x + w * 1.3, base - bh - 90 * u); line(c, col, 2 * u, x + w * 1.2, base - bh - 90 * u, x + w * 1.2, base - bh - 40 * u); }
        c.fillStyle = L ? '#ffb45e' : '#d98d55';
        for (let a = 0; a < 5; a++) for (let d = 0; d < 9; d++) if (hash(k * 31 + a * 7 + d * 13) > .68) c.fillRect(x + w * (.12 + a * .17), base - bh + (14 + d * 20) * u, w * .08, 7 * u);
      }
    } else {
      const f = i => { const q = (i + off) / u / [260, 210, 170][L] + L * 40; if (id === 'canyon') { const n = noise(q); return base - amp * (n > .52 ? 1.05 + .08 * noise(q * 6) : n > .4 ? .3 + (n - .4) * 6 : .3 * n + .18); } return base - amp * (.35 + .8 * noise(q) + .12 * noise(q * 4)); };
      c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W + 8; x += 6) c.lineTo(x, f(x));
      c.lineTo(W + 8, H); c.fill();
      if (id === 'canyon') { c.strokeStyle = '#7a201530'; c.lineWidth = 5 * u; for (const d of [16, 40, 70]) { c.beginPath(); for (let x = 0; x <= W + 8; x += 6) c.lineTo(x, Math.max(f(x) + d * u, base - amp + d * u)); c.stroke(); } }
      else { const sp = [20, 32, 54][L] * u, i0 = Math.floor(off / sp) - 1; for (let i = i0; i * sp - off < W + sp; i++) { const k = i + L * 777, x = i * sp - off + hash(k) * sp * .5; pine(c, x, f(x) + 6 * u, (34 + 34 * hash(k + 2)) * u * (1 + L * .5), col); } }
      const m = c.createLinearGradient(0, base - amp * .2, 0, base + amp); m.addColorStop(0, s.sky[2] + '00'); m.addColorStop(1, s.sky[2] + (id === 'forest' ? '99' : '55')); c.fillStyle = m; c.fillRect(0, base - amp * .2, W, amp * 1.6);
    }
  }
}
function pine(c, x, y, h, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 3; i++) { const t = y - h * (.12 + i * .27), w = h * (.27 - i * .06); c.moveTo(x - w, t); c.lineTo(x, t - h * .43); c.lineTo(x + w, t); } c.rect(x - h * .03, y - h * .14, h * .06, h * .2); c.fill(); }

function drawProps(c, tr, a, b) {
  const id = tr.def.id, s = SKIN[id], sp = 190;
  for (let i = Math.floor(a / sp) - 1; i * sp < b + sp; i++) {
    const k = i, x = i * sp + hash(k) * sp * .6; if (x < 640 || tr.inGap(x) || tr.inGap(x + 40) || tr.inGap(x - 40) || tr.jumps.some(j => x > j.x0 - 30 && x < j.x1 + 30)) continue;
    const y = tr.H(x) + 4, q = hash(k + 1);
    if (id === 'forest') { if (q > .35) pine(c, x, y, 120 + q * 130, q > .7 ? '#1d5148' : '#2a6555'); else { disc(c, '#4c7d35', x, y - 8, 18); disc(c, '#5f9440', x + 18, y - 4, 14); } }
    else if (id === 'canyon') {
      if (q > .62) { const h = 60 + q * 40; line(c, '#2d6b4f', 13, x, y, x, y - h); line(c, '#2d6b4f', 9, x, y - h * .4, x + 22, y - h * .45, x + 22, y - h * .8); line(c, '#2d6b4f', 9, x, y - h * .55, x - 20, y - h * .58, x - 20, y - h * .85); }
      else if (q > .3) { c.fillStyle = '#a8452a'; c.beginPath(); c.moveTo(x - 34, y); c.lineTo(x - 22, y - 34); c.lineTo(x + 6, y - 46); c.lineTo(x + 30, y - 20); c.lineTo(x + 38, y); c.fill(); }
    } else if (q > .6) { line(c, '#16262d', 6, x, y, x, y - 210, x + 46, y - 218); const g = c.createRadialGradient(x + 46, y - 210, 4, x + 46, y - 210, 120); g.addColorStop(0, '#ffbe6acc'); g.addColorStop(1, '#ffbe6a00'); c.fillStyle = g; c.fillRect(x - 80, y - 330, 250, 250); disc(c, '#fff0cf', x + 46, y - 212, 7); }
    else if (q > .3) { const w = 120, col = ['#b5472b', '#2b7f86', '#c98a2e'][Math.floor(q * 97) % 3]; const yy = Math.max(tr.H(x), tr.H(x + w)) + 6; c.fillStyle = col; c.fillRect(x, yy - 70, w, 70); for (let j = 1; j < 10; j++) line(c, '#0003', 3, x + j * 12, yy - 64, x + j * 12, yy); }
  }
}

function drawGround(c, tr, a, b, bottom) {
  const s = SKIN[tr.def.id], h = tr.h, i0 = Math.max(0, Math.floor(a / STEP) - 1), i1 = Math.min(h.length - 1, Math.ceil(b / STEP) + 1);
  // вода или темнота в провалах
  s.soil.forEach((col, k) => {
    const d = [0, 13, 70, 160][k]; c.fillStyle = col; c.beginPath(); c.moveTo(Math.min(a, i0 * STEP), bottom); if (i0 === 0) c.lineTo(a, h[0] + d);
    for (let i = i0; i <= i1; i++) c.lineTo(i * STEP, h[i] + d + (k > 1 ? noise(i * .13 + k * 9) * 26 : 0));
    c.lineTo(Math.max(b, i1 * STEP), h[i1] + d); c.lineTo(Math.max(b, i1 * STEP), bottom); c.fill();
  });
  for (const g of tr.gaps) if (g.x1 > a && g.x0 < b) { c.fillStyle = s.pit; c.fillRect(g.x0 - 2, g.y - 74, g.x1 - g.x0 + 4, 110); line(c, '#ffffff66', 3, g.x0 + 20, g.y - 60, g.x0 + 90, g.y - 60); line(c, '#ffffff44', 3, g.x1 - 110, g.y - 44, g.x1 - 40, g.y - 44); }
  c.strokeStyle = s.line; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath();
  for (let i = i0; i <= i1; i++) { const gap = tr.inGap(i * STEP); gap ? c.moveTo((i + 1) * STEP, h[Math.min(i + 1, h.length - 1)]) : c.lineTo(i * STEP, h[i]); } c.stroke();
  for (const j of tr.jumps) if (j.x1 > a && j.x0 < b) {
    const n0 = Math.round(j.x0 / STEP), n1 = Math.round(j.x1 / STEP); c.fillStyle = s.wood; c.beginPath(); for (let i = n0; i <= n1; i++) c.lineTo(i * STEP, h[i]); c.lineTo(j.x1, h[n0] + 3); c.fill();
    for (let x = j.x0 + 40; x < j.x1; x += 26) line(c, '#00000038', 2.5, x, tr.H(x) + 4, x, h[n0]);
    line(c, '#fff4e2', 6, ...Array.from({ length: n1 - n0 + 1 }, (_, i) => [(n0 + i) * STEP, h[n0 + i]]).flat()); line(c, '#d63d22', 7, j.x1 - 26, tr.H(j.x1 - 26), j.x1, h[n1]);
  }
}
function drawFlag(c, tr, x, text) {
  const y = tr.H(x); line(c, '#1c1917', 9, x - 90, y, x - 90, y - 230); line(c, '#1c1917', 9, x + 90, y, x + 90, y - 230);
  c.fillStyle = '#d63d22'; c.fillRect(x - 112, y - 262, 224, 58); c.fillStyle = '#fff4e2'; c.font = '30px "Dela Gothic One","Arial Black",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y - 232, 208);
}
