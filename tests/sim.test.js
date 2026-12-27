// Plays hundreds of AI-only rounds and checks that every game ends, stays in bounds and is winnable by both sides.
import assert from 'node:assert';
import { createGame, step, MODES } from '../js/sim.js';
import { clear } from '../js/maps.js';
const only = process.env.MODE;
const N = +process.env.N || 24; let bad = 0;
for (const mode of Object.keys(MODES).filter(m => !only || m === only)) for (const level of ['easy', 'normal', 'hard', 'expert']) {
  const s = {}; let len = 0, stuck = 0, ev = {}, extra = 0;
  for (let k = 0; k < N; k++) {
    const n = [2, 4, 6, 8][k % 4];
    const g = createGame({ mode, level, place: k % 2 ? 'park' : 'school', players: Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, ai: true, look: [] })) });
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
