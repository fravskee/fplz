// Boot, the visitor's body, and the loop that ties the city to the glasses.
import { THREE, clamp, lerp, smooth } from './util.js';
import { patch, makeEnv, U } from './materials.js';
import { TEX } from './textures.js';
import { sky, initSky, setHour, updateSky } from './sky.js';
import { initTerrain, buildTerrain, height, roadDist, acroDist } from './terrain.js';
import { world } from './world.js';
import { Post } from './post.js';
import { buildAcropolis } from './acropolis.js';
import { buildAgora } from './agora.js';
import { buildCity } from './city.js';
import { buildPeople, people, named } from './people.js';
import { ENTRIES, WALKS, WHISPERS } from './content.js';
import { NPC } from './dialogue.js';
import { step, findRoute, ARRIVE } from './nav.js';
import { buildLods, personLods, tickLods } from './lod.js';
import { audio } from './audio.js';
import * as UI from './hud.js';
const { hud } = UI;

const $ = id => document.getElementById(id), dev = /[?&]dev\b/.test(location.search), KEY = 'athens-416', canvas = $('c');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
const SPAWN = { x: -40, z: -122, yaw: Math.atan2(-(312 + 40), -(378 + 122)) };
const fresh = () => ({ seen: {}, met: {}, said: {}, heard: {}, walk: null, hour: 16.3, pos: null, set: { sens: 1, bob: !calm, sound: true, music: true, notes: true, flow: false, q: 'auto' } });
let state = fresh();
const merge = o => { if (!o || typeof o !== 'object') return; const f = fresh(); state = { ...f, ...o, set: { ...f.set, ...o.set } }; };
const save = () => { state.pos = started ? { x: me.x, y: me.y, z: me.z, yaw: me.yaw, pitch: me.pitch } : state.pos; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage may be off */ } };

let started = false, renderer, scene, cam, post, env, Q, scale = 1, W = 1, H = 1;
const me = { x: SPAWN.x, y: 0, z: SPAWN.z, yaw: SPAWN.yaw, pitch: 0.04, eye: 1.64, ey: 0, vx: 0, vz: 0, dist: 0, foot: 0, inside: 0 };
const keys = {}, stick = { x: 0, y: 0, id: null }, look = { dx: 0, dy: 0 };

// ── Quality ───────────────────────────────────────────────
const LEVELS = { low: { shadow: 1024, far: 2048, msaa: 0, ao: 0, rays: 0, grass: 7000, dens: 0.55, dpr: 0.85 }, medium: { shadow: 2048, far: 2048, msaa: 2, ao: 1, rays: 1, grass: 15000, dens: 0.8, dpr: 1 }, high: { shadow: 2048, far: 4096, msaa: 4, ao: 1, rays: 1, grass: 26000, dens: 1, dpr: 1.6 } };
const level = () => LEVELS[state.set.q] || LEVELS[phone ? 'medium' : 'high'];
let autoStep = 0;
function resize() {
  W = innerWidth; H = innerHeight; const r = Math.min(devicePixelRatio || 1, Q.dpr) * scale, w = Math.max(2, Math.round(W * r)), h = Math.max(2, Math.round(H * r));
  renderer.setSize(w, h, false); post.size(w, h); cam.aspect = W / H; cam.fov = W < H ? 78 : 66; cam.updateProjectionMatrix(); UI.sizeHud(W, H, Math.min(2, devicePixelRatio || 1)); if (hud.open === 'map') hud.redraw?.();
}
let slow = 0, fast = 0;
function adapt(ms) {
  if (state.set.q !== 'auto' || document.hidden) return; if (ms > 25) { slow++; fast = 0; } else if (ms < 12.5) { fast++; slow = Math.max(0, slow - 1); } else { slow = Math.max(0, slow - 1); fast = 0; }
  if (slow > 45) { slow = 0; if (scale > 0.72) scale = Math.max(0.68, scale * 0.85); else if (autoStep === 0) { autoStep = 1; Q.msaa = 0; Q.rays = 0; } else if (autoStep === 1) { autoStep = 2; Q.ao = 0; } else if (scale > 0.5) scale = 0.5; else return; resize(); }
  if (fast > 600 && scale < 1 && autoStep === 0) { fast = 0; scale = Math.min(1, scale * 1.12); resize(); }
}

// ── Build ─────────────────────────────────────────────────
const pause = () => new Promise(r => setTimeout(r, 0));
async function build(progress) {
  Q = { ...level() }; renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(66, 1, 0.08, 26000); cam.rotation.order = 'YXZ'; cam.layers.enable(1); post = new Post(renderer, Q);
  const S = [['Surveying the hills', () => initTerrain(pause)], ['Mixing the light', () => { makeEnv(renderer); initSky(scene, Q); }], ['Laying out the ground', () => buildTerrain(scene, patch, { grass: TEX.grass(), dirt: TEX.dirt(), rock: TEX.rock() })], ['Raising the Acropolis', () => buildAcropolis(scene)], ['Opening the Agora', () => buildAgora(scene)], ['Building houses and walls', () => buildCity(scene, Q)], ['Waking the people', () => buildPeople(scene, Q.dens)], ['Setting the distances', async () => { await buildLods(scene, pause); personLods(people); }], ['Focusing the glasses', () => { extras(); lampPool(); }]];
  const T = [0.05, 0.22, 0.26, 0.32, 0.54, 0.64, 0.76, 0.84, 0.97]; for (let i = 0; i < S.length; i++) { progress(T[i], S[i][0]); await pause(); await S[i][1](); } setHour(state.hour); resize(); progress(1, '');
}
let LP = [], birds, smokes = [], trail;
let fill; function lampPool() { fill = new THREE.PointLight('#fff1dc', 0, 9, 1.5); scene.add(fill); LP = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffa050, 0, 16, 1.6); scene.add(l); return l; }); }
function extras() {
  // Swallows, smoke from altar and kiln, and the line of light that leads guided walks.
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, 0.42, 0.09, -0.1, 0, 0, -0.1, 0, 0, 0.16, 0, 0, -0.1, -0.42, 0.09, -0.1, 0, 0, 0, 0.06, 0, -0.3, -0.06, 0, -0.3], 3)); g.computeVertexNormals();
  birds = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#1a2029', side: THREE.DoubleSide }), 34); birds.frustumCulled = false; birds.userData.noFar = true; scene.add(birds);
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const tx = new THREE.CanvasTexture(c), alt = world.scans.find(s => s.id === 'altar'), kil = world.scans.find(s => s.id === 'kiln');
  for (const [px, py, pz, n, s] of [[356.8, 101.4, 325.9, 12, 1], [kil.p.x, kil.p.y + 1.2, kil.p.z, 12, 1.2], [64, 9, 196, 7, 0.7], [-172, 4, -92, 7, 0.7]]) for (let i = 0; i < n; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, color: '#b9b4ac', opacity: 0 })); m.userData.noFar = true; scene.add(m); smokes.push({ m, px, py, pz, s, f: i / n }); }
  const ch = new THREE.BufferGeometry(); ch.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.2, 0.17, 0, 0.1, 0.17, 0, 0.2, 0, 0, -0.2, 0.17, 0, 0.2, 0, 0, -0.08, 0, 0, -0.2, -0.17, 0, 0.2, -0.17, 0, 0.1, 0, 0, -0.2, 0, 0, -0.08, -0.17, 0, 0.2], 3));
  trail = new THREE.InstancedMesh(ch, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }), 64); trail.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(192), 3); trail.frustumCulled = false; trail.userData.noFar = true; trail.count = 0; scene.add(trail);
}
const O = new THREE.Object3D(), V = new THREE.Vector3(), CO = new THREE.Color();
function tickExtras(t) {
  // The glasses add a little light of their own indoors and after dark, so that faces can be read.
  fill.position.copy(cam.position); fill.position.y += 0.25; fill.intensity = started ? 1.5 * Math.max(me.inside, sky.night * 0.7) + (hud.talk || target?.kind === 'person' ? 2.2 : 0) : 0;
  const night = sky.night > 0.5; birds.visible = !night; if (!night) { for (let i = 0; i < 34; i++) { const k = i % 3, cx = [me.x, 330, -20][k], cz = [me.z, 370, -20][k], cy = [height(cx, cz) + 16, 122, 18][k], w = 0.28 + (i * 0.37 % 0.2), a = t * w + i * 2.1, r = 14 + (i * 7.3 % 26), fx = u => cx + Math.sin(u) * r + Math.sin(u * 2.3 + i) * 7, fz = u => cz + Math.cos(u * 1.1) * r + Math.cos(u * 1.7 + i) * 6, fy = u => cy + Math.sin(u * 1.9 + i) * 5 + (i % 7); O.position.set(fx(a), fy(a), fz(a)); O.lookAt(fx(a + 0.05), fy(a + 0.05), fz(a + 0.05)); O.scale.set(1, Math.sin(t * 13 + i) * 2.4, 1); O.updateMatrix(); birds.setMatrixAt(i, O.matrix); } birds.instanceMatrix.needsUpdate = true; O.scale.set(1, 1, 1); }
  const lit = 0.16 + 0.75 * (1 - sky.night); for (const s of smokes) { const f = (s.f + t * 0.055) % 1; s.m.position.set(s.px + f * f * 6 * s.s + Math.sin(f * 7 + s.f * 9) * 0.3, s.py + f * 9 * s.s, s.pz + f * 2.2); s.m.scale.setScalar((0.5 + f * 3.4) * s.s); s.m.material.opacity = 0.42 * Math.sin(Math.PI * Math.min(1, f * 1.02)) * (1 - f * 0.5); s.m.material.color.setScalar(lit); }
}
let visRooms = [];
function surroundings() {
  const c = cam.position; visRooms = world.rooms.map(r => [r, Math.max(0, r.c.distanceTo(c) - r.r)]).sort((a, b) => a[1] - b[1] || a[0].r - b[0].r).slice(0, 4); for (let i = 0; i < 4; i++) { const r = visRooms[i]?.[0]; if (r) { U.uRoomInv.value[i].copy(r.inv); U.uRoomHalf.value[i].copy(r.half); U.uRoomP.value[i].copy(r.p); U.uRoomP.value[i].x = lerp(r.p.x, 1, 0.22); U.uRoomP.value[i].y = lerp(r.p.y, 1, 0.3); } }
  const L = world.lamps.filter(l => l.always || sky.night > 0.2).map(l => [l, l.p.distanceTo(c)]).sort((a, b) => a[1] - b[1]); LP.forEach((q, i) => { const e = L[i]; if (e && e[1] < 60) { q.position.copy(e[0].p); q.color.copy(e[0].col); q.intensity = e[0].power * 5; } else q.intensity = 0; });
  for (const l of world.lods) { const d = l.c.distanceTo(c) - l.r < l.d; if (l.near.visible !== d) { l.near.visible = d; l.far.visible = !d; } }
  let ins = 0; for (const [r] of visRooms) { V.copy(c).applyMatrix4(r.inv); const h = r.half; ins = Math.max(ins, smooth(0, 1.6, Math.min(h.x - Math.abs(V.x), h.z - Math.abs(V.z)) + 0.3) * (Math.abs(V.y) < h.y + 0.3 ? 1 : 0) * (1 - r.p.x * 0.6)); } me.roomT = ins;
}

// ── Moving ────────────────────────────────────────────────
const ground = (x, z, near) => world.ground(x, z, (near ?? height(x, z)) + 0.5);
function setPos(p) { me.x = p.x; me.z = p.z; world.resolve(me, p.y ?? height(p.x, p.z), 0.3); me.y = ground(me.x, me.z, p.y); me.ey = me.y; if (p.yaw !== undefined) me.yaw = p.yaw; me.pitch = p.pitch ?? 0.02; me.vx = me.vz = 0; }
const locked = () => document.pointerLockElement === canvas, busy = () => hud.talk || hud.open || !started || jumping;
let faceTo = null;
function move(dt) {
  if (look.dx || look.dy) { me.yaw -= look.dx; me.pitch = clamp(me.pitch - look.dy, -1.35, 1.35); look.dx = look.dy = 0; faceTo = hud.talk ? faceTo : null; }
  if (faceTo) { const dx = faceTo.x - me.x, dz = faceTo.z - me.z; let e = Math.atan2(-dx, -dz) - me.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); me.yaw += e * clamp(dt * 4); if (H < 480) e -= 0.42; const wide = H < 480 ? -0.02 : H < 760 || W < 760 ? 0.24 : 0.2; me.pitch += (Math.atan2(faceTo.y - me.ey - me.eye, Math.hypot(dx, dz)) - wide - me.pitch) * clamp(dt * 4); if (!hud.talk && Math.abs(e) < 0.02) faceTo = null; }
  let f = 0, s = 0; if (!busy()) { f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - stick.y; s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x; const turn = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0); me.yaw += turn * dt * 1.7 * state.set.sens; }
  const m = Math.hypot(f, s), run = keys.ShiftLeft || keys.ShiftRight || Math.hypot(stick.x, stick.y) > 0.96, sp = (run ? 7.6 : 3.1) * Math.min(1, m); let tx = 0, tz = 0; if (m > 0.02) { const S = Math.sin(me.yaw), C = Math.cos(me.yaw); tx = (-S * f + C * s) / m * sp; tz = (-C * f - S * s) / m * sp; }
  const k = clamp(dt * 9); me.vx += (tx - me.vx) * k; me.vz += (tz - me.vz) * k; const v = Math.hypot(me.vx, me.vz);
  if (v > 0.03) {
    const p = { x: me.x, y: me.y, z: me.z }; for (const q of people) { if (!q.mesh.visible) continue; const dx = p.x + me.vx * dt - q.x, dz = p.z + me.vz * dt - q.z, d = Math.hypot(dx, dz); if (d < 0.55 && d > 0.01 && Math.abs(q.y - me.y) < 1.5) { const nx = dx / d, nz = dz / d, into = me.vx * nx + me.vz * nz; if (into < 0) { const s = me.vx * -nz + me.vz * nx >= 0 ? 1 : -1; me.vx += -nx * into - nz * s * -into * 0.9; me.vz += -nz * into + nx * s * -into * 0.9; } } }
    const got = step(p, me.vx * dt, me.vz * dt); me.x = p.x; me.y = p.y; me.z = p.z; me.dist += got; me.foot += got; if (me.foot > (run ? 1.5 : 0.82)) { me.foot = 0; audio.foot(surface(), run); }
  }
  me.ey = Math.abs(me.y - me.ey) > 3 ? me.y : lerp(me.ey, me.y, clamp(dt * 11)); me.sw = lerp(me.sw || 0, state.set.bob && v > 0.4 ? 1 : 0, clamp(dt * 6)); me.inside = lerp(me.inside, me.roomT || 0, clamp(dt * 1.6));
}
function surface() { const h = height(me.x, me.z); if (me.y > h + 0.05 || acroDist(me.x, me.z) < -6) return 'stone'; if (acroDist(me.x, me.z) < 24) return 'stone'; return roadDist(me.x, me.z) < 1.5 || (Math.abs(me.x) < 75 && Math.abs(me.z) < 105) ? 'earth' : 'grass'; }
function setCam(t) { const b = me.dist * 3.75, k = me.sw || 0; cam.position.set(me.x + Math.cos(me.yaw) * Math.sin(b / 2) * 0.014 * k, me.ey + me.eye + Math.sin(b) * 0.021 * k, me.z - Math.sin(me.yaw) * Math.sin(b / 2) * 0.014 * k); cam.rotation.set(me.pitch, me.yaw, 0); cam.updateMatrixWorld(); }

// ── Looking, scanning, talking ────────────────────────────
let target = null, scan = null, scanMode = false, modeK = 0, wave = -1;
const fw = new THREE.Vector3(), scr = p => { V.copy(p).project(cam); return { x: (V.x * 0.5 + 0.5) * W, y: (-V.y * 0.5 + 0.5) * H, z: V.z }; };
const headOf = q => V.set(q.x, q.y + (q.idle?.y ? 1.18 : 1.6) * q.scale, q.z).clone();
function aim() {
  cam.getWorldDirection(fw); let best = null, bs = 1e9; const test = (o, p, reach, wide, bias) => { const dx = p.x - cam.position.x, dy = p.y - cam.position.y, dz = p.z - cam.position.z, d = Math.hypot(dx, dy, dz); if (d > reach) return; const a = Math.acos(clamp((dx * fw.x + dy * fw.y + dz * fw.z) / (d || 1), -1, 1)); if (a > wide) return; const s = a / wide + bias + d / reach * 0.25; if (s < bs) { bs = s; best = { ...o, p, d, a }; } };
  for (const id in named) { const q = named[id]; test({ kind: 'person', id, q }, headOf(q), 4.6, 0.5, -0.45); }
  for (const s of world.scans) test({ kind: 'thing', id: s.id, s }, s.p, scanMode ? Math.max(s.r * 1.5, 40) : s.r, s.big ? 0.5 : 0.3, s.big ? 0.32 : state.seen[s.id] ? 0.15 : 0);
  if (!best || best.kind !== 'person') for (const q of people) { if (q.id || !q.mesh.visible) continue; test({ kind: 'person', q }, headOf(q), 2.9, 0.34, -0.3); }
  return best;
}
const REMARKS = ['“Have you heard? They say Melos will not pay.”', '“My son wants riding lessons. Everyone’s son wants riding lessons. I blame Alkibiades.”', '“Agathon’s tragedy? Beautiful verses. I slept through the middle.”', '“If you are looking for the shoemaker, ask for Simon. If you are looking for shoes, ask for somebody else. He talks.”', '“Good health to you! Khaire, stranger.”', '“Thirty years I have lived here and they still call me the Corinthian.”', '“Mind the barefoot one by the stoa. He will ask you what you mean.”', '“Eels! Actual Boeotian eels, since the peace. I nearly wept.”', '“They drew my name for a jury. Three obols, and a seat in the shade.”', '“You wear windows on your eyes. Does it hurt?”', '“My grandfather carried stones for that wall. So did my grandmother.”', '“The Assembly sat until noon. We voted, then voted on whether we had voted.”', '“Do not buy the figs from the first stall.”', '“Is it true that the Persians wear trousers? All of them?”', '“I was at the theatre from dawn. My back is at the theatre still.”', '“An owl flew over us this morning. That is luck.”', '“He says that the sun is a hot stone. I said, then who carries it up again?”', '“We had the plague in our house. Now I say good morning to everyone.”'];
let rem = Math.floor(Math.random() * 18);
const G = {
  get state() { return state; }, hour: () => state.hour, me: () => me, save,
  setHour(h) { state.hour = h; setHour(h); }, isNear: id => { const s = world.scans.find(s => s.id === id); return s && s.p.distanceTo(cam.position) < s.r * 1.6 + 6; },
  set(k, v) { state.set[k] = v; if (k === 'sound' || k === 'music') audio.set(k, v); if (k === 'q') { Object.assign(Q, level()); scale = 1; autoStep = 0; resize(); } save(); },
  reset() { const s = state.set, h = state.hour; state = fresh(); state.set = s; state.hour = h; G.stopGuide(); save(); },
  collect(id) { if (!state.seen[id]) { state.seen[id] = Date.now(); save(); } const w = guide?.walk; if (w && w.s[guide.i] === id) { guide.arrived = true; } },
  interact() {
    if (busy() || scan) return; if (!target) return; if (target.kind === 'person') { if (target.id) { state.met[target.id] = Date.now(); if (guide?.id === target.id) G.stopGuide(); const q = named[target.id]; q.talking = true; faceTo = headOf(q); UI.openTalk(target.id); save(); } else { audio.ui('tap'); const q = target.q; q.talking = true; setTimeout(() => { q.talking = false; }, 5200); UI.bubble(REMARKS[rem++ % REMARKS.length], 5.2); } return; }
    if (hud.card === target.id) return; if (hud.card) UI.closeCard(); scan = { id: target.id, p: target.p, k: 0, size: target.size }; audio.sweep(0.9, true, 0.12); startWave(target.d);
  },
  toggleScan() { scanMode = !scanMode; $('scanbtn').setAttribute('aria-pressed', scanMode); if (scanMode) { startWave(90); audio.sweep(1.5, true, 0.22); } else audio.ui('close'); },
  cardClosed() { if (guide?.arrived) nextStop(); G.focus(); }, talkClosed() { for (const k in named) named[k].talking = false; faceTo = null; G.focus(); }, sayBubble: UI.bubble,
  release() { if (locked()) document.exitPointerLock?.(); for (const k in keys) keys[k] = 0; }, focus() { canvas.focus({ preventScroll: true }); },
  guideTo(id) { const s = world.scans.find(s => s.id === id), q = named[id]; if (!s && !q) return; guide = { id, label: s ? ENTRIES[id].n : NPC[id].n }; route(); },
  startWalk(id) { const w = WALKS.find(w => w.id === id); let i = w.s.findIndex(s => !state.seen[s]); if (i < 0) i = 0; guide = { walk: w, i, id: w.s[i], label: '' }; state.walk = { id, i }; stopLabel(); route(); save(); },
  skipStop() { if (guide?.walk) nextStop(); }, stopGuide() { guide = null; path = null; finder = null; state.walk = null; trail.count = 0; UI.guide(null); save(); },
  jump(id) { const a = ARRIVE[id]; if (!a || jumping) return; jumping = { t: 0, a, id }; audio.jump(2.4); },
};
function startWave(r) { if (calm) return; wave = 0; post.fx.uScanO.value.copy(cam.position); wave = 0.01; waveMax = r + 14; } let waveMax = 60;

// ── Guides ────────────────────────────────────────────────
let guide = null, path = null, finder = null, pathAt = 0, repath = 0;
const stopLabel = () => { guide.label = `${guide.i + 1} of ${guide.walk.s.length}: ${ENTRIES[guide.id].n}`; };
function goal() { const q = named[guide.id]; if (q) return { x: q.x, y: q.y, z: q.z, r: 1.8 }; const s = world.scans.find(s => s.id === guide.id), y = world.ground(s.p.x, s.p.z, s.p.y); return { x: s.p.x, y, z: s.p.z, r: Math.max(3, Math.min(s.r * 0.5, 8)), s }; }
function route() { const g = goal(); finder = findRoute({ x: me.x, y: me.y, z: me.z }, g, g.r); repath = 0; }
function nextStop() { const w = guide.walk; guide.arrived = false; if (++guide.i >= w.s.length) { const n = w.n; G.stopGuide(); UI.whisper(`That was the last stop of “${n}”. Your journal keeps everything you found.`, null); audio.ui('arrive'); return; } guide.id = w.s[guide.i]; state.walk = { id: w.id, i: guide.i }; stopLabel(); route(); }
function tickGuide(dt, t) {
  if (!guide) return; if (finder) { const t0 = performance.now(); let r; do r = finder.next(); while (!r.done && performance.now() - t0 < 6); if (r.done) { path = r.value.path; pathAt = 0; finder = null; } }
  const g = goal(), d = Math.hypot(g.x - me.x, g.z - me.z); let left = d, off = 0;
  if (path && path.length > 1) { let b = 1e9, bi = pathAt; for (let i = Math.max(0, pathAt - 12); i < Math.min(path.length, pathAt + 60); i++) { const e = Math.hypot(path[i][0] - me.x, path[i][2] - me.z) + Math.abs(path[i][1] - me.y) * 0.5; if (e < b) { b = e; bi = i; } } pathAt = bi; off = b; left = path.length - bi; }
  if ((repath += dt) > 5 && off > 14 && !finder) route();
  UI.guide({ label: guide.label, dist: finder && !path ? 'finding the way' : left < 7 ? 'here' : `${Math.round(left / 5) * 5} m`, walk: guide.walk });
  let n = 0; if (path) for (let i = pathAt + 2; i < path.length - 1 && n < 44; i++) { const p = path[i], q = path[i + 1], k = i - pathAt; O.position.set(p[0], p[1] + 0.05, p[2]); O.rotation.set(0, Math.atan2(-(q[0] - p[0]), -(q[2] - p[2])), 0); O.updateMatrix(); trail.setMatrixAt(n, O.matrix); const pu = (0.35 + 0.65 * Math.max(0, Math.sin(t * 4 - k * 0.55)) ** 3) * (1 - k / 60); trail.setColorAt(n++, CO.setRGB(0.05 + 0.5 * pu, 0.75 + 1.1 * pu, 0.9 + 1.3 * pu)); } trail.count = n; if (n) { trail.instanceMatrix.needsUpdate = trail.instanceColor.needsUpdate = true; } O.rotation.set(0, 0, 0);
}

// ── Jumps and arrival ─────────────────────────────────────
let jumping = null, arrive = null;
function tickFx(dt, t) {
  const f = post.fx; modeK = lerp(modeK, scanMode && started ? 1 : 0, clamp(dt * 6)); f.uMode.value = modeK < 0.01 ? 0 : modeK * 0.85; if (modeK > 0.01) f.uScanO.value.copy(wave > 0 ? f.uScanO.value : cam.position);
  if (wave > 0) { wave += dt * (18 + wave * 0.9); f.uScanR.value = wave; f.uScanA.value = clamp((waveMax - wave) / 12) * 0.8; if (wave > waveMax) { wave = -1; f.uScanA.value = 0; } }
  if (arrive) { arrive.t += dt; const k = arrive.t; f.uScanO.value.copy(cam.position); f.uWarp.value = calm ? 0 : Math.max(0, 1 - Math.abs(k - 0.7) / 0.75); f.uReveal.value = k < 1 ? 0 : 2 + (k - 1) ** 2.7 * 7.5; f.uFade.value = calm ? clamp(1 - k) : 0; if (!arrive.set && k > 0.7) { arrive.set = true; arrive.go(); f.uScanO.value.copy(cam.position); } if (f.uReveal.value > 1300 || calm && k > 1) { f.uReveal.value = 9999; arrive.end?.(); arrive = null; } }
  if (jumping) { jumping.t += dt; const k = jumping.t; f.uFade.value = clamp(k < 0.45 ? k / 0.45 : 1 - (k - 0.45) / 0.35); if (!calm) f.uWarp.value = Math.max(0, 1 - Math.abs(k - 0.4) / 0.42) * 0.8; if (!jumping.done && k > 0.45) { jumping.done = true; const [x, z, lx, lz] = jumping.a; setPos({ x, z, yaw: Math.atan2(-(lx - x), -(lz - z)), pitch: 0.05 }); setCam(t); if (guide) route(); surroundings(); post.settle = 1; save(); } f.uScanO.value.copy(cam.position); f.uReveal.value = calm || k < 0.45 ? 9999 : 2 + (k - 0.45) ** 2.3 * 60; if (k > 0.85 && !jumping.out) { jumping.out = 1; UI.bubble(ENTRIES[jumping.id].n, 2.5); } if (f.uReveal.value > 1300 && k > 0.9) { f.uReveal.value = 9999; f.uFade.value = f.uWarp.value = 0; jumping = null; } }
}

// ── What is around ────────────────────────────────────────
function zone() {
  const { x, z } = me; if (acroDist(x, z) < 2 && me.y > 84) { const s = world.scans.filter(s => s.big && s.p.distanceTo(cam.position) < s.r).sort((a, b) => a.p.distanceTo(cam.position) - b.p.distanceTo(cam.position))[0]; return s ? ENTRIES[s.id].n : 'The Acropolis'; }
  const s = world.scans.filter(s => s.big && Math.hypot(s.p.x - x, s.p.z - z) < Math.min(s.r * 0.7, 26)).sort((a, b) => Math.hypot(a.p.x - x, a.p.z - z) - Math.hypot(b.p.x - x, b.p.z - z))[0]; if (s) return ENTRIES[s.id].n;
  if (Math.abs(x) < 85 && z > -125 && z < 115) return 'The Agora'; if (acroDist(x, z) < 70) return 'Slopes of the Acropolis'; if (roadDist(x, z) < 3 && x > -340 && x < 130 && z < 330 && Math.abs((x + 350) * 0.75 - (z + 370)) < 90) return 'Panathenaic Way'; if (x < -230 && z < -260) return 'Kerameikos'; if (z < -120) return 'Potters’ quarter'; if (x < -200) return 'Melite, the western hills'; return 'Streets of Athens';
}
let ambT = 0, noteT = 9, saveT = 0, hintT = 0;
function ambience(dt, t) {
  if ((ambT += dt) > 0.4) {
    ambT = 0; const near = (id, r) => { const s = world.scans.find(s => s.id === id); return clamp(1 - s.p.distanceTo(cam.position) / r); }; let c = 0; for (const p of people) { const d = Math.hypot(p.x - me.x, p.z - me.z); if (d < 32) c += (1 - d / 32) * 0.11; }
    audio.mix({ wind: clamp((me.y + 5) / 95) * 0.8 + 0.12, crowd: clamp(c), water: near('fountain', 24), fire: Math.max(near('hearth', 6), near('kiln', 14), near('altar', 14)), inside: me.inside, night: sky.night, hammer: Math.max(near('salaries', 55), near('bronze', 45), near('hephaistos', 26)) * 0.5, green: roadDist(me.x, me.z) > 5 ? 1 : 0.4, hush: hud.talk ? 1 : 0 });
    audio.lyreTick(hud.talk); UI.place(zone(), UI.clock(state.hour) + (W < 760 ? '' : ' · spring 416 BCE'));
  }
  if (!busy() && !hud.card && !scan && state.set.notes && (noteT -= dt) < 0) { noteT = 2; const w = WHISPERS.findIndex((w, i) => !state.heard[i] && Math.hypot(w[0] - me.x, w[1] - me.z) < w[2]); if (w >= 0) { state.heard[w] = 1; UI.whisper(WHISPERS[w][3], WHISPERS[w][4]); noteT = 24; } }
  if ((saveT += dt) > 6) { saveT = 0; save(); }
}
function overlay() {
  const head = ((-me.yaw * 180 / Math.PI) % 360 + 360) % 360, marks = [], points = [], brg = p => (Math.atan2(p.x - me.x, -(p.z - me.z)) * 180 / Math.PI + 360) % 360;
  if (guide) { const p = path && path[Math.min(path.length - 1, pathAt + 12)], g = goal(); marks.push({ b: brg(p ? { x: p[0], z: p[2] } : g), goal: true, n: guide.label }); }
  for (const s of world.scans) if (s.big) { const d = Math.hypot(s.p.x - me.x, s.p.z - me.z); if (d > 8 && d < (scanMode ? 900 : 260)) marks.push({ b: brg(s.p), n: ENTRIES[s.id].n, d: Math.round(d) }); } marks.sort((a, b) => (b.goal ? 1 : 0) - (a.goal ? 1 : 0) || a.d - b.d);
  if (modeK > 0.05 && !hud.talk) { const add = (p, label, seen, person, reach, id) => { const d = p.distanceTo(cam.position); if (d > reach || (target && target.id === id)) return; const q = scr(p); if (q.z > 1 || q.x < 0 || q.x > W || q.y < (W < 760 ? 124 : 64) || q.y > H) return; points.push({ x: q.x, y: q.y, d, label: d < reach * 0.8 ? label : '', seen, person, a: modeK * clamp((reach - d) / (reach * 0.25)) }); }; for (const s of world.scans) add(s.p, ENTRIES[s.id].n, state.seen[s.id], false, s.big ? 240 : 60, s.id); for (const id in named) add(headOf(named[id]), NPC[id].n, state.met[id], true, 60, id); points.sort((a, b) => a.d - b.d); }
  let tg = null; const cur = scan || (!hud.talk && !hud.card && !hud.open && target); if (cur) { const q = scr(cur.p), d = cur.p.distanceTo(cam.position); if (q.z < 1) { const base = cur.kind === 'person' ? 0.24 : clamp((world.scans.find(s => s.id === cur.id)?.r || 6) * 0.09, 0.5, 2.6), size = clamp(base / d * H * 0.8, 22, Math.min(W, H) * 0.2); cur.size = size; tg = { x: q.x, y: q.y, size, k: scan ? scan.k : 0, person: cur.kind === 'person' }; } }
  UI.drawHud({ head, marks, points, target: tg, guiding: !!guide });
}

// ── Loop ──────────────────────────────────────────────────
let T = 0, prev = 0, frame = 0, orbit = 0, drawn = 0;
function logic(dt, real = dt) {
  T += dt; U.uTime.value = T; if (state.set.flow && started) G.setHour(state.hour + dt / 240 > 23.5 ? 5 : state.hour + dt / 240);
  if (started) { move(dt); setCam(T); } else { orbit += dt * (calm ? 0 : 0.035); const a = orbit + 2.45; cam.position.set(230 + Math.cos(a) * 330, 175, 270 + Math.sin(a) * 330); cam.lookAt(300, 85, 350); cam.updateMatrixWorld(); post.fx.uScanO.value.set(300, 85, 350); }
  for (const p of people) p.update(T, dt, cam.position); world.tick.forEach(f => f(T, dt, cam)); if (frame++ % 4 === 0 || jumping) surroundings(); tickLods(cam.position, people, jumping || arrive, state.set.q === 'low' ? 1.6 : 1); tickExtras(T); tickFx(real, T); UI.tickHud(dt);
  if (!started) return; target = busy() ? null : aim(); if (scan) { scan.k += dt / (calm ? 0.3 : 0.95); if (scan.k >= 1) { const id = scan.id; scan = null; UI.showCard(id); } } const tg = scan || hud.card || hud.open ? null : target; UI.prompt(tg ? { kind: tg.kind === 'person' ? 'person' : 'thing', text: tg.kind === 'person' ? (tg.id ? `Talk to ${NPC[tg.id].n.replace(/^A (?=Sc)/, 'the ').replace(/^The /, 'the ')}` : 'Greet this Athenian') : ENTRIES[tg.id].n } : null);
  tickGuide(dt, T); ambience(dt, T);
}
function draw() { post.fx.uNight.value = sky.night; renderer.shadowMap.autoUpdate = false; if (drawn++ % 2 === 0 || post.settle === 1) renderer.shadowMap.needsUpdate = true; if (renderer.shadowMap.needsUpdate) updateSky(renderer, scene, cam); post.render(scene, cam, sky.sunDir, 1 + 0.2 * me.inside + 0.35 * sky.night); if (started) overlay(); }
function loop(now) { requestAnimationFrame(loop); const ms = now - prev; prev = now; if (window.G?.hold) return; const dt = Math.min(0.1, ms / 1000 || 0.016); logic(dt, Math.min(0.5, ms / 1000 || 0.016)); draw(); if (started && !jumping && !arrive && ms < 1000) adapt(ms); }

// ── Input ─────────────────────────────────────────────────
function input() {
  const SENS = 0.0022, plain = e => e.target.tagName === 'INPUT' && e.target.type === 'text';
  addEventListener('keydown', e => {
    if (!started || plain(e) || e.ctrlKey || e.metaKey || e.altKey) { if (e.code === 'Escape' && hud.talk) UI.closeTalk(); return; } const c = e.code;
    if (c === 'Escape') { if (hud.talk) UI.closeTalk(); else if (hud.open) UI.closePanel(); else if (hud.card) UI.closeCard(); else if (scanMode) G.toggleScan(); return; }
    const P = { KeyM: 'map', KeyJ: 'journal', KeyG: 'walks', KeyO: 'settings' }[c]; if (P && !e.repeat && !arrive) return UI.toggle(P); if (hud.open || hud.talk) return;
    if (/^(Key[WASD]|Arrow|Shift)/.test(c)) { if (e.target.tagName !== 'BUTTON' || c.startsWith('Key')) { keys[c] = 1; if (c.startsWith('Arrow')) e.preventDefault(); } }
    if (e.repeat) return; if (c === 'KeyE') hud.card ? UI.closeCard() : G.interact(); if (c === 'KeyF') G.toggleScan(); if (c === 'KeyH') document.body.classList.toggle('bare');
  });
  addEventListener('keyup', e => { keys[e.code] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
  // Mouse: click to hold the view, or simply drag. Touch: drag to look, thumb circle to walk.
  let drag = null; const touches = new Map();
  canvas.addEventListener('pointerdown', e => {
    if (!started) return; audio.start(); canvas.focus({ preventScroll: true }); if (e.pointerType === 'touch') document.body.classList.add('touch');
    if (e.pointerType === 'touch' && stick.id === null && e.clientX < W * 0.42 && e.clientY > H * 0.5) { stick.id = e.pointerId; stick.cx = e.clientX; stick.cy = e.clientY; } else touches.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() });
    if (!locked()) try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } drag = e.pointerId;
  });
  canvas.addEventListener('pointermove', e => {
    if (!started || hud.open) return; if (locked()) { look.dx += e.movementX * SENS * state.set.sens; look.dy += e.movementY * SENS * state.set.sens; return; }
    if (e.pointerId === stick.id) { let x = (e.clientX - stick.cx) / 46, y = (e.clientY - stick.cy) / 46; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } stick.x = x; stick.y = y; $('stick').firstElementChild.style.transform = `translate(${x * 36}px,${y * 36}px)`; return; }
    const q = touches.get(e.pointerId); if (!q) return; const k = (e.pointerType === 'touch' ? 0.0052 : 0.0036) * state.set.sens; look.dx -= (e.clientX - q.x) * k; look.dy -= (e.clientY - q.y) * k; q.x = e.clientX; q.y = e.clientY;
  });
  const up = e => {
    if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stick').firstElementChild.style.transform = ''; return; } const q = touches.get(e.pointerId); touches.delete(e.pointerId); if (!started || e.type === 'pointercancel') return;
    const tap = locked() || (q && Math.hypot(q.x - q.x0, q.y - q.y0) < 7 && performance.now() - q.t < 450); if (!tap || hud.open || hud.talk) return;
    if (e.pointerType === 'touch') { const hit = nearestPoint(e.clientX, e.clientY); if (hit) { target = hit; G.interact(); } return; }
    if (locked()) return void (hud.card ? UI.closeCard() : G.interact()); const hit = nearestPoint(e.clientX, e.clientY); if (hit) { target = hit; return G.interact(); } if (hud.card) return UI.closeCard(); try { const r = canvas.requestPointerLock?.(); r?.catch?.(() => {}); } catch { /* dragging still works */ }
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); addEventListener('resize', resize); document.addEventListener('visibilitychange', () => { if (document.hidden && started) save(); });
}
function nearestPoint(x, y) { let b = null, bd = 46; const t = (o, p, reach) => { const d = p.distanceTo(cam.position); if (d > reach) return; const q = scr(p); if (q.z > 1) return; const e = Math.hypot(q.x - x, q.y - y); if (e < bd) { bd = e; b = { ...o, p, d, a: 0 }; } }; for (const id in named) t({ kind: 'person', id, q: named[id] }, headOf(named[id]), 5.5); for (const s of world.scans) t({ kind: 'thing', id: s.id, s }, s.p, scanMode ? Math.max(s.r * 1.5, 40) : s.r); return b; }

// ── Start ─────────────────────────────────────────────────
async function start(data) {
  try { merge(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { /* first visit */ } if (data?.state) merge(data.state); audio.set('sound', state.set.sound); audio.set('music', state.set.music); if (phone) document.body.classList.add('touch');
  const p = document.createElement('canvas').getContext('webgl2'); if (!p) { $('lstat').textContent = 'The glasses need WebGL 2, which this browser has switched off. Try a current version of Chrome, Edge, Firefox or Safari.'; return; } p.getExtension('WEBGL_lose_context')?.loseContext();
  try { await build((k, t) => { $('bar').style.transform = `scaleX(${k})`; $('lstat').textContent = t; }); } catch (e) { console.error(e); $('lstat').textContent = 'The city could not be drawn on this device. Closing other tabs and reloading may help.'; return; }
  UI.initHud(G); input(); const f = post.fx; f.uReveal.value = 0; surroundings(); $('load').hidden = true; $('go').hidden = false; const back = !!state.pos; $('begin').textContent = back ? 'Return to Athens' : 'Step through'; $('keys').textContent = document.body.classList.contains('touch') ? 'Left thumb walks, right thumb looks. Sound on is best.' : 'Walk with W A S D, drag or click to look, E to scan and talk. Sound on is best.';
  const enter = () => { if (arrive || started) return; audio.start(); audio.jump(5); $('title').classList.add('out'); $('hud').hidden = false; arrive = { t: 0, go() { started = true; back ? setPos(state.pos) : setPos({ ...SPAWN, y: undefined }); setCam(0); surroundings(); canvas.focus({ preventScroll: true }); }, end() { document.body.classList.remove('titled'); $('title').hidden = true; audio.ui('arrive'); if (state.walk) { const w = WALKS.find(w => w.id === state.walk.id); if (w) G.startWalk(w.id); } if (!back) { UI.whisper(document.body.classList.contains('touch') ? 'You have arrived near the Agora. Tap Scan to see what the glasses recognise, or open Walks for a guided route.' : 'You have arrived near the Agora. Press F to see what the glasses recognise, or G for a guided walk.', null); noteT = 20; } } }; };
  $('begin').addEventListener('click', enter); $('begin').focus({ preventScroll: true }); window.claude?.hot?.snapshot?.(() => ({ state: (save(), state), live: started })); if (data?.live) { enter(); }
  prev = performance.now(); requestAnimationFrame(loop);
  if (dev) window.G = Object.assign(devTools(), { hold: true }); window.READY = 1;
}
const devTools = () => ({
  post, world, named, people, scene, cam, renderer, height, me, G, hud, ground, UI, sky, get target() { return target; }, get guide() { return guide; }, get path() { return path; }, state: () => state,
  go() { started = true; document.body.classList.remove('titled'); $('title').hidden = true; $('hud').hidden = false; post.fx.uReveal.value = 9999; setPos({ ...SPAWN, y: undefined }); setCam(0); }, setPos, keys, stick,
  draw, by(id, d = 2.2) { const q = named[id], s = world.scans.find(s => s.id === id), p = q ? { x: q.x, y: headOf(q).y, z: q.z } : s.p, a = q ? q.mesh.rotation.y : Math.atan2(me.x - p.x, me.z - p.z); setPos({ x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, y: q ? q.y : p.y - 1, yaw: a }); me.pitch = Math.atan2(p.y - me.y - me.eye, d); },
  run(sec, dt = 0.05) { for (let t = 0; t < sec; t += dt) logic(dt); }, frame() { post.settle = 1; draw(); return [renderer.info.render.triangles]; }, begin: () => $('begin').click(),
  meet(id, h, d = 1.7, up = 0, ex) { const p = named[id], a = p.mesh.rotation.y, s = p.scale; this.abs = 1; const r = this.shot(p.x + Math.sin(a) * d, p.y + (p.mode === 'sit' ? 1.2 : 1.55) * s + up, p.z + Math.cos(a) * d, a, -0.1 - up / d, h, ex); this.abs = 0; return r; },
  shot(x, y, z, yaw, pitch, h, ex) { resize(); post.fx.uReveal.value = 9999; cam.position.set(x, (y < 5 && !this.abs ? height(x, z) : 0) + y, z); cam.rotation.set(pitch, yaw, 0, 'YXZ'); cam.updateMatrixWorld(); setHour(h); world.tick.forEach(f => f(0, 0, cam)); for (const p of people) { p.skip = false; p.update(1, 0.4, cam.position); } surroundings(); tickLods(cam.position, people, true); me.x = x; me.z = z; tickExtras(3); updateSky(renderer, scene, cam, true); post.settle = 1; post.fx.uNight.value = sky.night; const t = performance.now(); post.render(scene, cam, sky.sunDir, ex || 1); return [performance.now() - t, renderer.info.render.triangles]; },
});
const hot = window.claude?.hot; if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
