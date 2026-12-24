// Drawn art: figures, horses and ornament used for reliefs, murals, vases and mosaics.
import { THREE, rng, TAU } from './util.js';
import { canvas } from './textures.js';

export function limb(x, x1, y1, r1, x2, y2, r2) {
  const a = Math.atan2(y2 - y1, x2 - x1), s = Math.sin(a), c = Math.cos(a);
  x.beginPath(); x.moveTo(x1 - s * r1, y1 + c * r1); x.lineTo(x2 - s * r2, y2 + c * r2); x.arc(x2, y2, r2, a + Math.PI / 2, a - Math.PI / 2, true);
  x.lineTo(x1 + s * r1, y1 - c * r1); x.arc(x1, y1, r1, a - Math.PI / 2, a + Math.PI / 2, true); x.fill();
}
const line = (x, pts, w, col) => { x.strokeStyle = col; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); };

// A person seen from the side, feet at (px,py), H pixels tall. Angles in radians from straight down.
export function person(x, px, py, H, o = {}) {
  const f = o.face || 1, skin = o.skin || '#c98d62', ink = o.ink || '#2a1a12', cl = o.cloth, lean = (o.lean || 0) * f, lw = Math.max(1, H * 0.008);
  const [lA, lB] = o.legs || [[0.25, 0.1], [-0.25, -0.35]], [aA, aB] = o.arms || [[0.3, 0.8], [-0.3, 0.3]];
  const hip = [px, py - H * 0.49 * (o.crouch || 1)], sh = [hip[0] + Math.sin(lean) * H * 0.31, hip[1] - Math.cos(lean) * H * 0.31], P = (p, a, l) => [p[0] + Math.sin(a) * l * f, p[1] + Math.cos(a) * l];
  const leg = ([a, b], k) => { const kn = P(hip, a, H * 0.24), an = P(kn, b, H * 0.23); x.fillStyle = skin; limb(x, ...hip, H * 0.058 * k, ...kn, H * 0.038 * k); limb(x, ...kn, H * 0.038 * k, ...an, H * 0.02 * k); limb(x, an[0], an[1] + H * 0.012, H * 0.017, an[0] + f * H * 0.062, an[1] + H * 0.017, H * 0.012); return an; };
  const arm = ([a, b]) => { const e = P(sh, a, H * 0.165), h = P(e, b, H * 0.155); x.fillStyle = skin; limb(x, ...sh, H * 0.036, ...e, H * 0.027); limb(x, ...e, H * 0.027, ...h, H * 0.018); x.beginPath(); x.arc(h[0], h[1], H * 0.02, 0, TAU); x.fill(); return h; };
  if (o.cape) { x.fillStyle = o.cape; x.beginPath(); x.moveTo(sh[0], sh[1] - H * 0.02); x.quadraticCurveTo(sh[0] - f * H * 0.3, sh[1] + H * 0.02, sh[0] - f * H * 0.38, sh[1] + H * 0.26); x.quadraticCurveTo(sh[0] - f * H * 0.2, sh[1] + H * 0.2, sh[0] - f * H * 0.02, sh[1] + H * 0.16); x.fill(); }
  const hB = arm(aB); leg(lB, 0.95); leg(lA, 1);
  x.fillStyle = cl || skin; limb(x, sh[0], sh[1] + H * 0.035, H * 0.072, hip[0], hip[1] - H * 0.01, H * 0.062);
  if (cl) {
    const L = o.long ? 0.43 : 0.13, w = o.long ? 0.13 : 0.10; x.beginPath(); x.moveTo(hip[0] - H * 0.066, hip[1] - H * 0.12); x.lineTo(hip[0] + H * 0.066, hip[1] - H * 0.12); x.lineTo(hip[0] + H * w, hip[1] + H * L); x.lineTo(hip[0] - H * w, hip[1] + H * L); x.fill();
    for (let i = -2; i < 3; i++) line(x, [[hip[0] + i * H * 0.022, hip[1] - H * 0.1], [hip[0] + i * H * w * 0.42, hip[1] + H * L * 0.96]], lw, o.fold || ink);
    if (o.hem) line(x, [[hip[0] - H * w, hip[1] + H * L * 0.96], [hip[0] + H * w, hip[1] + H * L * 0.96]], lw * 2.4, o.hem);
  } else { line(x, [[sh[0] + f * H * 0.03, sh[1] + H * 0.06], [hip[0] + f * H * 0.02, hip[1] - H * 0.05]], lw, ink); }
  const hd = [sh[0] + f * H * 0.012 + Math.sin(lean) * H * 0.1, sh[1] - H * 0.105]; x.fillStyle = skin; limb(x, sh[0], sh[1], H * 0.03, hd[0], hd[1] + H * 0.02, H * 0.027);
  x.beginPath(); x.ellipse(hd[0], hd[1], H * 0.05, H * 0.06, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(hd[0] + f * H * 0.04, hd[1] - H * 0.03); x.lineTo(hd[0] + f * H * 0.066, hd[1] + H * 0.012); x.lineTo(hd[0] + f * H * 0.036, hd[1] + H * 0.03); x.fill();
  x.fillStyle = o.hair || ink; x.beginPath(); x.ellipse(hd[0] - f * H * 0.012, hd[1] - H * 0.018, H * 0.052, H * 0.052, 0, 0, TAU); x.fill(); if (o.bun) { x.beginPath(); x.arc(hd[0] - f * H * 0.06, hd[1] + H * 0.005, H * 0.026, 0, TAU); x.fill(); }
  x.fillStyle = skin; x.beginPath(); x.ellipse(hd[0] + f * H * 0.022, hd[1] + H * 0.006, H * 0.03, H * 0.036, 0, 0, TAU); x.fill();
  if (o.beard) { x.fillStyle = o.hair || ink; x.beginPath(); x.moveTo(hd[0] - f * H * 0.02, hd[1] + H * 0.02); x.lineTo(hd[0] + f * H * 0.052, hd[1] + H * 0.032); x.lineTo(hd[0] + f * H * 0.045, hd[1] + H * 0.09); x.fill(); }
  x.fillStyle = ink; x.beginPath(); x.ellipse(hd[0] + f * H * 0.03, hd[1] - H * 0.004, H * 0.009, H * 0.005, 0, 0, TAU); x.fill();
  if (o.helmet) { x.fillStyle = o.helmet; x.beginPath(); x.arc(hd[0] - f * H * 0.004, hd[1] - H * 0.008, H * 0.062, Math.PI * 0.96, TAU * 1.02); x.lineTo(hd[0] - f * H * 0.05, hd[1] + H * 0.05); x.fill(); x.fillStyle = o.crest || '#a33a28'; x.beginPath(); x.moveTo(hd[0] + f * H * 0.05, hd[1] - H * 0.085); x.quadraticCurveTo(hd[0] - f * H * 0.04, hd[1] - H * 0.15, hd[0] - f * H * 0.13, hd[1] + H * 0.02); x.quadraticCurveTo(hd[0] - f * H * 0.05, hd[1] - H * 0.09, hd[0] + f * H * 0.05, hd[1] - H * 0.06); x.fill(); }
  const hA = arm(aA);
  if (o.spear) { const a = o.spear, L = H * 0.62; line(x, [[hA[0] - Math.cos(a) * L * f, hA[1] - Math.sin(a) * L], [hA[0] + Math.cos(a) * L * f, hA[1] + Math.sin(a) * L]], H * 0.013, o.wood || ink); }
  if (o.shield) { x.fillStyle = o.shield; x.beginPath(); x.ellipse(hB[0], hB[1], H * 0.15, H * 0.165, 0, 0, TAU); x.fill(); x.lineWidth = H * 0.016; x.strokeStyle = o.rim || ink; x.stroke(); x.fillStyle = o.device || ink; x.beginPath(); x.arc(hB[0], hB[1], H * 0.05, 0, TAU); x.fill(); }
  return { hA, hB, sh, hip, hd };
}

export function horse(x, px, py, H, o = {}) {
  const f = o.face || 1, c = o.col || '#6d4a33', ink = o.ink || '#2a1a12', g = o.gait || 0; x.save(); x.translate(px, py); x.scale(f * H, H); x.fillStyle = c;
  const L = (hx, hy, a, b) => { const kx = hx + Math.sin(a) * 0.27, ky = hy + Math.cos(a) * 0.27, ax = kx + Math.sin(b) * 0.27, ay = ky + Math.cos(b) * 0.27; limb(x, hx, hy, 0.075, kx, ky, 0.034); limb(x, kx, ky, 0.032, ax, ay, 0.02); limb(x, ax, ay, 0.026, ax + 0.045, ay + 0.02, 0.02); };
  const r = o.rear || 0; x.save(); x.rotate(-r);
  L(-0.36, -0.62, -0.25 - g * 0.3 + r, 0.05 - g * 0.6 + r); L(-0.30, -0.60, 0.3 + g * 0.2 + r, -0.35 + r); L(0.34, -0.62, 0.9 + g * 0.3, -0.5); L(0.30, -0.6, 0.5 + g * 0.4, -0.15);
  x.beginPath(); x.moveTo(-0.44, -0.78); x.bezierCurveTo(-0.2, -0.88, 0.1, -0.74, 0.3, -0.86); x.bezierCurveTo(0.42, -0.95, 0.46, -1.1, 0.5, -1.25); x.bezierCurveTo(0.56, -1.34, 0.64, -1.3, 0.68, -1.22); x.lineTo(0.84, -1.0); x.bezierCurveTo(0.84, -0.94, 0.78, -0.92, 0.74, -0.95); x.lineTo(0.6, -1.04); x.bezierCurveTo(0.56, -0.9, 0.5, -0.74, 0.44, -0.62); x.bezierCurveTo(0.3, -0.48, 0, -0.46, -0.2, -0.52); x.bezierCurveTo(-0.44, -0.5, -0.52, -0.66, -0.44, -0.78); x.fill();
  x.strokeStyle = o.mane || ink; x.lineWidth = 0.05; x.lineCap = 'round'; x.beginPath(); x.moveTo(0.3, -0.9); x.quadraticCurveTo(0.42, -1.05, 0.5, -1.29); x.stroke(); x.lineWidth = 0.07; x.beginPath(); x.moveTo(-0.46, -0.74); x.quadraticCurveTo(-0.66, -0.7, -0.68, -0.3); x.stroke();
  x.lineWidth = 0.012; x.strokeStyle = ink; x.beginPath(); x.moveTo(0.26, -0.82); x.quadraticCurveTo(0.18, -0.68, 0.3, -0.56); x.stroke(); x.fillStyle = ink; x.beginPath(); x.arc(0.64, -1.17, 0.014, 0, TAU); x.fill(); x.restore(); x.restore();
}
export function centaur(x, px, py, H, o) { horse(x, px, py, H * 0.72, { ...o, rear: o.rear }); x.save(); x.fillStyle = o.col; const f = o.face || 1; x.beginPath(); x.ellipse(px + f * H * 0.42, py - H * 0.78, H * 0.3, H * 0.13, -f * 1.05, 0, TAU); x.restore(); person(x, px + f * H * 0.24, py - H * 0.2, H * 0.92, { ...o, skin: o.col, legs: [[0, 0], [0, 0]], beard: 1, crouch: 1 }); }

const nrm = (cv, k) => { // height canvas -> normal map
  const w = cv.width, h = cv.height, s = cv.getContext('2d').getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 4), g = (i, j) => s[(((j + h) % h) * w + (i + w) % w) * 4] / 255;
  for (let j = 0, q = 0; j < h; j++) for (let i = 0; i < w; i++, q += 4) { const dx = (g(i - 1, j) - g(i + 1, j)) * k, dy = (g(i, j + 1) - g(i, j - 1)) * k, l = 1 / Math.hypot(dx, dy, 1); d[q] = (dx * l * 0.5 + 0.5) * 255; d[q + 1] = (-dy * l * 0.5 + 0.5) * 255; d[q + 2] = (l * 0.5 + 0.5) * 255; d[q + 3] = 255; }
  // Canvas rows run top-down, texture rows bottom-up.
  const e = new Uint8Array(w * h * 4); for (let j = 0; j < h; j++) e.set(d.subarray(j * w * 4, (j + 1) * w * 4), (h - 1 - j) * w * 4);
  for (let q = 1; q < e.length; q += 4) e[q] = 255 - e[q];
  const t = new THREE.DataTexture(e, w, h, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
};
// Painted relief: the same drawing gives the colour and, blurred, the depth.
export function relief(w, h, bg, draw, k = 5) {
  const map = canvas(w, h, x => { x.fillStyle = bg; x.fillRect(0, 0, w, h); draw(x, false); }, { repeat: 1 });
  const m = canvas(w, h, x => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); draw(x, true); }, { raw: 1 });
  const hc = canvas(w, h, x => { x.globalCompositeOperation = 'lighter'; for (const [b, a] of [[1, 0.3], [h / 60, 0.35], [h / 22, 0.35]]) { x.globalAlpha = a; x.filter = `blur(${b}px)`; x.drawImage(m, 0, 0); } }, { raw: 1, read: 1 });
  return { map, normalMap: nrm(hc, k) };
}

const MARBLE = '#e6dcc8', TINT = ['#e6dcc8', '#b9552f', '#c9a14a', '#4f6d95', '#8d6a9a', '#e8dfcb', '#7f8f5a'];
const R = rng(21), pick = a => a[Math.floor(R() * a.length)];
const mono = z => ({ skin: z, ink: '#777', cloth: z, fold: '#888', hair: z, col: z, mane: z, cape: z, hem: z, helmet: z, crest: z, shield: z, rim: '#fff', device: '#ddd', wood: z });

// Parthenon frieze: riders of the Panathenaic procession.
export function friezeRiders() {
  const W = 2048, H = 256, L = []; const n = 11; for (let i = 0; i < n; i++) L.push({ x: (i + 0.5) * W / n, g: R(), c: pick(['#e2d5bd', '#a5623f', '#5b4636', '#d9c7a4', '#8a5b3c']), cl: pick(TINT), cape: R() > 0.4 ? pick(TINT) : 0, hel: R() > 0.75 });
  return relief(W, H, '#4a72ad', (x, h) => { for (const q of L) for (const dx of [0, -W, W]) { const X = q.x + dx; if (X < -200 || X > W + 200) continue; const m = h ? mono('#bbb') : {}; person(x, X - 6, H * 0.71, H * 0.66, { legs: [[0.75, 0.1], [0.75, 0.1]], arms: [[0.9, 1.5], [0.6, 1.4]], cloth: q.cl, cape: q.cape, skin: '#e0b48e', helmet: q.hel ? '#c9a14a' : 0, lean: 0.06, ...(h ? { ...m, helmet: q.hel ? '#bbb' : 0, cape: q.cape ? '#888' : 0 } : {}) }); horse(x, X, H * 0.97, H * 0.6, { col: h ? '#fff' : q.c, gait: q.g, ink: h ? '#999' : undefined, mane: h ? '#ddd' : undefined }); } });
}
export function friezeWalkers() {
  const W = 2048, H = 256, L = []; const n = 17; for (let i = 0; i < n; i++) L.push({ x: (i + 0.5) * W / n + R() * 20, w: R() > 0.45, c: pick(TINT), h: pick(TINT), a: R(), b: R() > 0.5 });
  return relief(W, H, '#4a72ad', (x, h) => { for (const q of L) person(x, q.x, H * 0.97, H * 0.92, { long: 1, legs: [[0.14, 0.02], [-0.14, -0.2]], arms: [[0.3 + q.a * 0.6, 0.6 + q.a], [0.1, 0.4]], cloth: q.c, hem: q.h, skin: '#e0b48e', bun: q.w, beard: !q.w && q.b, hair: '#5a3a22', ...(h ? { ...mono('#ddd'), bun: q.w } : {}) }); });
}
// Parthenon south metopes: Lapiths against centaurs. Eight squares in a row.
export function metopes(kind) {
  const n = 8, S = 256, V = Array.from({ length: n }, () => [R(), R(), R()]);
  const t = relief(S * n, S, '#a8412e', (x, h) => { V.forEach((v, i) => { x.save(); x.beginPath(); x.rect(i * S, 0, S, S); x.clip(); x.translate(i * S, 0); const m = h ? mono('#ddd') : {}, f = i % 2 ? 1 : -1;
    if (kind === 'centaur') { centaur(x, S * 0.5 - f * S * 0.16, S * 0.97, S * 0.86, { face: f, col: h ? '#fff' : '#cfa680', rear: v[0] * 0.3, arms: [[1.6 + v[1], 1.9 + v[2]], [1.2, 1.7]], hair: h ? '#ddd' : '#5a3420', gait: v[1] }); person(x, S * 0.5 + f * S * 0.24, S * 0.97, S * 0.82, { face: -f, skin: '#dcb08a', cape: pick(TINT.slice(1)), legs: [[0.5, 0.2], [-0.45, -0.7]], arms: [[1.5 - v[2] * 0.6, 1.9], [0.7, 1.5]], lean: -0.15 + v[0] * 0.3, ...m }); }
    else { person(x, S * 0.3, S * 0.97, S * 0.86, { face: 1, skin: '#dcb08a', cloth: v[0] > 0.5 ? '#d8c9a8' : 0, helmet: '#c9a14a', shield: v[1] > 0.4 ? '#c9a14a' : 0, arms: [[2.2 + v[2] * 0.5, 1.7], [0.8, 1.6]], legs: [[0.55, 0.1], [-0.5, -0.6]], spear: 0.3 * v[0] + 0.05, lean: 0.12, ...m, ...(h ? { cloth: v[0] > 0.5 ? '#ddd' : 0, shield: v[1] > 0.4 ? '#fff' : 0 } : {}) }); person(x, S * 0.72, S * 0.97, S * 0.8, { face: -1, skin: '#c98d62', cloth: '#6e86a8', arms: [[1.2, 1.5], [1, 1.9]], legs: [[0.8, -0.1], [-0.4, -1.0]], lean: -0.25, crouch: 0.86, ...m }); }
    x.restore(); }); }, 6);
  t.n = n; return t;
}
// Bands of ornament, one repeat = height x4.
export const bands = {
  meander: (a = '#efe6d2', b = '#8f3527') => canvas(256, 64, (x, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); x.strokeStyle = b; x.lineWidth = 6.5; const u = 8; for (let k = 0; k < 4; k++) { const o = k * 64; x.beginPath(); [[0, 7], [7, 7], [7, 1], [1, 1], [1, 5], [5, 5], [5, 3], [3, 3]].forEach((p, i) => { const X = o + p[0] * u + 4, Y = p[1] * u; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.moveTo(o + 60, 56); x.lineTo(o + 68, 56); x.stroke(); } x.fillRect(0, 0, w, 0); }, { repeat: 1 }),
  palm: (a = '#2f4d7d', b = '#e9dcc0', c = '#b9552f') => canvas(512, 128, (x, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); for (let k = 0; k < 4; k++) { const cx = k * 128 + 64; for (const [dx, col, up] of [[0, b, 1], [64, c, 0.8], [-64, c, 0.8]]) { x.save(); x.translate(cx + dx, h * 0.8); x.fillStyle = col; for (let i = -4; i <= 4; i++) { x.save(); x.rotate(i * 0.32); x.beginPath(); x.ellipse(0, -h * 0.36 * up * (1 - Math.abs(i) * 0.06), 5.5, h * 0.24 * up, 0, 0, TAU); x.fill(); x.restore(); } x.beginPath(); x.arc(0, -4, 8, 0, TAU); x.fill(); x.restore(); } x.strokeStyle = '#d9b35a'; x.lineWidth = 4; x.beginPath(); x.arc(cx + 32, h * 0.86, 17, Math.PI, 0); x.arc(cx - 32, h * 0.86, 17, 0, Math.PI, true); x.stroke(); } }, { repeat: 1 }),
  egg: (a = '#a43f2d', b = '#efe6d2', c = '#2f4d7d') => canvas(256, 64, (x, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); for (let k = 0; k < 8; k++) { const cx = k * 32 + 16; x.fillStyle = c; x.beginPath(); x.ellipse(cx, 6, 15, 54, 0, 0, Math.PI); x.fill(); x.fillStyle = b; x.beginPath(); x.ellipse(cx, 4, 10, 46, 0, 0, Math.PI); x.fill(); } x.fillStyle = b; x.fillRect(0, 0, w, 5); }, { repeat: 1 }),
};
export const coffer = () => canvas(256, 256, (x, w) => { x.fillStyle = '#e4dac4'; x.fillRect(0, 0, w, w); x.fillStyle = '#b48a3c'; x.fillRect(22, 22, w - 44, w - 44); x.fillStyle = '#d9cdb2'; x.fillRect(30, 30, w - 60, w - 60); x.fillStyle = '#8f3527'; x.fillRect(46, 46, w - 92, w - 92); x.fillStyle = '#24406e'; x.fillRect(56, 56, w - 112, w - 112); x.fillStyle = '#e3bd58'; x.translate(w / 2, w / 2); for (let i = 0; i < 8; i++) { x.rotate(TAU / 8); x.beginPath(); x.moveTo(-9, 0); x.lineTo(0, -52); x.lineTo(9, 0); x.fill(); } }, { repeat: 2 });
export const planks = () => canvas(256, 256, (x, w) => { x.fillStyle = '#6b4a30'; x.fillRect(0, 0, w, w); for (let i = 0; i < 4; i++) { x.fillStyle = ['#7a5638', '#6e4c31', '#805c3d', '#735034'][i]; x.fillRect(i * 64 + 2, 0, 60, w); } for (let k = 0; k < 2; k++) { x.fillStyle = '#4a3020'; x.fillRect(0, k * 128, w, 26); x.fillStyle = '#8a6545'; x.fillRect(0, k * 128 + 3, w, 6); } }, { repeat: 2 });

// Mural paintings for the Stoa Poikile, on whitened wooden panels.
export function mural(kind) {
  const W = 2048, H = 512, r = rng({ marathon: 4, amazon: 8, troy: 15 }[kind]);
  return canvas(W, H, x => {
    x.fillStyle = '#e8dcc0'; x.fillRect(0, 0, W, H);
    // Polygnotan space: figures at several levels on rolling ground lines, four earth colours.
    for (let j = 0; j < 5; j++) { x.fillStyle = ['#d9c49a', '#cfb585', '#c7a873', '#bf9b64', '#b48c55'][j]; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 40; i++) x.lineTo(i * W / 40, H * (0.32 + j * 0.15) + Math.sin(i * 0.7 + j * 2.1) * 13 + r() * 7); x.lineTo(W, H); x.fill(); x.strokeStyle = '#7b5a35'; x.lineWidth = 1.5; x.stroke(); }
    const lv = [0.5, 0.64, 0.8, 0.96];
    if (kind === 'marathon') {
      x.fillStyle = '#4f7079'; x.fillRect(1640, 0, 408, H); for (let i = 0; i < 16; i++) { x.strokeStyle = '#8fb0b0'; x.lineWidth = 2; x.beginPath(); x.moveTo(1650, 30 * i + 14); x.bezierCurveTo(1780, 30 * i, 1890, 30 * i + 26, 2048, 30 * i + 10); x.stroke(); }
      for (const [bx, by, s] of [[1790, 210, 1], [1880, 340, 1.15], [1760, 460, 1.2]]) { x.save(); x.translate(bx, by); x.scale(s, s); x.fillStyle = '#4a2f1d'; x.beginPath(); x.moveTo(-120, -28); x.quadraticCurveTo(-90, 26, 0, 26); x.quadraticCurveTo(110, 26, 130, -52); x.lineTo(112, -10); x.lineTo(-100, -8); x.fill(); x.fillStyle = '#e9ddc2'; x.beginPath(); x.moveTo(-50, -130); x.quadraticCurveTo(10, -80, -46, -18); x.lineTo(60, -18); x.quadraticCurveTo(96, -80, 58, -130); x.fill(); x.strokeStyle = '#4a2f1d'; x.lineWidth = 5; x.beginPath(); x.moveTo(4, -140); x.lineTo(4, -5); x.stroke(); x.restore(); }
      for (let i = 0; i < 34; i++) { const l = i % 4, X = 40 + r() * 760, S = 118 + l * 14; person(x, X, H * lv[l], S, { helmet: '#b98f42', shield: r.pick(['#b98f42', '#93392a', '#e8dcc0', '#33281f']), cloth: r.pick(['#e8dcc0', '#93392a', '#c7a873']), arms: [[1.9 + r() * 0.5, 1.6], [0.8, 1.4]], legs: [[0.6, 0.2], [-0.5, -0.7]], spear: 0.05 + r() * 0.2, lean: 0.14 }); }
      for (let i = 0; i < 30; i++) { const l = i % 4, X = 800 + r() * 860, S = 112 + l * 13, run = X > 1200; person(x, X, H * lv[l], S, { face: run ? 1 : -1, skin: '#8d5a3c', cloth: r.pick(['#6a3f6d', '#c77f2e', '#4d6b57', '#93392a']), hem: '#d9b35a', long: r() > 0.7, hair: r.pick(['#c9a15a', '#33281f', '#d9b98a']), beard: 1, arms: [[1 + r(), 1.6], [0.5, 1.8]], legs: [[0.7, 0.1], [-0.6, -1.0]], lean: run ? 0.25 : -0.12, shield: r() > 0.7 ? '#a57b46' : 0 }); }
      person(x, 640, H * 0.72, 178, { helmet: '#e3bd58', crest: '#e8dcc0', shield: '#e3bd58', device: '#93392a', cloth: '#93392a', cape: '#93392a', arms: [[1.5, 1.6], [0.6, 1.2]], legs: [[0.6, 0.1], [-0.55, -0.7]], beard: 1, lean: 0.1 });
    } else if (kind === 'amazon') {
      for (let i = 0; i < 9; i++) { const l = i % 4, X = 130 + i * 215 + r() * 40, S = 128 + l * 12, f = i % 2 ? 1 : -1; person(x, X, H * lv[l] - S * 0.36, S * 0.95, { face: f, skin: '#ead3b4', cloth: r.pick(['#4f6d95', '#c77f2e', '#6a3f6d']), legs: [[0.8, 0.1], [0.8, 0.1]], arms: [[2.1, 1.7], [0.7, 1.5]], spear: 0.25, bun: 1, hem: '#d9b35a' }); horse(x, X, H * lv[l], S * 0.86, { face: f, col: r.pick(['#e6d8bf', '#7a4e33', '#33281f']), gait: r(), rear: r() * 0.35 }); }
      for (let i = 0; i < 15; i++) { const l = (i + 2) % 4, X = 60 + i * 134 + r() * 40, f = i % 3 ? -1 : 1; person(x, X, H * lv[l], 120 + l * 14, { face: f, helmet: '#b98f42', shield: r.pick(['#93392a', '#b98f42', '#33281f']), cape: r() > 0.5 ? '#93392a' : 0, arms: [[1.9, 1.5], [0.9, 1.5]], legs: [[0.6, 0.1], [-0.5, -0.8]], spear: 0.1 * f }); }
    } else {
      x.fillStyle = '#a58a5f'; for (const [a, b, w, h] of [[60, 40, 300, 190], [420, 20, 200, 210], [1500, 30, 420, 200]]) { x.fillRect(a, b, w, h); x.fillStyle = '#8a6f48'; for (let i = 0; i < w / 40; i++) x.fillRect(a + i * 40, b - 16, 24, 18); x.fillStyle = '#5d4630'; x.fillRect(a + w * 0.42, b + h - 90, 46, 90); x.fillStyle = '#a58a5f'; }
      for (let i = 0; i < 32; i++) { const l = i % 4, X = 50 + r() * (W - 100), w = r() > 0.45; person(x, X, H * lv[l], 124 + l * 14, w ? { face: r() > 0.5 ? 1 : -1, long: 1, cloth: r.pick(['#6a3f6d', '#4f6d95', '#c7a873', '#93392a', '#33281f']), skin: '#ead3b4', bun: 1, hem: '#d9b35a', arms: [[0.4 + r(), 1 + r() * 1.4], [0.2, 0.6 + r()]], legs: [[0.1, 0], [-0.1, -0.1]], lean: r() * 0.15 } : { face: r() > 0.5 ? 1 : -1, helmet: r() > 0.5 ? '#b98f42' : 0, beard: 1, shield: r() > 0.6 ? '#b98f42' : 0, cape: '#93392a', arms: [[0.5, 1.2], [0.2, 0.5]], legs: [[0.2, 0], [-0.2, -0.3]], spear: r() > 0.5 ? 1.4 : 0 }); }
    }
    x.strokeStyle = '#5b3520'; x.lineWidth = 14; x.strokeRect(0, 0, W, H); x.strokeStyle = '#d9b35a'; x.lineWidth = 3; x.strokeRect(12, 12, W - 24, H - 24);
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(90,60,30,.12)'); g.addColorStop(0.5, 'rgba(90,60,30,0)'); g.addColorStop(1, 'rgba(60,35,15,.16)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  });
}
// Vase wraps. style 'black' (black figures on clay) or 'red' (clay figures on black gloss).
export function vaseSkin(style, theme) {
  const B = '#17120f', C = '#c4683a', r = rng(theme.length * 7 + style.length);
  return canvas(1024, 512, (x, W, H) => {
    const bg = style === 'red' ? B : C, fg = style === 'red' ? C : B, ink = style === 'red' ? B : '#d98a5a'; x.fillStyle = bg; x.fillRect(0, 0, W, H); if (style === 'black') { x.fillStyle = B; x.fillRect(0, H * 0.86, W, H); x.fillRect(0, 0, W, H * 0.12); }
    const t = style === 'red' ? C : B; x.fillStyle = t; for (let i = 0; i < 64; i++) { x.beginPath(); x.moveTo(i * 16, H * 0.98); x.lineTo(i * 16 + 8, H * 0.88); x.lineTo(i * 16 + 16, H * 0.98); if (style === 'black') x.fillStyle = C; x.fill(); }
    x.strokeStyle = t; x.lineWidth = 3; for (let i = 0; i < 40; i++) { const X = i * 25.6; x.strokeRect(X + 3, H * 0.795, 18, 18); x.strokeRect(X + 9, H * 0.807, 7, 7); } x.fillStyle = t; for (let i = 0; i < 64; i++) { x.beginPath(); x.ellipse(i * 16 + 8, H * 0.17, 5, 14, 0, 0, TAU); x.fill(); }
    const o = { skin: fg, ink, hair: style === 'red' ? '#3a2015' : B, cloth: fg, fold: ink, wood: fg, rim: ink, device: ink }, y = H * 0.78, S = 268;
    if (theme === 'athena') { for (const k of [0, 512]) { person(x, k + 256, y, S, { ...o, skin: style === 'black' ? '#efe6d2' : fg, long: 1, helmet: fg, crest: '#8f3527', shield: '#8f3527', arms: [[2.2, 1.8], [0.9, 1.5]], legs: [[0.4, 0.1], [-0.35, -0.5]], spear: 0.08, hem: '#8f3527' }); x.fillStyle = fg; for (const d of [90, 420]) { x.fillRect(k + d - 7, y - 190, 14, 190); x.fillRect(k + d - 16, y - 200, 32, 10); x.beginPath(); x.ellipse(k + d, y - 222, 18, 22, 0, 0, TAU); x.fill(); } } }
    else if (theme === 'runners') for (let i = 0; i < 6; i++) person(x, 90 + i * 170, y, S * 0.95, { ...o, cloth: 0, legs: [[0.9, -0.1], [-0.7, -1.4]], arms: [[1.2, 2.0], [-0.9, 0.2]], lean: 0.12 });
    else if (theme === 'symposion') for (let i = 0; i < 4; i++) { const X = 60 + i * 256; x.fillStyle = fg; x.fillRect(X, y - 70, 200, 12); x.fillRect(X + 6, y - 58, 10, 58); x.fillRect(X + 184, y - 58, 10, 58); x.save(); x.translate(X + 90, y - 78); limb(x, -10, -34, 26, 84, -14, 18); person(x, 10, 50, S * 0.62, { ...o, cloth: fg, legs: [[1.5, 1.5], [1.5, 1.4]], arms: [[1.4, 2.2], [0.8, 1.6]], beard: i % 2, lean: -0.3 }); x.restore(); }
    else if (theme === 'women') for (let i = 0; i < 6; i++) person(x, 90 + i * 170, y, S * 0.95, { ...o, face: i % 2 ? 1 : -1, long: 1, bun: 1, arms: [[0.8, 1.7], [0.3, 0.9]], legs: [[0.1, 0], [-0.1, -0.1]] });
    else for (let i = 0; i < 4; i++) { horse(x, 150 + i * 256, y, 205, { col: fg, ink, mane: style === 'red' ? '#3a2015' : '#8f3527', gait: r() }); }
  }, { repeat: 1 });
}
export const pebble = () => canvas(1024, 1024, (x, W) => { x.fillStyle = '#2b3440'; x.fillRect(0, 0, W, W); const r = rng(5); const ring = (a, b, c) => { for (let i = 0; i < (b * b - a * a) / 55; i++) { const t = r() * TAU, q = Math.sqrt(a * a + r() * (b * b - a * a)); x.fillStyle = r.pick(c); x.beginPath(); x.ellipse(W / 2 + Math.cos(t) * q, W / 2 + Math.sin(t) * q, 5, 3.6, r() * 3, 0, TAU); x.fill(); } };
  for (let i = 0; i < 17000; i++) { x.fillStyle = r.pick(['#2f3947', '#39444f', '#242c36', '#424c55']); x.beginPath(); x.ellipse(r() * W, r() * W, 5, 3.6, r() * 3, 0, TAU); x.fill(); }
  const pale = ['#e6dcc4', '#d9cdb0', '#efe8d6']; ring(420, 440, pale); ring(290, 305, pale); ring(150, 160, ['#a5523a', '#b9674a']);
  for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; for (let i = 0; i < 90; i++) { const q = 312 + i * 1.15, b = a + Math.sin(i * 0.07) * 0.09; x.fillStyle = r.pick(pale); x.beginPath(); x.ellipse(W / 2 + Math.cos(b) * q, W / 2 + Math.sin(b) * q, 5, 3.4, r() * 3, 0, TAU); x.fill(); } }
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; for (let i = 0; i < 260; i++) { const t = r(), w = Math.sin(t * Math.PI) * 26 * (r() * 2 - 1), q = 165 + t * 118; x.fillStyle = r.pick(pale); x.beginPath(); x.ellipse(W / 2 + Math.cos(a) * q - Math.sin(a) * w, W / 2 + Math.sin(a) * q + Math.cos(a) * w, 5, 3.4, r() * 3, 0, TAU); x.fill(); } }
  for (let i = 0; i < 1500; i++) { const a = r() * TAU, q = 60 * Math.sqrt(r()) * (1 + 0.8 * Math.cos(a * 8)); x.fillStyle = r.pick(pale); x.beginPath(); x.ellipse(W / 2 + Math.cos(a) * q, W / 2 + Math.sin(a) * q, 5, 3.4, r() * 3, 0, TAU); x.fill(); } });
export function inscription(lines, o = {}) { return canvas(512, o.h || 768, (x, W, H) => { x.fillStyle = o.bg || '#e8e0d0'; x.fillRect(0, 0, W, H); const r = rng(9); for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(120,100,80,${r() * 0.06})`; x.fillRect(r() * W, r() * H, 30 * r(), 2); } x.fillStyle = o.ink || '#9c3323'; const n = Math.max(...lines.map(l => l.length)), s = (W - 60) / n; x.font = `600 ${s * 1.12}px "GFS Neohellenic","Times New Roman",serif`; x.textAlign = 'center'; lines.forEach((l, j) => [...l].forEach((c, i) => x.fillText(c, 30 + s * (i + 0.5), 60 + s * 1.3 * j))); }); }
