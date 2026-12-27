// All canvas drawing: characters, playgrounds, seeker's view.
import { SIGHT, NEAR, CONE, canSee } from './sim.js';
import { angDiff, rayHit } from './maps.js';

export const PARTS = {
  skin: { label: 'Skin', opts: ['#FFE0C4', '#F6C79B', '#DDA06D', '#B87646', '#8A5331', '#5C3420'], color: true },
  hair: { label: 'Hair', opts: ['Short', 'Long', 'Curly', 'Bunches', 'Spiky', 'Bun', 'Afro', 'None'] },
  hairColor: { label: 'Hair colour', opts: ['#2B1D18', '#6B3F22', '#B5703A', '#F0C64F', '#D9502E', '#E68AC0', '#4BA3E3', '#6FBF5A'], color: true },
  top: { label: 'Top', opts: ['#E8453C', '#FF9A3D', '#FFC928', '#5DB553', '#2FA8A0', '#4A8FE0', '#8A63D2', '#F07FB0', '#F7F5EC'], color: true },
  bottoms: { label: 'Bottoms', opts: ['#33507A', '#3C3F45', '#7A5538', '#4E7A46', '#9C3B54', '#D8CDB0'], color: true },
  hat: { label: 'Headwear', opts: ['None', 'Cap', 'Bobble hat', 'Crown', 'Bunny ears', 'Bow', 'Headphones', 'Party hat'] },
  face: { label: 'Face', opts: ['Smile', 'Grin', 'Freckles', 'Glasses', 'Cheeky', 'Cool'] },
};
export const KEYS = Object.keys(PARTS);
export const randomLook = () => KEYS.map(k => Math.floor(Math.random() * PARTS[k].opts.length));
export const cleanLook = l => KEYS.map((k, i) => { const v = Array.isArray(l) ? l[i] | 0 : 0; return v >= 0 && v < PARTS[k].opts.length ? v : 0; });
const INK = '#22303D', FONT = 'Grandstander, sans-serif', TEAMC = ['#E8453C', '#3F86DD'];

function shade(hex, k) { const n = parseInt(hex.slice(1), 16), f = c => Math.max(0, Math.min(255, Math.round(c * k))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; }
const el = (c, x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, rx, ry ?? rx, 0, 0, 7); };
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

// feet at 0,0 and about 62 units tall
export function drawChar(c, look, o = {}) {
  const v = i => PARTS[KEYS[i]].opts[look[i]] ?? PARTS[KEYS[i]].opts[0];
  const skin = v(0), hair = look[1], hc = v(2), top = o.team >= 0 ? TEAMC[o.team] : v(3), bot = v(4), hat = look[5], face = look[6];
  const dir = o.dir ?? Math.PI / 2, dx = Math.cos(dir), back = Math.sin(dir) < -.55, walk = o.walk || 0, sw = Math.sin(o.phase || 0) * walk;
  c.save(); c.lineJoin = c.lineCap = 'round'; c.lineWidth = 2; c.strokeStyle = INK;
  if (!o.noShadow) { c.fillStyle = 'rgba(20,32,44,.25)'; el(c, 0, 1, 17, 7); c.fill(); }
  const part = (f) => { c.fillStyle = f; c.fill(); c.stroke(); };
  for (const s of [-1, 1]) { const lift = Math.max(0, s * sw) * 5; rr(c, s * 6 - 4.5 + dx * s * sw * 4, -13 - lift, 9, 13, 4); part(bot); }
  c.translate(0, -Math.abs(sw) * 2.5);
  if (hair === 1 && !back) { rr(c, -15, -48, 30, 28, 10); part(hc); }
  for (const s of [-1, 1]) { c.save(); c.translate(s * 11, -26); c.rotate(o.cheer ? s * -2.5 + Math.sin(o.phase || 0) * .2 : -s * .35 + sw * .7 * s); rr(c, -3.5, 0, 7, 14, 3.5); part(top); el(c, 0, 14, 3.4); part(skin); c.restore(); }
  rr(c, -11, -30, 22, 20, 8); part(top);
  // head
  const hx = dx * 2;
  c.translate(hx, 0);
  if (hair === 6) { el(c, 0, -46, 21, 20); part(hc); }
  if (hair === 3) for (const s of [-1, 1]) { el(c, s * 18, -38, 6, 8); part(hc); }
  el(c, 0, -42, 15.5, 14.5); part(skin);
  if (!back) {
    const fx = dx * 6; c.save(); c.translate(fx, 0); c.fillStyle = INK;
    const cool = face === 5;
    if (cool) { rr(c, -11, -44, 9.5, 6.5, 2.5); c.fill(); rr(c, 1.5, -44, 9.5, 6.5, 2.5); c.fill(); c.beginPath(); c.moveTo(-3, -42.5); c.lineTo(3, -42.5); c.stroke(); }
    else if (o.blink) { c.beginPath(); c.moveTo(-8, -40); c.lineTo(-3.5, -40); c.moveTo(3.5, -40); c.lineTo(8, -40); c.stroke(); }
    else { el(c, -5.6, -40.5, 2.1, 2.9); c.fill(); if (face === 4) { c.beginPath(); c.moveTo(3.4, -40); c.quadraticCurveTo(6, -43, 8.4, -40); c.stroke(); } else { el(c, 5.6, -40.5, 2.1, 2.9); c.fill(); } }
    if (face === 3) { c.lineWidth = 1.5; el(c, -5.8, -40.5, 5); c.stroke(); el(c, 5.8, -40.5, 5); c.stroke(); c.lineWidth = 2; }
    if (face === 2) { c.fillStyle = shade(skin, .72); for (const [x, y] of [[-10, -36], [-7.5, -34.5], [-6, -36.5], [10, -36], [7.5, -34.5], [6, -36.5]]) { el(c, x, y, .9); c.fill(); } }
    if (face === 1) { c.beginPath(); c.moveTo(-5, -35.5); c.quadraticCurveTo(0, -27, 5, -35.5); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.stroke(); }
    else { c.beginPath(); c.moveTo(-3.6, -34); c.quadraticCurveTo(0, face === 5 ? -33 : -30.5, 3.6, -34.4); c.stroke(); }
    if (face === 4) { c.fillStyle = '#EE6F7D'; el(c, 1.6, -31.2, 2, 2.4); c.fill(); }
    c.restore();
  }
  // hair on top
  const cap = () => { c.beginPath(); if (back) c.ellipse(0, -42, 16, 15, 0, 0, 7); else { c.arc(0, -42, 16, Math.PI * .98, Math.PI * 2.02); c.quadraticCurveTo(9, -51, 2 - dx * 5, -49.5); c.quadraticCurveTo(-8, -50, -15.8, -41); } c.closePath(); part(hc); };
  if (hair === 0 || hair === 3) cap();
  if (hair === 1) { if (back) { rr(c, -16, -57, 32, 38, 13); part(hc); } else cap(); }
  if (hair === 2) { if (back) cap(); for (const [x, y, r] of [[-13, -47, 6], [-6, -54, 7], [4, -55, 7], [12, -49, 6.5]]) { el(c, x, y, r); part(hc); } }
  if (hair === 4) { c.beginPath(); c.moveTo(-16, -42); for (const [x, y] of [[-19, -53], [-11, -52], [-9, -63], [-1, -54], [6, -64], [9, -53], [18, -55]]) c.lineTo(x, y); c.lineTo(16, -42); if (back) c.quadraticCurveTo(0, -20, -16, -42); else c.quadraticCurveTo(0, -56, -16, -42); c.closePath(); part(hc); }
  if (hair === 5) { el(c, 0, -60, 7.5); part(hc); cap(); }
  if (hair === 6) { c.beginPath(); if (back) c.ellipse(0, -46, 21, 20, 0, 0, 7); else { c.arc(0, -47, 19, Math.PI, 0); c.quadraticCurveTo(0, -56, -19, -47); } c.closePath(); c.fillStyle = hc; c.fill(); if (back) c.stroke(); }
  // headwear
  if (hat === 1) { c.beginPath(); c.arc(0, -47, 16, Math.PI, 0); c.closePath(); part('#E8453C'); if (!back) { rr(c, -9 + dx * 9, -49, 18, 5.5, 3); part('#B9302A'); } }
  if (hat === 2) { c.beginPath(); c.arc(0, -47, 16.5, Math.PI, 0); c.closePath(); part('#4A8FE0'); rr(c, -18, -50, 36, 7, 3.5); part('#F7F5EC'); el(c, 0, -65, 5); part('#F7F5EC'); }
  if (hat === 3) { c.beginPath(); c.moveTo(-13, -51); c.lineTo(-15, -66); c.lineTo(-7, -59); c.lineTo(0, -69); c.lineTo(7, -59); c.lineTo(15, -66); c.lineTo(13, -51); c.closePath(); part('#FFC928'); }
  if (hat === 4) for (const s of [-1, 1]) { c.save(); c.translate(s * 7, -54); c.rotate(s * .2); el(c, 0, -9, 4.8, 12); part('#F7F5EC'); c.fillStyle = '#F4A6BE'; el(c, 0, -8, 2, 8); c.fill(); c.restore(); }
  if (hat === 5) { c.save(); c.translate(8, -56); c.rotate(.25); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 0); c.lineTo(s * 11, -6); c.lineTo(s * 11, 6); c.closePath(); part('#F0588F'); } el(c, 0, 0, 3.2); part('#F0588F'); c.restore(); }
  if (hat === 6) { c.lineWidth = 6; c.beginPath(); c.arc(0, -43, 18, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#8A63D2'; c.stroke(); c.lineWidth = 2; c.strokeStyle = INK; for (const s of [-1, 1]) { rr(c, s * 17 - 4, -46, 8, 13, 4); part('#8A63D2'); } }
  if (hat === 7) { c.beginPath(); c.moveTo(-10, -52); c.lineTo(1, -76); c.lineTo(11, -52); c.closePath(); part('#2FA8A0'); c.fillStyle = '#FFC928'; for (const [x, y] of [[-3, -57], [5, -58], [1, -66]]) { el(c, x, y, 1.9); c.fill(); } el(c, 1, -76, 3.6); part('#FFC928'); }
  c.restore();
}

function viewPoly(map, s) {
  const pts = [];
  for (let i = 0; i < 220; i++) {
    const a = i / 220 * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a); let r = angDiff(a, s.dir) < CONE ? SIGHT : NEAR;
    for (const o of map.solids) if (o.sight) r = Math.min(r, rayHit(o, s.x, s.y, dx, dy) + 12);
    pts.push(s.x + dx * r, s.y + dy * r);
  }
  return pts;
}
function polyPath(c, p) { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }

const GROUND = { grass: '#7DBB59', tarmac: '#5B6B7A', carpet: '#C98F5C' };
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s); };
function ground(c, g, m, box, clock) {
  c.fillStyle = m.ground === 'grass' ? '#5E9A45' : m.ground === 'carpet' ? '#8C5E3A' : '#4A5865'; c.fillRect(box.x, box.y, box.w, box.h);
  c.fillStyle = GROUND[m.ground]; c.fillRect(0, 0, m.w, m.h);
  if (m.ground === 'grass') { c.fillStyle = '#87C463'; for (let x = 0; x < m.w; x += 200) c.fillRect(x, 0, 100, m.h); }
  if (m.ground === 'carpet') { c.strokeStyle = '#B67E4D'; c.lineWidth = 2; c.beginPath(); for (let y = 60; y < m.h; y += 60) { c.moveTo(0, y); c.lineTo(m.w, y); for (let x = (y / 60 % 2) * 90 + 60; x < m.w; x += 180) { c.moveTo(x, y); c.lineTo(x, y + 60); } } c.stroke(); }
  c.lineWidth = 2.5; c.lineCap = 'round';
  for (let i = 0; i < m.w * m.h / 9000; i++) {
    const x = hash(i) * m.w, y = hash(i + 999) * m.h; if (x < box.x || y < box.y || x > box.x + box.w || y > box.y + box.h) continue;
    if (m.ground === 'grass') { if (i % 7) { c.strokeStyle = '#69A84A'; c.beginPath(); c.moveTo(x - 4, y - 6); c.lineTo(x, y); c.lineTo(x + 4, y - 7); c.stroke(); } else { c.fillStyle = ['#fff', '#FFD94D', '#F7A8C4'][i % 3]; el(c, x, y, 3); c.fill(); } }
    else if (m.ground === 'tarmac') { c.fillStyle = i % 2 ? '#667685' : '#51606E'; c.fillRect(x, y, 4, 3); }
  }
  const W = 'rgba(247,245,236,.85)', Y = '#FFC928';
  for (const d of m.decor) {
    c.lineWidth = 6; c.lineCap = 'butt';
    if (d.t === 'court') { c.strokeStyle = W; c.strokeRect(d.x, d.y, d.w, d.h); c.beginPath(); c.moveTo(d.x + d.w / 2, d.y); c.lineTo(d.x + d.w / 2, d.y + d.h); c.stroke(); el(c, d.x + d.w / 2, d.y + d.h / 2, 60); c.stroke(); c.strokeStyle = Y; for (const s of [0, 1]) { c.beginPath(); c.arc(d.x + s * d.w, d.y + d.h / 2, 70, s ? Math.PI / 2 : -Math.PI / 2, s ? Math.PI * 1.5 : Math.PI / 2); c.stroke(); } }
    if (d.t === 'hopscotch') { c.lineWidth = 4; c.font = `800 24px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; let n = 1, y = d.y + 200; for (const k of [1, 2, 1, 2, 1]) { for (let i = 0; i < k; i++) { const x = d.x + (k === 1 ? 20 : i * 40); c.strokeStyle = [Y, W, '#6CC4F0'][n % 3]; c.strokeRect(x, y, 40, 40); c.fillStyle = W; c.fillText(n++, x + 20, y + 22); } y -= 40; } }
    if (d.t === 'half') {
      c.fillStyle = 'rgba(232,69,60,.13)'; c.fillRect(0, 0, m.w / 2, m.h); c.fillStyle = 'rgba(63,134,221,.16)'; c.fillRect(m.w / 2, 0, m.w / 2, m.h);
      c.strokeStyle = '#fff'; c.strokeRect(10, 10, m.w - 20, m.h - 20); c.beginPath(); c.moveTo(m.w / 2, 10); c.lineTo(m.w / 2, m.h - 10); c.stroke();
      m.bases.forEach((b, i) => { c.strokeStyle = TEAMC[i]; c.fillStyle = 'rgba(255,255,255,.55)'; el(c, b.x, b.y, 62); c.fill(); c.stroke(); });
    }
    if (d.t === 'lanes') {
      c.strokeStyle = W; c.setLineDash([26, 26]); c.lineWidth = 4; c.beginPath(); for (let x = 190; x < m.w; x += 190) { c.moveTo(x, m.finish + 10); c.lineTo(x, m.start - 10); } c.stroke(); c.setLineDash([]);
      c.fillStyle = Y; c.fillRect(0, m.start - 6, m.w, 12); for (let x = 0; x < m.w; x += 40) for (const k of [0, 1]) { c.fillStyle = (x / 40 + k) % 2 ? '#fff' : INK; c.fillRect(x, m.finish - 20 + k * 20, 40, 20); }
      c.fillStyle = W; c.font = `900 60px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Start', m.w / 2, m.start + 110);
    }
    if (d.t === 'rug') { c.fillStyle = '#4C8F92'; rr(c, d.x - 330, d.y - 230, 660, 460, 40); c.fill(); c.strokeStyle = '#F2D28B'; c.lineWidth = 10; rr(c, d.x - 300, d.y - 200, 600, 400, 26); c.stroke(); }
  }
  if (g.mode === 'lava' && g.x.step === 'lava') {
    c.fillStyle = '#EE5A24'; c.fillRect(0, 0, m.w, m.h);
    for (let i = 0; i < 46; i++) { const x = hash(i) * m.w, y = hash(i + 50) * m.h, r = 16 + 14 * Math.sin(clock * 2.4 + i); c.fillStyle = i % 2 ? '#FF9A2E' : '#FFC83B'; el(c, x, y, r + 14, (r + 14) * .6); c.fill(); }
  }
  c.lineCap = 'round';
  if (m.id !== 'lounge') { c.strokeStyle = m.ground === 'grass' ? '#8A5E3B' : '#33414E'; c.lineWidth = 10; c.strokeRect(-5, -5, m.w + 10, m.h + 10); }
}
function block(c, s, h, top, front) { c.fillStyle = 'rgba(20,32,44,.2)'; rr(c, s.x + 6, s.y + 8, s.w, s.h, 8); c.fill(); c.fillStyle = front; rr(c, s.x, s.y - h + 6, s.w, s.h + h - 6, 7); c.fill(); c.fillStyle = top; rr(c, s.x, s.y - h, s.w, s.h, 7); c.fill(); }
function solid(c, s, me, clock) {
  const { type: t, x, y, w, h } = s;
  if (t === 'hedge') { block(c, s, 22, '#4C8F3C', '#35692B'); c.fillStyle = '#5FA64C'; for (let i = 0; i < w * h / 700; i++) { el(c, x + 9 + hash(i + x) * (w - 18), y - 14 + hash(i + y) * (h - 16), 5, 3.5); c.fill(); } }
  else if (t === 'wall') { block(c, s, 26, '#C66B4E', '#9A4B34'); c.strokeStyle = '#E0967C'; c.lineWidth = 2; c.beginPath(); if (w > h) for (let i = x + 28; i < x + w - 5; i += 28) { c.moveTo(i, y - 24); c.lineTo(i, y - 28 + h); } else for (let i = y; i < y + h - 28; i += 28) { c.moveTo(x + 2, i); c.lineTo(x + w - 2, i); } c.stroke(); }
  else if (t === 'hut') { block(c, s, 46, '#B9553E', '#D9B27C'); c.fillStyle = '#9A4231'; c.fillRect(x, y - 46 + h / 2 - 3, w, 6); c.fillStyle = '#6E4A2C'; rr(c, x + w / 2 - 17, y + h - 38, 34, 38, 4); c.fill(); }
  else if (t === 'building') { block(c, s, 0, '#8C98A5', '#C66B4E'); c.fillStyle = '#C66B4E'; c.fillRect(x, y + h - 66, w, 66); c.fillStyle = '#A9DDF3'; for (let i = 0; i < 6; i++) if (i !== 2 && i !== 3) { rr(c, x + 24 + i * 90, y + h - 52, 58, 32, 4); c.fill(); } c.fillStyle = '#FFC928'; rr(c, x + w / 2 - 42, y + h - 56, 84, 56, 4); c.fill(); c.strokeStyle = '#B9852A'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + w / 2, y + h - 56); c.lineTo(x + w / 2, y + h); c.stroke(); }
  else if (t === 'shed') { block(c, s, 34, '#4FA6A0', '#2F6F70'); c.strokeStyle = '#7CC5BF'; c.lineWidth = 4; c.beginPath(); for (let i = x + 23; i < x + w; i += 23) { c.moveTo(i, y - 28); c.lineTo(i, y - 40 + h); } c.stroke(); }
  else if (t === 'crate') { block(c, s, 24, '#D9A25E', '#A87339'); c.strokeStyle = '#A87339'; c.lineWidth = 4; c.beginPath(); c.moveTo(x + 8, y - 16); c.lineTo(x + w - 8, y + h - 32); c.moveTo(x + w - 8, y - 16); c.lineTo(x + 8, y + h - 32); c.stroke(); }
  else if (t === 'bins') { block(c, s, 26, '#5DB553', '#3E7F38'); c.fillStyle = '#3E7F38'; c.fillRect(x + w / 2 - 2, y - 26, 4, h); }
  else if (t === 'bench') { block(c, s, 12, '#C98B4F', '#7D5230'); c.fillStyle = '#A86F3C'; c.fillRect(x + 4, y - 3, w - 8, 4); }
  else if (t === 'cones') for (let i = 14; i < w; i += 34) { c.fillStyle = '#D9531E'; c.beginPath(); c.moveTo(x + i - 11, y + h); c.lineTo(x + i, y - 10); c.lineTo(x + i + 11, y + h); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.fillRect(x + i - 6, y + 7, 12, 5); }
  else if (t === 'pond') { c.fillStyle = '#D9C08A'; el(c, x, y, s.r + 6, s.r + 4); c.fill(); c.fillStyle = '#58B7E8'; el(c, x, y, s.r - 6); c.fill(); c.strokeStyle = '#A9E0F7'; c.lineWidth = 4; for (const k of [0, 1, 2]) { c.beginPath(); c.arc(x - 30 + k * 30, y - 24 + k * 26 + Math.sin(clock + k) * 3, 14, .3, 2.6); c.stroke(); } }
  else if (t === 'tree') {
    c.fillStyle = 'rgba(20,32,44,.22)'; el(c, x + 6, y + 8, 52, 30); c.fill(); c.fillStyle = '#7D5230'; rr(c, x - 11, y - 44, 22, 58, 6); c.fill();
    c.globalAlpha = me && Math.hypot(me.x - x, me.y - 20 - (y - 80)) < 78 ? .45 : 1;
    c.fillStyle = '#3E8A41'; for (const [a, b, r] of [[-30, -70, 32], [30, -70, 32], [0, -100, 38], [0, -62, 34]]) { el(c, x + a, y + b, r); c.fill(); }
    c.fillStyle = '#57A654'; for (const [a, b, r] of [[-26, -80, 20], [10, -108, 22], [30, -78, 17]]) { el(c, x + a, y + b, r); c.fill(); } c.globalAlpha = 1;
  } else if (t === 'sofa') { block(c, s, 20, '#6D5BB0', '#4E3F88'); c.fillStyle = '#8573C6'; for (const i of [0, 1, 2]) { rr(c, x + 14 + i * 92, y + 4, 86, 38, 9); c.fill(); } }
  else if (t === 'shelf') { block(c, s, 20, '#8A5A34', '#5F3B20'); for (let i = 0; i < 9; i++) { c.fillStyle = ['#E8453C', '#FFC928', '#4A8FE0', '#5DB553'][i % 4]; c.fillRect(x + 8, y - 8 + i * 26, w - 16, 18); } }
  else if (t === 'tv') { block(c, s, 26, '#33414E', '#22303D'); }
}
function bush(c, b, me, seek) {
  const inside = me && Math.hypot(me.x - b.x, me.y - b.y) < b.r;
  c.globalAlpha = inside ? .5 : 1; c.fillStyle = 'rgba(20,32,44,.2)'; el(c, b.x + 4, b.y + 18, b.r + 4, b.r * .6); c.fill();
  c.fillStyle = '#2F7A3C'; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; el(c, b.x + Math.cos(a) * b.r * .55, b.y - 10 + Math.sin(a) * b.r * .42, b.r * .5); c.fill(); }
  c.fillStyle = '#43984C'; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .4; el(c, b.x + Math.cos(a) * b.r * .4, b.y - 18 + Math.sin(a) * b.r * .28, b.r * .33); c.fill(); }
  c.fillStyle = '#E8453C'; for (let i = 0; i < 5; i++) { el(c, b.x + (hash(i + b.x) - .5) * b.r * 1.3, b.y - 14 + (hash(i + b.y) - .5) * b.r * .8, 3); c.fill(); } c.globalAlpha = 1;
}
function flagpole(c, x, y, col, clock) { c.strokeStyle = '#F7F5EC'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 64); c.stroke(); c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 2, y - 64); for (let i = 0; i <= 6; i++) c.lineTo(x + 2 + i * 7, y - 64 + Math.sin(clock * 6 + i) * 2.5); for (let i = 6; i >= 0; i--) c.lineTo(x + 2 + i * 7, y - 36 + Math.sin(clock * 6 + i) * 2.5); c.closePath(); c.fill(); c.stroke(); }

const TEACHER = [1, 5, 1, 6, 1, 0, 3];
// view = the game object (or a guest's copy of it). Returns nothing.
export function drawWorld(c, g, me, W, H, dpr, clock, bubbles) {
  const m = g.map, scale = Math.max(.62, Math.min(1.7, Math.sqrt(W * H / 520000))), vw = W / scale, vh = H / scale;
  const cl = (p, v, s) => s <= v ? s / 2 : Math.max(v / 2 - 60, Math.min(s - v / 2 + 60, p));
  const cx = cl(me.x, vw, m.w), cy = cl(me.y - 20, vh, m.h);
  const box = { x: cx - vw / 2, y: cy - vh / 2, w: vw, h: vh };
  c.setTransform(dpr * scale, 0, 0, dpr * scale, -box.x * dpr * scale, -box.y * dpr * scale);
  ground(c, g, m, box, clock);
  const hiding = g.mode === 'hide' && g.phase !== 'end', seeker = hiding && me.role === 'it';
  if (hiding && !seeker && g.phase === 'play') for (const s of g.players) if (s.role === 'it') { c.fillStyle = 'rgba(255,214,64,.3)'; c.beginPath(); polyPath(c, viewPoly(m, s)); c.fill(); }
  if (g.mode === 'lava') for (const p of g.x.pads) { const col = ['#E8453C', '#FFC928', '#4A8FE0', '#5DB553', '#8A63D2', '#F07FB0'][p.c]; c.fillStyle = 'rgba(20,32,44,.3)'; rr(c, p.x - 38, p.y - 26, 78, 66, 18); c.fill(); c.fillStyle = shade(col, .7); rr(c, p.x - 40, p.y - 30, 80, 66, 18); c.fill(); c.fillStyle = col; rr(c, p.x - 40, p.y - 36, 80, 62, 18); c.fill(); if (p.by) { c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke(); } }
  const L = [], pad = 140, inBox = (x, y, w = 0, h = 0) => x + w > box.x - pad && y + h > box.y - pad && x < box.x + box.w + pad && y < box.y + box.h + pad;
  for (const s of m.solids) if (s.k === 'circ' ? inBox(s.x, s.y) : inBox(s.x, s.y, s.w, s.h)) L.push([s.type === 'pond' ? -1 : s.k === 'circ' ? s.y : s.y + s.h, () => solid(c, s, me, clock)]);
  for (const b of m.bushes) if (inBox(b.x, b.y)) L.push([b.y + 22, () => bush(c, b, me)]);
  if (g.mode === 'flag') g.x.flags.forEach((f, i) => { if (!f.by) L.push([f.y, () => flagpole(c, f.x, f.y, TEAMC[i], clock)]); });
  if (g.mode === 'lights') L.push([130, () => { c.save(); c.translate(m.w / 2, 130); c.scale(1.35, 1.35); drawChar(c, TEACHER, { dir: g.x.light === 'red' ? Math.PI / 2 : -Math.PI / 2 }); c.restore(); const col = { red: '#E8453C', amber: '#FFC928', green: '#5DB553' }[g.x.light]; c.fillStyle = INK; rr(c, m.w / 2 + 50, 40, 46, 100, 12); c.fill(); ['red', 'amber', 'green'].forEach((k, i) => { c.fillStyle = g.x.light === k ? col : '#46566A'; el(c, m.w / 2 + 73, 58 + i * 31, 11); c.fill(); }); }]);
  const shown = [];
  for (const p of g.players) {
    if (!inBox(p.x, p.y) || (seeker && p !== me && p.role !== 'it' && !(g.phase === 'play' && canSee(m, me, p)))) continue;
    if (p.out && g.mode === 'lava' && g.x.step !== 'lava') continue;
    shown.push(p);
    L.push([p.y, () => {
      const sp = Math.hypot(p.vx, p.vy); p.walk = (p.walk || 0) + sp * .0011;
      const isIt = ['tag', 'mud', 'hide'].includes(g.mode) && p.role === 'it';
      c.save(); c.translate(p.x, p.y + 12);
      if (isIt || p === me) { c.strokeStyle = isIt ? '#E8453C' : '#fff'; c.lineWidth = 4; el(c, 0, 1, 23, 11); c.stroke(); }
      if (p.dashT > 0) { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 4; for (const k of [-14, -30, -46]) { c.beginPath(); c.moveTo(-Math.cos(p.dir) * 24, k - Math.sin(p.dir) * 20); c.lineTo(-Math.cos(p.dir) * 52, k - Math.sin(p.dir) * 48); c.stroke(); } }
      if (p.out) { c.globalAlpha = .5; c.translate(0, 14); c.beginPath(); c.rect(-40, -90, 80, 78); c.clip(); }
      if (p.safe > 0 && Math.floor(clock * 10) % 2) c.globalAlpha = .55;
      if (p.stun > 0 && g.mode !== 'flag') c.translate(Math.sin(clock * 40) * 1.5, 0);
      drawChar(c, p.look, { dir: p.dir, walk: Math.min(1, sp / 110), phase: p.walk * 90, team: p.team, blink: p.frozen || (hash(Math.floor(clock * 3) + p.name.length * 7) > .94), cheer: g.phase === 'end' && g.result?.winners.includes(p.id) });
      if (p.frozen) { c.fillStyle = '#7A5538'; el(c, 0, 0, 25, 12); c.fill(); c.fillStyle = '#93694A'; el(c, -5, -3, 15, 6); c.fill(); if (p.thaw > 0) { c.strokeStyle = '#FFC928'; c.lineWidth = 6; c.beginPath(); c.arc(0, -36, 34, -1.57, -1.57 + p.thaw * 6.283); c.stroke(); } }
      c.restore(); if (p.carry) flagpole(c, p.x - 16, p.y - 10, TEAMC[1 - p.team], clock);
    }]);
  }
  L.sort((a, b) => a[0] - b[0]).forEach(i => i[1]());
  if (seeker && g.phase === 'play') { c.fillStyle = 'rgba(24,36,48,.58)'; c.beginPath(); c.rect(box.x - 9, box.y - 9, box.w + 18, box.h + 18); polyPath(c, viewPoly(m, me)); c.fill('evenodd'); }
  // names, bubbles, being-spotted meters
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  for (const p of shown) {
    const y = p.y - 72; c.font = `800 ${15 / Math.max(.8, Math.min(1, scale))}px ${FONT}`; c.lineWidth = 4; c.strokeStyle = 'rgba(34,48,61,.85)'; c.fillStyle = p === me ? '#FFE27A' : '#fff';
    const n = p === me ? 'You' : p.name; c.strokeText(n, p.x, y); c.fillText(n, p.x, y);
    if (p.seen > .02 && !seeker) { c.lineWidth = 6; c.strokeStyle = '#E8453C'; c.beginPath(); c.arc(p.x, p.y - 32, 38, -1.57, -1.57 + p.seen * 6.283); c.stroke(); }
    const b = bubbles?.get(p.id); if (b && b.until > clock) { c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2; rr(c, p.x + 8, y - 48, 44, 40, 14); c.fill(); c.stroke(); c.font = '24px sans-serif'; c.fillStyle = INK; c.fillText(b.text, p.x + 30, y - 27); }
  }
  // arrows for important things that are off screen
  const goals = [];
  if (g.phase === 'play') {
    if (g.mode === 'tag' && me.role !== 'it') g.players.forEach(p => p.role === 'it' && goals.push([p.x, p.y, '#E8453C']));
    if (g.mode === 'tag' && me.role === 'it' || g.mode === 'mud' && me.role === 'it') g.players.forEach(p => p.role !== 'it' && !p.frozen && goals.push([p.x, p.y, '#fff']));
    if (g.mode === 'mud' && me.role !== 'it') g.players.forEach(p => { if (p !== me && (p.frozen || p.role === 'it')) goals.push([p.x, p.y, p.frozen ? '#FFC928' : '#E8453C']); });
    if (g.mode === 'flag') { if (me.carry) goals.push([m.bases[me.team].x, m.bases[me.team].y, '#FFC928']); else goals.push([g.x.flags[1 - me.team].x, g.x.flags[1 - me.team].y, TEAMC[1 - me.team]]); if (g.x.flags[me.team].by) goals.push([g.x.flags[me.team].x, g.x.flags[me.team].y, TEAMC[me.team]]); }
    if (g.mode === 'lava' && g.x.step === 'warn' && !me.out) g.x.pads.forEach(p => !p.by && goals.push([p.x, p.y, '#FFC928']));
  }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const [x, y, col] of goals) {
    const sx = (x - box.x) * scale, sy = (y - box.y) * scale, t = 96, b = H - 36, l = 26, r = W - 26;
    if (sx > 0 && sx < W && sy > 40 && sy < H) continue;
    const px = Math.max(l, Math.min(r, sx)), py = Math.max(t, Math.min(b, sy));
    c.save(); c.translate(px, py); c.rotate(Math.atan2(sy - py, sx - px)); c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(15, 0); c.lineTo(-9, -12); c.lineTo(-4, 0); c.lineTo(-9, 12); c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  if (g.mode === 'lights' && g.phase === 'play') { c.strokeStyle = { red: '#E8453C', amber: '#FFC928', green: '#5DB553' }[g.x.light]; c.lineWidth = 14; c.strokeRect(0, 0, W, H); }
}
