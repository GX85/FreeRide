// Маленький сборщик трубок и эллипсоидов.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  tube(pts, rf, seg = 16, rad = 5) {      // шланг по точкам с меняющейся толщиной
    const c = new THREE.CatmullRomCurve3(pts), f = c.computeFrenetFrames(seg, false), o = this.p.length / 3, q = V();
    for (let s = 0; s <= seg; s++) { const t = s / seg, r = rf(t); c.getPoint(t, q); for (let a = 0; a < rad; a++) { const k = a / rad * Math.PI * 2, nx = f.normals[s].x * Math.cos(k) + f.binormals[s].x * Math.sin(k), ny = f.normals[s].y * Math.cos(k) + f.binormals[s].y * Math.sin(k), nz = f.normals[s].z * Math.cos(k) + f.binormals[s].z * Math.sin(k); this.p.push(q.x + nx * r, q.y + ny * r, q.z + nz * r); this.n.push(nx, ny, nz); this.u.push(a / rad, t * 6); } }
    for (let s = 0; s < seg; s++) for (let a = 0; a < rad; a++) { const b = (a + 1) % rad, A = o + s * rad + a, B = o + s * rad + b, C = A + rad, D = B + rad; this.i.push(A, C, B, B, C, D); } return this;
  }
  ell(x, y, z, rx, ry, rz, w = 18, h = 12, wob = 0) { const g = new THREE.SphereGeometry(1, w, h), P = g.attributes.position, o = this.p.length / 3; for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), c = P.getZ(i), k = 1 + wob * Math.sin(a * 7 + b * 9) * Math.cos(c * 8 + b * 5); this.p.push(x + a * rx * k, y + b * ry * k, z + c * rz * k); const l = Math.hypot(a / rx, b / ry, c / rz); this.n.push(a / rx / l, b / ry / l, c / rz / l); this.u.push(a, b); } for (const i of g.index.array) this.i.push(o + i); g.dispose(); return this; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); return g; }
}
