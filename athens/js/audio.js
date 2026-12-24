// All sound is synthesised: air, birds, crowd, water, hammers, footsteps, a wandering lyre and the glasses' own tones.
let A = null, out, bus = {}, noise, next = {}, on = true, musicOn = true;
const rnd = (a, b) => a + Math.random() * (b - a);
const gain = (v, to) => { const g = A.createGain(); g.gain.value = v; g.connect(to); return g; };

export const audio = {
  get ready() { return !!A; },
  start() {
    if (A) { A.resume?.(); return; }
    try { A = new (window.AudioContext || window.webkitAudioContext)(); } catch { A = null; return; }
    A.resume?.().catch?.(() => {}); out = gain(0.8, A.destination); const comp = A.createDynamicsCompressor(); comp.connect(out);
    noise = A.createBuffer(1, A.sampleRate * 3, A.sampleRate); const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * 0.97 + w * 0.03; d[i] = b * 6 + w * 0.12; }
    // Short synthetic reverb shared by lyre, voices and interiors.
    const ir = A.createBuffer(2, A.sampleRate * 2.4, A.sampleRate); for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3.2; }
    const cv = A.createConvolver(); cv.buffer = ir; const wet = gain(0.32, comp); cv.connect(wet); bus.wet = wet; bus.main = comp; bus.rev = cv;
    const loop = (type, f, q, v) => { const s = A.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = rnd(0.8, 1.1); const fl = A.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = gain(v, comp); s.connect(fl); fl.connect(g); s.start(0, rnd(0, 2)); return { g, fl }; };
    bus.wind = loop('lowpass', 420, 0.3, 0); bus.water = loop('bandpass', 1500, 0.7, 0); bus.crowd = loop('bandpass', 520, 1.1, 0); bus.crowd2 = loop('bandpass', 980, 1.8, 0); bus.fire = loop('highpass', 1700, 0.4, 0);
    bus.lyre = gain(0.22, comp); const lr = gain(0.6, cv); bus.lyre.connect(lr); bus.ui = gain(0.5, comp); const ur = gain(0.35, cv); bus.ui.connect(ur); bus.fx = gain(0.6, comp); bus.fx.connect(gain(0.25, cv));
    if (!on) out.gain.value = 0;
  },
  set(k, v) { if (k === 'sound') { on = v; if (A) out.gain.setTargetAtTime(v ? 0.8 : 0, A.currentTime, 0.1); } if (k === 'music') musicOn = v; },
  // Called a few times a second with what surrounds the visitor.
  mix({ wind = 0.3, crowd = 0, water = 0, fire = 0, inside = 0, night = 0, hammer = 0, green = 0.5, hush = 0 }) {
    if (!A || A.state !== 'running') return; const t = A.currentTime, s = (n, v) => n.gain.setTargetAtTime(v, t, 0.6), q = 1 - hush * 0.6;
    s(bus.wind.g, (0.05 + wind * 0.16) * (1 - inside * 0.7) * q); bus.wind.fl.frequency.setTargetAtTime(260 + 260 * wind + 120 * Math.sin(t * 0.3), t, 1);
    s(bus.crowd.g, crowd * 0.10 * q * (0.8 + 0.2 * Math.sin(t * 0.7))); s(bus.crowd2.g, crowd * 0.05 * q * (0.7 + 0.3 * Math.sin(t * 1.13 + 1))); s(bus.water.g, water * 0.12); s(bus.fire.g, fire * 0.05); s(bus.wet, 0.2 + inside * 0.5);
    const due = (k, a, b) => { if (next[k] === undefined) next[k] = t + rnd(0, b); if (t < next[k]) return false; next[k] = t + rnd(a, b); return true; };
    if (night < 0.4 && inside < 0.6 && due('bird', 1.2, 6)) bird(green);
    if (night > 0.5 && due('owl', 9, 26)) owl(); if (night > 0.3 && due('cricket', 0.7, 1.6)) cricket();
    if (hammer > 0.02 && night < 0.5 && due('ham', 0.45, 1.6)) tink(hammer); if (crowd > 0.25 && due('voice', 2.5, 8)) murmur(crowd);
  },
  lyreTick(hush) { if (!A || A.state !== 'running' || !musicOn) return; phrase(hush); },
  foot(kind, run) {
    if (!A) return; const t = A.currentTime, s = A.createBufferSource(), f = A.createBiquadFilter(), g = gain(0, bus.fx); s.buffer = noise; f.type = 'bandpass';
    const [fr, q, v, d] = { stone: [1500, 1.2, 0.15, 0.07], wood: [320, 2.6, 0.32, 0.12], grass: [3400, 0.5, 0.075, 0.16], earth: [620, 0.8, 0.2, 0.11] }[kind] || [700, 1, 0.2, 0.1];
    f.frequency.value = fr * rnd(0.85, 1.15); f.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * (run ? 1.3 : 1) * rnd(0.7, 1), t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(f); f.connect(g); s.start(t, rnd(0, 2.5), d + 0.05);
  },
  ui(k) {
    if (!A) return; const P = { tap: [[880, 0, 0.06, 0.12]], lock: [[660, 0, 0.09, 0.14], [990, 0.07, 0.12, 0.14]], open: [[523, 0, 0.5, 0.12], [784, 0.06, 0.6, 0.12], [1175, 0.12, 0.8, 0.09]], close: [[700, 0, 0.1, 0.08], [466, 0.05, 0.14, 0.08]], whisper: [[1318, 0, 0.7, 0.05], [1760, 0.1, 0.9, 0.035]], arrive: [[392, 0, 1, 0.12], [587, 0.14, 1.1, 0.12], [880, 0.28, 1.4, 0.1]] }[k] || [];
    for (const [f, dt, d, v] of P) { const t = A.currentTime + dt, o = A.createOscillator(), g = gain(0, bus.ui); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t + d); o.connect(g); o.start(t); o.stop(t + d + 0.05); }
  },
  sweep(d = 1.6, up = true, v = 0.2) {
    if (!A) return; const t = A.currentTime, s = A.createBufferSource(), f = A.createBiquadFilter(), g = gain(0, bus.ui); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 5; f.frequency.setValueAtTime(up ? 300 : 3800, t); f.frequency.exponentialRampToValueAtTime(up ? 3800 : 240, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + d * 0.25); g.gain.linearRampToValueAtTime(0.0001, t + d); s.connect(f); f.connect(g); s.start(t); s.stop(t + d + 0.1);
  },
  jump(d = 5) {
    if (!A) return; const t = A.currentTime; this.sweep(d, false, 0.45);
    for (const [f, v] of [[65, 0.4], [98, 0.22], [196, 0.12], [293, 0.08]]) { const o = A.createOscillator(), g = gain(0, bus.ui); o.type = 'triangle'; o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + d * 0.7); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0008, t + d + 1.5); o.connect(g); o.start(t); o.stop(t + d + 1.6); }
  },
};
function voice(f0, f1, d, v, type = 'sine', at = 0, dest = bus.fx) { const t = A.currentTime + at, o = A.createOscillator(), g = gain(0, dest); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + d * 0.2); g.gain.exponentialRampToValueAtTime(0.0004, t + d); o.connect(g); o.start(t); o.stop(t + d + 0.03); return o; }
const placed = v => { const p = A.createStereoPanner ? A.createStereoPanner() : A.createGain(); if (p.pan) p.pan.value = rnd(-0.9, 0.9); p.connect(gain(v, bus.fx)); return p; };
function bird(green) { const p = placed(rnd(0.2, 0.7)), k = Math.random(), v = 0.05; if (k < 0.45) { const b = rnd(4200, 5600); for (let i = 0, n = 5 + Math.random() * 9; i < n; i++) voice(b * rnd(0.9, 1.15), b * rnd(0.7, 1.1), rnd(0.03, 0.08), v, 'sine', i * 0.075, p); } else if (k < 0.8) { const b = rnd(2600, 3600); for (let i = 0; i < 3 + Math.random() * 3; i++) voice(b, b * rnd(1.15, 1.4), 0.12, v, 'sine', i * 0.2, p); } else if (green) for (let i = 0; i < 2; i++) voice(470, 430, 0.32, v * 1.4, 'sine', i * 0.42, p); }
function owl() { const p = placed(rnd(0.3, 0.8)); voice(720, 980, 0.28, 0.09, 'sine', 0, p); voice(960, 640, 0.4, 0.06, 'sine', 0.26, p); }
function cricket() { const p = placed(rnd(0.15, 0.5)); for (let i = 0; i < 4; i++) voice(4400, 4350, 0.035, 0.03, 'triangle', i * 0.055, p); }
function tink(v) { const p = placed(v); for (const [m, a] of [[1, 0.09], [2.76, 0.05], [5.4, 0.03]]) voice(rnd(1250, 1420) * m, 1200 * m, rnd(0.08, 0.2), a, 'sine', 0, p); }
function murmur(v) { const p = placed(v * 0.7), f = rnd(105, 215), fl = A.createBiquadFilter(); fl.type = 'bandpass'; fl.Q.value = 2.4; fl.frequency.value = rnd(500, 900); fl.connect(p); for (let i = 0, t = 0, n = 3 + Math.random() * 6; i < n; i++) { const d = rnd(0.09, 0.24); voice(f * rnd(0.9, 1.25), f * rnd(0.8, 1.1), d, 0.10, 'sawtooth', t, fl); t += d * rnd(0.8, 1.3); } }

// The lyre improvises in the ancient Dorian (E D C B A G F E), leaning on its middle note, with the long rests of someone thinking.
const SC = [164.81, 174.61, 196, 220, 246.94, 261.63, 293.66, 329.63, 349.23, 392, 440]; let lt = 0, li = 3;
function pluck(f, t, v) { const n = Math.round(A.sampleRate / f), len = Math.floor(A.sampleRate * 2.6), buf = A.createBuffer(1, len, A.sampleRate), d = buf.getChannelData(0); let prev = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; prev = prev * 0.45 + w * 0.55; d[i] = prev; } for (let i = n; i < len; i++) d[i] = (d[i - n] * 0.5 + (d[i - n - 1] || 0) * 0.5) * 0.9965; const s = A.createBufferSource(); s.buffer = buf; const g = gain(v, bus.lyre); s.connect(g); s.start(t); }
function phrase(hush) {
  const t = A.currentTime; if (t < lt) return; const n = 4 + Math.floor(Math.random() * 7); let at = t + 0.1; const long = 0.44;
  for (let i = 0; i < n; i++) { li = Math.max(0, Math.min(SC.length - 1, li + [-2, -1, -1, 1, 1, 2, 3, -3][Math.floor(Math.random() * 8)])); if (i === n - 1) li = Math.random() < 0.6 ? 3 : 0; const v = rnd(0.35, 0.7) * (hush ? 0.35 : 1); pluck(SC[li], at, v); if (Math.random() < 0.22 && li >= 3) pluck(SC[li - 3], at + 0.012, v * 0.6); at += long * [1, 1, 0.5, 1.5, 2][Math.floor(Math.random() * 5)]; }
  lt = at + rnd(3.5, 12);
}
