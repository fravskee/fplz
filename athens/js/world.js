// Collision and site registry. One unit is one metre: x = east, z = south, y = up.
// The origin is the centre of the Agora, so buildings sit at their surveyed offsets.
import { THREE, Builder, clamp } from './util.js';
import { height } from './terrain.js';

const CELL = 10, grid = new Map();
const key = (i, j) => i * 73856093 ^ j * 19349663;
function put(o, r) {
  for (let i = Math.floor((o.x - r) / CELL); i <= Math.floor((o.x + r) / CELL); i++)
    for (let j = Math.floor((o.z - r) / CELL); j <= Math.floor((o.z + r) / CELL); j++) {
      const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(o);
    }
}
const near = (x, z) => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || [];

export const world = {
  sites: [], rooms: [], lods: [], lamps: [], scans: [], tick: [],
  floor(x, z, ry, hx, hz, y, y2 = y) { put({ t: 0, x, z, c: Math.cos(ry), s: Math.sin(ry), hx, hz, y, y2 }, Math.hypot(hx, hz)); },
  wall(x, z, ry, hx, hz, y0, y1) { put({ t: 1, x, z, c: Math.cos(ry), s: Math.sin(ry), hx, hz, y0, y1 }, Math.hypot(hx, hz) + 0.5); },
  post(x, z, r, y0, y1) { put({ t: 2, x, z, r, y0, y1 }, r + 0.5); },
  // Highest surface that feet at height y could be standing on.
  ground(x, z, y) {
    let h = height(x, z);
    for (const o of near(x, z)) {
      if (o.t) continue;
      const dx = x - o.x, dz = z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
      if (Math.abs(lx) > o.hx || Math.abs(lz) > o.hz) continue;
      const fy = o.y + (o.y2 - o.y) * (lx + o.hx) / (2 * o.hx);
      if (fy > h && fy <= y + 0.72) h = fy;
    }
    return h;
  },
  // Push a circle out of walls and columns. Mutates p {x,z}.
  resolve(p, y, r) {
    for (let it = 0; it < 3; it++) for (const o of near(p.x, p.z)) {
      if (o.t === 0 || y > o.y1 - 0.3 || y + 1.6 < o.y0) continue;
      const dx = p.x - o.x, dz = p.z - o.z;
      if (o.t === 2) {
        const d = Math.hypot(dx, dz), m = o.r + r;
        if (d < m && d > 1e-4) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; }
        continue;
      }
      let lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
      const qx = clamp(lx, -o.hx, o.hx), qz = clamp(lz, -o.hz, o.hz);
      let ex = lx - qx, ez = lz - qz; const d = Math.hypot(ex, ez);
      if (d >= r) continue;
      if (d > 1e-4) { lx = qx + ex / d * r; lz = qz + ez / d * r; }
      else if (o.hx - Math.abs(lx) < o.hz - Math.abs(lz)) lx = Math.sign(lx || 1) * (o.hx + r);
      else lz = Math.sign(lz || 1) * (o.hz + r);
      p.x = o.x + lx * o.c + lz * o.s; p.z = o.z - lx * o.s + lz * o.c;
    }
    return p;
  },
};

// A building in its own local frame. Everything added is drawn and, where asked, solid.
export class Site {
  constructor(scene, x, y, z, ry = 0) {
    this.x = x; this.y = y; this.z = z; this.ry = ry; this.c = Math.cos(ry); this.s = Math.sin(ry);
    this.g = new THREE.Group(); this.g.position.set(x, y, z); this.g.rotation.y = ry;
    scene.add(this.g); this.b = new Builder(); world.sites.push(this);
  }
  w(lx, lz) { return [this.x + lx * this.c + lz * this.s, this.z - lx * this.s + lz * this.c]; }
  pos(lx, ly, lz) { const [x, z] = this.w(lx, lz); return new THREE.Vector3(x, this.y + ly, z); }
  floor(lx, lz, w, d, y, y2 = y) { const [x, z] = this.w(lx, lz); world.floor(x, z, this.ry, w / 2, d / 2, this.y + y, this.y + y2); }
  solid(lx, lz, w, d, y0, y1, ry = 0) { const [x, z] = this.w(lx, lz); world.wall(x, z, this.ry + ry, w / 2, d / 2, this.y + y0, this.y + y1); }
  post(lx, lz, r, y0, y1) { const [x, z] = this.w(lx, lz); world.post(x, z, r, this.y + y0, this.y + y1); }
  wall(mat, lx, y, lz, w, h, d, col, o) { this.b.box(mat, lx, y, lz, w, h, d, col, o); this.solid(lx, lz, w, d, y, y + h); return this; }
  slab(mat, lx, y, lz, w, h, d, col, o) { this.b.box(mat, lx, y, lz, w, h, d, col, o); this.floor(lx, lz, w, d, y + h); return this; }
  // Interior volume: dims the sky light. Light falls off from the +open end to the back.
  room(lx, ly, lz, w, h, d, back, front = back, open = 'x+') {
    const m = new THREE.Matrix4().makeRotationY(this.ry); const p = this.pos(lx, ly + h / 2, lz); m.setPosition(p);
    const ax = { 'x+': [1, 0], 'x-': [-1, 0], 'z+': [0, 1], 'z-': [0, -1] }[open];
    world.rooms.push({ inv: m.clone().invert(), c: p, r: Math.hypot(w, d) / 2, half: new THREE.Vector4(w / 2, h / 2, d / 2, 0), p: new THREE.Vector4(back, front, ax[0], ax[1]) });
  }
  lamp(lx, ly, lz, col = 0xffa04a, power = 1, always = false) { world.lamps.push({ p: this.pos(lx, ly, lz), col: new THREE.Color(col), power, always }); }
  cols(near, far, mat, list, solidR = 0, y0 = 0, h = 0) {
    const mk = g => {
      const m = new THREE.InstancedMesh(g, mat, list.length), o = new THREE.Object3D();
      list.forEach((q, i) => { o.position.set(q[0], q[1], q[2]); o.rotation.y = q[3] || 0; o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); this.g.add(m); return m;
    };
    const a = mk(near), b = far ? mk(far) : null;
    if (b) { const bs = a.boundingSphere, c = this.pos(bs.center.x, bs.center.y, bs.center.z); world.lods.push({ near: a, far: b, c, r: bs.radius, d: 55 }); b.visible = false; }
    if (solidR) for (const q of list) this.post(q[0], q[2], solidR, q[1] + y0, q[1] + h);
    return a;
  }
  add(obj, lx = 0, ly = 0, lz = 0, ry = 0) { obj.position.set(lx, ly, lz); obj.rotation.y = ry; this.g.add(obj); return obj; }
  scan(id, lx, ly, lz, r = 3, o = {}) { world.scans.push({ id, p: this.pos(lx, ly, lz), r, ...o }); }
  done(o) { return this.b.build(this.g, o); }
}
