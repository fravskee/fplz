// Walking rules shared by the visitor and the route finder, plus the route finder itself.
import { world } from './world.js';
import { height, roadDist, ROADS } from './terrain.js';

export const RADIUS = 0.3;
const BOUND = [-505, 665, -505, 665];
const slopeOK = (x, z, dx, dz, L) => height(x + dx, z + dz) - height(x, z) < L * 1.05 + 0.02;

// Try to move p {x,y,z} by (dx,dz). Slides along walls, refuses cliffs and long drops.
export function step(p, dx, dz) {
  const L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / 0.22)); let moved = 0;
  for (let i = 0; i < n; i++) {
    const tries = [[dx / n, dz / n], [dx / n, 0], [0, dz / n]];
    for (const [ax, az] of tries) {
      const q = { x: p.x + ax, z: p.z + az }; world.resolve(q, p.y, RADIUS);
      if (q.x < BOUND[0] || q.x > BOUND[1] || q.z < BOUND[2] || q.z > BOUND[3]) continue;
      const y = world.ground(q.x, q.z, p.y), l = Math.hypot(q.x - p.x, q.z - p.z); if (l < 1e-4) continue;
      const onEarth = y <= height(q.x, q.z) + 0.02;
      if (y < p.y - 0.95 || (onEarth && y > p.y + 0.02 && !slopeOK(p.x, p.z, q.x - p.x, q.z - p.z, l))) continue;
      moved += l; p.x = q.x; p.z = q.z; p.y = y; break;
    }
  }
  return moved;
}

// A* over a one-metre lattice, tracked in 3D so that floors, stairs and doors are respected.
const C = 1, SPAN = 4096;
export function* findPath(from, to, near = 1.6, maxN = 260000) {
  const id = (i, j) => (i + 2048) * SPAN + (j + 2048), tx = to.x / C, tz = to.z / C;
  const si = Math.round(from.x / C), sj = Math.round(from.z / C), G = new Map(), done = new Set(), heap = [];
  const push = e => { let i = heap.length; heap.push(e); while (i) { const k = (i - 1) >> 1; if (heap[k].f <= e.f) break; heap[i] = heap[k]; i = k; } heap[i] = e; };
  const pop = () => { const r = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= e.f) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return r; };
  const h = (i, j) => Math.hypot(i - tx, j - tz) * 1.25;
  push({ i: si, j: sj, x: from.x, y: from.y, z: from.z, g: 0, f: h(si, sj), p: null }); G.set(id(si, sj), 0); let n = 0, best = null, bd = 1e9;
  while (heap.length) {
    const c = pop(), k = id(c.i, c.j); if (done.has(k)) continue; done.add(k);
    const d = Math.hypot(c.x - to.x, c.z - to.z), dy = to.y === undefined ? 0 : Math.abs(c.y - to.y); if (d + dy * 0.8 < bd) { bd = d + dy * 0.8; best = c; }
    if (d < near && dy < 3.2) { best = c; bd = 0; break; }
    if (++n > maxN) break; if (n % 60 === 0) yield n;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
      if (!a && !b) continue; const i = c.i + a, j = c.j + b, q = id(i, j); if (done.has(q)) continue;
      const gx = i * C, gz = j * C, r = { x: c.x, y: c.y, z: c.z }; step(r, gx - c.x, gz - c.z);
      if (Math.hypot(r.x - gx, r.z - gz) > 0.44) continue;
      const l = Math.hypot(r.x - c.x, r.z - c.z), road = Math.max(0, roadDist(gx, gz)), g = c.g + l * (1 + Math.min(road, 14) * 0.028) + Math.abs(r.y - c.y) * 0.8, o = G.get(q);
      if (o !== undefined && o <= g) continue; G.set(q, g); push({ i, j, x: r.x, y: r.y, z: r.z, g, f: g + h(i, j), p: c });
    }
  }
  const out = []; for (let e = best; e; e = e.p) out.push([e.x, e.y, e.z]); out.reverse();
  return { path: smoothPath(out), ok: bd === 0, miss: bd, n };
}
// Long trips follow the ancient streets: pick the best chain of road points, then fill in each leg.
const EXTRA = { sacred: { p: [[92, 364], [124, 362], [150, 361], [176, 360], [200, 356], [240, 356], [264, 366], [292, 372], [326, 366], [356, 358], [374, 366]] }, odeon: { p: [[446, 538], [470, 530], [484, 515], [486, 502]] }, theatre: { p: [[400, 536], [412, 534]] } };
let net = null;
function roads() {
  if (net) return net; const N = []; for (const R of [ROADS, EXTRA]) for (const k in R) { let prev = -1; for (const [x, z] of R[k].p) { let i = N.findIndex(n => Math.hypot(n.x - x, n.z - z) < 7); if (i < 0) { i = N.length; N.push({ x, z, y: world.ground(x, z, height(x, z) + 0.6), e: [] }); } if (prev >= 0 && prev !== i) { const L = Math.hypot(N[i].x - N[prev].x, N[i].z - N[prev].z); N[i].e.push([prev, L]); N[prev].e.push([i, L]); } prev = i; } }
  N.forEach((a, i) => N.forEach((b, j) => { const L = Math.hypot(a.x - b.x, a.z - b.z); if (i < j && L < 52 && Math.abs(a.y - b.y) < 8 && !a.e.some(e => e[0] === j)) { a.e.push([j, L * 1.5]); b.e.push([i, L * 1.5]); } })); return net = N;
}
export function* findRoute(from, to, near = 1.6) {
  const N = roads(), direct = Math.hypot(from.x - to.x, from.z - to.z), ty = to.y ?? height(to.x, to.z); let way = [];
  if (direct > 90) {
    const off = (n, p, y) => { const d = Math.hypot(n.x - p.x, n.z - p.z), v = Math.abs(n.y - y); return d * 1.6 + v * 6; };
    const D = N.map(n => { const o = off(n, from, from.y); return o < 420 ? o : 1e9; }), P = N.map(() => -1), Q = new Set(N.keys());
    while (Q.size) { let u = -1; for (const i of Q) if (u < 0 || D[i] < D[u]) u = i; Q.delete(u); if (D[u] > 1e8) break; for (const [v, L] of N[u].e) if (D[u] + L < D[v]) { D[v] = D[u] + L; P[v] = u; } }
    let best = -1, bd = direct * 2.2 + Math.abs(from.y - ty) * 6; N.forEach((n, i) => { const c = D[i] + off(n, to, ty); if (c < bd) { bd = c; best = i; } }); for (let i = best; i >= 0; i = P[i]) way.unshift(N[i]);
  }
  let cur = from, path = [], last; const legs = [...way.map(n => ({ x: n.x, z: n.z, near: 3 })), { ...to, near }];
  for (let i = 0; i < legs.length; i++) {
    const L = legs[i], g = findPath(cur, L, L.near, i === legs.length - 1 ? 120000 : 9000); let r; do { r = g.next(); if (!r.done) yield 0; } while (!r.done); last = r.value;
    if (!last.ok && i < legs.length - 1) continue; path = path.concat(path.length ? last.path.slice(1) : last.path); const e = path[path.length - 1]; cur = { x: e[0], y: e[1], z: e[2] };
  }
  return { path, ok: last.ok, miss: last.miss, n: path.length };
}
// Pull the string tight wherever a straight walk works, then sample evenly.
function smoothPath(p) {
  if (p.length < 3) return p; const keep = [p[0]]; let i = 0;
  while (i < p.length - 1) { let j = Math.min(p.length - 1, i + 14); for (; j > i + 1; j--) { const r = { x: p[i][0], y: p[i][1], z: p[i][2] }; step(r, p[j][0] - r.x, p[j][2] - r.z); if (Math.hypot(r.x - p[j][0], r.z - p[j][2]) < 0.12 && Math.abs(r.y - p[j][1]) < 0.3) break; } keep.push(p[j]); i = j; }
  const out = []; for (let k = 0; k < keep.length - 1; k++) { const a = keep[k], b = keep[k + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]), m = Math.max(1, Math.round(L / 1)); for (let s = 0; s < m; s++) { const t = s / m, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t; out.push([x, world.ground(x, z, a[1] + (b[1] - a[1]) * t + 0.15), z]); } } out.push(keep[keep.length - 1]); return out;
}

// Where a jump sets you down, and what you face: x, z, look x, look z, height hint.
export const ARRIVE = {
  parthenon: [262, 368, 300, 388], propylaia: [126, 362, 183, 360], niketemple: [150, 374, 167, 382], erechtheion: [309, 350, 321, 322],
  basileios: [-46, -104, -62, -108], zeusstoa: [-46, -76, -74, -70], bouleuterion: [-58, -30, -84, -37], tholos: [-60, 10, -83, 5], hephaisteion: [-92, -52, -130, -61],
  poikile: [-10, -128, -14, -150], southstoa: [-14, 112, -10, 130], fountain: [48, 112, 62, 128], court: [-60, 102, -62, 118], market: [20, 26, 40, 44], simon: [-58, 66, -72, 60], house: [-86, 130, -90, 142],
  potter: [-128, -184, -148, -196], pnyx: [-282, 338, -318, 348], areopagus: [100, 302, 60, 304], theatre: [440, 534, 416, 498], odeon: [482, 538, 515, 505], dipylon: [-316, -346, -350, -368],
};
