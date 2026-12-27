// All canvas drawing: characters, the grounds at night, lamps and torch beams.
import { SIGHT, NEAR, CONE, canSee } from './sim.js';
import { angDiff, rayHit } from './maps.js';

export const PARTS = {
  skin: { label: 'Skin', opts: ['#F1D3BC', '#E2B48F', '#C68F63', '#A06B43', '#75492E', '#4C2F20'], color: true },
  hair: { label: 'Hair', opts: ['Short', 'Long', 'Curly', 'Ponytail', 'Swept', 'Bun', 'Afro', 'Shaved'] },
  hairColor: { label: 'Hair colour', opts: ['#1D1816', '#4A2F20', '#85593A', '#CDAA68', '#A6452B', '#B9BEC4', '#33597A', '#5A6B4C'], color: true },
  top: { label: 'Top', opts: ['#A83A36', '#C0703A', '#C9A046', '#4F7357', '#2E7374', '#3B618C', '#5E4C78', '#8D4C64', '#D3D6D2'], color: true },
  bottoms: { label: 'Bottoms', opts: ['#2C3E57', '#26292E', '#5B4734', '#434F3B', '#592F3C', '#8D8570'], color: true },
  hat: { label: 'Headwear', opts: ['None', 'Cap', 'Beanie', 'Hood', 'Bucket hat', 'Headband', 'Headphones', 'Bandana'] },
  face: { label: 'Face', opts: ['Calm', 'Smile', 'Freckles', 'Glasses', 'Stubble', 'Shades'] },
};
export const KEYS = Object.keys(PARTS);
export const randomLook = () => KEYS.map(k => Math.floor(Math.random() * PARTS[k].opts.length));
export const cleanLook = l => KEYS.map((k, i) => { const v = Array.isArray(l) ? l[i] | 0 : 0; return v >= 0 && v < PARTS[k].opts.length ? v : 0; });
const FONT = 'Archivo, sans-serif', TEAMC = ['#C4453C', '#3F7FBF'], AMBER = '#F2A93B', HOT = '#FF5B3A';
const shades = {};
function shade(hex, k) { const id = hex + k; if (shades[id]) return shades[id]; const n = parseInt(hex.slice(1), 16), f = c => Math.max(0, Math.min(255, Math.round(c * k))); return shades[id] = `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; }
const el = (c, x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, rx, ry ?? rx, 0, 0, 7); };
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const poly = (c, ...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); };

// feet at 0,0 and about 74 units tall, roughly real proportions
export function drawChar(c, look, o = {}) {
  const v = i => PARTS[KEYS[i]].opts[look[i]] ?? PARTS[KEYS[i]].opts[0];
  const skin = v(0), hair = look[1], hc = v(2), top = o.team >= 0 ? TEAMC[o.team] : v(3), bot = v(4), hat = look[5], face = look[6];
  const dir = o.dir ?? Math.PI / 2, dx = Math.cos(dir), dy = Math.sin(dir), back = dy < -.5, side = Math.abs(dx), walk = o.walk || 0, ph = o.phase || 0, sw = Math.sin(ph) * walk, f = dx < 0 ? -1 : 1;
  c.save(); c.lineJoin = c.lineCap = 'round';
  if (!o.noShadow) { c.fillStyle = 'rgba(4,10,16,.42)'; el(c, 5, 1, 17, 6); c.fill(); }
  const fill = col => { c.fillStyle = col; c.fill(); };
  const lean = (o.lunge ? .42 : .1 * walk) * dx; if (o.roll) { c.translate(0, -14); c.scale(1.05, .72); c.translate(0, 14); }
  // legs
  const hip = -31 + Math.abs(sw) * 1.5;
  for (const s of [-1, 1]) {
    const st = s * sw, fx = s * (5.5 - side * 2.5) + dx * st * 12, lift = Math.max(0, Math.cos(ph) * s) * walk * 5, kx = s * 4.4 + dx * st * 7 + dx * walk * 2, col = shade(bot, s * f > 0 ? 1 : .74);
    c.strokeStyle = col; c.lineWidth = 8; c.beginPath(); c.moveTo(s * 4, hip); c.lineTo(kx, -16 - lift * .5); c.lineTo(fx, -4 - lift + dy * st * 3); c.stroke();
    c.fillStyle = '#E4E3DC'; rr(c, fx - 5 + dx * 2, -4.5 - lift + dy * st * 3, 10 + side * 2, 5.5, 2.5); c.fill(); c.fillStyle = '#23272B'; c.fillRect(fx - 5 + dx * 2, -.5 - lift + dy * st * 3, 10 + side * 2, 1.6);
  }
  c.translate(0, Math.abs(sw) * 1.5); c.translate(0, -30); c.rotate(lean * .5); c.translate(0, 30);
  // arms and torso
  const w = 12.5 - side * 2.5, arm = (s, near) => {
    const sx = s * (w - 1.5), up = o.cheer ? 1 : 0, reach = o.lunge ? 1 : 0, bend = 5 + walk * 6;
    const ex = up ? sx + s * 7 : sx + s * (4 - side * 2) - dx * s * sw * 7 + dx * reach * 9, ey = up ? -61 : -43 - walk * 1 - reach * 6;
    const hx = up ? sx + s * 5 : ex - dx * s * sw * 5 + dx * (bend * .7 + reach * 13), hy = up ? -76 + Math.sin(ph + s) * 2 : -33 - walk * 5 - reach * 13 + dy * reach * 6;
    c.strokeStyle = shade(top, near ? .92 : .66); c.lineWidth = 6.6; c.beginPath(); c.moveTo(sx, -53); c.lineTo(ex, ey); c.lineTo(hx, hy); c.stroke(); el(c, hx, hy + (up ? -3 : 2), 3.2); fill(shade(skin, near ? 1 : .8));
  };
  const nearArm = side > .5 ? -f : 0; if (nearArm) arm(-nearArm, false); else { arm(-1, true); arm(1, true); }
  if (hair === 1 && !back) { rr(c, -9.5, -72, 19, 24, 7); fill(shade(hc, .75)); }
  c.beginPath(); c.moveTo(-w + 1, -56); c.quadraticCurveTo(0, -60, w - 1, -56); c.quadraticCurveTo(w + 1.5, -44, w - 2.5, -28); c.lineTo(-w + 2.5, -28); c.quadraticCurveTo(-w - 1.5, -44, -w + 1, -56); c.closePath(); fill(top);
  c.save(); c.clip(); c.fillStyle = shade(top, .7); if (f > 0) c.fillRect(-w - 3, -62, w * .75, 40); else c.fillRect(w * .25 + 3, -62, w, 40); c.fillStyle = shade(top, .6); c.fillRect(-20, -31, 40, 4);
  if (!back) { c.strokeStyle = shade(top, 1.35); c.lineWidth = 1; c.beginPath(); c.moveTo(dx * 5, -57); c.lineTo(dx * 5, -31); c.stroke(); } c.restore();
  c.fillStyle = shade(skin, .74); c.fillRect(-3.4 + dx, -60, 6.8, 6);
  if (hat === 3 && !back) { el(c, dx, -57, 9.5, 4.4); fill(shade(top, .55)); }
  // head
  c.translate(dx * 2.2, 0);
  if (hair === 6) { el(c, 0, -69, 13.5, 13); fill(hc); }
  if (hair === 3) { c.strokeStyle = shade(hc, .85); c.lineWidth = 5; c.beginPath(); c.moveTo(-dx * 7, -70); c.quadraticCurveTo(-dx * 15 - (side < .4 ? 7 : 0), -68, -dx * 13 - (side < .4 ? 8 : 0) - sw * 2, -56); c.stroke(); }
  el(c, 0, -66, 8.4, 9.8); fill(skin);
  c.save(); el(c, 0, -66, 8.4, 9.8); c.clip(); c.fillStyle = shade(skin, .8); if (!back) { if (f > 0) c.fillRect(-10, -78, 5.5, 24); else c.fillRect(4.5, -78, 6, 24); if (face === 4) { c.fillStyle = shade(hc, .9); c.globalAlpha = .38; c.beginPath(); c.moveTo(-9, -65); c.quadraticCurveTo(0, -58, 9, -65); c.lineTo(9, -54); c.lineTo(-9, -54); c.fill(); c.globalAlpha = 1; } } c.restore();
  if (!back) {
    c.save(); c.translate(dx * 3.6, dy < .2 ? -.6 : 0); const e = 3.3 - side * .5; c.fillStyle = '#1A1D21'; c.strokeStyle = '#1A1D21';
    if (face === 5) { rr(c, -7, -68.6, 6.2, 4, 1.4); c.fill(); rr(c, .8, -68.6, 6.2, 4, 1.4); c.fill(); c.fillRect(-2, -68, 4, 1); }
    else {
      if (o.blink) { c.fillRect(-e - 1.3, -66.5, 2.6, .8); c.fillRect(e - 1.3, -66.5, 2.6, .8); } else for (const s of [-1, 1]) { c.fillStyle = '#EEECE6'; el(c, s * e, -66.6, 1.75, 1.15); c.fill(); c.fillStyle = '#1A1D21'; el(c, s * e + dx * .5, -66.6, .95, 1.15); c.fill(); }
      c.strokeStyle = shade(hc, .8); c.lineWidth = 1; c.beginPath(); for (const s of [-1, 1]) { c.moveTo(s * e - 1.9, -69.3); c.lineTo(s * e + 1.9, -69.3); } c.stroke();
      if (face === 3) { c.strokeStyle = '#23272B'; c.lineWidth = .9; for (const s of [-1, 1]) { rr(c, s * e - 2.7, -68.6, 5.4, 4.2, 1.6); c.stroke(); } }
    }
    c.strokeStyle = shade(skin, .62); c.lineWidth = 1; c.beginPath(); c.moveTo(dx * .8, -65.4); c.lineTo(dx * 1.6 + .5, -63.3); c.stroke();
    c.strokeStyle = shade(skin, .48); c.lineWidth = 1.1; c.beginPath(); c.moveTo(-2.4, -60.6); c.quadraticCurveTo(0, face === 1 || o.cheer ? -58.6 : -60.4, 2.4, -60.8); c.stroke();
    if (face === 2) { c.fillStyle = shade(skin, .68); for (const [x, y] of [[-5, -64], [-3.6, -63.2], [-2.4, -64], [5, -64], [3.6, -63.2], [2.4, -64]]) { el(c, x, y, .45); c.fill(); } }
    c.restore();
  }
  const capHair = (d = 0) => { c.beginPath(); if (back) c.ellipse(0, -67, 9.3, 10.2, 0, 0, 7); else { c.moveTo(-9, -65); c.bezierCurveTo(-11, -82, 11, -82, 9, -65); c.quadraticCurveTo(7.6, -71, 5 + d, -72); c.quadraticCurveTo(-2, -73.5, -6.6, -70.5); c.quadraticCurveTo(-8.4, -69, -9, -65); } c.closePath(); fill(hc); };
  if ([0, 3, 5].includes(hair)) capHair();
  if (hair === 5) { el(c, -dx * 6, -79, 4.8); fill(shade(hc, .85)); }
  if (hair === 1) { if (back) { rr(c, -10, -77, 20, 28, 8); fill(hc); } else { capHair(); c.strokeStyle = hc; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-8.4, -68); c.lineTo(-8.8, -55); c.moveTo(8.4, -68); c.lineTo(8.8, -55); c.stroke(); } }
  if (hair === 2) { if (back) capHair(); for (const [x, y, r] of [[-7.5, -70, 3.6], [-5, -75, 4], [0, -77, 4.2], [5, -75, 4], [7.7, -70, 3.5]]) { el(c, x, y, r); fill(shade(hc, x < 0 ? .85 : 1)); } }
  if (hair === 4) { if (back) capHair(); else { c.beginPath(); c.moveTo(-9, -65); c.bezierCurveTo(-12, -80, -2, -84, 9, -79); c.quadraticCurveTo(12, -74, 9, -66); c.quadraticCurveTo(8, -73, 0, -72); c.quadraticCurveTo(-7, -72, -9, -65); fill(hc); } }
  if (hair === 6) { c.beginPath(); if (back) c.ellipse(0, -69, 13.5, 13, 0, 0, 7); else { c.arc(0, -70, 12.6, Math.PI, 0); c.quadraticCurveTo(0, -76, -12.6, -70); } fill(hc); }
  if (hair === 7) { c.globalAlpha = .4; capHair(); c.globalAlpha = 1; }
  if (hat === 1) { c.beginPath(); c.arc(0, -69.5, 9.6, Math.PI, 0); c.closePath(); fill('#2B3440'); if (!back) { c.beginPath(); c.ellipse(dx * 7, -69.5, 8.5, 2.6, 0, 0, 7); fill('#1C232B'); } }
  if (hat === 2) { c.beginPath(); c.moveTo(-9.6, -69); c.bezierCurveTo(-10, -84, 10, -84, 9.6, -69); c.closePath(); fill('#5A3A3A'); rr(c, -10, -72.5, 20, 5, 2); fill('#472C2D'); }
  if (hat === 3) { c.beginPath(); if (back) { c.ellipse(0, -67, 11, 12.5, 0, 0, 7); fill(shade(top, .85)); } else { c.ellipse(0, -67, 11.2, 12.8, 0, 0, 7); c.ellipse(dx * 2.4, -65.2, 7.6, 9.2, 0, 0, 7, true); c.fillStyle = shade(top, .8); c.fill('evenodd'); } }
  if (hat === 4) { poly(c, -7.5, -79, 7.5, -79, 9.4, -70, -9.4, -70); fill('#6B6A50'); poly(c, -9.4, -71, 9.4, -71, 13.5, -66.6, -13.5, -66.6); fill('#57563F'); }
  if (hat === 5) { rr(c, -9.2, -73, 18.4, 3.4, 1.4); fill('#D9D4C7'); }
  if (hat === 6) { c.strokeStyle = '#1C2229'; c.lineWidth = 2.6; c.beginPath(); c.arc(0, -68, 10.6, Math.PI * 1.02, Math.PI * 1.98); c.stroke(); for (const s of [-1, 1]) { rr(c, s * 9.8 - 2, -70, 4, 8, 2); fill('#1C2229'); } }
  if (hat === 7) { c.beginPath(); c.arc(0, -69, 9.5, Math.PI, 0); c.closePath(); fill('#7A2F31'); if (side > .3 || back) { poly(c, -dx * 8, -70, -dx * 15 - 2, -67, -dx * 14, -62); fill('#63262A'); } }
  c.restore();
}

function viewPoly(map, s) {
  const pts = [];
  for (let i = 0; i < 240; i++) {
    const a = i / 240 * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a); let r = angDiff(a, s.dir) < CONE ? SIGHT : NEAR;
    for (const o of map.solids) if (o.sight) r = Math.min(r, rayHit(o, s.x, s.y, dx, dy) + 14);
    pts.push(s.x + dx * r, s.y + dy * r);
  }
  return pts;
}
const polyPath = (c, p) => { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); };

const GROUND = { grass: ['#5E7F56', '#587851', '#6C8E61'], tarmac: ['#6B737B', '#646C74', '#7A828A'], plate: ['#71777C', '#696F75', '#858B90'] };
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s); };
function ground(c, g, m, box, clock) {
  const G = GROUND[m.ground]; c.fillStyle = '#2B3336'; c.fillRect(box.x, box.y, box.w, box.h);
  c.fillStyle = G[0]; c.fillRect(0, 0, m.w, m.h);
  c.save(); c.beginPath(); c.rect(0, 0, m.w, m.h); c.clip();
  if (m.ground === 'plate') { c.strokeStyle = '#5B6166'; c.lineWidth = 2; for (let x = 0; x < m.w; x += 110) for (let y = 0; y < m.h; y += 90) { if ((x / 110 + y / 90) % 2) { c.fillStyle = G[1]; c.fillRect(x, y, 110, 90); } c.strokeRect(x, y, 110, 90); c.fillStyle = '#555B60'; for (const [a, b] of [[8, 8], [102, 8], [8, 82], [102, 82]]) c.fillRect(x + a - 1.5, y + b - 1.5, 3, 3); } }
  for (let i = 0; i < m.w * m.h / 5200; i++) {
    const x = hash(i) * m.w, y = hash(i + 999) * m.h; if (x < box.x - 60 || y < box.y - 60 || x > box.x + box.w + 60 || y > box.y + box.h + 60) continue;
    if (i % 9 === 0 && m.ground !== 'plate') { c.fillStyle = G[1]; el(c, x, y, 40 + hash(i + 5) * 50, 20 + hash(i + 6) * 20); c.fill(); }
    else if (m.ground === 'grass') { c.strokeStyle = i % 2 ? G[2] : '#4B6A45'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - 3, y - 6); c.lineTo(x - 1, y); c.lineTo(x + 1, y - 8); c.moveTo(x + 1, y); c.lineTo(x + 5, y - 5); c.stroke(); }
    else { c.fillStyle = i % 2 ? G[2] : '#565D65'; c.fillRect(x, y, 2, 2); }
  }
  c.restore(); const W = 'rgba(226,226,214,.62)';
  for (const d of m.decor) {
    c.lineWidth = 4;
    if (d.t === 'court') { c.fillStyle = 'rgba(46,92,88,.55)'; c.fillRect(d.x, d.y, d.w, d.h); c.strokeStyle = W; c.strokeRect(d.x, d.y, d.w, d.h); c.beginPath(); c.moveTo(d.x + d.w / 2, d.y); c.lineTo(d.x + d.w / 2, d.y + d.h); c.stroke(); el(c, d.x + d.w / 2, d.y + d.h / 2, 60); c.stroke(); for (const s of [0, 1]) { c.beginPath(); c.arc(d.x + s * d.w, d.y + d.h / 2, 70, s ? Math.PI / 2 : -Math.PI / 2, s ? Math.PI * 1.5 : Math.PI / 2); c.stroke(); } }
    if (d.t === 'half') { c.fillStyle = 'rgba(196,69,60,.1)'; c.fillRect(0, 0, m.w / 2, m.h); c.fillStyle = 'rgba(63,127,191,.14)'; c.fillRect(m.w / 2, 0, m.w / 2, m.h); c.strokeStyle = W; c.strokeRect(12, 12, m.w - 24, m.h - 24); c.beginPath(); c.moveTo(m.w / 2, 12); c.lineTo(m.w / 2, m.h - 12); c.stroke(); m.bases.forEach((b, i) => { c.strokeStyle = TEAMC[i]; c.lineWidth = 5; el(c, b.x, b.y, 60); c.stroke(); c.globalAlpha = .25; c.fillStyle = TEAMC[i]; c.fill(); c.globalAlpha = 1; }); }
    if (d.t === 'lanes') { c.strokeStyle = W; c.setLineDash([30, 34]); c.lineWidth = 3; c.beginPath(); for (let x = 190; x < m.w; x += 190) { c.moveTo(x, m.finish + 10); c.lineTo(x, m.start - 10); } c.stroke(); c.setLineDash([]); c.fillStyle = W; c.fillRect(0, m.start - 4, m.w, 8); c.fillStyle = AMBER; c.fillRect(0, m.finish - 5, m.w, 10); }
    if (d.t === 'hazard') { c.lineWidth = 10; c.strokeStyle = '#B98A2E'; c.setLineDash([26, 18]); c.strokeRect(70, 80, m.w - 140, m.h - 150); c.setLineDash([]); }
  }
  if (g.mode === 'lava' && g.x.step === 'lava') {
    c.fillStyle = '#A3260F'; c.fillRect(0, 0, m.w, m.h);
    for (let i = 0; i < 60; i++) { const x = hash(i) * m.w, y = hash(i + 50) * m.h, r = 40 + 18 * Math.sin(clock * 1.7 + i); c.strokeStyle = i % 3 ? '#F0641E' : '#FFB347'; c.lineWidth = 3 + hash(i + 9) * 5; c.beginPath(); c.moveTo(x - r, y); c.quadraticCurveTo(x - r * .3, y - 22, x, y + 4); c.quadraticCurveTo(x + r * .4, y + 24, x + r, y - 6); c.stroke(); }
  }
  c.strokeStyle = '#1E2528'; c.lineWidth = 8; c.strokeRect(-4, -4, m.w + 8, m.h + 8);
}
// a box with height, a lit top and a dark front
function block(c, s, h, top, front) { c.fillStyle = 'rgba(4,10,16,.35)'; c.fillRect(s.x + 10, s.y + 10, s.w, s.h); c.fillStyle = front; rr(c, s.x, s.y - h + 6, s.w, s.h + h - 6, 2); c.fill(); c.fillStyle = top; rr(c, s.x, s.y - h, s.w, s.h, 2); c.fill(); }
function solid(c, s, me, clock) {
  const { type: t, x, y, w, h } = s;
  if (t === 'hedge') { block(c, s, 34, '#4F6D49', '#304731'); for (let i = 0; i < w * h / 260; i++) { c.fillStyle = i % 3 ? '#5F8056' : '#3F5A3C'; el(c, x + 5 + hash(i + x) * (w - 10), y - 29 + hash(i + y) * (h - 9), 3.4, 2.4); c.fill(); } }
  else if (t === 'wall') { block(c, s, 38, '#9A7566', '#6B4A40'); c.strokeStyle = 'rgba(30,18,16,.35)'; c.lineWidth = 1.4; c.beginPath(); for (let j = 0; j < 38; j += 9) { c.moveTo(x, y + h - j); c.lineTo(x + w, y + h - j); for (let i = (j / 9 % 2) * 11 + 11; i < w; i += 22) { c.moveTo(x + i, y + h - j); c.lineTo(x + i, y + h - j - 9); } } c.stroke(); }
  else if (t === 'hut') { block(c, s, 58, '#565F66', '#7A6B58'); c.strokeStyle = '#474F56'; c.lineWidth = 2; c.beginPath(); for (let i = 12; i < w; i += 12) { c.moveTo(x + i, y - 58); c.lineTo(x + i, y - 58 + h); } c.stroke(); c.fillStyle = '#2C2823'; c.fillRect(x + w / 2 - 15, y + h - 44, 30, 44); c.fillStyle = '#FFD78A'; c.fillRect(x + 18, y + h - 38, 24, 18); }
  else if (t === 'building') { c.fillStyle = 'rgba(4,10,16,.35)'; c.fillRect(x + 12, y + 12, w, h); c.fillStyle = '#5E666D'; c.fillRect(x, y, w, h - 80); c.fillStyle = '#7A584C'; c.fillRect(x, y + h - 80, w, 80); c.fillStyle = '#4C545B'; c.fillRect(x, y + h - 86, w, 8); for (let i = 0; i < 6; i++) if (i !== 2 && i !== 3) { c.fillStyle = i % 2 ? '#FFD78A' : '#2C3A45'; c.fillRect(x + 24 + i * 90, y + h - 62, 58, 34); c.strokeStyle = '#D8D3C4'; c.lineWidth = 2.5; c.strokeRect(x + 24 + i * 90, y + h - 62, 58, 34); c.beginPath(); c.moveTo(x + 53 + i * 90, y + h - 62); c.lineTo(x + 53 + i * 90, y + h - 28); c.stroke(); } c.fillStyle = '#2D4A4C'; c.fillRect(x + w / 2 - 38, y + h - 58, 76, 58); c.fillStyle = '#1E3334'; c.fillRect(x + w / 2 - 1, y + h - 58, 2, 58); }
  else if (t === 'shed' || t === 'container') { const b = t === 'shed'; block(c, s, b ? 46 : 26, b ? '#6A757B' : '#8A4A35', b ? '#465157' : '#6A3527'); c.strokeStyle = b ? '#59646A' : '#743B2B'; c.lineWidth = 3; c.beginPath(); for (let i = 14; i < w; i += 14) { c.moveTo(x + i, y - (b ? 44 : 24)); c.lineTo(x + i, y + h - 2); } c.stroke(); }
  else if (t === 'crate') { block(c, s, 38, '#A8895F', '#745A3A'); c.strokeStyle = '#5E482E'; c.lineWidth = 3; const n = Math.max(1, Math.round(w / 66)), a = w / n; for (let i = 0; i < n; i++) { c.strokeRect(x + i * a + 3, y + h - 36, a - 6, 33); c.beginPath(); c.moveTo(x + i * a + 4, y + h - 4); c.lineTo(x + (i + 1) * a - 4, y + h - 35); c.stroke(); } c.strokeStyle = '#8C7049'; c.beginPath(); for (let i = 12; i < h; i += 14) { c.moveTo(x + 2, y - 38 + i); c.lineTo(x + w - 2, y - 38 + i); } c.stroke(); }
  else if (t === 'bins') { block(c, s, 34, '#3F5548', '#2C3D34'); c.fillStyle = '#1F2B25'; c.fillRect(x + w / 2 - 1.5, y - 34, 3, h + 34); }
  else if (t === 'bench') { c.fillStyle = 'rgba(4,10,16,.35)'; c.fillRect(x + 6, y + 8, w, h); c.fillStyle = '#2A2F33'; c.fillRect(x + 8, y, 5, h); c.fillRect(x + w - 13, y, 5, h); c.fillStyle = '#8A6B4A'; for (const k of [-12, -5, 2, 9]) c.fillRect(x, y + k, w, 5); }
  else if (t === 'cones') { c.fillStyle = 'rgba(4,10,16,.35)'; c.fillRect(x + 6, y + 10, w, h); c.fillStyle = '#C9C6BB'; rr(c, x, y - 12, w, h + 12, 3); c.fill(); c.save(); c.clip(); c.fillStyle = '#B5482C'; for (let i = -20; i < w; i += 36) { poly(c, x + i, y + h, x + i + 18, y + h, x + i + 38, y - 12, x + i + 20, y - 12); c.fill(); } c.restore(); }
  else if (t === 'pipes') { block(c, s, 16, '#6E5A4A', '#4C3D32'); c.fillStyle = '#8A7361'; c.fillRect(x + 5, y - 16, 8, h); c.fillRect(x + 20, y - 16, 6, h); }
  else if (t === 'pond') { el(c, x, y, s.r + 5, s.r + 3); c.fillStyle = '#4A5648'; c.fill(); const k = c.createLinearGradient(x, y - s.r, x, y + s.r); k.addColorStop(0, '#2F4A5C'); k.addColorStop(1, '#4C7288'); el(c, x, y, s.r - 5); c.fillStyle = k; c.fill(); c.strokeStyle = 'rgba(210,230,235,.35)'; c.lineWidth = 1.6; for (const q of [0, 1, 2, 3]) { const yy = y - 44 + q * 28, ww = 22 + 8 * Math.sin(clock * .8 + q); c.beginPath(); c.moveTo(x - ww + q * 8 - 10, yy); c.lineTo(x + ww + q * 8 - 10, yy); c.stroke(); } }
  else if (t === 'tree') {
    c.fillStyle = 'rgba(4,10,16,.35)'; el(c, x + 14, y + 10, 60, 28); c.fill(); poly(c, x - 9, y + 12, x - 5, y - 60, x + 6, y - 60, x + 11, y + 12); c.fillStyle = '#4E3F33'; c.fill();
    c.globalAlpha = me && Math.hypot(me.x - x, me.y - 20 - (y - 88)) < 80 ? .4 : 1;
    for (let i = 0; i < 26; i++) { const a = hash(i + x) * 6.283, q = Math.sqrt(hash(i + y)), yy = y - 92 + Math.sin(a) * q * 42; c.fillStyle = i < 10 ? '#2F4633' : i < 19 ? '#40593E' : '#55704C'; el(c, x + Math.cos(a) * q * 50 - (i > 18 ? 6 : 0), yy - (i > 18 ? 12 : 0), i < 10 ? 25 : 16, i < 10 ? 21 : 12); c.fill(); } c.globalAlpha = 1;
  }
}
function bush(c, b, me) {
  c.globalAlpha = me && Math.hypot(me.x - b.x, me.y - b.y) < b.r ? .5 : 1; c.fillStyle = 'rgba(4,10,16,.35)'; el(c, b.x + 8, b.y + 18, b.r + 4, b.r * .55); c.fill();
  for (let i = 0; i < 24; i++) { const a = hash(i + b.x) * 6.283, q = Math.sqrt(hash(i + b.y + 3)); c.fillStyle = i < 10 ? '#2A4030' : i < 17 ? '#3B553B' : '#506B48'; el(c, b.x + Math.cos(a) * q * b.r * .7, b.y - 14 + Math.sin(a) * q * b.r * .5 - (i > 16 ? 8 : 0), b.r * (i < 10 ? .44 : .24), b.r * (i < 10 ? .36 : .18)); c.fill(); } c.globalAlpha = 1;
}
function flagpole(c, x, y, col, clock) { c.strokeStyle = '#C9CCC8'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 74); c.stroke(); c.fillStyle = col; c.beginPath(); c.moveTo(x + 1, y - 74); for (let i = 0; i <= 8; i++) c.lineTo(x + 1 + i * 6, y - 74 + Math.sin(clock * 5 + i * .8) * 2.5); for (let i = 8; i >= 0; i--) c.lineTo(x + 1 + i * 6, y - 44 + Math.sin(clock * 5 + i * .8) * 2.5); c.closePath(); c.fill(); }

// ---------- light: a smaller layer multiplied over the picture ----------
const lay = {}; const layer = (k, w, h) => { const cv = lay[k] || (lay[k] = document.createElement('canvas')); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return cv; };
let glow; function glowSprite() { if (glow) return glow; glow = document.createElement('canvas'); glow.width = glow.height = 256; const c = glow.getContext('2d'), k = c.createRadialGradient(128, 128, 0, 128, 128, 128); k.addColorStop(0, 'rgba(255,214,150,.95)'); k.addColorStop(.35, 'rgba(240,186,120,.5)'); k.addColorStop(1, 'rgba(200,140,90,0)'); c.fillStyle = k; c.fillRect(0, 0, 256, 256); return glow; }
function lighting(c, g, me, m, box, scale, W, H, dark, torches, hot) {
  const q = .4, cv = layer('light', Math.ceil(W * q), Math.ceil(H * q)), l = cv.getContext('2d'), z = scale * q;
  l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.fillStyle = dark ? '#34435C' : '#93A0B4'; l.fillRect(0, 0, cv.width, cv.height);
  l.setTransform(z, 0, 0, z, -box.x * z, -box.y * z); l.globalCompositeOperation = 'lighter';
  l.globalAlpha = dark ? .38 : .7; for (const [x, y, r] of m.lamps) l.drawImage(glowSprite(), x - r, y - r, r * 2, r * 2); l.globalAlpha = 1;
  if (!dark) { l.globalAlpha = .4; l.drawImage(glowSprite(), me.x - 150, me.y - 170, 300, 300); l.globalAlpha = 1; }
  for (const s of torches) { const k = l.createRadialGradient(s.x, s.y, 20, s.x, s.y, SIGHT); k.addColorStop(0, 'rgba(255,240,205,.95)'); k.addColorStop(.75, 'rgba(255,226,170,.7)'); k.addColorStop(1, 'rgba(230,190,130,.25)'); l.fillStyle = k; l.beginPath(); polyPath(l, viewPoly(m, s)); l.fill(); }
  if (hot) { l.fillStyle = 'rgba(255,120,50,.6)'; l.fillRect(0, 0, m.w, m.h); }
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'multiply'; c.imageSmoothingQuality = 'high'; c.drawImage(cv, 0, 0, c.canvas.width, c.canvas.height); c.globalCompositeOperation = 'source-over';
}

const MARSHAL = [2, 0, 0, 2, 1, 1, 0];
export function drawWorld(c, g, me, W, H, dpr, clock, bubbles, show = false) {
  const m = g.map, scale = Math.max(.6, Math.min(1.7, Math.sqrt(W * H / 540000))) * (show ? 1.25 : 1), vw = W / scale, vh = H / scale;
  const cl = (p, v, s) => s <= v ? s / 2 : Math.max(v / 2 - 60, Math.min(s - v / 2 + 60, p));
  const cx = cl(me.x, vw, m.w), cy = cl(me.y - 20 + (show ? 90 : 0), vh, m.h), box = { x: cx - vw / 2, y: cy - vh / 2, w: vw, h: vh };
  const world = () => c.setTransform(dpr * scale, 0, 0, dpr * scale, -box.x * dpr * scale, -box.y * dpr * scale);
  world(); ground(c, g, m, box, clock);
  const hiding = g.mode === 'hide' && g.phase !== 'end', seeker = hiding && me.role === 'it' && !show;
  if (g.mode === 'lava') for (const p of g.x.pads) { const mine = p.by === me.id, live = g.x.step !== 'calm'; c.fillStyle = 'rgba(4,10,16,.45)'; c.fillRect(p.x - 36, p.y - 28, 80, 70); c.fillStyle = '#4B5156'; rr(c, p.x - 42, p.y - 30, 84, 66, 4); c.fill(); c.fillStyle = '#A5ABAE'; rr(c, p.x - 42, p.y - 38, 84, 64, 4); c.fill(); c.strokeStyle = mine ? '#8FE0B0' : p.by ? '#5B6166' : live ? AMBER : '#D8D3C4'; c.lineWidth = mine || !p.by ? 6 : 4; rr(c, p.x - 37, p.y - 33, 74, 54, 2); c.stroke(); }
  const L = [], pad = 150, inBox = (x, y, w = 0, h = 0) => x + w > box.x - pad && y + h > box.y - pad && x < box.x + box.w + pad && y < box.y + box.h + pad;
  for (const s of m.solids) if (s.k === 'circ' ? inBox(s.x, s.y) : inBox(s.x, s.y, s.w, s.h)) L.push([s.type === 'pond' ? -1 : s.k === 'circ' ? s.y : s.y + s.h, () => solid(c, s, show ? null : me, clock)]);
  for (const b of m.bushes) if (inBox(b.x, b.y)) L.push([b.y + 22, () => bush(c, b, me)]);
  if (g.mode === 'flag') g.x.flags.forEach((f, i) => { if (!f.by) L.push([f.y, () => flagpole(c, f.x, f.y, TEAMC[i], clock)]); });
  const LC = { red: '#E0412F', amber: AMBER, green: '#5FC088' };
  if (g.mode === 'lights') L.push([150, () => { c.save(); c.translate(m.w / 2, 150); c.scale(1.15, 1.15); drawChar(c, MARSHAL, { dir: g.x.light === 'red' ? Math.PI / 2 : -Math.PI / 2 }); c.restore(); }]);
  const shown = [];
  for (const p of g.players) {
    if (!inBox(p.x, p.y) || (seeker && p !== me && p.role !== 'it' && !(g.phase === 'play' && canSee(m, me, p)))) continue;
    if (p.out && g.mode === 'lava' && g.x.step !== 'lava') continue;
    shown.push(p);
    L.push([p.y, () => {
      const sp = Math.hypot(p.vx, p.vy); p.walk = (p.walk || 0) + sp * .00072;
      const isIt = ['tag', 'mud', 'hide'].includes(g.mode) && p.role === 'it';
      c.save(); c.translate(p.x, p.y + 12);
      if (isIt || p === me && !show) { c.strokeStyle = isIt ? HOT : '#F4F1E6'; c.lineWidth = 2.5; el(c, 0, 1, 21, 9); c.stroke(); }
      if (p.lunge > 0 || p.dodge > 0) { c.strokeStyle = p.lunge > 0 ? 'rgba(255,120,80,.75)' : 'rgba(200,230,240,.6)'; c.lineWidth = 2.5; for (const k of [-18, -36, -54]) { c.beginPath(); c.moveTo(-Math.cos(p.dir) * 18, k - Math.sin(p.dir) * 14); c.lineTo(-Math.cos(p.dir) * 48, k - Math.sin(p.dir) * 44); c.stroke(); } }
      if (p.out) { c.globalAlpha = .4; c.translate(0, 20); c.beginPath(); c.rect(-40, -110, 80, 88); c.clip(); }
      if (p.safe > 0) c.globalAlpha = .6;
      if (p.rec > 0 && g.mode !== 'hide') c.rotate(Math.sin(clock * 16) * .07);
      drawChar(c, p.look, { dir: p.dir, walk: Math.min(1, sp / 150), phase: p.walk * 90, team: p.team, lunge: p.lunge > 0, roll: p.dodge > 0, blink: hash(Math.floor(clock * 3) + p.name.length * 7) > .95, cheer: g.phase === 'end' && g.result?.winners.includes(p.id) });
      if (p.frozen) { c.fillStyle = '#3E3228'; el(c, 0, 0, 25, 10); c.fill(); c.fillStyle = '#564636'; el(c, -4, -2, 16, 5); c.fill(); }
      c.restore(); if (p.carry) flagpole(c, p.x - 14, p.y - 8, TEAMC[1 - p.team], clock);
    }]);
  }
  L.sort((a, b) => a[0] - b[0]).forEach(i => i[1]());
  lighting(c, g, me, m, box, scale, W, H, hiding && (me.role === 'it' || g.phase === 'play'), hiding && g.phase === 'play' ? g.players.filter(p => p.role === 'it' && (!seeker || p === me || inBox(p.x, p.y))) : [], g.mode === 'lava' && g.x.step === 'lava');
  if (show) return;
  world(); // from here on nothing is dimmed: things players must read
  if (g.mode === 'lights') { const x = m.w / 2 + 62; c.fillStyle = '#15191D'; rr(c, x, 50, 34, 92, 5); c.fill(); ['red', 'amber', 'green'].forEach((k, i) => { c.fillStyle = g.x.light === k ? LC[k] : '#343B42'; el(c, x + 17, 67 + i * 29, 10); c.fill(); }); }
  if (g.x.pings) for (const q of g.x.pings) { const k = 1 - q.t / 1.3; c.strokeStyle = q.by === 'stone' ? `rgba(200,225,235,${1 - k})` : `rgba(255,190,110,${1 - k})`; c.lineWidth = 3; for (const o of [0, .35]) { const r = (k + o) * 52; if (k + o < 1) { el(c, q.x, q.y, r, r * .6); c.stroke(); } } }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  for (const p of shown) {
    const y = p.y - 74, u = 1 / Math.max(.75, Math.min(1, scale)); c.font = `700 ${12.5 * u}px ${FONT}`; c.lineWidth = 3.5; c.strokeStyle = 'rgba(10,16,20,.8)'; const mine = p === me, col = ['tag', 'mud', 'hide'].includes(g.mode) && p.role === 'it' ? '#FF9A80' : p.team >= 0 ? ['#FFB0A6', '#A9D3FA'][p.team] : '#F4F1E6';
    c.fillStyle = mine ? '#FFD78A' : col; const n = mine ? 'You' : p.name; c.strokeText(n, p.x, y); c.fillText(n, p.x, y);
    const arc = (v, col) => { c.lineWidth = 4; c.strokeStyle = 'rgba(10,16,20,.6)'; c.beginPath(); c.arc(p.x, p.y - 26, 42, 0, 6.3); c.stroke(); c.strokeStyle = col; c.beginPath(); c.arc(p.x, p.y - 26, 42, -1.57, -1.57 + Math.min(1, v) * 6.283); c.stroke(); };
    if (p.seen > .02 && (!hiding || p.role !== 'it')) arc(p.seen, HOT); if (p.frozen && p.thaw > 0) arc(p.thaw, '#8FE0B0');
    const b = bubbles?.get(p.id); if (b && b.until > clock) { c.fillStyle = '#F4F1E6'; rr(c, p.x + 12, y - 40, 38, 34, 6); c.fill(); c.font = '21px sans-serif'; c.fillStyle = '#15191D'; c.fillText(b.text, p.x + 31, y - 22); }
  }
  const goals = [];
  if (g.phase === 'play') {
    if (g.mode === 'tag' && me.role !== 'it') g.players.forEach(p => p.role === 'it' && goals.push([p.x, p.y, HOT]));
    if ((g.mode === 'tag' || g.mode === 'mud') && me.role === 'it') g.players.forEach(p => p.role !== 'it' && !p.frozen && goals.push([p.x, p.y, '#F4F1E6']));
    if (g.mode === 'mud' && me.role !== 'it') g.players.forEach(p => { if (p !== me && (p.frozen || p.role === 'it')) goals.push([p.x, p.y, p.frozen ? '#8FE0B0' : HOT]); });
    if (g.mode === 'flag') { if (me.carry) goals.push([m.bases[me.team].x, m.bases[me.team].y, AMBER]); else goals.push([g.x.flags[1 - me.team].x, g.x.flags[1 - me.team].y, TEAMC[1 - me.team]]); if (g.x.flags[me.team].by) goals.push([g.x.flags[me.team].x, g.x.flags[me.team].y, TEAMC[me.team]]); }
    if (g.mode === 'lava' && g.x.step !== 'lava' && !me.out) g.x.pads.forEach(p => goals.push([p.x, p.y, p.by ? '#8B9399' : AMBER]));
    if (seeker) g.x.pings.forEach(p => goals.push([p.x, p.y, '#FFD78A']));
  }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const [x, y, col] of goals) {
    const sx = (x - box.x) * scale, sy = (y - box.y) * scale; if (sx > 0 && sx < W && sy > 40 && sy < H) continue;
    const px = Math.max(22, Math.min(W - 22, sx)), py = Math.max(100, Math.min(H - 36, sy));
    c.save(); c.translate(px, py); c.rotate(Math.atan2(sy - py, sx - px)); c.fillStyle = col; c.strokeStyle = 'rgba(10,16,20,.7)'; c.lineWidth = 2; poly(c, 12, 0, -7, -9, -3, 0, -7, 9); c.fill(); c.stroke(); c.restore();
  }
  if (g.mode === 'lights' && g.phase === 'play') { c.strokeStyle = LC[g.x.light]; c.lineWidth = 10; c.strokeRect(0, 0, W, H); }
}
// the app icon: a runner caught in a torch beam
export function drawIcon(c, S, k = 1) {
  c.save(); c.scale(S / 512, S / 512); const bg = c.createLinearGradient(0, 0, 0, 512); bg.addColorStop(0, '#0E1C25'); bg.addColorStop(1, '#1B343D'); c.fillStyle = bg; c.fillRect(0, 0, 512, 512);
  c.translate(256, 256); c.scale(k, k); c.translate(-256, -256);
  const b = c.createRadialGradient(20, 470, 20, 20, 470, 640); b.addColorStop(0, '#FFE3A8'); b.addColorStop(.6, '#F2A93B'); b.addColorStop(1, '#D9812A'); poly(c, -140, 560, 330, -190, 760, 60, 760, 330); c.fillStyle = b; c.fill();
  c.strokeStyle = c.fillStyle = '#0F1D26'; c.lineCap = c.lineJoin = 'round';
  const line = (w, ...p) => { c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  c.translate(34, 6);
  el(c, 292, 122, 35, 39); c.fill(); poly(c, 236, 172, 296, 170, 270, 300, 206, 292); c.lineWidth = 26; c.fill(); c.stroke();
  line(30, 284, 184, 326, 240, 378, 222); line(30, 238, 184, 176, 206, 160, 262);
  line(40, 254, 296, 318, 338, 300, 424); line(40, 222, 292, 190, 362, 108, 372); line(26, 300, 428, 334, 432); line(26, 106, 374, 98, 344);
  c.restore();
}
