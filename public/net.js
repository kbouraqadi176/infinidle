// Liaison entre joueurs. L'hôte du salon fait autorité ; les autres ne parlent qu'à lui.
// Deux transports : PeerJS (liaison directe entre appareils) et BroadcastChannel (?net=local, pour les tests sur une seule machine).
const LOCAL = new URLSearchParams(location.search).get('net') === 'local';
const PREFIX = 'infinidle-kb-';
const uid = () => Math.random().toString(36).slice(2, 10);

let lib = null;
const loadPeer = () => lib || (lib = new Promise((ok, ko) => {
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
  s.onload = () => ok(window.Peer); s.onerror = () => { lib = null; s.remove(); ko(new Error('lib')); };
  document.head.append(s);
}));

// ---- hôte
export async function hostRoom(code, onMessage) {
  if (LOCAL) {
    const bc = new BroadcastChannel(PREFIX + code);
    bc.onmessage = ({ data }) => { if (data.to === 'host') onMessage(data.from, data.msg); };
    return { send: (to, msg) => bc.postMessage({ to, msg }), close: () => bc.close() };
  }
  const Peer = await loadPeer(), conns = new Map();
  const peer = new Peer(PREFIX + code);
  await new Promise((ok, ko) => { peer.once('open', ok); peer.once('error', ko); });
  peer.on('connection', c => {
    conns.set(c.peer, c);
    c.on('data', msg => onMessage(c.peer, msg));
    c.on('close', () => { conns.delete(c.peer); onMessage(c.peer, { t: 'bye' }); });
  });
  peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
  return { send: (to, msg) => { const c = conns.get(to); if (c && c.open) c.send(msg); }, close: () => peer.destroy() };
}

// ---- invité
export async function joinRoom(code, onMessage, onClose) {
  if (LOCAL) {
    const me = uid(), bc = new BroadcastChannel(PREFIX + code);
    bc.onmessage = ({ data }) => { if (data.to === me) onMessage(data.msg); };
    return { send: msg => bc.postMessage({ to: 'host', from: me, msg }), close: () => bc.close() };
  }
  const Peer = await loadPeer(), peer = new Peer();
  const fail = e => { peer.destroy(); throw e; };
  await new Promise((ok, ko) => { peer.once('open', ok); peer.once('error', ko); }).catch(fail);
  const conn = peer.connect(PREFIX + code, { reliable: true });
  await new Promise((ok, ko) => {
    const t = setTimeout(() => ko(new Error('timeout')), 12000);
    conn.once('open', () => { clearTimeout(t); ok(); });
    peer.once('error', e => { clearTimeout(t); ko(e); });
  }).catch(fail);
  let closed = false;
  conn.on('data', onMessage);
  conn.on('close', () => { if (!closed) { closed = true; peer.destroy(); onClose(); } });
  return { send: msg => { if (conn.open) conn.send(msg); }, close: () => { closed = true; peer.destroy(); } };
}
