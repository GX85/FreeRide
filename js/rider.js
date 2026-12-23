'use strict';
/* Гонщик: сегменты тела на суставах. Обычно позу считает IK, при падении те же суставы ведёт ragdoll. */
const LEN = { th: .44, sh: .44, ua: .30, fa: .275, torso: .50, shoulder: .195, hip: .1 };
function ik(a, b, l1, l2, pole) { // положение локтя или колена
  const d = b.clone().sub(a); let L = d.length(); if (L > (l1 + l2) * .998) { L = (l1 + l2) * .998; d.setLength(L); b.copy(a).add(d); } if (L < .12) { L = .12; }
  const k = (l1 * l1 + L * L - l2 * l2) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)); d.normalize(); const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); return a.clone().addScaledVector(d, k).addScaledVector(p, h);
}
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4();
function orient(o, a, b, side) { _y.copy(b).sub(a).normalize(); _x.crossVectors(_y, side).normalize(); _z.crossVectors(_x, _y); o.position.copy(a); o.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }

function buildRider(kit) {
  const cloth = tex('cloth').normalMap, C = (c, r = .85) => new THREE.MeshStandardMaterial({ color: c, roughness: r, normalMap: cloth, normalScale: new THREE.Vector2(.9, .9) });
  const M = { jersey: C(kit.jersey), sleeve: C(kit.sleeve), pants: C(kit.pants), pad: std('#15171a', .6), glove: C('#1a1b1e', .7), shoe: std('#ece7dc', .6), sole: std('#a9713f', .8), shell: new THREE.MeshPhysicalMaterial({ color: kit.helmet, roughness: .25, clearcoat: 1, clearcoatRoughness: .05 }), stripe: new THREE.MeshPhysicalMaterial({ color: kit.jersey, roughness: .3, clearcoat: 1 }), lens: new THREE.MeshPhysicalMaterial({ color: '#1f8f96', roughness: .05, metalness: .9, clearcoat: 1 }) };
  const g = new THREE.Group(), S = {};
  // профиль вдоль сегмента: [доля длины, радиус по X, сплющивание, сдвиг]
  const limb = (len, pts, m, sq = 1) => { const c = new THREE.SplineCurve(pts.map(([t, r]) => new THREE.Vector2(r, t * len))), geo = new THREE.LatheGeometry(c.getPoints(22).map(p => { p.x = Math.max(p.x, .0005); return p; }), 20); geo.scale(1, 1, sq); return mesh(geo, m); };
  const seg = (...ms) => { const o = new THREE.Group(); o.add(...ms); g.add(o); return o; };
  const flat = (o, f) => { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) f(p, i); o.geometry.computeVertexNormals(); return o; };
  for (const s of 'LR') {
    S['th' + s] = seg(limb(LEN.th, [[-.16, 0], [-.1, .07], [.05, .098], [.35, .091], [.75, .07], [1, .064], [1.08, .045], [1.11, 0]], M.pants));
    const kp = mesh(new THREE.SphereGeometry(.066, 18, 14, 0, Math.PI * 2, 0, Math.PI), M.pad); kp.scale.set(.75, 1.35, .95); kp.position.set(.022, .0, 0);
    S['sh' + s] = seg(limb(LEN.sh, [[-.08, 0], [-.05, .045], [.05, .064], [.28, .068], [.6, .054], [.84, .047], [.9, .05], [.91, 0]], M.pants), kp, limb(LEN.sh, [[.8, .0], [.8, .041], [.95, .038], [1, .036], [1, 0]], M.pad));
    const ft = new THREE.Group(), up = mesh(new THREE.SphereGeometry(.05, 20, 14), M.shoe), so = mesh(new THREE.CylinderGeometry(.05, .052, .018, 24), M.sole); up.scale.set(2.45, 1.05, .92); up.position.set(.045, .012, 0); flat(up, (p, i) => { const x = p.getX(i), y = p.getY(i); p.setY(i, Math.max(y * (x > .012 ? .72 : 1.15), -.03)); }); so.scale.set(2.5, 1, .98); so.position.set(.045, -.028, 0);
    ft.add(up, so, ball(.042, M.shoe, V(-.028, .04, 0), [1.05, 1.2, .95]), box(.05, .012, .085, M.stripe, .05, .048, 0)); S['ft' + s] = seg(ft);
    S['ua' + s] = seg(limb(LEN.ua, [[-.2, 0], [-.14, .055], [.05, .072], [.4, .062], [.8, .05], [1.02, .047], [1.1, .03], [1.12, 0]], M.jersey));
    S['fa' + s] = seg(limb(LEN.fa, [[-.1, 0], [-.06, .035], [.08, .051], [.3, .052], [.7, .042], [.9, .039], [.91, 0]], M.sleeve), limb(LEN.fa, [[.82, 0], [.82, .033], [.95, .034], [1, .03], [1.02, 0]], M.glove));
    const ha = new THREE.Group(); ha.add(ball(.04, M.glove, V(0, 0, 0), [1, .95, 1.15])); for (let i = 0; i < 4; i++) ha.add(ball(.0165, M.glove, V(.032, -.014, -.033 + i * .022), [1.15, 1.3, .85]), box(.018, .008, .014, M.pad, .026, .026, -.033 + i * .022)); S['ha' + s] = seg(ha);
  }
  const T = LEN.torso;
  const chest = limb(T, [[-.1, 0], [-.06, .09], [.02, .112], [.25, .108], [.5, .122], [.75, .134], [.92, .118], [1.04, .07], [1.1, .045], [1.12, 0]], M.jersey, 1.32), hips = limb(.2, [[-.62, 0], [-.55, .07], [-.2, .118], [.25, .121], [.62, .113], [.66, 0]], M.pants, 1.28), belt = limb(.05, [[-.5, .114], [.5, .117]], M.pad, 1.3);
  S.torso = seg(chest, hips, belt); belt.position.y = .1;
  // надписи: спина и грудь
  const back = new THREE.Mesh(new THREE.CylinderGeometry(.139, .131, .17, 24, 1, true, Math.PI * 1.5 - .95, 1.9), new THREE.MeshStandardMaterial({ map: textTex(kit.label, { color: kit.sleeve, w: 512, h: 256, size: .42 }), transparent: true, roughness: .85, polygonOffset: true, polygonOffsetFactor: -4 })); back.scale.z = 1.34; back.position.set(-.002, T * .68, 0); S.torso.add(back);
  const num = new THREE.Mesh(new THREE.CylinderGeometry(.129, .118, .16, 24, 1, true, Math.PI * 1.5 - .7, 1.4), new THREE.MeshStandardMaterial({ map: textTex('26', { color: kit.sleeve, w: 256, h: 200, size: .95 }), transparent: true, roughness: .85, polygonOffset: true, polygonOffsetFactor: -4 })); num.scale.z = 1.36; num.position.set(-.004, T * .34, 0); S.torso.add(num);
  /* фуллфейс */
  const he = new THREE.Group(), R = .134, shell = mesh(new THREE.SphereGeometry(R, 36, 28), M.shell); flat(shell, (p, i) => { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (x > .03 && y < .035 && y > -.055) x = lerp(x, .062, .75); if (y < -.085) y = -.085 + (y + .085) * .25; p.setXYZ(i, x * 1.13, y * 1.04, z * .93); });
  const chin = pipe([V(-.02, -.052, .112), V(.075, -.062, .1), V(.15, -.07, .055), V(.172, -.071, 0), V(.15, -.07, -.055), V(.075, -.062, -.1), V(-.02, -.052, -.112)], .031, M.shell, 30), frame = mesh(new THREE.SphereGeometry(.119, 28, 16, Math.PI - 1.12, 2.24, 1.12, .68), M.pad), lens = mesh(new THREE.SphereGeometry(.123, 28, 16, Math.PI - .95, 1.9, 1.2, .5), M.lens);
  for (const o of [frame, lens]) { o.scale.set(1.04, 1, .9); o.position.set(.005, -.002, 0); }
  const vs = new THREE.Shape(); vs.moveTo(-.05, -.1); vs.quadraticCurveTo(.12, -.105, .15, -.055); vs.lineTo(.158, 0); vs.lineTo(.15, .055); vs.quadraticCurveTo(.12, .105, -.05, .1); vs.closePath();
  const vg = new THREE.ExtrudeGeometry(vs, { depth: .007, bevelEnabled: true, bevelSize: .004, bevelThickness: .003, curveSegments: 14 }); vg.rotateX(Math.PI / 2); const visor = flat(mesh(vg, M.stripe), (p, i) => { const z = p.getZ(i); p.setY(i, p.getY(i) - z * z * 3.4); }); visor.position.set(.075, .1, 0); visor.rotation.z = .2;
  he.add(shell, chin, frame, lens, visor, tube(V(-.16, .02, 0), V(-.155, .021, 0), .02, M.pad)); for (const s of [-1, 1]) { he.add(box(.13, .02, .012, M.stripe, -.045, .035, s * .1155), box(.05, .012, .02, M.pad, .162, -.07, s * .022)); }
  for (let i = -1; i < 2; i++) he.add(box(.05, .012, .014, M.pad, -.02, .136, i * .04)); S.head = seg(he);
  S.neck = seg(limb(.12, [[-.3, 0], [-.2, .055], [.5, .05], [1, .05], [1.05, 0]], M.pad));
  for (const k in S) { const parts = S[k]; if (k !== 'torso') bakeGroup(parts); }

  const J = {}; for (const k of ['hip', 'chest', 'head', 'elL', 'elR', 'haL', 'haR', 'knL', 'knR', 'foL', 'foR']) J[k] = V(0, 0, 0);
  const api = { group: g, J, off: 0, headTilt: 0, side: V(0, 0, 1),
    root(k, s) { const q = V(0, 0, 0), t = _y.copy(J.chest).sub(J.hip).normalize().clone(), z = api.side.clone().addScaledVector(t, -api.side.dot(t)).normalize(); return k === 'sh' ? q.copy(J.chest).addScaledVector(z, s * LEN.shoulder).addScaledVector(t, -.045) : q.copy(J.hip).addScaledVector(z, s * LEN.hip); },
    place() { // раскладывает меши по суставам
      const sd = api.side; orient(S.torso, J.hip, J.chest, sd); orient(S.neck, J.chest, J.head, sd); S.head.position.copy(J.head); const f = _y.copy(J.head).sub(J.chest).normalize(); S.head.quaternion.setFromAxisAngle(V(0, 0, 1), api.free ? Math.atan2(f.y, f.x) - 1.2 : api.headTilt); S.head.rotateY(api.look || 0);
      for (const [s, z] of [['R', 1], ['L', -1]]) { const h = api.root('hip', z), a = api.root('sh', z); orient(S['th' + s], h, J['kn' + s], sd); orient(S['sh' + s], J['kn' + s], J['fo' + s], sd); orient(S['ua' + s], a, J['el' + s], sd); orient(S['fa' + s], J['el' + s], J['ha' + s], sd); S['ha' + s].position.copy(J['ha' + s]); S['ha' + s].quaternion.copy(S['fa' + s].quaternion); if (!api.free) S['ha' + s].quaternion.slerp(new THREE.Quaternion(), 1 - (api.handOff || 0)); S['ft' + s].position.copy(J['fo' + s]); S['ft' + s].quaternion.copy(S['sh' + s].quaternion).multiply(_qf); if (!api.free) S['ft' + s].quaternion.slerp(new THREE.Quaternion(), 1 - api.off); } },
    /** Поза на байке в координатах корня байка. o: {crouch, lean, turn, sup, noh, whip, bar, air, t} */
    pose(o, bike) {
      const f = bike.f, dx = -bike.cx, dy = -bike.comp, cr = o.crouch || 0, sup = o.sup || 0, noh = o.noh || 0, lean = o.lean || 0, tn = o.turn || 0; api.free = false;
      bike.root.updateWorldMatrix(true, true); const loc = m => bike.root.worldToLocal(m.getWorldPosition(new THREE.Vector3()));
      const base = f.grip[1], hip = V(-.30 - cr * .13 + lean * .16 + dx, base + .035 - cr * .2 + dy, tn * .07), ch = V(0, 0, 0), an = 1.0 - cr * .32 - lean * .12; ch.set(hip.x + Math.cos(an) * LEN.torso, hip.y + Math.sin(an) * LEN.torso * .92, tn * .13);
      const gr = [loc(bike.grips[0]), loc(bike.grips[1])]; gr.forEach(p => p.y += .012); const pd = bike.ped.map(p => loc(p)); pd.forEach((p, i) => { p.y += .036; p.x -= .035; p.z += (i ? -1 : 1) * .058; });
      let hR = gr[0].clone(), hL = gr[1].clone(), fR = pd[0].clone(), fL = pd[1].clone(); const g0 = V(f.grip[0] + dx, f.grip[1] + dy);
      if (o.bar) { const k = Math.sin(clamp(o.bar / 2, 0, Math.PI)), q = Math.min(1, k * 2.2); hR = V(f.grip[0] + dx, f.grip[1] + dy, f.grip[2]).lerp(V(g0.x - .06, g0.y + .3, .36), q); hL = V(f.grip[0] + dx, f.grip[1] + dy, -f.grip[2]).lerp(V(g0.x + .02, g0.y + .26, -.4), q); }
      if (o.whip) { const k = Math.min(1, Math.sin(clamp(o.whip / 2, 0, Math.PI)) * 1.8), fx = V(-.05 + dx, f.grip[1] - .33, .15), fz = V(.03 + dx, f.grip[1] - .36, -.13), pr = V(dx, f.bb[1] + .04, .15); fR = (k < 1 ? pd[0].clone() : fx.clone()).lerp(fx, k); fL = (k < 1 ? pd[1].clone() : fz.clone()).lerp(fz, k); hip.lerp(V(-.27 + dx, base + .16, 0), k); ch.lerp(V(.12 + dx, base + .42, 0), k); api.off = 0; }
      if (sup) { hip.lerp(V(-.52 + dx, base + .22, 0), sup); ch.lerp(V(-.05 + dx, base + .36, 0), sup); fR.lerp(V(-1.36 + dx, base + .22, .12), sup); fL.lerp(V(-1.33 + dx, base + .30, -.14), sup); }
      if (noh) { hip.lerp(V(-.2 + dx, base - .02, 0), noh); ch.lerp(V(-.12 + dx, base + .5, 0), noh); hR.lerp(V(-.02 + dx, base + .98, .56), noh); hL.lerp(V(-.02 + dx, base + .98, -.56), noh); }
      const b = Math.sin((o.t || 0) * 2.2) * .006; ch.y += b;
      J.hip.copy(hip); J.chest.copy(ch); const n = V(ch.x - hip.x, ch.y - hip.y).normalize(); J.head.copy(ch).add(V(n.x * .1 + .075 - noh * .05, n.y * .1 + .115 + sup * .03, tn * .02)); api.headTilt = lerp(-.12, .1, sup) + (o.look || 0) + noh * .3; api.off = Math.max(sup, 0); api.handOff = Math.max(noh, o.bar ? .6 : 0);
      J.haR.copy(hR); J.haL.copy(hL); J.foR.copy(fR); J.foL.copy(fL);
      for (const [s, z] of [['R', 1], ['L', -1]]) { J['kn' + s].copy(ik(api.root('hip', z), J['fo' + s], LEN.th, LEN.sh, V(1, .25 - sup * 1.2, z * (.28 + cr * .25)))); J['el' + s].copy(ik(api.root('sh', z), J['ha' + s], LEN.ua, LEN.fa, V(-.35 - noh, .35 - noh * .8, z * (1 - noh * .5)))); }
      api.place();
    } };
  return api;
}
const _qf = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI);

/** Ragdoll на интеграции Верле. Работает в плоской системе координат места падения. */
function makeRagdoll(J, vel, ground) {
  const P = {}, L = []; for (const k in J) P[k] = { p: J[k].clone(), o: J[k].clone().addScaledVector(vel, -1 / 120).add(V(hash(k.length + J[k].x) - .5, hash(J[k].y) - .5, hash(J[k].z + 3) - .5).multiplyScalar(.035)) };
  const link = (a, b, s = 1) => L.push([P[a], P[b], P[a].p.distanceTo(P[b].p), s]);
  for (const [a, b] of [['hip', 'chest'], ['chest', 'head'], ['chest', 'elL'], ['chest', 'elR'], ['elL', 'haL'], ['elR', 'haR'], ['hip', 'knL'], ['hip', 'knR'], ['knL', 'foL'], ['knR', 'foR']]) link(a, b); for (const [a, b] of [['hip', 'head'], ['elL', 'elR'], ['knL', 'knR'], ['hip', 'foL'], ['hip', 'foR'], ['chest', 'knL'], ['chest', 'knR'], ['chest', 'haL'], ['chest', 'haR']]) link(a, b, .06);
  return dt => { for (const k in P) { const q = P[k], v = q.p.clone().sub(q.o); q.o.copy(q.p); q.p.add(v.multiplyScalar(.998)); q.p.y -= G / M * dt * dt; }
    for (let i = 0; i < 5; i++) { for (const [a, b, d, s] of L) { const e = b.p.clone().sub(a.p), l = e.length() || .001; e.multiplyScalar((l - d) / l * .5 * s); a.p.add(e); b.p.sub(e); }
      for (const k in P) { const q = P[k], r = k === 'head' ? .15 : k === 'chest' || k === 'hip' ? .13 : .06, y = ground(q.p.x, q.p.z) + r; if (q.p.y < y) { q.p.y = Math.min(y, q.p.y + .3); q.o.x = lerp(q.o.x, q.p.x, .12); q.o.z = lerp(q.o.z, q.p.z, .12); q.o.y = lerp(q.o.y, q.p.y, .5); } } }
    for (const k in J) J[k].copy(P[k].p); };
}
