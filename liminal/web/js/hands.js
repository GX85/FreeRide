// Руки игрока: настоящая кисть со скелетом держит дальномер и пистолет.
import * as THREE from 'three';
import { person, getPerson, curl } from './people.js';
import { propMesh } from './assets.js';
const sideOnly = (o, s) => o.root.traverse(m => { if (!m.isSkinnedMesh) return; const g = m.geometry, p = g.attributes.position, ix = g.index.array, k = s === 'L' ? 1 : -1, out = []; for (let i = 0; i < ix.length; i += 3) if (p.getX(ix[i]) * k > 0) out.push(ix[i], ix[i + 1], ix[i + 2]); m.geometry = g.clone(); m.geometry.setIndex(out); m.castShadow = false; });
// кисть s встаёт в точку pos, пальцы смотрят по dir, ладонь повёрнута к palm
function place(o, s, pos, dir, palm) {
  o.root.updateMatrixWorld(true); const h = o.j['hand' + s], a = h.getWorldPosition(new THREE.Vector3()), y = new THREE.Vector3(0, -1, 0), n = o.palm[s].clone().addScaledVector(y, -o.palm[s].dot(y)).normalize(), M1 = new THREE.Matrix4().makeBasis(y, n, new THREE.Vector3().crossVectors(y, n)), d = dir.clone().normalize(), q = palm.clone().addScaledVector(d, -palm.dot(d)).normalize(), M2 = new THREE.Matrix4().makeBasis(d, q, new THREE.Vector3().crossVectors(d, q)), R = M2.multiply(M1.invert());
  const g = new THREE.Group(), t = new THREE.Group(); t.position.copy(a).negate(); t.add(o.root); g.add(t); g.setRotationFromMatrix(R); g.position.copy(pos); return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z), held = g => g.traverse(m => { if (m.isMesh) { m.castShadow = false; if (m.material.isMeshStandardMaterial) m.material.userData.held = 1; } });
export const POSE = {                       // углы найдены подгонкой: подушечки лежат на корпусе
  meter: { hand: [-.125, 0, -.0768], dir: [.86, .5, 0], palm: [0, 0, 1], f: [[-.4, .85], [-.126, 1.546], [.061, 1.62], [.3, 1.2]], th: [-.643, 1.3, .572], s: 1.1, k: .66, at: [-.118, -.212, -.36], rot: [-.32, .2, .04] },
  gun: { hand: [.0701, -.05, .19], dir: [0, .05, -1], palm: [-1, 0, 0], f: [[-.4, 1.5], [.284, 1.625], [.2, 1.737], [.264, 1.4]], th: [-.666, .391, .674], s: 1.7, k: .6, at: [.125, -.135, -.33], rot: [.03, .09, .06] },
};
export function makeHands(lcdT) {
  const out = {};
  for (const [k, s, prop] of [['meter', 'L', 'retro_multimeter'], ['gun', 'R', 'service_pistol']]) {
    const P = POSE[k], o = person(getPerson('arms')), m = new THREE.Group(), b = propMesh(prop); sideOnly(o, s); held(b); held(o.root); m.add(b); for (let i = 0; i < 4; i++) curl(o, s, i, ...P.f[i]); curl(o, s, 4, P.th[0], P.th[1]); if (P.th[2]) o.j['f' + s + 4].quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(o.palm[s], P.th[2]));
    m.add(place(o, s, V(...P.hand), V(...P.dir), V(...P.palm))); m.position.set(...P.at); m.rotation.set(...P.rot); m.scale.setScalar(P.k); m.userData.P = P; out[k] = m; if (k === 'gun') { b.rotation.y = Math.PI / 2; b.scale.setScalar(P.s); }
    else { const scr = new THREE.Mesh(new THREE.PlaneGeometry(.112 * P.s, .055 * P.s), new THREE.MeshBasicMaterial({ map: lcdT, color: 0xb8b8b8 })); scr.position.set(0, .185 * P.s, .0302 * P.s); b.scale.setScalar(P.s); m.add(scr); }
  }
  return out;
}
