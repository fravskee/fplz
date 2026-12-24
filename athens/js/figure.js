// Human figures, built from lofted surfaces: used for living Athenians (skinned)
// and, posed and baked, for statues. Units are metres; the figure faces +z, feet at y=0.
import { THREE, clamp, lerp, smooth, fbm, noise, rgb, TAU } from './util.js';

export const REST = [[0, 0.95, 0], [0, 1.12, 0], [0, 1.5, 0], [0.18, 1.405, 0], [0.198, 1.13, 0], [-0.18, 1.405, 0], [-0.198, 1.13, 0], [0.088, 0.93, 0], [0.092, 0.5, 0], [-0.088, 0.93, 0], [-0.092, 0.5, 0]];
export const PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9];
export const BONE = { hips: 0, spine: 1, head: 2, shL: 3, elL: 4, shR: 5, elR: 6, hipL: 7, knL: 8, hipR: 9, knR: 10 };
const g2 = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));

class Fig {
  constructor() { this.p = []; this.c = []; this.si = []; this.sw = []; this.i = []; this.parts = []; }
  v(x, y, z, c, w) { this.p.push(x, y, z); this.c.push(c[0], c[1], c[2]); const a = w.slice(0, 4); while (a.length < 4) a.push([0, 0]); const s = a.reduce((t, q) => t + q[1], 0) || 1; for (const q of a) { this.si.push(q[0]); this.sw.push(q[1] / s); } return this.p.length / 3 - 1; }
  // rings: fn(j) -> centre and radii; pt(theta, j) optional offset; closed around theta.
  loft(n, seg, fn, col, wt, o = {}) {
    const base = this.p.length / 3; for (let j = 0; j < n; j++) for (let i = 0; i < seg; i++) { const a = i / seg * TAU, q = fn(a, j / (n - 1), j); this.v(q[0], q[1], q[2], typeof col === 'function' ? col(q[0], q[1], q[2], a, j / (n - 1)) : col, wt(q[0], q[1], q[2])); }
    // Orient outward by testing faces against the centre line, unless told otherwise.
    let flip = !!o.flip; if (o.flip === undefined || !o.raw) {
      let sum = 0; const cen = []; for (let j = 0; j < n; j++) { const c = [0, 0, 0]; for (let i = 0; i < seg; i++) for (let k = 0; k < 3; k++) c[k] += this.p[(base + j * seg + i) * 3 + k] / seg; cen.push(c); }
      const V = (k, c) => new THREE.Vector3(this.p[k * 3] - c[0], this.p[k * 3 + 1] - c[1], this.p[k * 3 + 2] - c[2]);
      for (let j = 0; j < n - 1; j++) { const c = cen[j].map((v, k) => (v + cen[j + 1][k]) / 2); for (let i = 0; i < seg; i += 2) { const A = V(base + j * seg + i, c), B = V(base + j * seg + (i + 1) % seg, c), C = V(base + (j + 1) * seg + i, c); sum += C.clone().sub(A).cross(B.clone().sub(A)).dot(A); } } flip = sum < 0;
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { const a = base + j * seg + i, b = base + j * seg + (i + 1) % seg, c = a + seg, d = b + seg; flip ? this.i.push(a, b, c, b, d, c) : this.i.push(a, c, b, b, c, d); }
    return base;
  }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4)); g.setIndex(this.i); g.computeVertexNormals(); return g;
  }
}
const interp = (T, y) => { // T: rows [y, ...vals] descending y
  if (y >= T[0][0]) return T[0].slice(1); for (let i = 1; i < T.length; i++) if (y >= T[i][0]) { const t = (T[i - 1][0] - y) / (T[i - 1][0] - T[i][0]), k = t * t * (3 - 2 * t) * 0.5 + t * 0.5; return T[i].slice(1).map((v, q) => lerp(T[i - 1][q + 1], v, k)); } return T[T.length - 1].slice(1);
};
const MALE = [[1.56, 0.05, 0.054, 0.006], [1.49, 0.056, 0.06, -0.004], [1.462, 0.092, 0.074, -0.01], [1.435, 0.15, 0.092, -0.008], [1.39, 0.178, 0.108, 0], [1.31, 0.178, 0.12, 0.004], [1.2, 0.158, 0.11, 0.002], [1.09, 0.142, 0.1, 0.002], [1.0, 0.162, 0.115, -0.004], [0.92, 0.165, 0.118, -0.006], [0.87, 0.12, 0.09, -0.004]];
const FEMALE = [[1.56, 0.043, 0.046, 0.006], [1.49, 0.047, 0.05, -0.002], [1.462, 0.078, 0.062, -0.008], [1.435, 0.132, 0.08, -0.006], [1.39, 0.155, 0.095, 0], [1.31, 0.152, 0.106, 0.004], [1.2, 0.136, 0.096, 0.002], [1.1, 0.124, 0.09, 0.002], [1.0, 0.164, 0.115, -0.004], [0.92, 0.176, 0.122, -0.006], [0.87, 0.13, 0.095, -0.004]];
const ARM = [[1.445, 0.03, 0.036], [1.42, 0.05, 0.052], [1.37, 0.053, 0.056], [1.28, 0.045, 0.049], [1.17, 0.037, 0.04], [1.12, 0.036, 0.037], [1.06, 0.039, 0.041], [0.96, 0.031, 0.032], [0.885, 0.0225, 0.027]];
const LEG = [[0.95, 0.083, 0.095, 0], [0.82, 0.08, 0.088, 0.002], [0.66, 0.066, 0.07, 0.004], [0.54, 0.052, 0.055, 0.004], [0.48, 0.05, 0.053, 0.002], [0.38, 0.05, 0.057, -0.012], [0.28, 0.042, 0.047, -0.01], [0.16, 0.03, 0.034, -0.006], [0.08, 0.029, 0.034, -0.006], [0.05, 0.03, 0.04, 0]];

export function buildFigure(o = {}) {
  const F = new Fig(), fem = !!o.female, hi = o.detail ?? 1, T = fem ? FEMALE : MALE, ov = o.mono ? rgb(o.mono) : null;
  const tint = c => ov ? (o.keep ? rgb(c) : ov) : rgb(c), skin = tint(o.skin || '#c79a78'), hairC = tint(o.hair || '#2e1f16'), lip = ov ? skin.map(v => v * 0.8) : rgb(o.skin || '#c79a78').map((v, i) => v * [1.0, 0.62, 0.6][i]), seed = o.seed || 1, belly = o.belly || 0;
  const S = a => Math.max(6, Math.round(a * hi));
  const wBody = (x, y) => y > 1.5 ? [[2, 1]] : y > 1.44 ? [[2, smooth(1.44, 1.52, y)], [1, 1 - smooth(1.44, 1.52, y)]] : y > 1.0 ? [[1, smooth(1.0, 1.16, y)], [0, 1 - smooth(1.0, 1.16, y)]] : [[0, 1]];
  const body = (y, a, grow = 0) => { // surface point of the torso
    const [rx, rz, cz] = interp(T, y), ca = Math.cos(a), sa = Math.sin(a); let r = 1, x = rx * ca, z = cz + rz * sa, d = 0; const fr = Math.max(sa, 0), bk = Math.max(-sa, 0);
    if (fem) d += fr * 0.042 * (g2(x, y, 0.072, 1.275, 0.05, 0.05) + g2(x, y, -0.072, 1.275, 0.05, 0.05));
    else { d += fr * 0.02 * (o.muscle ?? 0.7) * (g2(x, y, 0.075, 1.3, 0.055, 0.04) + g2(x, y, -0.075, 1.3, 0.055, 0.04)) - fr * 0.007 * g2(x, 0, 0, 0, 0.012, 1) * smooth(0.95, 1.05, y) * (1 - smooth(1.36, 1.42, y)); if (o.muscle > 0.8) for (const yy of [1.05, 1.115, 1.18]) for (const sx of [-1, 1]) d += fr * 0.009 * g2(x, y, sx * 0.034, yy, 0.026, 0.024); }
    d += fr * belly * 0.12 * g2(x, y, 0, 1.06, 0.14, 0.13); d -= bk * 0.012 * g2(x, 0, 0, 0, 0.018, 1); d += bk * 0.03 * (g2(x, y, 0.07, 0.93, 0.06, 0.07) + g2(x, y, -0.07, 0.93, 0.06, 0.07));
    return [x + (x > 0 ? 1 : -1) * grow * Math.abs(ca), y, z + (sa > 0 ? 1 : -1) * (d + grow * Math.abs(sa))];
  };
  F.loft(S(26), S(28), (a, t) => body(lerp(1.56, 0.87, t), a), skin, wBody);
  const pat = o.scyth && ['#c9a04a', '#8f3527', '#33548a', '#ece2cc'].map(tint), zig = (x, y, z) => pat[(Math.floor(y * 26 + Math.abs(((Math.atan2(z, x - Math.sign(x) * 0.1) * 1.6) % 1) - 0.5) * 2) % 4 + 4) % 4];
  // Arms and hands
  for (const s of [1, -1]) {
    const sh = s > 0 ? 3 : 5, el = sh + 1, wA = (x, y) => y > 1.36 ? [[sh, 0.75 - 0.35 * smooth(1.4, 1.46, y)], [1, 0.25 + 0.35 * smooth(1.4, 1.46, y)]] : [[sh, smooth(1.09, 1.17, y)], [el, 1 - smooth(1.09, 1.17, y)]], k = fem ? 0.84 : 1, X = y => s * ((fem ? 0.165 : 0.185) + (1.4 - y) * 0.04);
    F.loft(S(16), S(12), (a, t) => { const y = lerp(1.445, 0.885, t), [rx, rz] = interp(ARM, y); return [X(y) - s * 0.012 * smooth(1.4, 1.45, y) + Math.cos(a) * rx * k, y, Math.sin(a) * rz * k]; }, pat ? zig : skin, wA);
    const hx = X(0.86); F.loft(5, S(9), (a, t) => { const r = [[0.021, 0.026], [0.021, 0.036], [0.02, 0.041], [0.016, 0.04], [0.002, 0.03]][Math.round(t * 4)]; return [hx + Math.cos(a) * r[0] * 0.9, lerp(0.885, 0.79, t), Math.sin(a) * r[1]]; }, skin, () => [[el, 1]]);
    if (hi > 0.45) { for (let f = 0; f < 4; f++) { const L = [0.075, 0.085, 0.08, 0.062][f], z = 0.03 - f * 0.0195; F.loft(5, 6, (a, t) => { const r = 0.0092 * (1 - t * 0.3) * (t > 0.99 ? 0.3 : 1); return [hx - s * 0.016 * t * t + Math.cos(a) * r, 0.803 - L * t, z + Math.sin(a) * r]; }, skin, () => [[el, 1]]); } F.loft(5, 6, (a, t) => { const r = 0.0105 * (1 - t * 0.3) * (t > 0.99 ? 0.3 : 1); return [hx - s * 0.006 + Math.cos(a) * r, 0.86 - 0.075 * t, 0.026 + 0.034 * Math.sqrt(t) + Math.sin(a) * r]; }, skin, () => [[el, 1]]); }
  }
  // Legs, feet and sandals
  const wL = (x, y) => { const s = x > 0 ? 7 : 9; return y > 0.84 ? [[s, 0.6 + 0.4 * (1 - smooth(0.84, 0.96, y))], [0, 0.4 * smooth(0.84, 0.96, y)]] : [[s, smooth(0.45, 0.56, y)], [s + 1, 1 - smooth(0.45, 0.56, y)]]; };
  for (const s of [1, -1]) {
    F.loft(S(16), S(13), (a, t) => { const y = lerp(0.95, 0.05, t), [rx, rz, cz] = interp(LEG, y); return [s * (0.088 + (0.95 - y) * 0.006) + Math.cos(a) * rx, y, cz + Math.sin(a) * rz + (y > 0.47 && y < 0.54 && Math.sin(a) > 0.5 ? 0.004 : 0)]; }, pat ? zig : skin, wL);
    const sole = tint('#5a3a22'), strap = tint('#6b4226'); F.loft(8, S(10), (a, t) => { const z = lerp(-0.055, 0.19, t), w = [0.012, 0.03, 0.031, 0.034, 0.04, 0.043, 0.035, 0.008][Math.round(t * 7)], h = [0.02, 0.05, 0.075, 0.066, 0.045, 0.032, 0.022, 0.012][Math.round(t * 7)], c = Math.cos(a), q = Math.sin(a); return [s * 0.096 + c * w, q < 0 ? 0.012 * (1 + q) : 0.012 + q * h, z]; }, (x, y, z, a, t) => o.barefoot || ov ? skin : y < 0.012 ? sole : (Math.abs(t - 0.36) < 0.05 || Math.abs(t - 0.7) < 0.05) ? strap : skin, () => [[s > 0 ? 8 : 10, 1]], { flip: true });
    if (!o.barefoot && hi > 0.4) F.loft(2, S(12), (a, t) => { const c = Math.cos(a), q = Math.sin(a); return [s * 0.096 + c * (0.043 + 0.008 * q), t * 0.014 - 0.002, 0.066 + q * 0.13]; }, sole, () => [[s > 0 ? 8 : 10, 1]], { flip: true });
  }
  head(F, o, skin, hairC, lip, hi, tint);
  // --- Clothing ---
  const seat = o.seated ? 1 : 0.86, wC = (x, y, z) => { if (y > 1.0) return wBody(x, y); const k = smooth(1.0, 0.78, y) * seat, l = smooth(-0.1, 0.1, x), kn = smooth(0.62, 0.42, y) * (o.seated ? 1 : 0.75); return [[0, 1 - k], [7, k * l * (1 - kn)], [9, k * (1 - l) * (1 - kn)], l > 0.5 ? [8, k * kn] : [10, k * kn]]; };
  const cloth = (yT, yB, c, border, cfg) => { const col = tint(c), bd = border ? tint(border) : null; const { n = 22, amp = 0.012, grow = 0.012, belt = 0, flare = 0.07, rows = 30, seg = 88, hemw = 0.035, notch } = cfg; F.loft(S(rows), S(seg), (a, t) => { const y = lerp(yT, yB, t), below = smooth(belt || 1.05, yB, y), p = body(Math.max(y, 0.93), a, grow), ph = a * n + fbm(Math.cos(a) * 3 + seed, Math.sin(a) * 3 + y * 1.2, 3) * 7; const fold = (0.5 + 0.5 * Math.sin(ph)) ** 0.8 * amp * (0.35 + 1.5 * below) + (noise(a * 9 + seed, y * 5) - 0.5) * 0.006; const cinch = belt ? 0.022 * smooth(0.03, 0, Math.abs(y - belt)) - 0.03 * smooth(0.1, 0.03, Math.abs(y - belt - 0.06)) : 0, w = flare * below + fold - cinch; const ca = Math.cos(a), sa = Math.sin(a), yy = notch && y < yB + 0.05 ? y + notch * Math.sin(ph * 0.5) * 0.02 : y; return [p[0] + ca * w, yy, p[2] + sa * w * 1.05]; }, (x, y, z, a, t) => { const f = 0.9 + 0.1 * Math.sin(a * n + 1), e = bd && (Math.abs(y - yB) < hemw && Math.abs(y - yB) > hemw * 0.18) ? bd : col; return ov ? e : [e[0] * f, e[1] * f, e[2] * f]; }, cfg.w || wC, {}); if (belt && hi > 0.4 && !cfg.nobelt) F.loft(3, S(30), (a, t) => { const p = body(belt, a, grow + 0.012 + 0.008 * Math.sin(t * Math.PI)); return [p[0], belt + (0.5 - t) * 0.028, p[2]]; }, tint(cfg.beltC || '#7a4c2a'), wC); };
  const dress = o.dress || 'himation';
  if (dress === 'chiton' || dress === 'both') { cloth(1.45, o.long ? 0.07 : 0.5, o.cloth || '#efe6d3', o.border, { belt: 1.06, n: 26, amp: dress === 'both' ? 0.006 : 0.011, flare: dress === 'both' ? 0.035 : o.long ? 0.075 : 0.06, rows: o.long ? 36 : 24 }); sleeves(F, tint(o.cloth || '#efe6d3'), S, fem, tint(o.border || o.cloth || '#efe6d3')); }
  if (dress === 'exomis') cloth(1.4, 0.52, o.cloth || '#a98a63', null, { belt: 1.06, n: 18, amp: 0.01, flare: 0.05, rows: 24 });
  if (dress === 'peplos' || dress === 'wrapped') { cloth(1.455, 0.04, o.cloth || '#e9ddc6', o.border, { belt: 1.13, n: 20, amp: dress === 'wrapped' ? 0.007 : 0.017, flare: dress === 'wrapped' ? 0.04 : 0.075, rows: 38, seg: 96, hemw: 0.05 }); if (dress === 'peplos') cloth(1.465, 0.95, o.cloth || '#e9ddc6', o.border, { n: 17, amp: 0.018, grow: 0.024, flare: 0.045, rows: 18, belt: 0, notch: 1, hemw: 0.03 }); else sleeves(F, tint(o.cloth || '#efe6d3'), S, fem, tint(o.border || '#efe6d3')); }
  if (dress === 'himation' || dress === 'both' || dress === 'wrapped') himation(F, o, body, wC, tint, S, seed, fem, ov);
  if (o.cloak) cloak(F, tint(o.cloak), body, S, tint(o.cloakB || o.cloak));
  if (o.aegis) { const c = tint(o.aegis), c2 = tint(o.aegis2 || o.aegis); F.loft(9, S(52), (a, t) => { const y = lerp(1.47, 1.17 + 0.02 * Math.cos(a * 26), t), p = body(y, a, 0.034 + 0.008 * Math.sin(a * 26) * t); return p; }, (x, y, z, a, t) => (Math.floor(t * 9) + Math.floor(a * 14)) % 2 ? c : c2, wBody); F.loft(6, 14, (a, t) => { const r = 0.04 * Math.sin(Math.max(0.05, t) * Math.PI / 2); return [Math.cos(a) * r, 1.31 + Math.sin(a) * r, 0.158 + 0.022 * Math.cos(t * Math.PI / 2)]; }, tint('#efe3c8'), wBody, { flip: true }); }
  if (o.scyth) F.loft(12, S(20), (a, t) => { const r = lerp(0.107, 0.012, t ** 0.8), y = 1.64 + t * 0.2, fl = Math.sin(a) < 0.35 && t < 0.1 ? 0.12 : 0; return [Math.cos(a) * r * 0.92, y - fl, Math.sin(a) * r * 1.12 - 0.005 - 0.05 * t * t]; }, tint('#b98a5a'), () => [[2, 1]]);
  if (o.helmet) helmet(F, tint(o.helmet), tint(o.crest || '#9a3a2b'), S, o);
  const g = F.geometry(); return g;
}
function sleeves(F, c, S, fem, bd) { for (const s of [1, -1]) { const sh = s > 0 ? 3 : 5; F.loft(S(9), S(18), (a, t) => { const y = lerp(1.46, 1.2, t), r = 0.054 + 0.024 * t + 0.006 * Math.sin(a * 9); return [s * ((fem ? 0.158 : 0.178) + (1.4 - y) * 0.05) + Math.cos(a) * r * (0.6 + 0.4 * Math.min(1, t * 4)), y, Math.sin(a) * r]; }, (x, y) => y < 1.23 ? bd : c, (x, y) => y > 1.38 ? [[sh, 0.6], [1, 0.4]] : [[sh, 1]]); } }
function himation(F, o, body, wC, tint, S, seed, fem, ov) {
  const c = tint(o.himation || '#e4d8bf'), bd = tint(o.hborder || o.himation || '#e4d8bf'), low = o.hlow ?? 0.2;
  F.loft(S(36), S(104), (a, t) => {
    const ca = Math.cos(a), sa = Math.sin(a), L = smooth(-0.35, 0.8, ca + sa * -0.12), top = lerp(1.09, 1.475, L), y = lerp(top, low + 0.03 * Math.sin(a * 2 + 1), t), p = body(Math.max(y, 0.94), a, 0.03), left = smooth(0.2, 1, ca) * smooth(1.47, 1.38, y) * 0.075 * (1 - smooth(0.9, 0.6, y) * 0.6);
    const dg = a * 6 + y * 13 * (1 - 0.5 * L) + fbm(ca * 2 + seed, y * 2 + sa * 2, 3) * 5, f = (0.5 + 0.5 * Math.sin(dg)) ** 1.5 * 0.022 * (0.4 + 0.6 * smooth(0, 0.12, t)) + (0.5 + 0.5 * Math.sin(a * 23 + y * 4)) * 0.01 * smooth(0.9, 0.3, y);
    const roll = 0.026 * Math.exp(-(((t - 0.035) / 0.045) ** 2)) * (0.7 + 0.3 * Math.sin(a * 11)), w = f + roll + 0.07 * smooth(1.0, 0.25, y) + left; return [p[0] + ca * w, y, p[2] + sa * (w - left * 0.6)];
  }, (x, y, z, a, t) => { const k = 0.88 + 0.12 * Math.sin(a * 6 + y * 13), e = (t > 0.945 && t < 0.99) || (t > 0.03 && t < 0.055) ? bd : c; return ov ? e : [e[0] * k, e[1] * k, e[2] * k]; }, wC);
  // Cloth over the left forearm, moving with the arm.
  F.loft(S(14), S(26), (a, t) => { const y = lerp(1.2, 0.72, t), r = 0.058 + 0.016 * Math.sin(a * 7 + 2) * (0.4 + t) + t * 0.02; return [0.205 + Math.cos(a) * r, y, Math.sin(a) * r * 1.25]; }, (x, y, z, a, t) => t > 0.9 ? bd : c.map(v => v * (0.9 + 0.1 * Math.sin(a * 7 + 2))), (x, y) => [[4, smooth(1.16, 1.06, y)], [3, 1 - smooth(1.16, 1.06, y)]]);
}
function cloak(F, c, body, S, bd) { const n = S(18), m = S(30), base = F.p.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const t = j / n, u = i / m, a = Math.PI + (u - 0.0) * Math.PI, y = lerp(1.46, 0.42, t), p = body(Math.max(y, 0.95), a, 0.035), w = 0.02 + 0.09 * t + 0.02 * Math.sin(u * 40) * (0.3 + t); F.v(p[0] + Math.cos(a) * w * 1.3, y, p[2] + Math.sin(a) * w, t > 0.94 ? bd : c, y > 1.05 ? [[1, 1]] : [[0, 1]]); } for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = base + j * (m + 1) + i, b = a + 1, q = a + m + 1; F.i.push(a, q, b, b, q, q + 1); } }
function helmet(F, c, cr, S, o) { // Attic helmet
  const w = () => [[2, 1]], Y = 1.6; F.loft(S(10), S(24), (a, t) => { const sa = Math.sin(a), th = t * lerp(1.62, 1.06, smooth(-0.1, 0.5, sa)), low = sa < -0.2 ? 0.05 * t * t : 0, r = Math.sin(th); return [Math.cos(a) * r * 0.093, Y + 0.018 + Math.cos(th) * 0.13 - low, sa * r * 0.112 - 0.006]; }, c, w, { flip: true });
  F.loft(3, S(24), (a, t) => { const r = 1 + 0.1 * Math.sin(t * Math.PI); const fr = smooth(-0.1, 0.5, Math.sin(a)), rr = r * lerp(1, 0.9, fr); return [Math.cos(a) * 0.093 * rr, Y + 0.02 - t * 0.016 - (Math.sin(a) < -0.2 ? 0.05 : 0) + fr * 0.064, Math.sin(a) * 0.112 * rr - 0.006]; }, cr, w);
  for (const cx of o.triple ? [-0.055, 0, 0.055] : [0]) { const h = cx ? 0.8 : 1, base = F.p.length / 3, n = 20; for (let i = 0; i <= n; i++) { const a = lerp(-0.7, 2.5, i / n), q = [Math.cos(a + Math.PI / 2 - 0.35), Math.sin(a + Math.PI / 2 - 0.35)]; for (const [r, dx] of [[0.125, 0.007], [0.215 * h + 0.02, 0.012], [0.215 * h + 0.02, -0.012], [0.125, -0.007]]) F.v(cx + dx, Y + 0.018 + q[1] * r * 1.08, q[0] * r - 0.01, r > 0.13 ? cr : c, [[2, 1]]); } for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const a = base + i * 4 + k, b = a + 4; F.i.push(a, a + 1, b, b, a + 1, b + 1, a, b, a + 1, b, b + 1, a + 1); } }
}

const YS = []; for (let y = 0.118; y > 0.052; y -= 0.0095) YS.push(y); for (let y = 0.05; y > -0.074; y -= 0.0036) YS.push(y); for (let y = -0.075; y > -0.112; y -= 0.0062) YS.push(y);
function head(F, o, skin, hairC, lip, hi, tint) {
  const f = o.face || {}, CY = 1.622, CZ = 0.012, w = () => [[2, 1]], ov = o.mono, ys = hi > 0.7 ? YS : YS.filter((_, i) => i % (hi > 0.4 ? 2 : 4) === 0), nu = hi > 0.7 ? 60 : hi > 0.4 ? 32 : 16, fem = o.female, age = f.age || 0;
  const wide = 1 + (f.wide || 0), nose = f.nose ?? 1, snub = f.snub || 0, brow = (fem ? 0.4 : 1) * (f.brow ?? 1), jaw = fem ? 0.6 : 0.7 + (f.jaw || 0);
  const surf = (az, y, grow = 0) => {
    const p = Math.sqrt(Math.max(0, 1 - (y / 0.119) ** 2)), low = smooth(-0.01, -0.105, y), s = Math.sin(az), c = Math.cos(az), front = Math.max(c, 0);
    let rx = 0.0755 * wide * lerp(1, jaw, low * low) * Math.pow(p, 0.82), rz = c > 0 ? 0.088 * Math.pow(p, 0.62) : 0.1 * Math.pow(p, 0.8) * (1 - 0.42 * low);
    let x = rx * s, z = rz * c; const m = smooth(0, 0.35, front);
    let d = 0; const ny = clamp((0.034 - y) / 0.056); // 0 at the bridge, 1 at the tip
    d += nose * lerp(0.007, 0.0245 + snub * 0.001, ny ** (1 + snub)) * Math.exp(-((x / lerp(0.0075, 0.0105 + snub * 0.004, ny)) ** 2)) * smooth(-0.031, -0.0215, y) * smooth(0.046, 0.026, y) * (1 - snub * 0.35 * g2(0, y, 0, 0.012, 1, 0.012));
    for (const q of [1, -1]) { d += (0.007 + snub * 0.004) * g2(x, y, q * (0.0125 + snub * 0.003), -0.0205, 0.006, 0.0065); d += 0.0075 * brow * g2(x, y, q * 0.028, 0.036, 0.021, 0.0075); d -= 0.0125 * g2(x, y, q * 0.0305, 0.017, 0.0165, 0.0115); d += 0.005 * g2(x, y, q * 0.044, -0.006, 0.018, 0.015); d -= (0.003 + age * 0.005) * g2(x, y, q * 0.034, -0.032, 0.014, 0.02); d -= age * 0.0035 * Math.exp(-(((x - q * (0.02 + (-0.022 - y) * 0.4)) / 0.004) ** 2)) * smooth(-0.018, -0.028, y) * smooth(-0.07, -0.05, y); }
    d += 0.0065 * g2(x, y, 0, -0.046, 0.021, 0.0052) + 0.0068 * g2(x, y, 0, -0.057, 0.017, 0.0055) - 0.0058 * g2(x, y, 0, -0.0512, 0.024, 0.0022) - 0.003 * g2(x, y, 0, -0.067, 0.018, 0.005) + 0.011 * g2(x, y, 0, -0.088, 0.02, 0.014); d += age * 0.0012 * Math.sin(y * 700) * smooth(0.045, 0.055, y);
    z += d * m; const k = 1 + grow / 0.09; return [x * k, y * (1 + (grow > 0 ? grow / 0.12 : 0)), z * k];
  };
  const AZ = i => { const s = (i / nu) * 2 - 1; return Math.sign(s) * Math.abs(s) ** 1.45 * Math.PI; };
  const flush = skin.map((v, i) => v * [1.04, 0.86, 0.82][i]), dark = skin.map((v, i) => v * [0.72, 0.62, 0.58][i]);
  const grid = (sf, col, keep) => { const base = F.p.length / 3, W = nu + 1; for (const y of ys) for (let i = 0; i <= nu; i++) { const a = AZ(i), q = sf(a, y); F.v(q[0], CY + q[1], CZ + q[2], col(q[0], y, a), [[2, 1]]); } for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < nu; i++) { if (keep && !(keep(AZ(i), ys[j]) && keep(AZ(i + 1), ys[j]) && keep(AZ(i), ys[j + 1]) && keep(AZ(i + 1), ys[j + 1]))) continue; const a = base + j * W + i, b = a + 1, c = a + W; F.i.push(a, c, b, b, c, c + 1); } };
  const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), stub = !fem && !o.beard && (f.stubble ?? 0.25);
  grid((a, y) => surf(a, y), (x, y, a) => { const fr = Math.cos(a) > 0.2; if (!fr) return skin; let c = skin; c = mix(c, flush, 0.6 * (g2(x, y, 0.04, -0.012, 0.018, 0.016) + g2(x, y, -0.04, -0.012, 0.018, 0.016) + g2(x, y, 0, -0.018, 0.014, 0.012))); c = mix(c, dark, 0.55 * (g2(x, y, 0.03, 0.012, 0.018, 0.012) + g2(x, y, -0.03, 0.012, 0.018, 0.012))); if (stub) c = mix(c, hairC, stub * smooth(-0.028, -0.045, y)); const lw = 0.0225 * (1 - ((y + 0.051) / 0.0125) ** 2); if (Math.abs(x) < lw) c = mix(c, lip, 0.85); if (Math.abs(y + 0.0512) < 0.0021 && Math.abs(x) < 0.0225) c = mix(c, lip.map(v => v * 0.4), 0.8); return c; });
  // Eyes with lids, set into the sockets.
  const bulge = f.bulge || 0;
  if (hi > 0.4) for (const s of [1, -1]) {
    const p = surf(s * 0.415, 0.0165), ex = s * 0.0305, ey = CY + 0.0165, r = 0.0125 + bulge * 0.0018, ez = CZ + p[2] - 0.0052 + bulge * 0.0035, n = hi > 0.7 ? 18 : 10, iris = rgb(f.iris || '#3d2616'), white = rgb(ov && !o.keep ? ov : '#ece6da');
    F.loft(n, n, (a, t) => { const th = t * 1.7; return [ex + Math.cos(a) * Math.sin(th) * r, ey + Math.sin(a) * Math.sin(th) * r, ez + Math.cos(th) * r]; }, (x, y, z, a, t) => { const q = t * 1.7 * r; return ov && !o.keep ? white.map(v => v * (q < 0.004 ? 0.5 : 1)) : q < 0.0026 ? [0.01, 0.008, 0.006] : q < 0.0061 ? iris : white; }, w);
    const lid = mix(skin, dark, 0.35); for (const [lo, hiA, rr] of [[0.26, 1.7, 1.13], [-0.36, -1.5, 1.1]]) F.loft(hi > 0.7 ? 6 : 4, 14, (a, t) => { const u = Math.cos(a) * 0.5 + 0.5, az2 = (u - 0.5) * 2.7, el2 = lerp(lo, hiA, t) * (1 - 0.35 * (Math.abs(u - 0.5) * 2) ** 2) + (Math.sin(a) > 0 ? 0 : 0.0), q = r * rr * (Math.sin(a) > 0 ? 1 : 0.97); return [ex + Math.sin(az2) * Math.cos(el2) * q, ey + Math.sin(el2) * q, ez + Math.cos(az2) * Math.cos(el2) * q]; }, (x, y, z, a, t) => t < 0.1 ? mix(lid, hairC, 0.55) : lid, w, { flip: lo > 0, raw: 1 });
    const by = 0.0355 + (fem ? 0.002 : 0); F.loft(8, 6, (a, t) => { const x = s * lerp(0.01, 0.05, t), y = by + 0.006 * Math.sin(t * 2.4) - 0.003 * t, az = Math.asin(clamp(x / 0.073, -1, 1)), q = surf(az, y), th = (fem ? 0.0019 : 0.0034) * Math.sin(Math.max(0.08, 1 - t * 0.92) * Math.PI * 0.62) * (1 + age * 0.4); return [q[0], CY + y + Math.sin(a) * th, CZ + q[2] + 0.0008 + Math.cos(a) * 0.0018]; }, mix(hairC, skin, fem ? 0.25 : 0.12), w, { flip: s < 0 });
  }
  for (const s of [1, -1]) F.loft(6, S6(hi), (a, t) => { const th = t * Math.PI, r = Math.sin(th); return [s * (0.0745 * wide + 0.009 * Math.cos(a) * r), CY + 0.002 + Math.cos(th) * 0.031, CZ - 0.008 + Math.sin(a) * r * 0.017]; }, flush, w, { flip: true });
  // Hair
  const st = o.hairStyle || (fem ? 'bun' : 'short'), curl = (a, y) => { const x = Math.sin(a) * 9, z = Math.cos(a) * 9; return (Math.sin(x * 3.1 + y * 90 + Math.sin(z * 4)) * Math.sin(z * 3.3 + y * 70)) * 0.5 + 0.5; };
  const line = a => { const q = Math.abs(a); if (st === 'bald') return q < 1.45 ? 9 : lerp(0.012, -0.02, clamp((q - 1.45) / 0.3)) + (q > 1.7 ? 0.03 : 0); const fr = fem ? 0.066 : 0.07 - 0.012 * Math.exp(-((q / 0.35) ** 2)) + (f.recede || 0) * Math.exp(-(((q - 0.45) / 0.3) ** 2)); return q < 0.75 ? fr : q < 1.3 ? lerp(fr, 0.008, (q - 0.75) / 0.55) : q < 1.62 ? 0.008 : -0.075; };
  const low = st === 'long' ? -0.105 : -0.07;
  if (!o.helmet || st === 'long') grid((a, y) => { const e = smooth(0, 0.028, y - line(a)), q = surf(a, y, 0.003 + e * ((st === 'bald' ? 0.006 : fem ? 0.013 : 0.011) + 0.0085 * curl(a, y) * (fem ? 0.6 : 1))); return q; }, (x, y, a) => hairC.map(v => v * (0.72 + 0.5 * curl(a, y))), (a, y) => y > line(a) && y > (Math.abs(a) > 1.6 ? low : -1));
  if (st === 'bun') { F.loft(9, S6(hi) + 4, (a, t) => { const th = t * Math.PI, r = Math.sin(th) * (0.034 + 0.004 * Math.sin(a * 6)); return [Math.cos(a) * r, CY - 0.006 + Math.sin(a) * r, CZ - 0.103 - 0.03 * (1 - Math.cos(th))]; }, (x, y, z, a) => hairC.map(v => v * (0.8 + 0.3 * Math.sin(a * 9))), w); }
  if (o.fillet) F.loft(3, S6(hi) * 3, (a, t) => { const y = 0.052 + 0.02 * Math.cos(a - Math.PI / 2) * 0.6 + (t - 0.5) * 0.013, q = surf(Math.PI / 2 - a, y, 0.02 + 0.004 * Math.sin(t * Math.PI)); return [q[0], CY + q[1], CZ + q[2]]; }, tint(o.fillet), w);
  if (o.wreath && hi > 0.4) for (let k = 0; k < 34; k++) { const a = k / 34 * TAU, y = 0.05 + 0.012 * Math.sin(a), q = surf(a, y, 0.024), c = tint(k % 2 ? '#5d7a3a' : '#7d9450'), b = F.p.length / 3, dx = Math.cos(a) * 0.014, dz = -Math.sin(a) * 0.014; F.v(q[0] - dx, CY + q[1] - 0.006, CZ + q[2] - dz, c, [[2, 1]]); F.v(q[0], CY + q[1] + 0.004, CZ + q[2], c, [[2, 1]]); F.v(q[0] + dx * 1.4, CY + q[1] + 0.011, CZ + q[2] + dz * 1.4, c, [[2, 1]]); F.v(q[0], CY + q[1] - 0.012, CZ + q[2], c, [[2, 1]]); F.i.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2); }
  if (o.beard) { const L = typeof o.beard === 'number' ? o.beard : 1, top = a => { const q = Math.abs(a); return q < 0.42 ? -0.0335 : q < 0.75 ? lerp(-0.034, -0.03, (q - 0.42) / 0.33) : q < 1.35 ? lerp(-0.03, 0.006, (q - 0.75) / 0.6) : q < 1.6 ? 0.006 : -9; };
    grid((a, y) => { const e = smooth(0, -0.02, y - top(a)), dn = smooth(-0.055, -0.108, y), fr = Math.max(0, Math.cos(a)), q = surf(a, y, 0.0015 + e * 0.0095 * Math.min(L, 1.3) + 0.0055 * curl(a * 1.3, y) * e); q[1] -= dn * dn * 0.045 * L * (0.25 + 0.75 * fr); q[2] += dn * 0.012 * fr * L + (y < -0.095 ? -0.012 * dn : 0); return q; }, (x, y, a) => hairC.map(v => v * (0.72 + 0.5 * curl(a * 1.3, y))), (a, y) => { const x = Math.sin(a) * 0.066; return Math.abs(a) < 1.6 && y < top(a) && !(((x / 0.0215) ** 2 + ((y + 0.0515) / 0.0088) ** 2) < 1); }); }
  if (o.veil) { const c = tint(o.veil), b = tint(o.veilB || o.veil); const n = S6(hi) * 2, base = F.p.length / 3, m = 26; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const t = j / n, a = lerp(-2.55, 2.55, i / m) + Math.PI, y = lerp(0.128, -0.36, t), sh = smooth(-0.09, -0.24, y), qx = lerp(0.094, 0.215, sh) * Math.min(1, Math.sqrt(t * 6) + 0.02), qz = lerp(0.118, 0.13, sh) * Math.min(1, Math.sqrt(t * 6) + 0.02), fo = 0.006 * Math.sin(a * 12) * sh; F.v(Math.sin(a) * (qx + fo), CY + y - (sh * 0.0), CZ - 0.012 + Math.cos(a) * (qz + fo) - sh * 0.02, i < 1 || i > m - 1 || t > 0.95 ? b : c, y > -0.1 ? [[2, 1]] : [[1, 1]]); } for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = base + j * (m + 1) + i, q = a + m + 1; F.i.push(a, a + 1, q, a + 1, q + 1, q); } }
}
const S6 = hi => Math.max(6, Math.round(10 * hi));

// --- Posing ---
export function makeBones(scale = 1) { const B = REST.map(() => new THREE.Bone()); REST.forEach((r, i) => { const p = PARENT[i]; const q = p < 0 ? r : [r[0] - REST[p][0], r[1] - REST[p][1], r[2] - REST[p][2]]; B[i].position.set(...q); if (p >= 0) B[p].add(B[i]); }); return B; }
export function setPose(B, pose) { for (const k in pose) { if (k === 'y') { B[0].position.y = 0.95 + pose.y; continue; } const r = pose[k]; B[BONE[k]].rotation.set(r[0] || 0, r[1] || 0, r[2] || 0); } }
// Bake a pose into plain geometry, for statues.
export function statue(o, pose = {}, scale = 1) {
  const g = buildFigure({ detail: 0.75, ...o }), B = makeBones(); B[0].updateMatrixWorld(true); const inv = B.map(b => b.matrixWorld.clone().invert()); setPose(B, pose); B[0].updateMatrixWorld(true); const M = B.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, inv[i]));
  const P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight, v = new THREE.Vector3(), a = new THREE.Vector3(), q = new THREE.Vector3(); let lo = 9;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); a.set(0, 0, 0); for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (w) a.addScaledVector(q.copy(v).applyMatrix4(M[I.getComponent(i, k)]), w); } P.setXYZ(i, a.x, a.y, a.z); lo = Math.min(lo, a.y); }
  if (o.ground !== false) for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) - lo);
  g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); g.computeVertexNormals(); if (scale !== 1) g.scale(scale, scale, scale);
  const u = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { u[i * 2] = P.getX(i) + P.getZ(i); u[i * 2 + 1] = P.getY(i); } g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
  const hand = n => { const b = B[BONE[n]], h = new THREE.Vector3(0, -0.3, 0).applyMatrix4(b.matrixWorld); if (o.ground !== false) h.y -= lo; return h.multiplyScalar(scale); }; g.userData = { handL: hand('elL'), handR: hand('elR') }; return g;
}
