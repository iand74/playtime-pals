// Builds a new layout for every round from a seed. No drawing or DOM here, so host, guests and tests share it.
// Everyone in a room gets the same seed, so sizes are whole numbers and nothing depends on trig rounding.
const R = (type, x, y, w, h, sight = true) => ({ k: 'rect', type, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), sight });
const C = (type, x, y, r, sight = true) => ({ k: 'circ', type, x: Math.round(x), y: Math.round(y), r, sight });
function dice(seed) { // mulberry32
  const f = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return { f, int: (a, b) => a + Math.floor(f() * (b - a + 1)), pick: l => l[Math.floor(f() * l.length)], yes: (p = .5) => f() < p, mix: l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; } };
}
const THEME = {
  park: { ground: 'grass', bar: ['hedge'], box: ['hut'], low: ['bench'], mix: ['corner', 'bars', 'trees', 'pond', 'corner', 'box', 'bars', 'trees', 'crates', 'thicket', 'corner', 'thicket', 'trees', 'bars'] },
  school: { ground: 'tarmac', bar: ['wall'], box: ['shed'], low: ['bench'], mix: ['corner', 'bars', 'box', 'crates', 'trees', 'corner', 'box', 'bars', 'thicket', 'corner', 'crates', 'trees', 'bars', 'thicket'] },
  yard: { ground: 'tarmac', bar: ['container', 'wall'], box: ['shed', 'container'], low: ['cones'], mix: ['crates', 'bars', 'box', 'corner', 'crates', 'bars', 'box', 'corner', 'thicket', 'crates', 'bars', 'trees', 'corner', 'thicket'] },
};
function outdoor(id, d) {
  const T = THEME[id], cols = 5, rows = 3, top = id === 'school' ? 210 : 0, cw = d.int(290, 350), ch = d.int(330, 390) - (top ? 30 : 0), w = cols * cw, h = rows * ch + top;
  const m = { id, w, h, ground: T.ground, solids: [], bushes: [], spots: [], decor: [], lamps: [], spawn: [Math.round(w / 2), Math.round(top + ch * 1.5)] };
  const bush = (x, y, r = d.int(40, 48)) => { x = Math.round(Math.max(60, Math.min(w - 60, x))); y = Math.round(Math.max(60, Math.min(h - 60, y))); if (m.bushes.every(b => (b.x - x) ** 2 + (b.y - y) ** 2 > 150 ** 2) && !m.solids.some(s => near2(s, x, y) < 34 ** 2)) m.bushes.push({ x, y, r }); };
  if (top) { const bx = d.int(120, w - 680); m.solids.push(R('building', bx, 0, 560, 170)); m.solids.push(R('bins', bx > 300 ? bx - 160 : bx + 640, 60, 80, 44)); bush(70, 80); bush(w - 70, 80); }
  const mix = d.mix(T.mix); let n = 0;
  const F = { // each fits inside its own cell with room to run all the way round it
    corner(x, y) { const t = d.pick(T.bar), a = d.int(150, cw - 100), b = d.int(130, ch - 120), l = d.yes(), u = d.yes(), x0 = x - a / 2, y0 = y - b / 2, k = 38; m.solids.push(R(t, x0, u ? y0 : y0 + b - k, a, k), R(t, l ? x0 : x0 + a - k, y0, k, b)); bush(l ? x0 + k + 58 : x0 + a - k - 58, u ? y0 + k + 58 : y0 + b - k - 58); },
    bars(x, y) { const t = d.pick(T.bar), k = 36; if (d.yes()) { const a = d.int(130, cw - 110), g = d.int(80, Math.floor(ch / 2) - 65), o = d.int(-15, 15); m.solids.push(R(t, x - a / 2 + o, y - g - k / 2, a, k), R(t, x - a / 2 - o, y + g - k / 2, a, k)); } else { const b = d.int(140, ch - 120), g = d.int(72, Math.floor(cw / 2) - 62); m.solids.push(R(t, x - g - k / 2, y - b / 2, k, b), R(t, x + g - k / 2, y - b / 2, k, b)); } if (d.yes(.6)) bush(x, y); },
    box(x, y) { const a = d.int(120, 190), b = d.int(80, 125); m.solids.push(R(d.pick(T.box), x - a / 2, y - b / 2, a, b)); if (d.yes(.7)) bush(x + d.pick([-1, 1]) * (a / 2 + 38), y + d.pick([-1, 1]) * (b / 2 + 40)); },
    trees(x, y) { for (const [i, j] of d.mix([[-75, -90], [80, -70], [-65, 85], [75, 95]]).slice(0, d.int(2, 3))) m.solids.push(C('tree', x + i + d.int(-14, 14), y + j + d.int(-14, 14), 18)); bush(x + d.int(-20, 20), y + d.int(-20, 20)); },
    crates(x, y) { for (const [i, j] of d.mix([[-85, -95], [80, -85], [0, 0], [-80, 95], [85, 85]]).slice(0, d.int(2, 4))) { const a = d.int(56, 74); m.solids.push(R('crate', x + i - a / 2, y + j - 30, a, 60)); } if (d.yes(.4)) bush(x + d.pick([-85, 85]), y); },
    pond(x, y) { m.solids.push(C('pond', x, y, d.int(68, 92), false)); bush(x + d.pick([-110, 110]), y + d.pick([-120, 120])); },
    thicket(x, y) { for (const [i, j] of d.mix([[-85, -95], [85, -80], [0, 20], [-80, 110], [85, 100]]).slice(0, 3)) bush(x + i + d.int(-12, 12), y + j + d.int(-12, 12)); if (d.yes()) m.solids.push(R(T.low[0], x - 50, y - 60, 100, 26, false)); },
  };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = Math.round((c + .5) * cw), y = Math.round(top + (r + .5) * ch);
    if (r === 1 && c === 2) { const t = d.pick(['open', 'low', 'court']); if (t === 'low') m.solids.push(R(T.low[0], x - 50, y - 100, 100, 26, false), R(T.low[0], x - 50, y + 90, 100, 26, false)); if (t === 'court' && id !== 'park') m.decor.push({ t: 'court', x: x - 170, y: y - 110, w: 340, h: 220 }); m.lamps.push([x, y, 340]); continue; }
    F[mix[n++]](x, y); if ((r + c) % 2 === 0 || d.yes(.3)) m.lamps.push([x + d.int(-80, 80), y + d.int(-60, 60), d.int(180, 250)]);
  }
  for (const [x, y] of d.mix([[70, 70], [w - 70, 70], [70, h - 70], [w - 70, h - 70], [w / 2, h - 70], [70, h / 2], [w - 70, h / 2], [w / 2, top + 70]])) if (m.bushes.length < 13) bush(x, y);
  for (const s of m.solids) if (s.sight && s.k === 'rect' && s.type !== 'building') for (const [x, y] of s.w > s.h ? [[s.x + s.w / 2, s.y - 34], [s.x + s.w / 2, s.y + s.h + 34]] : [[s.x - 34, s.y + s.h / 2], [s.x + s.w + 34, s.y + s.h / 2]])
    if (x > 30 && y > 30 && x < w - 30 && y < h - 30 && m.solids.every(o => near2(o, x, y) > 24 ** 2) && m.spots.every(q => (q[0] - x) ** 2 + (q[1] - y) ** 2 > 190 ** 2) && m.bushes.every(q => (q.x - x) ** 2 + (q.y - y) ** 2 > 90 ** 2)) m.spots.push([x, y]);
  m.spots = d.mix(m.spots).slice(0, 9);
  return m;
}
function field(id, d) { // one half is random, the other mirrors it, so neither team gets the better side
  const w = d.int(42, 47) * 40, h = d.int(24, 27) * 40, grass = d.yes(.6), half = [], x1 = 335, gap = Math.floor((w / 2 - 110 - x1) / 2);
  const slots = d.mix([0, 1, 2].flatMap(c => [0, 1, 2].map(r => [c, r]))).slice(0, d.int(5, 7));
  for (const [c, r] of slots) {
    const x = x1 + c * gap, y = h * [.18, .5, .82][r], bar = grass ? 'hedge' : d.pick(['wall', 'container']), t = d.pick(['tall', 'wide', 'crate', 'tree', 'tall', 'wide', 'low']);
    if (t === 'tall') { const b = d.int(110, 200); half.push(R(bar, x - 19, y - b / 2, 38, b)); } if (t === 'wide') { const a = d.int(90, Math.min(130, gap - 85)); half.push(R(bar, x - a / 2, y - 19, a, 38)); }
    if (t === 'crate') half.push(R('crate', x - 34, y - 32, 68, 64)); if (t === 'tree') half.push(C('tree', x, y, 18)); if (t === 'low') half.push(R(grass ? 'bench' : 'cones', x - 50, y - 13, 100, 26, false));
  }
  const spin = d.yes(), mir = o => o.k === 'rect' ? { ...o, x: w - o.x - o.w, y: spin ? h - o.y - o.h : o.y } : { ...o, x: w - o.x, y: spin ? h - o.y : o.y };
  return { id: 'field', w, h, ground: grass ? 'grass' : 'tarmac', solids: [...half, ...half.map(mir)], bushes: [], spots: [], decor: [{ t: 'half' }], spawn: [w / 2, h / 2], bases: [{ x: 130, y: h / 2 }, { x: w - 130, y: h / 2 }],
    lamps: [[130, h / 2, 300], [w - 130, h / 2, 300], [w / 2, h * .2, 340], [w / 2, h * .8, 340], [w * .28, h / 2, 260], [w * .72, h / 2, 260], [w * .27, h * .12, 220], [w * .73, h * .12, 220], [w * .27, h * .88, 220], [w * .73, h * .88, 220]] };
}
function lane(id, d) {
  const rows = d.int(5, 6), every = d.int(255, 290), w = 760, finish = 240, start = finish + every * (rows + 1), solids = [], lamps = [[380, 160, 320], [380, start, 330]]; let last = '';
  for (let i = 1; i <= rows; i++) {
    const y = finish + i * every, t = d.pick(['middle', 'sides', 'left', 'right', 'posts', 'gate'].filter(k => k !== last)), k = d.pick(['cones', 'cones', 'bench', 'crate']), low = k !== 'crate', H = low ? 26 : 56, bar = (x, a) => solids.push(R(k, x, y, a, H, !low)); last = t;
    if (t === 'middle') bar(d.int(230, 290), 256); if (t === 'sides') { bar(0, 192); bar(568, 192); } if (t === 'left') bar(0, d.int(5, 7) * 64); if (t === 'right') { const a = d.int(5, 7) * 64; bar(w - a, a); }
    if (t === 'posts') for (const x of [110, 290, 470, 650]) solids.push(C('tree', x + d.int(-12, 12), y, 17)); if (t === 'gate') { bar(110, 192); bar(458, 192); }
    lamps.push([i % 2 ? 150 : 610, y - 60, 260]);
  }
  return { id: 'lane', w, h: start + 160, ground: 'tarmac', solids, bushes: [], spots: [], decor: [{ t: 'lanes' }], spawn: [380, start + 60], finish, start, lamps };
}
function works(id, d) { // pillars are mirrored both ways, so every platform is equally good
  const w = d.int(25, 30) * 40, h = d.int(21, 25) * 40, solids = [], q = (type, x, y, a, b) => { for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const s = R(type, i ? w - x - a : x, j ? h - y - b : y, a, b, false); if (!solids.some(o => o.x === s.x && o.y === s.y)) solids.push(s); } };
  const inner = d.pick(['none', 'cross', 'sides', 'ends']); if (inner === 'cross') q('crate', w / 2 - w * .15 - 24, h / 2 - h * .13 - 22, 48, 44); if (inner === 'sides') q('container', w / 2 - w * .17 - 20, h / 2 - 45, 40, 90); if (inner === 'ends') q('container', w / 2 - 50, h / 2 - h * .15 - 18, 100, 36);
  const outer = d.pick(['none', 'corners', 'corners', 'pipes']); if (outer === 'corners') { const a = d.int(60, 110), b = d.int(50, 80); q('crate', 0, 0, a, b); } if (outer === 'pipes') q('pipes', 0, h / 2 - 160, 34, 320);
  if (d.yes()) { const a = d.int(200, 340); solids.push(R('container', w / 2 - a / 2, 0, a, 44, false)); }
  return { id: 'lounge', w, h, ground: 'plate', solids, bushes: [], spots: [], decor: [{ t: 'hazard' }], spawn: [w / 2, h / 2], lamps: [[w / 2, h / 2, 480], [120, 120, 240], [w - 120, 120, 240], [120, h - 100, 240], [w - 120, h - 100, 240]] };
}
const makers = { park: outdoor, school: outdoor, yard: outdoor, field, lane, lounge: works };
const cache = new Map();
export const PLACES = ['park', 'school', 'yard'];
export function newMapId(mode, place) {
  const kind = ({ flag: 'field', lights: 'lane', lava: 'lounge' })[mode] || (PLACES.includes(place) ? place : PLACES[Math.floor(Math.random() * 3)]);
  return `${kind}:${Math.floor(Math.random() * 1e9)}`;
}
export function getMap(id) {
  if (cache.has(id)) return cache.get(id);
  const [kind, seed] = String(id).split(':'), name = Object.hasOwn(makers, kind) ? kind : 'park'; let m;
  for (let k = 0; k < 40; k++) { m = makers[name](name, dice((parseInt(seed, 10) || 0) + k * 7919)); buildNav(m); if (joined(m)) break; } // skip any layout with a sealed-off area
  if (cache.size > 6) cache.delete(cache.keys().next().value);
  cache.set(id, m); return m;
}
// squared distance from a point to a solid
function near2(s, x, y) { if (s.k === 'circ') { const d = Math.max(0, Math.sqrt((x - s.x) ** 2 + (y - s.y) ** 2) - s.r); return d * d; } return (x - Math.max(s.x, Math.min(x, s.x + s.w))) ** 2 + (y - Math.max(s.y, Math.min(y, s.y + s.h))) ** 2; }
function joined(m) {
  const { cols, rows, b } = m.nav, at = (x, y) => Math.floor(y / G) * cols + Math.floor(x / G), s = at(...m.spawn); if (b[s]) return false;
  const seen = new Uint8Array(b.length), q = [s]; seen[s] = 1; let n = 1, free = 0; for (const v of b) free += !v;
  while (q.length) { const i = q.pop(), x = i % cols, y = Math.floor(i / cols); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + dy) * cols + x + dx; if (x + dx < 0 || y + dy < 0 || x + dx >= cols || y + dy >= rows || b[j] || seen[j]) continue; seen[j] = 1; n++; q.push(j); } }
  const open = (x, y) => seen[at(x, y)];
  return n === free && m.bushes.every(q => open(q.x, q.y)) && (m.bases || []).every(q => open(q.x, q.y));
}

// ---------- geometry ----------
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return Math.abs(d); };

// distance along a ray (unit direction) to a solid grown by pad; Infinity on a miss
export function rayHit(s, ox, oy, dx, dy, pad = 0) {
  if (s.k === 'circ') {
    const r = s.r + pad, fx = ox - s.x, fy = oy - s.y, b = fx * dx + fy * dy, c = fx * fx + fy * fy - r * r;
    if (c <= 0) return 0;
    const q = b * b - c; if (q < 0) return Infinity;
    const t = -b - Math.sqrt(q); return t >= 0 ? t : Infinity;
  }
  let lo = 0, hi = Infinity;
  for (const [o, d, a, z] of [[ox, dx, s.x - pad, s.x + s.w + pad], [oy, dy, s.y - pad, s.y + s.h + pad]]) {
    if (Math.abs(d) < 1e-9) { if (o < a || o > z) return Infinity; continue; }
    let t1 = (a - o) / d, t2 = (z - o) / d; if (t1 > t2) [t1, t2] = [t2, t1];
    lo = Math.max(lo, t1); hi = Math.min(hi, t2); if (lo > hi) return Infinity;
  }
  return lo;
}
export function clear(m, x0, y0, x1, y1, pad = 0, sightOnly = false) {
  const d = Math.hypot(x1 - x0, y1 - y0); if (d < 1) return true;
  const dx = (x1 - x0) / d, dy = (y1 - y0) / d;
  return !m.solids.some(s => (!sightOnly || s.sight) && rayHit(s, x0, y0, dx, dy, pad) < d);
}
export function collide(m, p, r) {
  for (const s of m.solids) {
    if (s.k === 'circ') {
      const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 0.01, need = s.r + r;
      if (d < need) { p.x = s.x + dx / d * need; p.y = s.y + dy / d * need; }
    } else {
      const cx = Math.max(s.x, Math.min(p.x, s.x + s.w)), cy = Math.max(s.y, Math.min(p.y, s.y + s.h));
      const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
      if (d === 0) { // centre is inside: leave by the nearest edge
        const e = [[p.x - s.x, -1, 0], [s.x + s.w - p.x, 1, 0], [p.y - s.y, 0, -1], [s.y + s.h - p.y, 0, 1]].filter(([k, i, j]) => { const x = p.x + i * (k + r), y = p.y + j * (k + r); return x >= r && y >= r && x <= m.w - r && y <= m.h - r; }).sort((a, b) => a[0] - b[0])[0] || [0, 0, 1];
        p.x += e[1] * (e[0] + r); p.y += e[2] * (e[0] + r);
      } else if (d < r) { p.x = cx + dx / d * r; p.y = cy + dy / d * r; }
    }
  }
  p.x = Math.max(r, Math.min(m.w - r, p.x)); p.y = Math.max(r, Math.min(m.h - r, p.y));
}

// ---------- path finding on a coarse grid ----------
const G = 40;
function buildNav(m) {
  const cols = Math.ceil(m.w / G), rows = Math.ceil(m.h / G), b = new Uint8Array(cols * rows);
  for (let i = 0; i < b.length; i++) {
    const x = (i % cols + .5) * G, y = (Math.floor(i / cols) + .5) * G;
    b[i] = m.solids.some(s => near2(s, x, y) < 400) ? 1 : 0;
  }
  m.nav = { cols, rows, b };
}
function cell(m, x, y) {
  const { cols, rows, b } = m.nav;
  const cx = Math.max(0, Math.min(cols - 1, Math.floor(x / G))), cy = Math.max(0, Math.min(rows - 1, Math.floor(y / G)));
  if (!b[cy * cols + cx]) return cy * cols + cx;
  let best = -1, bd = 1e9;
  for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || b[ny * cols + nx]) continue;
    const d = Math.hypot((nx + .5) * G - x, (ny + .5) * G - y); if (d < bd) { bd = d; best = ny * cols + nx; }
  }
  return best;
}
export function findPath(m, x0, y0, x1, y1) {
  const { cols, rows, b } = m.nav, s = cell(m, x0, y0), e = cell(m, x1, y1);
  if (s < 0 || e < 0 || s === e) return [[x1, y1]];
  const cost = new Float32Array(b.length).fill(1e9), from = new Int32Array(b.length).fill(-1), done = new Uint8Array(b.length);
  const ex = e % cols, ey = Math.floor(e / cols), h = i => Math.hypot(i % cols - ex, Math.floor(i / cols) - ey);
  const heap = [[h(s), s]]; cost[s] = 0;
  const push = n => { let i = heap.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
  while (heap.length) {
    const i = pop()[1]; if (i === e) break; if (done[i]) continue; done[i] = 1;
    const cx = i % cols, cy = Math.floor(i / cols);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx, ny = cy + dy, n = ny * cols + nx;
      if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= cols || ny >= rows || b[n] || done[n]) continue;
      if (dx && dy && (b[cy * cols + nx] || b[ny * cols + cx])) continue;
      const c = cost[i] + (dx && dy ? 1.414 : 1);
      if (c < cost[n]) { cost[n] = c; from[n] = i; push([c + h(n), n]); }
    }
  }
  const out = []; for (let i = e; i !== s && i >= 0; i = from[i]) out.unshift([(i % cols + .5) * G, (Math.floor(i / cols) + .5) * G]);
  return out.length ? out : [[x1, y1]];
}
