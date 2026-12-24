// Shared helpers: seeded random, noise, and a small mesh builder that merges
// everything drawn with the same material into one mesh.
import * as THREE from '../lib/three.module.min.js';
export { THREE };

export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + f() * (hi - lo);
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  return f;
}

export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// Value noise. With a period it tiles, which the texture generator relies on.
export function noise(x, y, per = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const w = per ? v => ((v % per) + per) % per : v => v;
  const x0 = w(xi), x1 = w(xi + 1), y0 = w(yi), y1 = w(yi + 1);
  const a = hash2(x0, y0), b = hash2(x1, y0), c = hash2(x0, y1), d = hash2(x1, y1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function fbm(x, y, oct = 4, per = 0) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise(x, y, per); n += a; a *= 0.5; x *= 2; y *= 2; if (per) per *= 2;
  }
  return s / n;
}

const _c = new THREE.Color();
const colCache = new Map();
export function rgb(hex) {
  if (Array.isArray(hex)) return hex;
  let c = colCache.get(hex);
  if (!c) { _c.set(hex); c = [_c.r, _c.g, _c.b]; colCache.set(hex, c); }
  return c;
}
export const shade = (hex, k) => rgb(hex).map(v => v * k);

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();

// Raw triangle soup with position, normal, uv (in metres) and colour.
export class Soup {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(x, y, z, nx, ny, nz, u, v, col) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(col[0], col[1], col[2]);
    return this.p.length / 3 - 1;
  }
  geometry(uvScale = 1) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    const uv = new Float32Array(this.u.length);
    for (let k = 0; k < uv.length; k++) uv[k] = this.u[k] / uvScale;
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
}

const FACES = [
  [1, 0, 0, 2, 1], [-1, 0, 0, 2, 1], [0, 1, 0, 0, 2], [0, -1, 0, 0, 2], [0, 0, 1, 0, 1], [0, 0, -1, 0, 1],
];

export class Builder {
  constructor() { this.soups = new Map(); this.m = new THREE.Matrix4(); this.stack = []; }
  soup(mat) { let s = this.soups.get(mat); if (!s) this.soups.set(mat, s = new Soup()); return s; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
    this.stack.push(this.m.clone());
    const e = new THREE.Euler(rx, ry, rz, 'YXZ');
    this.m.multiply(new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(e),
      Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)));
    return this;
  }
  pop() { this.m = this.stack.pop(); return this; }
  // Box: x,z centre, y bottom.
  box(mat, x, y, z, w, h, d, col = 0xffffff, o = {}) {
    const s = this.soup(mat), c = rgb(col);
    if (o.ry || o.rx || o.rz) {
      this.push(x, y, z, o.ry || 0, o.rx || 0, o.rz || 0);
      this.box(mat, 0, 0, 0, w, h, d, col, { skip: o.skip }); this.pop(); return this;
    }
    const lo = [x - w / 2, y, z - d / 2], hi = [x + w / 2, y + h, z + d / 2];
    const tw = o.top || 0; // taper of the top, in metres per side
    _nm.getNormalMatrix(this.m);
    for (let f = 0; f < 6; f++) {
      if (o.skip && o.skip.includes(f)) continue;
      const [nx, ny, nz, ua, va] = FACES[f];
      const ax = f >> 1, side = f % 2 ? lo : hi;
      _n.set(nx, ny, nz).applyMatrix3(_nm).normalize();
      const base = s.count;
      for (let k = 0; k < 4; k++) {
        const a = (k === 1 || k === 2) ? 1 : 0, b = k > 1 ? 1 : 0;
        const q = [0, 0, 0];
        q[ax] = side[ax]; q[ua] = a ? hi[ua] : lo[ua]; q[va] = b ? hi[va] : lo[va];
        const uu = q[ua], vv = q[va];
        if (tw && q[1] === hi[1]) { q[0] += (q[0] < x ? tw : -tw); q[2] += (q[2] < z ? tw : -tw); }
        _v.set(q[0], q[1], q[2]).applyMatrix4(this.m);
        s.vert(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, uu, vv, c);
      }
      const flip = f === 0 || f === 2 || f === 5;
      if (flip) s.i.push(base, base + 2, base + 1, base, base + 3, base + 2);
      else s.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    return this;
  }
  // Four corners, counter-clockwise seen from the front.
  quad(mat, a, b, c, d, col = 0xffffff, uv = null) {
    const s = this.soup(mat), cc = rgb(col);
    const e1 = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const e2 = new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const lu = e1.length(), lv = e2.length();
    _nm.getNormalMatrix(this.m);
    const n = e1.cross(e2).applyMatrix3(_nm).normalize();
    const U = uv || [[0, 0], [lu, 0], [lu, lv], [0, lv]], base = s.count;
    [a, b, c, d].forEach((q, k) => {
      _v.set(q[0], q[1], q[2]).applyMatrix4(this.m);
      s.vert(_v.x, _v.y, _v.z, n.x, n.y, n.z, U[k][0], U[k][1], cc);
    });
    s.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    return this;
  }
  tri(mat, a, b, c, col = 0xffffff) {
    const s = this.soup(mat), cc = rgb(col);
    const e1 = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const e2 = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    _nm.getNormalMatrix(this.m);
    const n = e1.cross(e2).applyMatrix3(_nm).normalize(), base = s.count;
    for (const q of [a, b, c]) {
      _v.set(q[0], q[1], q[2]).applyMatrix4(this.m);
      const uu = Math.abs(n.x) > 0.7 ? q[2] : q[0];
      s.vert(_v.x, _v.y, _v.z, n.x, n.y, n.z, uu, q[1], cc);
    }
    s.i.push(base, base + 1, base + 2);
    return this;
  }
  // Surface of revolution, y up. profile = [[r,y],...] bottom to top.
  lathe(mat, x, y, z, prof, seg = 20, col = 0xffffff, o = {}) {
    const s = this.soup(mat), cols = Array.isArray(col) && Array.isArray(col[0]) || Array.isArray(col) && typeof col[0] !== 'number' ? col : null;
    const c0 = cols ? null : rgb(col);
    const arc = o.arc || TAU, a0 = o.a0 || 0;
    _nm.getNormalMatrix(this.m);
    const base = s.count; let run = 0;
    for (let j = 0; j < prof.length; j++) {
      const [r, py] = prof[j], q0 = prof[Math.max(0, j - 1)], q1 = prof[Math.min(prof.length - 1, j + 1)];
      const dr = q1[0] - q0[0], dy = q1[1] - q0[1], L = Math.hypot(dr, dy) || 1;
      if (j) run += Math.hypot(r - prof[j - 1][0], py - prof[j - 1][1]);
      const cc = cols ? rgb(cols[Math.min(j, cols.length - 1)]) : c0;
      for (let i = 0; i <= seg; i++) {
        const a = a0 + arc * i / seg, ca = Math.cos(a), sa = Math.sin(a);
        _v.set(x + r * ca, y + py, z + r * sa).applyMatrix4(this.m);
        _n.set(ca * dy / L, -dr / L, sa * dy / L).applyMatrix3(_nm).normalize();
        s.vert(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z,
          o.uv01 ? i / seg : arc * i / seg * Math.max(r, 0.3), o.uv01 ? j / (prof.length - 1) : run, cc);
      }
    }
    const w = seg + 1;
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) {
      const a = base + j * w + i, b = a + 1, c = a + w, d = c + 1;
      s.i.push(a, c, b, b, c, d);
    }
    return this;
  }
  cyl(mat, x, y, z, r0, r1, h, seg = 16, col = 0xffffff, o = {}) {
    // Duplicate rims so caps keep a hard edge.
    this.lathe(mat, x, y, z, [[r0, 0], [r1, h]], seg, col, o);
    if (!o.open) { this.lathe(mat, x, y, z, [[r1, h], [0.0001, h]], seg, col, o); if (o.bottom) this.lathe(mat, x, y, z, [[0.0001, 0], [r0, 0]], seg, col, o); }
    return this;
  }
  // Merge any THREE geometry.
  geo(mat, g, col = 0xffffff, uvMul = 1) {
    const s = this.soup(mat), c = rgb(col), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color;
    _nm.getNormalMatrix(this.m);
    const base = s.count;
    for (let k = 0; k < P.count; k++) {
      _v.fromBufferAttribute(P, k).applyMatrix4(this.m);
      _n.fromBufferAttribute(N, k).applyMatrix3(_nm).normalize();
      s.vert(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, U ? U.getX(k) * uvMul : 0, U ? U.getY(k) * uvMul : 0,
        C ? [C.getX(k) * c[0], C.getY(k) * c[1], C.getZ(k) * c[2]] : c);
    }
    const det = this.m.determinant() < 0;
    if (g.index) for (let k = 0; k < g.index.count; k += 3) {
      const a = g.index.getX(k), b = g.index.getX(k + 1), d = g.index.getX(k + 2);
      det ? s.i.push(base + a, base + d, base + b) : s.i.push(base + a, base + b, base + d);
    } else for (let k = 0; k < P.count; k += 3) det ? s.i.push(base + k, base + k + 2, base + k + 1) : s.i.push(base + k, base + k + 1, base + k + 2);
    return this;
  }
  // Gable roof over a rectangle, ridge along x.
  gable(mat, x, y, z, w, d, rise, over, col, under, underCol) {
    const x0 = x - w / 2 - over, x1 = x + w / 2 + over, zz = d / 2 + over, drop = rise * over / (d / 2), y0 = y - drop, yt = y + rise;
    this.quad(mat, [x0, y0, z + zz], [x1, y0, z + zz], [x1, yt, z], [x0, yt, z], col);
    this.quad(mat, [x1, y0, z - zz], [x0, y0, z - zz], [x0, yt, z], [x1, yt, z], col);
    if (under) {
      const t = 0.09;
      this.quad(under, [x1, y0 - t, z + zz], [x0, y0 - t, z + zz], [x0, yt - t, z], [x1, yt - t, z], underCol);
      this.quad(under, [x0, y0 - t, z - zz], [x1, y0 - t, z - zz], [x1, yt - t, z], [x0, yt - t, z], underCol);
      for (const sg of [1, -1]) {
        const p = [x0, y0 - t, z + sg * zz], q = [x1, y0 - t, z + sg * zz], r = [x1, y0, z + sg * zz], s = [x0, y0, z + sg * zz];
        sg > 0 ? this.quad(under, p, q, r, s, underCol) : this.quad(under, q, p, s, r, underCol);
        for (const [xx, ss] of [[x0, -1], [x1, 1]]) {
          const a = [xx, y0 - t, z + sg * zz], b = [xx, yt - t, z], c = [xx, yt, z], e = [xx, y0, z + sg * zz];
          ss * sg > 0 ? this.quad(under, a, b, c, e, underCol) : this.quad(under, b, a, e, c, underCol);
        }
      }
    }
    return this;
  }
  build(parent, o = {}) {
    const out = [];
    for (const [mat, s] of this.soups) {
      if (!s.i.length) continue;
      const mesh = new THREE.Mesh(s.geometry(mat.userData.s || 1), mat);
      mesh.castShadow = o.cast !== false && !mat.userData.noCast; mesh.receiveShadow = true;
      parent.add(mesh); out.push(mesh);
    }
    this.soups.clear();
    return out;
  }
}
