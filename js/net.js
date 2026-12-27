// Online rooms: players connect straight to the host's device. A public PeerJS server only introduces them.
const PREFIX = 'playtime-pals-v2-', LETTERS = 'BCDFGHJKLMNPRSTVWXZ';
export const MAX = 8;
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
let lib;
const loadLib = () => lib || (lib = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = () => ok(window.Peer); s.onerror = () => { lib = null; no(new Error('load')); }; document.head.append(s); }));
function options() { // a local server can stand in for the public one while testing on localhost
  const p = new URLSearchParams(location.search).get('peerport');
  return p && location.hostname === 'localhost' ? { host: 'localhost', port: +p, path: '/', secure: false, config: { iceServers: [] } } : {};
}
const WORDS = {
  'peer-unavailable': 'No room has that code. Check the letters, and ask the host to keep the game open on their screen.',
  network: 'Can’t reach the online service. Check your internet and try again.',
  lost: 'The host left or lost connection.', full: 'That room is full.', timeout: 'Couldn’t connect to that room. Try again, or use the same Wi-Fi as the host.',
};
const explain = e => WORDS[e?.type || e?.message] || WORDS.network;

export async function hostRoom({ onJoin, onLeave, onMessage, onError }) {
  const Peer = await loadLib().catch(() => { throw new Error(WORDS.network); });
  const open = () => new Promise((ok, no) => {
    const code = Array.from(crypto.getRandomValues(new Uint32Array(4)), n => LETTERS[n % LETTERS.length]).join('');
    const peer = new Peer(PREFIX + code, options()), t = setTimeout(() => { peer.destroy(); no({ type: 'network' }); }, 15000);
    peer.once('open', () => { clearTimeout(t); ok({ peer, code }); });
    peer.once('error', e => { clearTimeout(t); peer.destroy(); no(e); });
  });
  let r; for (let i = 0; !r; i++) try { r = await open(); } catch (e) { if (e.type !== 'unavailable-id' || i > 4) throw new Error(explain(e)); }
  const { peer, code } = r, guests = new Map(); let n = 0, dead = false, busy = false;
  const wake = () => { if (!dead && peer.disconnected && !peer.destroyed) try { peer.reconnect(); } catch {} };
  const drop = id => { const g = guests.get(id); if (!g) return; guests.delete(id); try { g.conn.close(); } catch {} onLeave(id); };
  peer.on('disconnected', () => setTimeout(wake, 1500)); peer.on('error', e => { if (e.type === 'network') setTimeout(wake, 3000); });
  document.addEventListener('visibilitychange', wake);
  peer.on('connection', conn => {
    let id = null; const kill = setTimeout(() => id || conn.close(), 15000);
    conn.on('data', d => {
      if (!d || typeof d !== 'object') return;
      if (!id) { if (d.k !== 'join') return; clearTimeout(kill); if (guests.size >= MAX - 1) { conn.send({ k: 'full' }); setTimeout(() => conn.close(), 500); return; } id = 'g' + (++n); guests.set(id, { conn, at: Date.now() }); onJoin(id, d); return; }
      const g = guests.get(id); if (!g) return; g.at = Date.now(); if (d.k === 'bye') return drop(id); if (d.k !== 'hb') onMessage(id, d);
    });
    conn.on('close', () => id && drop(id)); conn.on('error', () => id && drop(id));
  });
  let last = Date.now();
  const beat = setInterval(() => { const now = Date.now(); if (now - last > 6000) guests.forEach(g => { g.at = now; }); last = now; room.all({ k: 'hb' }); guests.forEach((g, id) => { if (now - g.at > (busy ? 12000 : 60000)) drop(id); }); }, 2000);
  const send = (g, m) => { if (g.conn.open && !(m.k === 's' && g.conn.dataChannel?.bufferedAmount > 60000)) try { g.conn.send(m); } catch {} };
  const room = { code, host: true, to: (id, m) => guests.has(id) && send(guests.get(id), m), all: m => guests.forEach(g => send(g, m)), playing: b => { busy = b; guests.forEach(g => { g.at = Date.now(); }); },
    close() { dead = true; clearInterval(beat); document.removeEventListener('visibilitychange', wake); room.all({ k: 'bye' }); setTimeout(() => peer.destroy(), 300); } };
  return room;
}
export async function joinRoom(code, hello, { onMessage, onLost }) {
  const Peer = await loadLib().catch(() => { throw new Error(WORDS.network); });
  return new Promise((ok, no) => {
    const peer = new Peer(options()); let conn, live = false, dead = false, at = Date.now(), beat;
    const fail = e => { if (live || dead) return; dead = true; clearTimeout(t); peer.destroy(); no(new Error(explain(e))); };
    const lost = w => { if (!live || dead) return; room.close(); onLost(WORDS[w || 'lost']); };
    const t = setTimeout(() => fail({ type: 'timeout' }), 20000);
    const room = { code, host: false, send: m => { if (conn?.open) try { conn.send(m); } catch {} }, close() { room.send({ k: 'bye' }); dead = true; clearInterval(beat); setTimeout(() => peer.destroy(), 200); } };
    peer.on('error', e => fail(e));
    peer.on('open', () => {
      if (conn) return; conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      conn.on('open', () => conn.send({ k: 'join', ...hello }));
      conn.on('data', d => {
        at = Date.now(); if (d.k === 'full') return fail({ type: 'full' }); if (d.k === 'bye') return lost();
        if (!live) { live = true; clearTimeout(t); let tick = Date.now(); beat = setInterval(() => { const now = Date.now(); if (now - tick > 6000) at = now; tick = now; room.send({ k: 'hb' }); if (now - at > 60000) lost(); }, 2000); ok(room); }
        if (d.k !== 'hb') onMessage(d);
      });
      conn.on('close', () => live ? lost() : fail({ type: 'timeout' })); conn.on('error', () => live ? lost() : fail({ type: 'timeout' }));
    });
  });
}
