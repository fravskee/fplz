// The ground of Athens. Hills, terraces and roads stand at their surveyed positions,
// with heights measured from the Agora square (about 55 m above the sea).
import { THREE, clamp, lerp, smooth, noise, fbm, rng, TAU, hash2 } from './util.js';

export const X0 = -520, Z0 = -520, STEP = 2.5, N = 480;
const BASE = [
  [0, 0, 0], [-15, -150, -4], [-200, -260, -7], [-350, -380, -11], [150, -150, -1], [350, -300, 2], [0, 125, 7], [95, 165, 16], [120, 230, 29], [130, 300, 46],
  [-120, 350, 33], [-110, 150, 12], [-200, 60, 6], [-260, -80, 0], [-450, 100, 6], [340, 220, 38], [520, 300, 44], [230, 120, 14], [422, 545, 34], [330, 560, 27], [100, 480, 46],
  [0, 620, 30], [560, 600, 22], [-330, 520, 30], [-460, 380, 24], [-480, -480, -14], [450, 0, 14], [650, 100, 26], [250, -480, -2], [50, 400, 46],
];
export const ACRO = [[162, 374], [164, 394], [180, 400], [238, 434], [330, 446], [428, 430], [448, 402], [442, 354], [405, 322], [345, 292], [300, 291], [250, 306], [206, 322], [190, 336], [176, 340]];

function sdPoly(P, x, z) {
  let d = 1e9, inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ax = P[j][0], az = P[j][1], bx = P[i][0], bz = P[i][1], ex = bx - ax, ez = bz - az, wx = x - ax, wz = z - az;
    const t = clamp((wx * ex + wz * ez) / (ex * ex + ez * ez)); d = Math.min(d, Math.hypot(wx - ex * t, wz - ez * t));
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside ? -d : d;
}
export const acroDist = (x, z) => sdPoly(ACRO, x, z);

export const ROADS = {
  panathenaic: { w: 9, p: [[-352, -372], [-280, -318], [-205, -262], [-130, -200], [-62, -142], [-28, -112], [8, -72], [42, -8], [68, 62], [84, 118], [98, 170], [112, 225], [122, 280], [116, 325], [98, 352], [92, 364]] },
  west: { w: 5, p: [[-58, -138], [-62, -90], [-60, -30], [-64, 20], [-72, 62], [-86, 110], [-104, 170], [-126, 240], [-140, 300], [-150, 350]] },
  south: { w: 5, p: [[-72, 104], [-30, 104], [30, 104], [80, 106]] },
  pnyx: { w: 5, p: [[-126, 240], [-180, 290], [-232, 322], [-276, 338], [-304, 340]] },
  areo: { w: 4, p: [[122, 280], [100, 302], [82, 312]] },
  peripatos: { w: 4, p: [[92, 364], [82, 396], [100, 430], [150, 455], [220, 480], [300, 505], [360, 522], [400, 536], [446, 538], [500, 545]] },
  piraeus: { w: 5, p: [[-150, 350], [-120, 350], [-40, 372], [40, 372], [92, 364]] },
  kolonos: { w: 4, p: [[-62, -58], [-84, -58], [-104, -60]] },
  north: { w: 4, p: [[-28, -112], [30, -128], [110, -140], [200, -170]] },
  potters: { w: 4, p: [[-130, -200], [-150, -160], [-176, -110], [-190, -50], [-186, 20], [-150, 90], [-104, 170]] },
  east: { w: 4, p: [[42, -8], [110, -20], [190, -10], [280, 20]] },
  melite: { w: 3.5, p: [[-186, 20], [-240, 60], [-290, 130], [-276, 210], [-232, 322]] },
};
function segDist(p, x, z) {
  let d = 1e9;
  for (let i = 1; i < p.length; i++) {
    const ax = p[i - 1][0], az = p[i - 1][1], ex = p[i][0] - ax, ez = p[i][1] - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez));
    d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t));
  }
  return d;
}
export function roadDist(x, z) { let d = 1e9; for (const k in ROADS) d = Math.min(d, segDist(ROADS[k].p, x, z) - ROADS[k].w / 2); return d; }

// Levelled building sites: x, z, rotation, half sizes, height, blend width.
export const PADS = [
  [4, -14, 0, 74, 110, 0, 26, 0.7],
  [-134, -62, -0.24, 30, 22, 12.6, 20], [-86, -46, 0, 21, 62, 2.2, 6, 0.12],
  [-66, -108, 0, 8, 14, -1.0, 8], [-14, -152, 0.06, 24, 12, -3.2, 10], [-10, 132, 0, 46, 10, 7.2, 10], [-62, 126, 0, 18, 16, 6.8, 9], [60, 130, 0, 12, 8, 8.2, 8],
  [-76, 62, 0, 9, 9, 2.6, 7], [-148, -196, 0.5, 13, 11, -4.6, 8], [-92, 150, 0, 15, 14, 11, 8], [-352, -372, 0.8, 24, 30, -10.4, 14],
  [328, 384, 0.226, 42, 23, 99.0, 9], [311, 321, 0.1, 15, 12, 97.4, 6], [201, 356, 0.226, 17, 15, 90.0, 7], [167, 382, 0.1, 5.5, 6.5, 90.0, 2.5], [240, 346, 0.2, 9, 9, 92.6, 8], [356, 326, 0.1, 9, 7, 98.6, 8],
  [522, 500, 0.1, 34, 34, 38, 12], [-319, 350, 0, 26, 8, 47, 9],
];

const GRADES = [[[120, 250, 34], [122, 280, 42.4], [118, 310, 48.6], [114, 328, 53.6], [103, 345, 59.6], [98, 352, 61.6], [90, 366, 60.2]], [[96, 424, 49], [84, 396, 55], [86, 376, 59.6], [90, 366, 60.2]], [[30, 372, 47], [62, 368, 54], [90, 366, 60.2]]];
const YARDS = [[-92, 150, 0, 12, 11], [-76, 62, 0, 9, 8], [-148, -196, 0.5, 14, 13], [-62, 126, 0, 18, 16], [-160, -86, 0.3, 7, 5], [-14, -146, 0, 26, 12]];
export function raw(x, z) {
  let sw = 0, sh = 0;
  for (const [bx, bz, h] of BASE) { const d2 = (x - bx) ** 2 + (z - bz) ** 2 + 900, w = 1 / (d2 * d2); sw += w; sh += w * h; }
  let h = sh / sw;
  const far = smooth(620, 1500, Math.hypot(x - 60, z - 60)); h = lerp(h, 6, far);
  const hill = (cx, cz, rx, rz, a, top, rough = 0) => {
    const c = Math.cos(a), s = Math.sin(a), dx = x - cx, dz = z - cz, u = (dx * c + dz * s) / rx, v = (-dx * s + dz * c) / rz, d = Math.hypot(u, v);
    if (d < 1) { const f = 1 - smooth(0.18, 1, d + (rough ? (fbm(x * 0.06, z * 0.06, 3) - 0.5) * rough : 0)); h = lerp(h, Math.max(h, top), f); }
  };
  hill(53, 306, 74, 44, 0.25, 58, 0.35);           // Areopagus
  hill(-345, 408, 190, 170, 0.3, 58);               // Pnyx
  hill(-325, 205, 120, 95, 0, 44, 0.05);            // Hill of the Nymphs
  hill(-141, 863, 330, 260, 0.6, 92, 0.15);         // Mouseion
  h += (fbm(x * 0.02, z * 0.02, 3) - 0.5) * 3;
  // Assembly slope on the Pnyx, rising away from the speaker's platform.
  { const dx = Math.abs(x + 319), dz = z - 352; if (dz > -4 && dz < 72 && dx < 66) { const w = (1 - smooth(42, 66, dx)) * (1 - smooth(50, 72, dz)); h = lerp(h, 47 + Math.max(0, dz) * 0.17, w); } }
  // Acropolis.
  const d = sdPoly(ACRO, x, z) + (fbm(x * 0.09, z * 0.09, 3) - 0.5) * 3;
  if (d < 85) {
    const top = lerp(lerp(88.6, 92, smooth(180, 225, x)), 99, smooth(225, 292, x)) - 2.2 * smooth(345, 318, z) * smooth(270, 300, x);
    const f = d < 0 ? 1 : 1 - 0.52 * smooth(0, 7, d) - 0.34 * smooth(6, 34, d) - 0.14 * smooth(25, 85, d);
    const crag = d > 0 && d < 40 ? (fbm(x * 0.12, z * 0.12, 4) - 0.5) * 9 * smooth(0, 5, d) * (1 - smooth(22, 40, d)) : 0;
    h = Math.max(h, lerp(h, top, f) + crag);
  }
  // Theatre of Dionysus: hollow in the south slope.
  { const dx = x - 422, dz = z - 514, r = Math.hypot(dx, dz), n = -dz / (r || 1), w = smooth(-0.22, 0.08, n) * (1 - smooth(46, 58, r)); if (r < 58) h = lerp(h, 36 + Math.max(0, r - 13) * 0.42, w); if (r < 34) h = lerp(h, 36, (1 - smooth(20, 34, r)) * (1 - smooth(-0.1, 0.1, n))); if (r < 14) h = 36; }
  // The streets that meet at the foot of the ramp climb to it on an even grade.
  if (x > 20 && x < 150 && z > 240 && z < 450) for (const G of GRADES) {
    let bd = 1e9, by = 0; for (let i = 1; i < G.length; i++) { const [ax, az, ay] = G[i - 1], [bx, bz, b] = G[i], ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)), D = Math.hypot(x - ax - ex * t, z - az - ez * t); if (D < bd) { bd = D; by = ay + (b - ay) * t; } }
    const e = Math.min(Math.hypot(x - G[0][0], z - G[0][1]), 26) / 26; if (bd < 17) h = lerp(h, by, (1 - smooth(4.5, 17, bd)) * smooth(0, 1, e));
  }
  // Ramp up to the Propylaia.
  { const ax = 88, az = 366, bx = 176, bz = 359, ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez), t = ((x - ax) * ex + (z - az) * ez) / (L * L), side = Math.abs(((x - ax) * ez - (z - az) * ex) / L);
    if (t > -0.25 && t < 1.05) { const w = (1 - smooth(9.5, 17, side)) * smooth(-0.25, 0.02, t); h = lerp(h, lerp(60, 88.4, clamp(t)), w); } }
  for (const [px, pz, a, hx, hz, y, fall, soft] of PADS) {
    const dx = x - px, dz = z - pz, c = Math.cos(a), s = Math.sin(a), u = Math.abs(dx * c - dz * s) - hx, v = Math.abs(dx * s + dz * c) - hz, q = Math.hypot(Math.max(u, 0), Math.max(v, 0));
    if (q < fall) { const w = 1 - smooth(0, fall, q); h = lerp(h, soft ? y + (h - y) * soft : y, w); }
  }
  return h;
}

const W = N + 1, H = new Float32Array(W * W), S = new Uint8Array(W * W * 4);
let ready = false;
export function height(x, z) {
  const fx = (x - X0) / STEP, fz = (z - Z0) / STEP;
  if (!ready || fx < 0 || fz < 0 || fx >= N || fz >= N) return raw(x, z);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * W + i, a = H[k], b = H[k + 1], c = H[k + W], d = H[k + W + 1];
  return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
export const slope = (x, z, e = 2) => Math.hypot(height(x + e, z) - height(x - e, z), height(x, z + e) - height(x, z - e)) / (2 * e);

export async function initTerrain(step) {
  for (let j = 0, k = 0; j < W; j++) { for (let i = 0; i < W; i++, k++) H[k] = raw(X0 + i * STEP, Z0 + j * STEP); if (j % 60 === 0) await step(j / W); }
  // Ease the ground under the roads so walks are gentle.
  for (let pass = 0; pass < 3; pass++) {
    const T = H.slice();
    for (let j = 2; j < N - 2; j++) for (let i = 2; i < N - 2; i++) {
      const x = X0 + i * STEP, z = Z0 + j * STEP; if (x > 96 && x < 210 && z > 330 && z < 400) continue;
      if (roadDist(x, z) < 3) { const k = j * W + i; H[k] = (T[k] * 2 + T[k - 2] + T[k + 2] + T[k - 2 * W] + T[k + 2 * W] + T[k - 1] + T[k + 1] + T[k - W] + T[k + W]) / 10; }
    }
  }
  ready = true;
  for (let j = 0, k = 0; j < W; j++) for (let i = 0; i < W; i++, k++) {
    const x = X0 + i * STEP, z = Z0 + j * STEP, n = fbm(x * 0.05, z * 0.05, 3), s = slope(x, z), ad = sdPoly(ACRO, x, z);
    let path = 1 - smooth(-0.5, 2.8, roadDist(x, z) + (n - 0.5) * 4);
    const ax = Math.abs(x - 4), az = Math.abs(z + 8);
    path = Math.max(path, (1 - smooth(66, 84, ax + n * 16 - 8)) * (1 - smooth(116, 138, az + n * 16 - 8)));
    if (Math.hypot(x - 422, z - 514) < 16) path = 1;
    for (const [px, pz, a, hx, hz] of YARDS) { const dx = x - px, dz = z - pz, c = Math.cos(a), q = Math.sin(a); if (Math.abs(dx * c - dz * q) < hx && Math.abs(dx * q + dz * c) < hz) path = 1; }
    if (x > 84 && x < 184 && Math.abs(z - 366 + (x - 88) * 0.08) < 10) path = Math.max(path, 0.9);
    if (Math.abs(x + 319) < 48 && z > 346 && z < 402) path = Math.max(path, 0.75);
    let rock = smooth(0.62, 1.05, s + (n - 0.5) * 0.3);
    if (ad < 45) rock = Math.max(rock, ad < 0 ? 0.62 + n * 0.5 : smooth(45, 8, ad) * 0.7 + (n - 0.5));
    if (ad < -2) path = Math.max(path, smooth(0.42, 0.62, n) * 0.8);
    rock = Math.max(rock, (1 - smooth(18, 46, Math.hypot((x - 53) * 0.62, z - 306))) * 0.95 * smooth(0.25, 0.5, n));
    S[k * 4] = clamp(path) * 255; S[k * 4 + 1] = clamp(rock) * (1 - path * 0.7) * 255; S[k * 4 + 2] = n * 255;
    S[k * 4 + 3] = 255 * clamp(roadDist(x, z) / 12 + 0.1);
  }
}

export function heightTextures() {
  const h = new THREE.DataTexture(H, W, W, THREE.RedFormat, THREE.FloatType); h.needsUpdate = true;
  const s = new THREE.DataTexture(S, W, W, THREE.RGBAFormat); s.minFilter = s.magFilter = THREE.LinearFilter; s.needsUpdate = true;
  return { h, s };
}

export function buildTerrain(scene, patch, T) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 1 });
  const tx = { tG: { value: T.grass.map }, tGn: { value: T.grass.normalMap }, tD: { value: T.dirt.map }, tDn: { value: T.dirt.normalMap }, tR: { value: T.rock.map }, tRn: { value: T.rock.normalMap } };
  patch(mat, {
    key: 'terrain', uniforms: tx, vhead: 'attribute vec3 aS; varying vec3 vS; varying vec3 vGN;', vert: 'vS=aS; vGN=normal;',
    fhead: `varying vec3 vS; varying vec3 vGN; uniform sampler2D tG,tGn,tD,tDn,tR,tRn; vec3 tNrm;
      vec3 duo(sampler2D t, vec2 p, float s){ return mix(texture2D(t,p/s).rgb,texture2D(t,p.yx/(s*4.7)).rgb,.45); }
      vec3 tri(sampler2D t, vec3 p, vec3 w, float s){ return texture2D(t,p.zy/s).rgb*w.x+texture2D(t,p.xz/s).rgb*w.y+texture2D(t,p.xy/s).rgb*w.z; }`,
    edit: sh => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
        vec3 gn=normalize(vGN), tw=pow(abs(gn),vec3(4.)); tw/=tw.x+tw.y+tw.z; vec2 p=vWPos.xz;
        vec3 g=duo(tG,p,3.1), d=duo(tD,p,3.7), r=mix(tri(tR,vWPos,tw,7.),tri(tR,vWPos,tw,31.),.4);
        float wv=texture2D(tR,p/43.).g, wd=smoothstep(.35,.65,vS.x+(d.r-.42)*.7), wr=smoothstep(.3,.7,vS.y+(r.g-.22)*.9);
        float m1=texture2D(tG,p/57.).g, m2=texture2D(tG,p.yx/23.).g, m3=texture2D(tR,p.yx/131.).g; float pt=smoothstep(.0,.16,(m1-.30)+(m2-.30)*.9+(m3-.25)*.8+(g.g-.3)*.25-.03); wd*=1.-.62*pt*smoothstep(1.02,.86,wr+vS.x*.0+.9*step(vS.x,.2));
        g=mix(g,vec3(dot(g,vec3(.4,.5,.1))),.22)*mix(vec3(.92,.95,.74),vec3(1.5,1.24,.9),smoothstep(.35,.62,vS.z+(wv-.25)*.5));
        d*=vec3(1.12,1.02,.9)*mix(vec3(.74,.72,.72),vec3(1.1),smoothstep(.12,.42,m3+(m2-.3)*.6)); r*=mix(vec3(1.05,1.02,.98),vec3(1.16,1.03,.88),vS.z)*1.45;
        vec3 al=mix(mix(g,d,wd),r,wr); al*=.86+wv*.5;
        diffuseColor.rgb*=al;
        vec3 ng=texture2D(tGn,p/3.1).xyz*2.-1., nd=texture2D(tDn,p/3.7).xyz*2.-1., nr=tri(tRn,vWPos,tw,7.)*2.-1.;
        vec2 nn=mix(mix(ng.xy,nd.xy*.8,wd),nr.xy*1.5,wr); tNrm=normalize(gn+vec3(nn.x,0.,nn.y)*.75);`)
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(tNrm,0.)).xyz);');
    },
  });
  const C = 60;
  for (let cj = 0; cj < N / C; cj++) for (let ci = 0; ci < N / C; ci++) {
    const g = new THREE.BufferGeometry(), P = [], Nn = [], A = [], I = [];
    for (let j = 0; j <= C; j++) for (let i = 0; i <= C; i++) {
      const gi = ci * C + i, gj = cj * C + j, k = gj * W + gi, l = H[k - (gi > 0 ? 1 : 0)], r = H[k + (gi < N ? 1 : 0)], u = H[k - (gj > 0 ? W : 0)], d = H[k + (gj < N ? W : 0)];
      P.push(X0 + gi * STEP, H[k], Z0 + gj * STEP); const nx = l - r, nz = u - d, L = Math.hypot(nx, 2 * STEP, nz); Nn.push(nx / L, 2 * STEP / L, nz / L);
      A.push(S[k * 4] / 255, S[k * 4 + 1] / 255, S[k * 4 + 2] / 255);
      if (i < C && j < C) { const a = j * (C + 1) + i, b = a + 1, c = a + C + 1, e = c + 1; I.push(a, c, b, b, c, e); }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I);
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  // Attica beyond the walls: plain, mountains and the Saronic Gulf.
  const mount = (x, z) => {
    let h = lerp(raw(x, z), 0, smooth(900, 2600, Math.hypot(x, z)));
    const R = Math.hypot(x, z), n = fbm(x * 0.0007 + 5, z * 0.0007, 6), rg = 1 - Math.abs(fbm(x * 0.0004, z * 0.0004 + 9, 5) * 2 - 1);
    const ridge = (cx, cz, rx, rz, a, top) => { const c = Math.cos(a), s = Math.sin(a), dx = x - cx, dz = z - cz, d = Math.hypot((dx * c + dz * s) / rx, (-dx * s + dz * c) / rz); const f = 1 - smooth(0, 1, d + (n - 0.5) * 0.5); h = Math.max(h, top * f * (0.62 + 0.5 * rg)); };
    ridge(1766, -778, 640, 520, 0.4, 260); ridge(7800, 2600, 7000, 2500, 1.35, 1150); ridge(10500, -9000, 6500, 3200, -0.5, 1250); ridge(-2500, -14500, 9000, 3600, 0.1, 1600); ridge(-7600, -3000, 5200, 1500, 1.9, 620);
    const sw = smooth(2500, 5200, (-x * 0.5 + z * 0.87)); h = lerp(h, -75, sw * (1 - smooth(1400, 3600, x - z * 0.25)) * (1 - smooth(-3000, -5000, z)));
    ridge(-11500, 6500, 3600, 1700, 0.5, 420); ridge(-3500, 15000, 3800, 2600, 0.2, 620);
    h += (n - 0.5) * 26 * smooth(900, 3000, R);
    return h;
  };
  const g = new THREE.BufferGeometry(), P = [], A = [], I = [], RR = 72, SS = 220;
  for (let j = 0; j <= RR; j++) { const r = 520 * Math.pow(34, j / RR); for (let i = 0; i <= SS; i++) {
    const a = i / SS * TAU, x = 80 + Math.cos(a) * r, z = 80 + Math.sin(a) * r, inn = x > X0 && x < X0 + N * STEP && z > Z0 && z < Z0 + N * STEP;
    const h = mount(x, z); P.push(x, h - (inn ? 7 : 0.05), z); const nn = fbm(x * 0.002, z * 0.002, 4); A.push(0, smooth(140, 500, h) * 0.75, nn);
    if (j < RR && i < SS) { const k = j * (SS + 1) + i; I.push(k, k + 1, k + SS + 1, k + 1, k + SS + 2, k + SS + 1); } } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I); g.computeVertexNormals();
  const far = new THREE.Mesh(g, mat); far.receiveShadow = true; scene.add(far);
  const sea = new THREE.Mesh(new THREE.CircleGeometry(21000, 64), patch(new THREE.MeshStandardMaterial({ color: '#1d5570', roughness: 0.28, metalness: 0 }), {
    key: 'sea', edit: sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(sin(vWPos.x*.021+uTime*.3)*.02+sin(vWPos.z*.05)*.02,1.,cos(vWPos.z*.018+vWPos.x*.01)*.03,0.)).xyz);'); },
  }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -52; scene.add(sea);
}
