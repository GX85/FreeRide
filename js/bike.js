'use strict';
/* Байк из геометрии. Метры, перед +X, верх +Y, право +Z, каретка в x=0. */
const FRAME = {
  bmx: { R: .255, t: .027, rear: [-.335, .255], front: [.595, .255], bb: [0, .29], ht: [.415, .69], hb: [.447, .57], grip: [.40, .97, .355], seat: [-.13, .575], stem: .045, travel: .02 },
  dj:  { R: .335, t: .029, rear: [-.385, .335], front: [.655, .335], bb: [0, .32], ht: [.435, .785], hb: [.478, .672], grip: [.42, 1.0, .375], seat: [-.17, .66], stem: .045, travel: .06 },
  dh:  { R: .37,  t: .034, rear: [-.445, .37], front: [.80, .37], bb: [0, .345], ht: [.50, .87], hb: [.553, .755], grip: [.46, 1.05, .395], seat: [-.21, .83], stem: .045, travel: .14 },
};
const std = (color, rough = .5, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });

function axisPivot(point, dir) {
  const outer = new THREE.Group(), spin = new THREE.Group(), inner = new THREE.Group();
  outer.position.copy(point); outer.quaternion.setFromUnitVectors(UP, dir); const m = new THREE.Matrix4().compose(outer.position, outer.quaternion, V(1, 1, 1)).invert(); m.decompose(inner.position, inner.quaternion, inner.scale);
  outer.add(spin); spin.add(inner); return { outer, spin, inner };
}
function buildWheel(f, M, rear, brakes) {
  const g = new THREE.Group(), R = f.R, t = f.t, big = t > .028;
  g.add(mesh(new THREE.TorusGeometry(R - t, t, 14, 72), M.rubber));
  const n = big ? 52 : 64, kn = new THREE.Group();
  for (let i = 0; i < n; i++) for (const [a, w] of big ? [[-.62, 1], [0, 1.25], [.62, 1]] : [[-.3, .8], [.3, .8]]) { const h = (i + (a ? .5 : 0)) / n * Math.PI * 2, rr = R - t + Math.cos(a) * (t + .001), b = box(big ? .011 : .005, big ? .017 : .011, .013 * w, M.rubber); b.position.set(Math.sin(h) * rr, Math.cos(h) * rr, Math.sin(a) * (t + .001)); b.rotation.set(a, 0, -h, 'ZXY'); kn.add(b); }
  g.add(kn);
  const ri = R - t * 1.95, rim = new THREE.LatheGeometry([[ri - .02, -.006], [ri - .004, -.014], [ri + .008, -.016], [ri + .008, .016], [ri - .004, .014], [ri - .02, .006], [ri - .02, -.006]].map(p => new THREE.Vector2(...p)), 64); rim.rotateX(Math.PI / 2); g.add(mesh(rim, M.rim));
  for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2, s = i % 2 ? 1 : -1, b = a + (i % 4 < 2 ? .5 : -.5); g.add(tube(V(Math.cos(b) * .022, Math.sin(b) * .022, s * .028), V(Math.cos(a) * (ri - .015), Math.sin(a) * (ri - .015), 0), .0011, M.steel, .0011, 4)); }
  const hub = tube(V(0, 0, -.045), V(0, 0, .045), .017, M.accent); g.add(hub); for (const s of [-1, 1]) g.add(tube(V(0, 0, s * .026), V(0, 0, s * .031), .027, M.accent)); g.add(tube(V(0, 0, -.075), V(0, 0, .075), .008, M.dark));
  if (brakes) { const rr = big && t > .03 ? .1 : .085, z = -.046, ro = mesh(new THREE.RingGeometry(rr - .017, rr, 48), M.disc); ro.position.z = z; g.add(ro); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(tube(V(Math.cos(a) * .02, Math.sin(a) * .02, z), V(Math.cos(a + .45) * (rr - .012), Math.sin(a + .45) * (rr - .012), z), .0035, M.steel, .0035, 6)); } }
  if (rear) for (let i = 0; i < (t > .03 ? 6 : 1); i++) { const c = mesh(new THREE.CylinderGeometry(.024 + i * .006, .024 + i * .006, .002, 26), M.steel); c.rotation.x = Math.PI / 2; c.position.z = .058 - i * .0042; g.add(c); }
  return bakeGroup(g);
}
function decal(a, b, r, tex, len, sx = 1) { // надпись-обёртка по трубе с двух сторон
  const g = new THREE.Group(), d = b.clone().sub(a), L = d.length() * len, m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .35, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const s of [1, -1]) { const w = r * 1.75, p = new THREE.Mesh(new THREE.PlaneGeometry(L, w, 1, 8), m), q = p.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); q.setZ(i, Math.sqrt(Math.max(0, (r * 1.02) ** 2 - y * y)) * sx + .0012); } p.geometry.computeVertexNormals(); if (s < 0) p.rotation.y = Math.PI; const h = new THREE.Group(); h.add(p); g.add(h); }
  g.position.copy(a).addScaledVector(d, .5); g.rotation.z = Math.atan2(d.y, d.x); return g;
}

function buildBike(b) {
  const f = FRAME[b.type], dh = b.type === 'dh', bmx = b.type === 'bmx', P = a => V(a[0], a[1], a[2] || 0), rear = P(f.rear), front = P(f.front), bb = P(f.bb), ht = P(f.ht), hb = P(f.hb), seat = P(f.seat);
  const M = {
    paint: new THREE.MeshPhysicalMaterial({ color: b.color, roughness: .32, metalness: .25, clearcoat: 1, clearcoatRoughness: .06 }), accent: std(b.accent, .3, .55), rubber: std('#17181a', .92), dark: std('#17181b', .42, .5), black: std('#0e0f11', .7),
    steel: std('#c6cacf', .25, .95), disc: std('#b9bdc2', .3, .9, { side: THREE.DoubleSide }), gold: std('#c79a4b', .18, .9), rim: std(bmx ? b.accent : '#1b1c1f', .35, .6),
  };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); root.position.x = 0;
  const axis = ht.clone().sub(hb).normalize(), frameP = axisPivot(ht, axis), frontP = axisPivot(ht, axis); body.add(frameP.outer, frontP.outer);
  const fr = new THREE.Group(), st = new THREE.Group(), low = new THREE.Group(); // рама, руль с короной, низ вилки

  /* рама */
  fr.add(tube(hb.clone().addScaledVector(axis, -.012), ht.clone().addScaledVector(axis, .008), dh ? .032 : .024, M.paint), tube(hb.clone().addScaledVector(axis, -.018), hb.clone().addScaledVector(axis, -.006), dh ? .036 : .028, M.dark), tube(ht.clone(), ht.clone().addScaledVector(axis, .014), dh ? .036 : .027, M.dark));
  fr.add((() => { const o = tube(bb.clone().setZ(-.043), bb.clone().setZ(.043), dh ? .036 : .026, M.paint); return o; })());
  const dt0 = bb.clone().add(V(.012, .012)), dt1 = hb.clone().addScaledVector(axis, .02), rD = dh ? .036 : bmx ? .02 : .024;
  let swing = null, piv = null;
  if (dh) {
    const mid = V(.2, .47), sTop = V(-.085, .70), k = V(.03, .555);
    fr.add(pipe([bb.clone().add(V(-.005, 0)), V(.1, .385), V(.31, .555), dt1], .035, M.paint, 30));
    fr.add(pipe([sTop, V(.12, .725), V(.34, .775), ht.clone().addScaledVector(axis, -.03)], .025, M.paint, 24), tube(bb, V(-.045, .56), .026, M.paint), tube(V(-.045, .55), sTop, .023, M.paint, .021), pipe([V(.24, .5), V(.36, .66), V(.43, .77)], .012, M.paint));
    fr.add(tube(sTop, V(-.155, .81), .0145, M.dark));
    for (const s of [-1, 1]) fr.add(box(.13, .05, .004, M.black, .13, .43, s * .037));
    const sh0 = V(-.04, .63), sh1 = V(.215, .52), sd = sh1.clone().sub(sh0), at = t => sh0.clone().addScaledVector(sd, t);
    fr.add(tube(at(0), at(.55), .011, M.steel), tube(at(.48), at(1), .021, M.dark), tube(at(.72), at(.74), .031, M.dark), tube(at(.1), at(.12), .031, M.dark), tube(at(.62), at(.62).add(V(.01, .07)), .015, M.gold));
    const sx = sd.clone().normalize(), sn = V(-sx.y, sx.x), co = []; for (let i = 0; i <= 84; i++) { const a = i / 84 * Math.PI * 12; co.push(at(.12 + .6 * i / 84).addScaledVector(sn, Math.cos(a) * .027).add(V(0, 0, Math.sin(a) * .027))); } fr.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(co), 240, .0045, 7), M.accent));
    piv = V(-.035, .43); swing = new THREE.Group(); swing.position.copy(piv); const w = new THREE.Group(); w.position.copy(piv).negate(); swing.add(w); swing.w = w;
    for (const s of [-1, 1]) { const z = s * .072; w.add(pipe([piv.clone().setZ(s * .045), V(-.2, .405, s * .066), rear.clone().setZ(z)], .0145, M.paint, 14), pipe([rear.clone().setZ(z), V(-.27, .52, s * .068), V(-.1, .665, s * .046)], .0115, M.paint, 14), tube(V(-.1, .665, s * .046), sh0.clone().setZ(s * .02), .011, M.accent), box(.05, .05, .012, M.dark, rear.x, rear.y, z)); }
    w.add(tube(V(-.2, .405, -.066), V(-.2, .405, .066), .011, M.paint), tube(piv.clone().setZ(-.055), piv.clone().setZ(.055), .02, M.accent), tube(sh0.clone().setZ(-.03), sh0.clone().setZ(.03), .009, M.steel));
  } else {
    const sj = V(seat.x * .74, seat.y - .055); fr.add(tube(dt0, dt1, rD, M.paint, rD * 1.05), tube(sj.clone().add(V(.005, -.012)), ht.clone().addScaledVector(axis, -.026), rD * .84, M.paint), tube(bb, sj, .0165, M.paint), tube(sj, V(seat.x * .9, seat.y), .0125, M.dark), tube(sj.clone().add(V(-.004, .002)), sj.clone().add(V(-.01, .02)), .021, M.dark));
    for (const s of [-1, 1]) fr.add(pipe([bb.clone().add(V(-.03, 0, s * .025)), V(-.13, bb.y - .003, s * .048), rear.clone().setZ(s * .064)], .0098, M.paint, 12), pipe([sj.clone().add(V(0, -.03, s * .012)), V(-.17, lerp(sj.y, rear.y, .3), s * .046), rear.clone().setZ(s * .064)], .0085, M.paint, 12), box(.045, .035, .007, M.paint, rear.x, rear.y, s * .066));
    fr.add(mesh(new THREE.SphereGeometry(.02, 12, 10), M.paint)); fr.children.at(-1).position.copy(hb).lerp(dt0, .07);
  }
  /* седло */
  const sa = mesh(new THREE.SphereGeometry(.1, 24, 16), M.black), sp = sa.geometry.attributes.position; for (let i = 0; i < sp.count; i++) { const x = sp.getX(i) * 1.32, y = sp.getY(i), z = sp.getZ(i), k = sstep(.09, -.11, x); sp.setXYZ(i, x, Math.max(y * .3, -.012) + k * .012, z * lerp(.24, .74, k)); } sa.geometry.computeVertexNormals(); const seatP = dh ? V(-.17, .835) : V(seat.x * .9 - .01, seat.y + .016); sa.position.copy(seatP); sa.rotation.z = bmx ? .3 : .14; fr.add(sa); for (const s of [-1, 1]) fr.add(tube(seatP.clone().add(V(-.07, -.022, s * .02)), seatP.clone().add(V(.06, -.012, s * .014)), .0035, M.steel, .0035, 6));
  /* бренд на нижней трубе */
  const dec = decal(dh ? V(.1, .385) : dt0, dh ? V(.335, .578) : dt1, dh ? .036 : rD, textTex(b.brand, { color: b.accent }), dh ? .92 : .78); const dec2 = decal(dh ? V(.0, .708) : V(seat.x * .74, seat.y - .065), dh ? V(.34, .775) : ht.clone().addScaledVector(axis, -.026), dh ? .0255 : rD * .85, textTex(b.model, { color: b.accent }), dh ? .5 : .42);

  /* вилка */
  const off = f.front[0] - (hb.x - axis.x * ((hb.y - f.R) / axis.y)), leg = z => { const e = V(front.x, front.y, z); return e; }, fwd = V(axis.y, -axis.x), at = (h, z) => { const p = hb.clone().addScaledVector(axis, h - hb.y); return p; };
  const base = y => hb.clone().addScaledVector(axis, (y - hb.y) / axis.y).addScaledVector(fwd, off * axis.y * .85);
  if (bmx) { st.add(tube(hb.clone().addScaledVector(axis, -.03), hb.clone().addScaledVector(axis, -.012), .024, M.paint)); for (const s of [-1, 1]) st.add(pipe([hb.clone().addScaledVector(axis, -.022).setZ(s * .018), hb.clone().addScaledVector(axis, -.05).add(V(.004, 0, s * .046)), V(front.x - .035, front.y + .1, s * .058), front.clone().setZ(s * .06)], .0125, M.paint, 16)); }
  else {
    const zL = dh ? .068 : .062, top = dh ? ht.y + .035 : hb.y - .01, rs = dh ? .0195 : .0165;
    for (const s of [-1, 1]) { st.add(tube(base(f.R + .16).setZ(s * zL), base(top).setZ(s * zL), rs, dh ? M.gold : M.steel), ); st.add(tube(base(top).setZ(s * zL), base(top + .008).setZ(s * zL), rs * 1.1, s > 0 ? M.accent : M.dark));
      low.add(tube(base(f.R + .02).setZ(s * zL), base(f.R + (dh ? .235 : .2)).setZ(s * zL), rs * 1.22, M.dark, rs * 1.38), tube(base(f.R + (dh ? .235 : .2)).setZ(s * zL), base(f.R + (dh ? .245 : .208)).setZ(s * zL), rs * 1.5, M.black), tube(front.clone().setZ(s * zL), base(f.R + .05).setZ(s * zL), rs * 1.1, M.dark)); }
    for (const y of dh ? [hb.y - .02, ht.y + .012] : [hb.y - .012]) { const c = base(y); st.add(tube(c.clone().setZ(-zL), c.clone().setZ(zL), .017, M.dark), tube(c, hb.clone().addScaledVector(axis, (y - hb.y) / axis.y), .02, M.dark)); for (const s of [-1, 1]) st.add(tube(c.clone().setZ(s * zL).addScaledVector(axis, -.016), c.clone().setZ(s * zL).addScaledVector(axis, .016), rs * 1.5, M.dark)); }
    low.add(pipe([base(f.R + .2).setZ(-zL), base(f.R + .245).add(V(.03, 0, -zL * .6)), base(f.R + .25).add(V(.035, 0, zL * .6)), base(f.R + .2).setZ(zL)], .011, M.dark, 14), tube(front.clone().setZ(-zL - .012), front.clone().setZ(zL + .012), .011, M.dark), box(.05, .06, .022, M.accent, front.x - .078, front.y + .055, -.05));
    const mg = mesh(new THREE.TorusGeometry(f.R + .02, .034, 5, 14, .8), M.black); mg.scale.z = 1.2; mg.position.copy(front); mg.rotation.z = 1.35; low.add(mg);
  }
  /* руль */
  const cl = ht.clone().addScaledVector(axis, dh ? .06 : .035).add(V(f.stem, 0)), [gx, gy, gz] = f.grip;
  st.add(tube(ht.clone().addScaledVector(axis, .01), ht.clone().addScaledVector(axis, dh ? .066 : .05), .019, M.dark), tube(ht.clone().addScaledVector(axis, dh ? .05 : .035), cl, .02, M.dark), tube(cl.clone().setZ(-.028), cl.clone().setZ(.028), .021, M.dark));
  const barM = bmx ? M.dark : M.dark, half = s => bmx ? [V(cl.x, cl.y, 0), V(cl.x, cl.y, s * .05), V(cl.x - .005, cl.y + .05, s * .1), V(gx + .02, gy - .035, s * .165), V(gx + .012, gy, s * .215), V(gx, gy, s * (gz + .05))] : [V(cl.x, cl.y, 0), V(cl.x, cl.y, s * .05), V(cl.x - .004, lerp(cl.y, gy, .8), s * .13), V(gx + .012, gy - .004, s * .2), V(gx, gy, s * (gz + .05))];
  for (const s of [-1, 1]) { st.add(pipe(half(s), .0112, barM, 40)); st.add(tube(V(gx + .008, gy, s * (gz - .07)), V(gx, gy, s * (gz + .055)), .0165, M.accent)); for (let i = 0; i < 7; i++) st.add(tube(V(gx + .006 - i * .001, gy, s * (gz - .055 + i * .016)), V(gx + .006 - i * .001, gy, s * (gz - .051 + i * .016)), .0185, M.accent, .0185, 12)); if (!bmx || s > 0) st.add(tube(V(gx + .012, gy - .004, s * (gz - .1)), V(gx + .055, gy - .012, s * (gz - .11)), .011, M.dark), pipe([V(gx + .055, gy - .014, s * (gz - .105)), V(gx + .07, gy - .02, s * (gz - .05)), V(gx + .06, gy - .024, s * (gz + .02))], .005, M.steel, 10)); }
  if (bmx) st.add(tube(V(gx + .021, gy - .075, -.142), V(gx + .021, gy - .075, .142), .0088, barM));
  if (!bmx) { st.add(pipe([V(gx + .05, gy, gz - .12), V(cl.x + .09, cl.y + .03, .1), V(ht.x + .07, ht.y - .06, .05), V(ht.x, hb.y - .02, .045)], .0028, M.black, 24)); }
  const plate = mesh(new THREE.PlaneGeometry(.17, .145), new THREE.MeshStandardMaterial({ map: textTex(String(7 + BIKES.indexOf(b) * 11), { bg: '#f7f3ea', color: '#1d1210', w: 256, h: 220, size: .7 }), side: THREE.DoubleSide, roughness: .5 })); plate.position.set(cl.x + (dh ? .055 : .04), cl.y - .035, 0); plate.rotation.set(0, Math.PI / 2, 0); plate.rotateX(-.3);

  bakeGroup(fr); fr.add(dec, dec2); bakeGroup(st); st.add(plate); bakeGroup(low);
  frameP.inner.add(fr); frontP.inner.add(st, low);
  const wr = new THREE.Group(), wf = new THREE.Group(); wr.position.copy(rear); wf.position.copy(front); wr.add(buildWheel(f, M, true, !bmx)); wf.add(buildWheel(f, M, false, !bmx)); low.add(wf);
  if (swing) { bakeGroup(swing.w); swing.w.add(wr); fr.add(swing); } else fr.add(wr);
  /* шатуны, цепь */
  const cr = new THREE.Group(), arm = new THREE.Group(), rs = bmx ? .052 : dh ? .07 : .058, L = .168; cr.position.copy(bb);
  const teeth = mesh(new THREE.CylinderGeometry(rs, rs, .003, bmx ? 25 : 34), M.steel), ringA = mesh(new THREE.TorusGeometry(rs * .8, rs * .13, 6, 30), M.accent); teeth.rotation.x = Math.PI / 2; teeth.position.z = ringA.position.z = .056; ringA.scale.z = .4; arm.add(teeth, ringA);
  for (const s of [-1, 1]) arm.add(tube(V(0, 0, s * .078), V(s * L, 0, s * .092), .0145, M.dark, .0115), ball(.02, M.dark, V(0, 0, s * .078)));
  arm.add(tube(V(0, 0, -.08), V(0, 0, .08), .012, M.steel)); cr.add(bakeGroup(arm)); const ped = [];
  for (const s of [1, -1]) { const p = new THREE.Group(), q = new THREE.Group(); q.add(box(.1, .016, .095, M.accent, 0, 0, s * .055), tube(V(0, 0, 0), V(0, 0, s * .1), .007, M.steel)); for (const x of [-.042, -.015, .015, .042]) for (const z of [.02, .09]) q.add(box(.005, .026, .005, M.steel, x, 0, s * z)); p.position.set(s * L, 0, s * .098); p.add(bakeGroup(q)); cr.add(p); ped.push(p); }
  fr.add(cr);
  const cz = .056, rc = bmx ? .025 : dh ? .035 : .025, ch = new THREE.Group(); ch.add(tube(V(bb.x, bb.y + rs, cz), V(rear.x, rear.y + rc, cz), .0042, M.steel, .0042, 5), tube(V(bb.x, bb.y - rs, cz), V(rear.x, rear.y - rc - (dh ? .06 : 0), cz), .0042, M.steel, .0042, 5)); if (dh) ch.add(tube(V(rear.x, rear.y - .02, cz), V(rear.x + .03, rear.y - .1, cz), .012, M.dark), ball(.017, M.accent, V(rear.x + .03, rear.y - .1, cz), [1, 1, .4])); fr.add(bakeGroup(ch));

  const cx = (rear.x + front.x) / 2; body.position.x = -cx;
  const mk = z => { const o = new THREE.Object3D(); o.position.set(gx, gy, z); frontP.inner.add(o); return o; }, grips = [mk(gz), mk(-gz)];
  const api = { root, f, cx, grips, ped, body, comp: 0,
    /** o: {crank, wheel, comp, whip, bar, steer} */
    set(o) { const c = clamp(o.comp || 0, 0, 1.1) * f.travel; api.comp = c; body.position.y = -c; low.position.copy(axis).multiplyScalar(c / axis.y); if (swing) swing.rotation.z = -c / Math.abs(rear.x - piv.x); else wr.position.y = rear.y + c;
      frameP.spin.rotation.y = o.whip || 0; frontP.spin.rotation.y = (o.bar || 0) - (o.steer || 0); wr.rotation.z = wf.rotation.z = -(o.wheel || 0); cr.rotation.z = -(o.crank || 0); for (const p of ped) p.rotation.z = (o.crank || 0); } };
  api.set({}); return api;
}
