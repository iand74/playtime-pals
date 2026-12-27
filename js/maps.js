// Playground layouts and geometry. No drawing or DOM here, so host, guests and tests share it.
const R = (type, x, y, w, h, sight = true) => ({ k: 'rect', type, x, y, w, h, sight });
const C = (type, x, y, r, sight = true) => ({ k: 'circ', type, x, y, r, sight });
const B = (x, y, r = 46) => ({ x, y, r });

function park() {
  return {
    id: 'park', w: 1600, h: 1200, ground: 'grass',
    solids: [
      R('hedge', 230, 210, 260, 44), R('hedge', 230, 210, 44, 210),
      R('hedge', 1110, 210, 260, 44), R('hedge', 1326, 210, 44, 210),
      R('hedge', 230, 940, 260, 44), R('hedge', 230, 790, 44, 194),
      R('hedge', 1110, 940, 260, 44), R('hedge', 1326, 790, 44, 194),
      R('hedge', 640, 330, 320, 44), R('hedge', 640, 840, 320, 44),
      R('hut', 480, 520, 150, 120), C('pond', 1010, 600, 95, false),
      C('tree', 400, 660, 20), C('tree', 1210, 470, 20), C('tree', 1180, 760, 20),
      C('tree', 800, 150, 20), C('tree', 780, 1040, 20), C('tree', 110, 600, 20), C('tree', 1490, 600, 20),
      R('bench', 760, 545, 100, 26, false), R('bench', 760, 660, 100, 26, false),
    ],
    bushes: [B(350, 330), B(1250, 340), B(350, 865), B(1240, 865), B(110, 110), B(1490, 110), B(110, 1090), B(1490, 1090),
      B(800, 450, 42), B(560, 1080), B(1030, 1080), B(560, 130), B(1030, 130), B(690, 730, 40)],
    spots: [[180, 330], [1420, 330], [180, 880], [1420, 880], [800, 290], [800, 925], [555, 480], [555, 690]],
    decor: [{ t: 'path', x: 0, y: 1130, w: 0, h: 0 }],
    lamps: [[800, 600, 330], [320, 580, 210], [1300, 640, 210], [800, 230, 200], [800, 1000, 200], [170, 160, 150], [1430, 1040, 150]], spawn: [800, 610],
  };
}
function school() {
  return {
    id: 'school', w: 1600, h: 1200, ground: 'tarmac',
    solids: [
      R('building', 520, 0, 560, 190), R('wall', 220, 330, 280, 30), R('wall', 220, 330, 30, 230),
      R('wall', 1100, 330, 280, 30), R('wall', 1350, 330, 30, 230),
      R('shed', 130, 860, 230, 90), R('shed', 1240, 860, 230, 90),
      R('wall', 640, 900, 320, 30), R('crate', 700, 480, 70, 60), R('crate', 850, 480, 70, 60),
      R('bench', 420, 700, 110, 26, false), R('bench', 1070, 700, 110, 26, false),
      C('tree', 130, 180, 20), C('tree', 1470, 180, 20), C('tree', 520, 1050, 20), C('tree', 1080, 1050, 20),
      R('bins', 1100, 60, 80, 44), R('bins', 420, 60, 80, 44),
    ],
    bushes: [B(330, 440), B(1270, 440), B(80, 80), B(1520, 80), B(80, 1110), B(1520, 1110), B(800, 1000), B(800, 1120, 42), B(300, 1080), B(1300, 1080), B(300, 210, 42), B(1300, 210, 42), B(70, 620), B(1530, 620)],
    spots: [[180, 430], [1420, 430], [245, 1000], [1355, 1000], [720, 975], [735, 435], [885, 435], [460, 140], [1140, 140]],
    decor: [{ t: 'court', x: 580, y: 560, w: 440, h: 280 }, { t: 'hopscotch', x: 470, y: 420 }],
    lamps: [[800, 700, 380], [800, 250, 230], [360, 640, 210], [1240, 640, 210], [245, 820, 200], [1355, 820, 200], [120, 300, 150], [1480, 300, 150]], spawn: [800, 700],
  };
}
function field() {
  const half = [R('hedge', 330, 180, 44, 190), R('hedge', 330, 630, 44, 190), R('crate', 520, 465, 70, 70),
    R('hedge', 640, 230, 150, 40), R('hedge', 640, 730, 150, 40), C('tree', 180, 180, 20), C('tree', 180, 820, 20)];
  const mir = o => o.k === 'rect' ? { ...o, x: 1800 - o.x - o.w } : { ...o, x: 1800 - o.x };
  return { id: 'field', w: 1800, h: 1000, ground: 'grass', solids: [...half, ...half.map(mir)], bushes: [], spots: [],
    decor: [{ t: 'half' }], lamps: [[130, 500, 300], [1670, 500, 300], [900, 200, 340], [900, 800, 340], [500, 500, 260], [1300, 500, 260], [480, 120, 220], [1320, 120, 220], [480, 890, 220], [1320, 890, 220]], spawn: [900, 500], bases: [{ x: 130, y: 500 }, { x: 1670, y: 500 }] };
}
function lane() {
  return { id: 'lane', w: 760, h: 2000, ground: 'tarmac',
    solids: [R('cones', 120, 1480, 130, 24, false), R('cones', 510, 1480, 130, 24, false), R('bench', 320, 1180, 120, 26, false),
      R('cones', 90, 880, 150, 24, false), R('cones', 520, 880, 150, 24, false), R('bench', 315, 580, 130, 26, false)],
    bushes: [], spots: [], decor: [{ t: 'lanes' }], lamps: [[380, 160, 320], [150, 560, 260], [610, 860, 260], [150, 1160, 260], [610, 1460, 260], [380, 1840, 330]], spawn: [380, 1880], finish: 240, start: 1840 };
}
function lounge() {
  return { id: 'lounge', w: 1100, h: 900, ground: 'plate',
    solids: [R('container', 380, 0, 340, 60, false), R('pipes', 0, 260, 34, 380, false), R('pipes', 1066, 260, 34, 380, false)],
    bushes: [], spots: [], decor: [{ t: 'hazard' }], lamps: [[550, 450, 480], [120, 120, 240], [980, 120, 240], [120, 800, 240], [980, 800, 240]], spawn: [550, 460] };
}
const makers = { park, school, field, lane, lounge };
const cache = {};
export const mapIdFor = (mode, place) =>
  ({ flag: 'field', lights: 'lane', lava: 'lounge' })[mode] || (place === 'school' ? 'school' : 'park');
export function getMap(id) {
  if (!cache[id]) { const m = makers[id](); buildNav(m); cache[id] = m; }
  return cache[id];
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
        const e = [[p.x - s.x, -1, 0], [s.x + s.w - p.x, 1, 0], [p.y - s.y, 0, -1], [s.y + s.h - p.y, 0, 1]].sort((a, b) => a[0] - b[0])[0];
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
    b[i] = m.solids.some(s => s.k === 'circ' ? Math.hypot(x - s.x, y - s.y) < s.r + 20
      : Math.hypot(x - Math.max(s.x, Math.min(x, s.x + s.w)), y - Math.max(s.y, Math.min(y, s.y + s.h))) < 20) ? 1 : 0;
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
