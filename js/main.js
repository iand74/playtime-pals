import { MODES, TEAM, DASH_CD, createGame, step, moveBody } from './sim.js';
import { getMap } from './maps.js';
import { PARTS, KEYS, randomLook, cleanLook, drawChar, drawWorld } from './draw.js';
import { hostRoom, joinRoom, cleanCode, MAX } from './net.js';

const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pick = a => a[Math.floor(Math.random() * a.length)];
const NICK = ['Biscuit', 'Rocket', 'Pickle', 'Comet', 'Noodle', 'Turbo', 'Waffle', 'Pebble', 'Ziggy', 'Mango', 'Sprout', 'Jellybean', 'Doodle', 'Bandit', 'Marble', 'Crumpet'];
const BOTS = ['Alfie', 'Maya', 'Theo', 'Priya', 'Ollie', 'Zara', 'Finn', 'Amara', 'Leo', 'Poppy', 'Kofi', 'Isla', 'Sami', 'Ruby', 'Jude', 'Mei'];
const EMOTES = ['👋', '😂', '😱', '😜'];
const cleanName = (s, d = 'Player') => String(s ?? '').replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, 12) || d;

// ---------- saved choices ----------
let me = { name: pick(NICK), look: randomLook() }, setup = { mode: 'hide', place: 'park', level: 'normal', bots: 5 }, muted = false;
try { const s = JSON.parse(localStorage.getItem('playtime-pals') || '{}'); if (s.me) me = { name: cleanName(s.me.name), look: cleanLook(s.me.look) }; if (s.setup) setup = cleanSetup(s.setup); } catch {}
function save() { try { localStorage.setItem('playtime-pals', JSON.stringify({ me, setup })); } catch {} }
function cleanSetup(s) { return { mode: MODES[s?.mode] ? s.mode : 'hide', place: s?.place === 'school' ? 'school' : 'park', level: ['easy', 'normal', 'hard'].includes(s?.level) ? s.level : 'normal', bots: Math.max(0, Math.min(7, s?.bots | 0)) }; }

// ---------- sound ----------
let ac;
function tone(f, t = .12, type = 'triangle', v = .12, slide = 0, at = 0) {
  if (muted || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, n); if (slide) o.frequency.linearRampToValueAtTime(f + slide, n + t);
  g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + t); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + t);
}
const tune = (l, gap = .1) => l.forEach((f, i) => tone(f, .18, 'triangle', .12, 0, i * gap));
const SOUND = { go: () => tune([523, 659, 784]), dash: () => tone(300, .15, 'sine', .08, 500), tag: () => tone(660, .16, 'square', .06, -260), found: () => tune([700, 500]), stuck: () => tone(240, .25, 'sawtooth', .06, -120), free: () => tune([500, 750]), red: () => tone(200, .3, 'square', .07), green: () => tone(720, .18), caught: () => tone(300, .3, 'sawtooth', .05, -150), home: () => tune([660, 880]), grab: () => tune([600, 800, 600]), point: () => tune([523, 659, 784, 1046]), warn: () => tune([880, 880, 880], .14), claim: () => tone(620, .08), burn: () => tone(180, .5, 'sawtooth', .08, -100), end: () => tune([523, 659, 784, 1046, 784, 1046], .12) };
addEventListener('pointerdown', () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch {} });

// ---------- screens ----------
let screen = 'home', room = null, guests = new Map(), lobby = null; // lobby: what a guest was last told
function show(id) { screen = id; for (const s of ['home', 'look', 'door', 'setup', 'game']) $(s).hidden = s !== id; scrollTo(0, 0); if (id === 'setup') paintSetup(); }
function portrait(cv, look, o = {}) { const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.translate(cv.width / 2, cv.height * .9); const s = cv.height / 98; c.scale(s, s); drawChar(c, look, o); }
$('name').value = me.name;
$('name').oninput = () => { me.name = cleanName($('name').value); save(); };
$('name').onblur = () => { $('name').value = me.name; };
$('dice').onclick = () => { me.name = $('name').value = pick(NICK.filter(n => n !== me.name)); save(); };
$('lookBtn').onclick = () => { buildParts(); show('look'); };
$('shuffle').onclick = () => { me.look = randomLook(); save(); buildParts(); };
document.querySelectorAll('.back[data-to]').forEach(b => { b.onclick = () => show(b.dataset.to); });
function radio(box, opts, get, set) { // opts: [value, label, colour?]
  box.setAttribute('role', 'radiogroup'); box.replaceChildren(...opts.map(([v, label, col]) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', get() === v);
    if (col) { b.style.background = col; b.setAttribute('aria-label', label); } else b.textContent = label;
    b.onclick = () => { set(v); [...box.children].forEach(x => x.setAttribute('aria-checked', x === b)); }; return b;
  }));
}
const COLOURS = { skin: ['Fair', 'Light', 'Tan', 'Brown', 'Dark brown', 'Deep brown'], hairColor: ['Black', 'Brown', 'Light brown', 'Blonde', 'Red', 'Pink', 'Blue', 'Green'], top: ['Red', 'Orange', 'Yellow', 'Green', 'Teal', 'Blue', 'Purple', 'Pink', 'White'], bottoms: ['Navy', 'Charcoal', 'Brown', 'Green', 'Plum', 'Sand'] };
function buildParts() {
  $('parts').replaceChildren(...KEYS.map((k, i) => {
    const f = document.createElement('fieldset'), l = document.createElement('legend'), d = document.createElement('div'), P = PARTS[k];
    l.textContent = P.label; d.className = P.color ? 'swatches' : 'seg'; d.setAttribute('aria-label', P.label);
    radio(d, P.opts.map((o, n) => P.color ? [n, COLOURS[k][n], o] : [n, o]), () => me.look[i], v => { me.look[i] = v; save(); }); f.append(l, d); return f;
  }));
}

// ---------- choosing a game ----------
const ICONS = {
  hide: '<path d="M6 32c0-6 3-9 6-9 0-5 4-8 9-8s9 3 9 8c3 0 6 3 6 9z"/><circle cx="17" cy="24" r=".8"/><circle cx="25" cy="24" r=".8"/>',
  tag: '<path d="M15 34V20l-6-4c-3-2-1-6 2-4l6 4V8c0-4 5-4 5 0v8l8 3c3 1 4 3 4 6v9"/>',
  mud: '<path d="M4 34c4-5 28-5 32 0M14 30V20l6-4 6 4v10M8 16l6 4M32 16l-6 4"/><circle cx="20" cy="9" r="4"/>',
  lights: '<rect x="13" y="4" width="14" height="32" rx="4"/><circle cx="20" cy="11" r="3"/><circle cx="20" cy="20" r="3"/><circle cx="20" cy="29" r="3"/>',
  flag: '<path d="M10 36V5M10 6c8-4 12 4 22 0v14c-10 4-14-4-22 0"/>',
  lava: '<path d="M20 4c2 7 10 10 10 19a10 10 0 0 1-20 0c0-4 2-6 4-8 1 3 2 4 4 4 1-5 0-10 2-15z"/>',
};
const PAINT = ['#FFC928', '#7CCBF3', '#F79AB6', '#9BDC83', '#FFAE66', '#FF8A73'];
// laid out like a real court: 1, then 2-3, then 4, then 5-6
Object.keys(MODES).forEach((m, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.dataset.mode = m; b.setAttribute('role', 'radio'); b.style.setProperty('--c', PAINT[i]); if (i === 0 || i === 3) b.className = 'solo';
  b.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true">${ICONS[m]}</svg>`; b.append(MODES[m].name); b.onclick = () => { setup.mode = m; changed(); }; $('court').append(b);
});
function changed() { setup = cleanSetup(setup); save(); paintSetup(); tellLobby(); }
const maxBots = () => MAX - 1 - guests.size, isGuest = () => room && !room.host;
function roster() { return [{ name: me.name, look: me.look }, ...[...guests.values()]]; }
function paintSetup() {
  const s = isGuest() ? lobby?.setup || setup : setup, g = isGuest();
  $('setupTitle').textContent = g ? 'Next game' : 'Pick a game'; $('setupBack').textContent = room ? 'Leave' : 'Back';
  document.querySelectorAll('#court button').forEach(b => { b.setAttribute('aria-checked', b.dataset.mode === s.mode); b.disabled = !!g; });
  $('how').textContent = MODES[s.mode].how; $('opts').hidden = !!g; $('placeOpt').hidden = !MODES[s.mode].places;
  radio($('place'), [['park', 'Park'], ['school', 'School']], () => setup.place, v => { setup.place = v; changed(); });
  radio($('level'), [['easy', 'Easy'], ['normal', 'Medium'], ['hard', 'Hard']], () => setup.level, v => { setup.level = v; changed(); });
  const n = Math.min(setup.bots, maxBots()); $('bots').textContent = n; const min = guests.size ? 0 : 1; $('less').disabled = n <= min; $('more').disabled = n >= maxBots();
  $('room').hidden = !room;
  if (room) {
    $('roomCode').textContent = room.code; const list = g ? lobby?.players || [] : roster();
    $('roster').replaceChildren(...list.map(p => { const li = document.createElement('li'), c = document.createElement('canvas'); c.width = 180; c.height = 201; portrait(c, p.look, { noShadow: true }); li.append(c, p.name); return li; }));
    $('roomHint').textContent = g ? (lobby?.playing ? 'A round is on. You’ll join the next one.' : `Waiting for ${list[0]?.name || 'the host'} to start.`) : guests.size ? '' : 'Keep this screen open while friends join.';
  }
  $('start').disabled = !!g; $('start').textContent = g ? 'Waiting for the host' : 'Play';
}
$('less').onclick = () => { setup.bots = Math.min(setup.bots, maxBots()) - 1; if (!guests.size) setup.bots = Math.max(1, setup.bots); changed(); };
$('more').onclick = () => { setup.bots = Math.min(setup.bots, maxBots()) + 1; changed(); };
$('solo').onclick = () => { setup.bots = Math.max(1, setup.bots); show('setup'); };
$('setupBack').onclick = () => { leaveRoom(); show('home'); };
$('start').onclick = () => begin();

// ---------- online ----------
$('online').onclick = () => { $('doorMsg').textContent = ''; show('door'); };
function busyDoor(b, msg = '') { $('make').disabled = b; $('joinForm').querySelector('button').disabled = b; $('doorMsg').textContent = msg; }
const tellLobby = () => { if (room?.host) room.all({ k: 'lobby', setup, players: roster(), playing: !!G }); };
$('make').onclick = async () => {
  busyDoor(true, 'Opening your room…');
  try {
    room = await hostRoom({
      onJoin(id, d) {
        let name = cleanName(d.name), n = 2; const used = roster().map(p => p.name); while (used.includes(name)) name = cleanName(d.name).slice(0, 10) + ' ' + n++;
        guests.set(id, { name, look: cleanLook(d.look) }); tellLobby(); if (screen === 'setup') paintSetup(); toast(`${name} joined`);
      },
      onLeave(id) {
        const p = guests.get(id); if (!p) return; guests.delete(id); delete inputs[id]; tellLobby(); if (screen === 'setup') paintSetup(); toast(`${p.name} left`);
        const q = G?.players.find(x => x.id === id); if (q) q.ai = true; // an AI friend takes over
      },
      onMessage(id, d) {
        const num = v => Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0;
        if (d.k === 'in') inputs[id] = { mx: num(d.x), my: num(d.y), dash: !!d.d || !!inputs[id]?.dash, at: performance.now() };
        if (d.k === 'emote' && EMOTES[d.i | 0]) feel(id, EMOTES[d.i | 0]);
      },
    });
    busyDoor(false); show('setup');
  } catch (e) { busyDoor(false, e.message); }
};
$('code').oninput = () => { $('code').value = cleanCode($('code').value); };
$('joinForm').onsubmit = async e => {
  e.preventDefault(); const code = cleanCode($('code').value); if (code.length < 4) { busyDoor(false, 'Room codes have 4 letters.'); return; } $('code').blur();
  busyDoor(true, 'Joining…');
  try { room = await joinRoom(code, me, { onMessage: fromHost, onLost: msg => { room = lobby = null; endGame(); show('door'); $('doorMsg').textContent = msg; } }); busyDoor(false); if (screen !== 'game') show('setup'); }
  catch (err) { busyDoor(false, err.message); }
};
function leaveRoom() { room?.close(); room = lobby = null; guests = new Map(); for (const k in inputs) delete inputs[k]; }
$('share').onclick = async () => {
  const url = `${location.origin}${location.pathname}?room=${room.code}`;
  try { if (navigator.share) await navigator.share({ title: 'Playtime Pals', text: `Come and play! Room code ${room.code}`, url }); else { await navigator.clipboard.writeText(url); $('share').textContent = 'Link copied'; setTimeout(() => { $('share').textContent = 'Share'; }, 1800); } } catch {}
};
const q = cleanCode(new URLSearchParams(location.search).get('room')); if (q.length === 4) { show('door'); $('code').value = q; $('doorMsg').textContent = `Tap Join to play in room ${q}. You’ll be ${me.name}.`; }

// guests rebuild the host's game from small snapshots
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const pack = g => ({ k: 's', ph: g.phase, t: r2(g.t), x: g.x, p: g.players.map(p => [r1(p.x), r1(p.y), r1(p.vx), r1(p.vy), r2(p.dir), p.role === 'it' ? 1 : 0, (p.out ? 1 : 0) | (p.frozen ? 2 : 0) | (p.carry ? 4 : 0), r2(p.stun), r2(p.seen), r2(p.thaw), Math.round(p.score), r2(p.dashCd), Math.round(p.sp), r2(p.safe), p.done | 0, r2(p.dashT)]) });
function fromHost(d) {
  if (d.k === 'lobby') { lobby = { setup: cleanSetup(d.setup), playing: d.playing, players: d.players.slice(0, MAX).map(p => ({ name: cleanName(p.name), look: cleanLook(p.look) })) }; if (screen === 'setup') paintSetup(); }
  if (d.k === 'start' && MODES[d.mode]) {
    launch({ mode: d.mode, map: getMap(d.map), phase: 'count', t: d.t, x: d.x, events: [], result: null, copy: true, players: d.players.map(p => ({ ...p, name: cleanName(p.name), look: cleanLook(p.look), vx: 0, vy: 0, dashT: 0, dashCd: 0, stun: 0, safe: 0, seen: 0, thaw: 0, score: 0, sp: 0, tx: p.x, ty: p.y, tvx: 0, tvy: 0 })) }, d.you);
  }
  if (!G) return;
  if (d.k === 's' && d.p?.length === G.players.length) {
    G.phase = d.ph; G.t = d.t; G.x = d.x; G.at = performance.now();
    d.p.forEach((a, i) => { const p = G.players[i], mine = p === ME; [p.tx, p.ty, p.tvx, p.tvy] = a; if (!mine) { p.vx = a[2]; p.vy = a[3]; p.dir = a[4]; p.dashT = a[15]; } p.role = a[5] ? 'it' : ''; p.out = !!(a[6] & 1); p.frozen = !!(a[6] & 2); p.carry = !!(a[6] & 4); p.stun = a[7]; p.seen = a[8]; p.thaw = a[9]; p.score = a[10]; p.dashCd = a[11]; p.sp = a[12]; p.safe = a[13]; p.done = a[14]; });
  }
  if (d.k === 'ev') d.l.forEach(event);
  if (d.k === 'end') { G.phase = 'end'; G.result = d.result; finished(); }
  if (d.k === 'emote') bubbles.set(d.id, { text: EMOTES[d.i] || '👋', until: clock + 2.2 });
  if (d.k === 'back') { endGame(); show('setup'); }
}

// ---------- running a round ----------
let G = null, ME = null, clock = 0, last = 0, acc = 0, snapAt = 0, sendAt = 0, avoidIt = [], endAt = 0, lock;
const inputs = {}, bubbles = new Map();
function begin() {
  const list = [{ id: 'me', ...me }, ...[...guests].map(([id, p]) => ({ id, ...p }))], used = list.map(p => p.name), names = BOTS.filter(n => !used.includes(n)).sort(() => Math.random() - .5);
  let n = Math.min(setup.bots, maxBots()); if (list.length + n < 2) n = 1;
  for (let i = 0; i < n; i++) list.push({ id: 'ai' + i, name: names[i], look: randomLook(), ai: true });
  for (const k in inputs) delete inputs[k];
  const g = createGame({ ...setup, players: list, avoidIt }); avoidIt = g.x.its || []; launch(g, 'me');
  if (room) { const base = { k: 'start', mode: g.mode, map: g.mapId, t: g.t, x: g.x, players: g.players.map(p => ({ id: p.id, name: p.name, look: p.look, team: p.team, role: p.role, dir: p.dir, x: p.x, y: p.y })) }; room.playing(true); for (const id of guests.keys()) room.to(id, { ...base, you: id }); tellLobby(); }
}
function launch(g, id) {
  G = g; ME = g.players.find(p => p.id === id) || g.players[0]; bubbles.clear(); endAt = 0; acc = 0; $('end').hidden = true; $('emotes').hidden = true; show('game'); size();
  navigator.wakeLock?.request('screen').then(l => { lock = l; }).catch(() => {});
}
function endGame() { G = ME = null; stick = null; $('stick').hidden = true; lock?.release().catch(() => {}); lock = null; room?.host && room.playing(false); }
$('quit').onclick = () => { if (G?.phase !== 'end' && !confirm(room?.host ? 'End this round for everyone?' : 'Leave this game?')) return; quit(); };
function quit() { if (isGuest()) { leaveRoom(); endGame(); show('home'); return; } endGame(); if (room) { room.all({ k: 'back' }); tellLobby(); } show('setup'); }
$('leave').onclick = quit; $('again').onclick = () => begin();

function feel(id, text) { bubbles.set(id, { text, until: clock + 2.2 }); room?.host && room.all({ k: 'emote', id, i: EMOTES.indexOf(text) }); }
EMOTES.forEach((e, i) => { const b = document.createElement('button'); b.textContent = e; b.onclick = () => { $('emotes').hidden = true; if (!G) return; if (isGuest()) room.send({ k: 'emote', i }); else feel('me', e); }; $('emotes').append(b); });
$('emote').onclick = () => { $('emotes').hidden = !$('emotes').hidden; };
let toastT; function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 1700); }
function event(e) {
  if (!SOUND[e.type]) return;
  if (['dash', 'claim'].includes(e.type)) { if (e.who === ME?.id) SOUND[e.type](); return; }
  SOUND[e.type](); if (e.type === 'end' || e.type === 'green' || e.type === 'red') return;
  const mine = e.who === ME?.id; if (mine && navigator.vibrate) navigator.vibrate(60);
  if (e.text) toast(mine ? ({ found: 'You were found! Help seek.', tag: G.mode === 'tag' ? 'You’re it!' : 'You were caught', stuck: 'You’re stuck! Wait for a friend.', free: 'You’re free!', caught: 'You moved! Back to the start.', home: 'You made it!', grab: 'You have the flag! Run home.', burn: 'You’re out!' })[e.type] || e.text : e.text);
  if (!G.copy && !still && Math.random() < .35) { const p = G.players.find(x => x.id === e.who); if (p?.ai) feel(p.id, e.type === 'home' || e.type === 'free' || e.type === 'point' ? '😜' : pick(['😱', '😂'])); }
}
function finished() {
  endAt = clock; $('blind').hidden = true; $('big').textContent = '';
  const g = G; setTimeout(() => {
    if (G !== g) return; $('endTitle').textContent = g.result.title;
    $('rows').replaceChildren(...g.result.rows.map(r => { const p = g.players.find(x => x.id === r.id), li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = p === ME ? 'You' : p?.name || ''; s.textContent = r.note; li.append(b, s); if (p === ME) li.className = 'me'; return li; }));
    $('again').hidden = !!isGuest(); $('leave').textContent = isGuest() ? 'Leave the room' : 'Pick another game'; $('endHint').textContent = isGuest() ? 'The host picks what’s next.' : ''; $('end').hidden = false;
  }, 1300);
}

// ---------- controls ----------
const keys = new Set(); let stick = null, dashHit = false;
const MOVE = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
addEventListener('keydown', e => { if (screen !== 'game' || !$('end').hidden) return; if (MOVE[e.code]) { keys.add(e.code); e.preventDefault(); } if (e.code === 'Space') { if (!e.repeat) dashHit = true; e.preventDefault(); } });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const W = $('world');
W.addEventListener('pointerdown', e => { if (stick) return; $('emotes').hidden = true; stick = { id: e.pointerId, x: e.clientX, y: e.clientY, mx: 0, my: 0 }; W.setPointerCapture(e.pointerId); const s = $('stick'); s.hidden = e.pointerType === 'mouse'; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.firstChild.style.transform = ''; });
W.addEventListener('pointermove', e => { if (stick?.id !== e.pointerId) return; let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const l = Math.hypot(dx, dy), k = l > 46 ? 46 / l : 1; dx *= k; dy *= k; stick.mx = l < 7 ? 0 : dx / 46; stick.my = l < 7 ? 0 : dy / 46; $('stick').firstChild.style.transform = `translate(${dx}px,${dy}px)`; });
for (const t of ['pointerup', 'pointercancel']) W.addEventListener(t, e => { if (stick?.id === e.pointerId) { stick = null; $('stick').hidden = true; } });
$('dash').addEventListener('pointerdown', e => { e.preventDefault(); dashHit = true; }); $('dash').addEventListener('click', e => { if (e.detail === 0) dashHit = true; });
document.addEventListener('contextmenu', e => { if (screen === 'game') e.preventDefault(); });
function control() { let mx = stick?.mx || 0, my = stick?.my || 0; for (const k of keys) { mx += MOVE[k][0]; my += MOVE[k][1]; } const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; } return { mx, my }; }

// ---------- what to do right now ----------
function status(g, p) {
  const n = g.players.filter(q => q.role !== 'it').length, it = p.role === 'it';
  if (g.phase === 'end') return [g.result?.title || ''];
  if (g.phase === 'count') return [{ hide: it ? 'You’re the seeker' : 'Hide!', tag: it ? 'You’re it!' : 'Get ready to run', mud: it ? 'You’re it! Stick everyone' : 'Get ready to run', lights: 'Run on green only', flag: `You’re on the ${TEAM[p.team]} team`, lava: 'Listen for the cushions' }[g.mode]];
  if (g.mode === 'hide') return [it ? `Find them: ${n} still hiding` : p.seen > .05 ? 'They can see you!' : `Stay hidden: ${n} left`, p.seen > .05 && !it ? 'red' : ''];
  if (g.mode === 'tag') return it ? ['You’re it! Tag someone', 'red'] : [`Keep away! Free for ${Math.round(p.score)}s`];
  if (g.mode === 'mud') { const f = g.players.filter(q => q.frozen).length; return it ? [`Stick them all: ${f} of ${n}`] : p.frozen ? ['Stuck! Wait for a friend', 'amber'] : [f ? `Free your friends: ${f} stuck` : 'Don’t get tagged']; }
  if (g.mode === 'lights') return p.done ? ['You made it!'] : { red: ['Red light! Freeze', 'red'], amber: ['Stop…', 'amber'], green: ['Green light! Run', 'green'] }[g.x.light];
  if (g.mode === 'flag') return [`Red ${g.x.pts[0]}–${g.x.pts[1]} Blue` + (p.carry ? ': run home!' : p.stun > 0 ? ': caught!' : ''), p.carry ? 'amber' : ''];
  if (p.out) return ['You’re out. Watch who wins!'];
  return g.x.step === 'warn' ? [g.x.pads.some(c => c.by === p.id) ? 'Safe! Stay there' : 'Find a cushion!', g.x.pads.some(c => c.by === p.id) ? 'green' : 'amber'] : g.x.step === 'lava' ? ['Lava!', 'red'] : [`Keep moving: ${g.players.filter(q => !q.out).length} left`];
}
const put = (el, t) => { if (el.textContent !== t) el.textContent = t; };
function hud(g) {
  const [t, c = ''] = status(g, ME); put($('status'), t); if ($('status').className !== c) $('status').className = c;
  const left = g.mode === 'lava' ? (g.phase === 'play' && g.x.step === 'warn' ? Math.ceil(g.x.lt) : '') : Math.max(0, Math.ceil(g.t));
  put($('timer'), g.phase === 'play' ? String(left) : ''); $('timer').className = g.phase !== 'play' || left === '' ? 'off' : g.phase === 'play' && g.mode !== 'lava' && left <= 10 ? 'low' : '';
  const blind = g.phase === 'count' && g.mode === 'hide' && ME.role === 'it'; $('blind').hidden = !blind; if (blind) put($('blindNum'), String(Math.max(1, Math.ceil(g.t))));
  put($('big'), g.phase === 'count' && !blind && g.t <= 3 ? String(Math.max(1, Math.ceil(g.t))) : '');
  $('dash').style.setProperty('--cd', Math.min(1, ME.dashCd / DASH_CD)); $('pad').hidden = g.phase === 'end';
}
let dpr = 1; function size() { dpr = Math.min(2, devicePixelRatio || 1); W.width = innerWidth * dpr; W.height = innerHeight * dpr; }
addEventListener('resize', size);

function advance(dt) {
  if (!G) return; const i = control();
  if (!G.copy) {
    inputs.me = { ...i, dash: dashHit }; for (const k of guests.keys()) if (inputs[k] && performance.now() - inputs[k].at > 700) inputs[k].mx = inputs[k].my = 0; acc = Math.min(.25, acc + dt);
    while (acc >= 1 / 60) {
      acc -= 1 / 60; const was = G.phase; step(G, inputs, 1 / 60); for (const k in inputs) inputs[k].dash = false; dashHit = false;
      if (G.events.length) { const l = G.events.splice(0); room && room.all({ k: 'ev', l }); l.forEach(event); }
      if (was !== 'end' && G.phase === 'end') { room && (room.all(pack(G)), room.all({ k: 'end', result: G.result }), room.playing(false)); finished(); }
    }
    if (room && clock - snapAt > .048 && G.phase !== 'end') { snapAt = clock; room.all(pack(G)); }
  } else {
    if (dashHit && !ME.dashCd && ME.sp > 0 && !ME.carry && G.phase === 'play' && Math.hypot(i.mx, i.my) > .1) ME.dashT = .22;
    if (G.phase !== 'end' && (dashHit || clock - sendAt > .045)) { sendAt = clock; room?.send({ k: 'in', x: r2(i.mx), y: r2(i.my), d: dashHit }); }
    dashHit = false; G.t = Math.max(0, G.t - dt); const age = Math.min(.2, (performance.now() - (G.at || performance.now())) / 1000);
    for (const p of G.players) {
      const mine = p === ME, lead = age + (mine ? .06 : 0), x = p.tx + p.tvx * lead, y = p.ty + p.tvy * lead;
      if (mine) { p.dashT = Math.max(0, p.dashT - dt); moveBody(G.map, p, i.mx, i.my, p.sp, dt); }
      const k = Math.hypot(x - p.x, y - p.y) > 130 ? 1 : 1 - Math.exp(-dt * (mine ? (p.sp ? 5 : 14) : 16)); p.x += (x - p.x) * k; p.y += (y - p.y) * k;
    }
  }
}
const cw = W.getContext('2d');
function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (ms - last) / 1000 || 0); last = ms; clock += dt;
  if (screen === 'home' || screen === 'look') portrait($(screen === 'home' ? 'homeChar' : 'lookChar'), me.look, still ? { noShadow: true } : { noShadow: true, blink: clock % 3.4 < .13, phase: clock * 5, walk: screen === 'look' ? .25 : .5, dir: Math.PI / 2 + Math.sin(clock * .8) * .5 });
  if (!G || screen !== 'game') return;
  advance(dt); if (!G) return;
  drawWorld(cw, G, ME, innerWidth, innerHeight, dpr, clock, bubbles); hud(G);
  if (G.phase === 'end' && !$('end').hidden) { const cv = $('winner'), c = cv.getContext('2d'), w = G.players.filter(p => G.result.winners.includes(p.id)).slice(0, 5); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); w.forEach((p, i) => { c.setTransform(2.5, 0, 0, 2.5, cv.width / 2 + (i - (w.length - 1) / 2) * 108, 236 - (still ? 0 : Math.abs(Math.sin(clock * 5 + i)) * 26)); drawChar(c, p.look, { cheer: true, phase: clock * 8, team: p.team, noShadow: true }); }); }
}
requestAnimationFrame(frame);
addEventListener('pagehide', e => { if (!e.persisted && room) leaveRoom(); });
// a hidden host tab gets no animation frames, so keep friends' game moving
let hid = 0; setInterval(() => { if (document.hidden && G && !G.copy && room) { const n = performance.now(); if (hid) { const d = Math.min(.25, (n - hid) / 1000); clock += d; advance(d); } hid = n; } else hid = 0; }, 60);
if (location.hostname === 'localhost') window.__pals = { get G() { return G; }, get ME() { return ME; }, step: d => { for (let i = 0; i < d * 10; i++) { clock += .1; advance(.1); } }, drawChar, setup: s => { Object.assign(setup, s); } };
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
