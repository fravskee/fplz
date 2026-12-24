// The Athenians: named characters you can talk to, and townspeople going about their day.
import { THREE, rng, lerp, clamp, smooth, TAU, Builder } from './util.js';
import { buildFigure, makeBones, setPose, BONE } from './figure.js';
import { M } from './materials.js';
import { world } from './world.js';
import { height, ROADS } from './terrain.js';
import { vase } from './props.js';

const SKIN = ['#c79a78', '#b98863', '#d3a684', '#a87551', '#c08e6a'], HAIR = ['#2b1d15', '#3d281a', '#1c1512', '#5a3a22', '#4a2f1d'];
const CL = ['#efe6d3', '#e4d8bf', '#c99c58', '#a8462f', '#4a6a9c', '#7d5a8c', '#8a9a62', '#d9b98a', '#b87a5a', '#ddd0b5', '#6d7f8f'], BD = ['#8f3527', '#33548a', '#6a3f6d', '#c79a3c', '#4d6b4a'];
export const people = [], named = {};
const mk = f => { const b = new Builder(), g = new THREE.Group(); f(b); b.build(g); return g; };
const PROPS = {
  staff: () => mk(b => { b.cyl(M('wood'), 0, -1.05, 0, 0.016, 0.02, 1.5, 7, '#7a5030'); }),
  hydria: () => mk(b => { vase(b, 'hydria', 0, 0, 0, { style: 'black', theme: 'women', s: 0.8 }); }),
  scroll: () => mk(b => { b.push(0, 0, 0, 0, 0, Math.PI / 2); b.cyl(M('cloth'), 0, -0.13, 0, 0.028, 0.028, 0.26, 10, '#e0cb9a'); b.pop(); }),
  bow: () => mk(b => { const c = new THREE.CatmullRomCurve3([[0, -0.5, 0.1], [0, -0.3, 0.02], [0, -0.06, 0.1], [0, 0, 0.06], [0, 0.06, 0.1], [0, 0.3, 0.02], [0, 0.5, 0.1]].map(p => new THREE.Vector3(...p))); b.geo(M('wood'), new THREE.TubeGeometry(c, 24, 0.013, 6), '#6b4226'); b.box(M('cloth'), 0, -0.48, 0.1, 0.004, 0.97, 0.004, '#efe6d2'); }),
  lyre: () => mk(b => { b.lathe(M('wood'), 0, 0, 0, [[0.001, -0.05], [0.13, -0.03], [0.15, 0], [0.13, 0.035], [0.001, 0.045]], 18, '#a5703f'); for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[s * 0.1, 0, 0.06], [s * 0.2, 0, 0.2], [s * 0.17, 0, 0.36], [s * 0.12, 0, 0.46]].map(p => new THREE.Vector3(...p))); b.geo(M('wood'), new THREE.TubeGeometry(c, 12, 0.014, 6), '#e6d8bc'); } b.box(M('wood'), 0, -0.012, 0.42, 0.36, 0.024, 0.024, '#7a5030'); for (let i = 0; i < 7; i++) b.box(M('cloth'), -0.06 + i * 0.02, -0.03, 0.2, 0.002, 0.002, 0.44, '#f2ead8'); }),
  hammer: () => mk(b => { b.cyl(M('wood'), 0, -0.05, 0, 0.012, 0.012, 0.3, 6, '#7a5030'); b.box(M('bronze'), 0, 0.22, 0, 0.05, 0.06, 0.13, '#777068'); }),
  phiale: () => mk(b => { b.lathe(M('gold'), 0, 0, 0, [[0.02, 0], [0.08, 0.012], [0.105, 0.035], [0.1, 0.034], [0.02, 0.008]], 18, '#e8c680'); }),
  tablet: () => mk(b => { b.box(M('wood'), 0, 0, 0, 0.17, 0.015, 0.24, '#6b4226'); b.box(M('cloth'), 0, 0.015, 0, 0.14, 0.003, 0.2, '#b0553a'); }),
};
const IDLE = { stand: { shL: [0.02, 0, 0.1], elL: [-0.25, 0, 0], shR: [0.02, 0, -0.1], elR: [-0.2, 0, 0] }, drape: { shL: [-0.12, 0, 0.12], elL: [-1.35, 0, -0.1], shR: [0.03, 0, -0.1], elR: [-0.25, 0, 0] }, hold: { shL: [-0.35, 0, 0.1], elL: [-1.25, 0, -0.25], shR: [-0.35, 0, -0.1], elR: [-1.25, 0, 0.25] },
  sit: { y: -0.4, hipL: [-1.45, 0, 0.1], hipR: [-1.45, 0, -0.1], knL: [1.42, 0, 0], knR: [1.36, 0, 0], shL: [-0.35, 0, 0.12], elL: [-0.9, 0, -0.15], shR: [-0.3, 0, -0.12], elR: [-1.0, 0, 0.15] }, work: { spine: [0.3, 0, 0], shL: [-0.7, 0, 0.1], elL: [-0.7, 0, -0.2], shR: [-0.8, 0, -0.1], elR: [-0.9, 0, 0.2] }, carry: { shR: [-2.75, 0, -0.25], elR: [-0.55, 0, 0.3], shL: [0.02, 0, 0.1], elL: [-0.2, 0, 0] }, lyre: { shL: [-0.5, 0, 0.15], elL: [-1.5, 0, -0.3], shR: [-0.45, 0, -0.1], elR: [-1.35, 0, 0.45] } };

export class Person {
  constructor(scene, geo, x, z, o = {}) {
    this.o = o; this.x = x; this.z = z; this.ry = this.face = o.ry || 0; this.mode = o.mode || 'stand'; this.seed = Math.random() * 100; this.scale = o.scale || 1; this.talk = 0; this.look = 0; this.lookY = 0; this.phase = Math.random() * 6;
    this.y = o.y ?? world.ground(x, z, (o.near ?? height(x, z)) + 0.6); const B = this.B = makeBones(), m = this.mesh = new THREE.SkinnedMesh(geo, M('skin')); m.add(B[0]); m.bind(new THREE.Skeleton(B)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.noFar = true; m.position.set(x, this.y, z); m.scale.setScalar(this.scale); m.rotation.y = this.ry; scene.add(m);
    this.idle = IDLE[o.pose || (this.mode === 'sit' ? 'sit' : 'stand')]; if (o.prop) { const p = PROPS[o.prop](), bone = B[BONE[o.hand === 'L' ? 'elL' : o.hand === 'head' ? 'head' : 'elR']]; p.position.set(...(o.at || [0.0, -0.31, 0.02])); if (o.rot) p.rotation.set(...o.rot); bone.add(p); }
    if (o.route) { this.route = o.route; this.ri = o.start || 0; this.dir = 1; this.speed = o.speed || R0.range(0.95, 1.35); this.mode = 'walk'; } people.push(this);
  }
  update(t, dt, cam) {
    const dx = cam.x - this.x, dz = cam.z - this.z, d = Math.hypot(dx, dz), vis = d < (this.o.far || 150); if (this.mesh.visible !== vis) this.mesh.visible = vis; if (this.mode === 'walk') this.walk(dt, d); if (!vis) return;
    if (d > 70 && (this.skip = !this.skip)) return; const B = this.B, I = this.idle, s = this.seed, set = (k, q) => { const r = I[k] || Z; B[BONE[k]].rotation.set((r[0] || 0) + (q[0] || 0), (r[1] || 0) + (q[1] || 0), (r[2] || 0) + (q[2] || 0)); };
    const br = Math.sin(t * 1.4 + s) * 0.012, sw = Math.sin(t * 0.43 + s) * 0.02, tk = this.talk = lerp(this.talk, this.talking || (this.o.chat && Math.sin(t * 0.32 + s) > 0.1) ? 1 : 0, clamp(dt * 3)), hy = 0.95 + (I.y || 0);
    // Head follows the visitor when near.
    let want = 0, wy = 0; if ((d < 5.5 || this.talking) && this.mode !== 'walk') { want = Math.atan2(dx, dz) - this.mesh.rotation.y; want = Math.atan2(Math.sin(want), Math.cos(want)); if (Math.abs(want) > 1.9) want = 0; want = clamp(want, -1.1, 1.1); wy = clamp(Math.atan2(cam.y - (this.y + (I.y ? 1.2 : 1.6) * this.scale), Math.max(d, 0.6)), -0.5, 0.4); } else if (this.o.lookAt) want = this.o.lookAt; else want = Math.sin(t * 0.21 + s * 3) * 0.3; this.look = lerp(this.look, want, clamp(dt * 3)); this.lookY = lerp(this.lookY, wy, clamp(dt * 3));
    if (this.mode !== 'walk') { let tr = this.face; if (this.talking && this.mode !== 'sit' && this.mode !== 'work') tr = Math.atan2(dx, dz); let e = tr - this.mesh.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); this.mesh.rotation.y += e * clamp(dt * 2.4); }
    if (this.mode === 'walk' && this.moving) { const p = this.phase += dt * this.speed * 4.6 / this.scale, a = Math.sin(p), c = Math.cos(p); B[0].position.y = 0.945 + Math.abs(c) * 0.018; set('hips', [0, a * 0.05, 0]); set('spine', [0.04, -a * 0.07, 0]); set('head', [-0.03, this.look * 0.5, 0]); set('hipL', [-a * 0.42, 0, 0]); set('hipR', [a * 0.42, 0, 0]); set('knL', [Math.max(0, Math.sin(p + 1.9)) * 0.75 + 0.05, 0, 0]); set('knR', [Math.max(0, Math.sin(p + 1.9 + Math.PI)) * 0.75 + 0.05, 0, 0]); const carry = this.o.pose; set('shL', [carry === 'drape' ? 0 : a * 0.32, 0, 0]); set('elL', [carry === 'drape' ? 0 : -0.15, 0, 0]); set('shR', [carry === 'carry' ? 0 : -a * 0.32, 0, 0]); set('elR', [carry === 'carry' ? 0 : -0.15, 0, 0]); return; }
    B[0].position.y = hy + br * 0.3; set('hips', [0, 0, sw * 0.6]); set('spine', [br * 1.5 + tk * Math.sin(t * 1.9 + s) * 0.025, tk * Math.sin(t * 0.9 + s) * 0.07, -sw]); set('head', [-this.lookY + br + tk * Math.sin(t * 2.7 + s) * 0.05, this.look * 0.85, tk * Math.sin(t * 1.3 + s) * 0.05]); const g1 = tk * (0.5 + 0.5 * Math.sin(t * 1.7 + s)), g2 = tk * (0.5 + 0.5 * Math.sin(t * 1.1 + s * 2)), drape = I === IDLE.drape || I === IDLE.lyre;
    if (this.mode === 'work') { const h = Math.max(0, Math.sin(t * (this.o.rate || 3) + s)) ** 3 * (this.talking ? 0.1 : 1); set('shR', [-h * 0.5, 0, 0]); set('elR', [-h * 0.6, 0, 0]); set('shL', [Math.sin(t * 1.3) * 0.05, 0, 0]); set('elL', [0, 0, 0]); }
    else if (I === IDLE.carry) { set('shR', [br, 0, 0]); set('elR', [0, 0, 0]); set('shL', [br, 0, 0]); set('elL', [-g1 * 0.5, 0, 0]); }
    else if (I === IDLE.lyre) { const q = this.talking ? 0 : Math.sin(t * 5.2 + s) * 0.12; set('shR', [0, q, 0]); set('elR', [q * 0.8, 0, 0]); set('shL', [0, 0, 0]); set('elL', [0, 0, 0]); }
    else { set('shR', [-g1 * 0.55, 0, -g1 * 0.22 - br]); set('elR', [-g1 * 0.95 - g2 * 0.15, 0, 0]); set('shL', [drape ? 0 : -g2 * 0.32, 0, br]); set('elL', [drape ? 0 : -g2 * 0.6, 0, 0]); }
    set('hipL', [0, 0, -sw * 0.6]); set('hipR', [0, 0, -sw * 0.6]); set('knL', [0.02, 0, 0]); set('knR', [0.02, 0, 0]);
  }
  walk(dt, d) {
    this.moving = d > 1.7 && !this.talking; if (!this.moving) return; const T = this.route[this.ri], dx = T[0] - this.x, dz = T[1] - this.z, L = Math.hypot(dx, dz); if (L < 0.8) { this.ri += this.dir; if (this.ri >= this.route.length || this.ri < 0) { if (this.o.loop) this.ri = 0; else { this.dir *= -1; this.ri += 2 * this.dir; } } return; }
    const a = Math.atan2(dx, dz); let e = a - this.ry; e = Math.atan2(Math.sin(e), Math.cos(e)); this.ry += e * clamp(dt * 3); this.x += Math.sin(this.ry) * this.speed * dt; this.z += Math.cos(this.ry) * this.speed * dt; const y = world.ground(this.x, this.z, this.y + 0.5); this.y = lerp(this.y, y, clamp(dt * 9)); this.mesh.position.set(this.x, this.y, this.z); this.mesh.rotation.y = this.ry; this.face = this.ry;
  }
}
const Z = [0, 0, 0], R0 = rng(55);

const LOOK = {
  socrates: { skin: '#b98560', hair: '#9a9285', hairStyle: 'bald', beard: 1.05, belly: 0.9, barefoot: 1, dress: 'himation', himation: '#a8977a', hborder: '#8f7f62', face: { snub: 1, bulge: 1, wide: 0.09, age: 0.8, jaw: 0.1 } },
  plato: { skin: '#cfa07c', hair: '#4a2f1d', dress: 'chiton', cloth: '#f2ead8', border: '#33548a', face: { stubble: 0, brow: 0.5, wide: 0.05 } },
  alcibiades: { skin: '#cc9c78', hair: '#7a4e2c', hairStyle: 'long', beard: 0.35, dress: 'both', long: 1, cloth: '#f4ecda', border: '#6a2f6d', himation: '#7a2f63', hborder: '#e0b04c', face: { stubble: 0.1 } },
  aspasia: { female: 1, skin: '#d9ad8a', hair: '#3f2818', dress: 'wrapped', cloth: '#efdcb4', border: '#b0533a', himation: '#5a7a9c', hborder: '#e0b04c', fillet: '#e0b04c', face: { age: 0.25, iris: '#4a3a1c' } },
  sophocles: { skin: '#c4957a', hair: '#e2dcd0', beard: 1.2, dress: 'both', long: 1, cloth: '#efe6d3', himation: '#d9cba8', hborder: '#6a3f6d', wreath: 1, face: { age: 1, brow: 1.2 } },
  aristophanes: { skin: '#c48f6a', hair: '#38241a', hairStyle: 'bald', beard: 0.7, dress: 'himation', himation: '#b98a3c', hborder: '#8f3527', face: { nose: 1.1, wide: 0.04 } },
  alkamenes: { skin: '#b3805a', hair: '#6d5a48', beard: 0.8, dress: 'exomis', cloth: '#b5a184', belly: 0.2, face: { age: 0.6, brow: 1.2 } },
  simon: { skin: '#b07c58', hair: '#54402f', beard: 0.8, dress: 'exomis', cloth: '#8f7350', seated: 1, face: { age: 0.6, recede: 0.02 } },
  lysimache: { female: 1, skin: '#cfa484', hair: '#a89c8c', dress: 'peplos', cloth: '#f4eedf', border: '#b98a2c', veil: '#efe6d0', veilB: '#b98a2c', fillet: '#e0b04c', face: { age: 0.8 } },
  meton: { skin: '#bd8c68', hair: '#7d6c5a', beard: 1, dress: 'himation', himation: '#5d7288', hborder: '#d9cba8', face: { age: 0.6, nose: 1.15 } },
  meidias: { skin: '#a97350', hair: '#2f2018', beard: 0.6, dress: 'exomis', cloth: '#a07c5c', face: { jaw: 0.08 } },
  mason: { skin: '#a06c48', hair: '#b5aa9a', beard: 0.9, dress: 'exomis', cloth: '#c4b08a', face: { age: 1, brow: 1.3 } },
  myrtia: { female: 1, skin: '#bf8a64', hair: '#54402f', dress: 'peplos', cloth: '#a5623f', border: '#e4d8bf', fillet: '#e4d8bf', face: { age: 0.5, wide: 0.07 } },
  toxotes: { skin: '#cda07e', hair: '#a5703a', beard: 0.9, dress: 'exomis', cloth: '#4d6b4a', scyth: 1, face: { wide: 0.05, iris: '#5a7a8c' } },
  thratta: { female: 1, skin: '#d5a888', hair: '#9a5a2c', dress: 'chiton', long: 1, cloth: '#b5a68c', hairStyle: 'short', face: { iris: '#5a7a5c' } },
  philokles: { skin: '#c1906c', hair: '#5d4a38', beard: 0.9, dress: 'both', long: 1, cloth: '#efe6d3', himation: '#8f3527', hborder: '#d9b98a', wreath: 1, belly: 0.3, face: { age: 0.4 } },
  stratonikos: { skin: '#b07b56', hair: '#8a8076', beard: 0.8, dress: 'chiton', cloth: '#a8462f', cloak: '#6b5a44', face: { age: 0.8, nose: 1.1, brow: 1.3 } },
  prodikos: { skin: '#c49270', hair: '#6d5a48', beard: 1.1, dress: 'both', long: 1, cloth: '#f4ecda', himation: '#4a6a4c', hborder: '#e0b04c', face: { age: 0.5 } },
  konnos: { skin: '#bd8a66', hair: '#cfc6b8', beard: 0.9, dress: 'both', long: 1, cloth: '#e9dcc0', himation: '#6a3f6d', hborder: '#efe6d3', wreath: 1, face: { age: 0.8 } },
};
const at = (id, x, z, o) => ({ id, x, z, ...o });
// Where each named person stands. Heights resolve against floors.
const CAST = [
  at('socrates', -76.4, -70.6, { ry: 1.35, pose: 'drape', near: 3 }), at('plato', -69, -92, { ry: 2.6, scale: 0.8, near: 2 }), at('alcibiades', -4, -143, { ry: 0.3, pose: 'drape', near: -2 }), at('aspasia', -89, 146.6, { ry: Math.PI, pose: 'drape', near: 11 }),
  at('sophocles', 417, 520, { ry: 2.6, pose: 'drape', prop: 'staff', hand: 'R', near: 36 }), at('aristophanes', 421.5, 527.6, { ry: Math.PI, pose: 'drape', near: 36.6 }), at('alkamenes', -131.2, -60.4, { ry: 0.8, prop: 'hammer', near: 13.8 }), at('simon', -73, 58.5, { ry: 0.2, mode: 'sit', near: 2.7, rate: 3 }), at('lysimache', 349, 331, { ry: -0.9, pose: 'hold', prop: 'phiale', hand: 'R', near: 98.6 }),
  at('meton', -294.4, 373.6, { ry: 0.5, pose: 'drape', prop: 'tablet', hand: 'L', near: height }), at('meidias', -150.2, -200.6, { ry: 0.5, mode: 'work', pose: 'work', near: -4.5, rate: 1.6 }), at('mason', 360.4, 379, { ry: 1.8, prop: 'hammer', near: 100.7 }), at('myrtia', 30, 44, { ry: -2.2, near: height }), at('toxotes', 22, 6, { ry: -1.4, prop: 'bow', hand: 'L', near: height }),
  at('thratta', 57, 122.5, { ry: 2.8, pose: 'carry', prop: 'hydria', hand: 'head', at: [0, 0.26, 0], near: 8 }), at('philokles', -80.4, 7.4, { ry: 1.5, pose: 'drape', near: 2.2 }), at('stratonikos', -371, -404, { ry: 0.6, near: height }), at('prodikos', -30, 124, { ry: 2.9, pose: 'drape', prop: 'scroll', hand: 'L', near: 7 }), at('konnos', 510.2, 497, { ry: -1.5, mode: 'sit', pose: 'sit', near: 39.2, prop: 'lyre', hand: 'L', at: [-0.05, -0.3, 0.12], rot: [-0.3, 0.4, 0.2] }),
];
export function buildPeople(scene, dens = 1) {
  for (const c of CAST) { const near = typeof c.near === 'function' ? c.near(c.x, c.z) : c.near; named[c.id] = new Person(scene, buildFigure({ detail: 1, ...LOOK[c.id] }), c.x, c.z, { ...c, near, far: 90 }); named[c.id].id = c.id; }
  const R = rng(17), G = { m: [], f: [], w: [], s: [], g: [] }, opt = (o, i) => ({ detail: 0.46, skin: R.pick(SKIN), hair: R() > 0.8 ? '#a89c8c' : R.pick(HAIR), seed: i, face: { age: R() * 0.7, wide: R.range(-0.04, 0.07), nose: R.range(0.8, 1.15), jaw: R.range(-0.05, 0.08) }, ...o });
  for (let i = 0; i < 7; i++) G.m.push(buildFigure(opt({ dress: i % 3 ? 'himation' : 'both', long: 1, himation: CL[i % CL.length], hborder: R.pick(BD), cloth: '#efe6d3', beard: R() > 0.25 ? R.range(0.5, 1.1) : 0, belly: R() * 0.5, hairStyle: i === 4 ? 'bald' : 'short', fillet: i === 2 ? '#e4d8bf' : 0 }, i))); for (let i = 0; i < 4; i++) G.w.push(buildFigure(opt({ dress: i % 2 ? 'exomis' : 'chiton', cloth: ['#a98a63', '#c4b08a', '#8f7a5c', '#b5734c'][i], beard: R() > 0.5 ? 0.6 : 0, barefoot: i % 2 }, i + 20)));
  for (let i = 0; i < 5; i++) G.f.push(buildFigure(opt({ female: 1, dress: i % 2 ? 'peplos' : 'wrapped', cloth: ['#e4c98f', '#b5533a', '#ece2cc', '#7d90a8', '#c98a6a'][i], himation: CL[(i * 3 + 4) % CL.length], border: R.pick(BD), hborder: R.pick(BD), veil: i === 2 ? '#e4d8bf' : 0, fillet: i % 2 ? '#c79a3c' : 0 }, i + 30))); for (let i = 0; i < 2; i++) G.s.push(buildFigure(opt({ seated: 1, dress: 'himation', himation: CL[i * 4 + 1], hborder: '#8f3527', beard: 0.9 }, i + 40))); for (let i = 0; i < 2; i++) G.g.push(buildFigure(opt({ female: i, dress: 'chiton', cloth: i ? '#e9c9a0' : '#efe6d3', border: '#8f3527', face: { stubble: 0, brow: 0.4 }, hair: HAIR[i + 1] }, i + 50)));
  const P = (g, x, z, o) => new Person(scene, R.pick(G[g]), x, z, o), group = (x, z, n, near, kinds = 'mmmw') => { const a0 = R() * TAU; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU + R.range(-0.2, 0.2), r = 0.75 + n * 0.12; P(kinds[Math.floor(R() * kinds.length)], x + Math.sin(a) * r, z + Math.cos(a) * r, { ry: a + Math.PI, chat: 1, near, pose: R() > 0.5 ? 'drape' : 'stand' }); } };
  // Knots of conversation.
  const S = [[-27, -103, 3, null, "mmw"], [-47, -106, 2, null, "mf"], [-14, -106, 2, null, "wf"], [-78.6, -66.4, 1, 3, 'm'], [-76, -65, 1, 3, 'm'], [14, -50, 3], [-30, -70, 3], [-6, -120, 2, null, 'mf'], [38, -40, 2], [-48, 48, 3], [-20, 70, 2], [52, 84, 2, null, 'ff'], [-14, -148, 2, -2], [4, -147, 3, -2], [-64, -100, 2], [-86, -36, 2, 3], [-24, 128, 2, 7], [14, 128.6, 3, 7], [66, 121, 3, 8, 'fff'], [44, 34, 3, null, 'mwf'], [36, 50, 2, null, 'mf'], [26, 62, 3, null, 'mwf'], [52, 26, 2], [230, 366, 3], [300, 366, 2, null, 'mf'], [380, 380, 3, null, 'mfm'], [352, 340, 2, null, 'ff'], [306, 340, 2, null, 'ww'], [190, 349, 2, 90], [424, 520, 3, 36, 'mww'], [500, 498, 2, 38.7], [48, 298, 2], [-312, 362, 3], [-324, 372, 2], [-60, 122, 2, 6.7], [-342, -358, 3], [112, 210, 2, null, 'mf'], [100, 330, 2], [-120, -190, 2]];
  for (const [x, z, n, near, k] of S.slice(0, Math.ceil(S.length * dens))) group(x, z, n, near ?? undefined, k);
  // Workers on the Erechtheion and at stalls; jurors and philosophers on benches.
  for (const [x, z, ry] of [[316, 331.6, 3], [298, 309.5, 1], [325, 326, -1.4]]) P('w', x, z, { ry, mode: 'work', pose: 'work', rate: 3.4, prop: 'hammer' }); for (const [x, z] of [[44, 24.5], [35.6, 60], [54, 32], [22, 69.5]]) P('w', x, z, { ry: Math.atan2(38 - x, 46 - z), chat: 1 });
  for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, k = (i >> 1) % 3; P('s', -62 + s * (7 + k * 1.15), 123 + (i >> 1) * 1.7, { ry: -s * Math.PI / 2, mode: 'sit', y: 6.7 + 0.42 + k * 0.12 - 0.44 + 0.02, chat: 0 }); }
  // People walking the streets.
  const rd = k => ROADS[k].p.map(p => [p[0] + R.range(-2, 2), p[1] + R.range(-2, 2)]), RT = [rd('panathenaic'), rd('panathenaic'), rd('panathenaic'), rd('west'), rd('south'), rd('pnyx'), rd('peripatos'), rd('potters'), rd('north'), rd('east')]; const W = Math.round(30 * dens); for (let i = 0; i < W; i++) { const r = RT[i % RT.length], s = Math.floor(R() * (r.length - 1)), p = r[s]; const g = 'mwfmwg'[i % 6], hyd = g === 'f' && i % 4 === 2; P(g, p[0], p[1], { route: r, start: s + 1, near: undefined, scale: g === 'g' ? 0.74 : 1, pose: hyd ? 'carry' : g === 'm' ? 'drape' : 'stand', ...(hyd ? { prop: 'hydria', hand: 'head', at: [0, 0.26, 0] } : {}) }); }
  for (let i = 0; i < 6; i++) { const r = [[-40, -40], [20, -10], [60, 10], [50, 70], [0, 60], [-46, 20]].map(p => [p[0] + R.range(-8, 8), p[1] + R.range(-8, 8)]); P('mfwgmf'[i], r[i % 6][0], r[i % 6][1], { route: r, start: (i + 1) % 6, loop: 1, scale: i === 3 ? 0.72 : 1, pose: i % 2 ? 'stand' : 'drape' }); }
}
