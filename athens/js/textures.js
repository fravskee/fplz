// Every surface texture is generated at load, so the game ships no image files.
import { THREE, noise, fbm, hash2, clamp, lerp, smooth, rng, TAU } from './util.js';

const srgb = v => clamp(v, 0, 1) * 255;
// fn(u,v) -> [height, r, g, b, roughness]; colours are sRGB 0..1.
export function surface(size, strength, fn) {
  const H = new Float32Array(size * size), A = new Uint8Array(size * size * 4), R = new Uint8Array(size * size * 4), N = new Uint8Array(size * size * 4);
  for (let y = 0, k = 0; y < size; y++) for (let x = 0; x < size; x++, k++) {
    const o = fn(x / size, y / size);
    H[k] = o[0]; A[k * 4] = srgb(o[1]); A[k * 4 + 1] = srgb(o[2]); A[k * 4 + 2] = srgb(o[3]); A[k * 4 + 3] = 255;
    R[k * 4] = 255; R[k * 4 + 1] = srgb(o[4]); R[k * 4 + 2] = 0; R[k * 4 + 3] = 255;
  }
  for (let y = 0, k = 0; y < size; y++) for (let x = 0; x < size; x++, k++) {
    const xm = (x + size - 1) % size, xp = (x + 1) % size, ym = (y + size - 1) % size, yp = (y + 1) % size;
    const dx = (H[y * size + xm] - H[y * size + xp]) * strength, dy = (H[ym * size + x] - H[yp * size + x]) * strength;
    const l = 1 / Math.hypot(dx, dy, 1);
    N[k * 4] = (dx * l * 0.5 + 0.5) * 255; N[k * 4 + 1] = (dy * l * 0.5 + 0.5) * 255; N[k * 4 + 2] = (l * 0.5 + 0.5) * 255; N[k * 4 + 3] = 255;
  }
  const mk = (d, cs) => {
    const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8; if (cs) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  return { map: mk(A, true), normalMap: mk(N), roughnessMap: mk(R) };
}

function blocks(u, v, cols, rows, gap) {
  const r = Math.floor(v * rows), fv = v * rows - r, uu = u * cols + (r % 2) * 0.5, c = Math.floor(uu), fu = uu - c;
  const e = Math.min(fu * (rows / cols) * 2, (1 - fu) * (rows / cols) * 2, fv, 1 - fv);
  return [smooth(0, gap, e), hash2((c % cols + cols) % cols, r)];
}

export const TEX = {
  marble: () => surface(512, 1.6, (u, v) => {
    const n = fbm(u * 6, v * 6, 5, 6), w = Math.abs(fbm(u * 4 + n * 1.2, v * 4, 4, 4) - 0.5) * 2, f = noise(u * 128, v * 128, 128);
    const vein = Math.pow(1 - w, 9) * 0.045, k = 0.93 + n * 0.07 - vein;
    return [n * 0.3 + f * 0.08, k, k * 0.985 - vein * 0.1, k * 0.945 - n * 0.02, 0.5 + n * 0.2];
  }),
  ashlar: () => surface(512, 2.2, (u, v) => {
    const [e, id] = blocks(u, v, 3, 6, 0.03), n = fbm(u * 8, v * 8, 4, 8), f = noise(u * 128, v * 128, 128);
    const k = (0.9 + id * 0.06 + n * 0.05) * lerp(0.72, 1, e);
    return [e * 0.9 + n * 0.25 + f * 0.08, k, k * 0.985, k * 0.94, 0.6 + n * 0.2];
  }),
  poros: () => surface(512, 3, (u, v) => {
    const [e, id] = blocks(u, v, 3, 5, 0.05), n = fbm(u * 10, v * 10, 5, 10), pit = smooth(0.62, 0.8, fbm(u * 90, v * 90, 2, 90));
    const k = (0.74 + id * 0.14 + n * 0.14) * lerp(0.6, 1, e) - pit * 0.07;
    return [e * 0.8 + n * 0.6 - pit * 0.18, k, k * 0.93, k * 0.8, 0.9];
  }),
  rubble: () => surface(512, 4, (u, v) => {
    let d1 = 9, d2 = 9, id = 0; const G = 9, x = u * G, y = v * G;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const cx = Math.floor(x) + i, cy = Math.floor(y) + j, wx = (cx + G) % G, wy = (cy + G) % G;
      const px = cx + 0.15 + hash2(wx, wy) * 0.7, py = cy + 0.15 + hash2(wx + 31, wy + 17) * 0.7, d = Math.hypot(x - px, (y - py) * 1.25);
      if (d < d1) { d2 = d1; d1 = d; id = hash2(wx + 7, wy + 3); } else if (d < d2) d2 = d;
    }
    const e = smooth(0.02, 0.16, d2 - d1), n = fbm(u * 16, v * 16, 4, 16), k = lerp(0.42, 0.62 + id * 0.2 + n * 0.12, e);
    return [e + n * 0.3, k, k * 0.93, k * 0.82, 0.95];
  }),
  plaster: () => surface(512, 1.8, (u, v) => {
    const n = fbm(u * 5, v * 5, 5, 5), f = fbm(u * 40, v * 40, 3, 40), s = smooth(0.62, 0.75, fbm(u * 3 + 5, v * 3, 5, 3));
    const k = 0.9 + n * 0.1 - s * 0.1;
    return [n * 0.8 + f * 0.35, k, k * 0.965, k * 0.9, 0.95];
  }),
  // Corinthian roof tiles: broad pan tiles with cover tiles over the joints.
  tile: () => surface(512, 5, (u, v) => {
    const c = u * 3, fc = c - Math.floor(c), row = Math.floor(v * 3), fv = v * 3 - row;
    const cover = smooth(0.17, 0.12, Math.abs(fc - 0.5)), id = hash2(Math.floor(c) + (cover > 0.5 ? 9 : 0), row), n = fbm(u * 12, v * 12, 4, 12);
    const lip = smooth(0, 0.08, fv), k = (0.78 + id * 0.18 + n * 0.12) * lerp(0.55, 1, lip) * lerp(0.86, 1, smooth(0.0, 0.05, Math.abs(Math.abs(fc - 0.5) - 0.15)));
    return [cover * 0.9 - fv * 0.45 + n * 0.12, k, k, k, 0.85];
  }),
  wood: () => surface(256, 2.5, (u, v) => {
    const p = Math.floor(v * 4), fv = v * 4 - p, e = smooth(0, 0.06, Math.min(fv, 1 - fv)), g = fbm(u * 4 + p * 7, v * 48, 4, 0), id = hash2(p, 5);
    const uu = u * TAU, gg = noise(Math.cos(uu) * 2 + p * 9, v * 64 + Math.sin(uu) * 2), k = (0.74 + id * 0.14 + g * 0.08 + gg * 0.16) * lerp(0.5, 1, e);
    return [e + gg * 0.35, k, k * 0.93, k * 0.84, 0.75];
  }),
  cloth: () => surface(256, 1.2, (u, v) => {
    const a = Math.sin(u * TAU * 48) * 0.5 + 0.5, b = Math.sin(v * TAU * 48) * 0.5 + 0.5, n = fbm(u * 6, v * 6, 4, 6), k = 0.88 + (a + b) * 0.03 + n * 0.08;
    return [(a + b) * 0.25 + n * 0.2, k, k, k, 0.95];
  }),
  metal: () => surface(256, 0.5, (u, v) => { const n = fbm(u * 8, v * 8, 5, 8); return [n, 0.85 + n * 0.15, 0.85 + n * 0.15, 0.85 + n * 0.15, 0.25 + n * 0.3]; }),
  dirt: () => surface(512, 1.5, (u, v) => {
    const n = fbm(u * 5, v * 5, 5, 5), f = fbm(u * 64, v * 64, 3, 64), x = u * 40, y = v * 40, cx = Math.floor(x), cy = Math.floor(y), id = hash2(cx, cy);
    const d = Math.hypot(x - cx - 0.3 - id * 0.4, y - cy - 0.3 - hash2(cy, cx) * 0.4), peb = id > 0.86 ? smooth(0.08 + (id - 0.86) * 1.2, 0.02, d) : 0, k = 0.62 + n * 0.2 + f * 0.1 + peb * 0.14;
    return [n * 0.5 + f * 0.5 + peb * 0.35, k, k * 0.89, k * 0.73, 0.98];
  }),
  grass: () => surface(512, 3.5, (u, v) => {
    const n = fbm(u * 6, v * 6, 4, 6), f = fbm(u * 60, v * 60, 3, 60), b = noise(u * 160, v * 50, 0) * 0.4 + 0.6, k = 0.32 + f * 0.34 + n * 0.12, dry = smooth(0.5, 0.75, n);
    return [f + b * 0.3, k * lerp(0.86, 1.2, dry), k * lerp(0.98, 1.08, dry), k * 0.52, 1];
  }),
  rock: () => surface(512, 4.5, (u, v) => {
    const n = fbm(u * 4, v * 4, 6, 4), m = fbm(u * 14 + 3, v * 14, 5, 14), r = 1 - Math.abs(fbm(u * 5 + 3, v * 5, 6, 5) * 2 - 1), c = smooth(0.93, 1, r) * smooth(0.45, 0.7, m), k = 0.46 + n * 0.3 + m * 0.16 - c * 0.12, w = fbm(u * 3 + 9, v * 3, 3, 3);
    return [n * 1.3 + m * 0.9 - c * 0.35, k, k * lerp(0.975, 0.95, w), k * lerp(0.92, 0.84, w), 0.95];
  }),
};

export function canvas(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: !!o.read }); draw(x, w, h);
  if (o.raw) return c;
  const t = new THREE.CanvasTexture(c); t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8;
  if (o.repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = o.repeat === 2 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; }
  return t;
}

export function leaves(kind) {
  const R = rng({ olive: 3, plane: 8, cypress: 5, bush: 6 }[kind]);
  return canvas(256, 256, (x, w) => {
    x.clearRect(0, 0, w, w);
    const pal = { olive: ['#6f7d55', '#8c9a74', '#59683f', '#a3ae8d'], plane: ['#4f7a2c', '#6a9438', '#3d6322', '#85a94a'], cypress: ['#2c4526', '#3a5630', '#22381d', '#48643a'], bush: ['#5b7038', '#748a4a', '#465a2b', '#8d9a5c'] }[kind];
    const n = { olive: 210, plane: 95, cypress: 330, bush: 200 }[kind];
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, r = Math.sqrt(R()) * w * 0.44, px = w / 2 + Math.cos(a) * r, py = w / 2 + Math.sin(a) * r;
      x.save(); x.translate(px, py); x.rotate(R() * TAU); x.fillStyle = R.pick(pal); x.beginPath();
      if (kind === 'olive') x.ellipse(0, 0, 15, 3.6, 0, 0, TAU);
      else if (kind === 'plane') for (let k = 0; k < 5; k++) { const b = (k - 2) * 0.55; x.moveTo(0, 0); x.quadraticCurveTo(Math.cos(b - 0.3) * 13, Math.sin(b - 0.3) * 13, Math.cos(b) * 24, Math.sin(b) * 24); x.quadraticCurveTo(Math.cos(b + 0.3) * 13, Math.sin(b + 0.3) * 13, 0, 0); }
      else if (kind === 'cypress') x.ellipse(0, 0, 12, 2.6, 0, 0, TAU);
      else x.ellipse(0, 0, 9, 4.5, 0, 0, TAU);
      x.fill(); x.restore();
    }
  });
}
