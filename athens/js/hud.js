// The glasses: overlay markers, compass, scan cards, conversation, map, journal and settings.
import { ENTRIES, THEMES, EVIDENCE, TIMELINE, THINKERS, WALKS } from './content.js';
import { NPC, CHAT } from './dialogue.js';
import { audio } from './audio.js';
import { ARRIVE } from './nav.js';
import { height, ROADS, ACRO } from './terrain.js';
import { world } from './world.js';
import { clamp } from './util.js';

const $ = id => document.getElementById(id);
export function el(tag, o = {}, ...kids) { const e = document.createElement(tag); for (const k in o) { if (k === 'class') e.className = o[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), o[k]); else if (k === 'text') e.textContent = o[k]; else if (k.startsWith('aria-') && typeof o[k] === 'boolean') e.setAttribute(k, String(o[k])); else if (o[k] !== undefined && o[k] !== false) e.setAttribute(k, o[k] === true ? '' : o[k]);  } for (const c of kids.flat()) if (c != null) e.append(c); return e; }
const svg = d => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24">${d}</svg>`; return t.content.firstChild; };
const I = { x: '<path d="M6 6l12 12M18 6 6 18"/>', say: '<path d="M4 10v4h4l5 4V6l-5 4H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="1.5"/>' };
let G, ctx, W = 0, H = 0, dpr = 1, last = null, sample = null, tts = null, noteId = null, noteT = 0, bubT = 0;
export const hud = { open: null, card: null, talk: null };

export function initHud(game) {
  G = game; ctx = $('ov').getContext('2d');
  document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => toggle(b.dataset.open)));
  $('act').addEventListener('click', () => G.interact()); $('scanbtn').addEventListener('click', () => G.toggleScan());
  $('gstop').addEventListener('click', () => G.stopGuide()); $('gskip').addEventListener('click', () => G.skipStop()); $('nmore').addEventListener('click', () => { const id = noteId; $('note').hidden = true; if (id) showCard(id, false); });
  const use = window.claude?.use; if (use) { use('sample').then(s => { sample = s; if (hud.talk) renderTalk(); }).catch(() => {}); use('tts').then(t => { tts = t; t?.onState?.(({ state }) => { if (state !== 'playing' && state !== 'loading') mark(false); }); }).catch(() => {}); }
}
export function sizeHud(w, h, r) { W = w; H = h; dpr = r; const c = $('ov'); c.width = w * r; c.height = h * r; }

// ── Speech ────────────────────────────────────────────────
let speaking = null; const canSpeak = () => tts || window.speechSynthesis; const VO = { socrates: 'rounded', sophocles: 'rounded', stratonikos: 'rounded', aspasia: 'buttery', lysimache: 'glassy', myrtia: 'buttery', thratta: 'airy', plato: 'airy' };
function mark(b) { speaking = b || null; document.querySelectorAll('.listen').forEach(x => { x.replaceChildren(svg(b && x === b ? I.stop : I.say)); x.setAttribute('aria-label', b && x === b ? 'Stop reading' : 'Read aloud'); }); }
function hush() { try { tts?.stop?.(); window.speechSynthesis?.cancel(); } catch { /* nothing playing */ } mark(false); }
async function say(btn, text, who) {
  if (speaking === btn) return hush(); hush(); mark(btn);
  try { if (tts) { await tts.speak(text.slice(0, 1990), { voice: VO[who] || (who ? 'glassy' : 'airy') }); return; } } catch { /* fall through to the browser's own voice */ }
  if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(text); u.rate = 0.96; u.lang = 'en-GB'; u.onend = () => { if (speaking === btn) mark(false); }; speechSynthesis.speak(u); } else mark(false);
}
const listen = (text, who) => canSpeak() ? el('button', { class: 'x listen', 'aria-label': 'Read aloud', onclick: e => say(e.currentTarget, typeof text === 'function' ? text() : text, who) }, svg(I.say)) : null;

// ── Scan card ─────────────────────────────────────────────
export function showCard(id, found = true) {
  const e = ENTRIES[id], n = NPC[id]; if (!e && !n) return; const c = $('card'); hush(); closePanel(true); if (found && e) G.collect(id); hud.card = id; G.release(); audio.ui('open'); c.className = 'glass' + (n ? ' person' : ''); c.scrollTop = 0; $('note').hidden = true;
  const kids = [el('button', { class: 'x', 'aria-label': 'Close', onclick: closeCard }, svg(I.x))];
  if (n) kids.push(el('h2', { text: n.n }), el('p', { class: 'gk', lang: 'el', text: n.g }), el('p', { class: 'meta', text: `${n.role}. ${n.life}. ${n.k === 'h' ? 'Known to history' : ''}` }), el('p', { class: 'body', text: n.bio }), el('div', { class: 'row' }, el('button', { class: 'quiet', text: 'Take me there', onclick: () => { closeCard(); G.guideTo(id); } }), listen(`${n.n}. ${n.bio}`)));
  else {
    const det = (t, x) => x ? el('details', {}, el('summary', { text: t }), el('p', { text: x })) : null, near = G.isNear(id);
    kids.push(el('h2', { text: e.n }), el('p', { class: 'gk', lang: 'el', text: e.g }), el('p', { class: 'meta', text: `${e.d} · ${THEMES[e.c]}` }), el('p', { class: 'body', text: e.t }), det('Look closer', e.l), det('How we know', `${EVIDENCE[e.e][0]}. ${EVIDENCE[e.e][1]} ${e.k}`), det('What survives today', e.w),
      el('div', { class: 'row' }, el('span', { class: 'lbl', text: 'Connected to' }), e.r.map(r => el('button', { class: 'quiet', text: ENTRIES[r]?.n || NPC[r]?.n, onclick: () => showCard(r, false) }))),
      el('div', { class: 'row' }, near ? null : el('button', { class: 'quiet', text: 'Take me there', onclick: () => { closeCard(); G.guideTo(id); } }), listen(`${e.n}. ${e.t} ${e.l}`)));
    const d = kids.find(k => k?.tagName === 'DETAILS'); if (d && innerHeight > 760 && innerWidth > 760) d.open = true;
  }
  c.replaceChildren(...kids.filter(Boolean)); c.hidden = false;
}
export function closeCard() { if (!hud.card) return; hush(); $('card').hidden = true; const id = hud.card; hud.card = null; audio.ui('close'); G.cardClosed(id); }

// ── Conversation ──────────────────────────────────────────
export function openTalk(id) { const n = NPC[id]; closeCard(); closePanel(true); $('note').hidden = $('bubble').hidden = true; G.release(); hud.talk = { id, n, list: n.t, stack: [], text: n.hi, src: null, ent: null, done: G.state.said[id] ||= {}, log: [], busy: false }; audio.ui('lock'); renderTalk(); }
export function closeTalk() { if (!hud.talk) return; hush(); hud.talk.ab?.abort(); hud.talk = null; $('talk').hidden = true; audio.ui('close'); G.talkClosed(); }
function renderTalk(focus) {
  const t = hud.talk; if (!t) return; const { n } = t, box = $('talk'), sayEl = el('p', { class: 'say', text: t.text });
  const opts = t.list.map(q => el('li', {}, el('button', { text: q[0], class: t.done[q[0]] ? 'done' : '', onclick: () => { hush(); t.done[q[0]] = 1; G.save(); t.text = q[1]; t.src = q[2]?.s; t.ent = q[2]?.e; if (q[2]?.n) { t.stack.push(t.list); t.list = q[2].n; } audio.ui('tap'); renderTalk(true); } })));
  if (t.stack.length) opts.push(el('li', {}, el('button', { class: 'leave', text: 'Let us talk of something else.', onclick: () => { t.list = t.stack[0]; t.stack = []; t.text = 'Very well. What else is on your mind?'; t.src = t.ent = null; renderTalk(true); } })));
  else opts.push(el('li', {}, el('button', { class: 'leave', text: 'Farewell.', onclick: () => { if (t.bye) return closeTalk(); G.sayBubble(n.bye, 6); closeTalk(); } })));
  box.replaceChildren(...[el('div', { class: 'who' }, el('h2', { text: n.n }), el('p', { text: `${n.role} · ${n.k === 'h' ? 'known to history' : 'composite character'}` })), el('div', { class: 'wbtns' }, listen(() => t.text, t.id), el('button', { class: 'x', 'aria-label': 'End conversation', onclick: closeTalk }, svg(I.x))), sayEl,
    t.src || t.ent ? el('p', { class: 'src' }, t.src || '', t.ent ? el('button', { text: `Read: ${ENTRIES[t.ent].n}`, onclick: () => { const k = t.ent; closeTalk(); showCard(k, false); } }) : null) : null, el('ul', { class: 'opts' }, opts),
    sample ? el('form', { id: 'ask', onsubmit: ev => { ev.preventDefault(); ask(ev.target.firstChild, sayEl); } }, el('input', { type: 'text', maxlength: 300, 'aria-label': `Ask ${n.n} anything`, placeholder: 'Or ask in your own words', autocomplete: 'off', disabled: t.busy }), el('button', { class: 'quiet', text: 'Ask', disabled: t.busy })) : null].filter(Boolean));
  box.hidden = false; box.scrollTop = 0; if (focus && !document.body.classList.contains('touch')) box.querySelector('.opts button')?.focus({ preventScroll: true });
}
async function ask(input, out) {
  const t = hud.talk, q = input.value.trim(); if (!q || t.busy) return; hush(); t.busy = true; t.src = t.ent = null; input.value = ''; input.disabled = true; out.textContent = '…'; $('talk').scrollTop = 0; t.log.push({ role: 'user', content: q });
  const msgs = t.log.slice(-9); while (msgs[0].role !== 'user') msgs.shift(); const send = msgs.map((m, i) => i ? m : { role: 'user', content: `${CHAT(t.n)}\n\nThe traveller says: ${m.content}` }); t.ab = new AbortController();
  try { const r = await sample(send, { cache: false, signal: t.ab.signal, onText: ({ text }) => { if (hud.talk === t) out.textContent = text; } }); t.log.push({ role: 'assistant', content: r.text }); t.text = r.text; t.src = 'Improvised by Claude in character. Not a quotation.'; }
  catch (e) { t.log.pop(); if (e?.code === 'not_granted') { sample = null; t.text = 'I did not follow that. Perhaps choose one of the questions I know how to answer.'; } else t.text = e?.code === 'rate_limited' ? 'One moment, friend. So many questions at once! Ask me again shortly.' : 'The noise of the crowd swallowed that. Say it again?'; }
  t.busy = false; if (hud.talk === t) renderTalk(); 
}

// ── Notes and prompts ─────────────────────────────────────
export function whisper(text, id) { noteId = id; $('ntext').textContent = text; $('nmore').hidden = !id; const n = $('note'); n.hidden = true; void n.offsetWidth; n.hidden = false; noteT = 13; audio.ui('whisper'); }
export function bubble(text, sec = 5) { const b = $('bubble'); b.textContent = text; b.hidden = false; bubT = sec; }
export function prompt(p) { const a = $('act'), k = p ? p.kind + p.text : ''; if (k === last) return; last = k; a.hidden = !p; if (p) { $('acttext').textContent = p.text; a.className = p.kind; } }
export function place(name, meta) { if ($('pname').textContent !== name) $('pname').textContent = name; if ($('pmeta').textContent !== meta) $('pmeta').textContent = meta; }
export function guide(g) { $('guide').hidden = !g; if (!g) return; $('gname').textContent = g.label; $('gdist').textContent = g.dist; $('gskip').hidden = !g.walk; }
export function tickHud(dt) { if (noteT > 0 && (noteT -= dt) <= 0) $('note').hidden = true; if (bubT > 0 && (bubT -= dt) <= 0) $('bubble').hidden = true; }

// ── Overlay drawing ───────────────────────────────────────
const HO = a => `rgba(127,227,238,${a})`, GO = a => `rgba(236,192,122,${a})`;
export function drawHud(s) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); if (hud.open) return; const F = '"Commissioner","Segoe UI",sans-serif'; ctx.textBaseline = 'middle';
  const text = (t, x, y, col, size = 14, al = 'center', w = 500) => { ctx.font = `${w} ${size}px ${F}`; ctx.textAlign = al; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(4,18,28,.62)'; ctx.lineJoin = 'round'; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); };
  // Compass band.
  const narrow = W < 760, cw = narrow ? W - 28 : Math.min(460, W * 0.36), cx = W / 2, cy = narrow ? 86 : 28, span = narrow ? 100 : 110, px = cw / span; if (!(narrow && (hud.card || hud.talk))) {
    const ed = x => clamp((cw / 2 - Math.abs(x - cx)) / 44), rel = b => { let d = b - s.head; d = ((d + 540) % 360) - 180; return cx + d * px; };
    for (let b = 0; b < 360; b += 15) { const x = rel(b), a = ed(x); if (Math.abs(x - cx) > cw / 2) continue; ctx.globalAlpha = a; if (b % 45 === 0) text(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][b / 45], x, cy, '#f1f5f3', b % 90 ? 13 : 15); else { ctx.fillStyle = 'rgba(241,245,243,.65)'; ctx.fillRect(x - 0.5, cy - 4, 1, 8); } }
    let used = []; for (const m of s.marks) { const x = rel(m.b), a = ed(x); if (Math.abs(x - cx) > cw / 2) continue; ctx.globalAlpha = a * (m.goal ? 1 : 0.95); ctx.fillStyle = m.goal ? GO(1) : HO(1); ctx.beginPath(); ctx.moveTo(x, cy + 13); ctx.lineTo(x - 4, cy + 20); ctx.lineTo(x + 4, cy + 20); ctx.fill(); if (Math.abs(x - cx) < 34 && !used.length) { used.push(1); if (!s.guiding) text(`${m.n}, ${m.d} m`, cx, cy + 34, '#dff4f6', 13); } }
    ctx.globalAlpha = 1;
  }
  // Points in the world.
  const boxes = []; for (const p of s.points) {
    const c = p.person ? GO : HO; ctx.globalAlpha = p.a; const { x, y } = p; ctx.strokeStyle = c(1); ctx.fillStyle = c(1); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); p.seen ? ctx.fill() : ctx.stroke(); if (!p.seen) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fill(); }
    if (p.label) { ctx.font = `500 14px ${F}`; const w = ctx.measureText(p.label).width, r = [x - w / 2 - 6, y - 32, w + 12, 20]; if (r[0] > 4 && r[0] + r[2] < W - 4 && !boxes.some(b => r[0] < b[0] + b[2] && b[0] < r[0] + r[2] && r[1] < b[1] + b[3] && b[1] < r[1] + r[3])) { boxes.push(r); text(p.label, x, y - 21, p.person ? '#ffe3b4' : '#e4fafc'); } }
  }
  ctx.globalAlpha = 1;
  // Brackets on the current target close as the analysis completes.
  const t = s.target; if (t) { const c = t.person ? GO : HO, k = t.k, r = t.size * (1.25 - 0.25 * k), q = Math.max(9, r * 0.32); ctx.strokeStyle = c(0.95); ctx.lineWidth = 2; for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.beginPath(); ctx.moveTo(t.x + sx * r, t.y + sy * (r - q)); ctx.lineTo(t.x + sx * r, t.y + sy * r); ctx.lineTo(t.x + sx * (r - q), t.y + sy * r); ctx.stroke(); } if (k > 0 && k < 1) { ctx.fillStyle = c(0.9); ctx.fillRect(t.x - r, t.y + r + 10, 2 * r * k, 2); const y = t.y - r + 2 * r * ((k * 2.2) % 1); ctx.fillStyle = c(0.5); ctx.fillRect(t.x - r, y, 2 * r, 1.5); } }
  if (!hud.talk && !hud.card && !t) { ctx.fillStyle = 'rgba(241,245,243,.75)'; ctx.beginPath(); ctx.arc(W / 2, H / 2, 1.8, 0, 7); ctx.fill(); }
}

// ── Panels ────────────────────────────────────────────────
export function toggle(k) { hud.open === k ? closePanel() : openPanel(k); }
export function closePanel(quiet) { if (!hud.open) return; $('panel').hidden = true; hud.open = null; document.body.classList.remove('paneled'); if (!quiet) { audio.ui('close'); G.focus(); } }
export function openPanel(k, arg) {
  closeCard(); closeTalk(); G.release(); hud.open = k; audio.ui('tap'); const p = $('panel'); p.replaceChildren(el('button', { class: 'x', 'aria-label': 'Close', onclick: () => closePanel() }, svg(I.x)), ...PANELS[k](arg)); p.hidden = false; document.body.classList.add('paneled'); hud.after?.(); hud.after = null; p.querySelector('.x').focus({ preventScroll: true });
}
const head = (t, d) => el('header', {}, el('h2', { id: 'ptitle', text: t }), d ? el('p', { text: d }) : null);
const PANELS = {
  walks() {
    const cur = G.state.walk; return [head('Guided walks', 'A line of light on the ground shows the way. Wander off it whenever you like.'), el('div', { class: 'scroll' }, WALKS.map(w => { const done = w.s.filter(s => G.state.seen[s]).length, on = cur?.id === w.id; return el('section', { class: 'walk' }, el('h3', { text: w.n }), el('button', { class: on ? 'quiet' : 'primary', text: on ? 'End this walk' : done ? 'Continue' : 'Start', onclick: () => { closePanel(); on ? G.stopGuide() : G.startWalk(w.id); } }), el('p', { text: `${w.d} ${done} of ${w.s.length} places found.` })); }))];
  },
  journal(tab = 'places') {
    const S = G.state, body = el('div', { class: 'scroll' }), all = Object.values(ENTRIES), T = { places: 'Places and things', people: 'People', thinkers: 'Thinkers', time: 'Timeline' }, item = (seen, n, f) => el('li', {}, el('button', { class: seen ? 'seen' : 'no', onclick: f }, el('span', { class: 'dot' }), n));
    const R = {
      places: () => Object.keys(THEMES).map(c => { const L = all.filter(e => e.c === c), n = L.filter(e => S.seen[e.id]).length; return el('section', { class: 'group' }, el('h3', {}, THEMES[c], el('small', { text: `${n} of ${L.length} found` })), el('ul', { class: 'items' }, L.map(e => item(S.seen[e.id], e.n, () => showCard(e.id, false))))); }),
      people: () => [['h', 'Known to history'], ['c', 'Composite characters']].map(([k, t]) => el('section', { class: 'group' }, el('h3', {}, t), el('ul', { class: 'items' }, Object.values(NPC).filter(n => n.k === k).map(n => item(S.met[n.id], n.n, () => showCard(n.id, false)))))),
      thinkers: () => THINKERS.map(([n, g, w, q, t]) => el('section', { class: 'think' }, el('div', {}, el('h3', { text: n }), el('p', { class: 'gk', lang: 'el', text: g }), el('small', { text: w })), el('div', {}, el('blockquote', { text: `“${q}”` }), el('p', { text: t })))),
      time: () => el('ul', { class: 'tl' }, TIMELINE.map(([d, n, t, e]) => el('li', { class: n === 'You are here' ? 'here' : /^Still/.test(n) ? 'fut' : '' }, el('time', { text: d }), el('div', {}, el('h3', { text: n }), el('p', { text: t }), el('button', { text: ENTRIES[e].n, onclick: () => showCard(e, false) }))))),
    };
    const tabs = el('div', { class: 'tabs', role: 'tablist' }), show = k => { for (const b of tabs.children) b.setAttribute('aria-selected', b.dataset.k === k); body.replaceChildren(...[R[k]()].flat()); body.scrollTop = 0; }; for (const k in T) tabs.append(el('button', { role: 'tab', 'data-k': k, text: T[k], onclick: () => show(k) })); show(tab);
    return [head('Journal', `${Object.keys(S.seen).length} of ${all.length} places and things found, ${Object.keys(S.met).length} of ${Object.keys(NPC).length} people met. Open any line to read it.`), tabs, body];
  },
  settings() {
    const S = G.state.set, seg = (k, o) => { const s = el('div', { class: 'seg' }, Object.entries(o).map(([v, t]) => el('button', { text: t, 'aria-pressed': String(S[k]) === v, onclick: e => { G.set(k, v === 'true' ? true : v === 'false' ? false : v); for (const b of s.children) b.setAttribute('aria-pressed', b === e.currentTarget); } }))); return s; }, row = (t, d, c) => el('div', { class: 'set' }, el('div', {}, t, el('small', { text: d })), c), OO = { true: 'On', false: 'Off' };
    const hr = el('small', { text: clock(G.hour()) }), slider = el('input', { type: 'range', min: 5, max: 23.5, step: 0.05, value: G.hour(), 'aria-label': 'Time of day', oninput: e => { G.setHour(+e.target.value); hr.textContent = clock(+e.target.value); } }), sens = el('input', { type: 'range', min: 0.3, max: 2, step: 0.05, value: S.sens, 'aria-label': 'Look speed', oninput: e => G.set('sens', +e.target.value) });
    let armed = false; const clear = el('button', { class: 'quiet', text: 'Empty my journal', onclick: e => { if (!armed) { armed = true; e.target.textContent = 'Press again to empty it'; } else { G.reset(); e.target.textContent = 'Journal emptied'; } } }); const K = [['W A S D', 'Walk'], ['Shift', 'Hurry'], ['Mouse', 'Look around'], ['E', 'Scan or talk'], ['F', 'Scan view'], ['M', 'Map'], ['G', 'Guided walks'], ['J', 'Journal'], ['H', 'Take the glasses off'], ['Esc', 'Close']];
    return [head('Settings'), el('div', { class: 'scroll' }, el('div', { class: 'set' }, el('div', {}, 'Time of day', hr), slider), row('Let time pass', 'An hour takes about four minutes', seg('flow', OO)), row('Sound', 'City, birds, wind and glasses', seg('sound', OO)), row('Lyre music', 'Improvised in the ancient Dorian mode', seg('music', OO)), row('Facts as you walk', 'Short notes about where you are', seg('notes', OO)), row('Look speed', 'Mouse and touch', sens), row('Walking sway', 'Gentle camera movement', seg('bob', OO)), row('Picture quality', 'Automatic lowers detail if your device struggles', seg('q', { auto: 'Automatic', low: 'Low', medium: 'Medium', high: 'High' })),
      el('h3', { text: 'Controls', style: 'margin:22px 0 4px;font-size:1.3rem' }), el('div', { class: 'keys' }, K.map(([k, t]) => el('div', {}, el('kbd', { text: k }), t))), clear, el('p', { class: 'foot', text: 'About this reconstruction: the city is built at true scale from excavation plans and ancient descriptions. Where evidence runs out we have guessed, and every scan says how sure it is. Conversations are modern writing; a line under each answer names the ancient text behind it, or says that it is invented.' }))];
  },
  map() {
    const big = world.scans.filter(s => s.big), wrap = el('div', { id: 'mapw' }), box = el('div', { id: 'mapc' }), cv = el('canvas', { 'aria-label': 'Map of Athens' }), sel = el('div', { id: 'msel', hidden: true }), list = el('div', { id: 'mlist' }), V = { all: ['Whole city', 60, 100, 590], agora: ['Agora', -20, 0, 175], acro: ['Acropolis', 330, 400, 225] }; let v = 'all', pick = null, hits = [];
    const btns = big.map(s => el('button', { 'aria-pressed': false, onclick: () => choose(s) }, ENTRIES[s.id].n)), choose = s => { pick = s; big.forEach((b, i) => btns[i].setAttribute('aria-pressed', b === s)); const inV = Math.abs(s.p.x - V[v][1]) < V[v][3] && Math.abs(s.p.z - V[v][2]) < V[v][3]; if (!inV) setV('all'); sel.hidden = false; sel.replaceChildren(el('b', { text: ENTRIES[s.id].n }), el('button', { class: 'quiet', text: 'Walk there', onclick: () => { closePanel(); G.guideTo(s.id); } }), el('button', { class: 'primary', text: 'Jump there', onclick: () => { closePanel(); G.jump(s.id); } })); draw(); };
    const tabs = el('div', { class: 'tabs' }), setV = k => { v = k; for (const b of tabs.children) b.setAttribute('aria-selected', b.dataset.k === k); draw(); }; for (const k in V) tabs.append(el('button', { 'data-k': k, text: V[k][0], onclick: () => setV(k) }));
    const draw = () => { const w = box.clientWidth, h = box.clientHeight; if (!w) return; const r = Math.min(2, devicePixelRatio || 1); cv.width = w * r; cv.height = h * r; hits = drawMap(cv.getContext('2d'), w, h, r, V[v], big, pick); };
    cv.addEventListener('click', e => { const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let m = null, d = 26; for (const q of hits) { const D = Math.hypot(q.x - x, q.y - y); if (D < d) { d = D; m = q; } } if (m) choose(m.s); });
    box.append(cv, sel); list.append(el('ul', {}, btns.map(b => el('li', {}, b)))); wrap.append(box, list); hud.after = () => { setV('all'); hud.redraw = draw; }; return [head('Map'), tabs, wrap];
  },
};
export const clock = h => { const H = Math.floor(h), m = Math.floor((h - H) * 60), day = h < 5 ? 'night' : h < 7.2 ? 'dawn' : h < 11 ? 'morning' : h < 13.5 ? 'midday' : h < 17.4 ? 'afternoon' : h < 19.4 ? 'evening' : 'night'; return `${H}:${String(m).padStart(2, '0')}, ${day}`; };

// Shaded relief drawn from the same heightfield you walk on.
let relief = null;
function reliefTile() {
  if (relief) return relief; const n = 420, X = -520, S = 1200 / n, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), d = im.data;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = X + i * S, z = X + j * S, h = height(x, z), sh = clamp(0.62 + (h - height(x + 4, z + 4)) * 0.075, 0.25, 1.15), t = clamp((h + 15) / 125), k = (j * n + i) * 4; d[k] = (38 + 62 * t) * sh; d[k + 1] = (66 + 74 * t) * sh; d[k + 2] = (78 + 66 * t) * sh; d[k + 3] = 255; } g.putImageData(im, 0, 0); return relief = c;
}
function drawMap(g, w, h, r, [, mx, mz, half], big, pick) {
  g.setTransform(r, 0, 0, r, 0, 0); g.fillStyle = '#152a34'; g.fillRect(0, 0, w, h); const s = half > 400 ? Math.min(w, h) / (2 * half) : Math.max(Math.min(w, h) / (2 * half), Math.max(w, h) / 1200), P = (x, z) => [w / 2 + (x - mx) * s, h / 2 + (z - mz) * s]; g.imageSmoothingQuality = 'high'; const o = P(-520, -520); g.drawImage(reliefTile(), o[0], o[1], 1200 * s, 1200 * s);
  g.strokeStyle = 'rgba(240,222,184,.55)'; g.lineJoin = g.lineCap = 'round'; for (const k in ROADS) { g.lineWidth = Math.max(1, ROADS[k].w * s * 0.8); g.beginPath(); ROADS[k].p.forEach((p, i) => { const q = P(...p); i ? g.lineTo(...q) : g.moveTo(...q); }); g.stroke(); }
  g.fillStyle = 'rgba(214,150,106,.62)'; for (const H of world.houses) { g.save(); g.translate(...P(H[0], H[1])); g.rotate(-H[2]); g.fillRect(-H[3] * s / 2, -H[4] * s / 2, H[3] * s, H[4] * s); g.restore(); }
  g.strokeStyle = 'rgba(241,245,243,.5)'; g.lineWidth = 1.5; g.beginPath(); ACRO.forEach((p, i) => { const q = P(...p); i ? g.lineTo(...q) : g.moveTo(...q); }); g.closePath(); g.stroke();
  g.font = '500 14px Commissioner,"Segoe UI",sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; const used = [], hits = [], Q = big.map(b => ({ s: b, x: P(b.p.x, b.p.z)[0], y: P(b.p.x, b.p.z)[1] })).filter(q => q.x > 6 && q.y > 6 && q.x < w - 6 && q.y < h - 6).sort((a, b) => (b.s === pick) - (a.s === pick)); used.push([w - 40, 8, 32, 40]);
  for (const q of Q) { const on = q.s === pick, seen = G.state.seen[q.s.id]; g.beginPath(); g.arc(q.x, q.y, on ? 8 : 5.5, 0, 7); g.fillStyle = seen || on ? '#7fe3ee' : '#10222c'; g.fill(); g.strokeStyle = '#7fe3ee'; g.lineWidth = 2; g.stroke(); hits.push(q); used.push([q.x - 8, q.y - 8, 16, 16]); }
  for (const q of Q) { const n = ENTRIES[q.s.id].n, m = g.measureText(n).width; for (const [dx, dy] of [[0, -17], [0, 18], [m / 2 + 13, 0], [-m / 2 - 13, 0]]) { const R = [q.x + dx - m / 2 - 3, q.y + dy - 9, m + 6, 18]; if (R[0] < 2 || R[0] + R[2] > w - 2 || R[1] < 2 || used.some(b => R[0] < b[0] + b[2] && b[0] < R[0] + R[2] && R[1] < b[1] + b[3] && b[1] < R[1] + R[3])) continue; used.push(R); g.lineWidth = 3.5; g.strokeStyle = 'rgba(6,18,26,.8)'; g.strokeText(n, q.x + dx, q.y + dy); g.fillStyle = '#f1f5f3'; g.fillText(n, q.x + dx, q.y + dy); break; } }
  const me = G.me(), q = P(me.x, me.z); g.save(); g.translate(clamp(q[0], 12, w - 12), clamp(q[1], 12, h - 12)); g.rotate(-me.yaw); g.fillStyle = '#ecc07a'; g.strokeStyle = '#06121a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.closePath(); g.stroke(); g.fill(); g.restore();
  g.fillStyle = '#f1f5f3'; g.beginPath(); g.moveTo(w - 24, 26); g.lineTo(w - 29, 40); g.lineTo(w - 19, 40); g.fill(); g.fillText('N', w - 24, 16); return hits;
}
