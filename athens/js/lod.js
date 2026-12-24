// Automatic distance detail. Nearby vertices are merged on a grid, keeping hard edges apart
// by facing, so far-off temples and people cost a fraction of their close-up geometry.
import { THREE } from './util.js';

export function simplify(g, cell) {
  const P = g.attributes.position, Nn = g.attributes.normal, n = P.count, idx = g.index ? g.index.array : null, m = idx ? idx.length : n, map = new Int32Array(n), pos = new Int32Array(n), keep = [], A = new Map(), B = new Map(), p = P.array, q = Nn?.array, C = g.attributes.color?.array, cs = g.attributes.color?.itemSize || 3;
  if (P.isInterleavedBufferAttribute) return g;
  for (let i = 0; i < n; i++) {
    const x = Math.round(p[i * 3] / cell), y = Math.round(p[i * 3 + 1] / cell), z = Math.round(p[i * 3 + 2] / cell), k = (x + 32768) * 4398046511 % 9007199254 + (y + 4096) * 65537.0 * 131 + (z + 32768) * 7;
    let a = A.get(k); if (a === undefined) { a = A.size; A.set(k, a); } pos[i] = a;
    let f = 0; if (q) { const u = q[i * 3], v = q[i * 3 + 1], w = q[i * 3 + 2], au = Math.abs(u), av = Math.abs(v), aw = Math.abs(w); f = au > av && au > aw ? (u > 0 ? 0 : 1) : av > aw ? (v > 0 ? 2 : 3) : (w > 0 ? 4 : 5); } if (C) f += 6 * ((C[i * cs] * 5 | 0) * 36 + (C[i * cs + 1] * 5 | 0) * 6 + (C[i * cs + 2] * 5 | 0));
    const kk = a * 1296 + f; let b = B.get(kk); if (b === undefined) { b = keep.length; B.set(kk, b); keep.push(i); } map[i] = b;
  }
  const out = []; for (let i = 0; i < m; i += 3) { const a = idx ? idx[i] : i, b = idx ? idx[i + 1] : i + 1, c = idx ? idx[i + 2] : i + 2; if (pos[a] === pos[b] || pos[b] === pos[c] || pos[a] === pos[c]) continue; out.push(map[a], map[b], map[c]); }
  const o = new THREE.BufferGeometry(); for (const name in g.attributes) { const t = g.attributes[name], s = t.itemSize, D = new t.array.constructor(keep.length * s); keep.forEach((k, i) => { for (let j = 0; j < s; j++) D[i * s + j] = t.array[k * s + j]; }); o.setAttribute(name, new THREE.BufferAttribute(D, s, t.normalized)); }
  o.setIndex(keep.length > 65535 ? new THREE.BufferAttribute(new Uint32Array(out), 1) : new THREE.BufferAttribute(new Uint16Array(out), 1)); o.boundingSphere = g.boundingSphere; o.userData = g.userData; return o;
}
const tris = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
const S = []; let at = 0;
// Collect static meshes, then build their light versions a slice at a time while the city loads.
export async function buildLods(scene, pause) {
  scene.updateMatrixWorld(true); const L = []; scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.geometry.isInstancedBufferGeometry && o.parent !== scene && tris(o.geometry) > 1500) L.push(o); });
  let t = performance.now(); for (const o of L) {
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const mid = simplify(g, 0.09), far = simplify(mid, 0.34), c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
    S.push({ o, c, r: g.boundingSphere.radius, v: [g, tris(mid) < tris(g) * 0.8 ? mid : g, far], k: 0 }); if (performance.now() - t > 60) { await pause(); t = performance.now(); }
  }
}
const PL = new Map();
export function personLods(people) { for (const p of people) { const g = p.mesh.geometry; if (!PL.has(g)) { const a = simplify(g, 0.03); PL.set(g, [g, a, simplify(a, 0.075)]); } p.lod = PL.get(g); } }
export function tickLods(cam, people, all, bias = 1) {
  const n = all ? S.length : Math.min(S.length, 60); for (let i = 0; i < n; i++) { const s = S[at++ % S.length], d = Math.max(0, s.c.distanceTo(cam) - s.r * 0.8) * bias, h = d > 150 + (s.k === 2 ? -12 : 0) ? 2 : d > 34 + (s.k >= 1 ? -5 : 0) ? 1 : 0; if (h !== s.k) { s.k = h; s.o.geometry = s.v[h]; } }
  for (const p of people) { if (!p.mesh.visible || !p.lod) continue; const d = p.mesh.position.distanceTo(cam) * bias, k = d > 42 ? 2 : d > 11 ? 1 : 0; if (p.lk !== k) { p.lk = k; p.mesh.geometry = p.lod[k]; } }
}
