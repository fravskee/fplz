// The Greek orders as reusable parts: columns, entablatures, pediments, roofs, stoas.
import { THREE, Builder, rgb, TAU, lerp, smooth } from './util.js';
import { M, picture } from './materials.js';
import * as A from './art2d.js';

// Pigments attested on Athenian marble, slightly sun-softened.
export const P = { white: '#f3ecdf', cream: '#e9dfca', blue: '#3f66a4', red: '#ae4430', gold: '#d9a94a', green: '#4d6b4a', poros: '#e4d3b2', tile: '#c0714a', wood: '#a5774e', plaster: '#efe5d2', dark: '#3a2c22' };
const memo = {}; export const once = (k, f) => memo[k] || (memo[k] = f());
export const pic = {
  meander: () => once('me', () => picture(A.bands.meander())), palm: () => once('pa', () => picture(A.bands.palm())), palmRed: () => once('pr', () => picture(A.bands.palm('#8f3527', '#efe2c4', '#d9a94a'))), egg: () => once('eg', () => picture(A.bands.egg())),
  coffer: () => once('co', () => picture(A.coffer())), planks: () => once('pl', () => picture(A.planks())),
};
// A strip of ornament from p to q (seen from outside, left to right), h tall.
export function strip(b, mat, p, q, h, rep = 4) { const L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / (h * rep), n = Math.max(1, Math.round(L)); b.quad(mat, p, q, [q[0], q[1] + h, q[2]], [p[0], p[1] + h, p[2]], 0xffffff, [[0, 0], [n, 0], [n, 1], [0, 1]]); }

function shaft(b, mat, y0, h, rb, rt, n, sub, rows, deep, fillet, col) {
  const s = b.soup(mat), c = rgb(col), base = s.count, W = n * (sub + 1);
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, r = lerp(rb, rt, t) + Math.sin(t * Math.PI) * rb * 0.018, y = y0 + h * t;
    for (let f = 0; f < n; f++) for (let k = 0; k <= sub; k++) {
      const u = k / sub, a = (f + u) / n * TAU, w = fillet ? Math.max(0, Math.sin((u - 0.1) / 0.8 * Math.PI)) * (u > 0.1 && u < 0.9 ? 1 : 0) : Math.sin(u * Math.PI);
      const rr = r * (1 - deep * w), dr = fillet && (u <= 0.1 || u >= 0.9) ? 0 : -r * deep * Math.cos(u * Math.PI) * Math.PI * n / TAU, tn = Math.atan2(-dr, rr), an = a + tn;
      s.vert(Math.cos(a) * rr, y, Math.sin(a) * rr, Math.cos(an), 0.02, Math.sin(an), a * r, y, c);
    }
  }
  for (let j = 0; j < rows; j++) for (let f = 0; f < n; f++) for (let k = 0; k < sub; k++) { const a = base + j * W + f * (sub + 1) + k, q = a + W; s.i.push(a, q, a + 1, a + 1, q, q + 1); }
}
const geoOf = (s, fn) => { const b = new Builder(), m = { userData: { s } }; fn(b, m); return b.soup(m).geometry(s); };

export function doric(h, db, dt, mat = 'marble', col = P.white, detail = 1) {
  const sc = M(mat).userData.s; return geoOf(sc, (b, m) => {
    const ab = dt * 0.27, ec = dt * 0.26, sh = h - ab - ec, r = dt / 2, e = r * 1.36;
    if (detail) shaft(b, m, 0, sh, db / 2, r, 20, 4, 7, 0.062, false, col); else b.lathe(m, 0, 0, 0, [[db / 2 * 0.97, 0], [lerp(db, dt, 0.5) / 2 * 0.99, sh / 2], [r * 0.97, sh]], 14, col);
    b.lathe(m, 0, sh, 0, [[r, 0], [r * 1.05, ec * 0.12], [r * 1.05, ec * 0.18], [r * 1.12, ec * 0.35], [r * 1.26, ec * 0.68], [e, ec * 0.92], [e * 0.985, ec]], detail ? 28 : 12, detail ? [col, P.red, P.red, col, col, col, col].map(rgb) : col);
    b.box(m, 0, h - ab, 0, e * 2.02, ab, e * 2.02, col);
  });
}
export function ionic(h, db, mat = 'marble', col = P.white, detail = 1) {
  const sc = M(mat).userData.s; return geoOf(sc, (b, m) => {
    const r = db / 2, rt = r * 0.84, bh = db * 0.42, ch = db * 0.52, sh = h - bh - ch;
    b.lathe(m, 0, 0, 0, [[r * 1.38, 0], [r * 1.42, bh * 0.14], [r * 1.36, bh * 0.3], [r * 1.16, bh * 0.4], [r * 1.12, bh * 0.55], [r * 1.18, bh * 0.66], [r * 1.26, bh * 0.75], [r * 1.24, bh * 0.92], [r, bh]], detail ? 28 : 12, col);
    if (detail) shaft(b, m, bh, sh, r, rt, 24, 6, 5, 0.075, true, col); else b.lathe(m, 0, bh, 0, [[r * 0.96, 0], [rt * 0.96, sh]], 12, col);
    const y = h - ch, vr = db * 0.27, vx = db * 0.5, vy = y + ch * 0.36, dz = rt * 1.02;
    b.lathe(m, 0, y - db * 0.05, 0, [[rt, 0], [rt * 1.08, db * 0.03], [rt * 1.05, db * 0.06], [rt * 1.3, ch * 0.62]], detail ? 24 : 12, detail ? [P.gold, P.gold, P.red, P.red].map(rgb) : col);
    b.box(m, 0, y + ch * 0.55, 0, vx * 2.0, ch * 0.3, dz * 1.9, col); b.box(m, 0, y + ch * 0.85, 0, db * 1.18, ch * 0.15, db * 1.12, col);
    for (const sx of [-1, 1]) {
      b.push(sx * vx, vy, 0, 0, Math.PI / 2); b.lathe(m, 0, -dz, 0, [[0.001, 0], [vr, 0], [vr, 0.001], [vr * 0.74, dz * 0.55], [vr * 0.7, dz], [vr * 0.74, dz * 1.45], [vr, dz * 2], [vr, dz * 2 + 0.001], [0.001, dz * 2]], detail ? 20 : 10, col); b.pop();
      if (detail) for (const sz of [-1, 1]) { // the scroll itself
        const n = 44, pts = []; for (let i = 0; i <= n; i++) { const t = i / n, a = Math.PI / 2 - sx * t * TAU * 2.4 * -1, q = vr * (0.96 - 0.82 * Math.pow(t, 0.8)); pts.push(new THREE.Vector3(sx * vx + Math.cos(a) * q, vy + Math.sin(a) * q, sz * (dz + db * 0.012))); }
        b.geo(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, db * 0.021, 5), P.gold); b.push(sx * vx, vy, sz * dz, 0, sz * Math.PI / 2); b.cyl(m, 0, 0, 0, db * 0.045, db * 0.04, db * 0.045, 10, P.gold); b.pop();
      }
    }
  });
}

// One side of a Doric entablature. Frame: x runs along the side, +z faces out, the face is at z=0.
export function doricSide(b, L, y, hA, hF, hG, depth, bays, o = {}) {
  const m = M(o.mat || 'marble'), pm = M('paint'), C = o.col || P.white, n = bays * 2, tw = o.tw || L / n * 0.4, tn = hA * 0.09, y1 = y + hA, y2 = y1 + hF, pr = o.proj || hG * 0.95;
  b.box(m, 0, y, -depth / 2, L, hA, depth, C); b.box(pm, 0, y1 - tn, 0, L + 0.08, tn, 0.09, P.red);
  b.box(pm, 0, y1, -depth / 2 - 0.06, L - 0.12, hF, depth - 0.12, o.metCol || P.red); b.box(m, 0, y2 - hF * 0.1, -0.02, L + 0.04, hF * 0.1, 0.1, C);
  const step = (L - tw) / n;
  for (let i = 0; i <= n; i++) {
    const x = -L / 2 + tw / 2 + i * step, g = tw / 3.6; for (const k of [-1, 0, 1]) b.box(pm, x + k * tw * 0.335, y1, -0.03, g, hF * 0.9, 0.12, P.blue, { skip: [3, 5] }); b.box(pm, x, y1, -0.07, tw, hF * 0.9, 0.12, '#2d4f86', { skip: [3, 5] });
    b.box(pm, x, y1 - tn * 1.9, 0.02, tw, tn * 0.9, 0.05, P.blue); if (o.fine !== 0) for (let k = 0; k < 6; k++) b.box(m, x + (k - 2.5) * tw / 6, y1 - tn * 2.7, 0.022, tw * 0.09, tn * 0.85, 0.04, C, { skip: [2, 5] });
    for (const q of i < n ? [0, 0.5] : [0]) b.box(pm, x + q * step, y2 - 0.0, pr * 0.5, tw, hG * 0.13, pr * 0.8, P.blue, { skip: [2] });
    if (o.metope && i < n) { const k = (i + (o.off || 0)) % o.metope.n, hh = hF * 0.9, w = Math.min(step - tw, hh * 1.06), cx = x + step / 2; b.quad(o.metope.mat, [cx - w / 2, y1, 0.0], [cx + w / 2, y1, 0.0], [cx + w / 2, y1 + hh, 0.0], [cx - w / 2, y1 + hh, 0.0], 0xffffff, [[k / o.metope.n, 0], [(k + 1) / o.metope.n, 0], [(k + 1) / o.metope.n, 1], [k / o.metope.n, 1]]); }
  }
  const e = pr; b.box(m, 0, y2 + hG * 0.12, (pr - depth) / 2, L + 2 * e, hG * 0.62, depth + pr, C); b.box(pm, 0, y2 + hG * 0.12, pr, L + 2 * e, hG * 0.12, 0.03, P.red); b.box(m, 0, y2 + hG * 0.74, (pr + 0.05 - depth) / 2, L + 2 * e + 0.1, hG * 0.26, depth + pr + 0.05, C);
}
export function ionicSide(b, L, y, hA, hF, hG, depth, o = {}) {
  const m = M('marble'), C = P.white; for (let k = 0; k < 3; k++) b.box(m, 0, y + hA * k / 3, -depth / 2 + k * 0.02, L + k * 0.04, hA / 3, depth, C);
  strip(b, pic.egg(), [-L / 2, y + hA * 0.93, 0.08], [L / 2, y + hA * 0.93, 0.08], hA * 0.12);
  b.box(M('paint'), 0, y + hA, -depth / 2, L, hF, depth, o.fcol || P.blue); if (o.frieze) { const n = Math.max(1, Math.round(L / (hF * 8))), z = 0.02; b.quad(o.frieze, [-L / 2, y + hA, z], [L / 2, y + hA, z], [L / 2, y + hA + hF, z], [-L / 2, y + hA + hF, z], 0xffffff, [[0, 0], [n, 0], [n, 1], [0, 1]]); }
  const pr = o.proj || hG; strip(b, pic.egg(), [-L / 2, y + hA + hF, 0.05], [L / 2, y + hA + hF, 0.05], hG * 0.3); b.box(m, 0, y + hA + hF + hG * 0.28, (pr - depth) / 2, L + 2 * pr, hG * 0.72, depth + pr, C);
}
// Pediment on a side frame of width L at height y; rise; returns nothing. Sculpture is added separately.
export function pediment(b, L, y, rise, depth, th, o = {}) {
  const m = M(o.mat || 'marble'), C = o.col || P.white, h = L / 2, a = Math.atan2(rise, h), len = Math.hypot(h, rise);
  b.tri(M('paint'), [-h, y, -depth], [h, y, -depth], [0, y + rise, -depth], o.ground || P.blue);
  for (const s of [-1, 1]) {
    b.push(s * h / 2, y + rise / 2, -depth / 2 + 0.02, 0, 0, -s * a); b.box(m, 0, 0, 0, len + th * 0.4, th, depth + 0.06, C); b.box(M('paint'), 0, -th * 0.12, 0, len, th * 0.14, depth, P.red);
    strip(b, o.sima || pic.palm(), [-len / 2 - th * 0.2, th, depth / 2 + 0.05], [len / 2 + th * 0.2, th, depth / 2 + 0.05], th * 0.85); b.box(m, 0, th, 0.0, len + th * 0.4, th * 0.85, depth + 0.08, C, { skip: [4] }); b.pop();
  }
}
export function antefixes(b, x0, x1, y, z, n, s, dir = 1) { const m = M('paint'); for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); b.push(x, y, z, dir > 0 ? 0 : Math.PI, -0.15); for (let k = -2; k < 3; k++) { b.push(0, 0, 0, 0, 0, k * 0.42); b.box(m, 0, s * 0.2, 0, s * 0.16, s * (0.8 - Math.abs(k) * 0.12), s * 0.12, k % 2 ? P.red : P.gold, { top: s * 0.04 }); b.pop(); } b.box(m, 0, 0, 0, s * 0.7, s * 0.25, s * 0.16, P.blue); b.pop(); } }
export function acroterion(b, x, y, z, s) { const m = M('paint'); b.push(x, y, z, Math.PI / 2); for (let k = -4; k < 5; k++) { b.push(0, s * 0.25, 0, 0, 0, k * 0.3); b.box(m, 0, s * 0.15, 0, s * 0.11, s * (1 - Math.abs(k) * 0.09), s * 0.09, k % 2 ? P.white : P.gold, { top: s * 0.03 }); b.pop(); } b.box(m, 0, 0, 0, s * 0.5, s * 0.35, s * 0.2, P.white); b.pop(); }

// Straight walls with door openings. axis 'x' or 'z'.
export function wall(st, mat, axis, a, c, len, y, h, t, doors = [], col = P.white, o = {}) {
  const w = (u, l, y0, hh) => { if (l <= 0.01) return; axis === 'x' ? st.wall(M(mat), u, y0, c, l, hh, t, col, o) : st.wall(M(mat), c, y0, u, t, hh, l, col, o); };
  let u = a - len / 2; for (const d of [...doors].sort((p, q) => p.c - q.c)) { const s = d.c - d.w / 2; w((u + s) / 2, s - u, y, h); const sill = d.sill || 0; if (sill) w(d.c, d.w, y, sill); if (d.h + sill < h) w(d.c, d.w, y + sill + d.h, h - d.h - sill); u = d.c + d.w / 2; } w((u + a + len / 2) / 2, a + len / 2 - u, y, h);
}
export function doorway(st, axis, u, c, w, h, y, t, o = {}) { // frame and open leaves
  const b = st.b, m = M(o.frame || 'marble'), f = w * 0.1, C = o.col || P.white, B = (du, y0, l, hh, dt, mm = m, cc = C) => axis === 'x' ? b.box(mm, u + du, y0, c, l, hh, dt, cc) : b.box(mm, c, y0, u + du, dt, hh, l, cc); B(-w / 2 + f / 2, y, f, h, t + 0.12); B(w / 2 - f / 2, y, f, h, t + 0.12); B(0, y + h - f, w, f * 1.3, t + 0.18);
  if (o.leaves !== 0) for (const s of [-1, 1]) { const lw = w * 0.4, sd = o.side || 1; const px = axis === 'x' ? [u + s * w * 0.42, c + sd * (t / 2 + lw / 2)] : [c + sd * (t / 2 + lw / 2), u + s * w * 0.42]; const wd = M('wood'), z = [0.09, lw]; axis === 'x' ? b.box(wd, px[0], y, px[1], z[0], h - f, z[1], '#6d4527') : b.box(wd, px[0], y, px[1], z[1], h - f, z[0], '#6d4527'); for (let k = 0; k < 4; k++) axis === 'x' ? b.box(M('bronze'), px[0], y + h * (0.12 + k * 0.24), px[1], 0.13, 0.12, lw, '#b98a4a') : b.box(M('bronze'), px[0], y + h * (0.12 + k * 0.24), px[1], lw, 0.12, 0.13, '#b98a4a'); }
}
export function krepis(st, L, W, n, rise, tread, mat = 'marble', col = P.white, y0 = 0) { // top at y0 + n*rise
  for (let i = 0; i < n; i++) { const g = (n - 1 - i) * tread * 2; st.slab(M(mat), 0, y0 + i * rise - (i ? 0 : 2.4), 0, L + g, rise + (i ? 0 : 2.4), W + g, i % 2 ? col : rgb(col).map(v => v * 0.96)); }
}
export function ceiling(b, mat, x, y, z, w, d, s) { b.quad(mat, [x - w / 2, y, z - d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y, z + d / 2], [x - w / 2, y, z + d / 2], 0xffffff, [[0, 0], [w / s, 0], [w / s, d / s], [0, d / s]].map(q => [Math.round(q[0] * 2) / 2, Math.round(q[1] * 2) / 2])); }

// Doric peripteral temple, long axis along x, east (front) at +x. Returns key heights.
export function temple(st, p) {
  const b = st.b, { L, W, nx, nz, h, db, dt } = p, Y = p.steps * p.rise, [hA, hF, hG] = p.ent, mat = p.mat || 'marble', col = p.col || P.white;
  krepis(st, L, W, p.steps, p.rise, p.tread, mat, col);
  const ins = p.inset, ax = L / 2 - ins, az = W / 2 - ins, list = []; for (let i = 0; i < nx; i++) for (const s of [-1, 1]) list.push([lerp(-ax, ax, i / (nx - 1)), Y, s * az]); for (let i = 1; i < nz - 1; i++) for (const s of [-1, 1]) list.push([s * ax, Y, lerp(-az, az, i / (nz - 1))]);
  st.cols(once(`d${h}${db}${mat}`, () => doric(h, db, dt, mat, col)), once(`dl${h}${db}${mat}`, () => doric(h, db, dt, mat, col, 0)), M(mat), list, db / 2 * 0.95, 0, h);
  const D = dt * 1.0, y = Y + h, EL = 2 * ax + D, EW = 2 * az + D, m = p.metope || {};
  for (const [ry, len, off, bays, k] of [[0, EL, EW / 2, nx - 1, 's'], [Math.PI, EL, EW / 2, nx - 1, 'n'], [Math.PI / 2, EW, EL / 2, nz - 1, 'e'], [-Math.PI / 2, EW, EL / 2, nz - 1, 'w']]) { b.push(Math.sin(ry) * off, 0, Math.cos(ry) * off, ry); doricSide(b, len, y, hA, hF, hG, D, bays, { mat, col, metope: m[k], tw: p.tw, metCol: p.metCol }); b.pop(); }
  const yt = y + hA + hF + hG, pr = hG * 0.95, rise = (EW / 2 + pr) * p.slope, FW = EW + 2 * pr;
  for (const s of [1, -1]) { b.push(s * (EL / 2 + pr), 0, 0, s * Math.PI / 2); pediment(b, FW, yt, rise, p.pedD || 1.1, hG * 0.62, { mat, col, ground: p.pedCol, sima: p.sima }); b.pop(); }
  const ry = yt + hG * 0.62 * 1.7, rm = M(p.roof || 'marbletile'), rc = p.roofCol || '#efe9dc';
  b.gable(rm, 0, ry - 0.12, 0, EL + 2 * pr - 0.3, FW, rise + 0.05, 0.12, rc, M('wood'), P.wood); b.box(M(p.roof ? 'clay' : 'marble'), 0, ry + rise - 0.2, 0, EL + 2 * pr, 0.36, 0.5, rc);
  for (const s of [-1, 1]) antefixes(b, -EL / 2, EL / 2, ry - 0.05, s * (FW / 2 + 0.06), p.ante || (nx - 1) * 2, p.anteS || 0.5, s);
  for (const s of [-1, 1]) { acroterion(b, s * (EL / 2 + pr - 0.5), ry + rise, 0, p.acro || 2); for (const z of [-1, 1]) acroterion(b, s * (EL / 2 + pr - 0.5), ry - 0.1, z * (FW / 2 - 0.6), (p.acro || 2) * 0.6); }
  // Ceiling of the colonnade, level with the top of the frieze.
  const cy = y + hA + hF * 0.5, w = p.cella; if (w) { const cL = w.x1 - w.x0, cx = (w.x0 + w.x1) / 2, sidew = (EW - w.W) / 2; for (const s of [-1, 1]) ceiling(b, pic.coffer(), 0, cy, s * (w.W / 2 + sidew / 2), EL, sidew, p.cof || 1.2); const e = EL / 2 - w.x1, f = EL / 2 + w.x0; ceiling(b, pic.coffer(), w.x1 + e / 2, cy, 0, e, w.W, p.cof || 1.2); ceiling(b, pic.coffer(), w.x0 - f / 2, cy, 0, f, w.W, p.cof || 1.2); }
  st.room(0, Y, 0, EL + 0.3, h + hA + hF, EW + 0.3, 0.62);
  return { Y, y, yt, ry, rise, EL, EW, FW, pr, cy, ax, az };
}

// Stoa: open colonnade on +z, wall behind. L along x, D deep.
export function stoa(st, p) {
  const b = st.b, { L, D, n, h, db } = p, Y = p.steps * 0.32, mat = p.mat || 'marble', wm = p.wall || 'poros', dt = db * 0.8, [hA, hF, hG] = p.ent || [h * 0.13, h * 0.14, h * 0.05];
  krepis(st, L, D, p.steps, 0.32, 0.36, p.stepMat || 'poros', P.poros); const z1 = D / 2 - db * 0.7, list = []; const wing = p.wing || 0;
  for (let i = 0; i < n; i++) list.push([lerp(-L / 2 + db * 0.7, L / 2 - db * 0.7, i / (n - 1)), Y, z1]);
  st.cols(once(`d${h}${db}${mat}`, () => doric(h, db, dt, mat, p.col || P.white)), once(`dl${h}${db}${mat}`, () => doric(h, db, dt, mat, p.col || P.white, 0)), M(mat), list, db * 0.48, 0, h);
  const H = h + hA + hF + hG, t = 0.6; wall(st, wm, 'x', 0, -D / 2 + t / 2, L, Y, H - hG, t, p.doors || [], p.wallCol || P.poros); for (const s of [-1, 1]) wall(st, wm, 'z', -db * 0.9, s * (L / 2 - t / 2), D - db * 1.8, Y, H - hG, t, [], p.wallCol || P.poros);
  b.push(0, 0, z1 + dt / 2); doricSide(b, L - db * 1.4 + dt, Y + h, hA, hF, hG, dt, n - 1, { mat, col: p.col, fine: p.fine, tw: p.tw }); b.pop();
  for (const [ry, len, off] of [[Math.PI / 2, D, L / 2], [-Math.PI / 2, D, L / 2], [Math.PI, L, D / 2]]) { b.push(Math.sin(ry) * off, 0, Math.cos(ry) * off, ry); b.box(M(mat), 0, Y + H - hG, (hG - 0.4) / 2, len + 2 * hG, hG, 0.4 + hG, p.col || P.white); b.box(M('paint'), 0, Y + H - hG - 0.12, 0.03, len, 0.12, 0.06, P.red); b.pop(); }
  if (p.inner) { const k = p.inner, il = []; for (let i = 0; i < k; i++) il.push([lerp(-L / 2, L / 2, (i + 1) / (k + 1)), Y, p.innerZ ?? 0]); const ih = h + hA + hF - 0.35, id = db * 0.82; st.cols(once(`i${ih}${id}`, () => ionic(ih, id)), once(`il${ih}${id}`, () => ionic(ih, id, 'marble', P.white, 0)), M('marble'), il, id * 0.5, 0, ih); b.box(M('wood'), 0, Y + ih, p.innerZ ?? 0, L - t, 0.35, 0.4, P.wood); }
  ceiling(b, pic.planks(), 0, Y + H - hG - 0.02, 0, L - 0.4, D - 0.4, 2.4);
  const rise = (D / 2 + hG) * (p.slope || 0.24); b.gable(M(p.roof || 'tile'), 0, Y + H, 0, L + hG, D + hG * 1.6, rise, 0.18, p.roofCol || P.tile, M('clay'), P.tile);
  for (const s of [-1, 1]) b.tri(M(wm), ...(s > 0 ? [[L / 2, Y + H, D / 2], [L / 2, Y + H, -D / 2], [L / 2, Y + H + rise * 0.95, 0]] : [[-L / 2, Y + H, -D / 2], [-L / 2, Y + H, D / 2], [-L / 2, Y + H + rise * 0.95, 0]]), p.wallCol || P.poros);
  antefixes(b, -L / 2, L / 2, Y + H - 0.02, D / 2 + hG * 0.8 + 0.16, Math.round(L / 2.2), 0.34, 1);
  st.room(0, Y, 0, L, H - hG, D, p.amb ?? 0.34, 0.85, 'z+'); return { Y, H, z1 };
}
