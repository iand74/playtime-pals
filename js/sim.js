// The rules of every game. Runs on the host (or on your phone when playing AI friends).
import { getMap, mapIdFor, dist, angDiff, clear, collide } from './maps.js';
import { think } from './ai.js';

export const R = 18, REACH = 42, DASH_CD = 3.5;
export const SIGHT = 350, CONE = 0.95, NEAR = 95, BUSH_NEAR = 62;
export const TEAM = ['Red', 'Blue'];
export const MODES = {
  hide: { name: 'Hide and seek', how: 'Hide while the seeker counts. Bushes hide you best. If you are found, you help seek.', places: true, time: 75, count: 12 },
  tag: { name: 'Tag', how: 'Touch someone to pass it on. Whoever stays free the longest wins.', places: true, time: 75, count: 3 },
  mud: { name: 'Stuck in the mud', how: 'Tagged? You are stuck until a friend stands next to you.', places: true, time: 80, count: 3 },
  lights: { name: 'Red light, green light', how: 'Run on green. Freeze on red, or you go back to the start.', time: 90, count: 3 },
  flag: { name: 'Capture the flag', how: 'Grab the other team’s flag and bring it home. First to 3 wins.', time: 150, count: 3 },
  lava: { name: 'The floor is lava', how: 'When the cushions land, claim one. There is always one too few.', time: 240, count: 3 },
};
export const LEVEL = { easy: { speed: .84, react: .5 }, normal: { speed: .95, react: .27 }, hard: { speed: 1.03, react: .13 } };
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
      role: '', team: -1, out: false, frozen: false, score: 0, dashT: 0, dashCd: 0, stun: 0, safe: 0, seen: 0, thaw: 0, carry: false, sp: 0, brain: {} };
  });
  const order = shuffle(g.players.map(p => p.id)).sort((a, b) => (setup.avoidIt || []).includes(a) - (setup.avoidIt || []).includes(b));
  const its = mode === 'hide' ? 1 : n >= (mode === 'mud' ? 7 : 6) ? 2 : 1;
  if (['hide', 'tag', 'mud'].includes(mode)) {
    order.slice(0, its).forEach(id => { byId(g, id).role = 'it'; });
    g.x.its = order.slice(0, its);
    if (mode !== 'hide') g.players.filter(p => p.role === 'it').forEach((p, i) => { p.x = map.spawn[0] + (i ? 40 : -40); p.y = map.spawn[1]; });
    if (mode !== 'hide') { let k = 0; const free = g.players.filter(p => p.role !== 'it'); free.forEach(p => { const a = k++ / free.length * 6.283; p.x = map.spawn[0] + Math.cos(a) * 260; p.y = map.spawn[1] + Math.sin(a) * 230; }); }
  }
  if (mode === 'flag') {
    const humans = shuffle(g.players.filter(p => !p.ai)), bots = g.players.filter(p => p.ai), first = Math.random() < .5 ? 0 : 1;
    [...humans, ...bots].forEach((p, i) => { p.team = (i + first) % 2; p.slot = Math.floor(i / 2); home(g, p); });
    g.x = { flags: map.bases.map(b => ({ x: b.x, y: b.y, by: null })), pts: [0, 0] };
  }
  if (mode === 'lights') { g.players.forEach((p, i) => { p.x = 90 + (map.w - 180) * (n > 1 ? i / (n - 1) : .5); p.y = map.start + 60; p.dir = -Math.PI / 2; }); g.x = { light: 'red', lt: 0, done: 0 }; }
  if (mode === 'lava') g.x = { step: 'calm', lt: 3.5, pads: [], wave: 0, place: n };
  g.players.forEach(p => { collide(map, p, R); p.sp = maxSpeed(g, p); });
  return g;
}
const byId = (g, id) => g.players.find(p => p.id === id);
const say = (g, type, text, who) => g.events.push({ type, text, who });
function home(g, p) { const b = g.map.bases[p.team]; p.x = b.x + (p.team ? 1 : -1) * 40 + rnd(-10, 10); p.y = b.y + ((p.slot || 0) - 1.5) * 90; p.vx = p.vy = 0; p.dir = p.team ? Math.PI : 0; }

export function maxSpeed(g, p) {
  if (p.out || p.frozen || p.stun > 0) return 0;
  if (g.phase === 'end') return 0;
  if (g.phase === 'count') return g.mode === 'hide' && p.role !== 'it' ? 200 : 0;
  let s = 195;
  if (g.mode === 'hide') s = p.role === 'it' ? 212 : 178;
  else if (g.mode === 'tag') s = p.role === 'it' ? 212 : 195;
  else if (g.mode === 'mud') s = p.role === 'it' ? 197 : 194;
  else if (g.mode === 'lights') s = p.done ? 0 : 150;
  else if (g.mode === 'flag') s = p.carry ? 200 : (p.x < g.map.w / 2 ? 0 : 1) === p.team ? 170 : 206;
  return p.ai ? s * g.level.speed : s;
}
// shared with guests so their own character reacts instantly
export function moveBody(map, p, mx, my, speed, dt) {
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  const k = Math.min(1, dt * (l > .05 ? 13 : 20)), s = p.dashT > 0 && speed > 0 ? speed * 2.1 : speed;
  p.vx += (mx * s - p.vx) * k; p.vy += (my * s - p.vy) * k;
  if (speed === 0) p.vx = p.vy = 0;
  p.x += p.vx * dt; p.y += p.vy * dt;
  if (l > .08 && speed > 0) p.dir = Math.atan2(my, mx);
  collide(map, p, R);
}
export function canSee(map, s, p) {
  const d = dist(s, p), bush = map.bushes.some(b => Math.hypot(b.x - p.x, b.y - p.y) < b.r - 6);
  if (d > SIGHT || (bush && d > BUSH_NEAR)) return false;
  if (d > NEAR && angDiff(Math.atan2(p.y - s.y, p.x - s.x), s.dir) > CONE) return false;
  return clear(map, s.x, s.y, p.x, p.y, 0, true);
}

export function step(g, inputs, dt) {
  g.clock += dt;
  if (g.phase === 'end') return;
  g.t -= dt;
  for (const p of g.players) {
    for (const k of ['dashT', 'dashCd', 'stun', 'safe']) p[k] = Math.max(0, p[k] - dt);
    const i = p.ai ? think(g, p, dt) : inputs[p.id] || { mx: 0, my: 0 };
    p.sp = maxSpeed(g, p);
    if (i.dash && !p.dashCd && p.sp > 0 && !p.carry && g.phase === 'play' && Math.hypot(i.mx, i.my) > .1) { p.dashT = .22; p.dashCd = DASH_CD; say(g, 'dash', '', p.id); }
    moveBody(g.map, p, i.mx || 0, i.my || 0, p.sp, dt);
    if (p.ai && i.look !== undefined && p.sp > 0) p.dir = i.look;
  }
  if (g.phase === 'count') {
    if (g.t <= 0) { g.phase = 'play'; g.t = MODES[g.mode].time; say(g, 'go', g.mode === 'hide' ? 'Ready or not, here I come!' : 'Go!'); }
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
  finish(g, w < 0 ? `It’s a draw, ${a} all` : `${TEAM[w]} team wins ${Math.max(a, b)}–${Math.min(a, b)}!`, g.players.filter(p => p.team === w), s.map(p => [p, `${TEAM[p.team]}, ${p.score} ${p.score === 1 ? 'point' : 'points'}`]));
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
      p.seen = its.some(s => !s.stun && canSee(g.map, s, p)) ? p.seen + dt / .5 : Math.max(0, p.seen - dt);
      if (p.seen >= 1) { p.role = 'it'; p.seen = 0; p.stun = 1.5; p.brain = {}; say(g, 'found', `${p.name} was found!`, p.id); }
    }
    if (g.players.every(p => p.role === 'it')) hideEnd(g);
  },
  tag(g, dt) {
    for (const p of g.players) if (p.role !== 'it') p.score += dt;
    for (const s of g.players.filter(p => p.role === 'it' && !p.stun)) {
      const v = g.players.filter(p => p.role !== 'it' && !p.safe && dist(s, p) < REACH).sort((a, b) => dist(s, a) - dist(s, b))[0];
      if (v) { s.role = ''; s.safe = 2.5; v.role = 'it'; v.stun = 1; v.brain = {}; s.brain = {}; say(g, 'tag', `${v.name} is it!`, v.id); }
    }
  },
  mud(g, dt) {
    const run = g.players.filter(p => p.role !== 'it');
    for (const s of g.players.filter(p => p.role === 'it')) for (const p of run)
      if (!p.frozen && !p.safe && dist(s, p) < 37) { p.frozen = true; p.thaw = 0; p.brain = {}; s.score++; say(g, 'stuck', `${p.name} is stuck!`, p.id); }
    for (const p of run) if (p.frozen) {
      const pal = run.find(q => !q.frozen && dist(p, q) < 52);
      p.thaw = pal ? p.thaw + dt / .5 : Math.max(0, p.thaw - dt);
      if (p.thaw >= 1) { p.frozen = false; p.thaw = 0; p.safe = 1.5; pal.score++; say(g, 'free', `${pal.name} freed ${p.name}!`, p.id); }
    }
    if (run.every(p => p.frozen)) mudEnd(g, true);
  },
  lights(g, dt) {
    const x = g.x; x.lt -= dt;
    if (x.lt <= 0) {
      if (x.light === 'red') { x.light = 'green'; x.lt = rnd(1.4, 3.8); say(g, 'green', 'Green light'); }
      else if (x.light === 'green') { x.light = 'amber'; x.lt = .55; }
      else { x.light = 'red'; x.lt = rnd(1.8, 2.8); x.since = 0; say(g, 'red', 'Red light!'); }
    }
    if (x.light === 'red') x.since = (x.since || 0) + dt;
    for (const p of g.players) {
      if (p.done) continue;
      if (x.light === 'red' && x.since > (p.ai ? .2 : .35) && p.y < g.map.start && Math.hypot(p.vx, p.vy) > 28) {
        p.y = g.map.start + 60; p.vx = p.vy = 0; p.stun = .8; p.brain = {}; say(g, 'caught', `${p.name} moved!`, p.id);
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
    for (const d of g.players) if (own(d) && !d.stun) for (const p of g.players)
      if (p.team !== d.team && !own(p) && !p.stun && dist(d, p) < 35) { if (p.carry) drop(p); home(g, p); p.stun = 2.5; p.brain = {}; say(g, 'tag', `${d.name} caught ${p.name}`, p.id); }
    for (const p of g.players) p.vis = own(p);
  },
  lava(g, dt) {
    const x = g.x, live = g.players.filter(p => !p.out);
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { // elbows
      const a = live[i], b = live[j], d = dist(a, b) || .01; if (d < R * 2) { const k = (R * 2 - d) / 2 / d, dx = (a.x - b.x) * k, dy = (a.y - b.y) * k; a.x += dx; a.y += dy; b.x -= dx; b.y -= dy; }
    }
    x.lt -= dt;
    if (x.step === 'warn') for (const c of x.pads) {
      const o = c.by && byId(g, c.by); if (o && Math.hypot(o.x - c.x, o.y - c.y) > 44) c.by = null;
      if (!c.by) { const q = live.filter(p => !x.pads.some(k => k.by === p.id) && Math.hypot(p.x - c.x, p.y - c.y) < 38)[0]; if (q) { c.by = q.id; say(g, 'claim', '', q.id); } }
    }
    if (x.lt > 0) return;
    if (x.step === 'calm') {
      x.step = 'warn'; x.wave++; x.lt = Math.max(2.8, 4.8 - x.wave * .3); x.pads = [];
      const want = Math.max(1, live.length - 1);
      for (let tries = 0; x.pads.length < want && tries < 900; tries++) {
        const c = { x: rnd(110, g.map.w - 110), y: rnd(130, g.map.h - 120), by: null, c: x.pads.length % 6 };
        if (x.pads.every(o => dist(o, c) > 125) && (tries > 500 || live.every(p => dist(p, c) > 80))) x.pads.push(c);
      }
      say(g, 'warn', 'Find a cushion!');
    } else if (x.step === 'warn') {
      x.step = 'lava'; x.lt = 1.8;
      const lost = live.filter(p => !x.pads.some(c => c.by === p.id)), place = live.length - lost.length + 1;
      for (const p of lost) { p.out = true; p.place = place; p.wave = x.wave; }
      if (lost.length) say(g, 'burn', `${names(lost)} ${lost.length === 1 ? 'is' : 'are'} out!`, lost[0].id);
    } else {
      if (live.length <= 1) return lavaEnd(g);
      x.step = 'calm'; x.lt = rnd(1.6, 3.6); x.pads = [];
    }
  },
};
