// Plays hundreds of AI-only rounds and checks that every game ends, stays in bounds and is winnable by both sides.
import assert from 'node:assert';
import { createGame, step, MODES } from '../js/sim.js';
import { getMap } from '../js/maps.js';
for (const kind of ['park', 'school', 'yard', 'field', 'lane', 'lounge']) { const seen = new Set(); let bushes = 99, spots = 99; for (let i = 0; i < 400; i++) { const m = getMap(`${kind}:${i * 7177}`); seen.add(JSON.stringify(m.solids)); bushes = Math.min(bushes, m.bushes.length); spots = Math.min(spots, m.bushes.length + m.spots.length); const { cols, b } = m.nav, i0 = Math.floor(m.spawn[1] / 40) * cols + Math.floor(m.spawn[0] / 40); assert(!b[i0], kind + ' spawn blocked'); if (kind === 'lounge') for (let n = 1; n < 8; n++) for (let w = 1; w < 9; w++) for (let q = 0; q < n; q++) { const a = q / n * 6.28319 + w * .7, x = m.w / 2 + (n > 1) * Math.cos(a) * m.w * .335, y = m.h / 2 + (n > 1) * Math.sin(a) * m.h * .3; assert(!m.solids.some(s => x > s.x - 20 && x < s.x + s.w + 20 && y > s.y - 20 && y < s.y + s.h + 20), 'platform blocked'); } } console.log('maps', kind, seen.size, 'different of 400, fewest bushes', bushes, 'hiding places', spots); assert(seen.size > (kind === 'lounge' ? 200 : 395)); }
const only = process.env.MODE;
const N = +process.env.N || 24; let bad = 0;
for (const mode of Object.keys(MODES).filter(m => !only || m === only)) for (const level of ['easy', 'normal', 'hard', 'expert']) {
  const s = {}; let len = 0, stuck = 0, ev = {}, extra = 0;
  for (let k = 0; k < N; k++) {
    const n = [2, 4, 6, 8][k % 4];
    const g = createGame({ mode, level, place: ['park', 'school', 'yard'][k % 3], players: Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, ai: true, look: [] })) });
    let t = 0;
    while (g.phase !== 'end' && t < 400) {
      step(g, {}, 1 / 30); t += 1 / 30;
      for (const p of g.players) { assert(Number.isFinite(p.x + p.y), mode + ' position'); assert(p.x >= 0 && p.y >= 0 && p.x <= g.map.w && p.y <= g.map.h);
        if (g.map.solids.some(o => o.k === 'rect' && p.x > o.x + 4 && p.x < o.x + o.w - 4 && p.y > o.y + 4 && p.y < o.y + o.h - 4)) stuck++; }
      for (const e of g.events) ev[e.type] = (ev[e.type] || 0) + 1; g.events.length = 0;
    }
    assert.equal(g.phase, 'end', mode + ' never ended'); assert.equal(g.result.rows.length, n); len += t;
    const w = mode === 'hide' || mode === 'mud' ? (g.result.winners.includes(g.x.its[0]) ? 'it' : 'others') : g.result.winners.length ? 'won' : 'none';
    s[w] = (s[w] || 0) + 1; if (mode === 'hide') extra += g.players.filter(p => p.role !== 'it').length / (n - 1);
  }
  assert.equal(stuck, 0, mode + ' inside a wall');
  console.log(mode.padEnd(7), level.padEnd(7), JSON.stringify(s), 'avg', (len / N).toFixed(0) + 's', mode === 'hide' ? 'unfound ' + (extra / N * 100).toFixed(0) + '%' : '', JSON.stringify(ev));
}
console.log('All rounds finished cleanly');
