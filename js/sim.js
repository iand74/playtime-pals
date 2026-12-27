// The rules of every game. Runs on the host (or on your phone when playing AI friends).
import { getMap, mapIdFor, dist, angDiff, clear, collide, rayHit } from './maps.js';
import { think } from './ai.js';

export const R = 18, REACH = 40;
export const SIGHT = 360, CONE = 0.62, NEAR = 70, BUSH_REACH = 74;
export const TEAM = ['Red', 'Blue'];
export const MODES = {
  hide: { name: 'Hide and seek', skill: 'Stealth', how: 'Torchlight finds you faster if you move or stand close. Sprinting makes noise. Throw a stone to draw the seeker away. Seekers must search bushes by hand.', places: true, time: 90, count: 12 },
  tag: { name: 'Tag', skill: 'Timing', how: 'Touching isn’t enough: the tagger has to land a lunge, and a miss leaves them stumbling. Dodge just as they commit. Longest time free wins.', places: true, time: 90, count: 3 },
  mud: { name: 'Stuck in the mud', skill: 'Teamwork', how: 'One clean lunge and you’re stuck. Runners have to stay close for a full second to free you, so pick your moment.', places: true, time: 90, count: 3 },
  lights: { name: 'Red light, green light', skill: 'Control', how: 'You carry momentum, so speed takes time to lose. Start braking on amber. Move on red and you drop back.', time: 100, count: 3 },
  flag: { name: 'Capture the flag', skill: 'Tactics', how: 'Lunge to tag invaders in your half, dodge in theirs. You can’t sprint with the flag. First to 3.', time: 180, count: 3 },
  lava: { name: 'The floor is lava', skill: 'Positioning', how: 'You can see where every platform will be. Hold one when time runs out, and shove rivals off theirs. One too few each wave.', time: 300, count: 3 },
};
export const LEVEL = { easy: { speed: .92, react: .42, dodge: .28, aim: .35 }, normal: { speed: .97, react: .24, dodge: .5, aim: .6 }, hard: { speed: 1, react: .13, dodge: .65, aim: .82 }, expert: { speed: 1.02, react: .06, dodge: .85, aim: .96 } };
const rnd = (a, b) => a + Math.random() * (b - a);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// setup.players: [{id,name,look,ai}]; setup.avoidIt: ids that were It last time
export function createGame(setup) {
  const mode = MODES[setup.mode] ? setup.mode : 'tag', mapId = mapIdFor(mode, setup.place), map = getMap(mapId);
  const g = { mode, mapId, map, level: LEVEL[setup.level] || LEVEL.normal, phase: 'count', t: MODES[mode].count, clock: 0, events: [], x: {}, result: null };
  const n = setup.players.length;
  g.players = setup.players.map((s, i) => {
    const a = i / n * Math.PI * 2;
    return { id: s.id, name: s.name, look: s.look, ai: !!s.ai, x: map.spawn[0] + Math.cos(a) * 85, y: map.spawn[1] + Math.sin(a) * 85, vx: 0, vy: 0, dir: Math.PI / 2,
      role: '', team: -1, out: false, frozen: false, score: 0, stam: 1, tired: false, run: false, lunge: 0, dodge: 0, rec: 0, cool: 0, push: 0, hit: false, stun: 0, safe: 0, seen: 0, thaw: 0, carry: false, brain: {} };
  });
  const order = shuffle(g.players.map(p => p.id)).sort((a, b) => (setup.avoidIt || []).includes(a) - (setup.avoidIt || []).includes(b));
  const its = mode === 'hide' ? 1 : n >= (mode === 'mud' ? 6 : 7) ? 2 : 1;
  if (['hide', 'tag', 'mud'].includes(mode)) {
    order.slice(0, its).forEach(id => { byId(g, id).role = 'it'; });
    g.x.its = order.slice(0, its); if (mode === 'hide') g.x.pings = [];
    if (mode !== 'hide') g.players.filter(p => p.role === 'it').forEach((p, i) => { p.x = map.spawn[0] + (i ? 40 : -40); p.y = map.spawn[1]; });
    if (mode !== 'hide') { let k = 0; const free = g.players.filter(p => p.role !== 'it'); free.forEach(p => { const a = k++ / free.length * 6.283; p.x = map.spawn[0] + Math.cos(a) * 260; p.y = map.spawn[1] + Math.sin(a) * 230; }); }
  }
  if (mode === 'flag') {
    const humans = shuffle(g.players.filter(p => !p.ai)), bots = g.players.filter(p => p.ai), first = Math.random() < .5 ? 0 : 1;
    [...humans, ...bots].forEach((p, i) => { p.team = (i + first) % 2; p.slot = Math.floor(i / 2); home(g, p); });
    g.x = { flags: map.bases.map(b => ({ x: b.x, y: b.y, by: null })), pts: [0, 0] };
  }
  if (mode === 'lights') { g.players.forEach((p, i) => { p.x = 90 + (map.w - 180) * (n > 1 ? i / (n - 1) : .5); p.y = map.start + 60; p.dir = -Math.PI / 2; }); g.x = { light: 'red', lt: 0, done: 0 }; }
  if (mode === 'lava') g.x = { step: 'calm', lt: 4, pads: ring(map, n - 1, 0), wave: 1 };
  g.players.forEach(p => { collide(map, p, R); });
  return g;
}
const byId = (g, id) => g.players.find(p => p.id === id);
const say = (g, type, text, who) => g.events.push({ type, text, who });
function home(g, p) { const b = g.map.bases[p.team]; p.x = b.x + (p.team ? 1 : -1) * 40 + rnd(-10, 10); p.y = b.y + ((p.slot || 0) - 1.5) * 90; p.vx = p.vy = 0; p.dir = p.team ? Math.PI : 0; }

// Platforms sit on an even ring, so nobody gets a lucky one next to them. The last one is dead centre.
function ring(m, n, wave) { return Array.from({ length: Math.max(1, n) }, (_, i) => { const a = i / n * Math.PI * 2 + wave * .7; return n <= 1 ? { x: m.w / 2, y: m.h / 2, by: null } : { x: m.w / 2 + Math.cos(a) * 370, y: m.h / 2 + Math.sin(a) * 270, by: null }; }); }

const BASE = { hide: [150, 158], tag: [168, 172], mud: [170, 166], lights: [118, 118], flag: [165, 165], lava: [165, 165] };
export function maxSpeed(g, p) {
  if (p.out || p.frozen || p.stun > 0 || g.phase === 'end') return 0;
  if (g.phase === 'count' && !(g.mode === 'hide' && p.role !== 'it')) return 0;
  if (g.mode === 'lights' && p.done) return 0;
  let s = BASE[g.mode][p.role === 'it' ? 1 : 0];
  if (g.phase === 'count') s *= 1.15;
  if (p.carry) s = 188;
  if (p.ai && g.mode === 'mud' && p.role === 'it') s *= .84 + .16 * g.level.aim; // gives weaker teammates a chance
  return p.ai ? s * g.level.speed : s;
}
// what the action button does for this player right now
export function action(g, p) {
  if (g.mode === 'hide') return p.role === 'it' ? 'search' : 'throw';
  if (g.mode === 'lights') return '';
  if (g.mode === 'lava') return 'shove';
  if (g.mode === 'flag') return !p.carry && (p.x < g.map.w / 2 ? 0 : 1) === p.team ? 'lunge' : 'dodge';
  return p.role === 'it' ? 'lunge' : 'dodge';
}
// Movement, stamina, lunges and dodges. Guests run the same code so their own character reacts instantly.
export function body(g, p, i, dt) {
  for (const k of ['dodge', 'rec', 'cool', 'push', 'stun', 'safe']) p[k] = Math.max(0, p[k] - dt);
  if (p.lunge > 0 && (p.lunge -= dt) <= 0) { p.lunge = 0; if (!p.hit) p.rec = .8; }
  let mx = i.mx || 0, my = i.my || 0; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  let s = maxSpeed(g, p), did = '';
  if (i.act && s > 0 && g.phase === 'play' && !p.cool && !p.rec && !p.lunge) {
    const a = action(g, p);
    if (a === 'lunge' || a === 'shove') { p.lunge = .2; p.hit = false; p.cool = a === 'shove' ? 1.5 : 1.1; did = a; }
    if (a === 'dodge' && p.stam > .28 && l > .1) { p.dodge = .28; p.stam -= .28; p.cool = .8; did = a; }
    if (a === 'search') { p.rec = .45; p.cool = 1; did = a; }
    if (a === 'throw') { p.cool = 7; did = a; }
  }
  p.run = !!i.run && l > .35 && s > 0 && !p.tired && !p.carry && !p.rec;
  if (g.phase === 'play' || g.mode !== 'hide') p.stam = Math.max(0, Math.min(1, p.stam + (p.run ? -dt / 3.2 : dt / (l > .35 ? 7 : 4.5))));
  if (p.stam <= 0) p.tired = true; else if (p.stam > .3) p.tired = false;
  if (p.run) s *= 1.36;
  if (p.rec > 0) s *= .3;
  let k = p.run ? 7.5 : 11;                                   // a sprint turns wide
  if (g.mode === 'lights') k = l > .05 ? 3.4 : 4.6;           // heavy momentum
  if (s === 0) { p.vx = p.vy = 0; if (p.push) p.push = 0; }
  if (p.push > 0) k = 2.5;
  else if (p.lunge > 0) { mx = Math.cos(p.dir); my = Math.sin(p.dir); s = 420; k = 30; }
  else if (p.dodge > 0) { s = 400; k = 26; if (l) { mx /= Math.min(1, l); my /= Math.min(1, l); } }
  p.vx += (mx * s - p.vx) * Math.min(1, dt * k); p.vy += (my * s - p.vy) * Math.min(1, dt * k);
  p.x += p.vx * dt; p.y += p.vy * dt;
  if (l > .08 && s > 0 && !p.lunge && !p.push) p.dir = Math.atan2(my, mx);
  collide(g.map, p, R);
  return did;
}
const inBush = (m, p) => m.bushes.find(b => Math.hypot(b.x - p.x, b.y - p.y) < b.r - 6);
export function canSee(map, s, p) {
  const d = dist(s, p);
  if (d > SIGHT || (inBush(map, p) && (d > 130 || Math.hypot(p.vx, p.vy) < 45))) return false; // a rustling bush gives you away
  if (d > NEAR && angDiff(Math.atan2(p.y - s.y, p.x - s.x), s.dir) > CONE) return false;
  return clear(map, s.x, s.y, p.x, p.y, 0, true);
}
const ping = (g, x, y, by) => g.x.pings.push({ x: Math.round(x), y: Math.round(y), t: 1.3, by, n: g.x.pn = (g.x.pn || 0) + 1 });
function lungeHit(g, s, targets) { // the first person a lunge reaches, unless they dodge it
  if (s.lunge <= 0 || s.hit) return null;
  const v = targets.filter(p => p !== s && !p.safe && !p.dodge && !p.out && dist(s, p) < REACH).sort((a, b) => dist(s, a) - dist(s, b))[0];
  if (v) { s.hit = true; s.lunge = Math.min(s.lunge, .05); } return v;
}

export function step(g, inputs, dt) {
  g.clock += dt;
  if (g.phase === 'end') return;
  g.t -= dt;
  for (const p of g.players) {
    const i = p.ai ? think(g, p, dt) : inputs[p.id] || { mx: 0, my: 0 }, did = body(g, p, i, dt);
    if (did) say(g, did, '', p.id);
    if (p.ai && i.look !== undefined && !p.stun) p.dir = i.look;
    if (g.mode === 'hide' && g.phase === 'play') {
      if (did === 'throw') { let d = 300; for (const o of g.map.solids) if (o.sight) d = Math.min(d, rayHit(o, p.x, p.y, Math.cos(p.dir), Math.sin(p.dir))); ping(g, p.x + Math.cos(p.dir) * d, p.y + Math.sin(p.dir) * d, 'stone'); }
      if (did === 'search') { const b = g.map.bushes.find(b => Math.hypot(b.x - p.x, b.y - p.y) < BUSH_REACH); if (b) for (const q of g.players) if (q.role !== 'it' && inBush(g.map, q) === b) q.seen = 1; }
      if (p.run && p.role !== 'it' && (p.noise = (p.noise || 0) + dt) > .45) { p.noise = 0; ping(g, p.x, p.y, p.id); }
    }
  }
  if (g.phase === 'count') {
    if (g.t <= 0) { g.phase = 'play'; g.t = MODES[g.mode].time; say(g, 'go', g.mode === 'hide' ? 'Ready or not…' : 'Go!'); }
    return;
  }
  rules[g.mode](g, dt);
  if (g.phase === 'play' && g.t <= 0) timeUp[g.mode](g);
}
function finish(g, title, winners, rows) {
  g.phase = 'end'; g.t = 0;
  g.result = { title, winners: winners.map(p => p.id), rows: rows.map(([p, note]) => ({ id: p.id, note })) };
  say(g, 'end', title);
}
const names = l => l.length === 1 ? l[0].name : l.length === 2 ? `${l[0].name} and ${l[1].name}` : `${l.length} players`;
const wins = l => `${names(l)} ${l.length === 1 ? 'wins' : 'win'}!`;
const secs = s => `${Math.round(s)}s`;

function hideEnd(g) {
  const first = byId(g, g.x.its[0]), left = g.players.filter(p => p.role !== 'it'), rest = g.players.filter(p => p !== first).sort((a, b) => b.score - a.score);
  const rows = rest.map(p => [p, p.role === 'it' ? `Hid for ${secs(p.score)}` : 'Never found']);
  if (!left.length) finish(g, `${first.name} found everyone!`, [first], [[first, 'Seeker'], ...rows]);
  else finish(g, wins(left), left, [...rows, [first, 'Seeker']]);
}
function tagEnd(g) {
  const s = [...g.players].sort((a, b) => b.score - a.score);
  finish(g, `${s[0].name} wins!`, [s[0]], s.map(p => [p, `Free for ${secs(p.score)}`]));
}
function mudEnd(g, all) {
  const its = g.players.filter(p => p.role === 'it'), run = g.players.filter(p => p.role !== 'it').sort((a, b) => b.score - a.score);
  const rr = run.map(p => [p, `Rescued ${p.score}`]), ir = its.map(p => [p, `Stuck ${p.score}`]);
  if (all) finish(g, `${names(its)} stuck everyone!`, its, [...ir, ...rr]); else finish(g, 'The runners win!', run, [...rr, ...ir]);
}
function lightsEnd(g) {
  const s = [...g.players].sort((a, b) => (a.done || 99) - (b.done || 99) || a.y - b.y), w = s.filter(p => p.done === 1);
  finish(g, w.length ? `${w[0].name} wins!` : 'Nobody made it!', w, s.map(p => [p, p.done ? ['1st', '2nd', '3rd'][p.done - 1] || `${p.done}th` : `${Math.max(1, Math.round((p.y - g.map.finish) / 20))} steps away`]));
}
function flagEnd(g) {
  const [a, b] = g.x.pts, w = a === b ? -1 : a > b ? 0 : 1, s = [...g.players].sort((p, q) => (q.team === w) - (p.team === w) || p.team - q.team || q.score - p.score);
  finish(g, w < 0 ? `It’s a draw, ${a} all` : `${TEAM[w]} team wins ${Math.max(a, b)}–${Math.min(a, b)}!`, g.players.filter(p => p.team === w), s.map(p => [p, `${TEAM[p.team]}, ${Math.floor(p.score)} scored, ${Math.round(p.score % 1 * 1000)} caught`]));
}
function lavaEnd(g) {
  const s = [...g.players].sort((a, b) => (a.place || 1) - (b.place || 1)), w = s.filter(p => (p.place || 1) === (s[0].place || 1));
  finish(g, wins(w), w, s.map(p => [p, p.place > 1 ? `Out in wave ${p.wave}` : 'Last one standing']));
}
const timeUp = { hide: hideEnd, tag: tagEnd, mud: g => mudEnd(g, false), lights: lightsEnd, flag: flagEnd, lava: lavaEnd };

const rules = {
  hide(g, dt) {
    const its = g.players.filter(p => p.role === 'it');
    for (const p of g.players) {
      if (p.role === 'it') continue;
      p.score += dt;
      if (p.seen < 1) {
        const s = its.filter(s => !s.stun && canSee(g.map, s, p)).sort((a, b) => dist(a, p) - dist(b, p))[0], v = Math.hypot(p.vx, p.vy);
        p.seen = s ? p.seen + dt * (dist(s, p) < 130 ? 3 : 1.15) * (v > 40 ? 1.7 : .8) : Math.max(0, p.seen - dt * .7);
      }
      if (p.seen >= 1) { p.role = 'it'; p.seen = 0; p.stun = 1.5; p.brain = {}; say(g, 'found', `${p.name} was found!`, p.id); }
    }
    for (const q of g.x.pings) q.t -= dt; g.x.pings = g.x.pings.filter(q => q.t > 0);
    if (g.players.every(p => p.role === 'it')) hideEnd(g);
  },
  tag(g, dt) {
    for (const p of g.players) if (p.role !== 'it') p.score += dt;
    for (const s of g.players.filter(p => p.role === 'it' && !p.stun)) {
      const v = lungeHit(g, s, g.players.filter(p => p.role !== 'it'));
      if (v) { s.role = ''; s.safe = 2.5; v.role = 'it'; v.stun = 1; v.brain = {}; s.brain = {}; say(g, 'tag', `${v.name} is it!`, v.id); }
    }
  },
  mud(g, dt) {
    const run = g.players.filter(p => p.role !== 'it');
    for (const s of g.players.filter(p => p.role === 'it')) { const p = lungeHit(g, s, run.filter(q => !q.frozen)); if (p) { p.frozen = true; p.thaw = 0; p.brain = {}; s.score++; say(g, 'stuck', `${p.name} is stuck!`, p.id); } }
    for (const p of run) if (p.frozen) {
      const pal = run.find(q => !q.frozen && dist(p, q) < 54);
      p.thaw = pal ? p.thaw + dt / 1 : Math.max(0, p.thaw - dt);
      if (p.thaw >= 1) { p.frozen = false; p.thaw = 0; p.safe = 1.5; pal.score++; say(g, 'free', `${pal.name} freed ${p.name}!`, p.id); }
    }
    if (run.every(p => p.frozen)) mudEnd(g, true);
  },
  lights(g, dt) {
    const x = g.x; x.lt -= dt;
    if (x.lt <= 0) {
      if (x.light === 'red') { x.light = 'green'; x.lt = rnd(1.3, 2.7); say(g, 'green', 'Green light'); }
      else if (x.light === 'green') { x.light = 'amber'; x.n = (x.n || 0) + 1; x.lt = Math.max(.6, .95 - x.n * .03); }
      else { x.light = 'red'; x.lt = rnd(1.8, 2.8); x.since = 0; say(g, 'red', 'Red light!'); }
    }
    if (x.light === 'red') x.since = (x.since || 0) + dt;
    for (const p of g.players) {
      if (p.done) continue;
      if (x.light === 'red' && x.since > (p.ai ? .2 : .35) && p.y < g.map.start && Math.hypot(p.vx, p.vy) > 28) {
        p.y = Math.min(g.map.start + 60, p.y + 380); collide(g.map, p, R); p.vx = p.vy = 0; p.stun = 1; p.brain = {}; say(g, 'caught', `${p.name} moved!`, p.id);
      } else if (p.y < g.map.finish) { p.done = ++x.done; say(g, 'home', `${p.name} made it!`, p.id); }
    }
    if (x.done >= Math.min(3, g.players.length)) lightsEnd(g);
  },
  flag(g) {
    const { flags, pts } = g.x, mid = g.map.w / 2, own = p => (p.x < mid ? 0 : 1) === p.team;
    const drop = p => { p.carry = false; const f = flags[1 - p.team], b = g.map.bases[1 - p.team]; f.x = b.x; f.y = b.y; f.by = null; };
    for (const p of g.players) {
      const f = flags[1 - p.team];
      if (!p.carry && !f.by && !p.stun && dist(p, f) < 40) { p.carry = true; f.by = p.id; say(g, 'grab', `${p.name} has the ${TEAM[1 - p.team]} flag!`, p.id); }
      if (p.carry) { f.x = p.x; f.y = p.y; if (dist(p, g.map.bases[p.team]) < 60) { drop(p); pts[p.team]++; p.score++; say(g, 'point', `${TEAM[p.team]} team scores!`, p.id); if (pts[p.team] >= 3) return flagEnd(g); } }
    }
    for (const d of g.players) if (own(d) && !d.stun) {
      const p = lungeHit(g, d, g.players.filter(p => p.team !== d.team && !own(p) && !p.stun));
      if (p) { if (p.carry) drop(p); home(g, p); p.stun = 2.5; p.brain = {}; d.score += .001; say(g, 'tag', `${d.name} caught ${p.name}`, p.id); }
    }
  },
  lava(g, dt) {
    const x = g.x, live = g.players.filter(p => !p.out);
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { // elbows
      const a = live[i], b = live[j], d = dist(a, b) || .01; if (d < R * 2) { const k = (R * 2 - d) / 2 / d, dx = (a.x - b.x) * k, dy = (a.y - b.y) * k; a.x += dx; a.y += dy; b.x -= dx; b.y -= dy; }
    }
    for (const s of live) { const v = lungeHit(g, s, live); if (v) { v.push = .3; v.vx = Math.cos(s.dir) * 520; v.vy = Math.sin(s.dir) * 520; v.lunge = 0; say(g, 'hit', '', v.id); } }
    x.lt -= dt;
    if (x.step !== 'lava') for (const c of x.pads) { // whoever is nearest the middle holds it
      const q = live.filter(p => !p.push && Math.hypot(p.x - c.x, p.y - c.y) < 42).sort((a, b) => dist(a, c) - dist(b, c));
      if (!q.some(p => p.id === c.by)) { c.by = q[0]?.id || null; if (c.by) say(g, 'claim', '', c.by); }
    }
    if (x.lt > 0) return;
    if (x.step === 'calm') { x.step = 'warn'; x.lt = 3; say(g, 'warn', 'Three seconds!'); }
    else if (x.step === 'warn') {
      x.step = 'lava'; x.lt = 1.8;
      const lost = live.filter(p => !x.pads.some(c => c.by === p.id)), place = live.length - lost.length + 1;
      for (const p of lost) { p.out = true; p.place = place; p.wave = x.wave; }
      if (lost.length) say(g, 'burn', `${names(lost)} ${lost.length === 1 ? 'is' : 'are'} out!`, lost[0].id);
    } else {
      if (live.length <= 1) return lavaEnd(g);
      x.wave++; x.step = 'calm'; x.lt = Math.max(1.5, 4 - x.wave * .4); x.pads = ring(g.map, live.length - 1, x.wave);
    }
  },
};
