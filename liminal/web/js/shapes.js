// Планировки без коробок: круглое здание, уступы, дворы под небом, острова, трубы, спираль, купола.
// Здесь же сглаживание стен: сетка остаётся клетками по полметра, а стены, пол и потолок рисуются по плавной линии.
const CS = .5, M = 36, TAU = Math.PI * 2;
const half = v => Math.round(v * 2) / 2;
const each = (L, x0, z0, x1, z1, f) => { for (let z = Math.max(2, Math.floor(z0)); z <= Math.min(L.H - 3, Math.ceil(z1)); z++) for (let x = Math.max(2, Math.floor(x0)); x <= Math.min(L.W - 3, Math.ceil(x1)); x++) f(x, z, L.i(x, z)); };
const disc = (L, cx, cz, r, f) => each(L, cx - r, cz - r, cx + r, cz + r, (x, z, i) => { const d = Math.hypot(x + .5 - cx, z + .5 - cz); if (d < r) f(i, d, x, z); });
const open = (L, i, ch, fy = 0) => { L.cy[i] = L.open[i] ? Math.max(L.cy[i], ch) : ch; L.open[i] = 1; L.zone[i] = 0; L.fy[i] = fy; L.blk[i] = 0; };
// кисть вдоль отрезка или кривой
function brush(L, P, r, ch, fy = 0) { let len = 0; for (let k = 1; k < P.length; k++) { const [ax, az] = P[k - 1], [bx, bz] = P[k], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5)); for (let j = 0; j <= n; j++) { const x = ax + (bx - ax) * j / n, z = az + (bz - az) * j / n, R = typeof r === 'function' ? r((k - 1 + j / n) / (P.length - 1)) : r; disc(L, x, z, R, (i, d) => open(L, i, typeof ch === 'function' ? ch(d, R) : ch, fy)); } len += Math.hypot(bx - ax, bz - az); } return len; }
const curve = (a, b, bend, n = 10) => { const mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * bend, mz = (a[1] + b[1]) / 2 + (b[0] - a[0]) * bend, P = []; for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; P.push([u * u * a[0] + 2 * u * t * mx + t * t * b[0], u * u * a[1] + 2 * u * t * mz + t * t * b[1]]); } return P; };
// круги, которые не касаются друг друга
function pack(L, n, r0, r1, gap, first = []) { const { r, def: d } = L, C = [...first]; for (let k = 0; k < 9000 && C.length < n; k++) { const R = r0 + (r1 - r0) * Math.pow(r(), 1.4) * (k < 5000 ? 1 : .5), x = M + R + 3 + r() * (d.w - 2 * R - 6), z = M + R + 3 + r() * (d.h - 2 * R - 6); if (C.every(c => Math.hypot(c.x - x, c.z - z) > c.R + R + gap)) C.push({ x, z, R, n: [] }); } return C; }
// дерево кратчайших связей и немного лишних, чтобы были кольца
function links(L, C, far, extra) { const E = [], inT = new Set([0]); while (inT.size < C.length) { let b = null, bd = 1e9; for (const i of inT) for (let j = 0; j < C.length; j++) { if (inT.has(j)) continue; const d = Math.hypot(C[i].x - C[j].x, C[i].z - C[j].z) - C[i].R - C[j].R; if (d < bd) { bd = d; b = [i, j]; } } E.push(b); inT.add(b[1]); }
  for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) if (Math.hypot(C[i].x - C[j].x, C[i].z - C[j].z) - C[i].R - C[j].R < far && !E.some(([a, b]) => a === i && b === j || a === j && b === i) && L.r() < extra) E.push([i, j]); return E; }
const along = (L, P, every, h) => { let acc = every / 2; for (let k = 1; k < P.length; k++) { const s = Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); acc += s; if (acc > every) { acc = 0; L.lamp(...P[k], h === undefined ? {} : { h }); } } };

// ровные простенки на кривых стенах: на них вешают щитки, экраны и трубы
function flats(L, n) { const { r } = L, got = []; L.pin ||= []; for (let k = 0; k < 9000 && got.length < n; k++) { const x = r.int(M, L.W - M), z = r.int(M, L.H - M), [dx, dz] = r.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]), at = (a, b) => L.i(x + (dz ? a : 0) + dx * b, z + (dx ? a : 0) + dz * b); if (!L.in(x + dx * 14, z + dz * 14) || !L.in(x - dx * 9, z - dz * 9) || got.some(g => Math.hypot(g[0] - x, g[1] - z) < 20)) continue;
  let ok = 1, solid = 0; for (let b = 0; b < 8 && ok; b++) for (let a = -5; a <= 5; a++) { const i = at(a, b); if (!L.open[i] || L.fy[i] || L.blk[i] || L.zone[i]) { ok = 0; break; } } if (!ok) continue; for (let b = 1; b <= 6; b++) { let c = 0; for (let a = -3; a <= 3; a++) c += !L.open[at(a, -b)]; if (c === 7) { solid = b; break; } } if (!solid) continue;
  for (let b = -solid; b < 0; b++) for (let a = -3; a <= 3; a++) L.open[at(a, b)] = 0; for (let a = -3; a <= 3; a++) L.open[at(a, 0)] = 0; for (let b = -solid; b <= 1; b++) for (let a = -4; a <= 4; a++) L.pin.push(at(a, b)); got.push([x, z]); } }
const slab = (L, x, z, v, w = 4) => { L.pin ||= []; for (let a = -w - 1; a <= w + 1; a++) for (let b = -1; b <= 2; b++) { const i = L.i(Math.floor(x) + (v ? b : a), Math.floor(z) + (v ? a : b)); L.pin.push(i); if (Math.abs(a) <= w && b >= 0 && b < 2) L.open[i] = 0; } };

export const SHAPES = {
  // круглое здание: зал в середине, вокруг кольцевые коридоры, между ними комнаты дольками
  ring(L) {
    const { def: d, r } = L, cx = L.W / 2, cz = L.H / 2, R = Math.min(d.w, d.h) / 2 - 2, c = d.cw, b = d.band, Rc = d.core0 || 46, E = d.every / CS;
    disc(L, cx, cz, Rc, (i, q) => open(L, i, half(d.ch + 2.5 + 5 * Math.sqrt(Math.max(0, 1 - q * q / Rc / Rc)))));
    for (let a = 0; a < 12; a++) { const t = a / 12 * TAU, x = cx + Math.cos(t) * Rc * .72, z = cz + Math.sin(t) * Rc * .72; disc(L, x, z, 2.1, i => { L.open[i] = 0; }); L.lamp(cx + Math.cos(t + .26) * Rc * .84, cz + Math.sin(t + .26) * Rc * .84, { h: d.lamp === 'bulb' ? 4 : d.ch + 2.4 }); } L.lamp(cx, cz, { h: 5, kind: 'bulb', pw: 2.4, g: 0 });
    const polar = (r0, r1, t0, dt, ch) => each(L, cx - r1, cz - r1, cx + r1, cz + r1, (x, z, i) => { const X = x + .5 - cx, Z = z + .5 - cz, q = Math.hypot(X, Z); if (q < r0 || q >= r1) return; if (dt < TAU) { let t = Math.atan2(Z, X) - t0; t -= Math.floor(t / TAU) * TAU; if (t > dt) return; } open(L, i, ch); });
    const spoke = (r0, r1, t, w, ch) => brush(L, [[cx + Math.cos(t) * r0, cz + Math.sin(t) * r0], [cx + Math.cos(t) * r1, cz + Math.sin(t) * r1]], w, ch);
    let r0 = Rc; for (let k = 0; r0 + b + c < R; k++) {
      const a0 = r0 + b, n = Math.max(4, Math.round(TAU * (r0 + b / 2) / 34)), off = r() * TAU, gates = new Set(); polar(a0, a0 + c, 0, 9, d.ch); while (gates.size < Math.min(n - 2, 3 + k)) gates.add(r.int(0, n - 1));
      for (let j = 0; j < n; j++) { const t0 = off + j / n * TAU, dt = TAU / n, mid = t0 + dt / 2; if (gates.has(j)) { spoke(r0 - 3, a0 + 3, mid, 4, Math.min(d.ch, 2.9)); L.lamp(cx + Math.cos(mid) * (r0 + b / 2), cz + Math.sin(mid) * (r0 + b / 2), { h: d.lamp === 'bulb' ? 2.4 : Math.min(d.ch, 2.9) }); continue; }
        if (r() < .14) continue; const pad = 1.6 / (r0 + 2); polar(r0 + 2, a0 - 2, t0 + pad, dt - pad * 2, Math.min(d.ch, 2.9)); const out = r() < .5, q = mid + (r() - .5) * dt * .4; out ? spoke(a0 - 4, a0 + 2, q, 2.3, 2.3) : spoke(r0 - 3, r0 + 4, q, 2.3, 2.3); if (r() < .3) { const q2 = mid + (r() - .5) * dt * .4; out ? spoke(r0 - 3, r0 + 4, q2, 2.3, 2.3) : spoke(a0 - 4, a0 + 2, q2, 2.3, 2.3); } L.lamp(cx + Math.cos(mid) * (r0 + b / 2), cz + Math.sin(mid) * (r0 + b / 2), { h: d.lamp === 'bulb' ? 2.4 : Math.min(d.ch, 2.9) }); }
      const m = Math.round(TAU * (a0 + c / 2) / E); for (let j = 0; j < m; j++) { const t = j / m * TAU; L.lamp(cx + Math.cos(t) * (a0 + c / 2), cz + Math.sin(t) * (a0 + c / 2), { rot: Math.abs(Math.cos(t)) > .7 ? 1 : 0 }); } r0 = a0 + c;
    }
    flats(L, 70); L.sights = [[cx * CS, cz * CS]]; L.whole();
  },
  // один огромный зал уступами: in гора посередине, out чаша
  terrace(L) {
    const { def: d, r } = L, cx = L.W / 2, cz = L.H / 2, out = d.up === 'out', K = d.steps || 5, rise = d.rise || 1.28, flat = out ? .36 : .34, lv = new Int8Array(L.W * L.H).fill(-1), A = d.w / 2, B = d.h / 2, pw = out ? 2.6 : 4;
    const met = (x, z) => Math.pow(Math.pow(Math.abs(x + .5 - cx) / A, pw) + Math.pow(Math.abs(z + .5 - cz) / B, pw), 1 / pw);
    each(L, cx - A, cz - B, cx + A, cz + B, (x, z, i) => { const m = met(x, z); if (m >= 1) return; const k = out ? m < flat ? 0 : Math.min(K, 1 + Math.floor((m - flat) / (1 - flat) * K)) : m > 1 - flat ? 0 : Math.min(K, 1 + Math.floor((1 - flat - m) / (1 - flat) * K)); lv[i] = k; open(L, i, half(d.ch + 3.5 * (1 - m)), k * rise); });
    const par = []; each(L, cx - A, cz - B, cx + A, cz + B, (x, z, i) => { if (lv[i] > 0 && [i - 1, i + 1, i - L.W, i + L.W].some(n => lv[n] >= 0 && lv[n] < lv[i])) par.push(i); }); for (const i of par) { L.fy[i] += .82; L.blk[i] = 1; }
    const s = Math.ceil(rise / .17); L.flights = []; for (let k = 1; k <= K; k++) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]].sort(() => r() - .5).slice(0, k > 2 ? 2 : 4)) {   // марши: со стороны нижнего уступа, с перилами
      const side = (r() - .5) * .5 * (out ? .5 : 1 - k / K) * (dx ? B : A) | 0, at = (q, w) => [Math.floor(cx + dx * q + (dz ? side + w : 0)), Math.floor(cz + dz * q + (dx ? side + w : 0))]; let e = -1; const far = dx ? A : B; for (let q = out ? 4 : far | 0; out ? q < far : q > 2; q += out ? 1 : -1) { const [x, z] = at(q, 0); if (L.in(x, z) && lv[L.i(x, z)] === k) { e = q; break; } } if (e < 0) continue; const o = out ? -1 : 1;
      for (let w = -4; w <= 4; w++) for (let j = -3; j < s; j++) { const [x, z] = at(e + o * (j + 1), w); if (!L.in(x, z)) continue; const i = L.i(x, z); if (!L.open[i] || lv[i] < 0) continue; const y = j < 0 ? k * rise : k * rise - (j + 1) * rise / s; if (Math.abs(w) === 4) { if (j >= 0) { L.fy[i] = y + .8; L.blk[i] = 1; } continue; } L.fy[i] = y; L.blk[i] = 0; }
      L.flights.push([...at(e, 0), k]);
    }
    const E = Math.round(d.every / CS); for (let x = E / 2; x < d.w; x += E) for (let z = E / 2; z < d.h; z += E) { const X = Math.floor(cx - A + x), Z = Math.floor(cz - B + z), i = L.i(X, Z); if (lv[i] >= 0) L.lamp(X, Z, { h: d.lamp === 'bulb' ? L.fy[i] + 4 : L.cy[i] }); } L.lamp(cx, cz, { h: (out ? 0 : K * rise) + 4.6, kind: 'bulb', pw: 3, g: 0 });
    if (d.round) for (let k = 1; k <= K; k++) { const m = out ? flat + (k - .45) / K * (1 - flat) : (1 - flat) * (1 - (k - .45) / K), n = Math.round(TAU * m * (A + B) / 2 / 4.4); for (let j = 0; j < n; j++) { const t = j / n * TAU, q = m / Math.pow(Math.pow(Math.abs(Math.cos(t)), pw) + Math.pow(Math.abs(Math.sin(t)), pw), 1 / pw), x = cx + Math.cos(t) * q * A, z = cz + Math.sin(t) * q * B, i = L.i(Math.floor(x), Math.floor(z)); if (r() > .86 || L.blk[i] || lv[i] !== k || Math.abs(L.fy[i] - k * rise) > .01 || L.flights.some(f => Math.hypot(f[0] - x, f[1] - z) < 13)) continue; L.props.push({ p: d.round, x: x * CS, z: z * CS, r: Math.atan2(cx - x, cz - z), s: 1 }); } }
    flats(L, 70); L.sights = [[cx * CS, cz * CS]]; L.whole();
  },
  // внутренние дворы под открытым небом, вокруг галереи на столбах
  court(L) {
    const { def: d, r } = L, Q = [], min = d.min, g = d.cw, split = (x0, z0, x1, z1) => { const w = x1 - x0, h = z1 - z0; if (w < min * 2 && h < min * 2) return Q.push([x0, z0, x1, z1]); if (w > h ? w >= min * 2 : h < min * 2) { const c = x0 + r.int(min, w - min); split(x0, z0, c, z1); split(c, z0, x1, z1); } else { const c = z0 + r.int(min, h - min); split(x0, z0, x1, c); split(x0, c, x1, z1); } }; split(M, M, M + d.w, M + d.h);
    for (const [x0, z0, x1, z1] of Q) {
      const a = x0 + 1, b = z0 + 1, c = x1 - 1, e = z1 - 1; L.carve(a, b, c, e, { zone: 0, ch: d.ch });
      if (r() < .62) { (L.yards2 ||= []).push([a + g, b + g, c - g, e - g]); const u0 = a + g, v0 = b + g, u1 = c - g, v1 = e - g, top = 7 + r.int(0, 3) * 2.5, cut = r() < .5 ? 9 : 0; each(L, u0, v0, u1, v1, (x, z, i) => { if (cut && Math.min(x - u0, u1 - x) + Math.min(z - v0, v1 - z) < cut) return; L.zone[i] = 2; L.cy[i] = top; }); for (let x = u0; x <= u1; x += 8) for (const z of [v0 - 1, v1]) L.fill(x, z, x + 1, z + 1); for (let z = v0 + 8; z <= v1 - 4; z += 8) for (const x of [u0 - 1, u1]) L.fill(x, z, x + 1, z + 1); L.lamp((u0 + u1) / 2, (v0 + v1) / 2, { kind: 'post', h: 3.6, pw: 2.2, g: r() < .7 ? 0 : 1 }); (L.sights ||= []).push([(u0 + u1) / 2 * CS, (v0 + v1) / 2 * CS]); }
      else { L.leaves.push({ x0: a, z0: b, x1: c, z1: e, kind: '' }); for (let x = a + 9; x < c - 4; x += 13) for (let z = b + 9; z < e - 4; z += 13) L.lamp(x, z); }
      const E = Math.round(d.every / CS); for (let x = a + 5; x < c; x += E) for (const z of [b + g / 2, e - g / 2]) L.lamp(x, z); for (let z = b + 5 + E; z < e - E / 2; z += E) for (const x of [a + g / 2, c - g / 2]) L.lamp(x, z, { rot: 1 });
    }
    for (let i = 0; i < Q.length; i++) for (let j = i + 1; j < Q.length; j++) { const A = Q[i], B = Q[j], ww = r.int(5, 8); if (A[2] === B[0] || B[2] === A[0]) { const z0 = Math.max(A[1], B[1]), z1 = Math.min(A[3], B[3]); if (z1 - z0 > ww + 6) L.gate(A[2] === B[0] ? A[2] : A[0], r.int(z0 + 3 + (ww >> 1), z1 - 3 - (ww >> 1)), 1, 0, ww); } else if (A[3] === B[1] || B[3] === A[1]) { const x0 = Math.max(A[0], B[0]), x1 = Math.min(A[2], B[2]); if (x1 - x0 > ww + 6) L.gate(r.int(x0 + 3 + (ww >> 1), x1 - 3 - (ww >> 1)), A[3] === B[1] ? A[3] : A[1], 0, 1, ww); } }
  },
  // круглые острова и кривые дорожки: вокруг глубокая вода или пустота
  isles(L) {
    const { def: d, r } = L, wet = !!d.lake; each(L, M, M, M + d.w - 1, M + d.h - 1, (x, z, i) => { L.open[i] = 1; L.zone[i] = 0; L.cy[i] = d.ch; L.fy[i] = wet ? -2.5 : -38; L.blk[i] = wet ? 0 : 1; }); if (wet) L.hasWater = true; else L.pits = [{ x0: M * CS, z0: M * CS, x1: (M + d.w) * CS, z1: (M + d.h) * CS }];
    const big = [0, 1, 2].map(() => ({ x: M + 34 + r() * (d.w - 68), z: M + 34 + r() * (d.h - 68), R: 27, n: [] })).filter((c, k, a) => a.every((q, j) => j >= k || Math.hypot(q.x - c.x, q.z - c.z) > 90)), C = pack(L, d.count || 80, 9, 22, 11, big), put = (x, z, R) => { disc(L, x, z, R, i => { L.fy[i] = 0; L.blk[i] = 0; }); };
    for (const [a, b] of links(L, C, 46, .6)) { const P = curve([C[a].x, C[a].z], [C[b].x, C[b].z], (r() - .5) * .5, 14); for (let k = 1; k < P.length; k++) for (let j = 0; j < 8; j++) put(P[k - 1][0] + (P[k][0] - P[k - 1][0]) * j / 8, P[k - 1][1] + (P[k][1] - P[k - 1][1]) * j / 8, d.cw / 2); along(L, P, d.every / CS * 1.4); }
    for (const c of C) { put(c.x, c.z, c.R); const n = c.R > 16 ? 3 : 1; for (let k = 0; k < n; k++) L.lamp(c.x + (n > 1 ? Math.cos(k * 2.1) * c.R * .55 : 0), c.z + (n > 1 ? Math.sin(k * 2.1) * c.R * .55 : 0), { pw: 1.5 }); if (c.R > 11) { const v = r() < .5, q = c.R * .42; slab(L, c.x - (v ? q : 0), c.z - (v ? 0 : q), v, c.R > 18 ? 6 : 4); if (c.R > 15) slab(L, c.x + (v ? q : 0), c.z + (v ? 0 : q), v, 5); } }
    if (wet) { L.edge = 1; } L.sights = C.slice(0, 3).map(c => [c.x * CS, c.z * CS]); L.whole();
  },
  // кривые трубы со сводом, между ними пузыри
  worm(L) {
    const { def: d, r } = L, C = pack(L, d.count || 74, 11, 27, 15), v = (q, R) => half(Math.max(2.3, 1.9 + Math.sqrt(Math.max(0, R * R - q * q)) * .5 * Math.min(1, d.ch / 5)));
    for (const [a, b] of links(L, C, 60, .42)) { const P = curve([C[a].x, C[a].z], [C[b].x, C[b].z], (r() - .5) * 1.1, 16), f = r() * 6, w = d.cw / 2; brush(L, P, t => w * (1 + .28 * Math.sin(t * 9 + f)), v); along(L, P, d.every / CS, d.lamp === 'bulb' ? 2.4 : 2.9); }
    for (const c of C) { const wet = d.water && r() < d.water && c.R > 14; disc(L, c.x, c.z, c.R, (i, q) => { open(L, i, v(q, c.R), wet && q < c.R - 4 ? -.25 - Math.min(9, Math.floor(c.R - 4 - q)) * .17 : 0); }); if (wet) L.hasWater = true; const h = d.lamp === 'bulb' ? 3.4 : v(0, c.R); L.lamp(c.x, c.z, { h: Math.min(h, 7), pw: 1.6 }); }
    flats(L, 70); L.sights = C.slice(0, 4).map(c => [c.x * CS, c.z * CS]); L.whole();
  },
  // спираль: один путь внутрь, стены иногда пробиты
  spiral(L) {
    const { def: d, r } = L, cx = L.W / 2, cz = L.H / 2, R = Math.min(d.w, d.h) / 2 - 2, c = d.cw, p = c + (d.thick || 3), Rc = d.core0 || 34, f = r() * TAU, turn = (q, t) => { let u = (q - Rc) / p - (t + f) / TAU; return u - Math.floor(u); };
    each(L, cx - R, cz - R, cx + R, cz + R, (x, z, i) => { const X = x + .5 - cx, Z = z + .5 - cz, q = Math.hypot(X, Z); if (q < Rc) return open(L, i, half(d.ch + 3 + 5 * Math.sqrt(1 - q * q / Rc / Rc))); if (q < R && turn(q, Math.atan2(Z, X)) < c / p) open(L, i, d.ch); });
    for (let k = 0; k < (d.holes || 16); k++) { const t = r() * TAU, n = Math.floor((R - Rc) / p), q = Rc + p * (r.int(0, n - 1) + ((t + f) / TAU % 1)) + c, a = [Math.cos(t), Math.sin(t)]; if (q + p < R) brush(L, [[cx + a[0] * (q - 3), cz + a[1] * (q - 3)], [cx + a[0] * (q + (d.thick || 3) + 3), cz + a[1] * (q + (d.thick || 3) + 3)]], 2.6, 2.4); }
    brush(L, [[cx + Math.cos(-f) * (Rc - 4), cz + Math.sin(-f) * (Rc - 4)], [cx + Math.cos(-f) * (Rc + 6), cz + Math.sin(-f) * (Rc + 6)]], 4, d.ch);
    const E = d.every / CS; for (let t = 0, q = 0; (q = Rc + p * t / TAU + c / 2) < R - c / 2; t += E / q) { const a = t - f; L.lamp(cx + Math.cos(a) * q, cz + Math.sin(a) * q, { rot: Math.abs(Math.cos(a)) > .7 ? 1 : 0 }); } for (let k = 0; k < 6; k++) L.lamp(cx + Math.cos(k * 1.047) * Rc * .62, cz + Math.sin(k * 1.047) * Rc * .62, { h: d.lamp === 'bulb' ? 4.4 : d.ch + 3 }); L.lamp(cx, cz, { h: 5, kind: 'bulb', pw: 2.4, g: 0 });
    flats(L, 70); L.sights = [[cx * CS, cz * CS]]; L.whole();
  },
  // круглые залы под куполами, вплотную друг к другу
  domes(L) {
    const { def: d, r } = L, C = pack(L, d.count || 120, 13, 36, 3), v = (q, R) => half(d.low || 2.7) + half(Math.sqrt(Math.max(0, 1 - q * q / R / R)) * Math.min(d.ch, R * CS * .8));
    for (const [a, b] of links(L, C, 12, .75)) { const A = C[a], B = C[b]; brush(L, [[A.x, A.z], [B.x, B.z]], r() < .3 ? 5 : 3.2, 2.5); }
    for (const c of C) { const k = r(), wet = d.water && k < d.water && c.R > 17, pit = !wet && d.pit && k > 1 - d.pit && c.R > 22; disc(L, c.x, c.z, c.R, (i, q) => { open(L, i, v(q, c.R), wet && q < c.R - 5 ? -.25 - Math.min(14, Math.floor(c.R - 5 - q)) * .17 : 0); if (pit && q < c.R - 8) { L.fy[i] = -38; L.blk[i] = 1; } }); if (wet) L.hasWater = true;
      if (!wet && !pit && c.R > 24) { const n = 6 + r.int(0, 3); for (let j = 0; j < n; j++) { const t = j / n * TAU; disc(L, c.x + Math.cos(t) * c.R * .64, c.z + Math.sin(t) * c.R * .64, 1.7, i => { L.open[i] = 0; }); } } const n = c.R > 24 ? 6 : c.R > 17 ? 4 : 2; if (n > 2) L.lamp(c.x, c.z, { h: d.lamp === 'bulb' ? 4.2 : Math.min(9, v(0, c.R)), pw: 1.6, g: 0 }); for (let j = 0; j < n; j++) { const t = j / n * TAU + .4, q = c.R * (n > 2 ? .56 : .3); L.lamp(c.x + Math.cos(t) * q, c.z + Math.sin(t) * q, { h: d.lamp === 'bulb' ? 3.9 : Math.min(8, v(q, c.R)), pw: 1.25 }); } if (d.screens && c.R > 18) (L.sights2 ||= []).push(c); }
    flats(L, 70); L.sights = C.slice(0, 4).map(c => [c.x * CS, c.z * CS]); L.whole();
  },
};
export const ROUND = new Set(['ring', 'terrace', 'court', 'isles', 'worm', 'spiral', 'domes', 'caves']);

// плавный контур: углы клеток на границе (стена, ступень, край купола) сдвигаются к соседям
export function soften(L) {
  const { W, H, open: O, fy, cy, zone, shut } = L, w = W + 1, pin = new Uint8Array(W * H); for (const i of L.pin || []) pin[i] = 1; const diff = (a, b) => O[a] !== O[b] || (O[a] && (fy[a] !== fy[b] || cy[a] !== cy[b] || zone[a] !== zone[b])), sq = L.def.gen === 'court' || L.def.gen === 'terrace';
  for (let z = 3; z < H - 3; z++) for (let x = 3; x < W - 3; x++) { const i = z * W + x; if (O[i] && ![0, 2].includes(zone[i]) || shut[i]) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) pin[i + b * W + a] = 1; }
  // соседи по границе: между углами (x,z) и (x+1,z) лежит ребро клеток (x,z-1) и (x,z)
  const N = new Map(), add = (a, b) => { (N.get(a) || N.set(a, []).get(a)).push(b); (N.get(b) || N.set(b, []).get(b)).push(a); };
  for (let z = 2; z < H - 2; z++) for (let x = 2; x < W - 2; x++) { const i = z * W + x; if (diff(i, i - W)) add(z * w + x, z * w + x + 1); if (diff(i, i - 1)) add(z * w + x, (z + 1) * w + x); }
  let P = new Map(); const free = []; for (const [c, n] of N) { const x = c % w, z = c / w | 0, i = z * W + x; P.set(c, [x, z]); if (n.length === 2 && !pin[i] && !pin[i - 1] && !pin[i - W] && !pin[i - W - 1]) free.push(c); }
  for (let k = 0; k < (sq ? 2 : 7); k++) { const Q = new Map(); for (const c of free) { const [a, b] = N.get(c), p = P.get(c), u = P.get(a), v = P.get(b), x0 = c % w, z0 = c / w | 0, g = k % 2 && !sq ? -.34 : .62, x = p[0] + ((u[0] + v[0]) / 2 - p[0]) * g, z = p[1] + ((u[1] + v[1]) / 2 - p[1]) * g; Q.set(c, [Math.max(x0 - .46, Math.min(x0 + .46, x)), Math.max(z0 - .46, Math.min(z0 + .46, z))]); } for (const [c, q] of Q) P.set(c, q); }
  const D = new Map(); for (const c of free) { const p = P.get(c), x = c % w, z = c / w | 0, dx = (p[0] - x) * CS, dz = (p[1] - z) * CS; const [a, b] = N.get(c), u = P.get(a), v = P.get(b), l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; D.set(c, { flat: Math.abs(dx) + Math.abs(dz) < .004, dx, dz, nx: -(v[1] - u[1]) / l, nz: (v[0] - u[0]) / l, s: 0 }); }
  const seen = new Set(); for (const c0 of D.keys()) { if (seen.has(c0)) continue; for (const first of N.get(c0)) { let c = c0, n = first, s = D.get(c0).s; seen.add(c0); while (D.has(n) && !seen.has(n)) { const p = P.get(c), q = P.get(n); s += Math.hypot(q[0] - p[0], q[1] - p[1]) * CS * (first === N.get(c0)[0] ? 1 : -1); D.get(n).s = s; seen.add(n); const [a, b] = N.get(n), m = a === c ? b : a; c = n; n = m; } } }   // длина вдоль стены, чтобы обои не рвались
  L.warp = D; L.cw = w; return D;
}
export const bent = (L, x, z) => { if (!L.warp) return false; const X = Math.round(x / CS), Z = Math.round(z / CS); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = L.warp.get((Z + b) * L.cw + X + a); if (q && Math.hypot(q.dx, q.dz) > .03) return true; } return false; };
