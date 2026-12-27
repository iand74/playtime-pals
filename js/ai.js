// AI friends. think() returns the same kind of input a thumb on the joystick would.
import { dist, clear, findPath, angDiff } from './maps.js';
import { canSee } from './sim.js';
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const near = (p, l) => l.reduce((b, q) => !b || dist(p, q) < dist(p, b) ? q : b, null);
const STOP = { mx: 0, my: 0 };

function go(g, p, x, y, stop = 14) {
  const b = p.brain, d = Math.hypot(x - p.x, y - p.y);
  if (d < stop) return { ...STOP };
  let tx = x, ty = y;
  if (!clear(g.map, p.x, p.y, x, y, 16)) {
    if (!b.path || g.clock > b.pathAt || Math.hypot(x - b.px, y - b.py) > 90) { b.path = findPath(g.map, p.x, p.y, x, y); b.pathAt = g.clock + rnd(.6, .9); b.px = x; b.py = y; }
    while (b.path.length > 1 && (Math.hypot(b.path[0][0] - p.x, b.path[0][1] - p.y) < 22 || clear(g.map, p.x, p.y, b.path[1][0], b.path[1][1], 16))) b.path.shift();
    [tx, ty] = b.path[0] || [x, y];
  } else b.path = null;
  const l = Math.hypot(tx - p.x, ty - p.y) || 1;
  return { mx: (tx - p.x) / l, my: (ty - p.y) / l };
}
function wander(g, p, stop) {
  const b = p.brain;
  if (!b.w || g.clock > b.wAt || Math.hypot(b.w[0] - p.x, b.w[1] - p.y) < 40) { b.w = [rnd(80, g.map.w - 80), rnd(80, g.map.h - 80)]; b.wAt = g.clock + rnd(2, 5); }
  return go(g, p, ...b.w, stop);
}
// see a lunge start, and maybe dodge it: one decision per lunge, after a human-like delay
function evade(g, p, threats) {
  const b = p.brain, t = threats.find(q => q.lunge > 0 && dist(p, q) < 125);
  if (!t) { if (!threats.some(q => q.lunge > 0)) b.ev = null; return false; }
  if (!b.ev) b.ev = { at: g.clock + g.level.react * .28, yes: Math.random() < g.level.dodge };
  return b.ev.yes && g.clock >= b.ev.at;
}
// commit to a lunge only when lined up; weaker players swing too early or too wide
function strike(g, p, t) {
  const b = p.brain, d = dist(p, t); if (d > 120 || p.cool || p.rec || t.dodge || t.safe) { b.st = null; return false; }
  if (!b.st) b.st = { at: g.clock + g.level.react * rnd(.5, 1.2), range: 76 + rnd(-.3, 1) * 62 * (1 - g.level.aim), off: .25 + (1 - g.level.aim) * .7 };
  if (g.clock < b.st.at || d > b.st.range) return false;
  const a = Math.atan2(t.y + t.vy * .1 - p.y, t.x + t.vx * .1 - p.x); if (angDiff(a, p.dir) > b.st.off) return false; b.st = null; return true;
}
function flee(g, p, threats) {
  const b = p.brain, t = near(p, threats), d = t ? dist(p, t) : 1e9;
  if (d > 330) return wander(g, p);
  if (!b.f || g.clock > b.fAt) {
    let best = -1e9; const a0 = t ? Math.atan2(p.y - t.y, p.x - t.x) : 0; if (!b.f) { b.f = [Math.cos(a0), Math.sin(a0)]; b.fa = a0; }
    for (let i = 0; i < 16; i++) for (const len of [80, 170]) {
      const a = i / 16 * Math.PI * 2, x = p.x + Math.cos(a) * len, y = p.y + Math.sin(a) * len;
      if (x < 25 || y < 25 || x > g.map.w - 25 || y > g.map.h - 25 || !clear(g.map, p.x, p.y, x, y, 16)) continue;
      let s = threats.reduce((m, q) => Math.min(m, Math.hypot(q.x - x, q.y - y)), 1e9) + len * .15;
      s -= Math.hypot(x - g.map.w / 2, y - g.map.h / 2) * .13;               // corners are traps
      if (b.f) s += Math.cos(a - b.fa) * 22;                                  // keep going the same way
      if (s > best) { best = s; b.f = [Math.cos(a), Math.sin(a)]; b.fa = a; }
    }
    b.fAt = g.clock + g.level.react * .8;
  }
  return { mx: b.f[0], my: b.f[1], run: b.sprint = d < (b.sprint ? 230 : 165) && p.stam > (b.sprint ? .3 : .45), act: evade(g, p, threats) };
}
function chase(g, p, targets) {
  const b = p.brain;
  if (!b.t || g.clock > b.tAt || !targets.includes(b.t)) { b.t = near(p, targets); b.tAt = g.clock + .5 + g.level.react * 2; }
  if (!b.t) return wander(g, p);
  const t = b.t, d = dist(p, t), lead = Math.min(.35, d / 500);
  return { ...go(g, p, t.x + t.vx * lead, t.y + t.vy * lead, 4), run: b.sprint = d > 45 && d < 420 && p.stam > (b.sprint ? .06 : .55), act: strike(g, p, t) };
}

const brains = {
  hide(g, p, dt) {
    const b = p.brain, m = g.map, all = b.all || (b.all = [...m.bushes.map(q => [q.x, q.y]), ...m.spots]);
    if (p.role !== 'it') {
      const its = g.players.filter(q => q.role === 'it');
      if (!b.spot) {
        const taken = g.players.filter(q => q !== p && q.brain.spot).map(q => q.brain.spot);
        const ok = all.filter(s => !taken.includes(s) && Math.hypot(s[0] - p.x, s[1] - p.y) < 980 && its.every(q => Math.hypot(s[0] - q.x, s[1] - q.y) > 260));
        b.spot = pick(ok.length ? ok : all);
      }
      const t = near(p, its), d = t ? dist(p, t) : 1e9;
      if (g.phase === 'play' && p.seen > .3 + g.level.react * .5 && d > 70) b.run = g.clock + 2.2;
      if (b.run > g.clock) { b.moved = true; return flee(g, p, its); }
      if (b.moved) { b.moved = false; b.spot = null; return STOP; }
      if (g.phase === 'play' && t && d < 210 && d > 90 && !p.cool && Math.random() < .012 * g.level.aim) return { ...STOP, look: Math.atan2(p.y - t.y, p.x - t.x) + rnd(-.7, .7), act: true };
      return go(g, p, ...b.spot, 10);
    }
    if (g.phase !== 'play') return STOP;
    const heard = g.x.pings.filter(q => q.n > (b.ping || 0) && Math.hypot(q.x - p.x, q.y - p.y) < 470).pop();
    if (heard) { b.ping = heard.n; if (Math.random() < .55 + g.level.aim * .4) { b.goal = [heard.x + rnd(-40, 40), heard.y + rnd(-40, 40)]; b.look = 1; b.stop = 45; b.giveUp = g.clock + 6; b.last = null; } }
    const seen = g.players.filter(q => q.role !== 'it' && canSee(m, p, q));
    if (seen.length) { const q = near(p, seen); b.last = [q.x, q.y]; const l = Math.atan2(q.y - p.y, q.x - p.x); return { ...go(g, p, q.x, q.y, 60), look: l }; }
    if (b.last) { if (Math.hypot(b.last[0] - p.x, b.last[1] - p.y) > 45) return go(g, p, ...b.last, 30); b.last = null; }
    if (!b.todo || !b.todo.length) b.todo = [...all];
    if (!b.goal) {
      const o = b.todo.sort((a, c) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(c[0] - p.x, c[1] - p.y));
      b.goal = o.splice(Math.floor(Math.random() * Math.min(p.id === g.x.its[0] ? 4 : 14, o.length)), 1)[0]; b.look = rnd(.7, 1.3) + g.level.react; b.stop = Math.random() < .75 - g.level.react * .9 ? 45 : 125; // sometimes only a glance b.giveUp = g.clock + 9;
    }
    if (g.clock > b.giveUp) { b.goal = null; return STOP; }
    if (Math.hypot(b.goal[0] - p.x, b.goal[1] - p.y) < b.stop) { b.look -= dt; const bush = b.stop < 50 && !b.did && m.bushes.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 70); if (b.look < 0) { b.goal = null; b.did = false; } if (bush && !p.cool && b.look < .6) { b.did = true; return { ...STOP, act: true }; } return { ...STOP, look: p.dir + dt * 4 }; }
    return go(g, p, ...b.goal, 30);
  },
  tag(g, p) {
    const its = g.players.filter(q => q.role === 'it');
    if (p.role === 'it') return chase(g, p, g.players.filter(q => q.role !== 'it' && !q.safe));
    return flee(g, p, its);
  },
  mud(g, p) {
    const its = g.players.filter(q => q.role === 'it'), run = g.players.filter(q => q.role !== 'it');
    if (p.role === 'it') return chase(g, p, run.filter(q => !q.frozen && !q.safe));
    if (p.frozen) return STOP;
    const t = near(p, its), d = dist(p, t);
    if (d > 130) { const s = near(p, run.filter(q => q.frozen && dist(q, near(q, its)) > 150 - (1 - q.thaw) * 20)); if (s) return go(g, p, s.x, s.y, 34); }
    return flee(g, p, its);
  },
  lights(g, p) {
    const b = p.brain, x = g.x, L = g.level;
    if (b.lane === undefined) { b.lane = p.x; b.pace = rnd(.8, 1); b.go = false; }
    if (x.light !== b.saw) { b.saw = x.light; if (x.light !== 'red') b.at = g.clock + rnd(.6, 1.1) * L.react + .08 + (x.light === 'amber' && Math.random() < L.react * .25 ? .5 : 0); }
    if (b.at !== undefined && g.clock >= b.at) b.go = x.light === 'green';
    if (!b.go) return STOP;
    const o = go(g, p, b.lane, g.map.finish - 40, 5); b.sprint = p.stam > (b.sprint ? .15 : .7);
    return { mx: o.mx * b.pace, my: o.my * b.pace, run: b.sprint && L.aim > .5 };
  },
  flag(g, p) {
    const b = p.brain, mid = g.map.w / 2, { flags } = g.x, base = g.map.bases, side = q => q.x < mid ? 0 : 1;
    const foes = g.players.filter(q => q.team !== p.team && !q.stun), inv = foes.filter(q => side(q) === p.team);
    const dodge = o => { // swerve round the nearest defender instead of running at them
      const e = near(p, foes); if (side(p) === p.team || !e) return o;
      const d = dist(p, e), ex = (e.x - p.x) / (d || 1), ey = (e.y - p.y) / (d || 1), ahead = o.mx * ex + o.my * ey;
      if (d > 230 || ahead < -.3) return { ...o, run: b.sprint = p.stam > (b.sprint ? .32 : .6), act: evade(g, p, foes) };
      if (!b.sd || g.clock > b.sdAt) { b.sd = o.mx * ey - o.my * ex > 0 ? -1 : 1; if (p.y < 130 || p.y > g.map.h - 130) b.sd = (p.y < 130) === (o.mx > 0) ? 1 : -1; b.sdAt = g.clock + 1; }
      const w = d < 120 ? 1.6 : .9, away = d < 90 ? .8 : 0;
      return { mx: o.mx - o.my * b.sd * w - ex * away, my: o.my + o.mx * b.sd * w - ey * away, run: b.sprint = p.stam > (b.sprint ? .3 : .5), act: evade(g, p, foes) };
    };
    if (p.carry) return dodge(go(g, p, base[p.team].x, base[p.team].y, 5));
    const thief = inv.find(q => q.carry);
    if (thief && (p.slot % 3 === 1 || dist(p, thief) < 260)) return { ...go(g, p, thief.x + thief.vx * .3, thief.y, 4), run: p.stam > .1, act: strike(g, p, thief) };
    if (p.slot % 3 === 1) {
      const t = near(p, inv); if (t && dist(t, base[p.team]) < 420) return chase(g, p, [t]);
      if (!b.w || g.clock > b.wAt) { b.w = [base[p.team].x + (p.team ? -1 : 1) * rnd(170, 420), g.map.h / 2 + rnd(-260, 260)]; b.wAt = g.clock + rnd(1.5, 3); }
      return go(g, p, ...b.w, 30);
    }
    if (flags[1 - p.team].by) { const t = near(p, inv); return t ? chase(g, p, [t]) : go(g, p, mid + (p.team ? 120 : -120), g.map.h / 2 + (p.slot - 1) * 160, 60); }
    if (b.via === undefined) b.via = pick([.1, .5, .9]) * g.map.h;
    if (!b.crossed) { const vx = mid + (p.team ? -60 : 60); if (Math.abs(p.x - vx) < 70 && Math.abs(p.y - b.via) < 90) b.crossed = true; return dodge(go(g, p, vx, b.via, 20)); }
    return dodge(go(g, p, flags[1 - p.team].x, flags[1 - p.team].y, 5));
  },
  lava(g, p) {
    const b = p.brain, x = g.x; if (x.step === 'lava') { b.w2 = 0; return STOP; }
    if (b.w2 !== x.wave) { b.w2 = x.wave; b.at = g.clock + rnd(.6, 1.8) * g.level.react; }
    if (g.clock < b.at) return STOP;
    const others = g.players.filter(q => q !== p && !q.out), mine = x.pads.find(c => c.by === p.id);
    if (mine) { const t = near(p, others); if (t && dist(p, t) < 80 && dist(t, mine) < 90) { const a = Math.atan2(t.y - p.y, t.x - p.x); return { mx: Math.cos(a) * .15, my: Math.sin(a) * .15, act: strike(g, p, t) }; } return go(g, p, mine.x, mine.y, 6); }
    const free = near(p, x.pads.filter(c => !c.by && !others.some(q => dist(q, c) < dist(p, c) - 60)));
    if (free) return { ...go(g, p, free.x, free.y, 5), run: p.stam > .2 };
    const c = near(p, x.pads); const t = c.by && g.players.find(q => q.id === c.by);
    if (!t) return { ...go(g, p, c.x, c.y, 5), run: true };
    return { ...go(g, p, t.x, t.y, 4), run: dist(p, t) > 110 && p.stam > .2, act: strike(g, p, t) };
  },
};
export function think(g, p, dt) {
  if (p.out || g.phase === 'count' && g.mode !== 'hide') return STOP;
  if (g.phase === 'count' && p.role === 'it') return STOP;
  return brains[g.mode](g, p, dt);
}
