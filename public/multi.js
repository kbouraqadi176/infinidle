// Multijoueur tour par tour : un personnage secret commun, chacun voit les noms proposés par les autres
// mais seulement une partie de leurs couleurs, tirée au hasard. L'hôte calcule tout et n'envoie à chacun que ce qu'il a le droit de voir.
import { $, esc, DIFFS, store, save, loadData, show, cmp, avatar, riddleImg, searchBox, sound, confetti, MODES, availableModes, candidates, loadQuotes, quoteOf, quoteClues, drawRiddle } from './core.js';

// image floue et silhouette : aucune vignette tant que la manche dure
const blind = () => V && V.phase !== 'end' && ['image', 'silhouette'].includes(V.settings.m);
const vignette = (data, x, cls = '') => store.images !== false && !blind() && data?.avatars && x ? avatar(x, cls, data.art) : '';
import { hostRoom, joinRoom } from './net.js';

const COLORS = ['#ff5d5d', '#4aa8ff', '#3ecf8e', '#ffcf3f', '#c77dff', '#ff9f43', '#2ed6d6', '#ff7ac6'];
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const MAX_PLAYERS = 8;

/** Nombre de couleurs montrées aux adversaires : un tiers des catégories quand il y en a beaucoup, la moitié sinon. */
export const revealCount = n => n >= 5 ? Math.round(n / 3) : Math.max(1, Math.floor(n / 2));
const pickColumns = n => [...Array(n).keys()].map(i => [Math.random(), i]).sort((a, b) => a[0] - b[0]).slice(0, revealCount(n)).map(x => x[1]);

let man = null, H = null, C = null, V = null, DATA = null, search = null, seq = 0, lastTurn = null, lastLog = 0, lastPhase = null;
const token = () => { let t; try { t = sessionStorage.getItem('infinidle_token'); } catch (e) {} if (!t) { t = Math.random().toString(36).slice(2) + Date.now().toString(36); try { sessionStorage.setItem('infinidle_token', t); } catch (e) {} } return t; };
const cleanName = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Joueur';
const uni = id => man.universes.find(u => u.id === id);

// =================== HÔTE (autorité) ===================
function addPlayer(tk, name, key) {
  // même connexion, ou un joueur parti qui revient : on garde sa place et son score (un onglet dupliqué devient un autre joueur)
  let p = (key && H.players.find(x => x.key === key)) || H.players.find(x => x.token === tk && !x.online);
  if (p) { p.key = key; p.online = true; p.seen = Date.now(); return p; }
  if (H.players.length >= MAX_PLAYERS) return null;
  let n = cleanName(name), k = 2; while (H.players.some(x => x.name.toLowerCase() === n.toLowerCase())) n = cleanName(name).slice(0, 12) + ' ' + k++;
  const free = COLORS.find(c => !H.players.some(x => x.color === c));
  p = { id: 'p' + H.nextId++, token: tk, key, name: n, color: free, score: 0, out: false, online: true, seen: Date.now() };
  H.players.push(p);
  return p;
}
const active = () => H.players.filter(p => !p.out && p.online);

function nextTurn() {
  if (H.phase !== 'play') return;
  if (H.players.every(p => p.out)) { H.phase = 'end'; H.winner = null; return; }
  const n = H.players.length, i = Math.max(0, H.players.findIndex(p => p.id === H.turn));
  for (let k = 1; k <= n; k++) { const p = H.players[(i + k) % n]; if (!p.out && p.online) { H.turn = p.id; return; } }
}

async function startRound() {
  const s = H.settings, data = await loadData(s.u, s.c), key = s.u + '/' + s.c;
  await loadQuotes();
  const mode = availableModes(data, key).some(x => x[0] === s.m) ? s.m : 'classique';
  s.m = mode;
  const list = candidates(data, key, mode, s.d);
  let cand = list.filter(x => !H.recent.includes(x.n)); if (!cand.length) cand = list;
  H.target = cand[Math.floor(Math.random() * cand.length)];
  H.quote = mode === 'citation' ? quoteOf(key, H.target.n) : null;
  H.recent.push(H.target.n); if (H.recent.length > Math.min(25, list.length / 2)) H.recent.shift();
  H.data = data; H.log = []; H.winner = null; H.phase = 'play'; H.round++;
  H.players.forEach(p => { p.out = false; });
  const order = active();
  H.turn = order[(H.round - 1) % order.length].id;
  broadcast();
}

function hostGuess(p, name) {
  if (H.phase !== 'play' || H.turn !== p.id || p.out) return;
  const x = H.data.entries.find(e => e.n === name);
  if (!x || H.log.some(l => l.n === name)) return; // un nom déjà proposé est éliminé pour tout le monde
  const classic = H.settings.m === 'classique';
  const cells = classic ? x.v.map((v, i) => cmp(v, H.target.v[i], H.data.cols[i])) : []; // les autres modes ne donnent aucune couleur
  H.log.push({ by: p.id, n: x.n, cells, open: classic ? pickColumns(H.data.cols.length) : [], hit: x === H.target });
  if (x === H.target) { H.phase = 'end'; H.winner = p.id; p.score++; } else nextTurn();
  broadcast();
}
function hostGiveUp(p) {
  if (H.phase !== 'play' || p.out) return;
  p.out = true;
  if (H.players.every(x => x.out)) { H.phase = 'end'; H.winner = null; } else if (H.turn === p.id) nextTurn();
  broadcast();
}
function setOnline(p, on) {
  if (p.online === on) return;
  p.online = on;
  if (H.phase === 'play' && !on && H.turn === p.id) nextTurn();
  // quelqu'un revient alors que la main était bloquée sur un absent
  if (H.phase === 'play' && on && !H.players.some(x => x.id === H.turn && x.online && !x.out)) nextTurn();
  broadcast();
}

/** Vue personnalisée : les couleurs cachées ne quittent jamais l'appareil de l'hôte avant la fin de la manche. */
function viewFor(p) {
  const all = H.phase === 'end', m = H.settings.m, wrong = H.log.filter(l => !l.hit).length;
  // seule l'énigme part chez les invités : la citation et ses indices, ou l'adresse de l'image à flouter
  const riddle = H.phase === 'lobby' || m === 'classique' ? null : { mode: m, wrong, done: all, img: m === 'citation' ? null : riddleImg(H.target), quote: H.quote, clues: m === 'citation' ? quoteClues(H.data, H.target, wrong) : [] };
  return {
    code: H.code, phase: H.phase, settings: H.settings, me: p.id, host: H.players[0].id, turn: H.turn, round: H.round, winner: H.winner,
    riddle, players: H.players.map(({ id, name, color, score, out, online }) => ({ id, name, color, score, out, online })),
    log: H.log.map(l => ({ by: l.by, n: l.n, hit: l.hit, open: l.open, cells: l.cells.map((c, i) => all || l.by === p.id || l.open.includes(i) ? c : null) })),
    target: all ? H.target.n : null,
  };
}
function broadcast() {
  for (const p of H.players) if (p.key && p.online) H.net.send(p.key, { t: 'state', v: viewFor(p) });
  apply(viewFor(H.players[0]));
}

function onHostMessage(key, msg) {
  if (!H || !msg || typeof msg !== 'object') return;
  if (msg.t === 'join') {
    const p = addPlayer(String(msg.token), msg.name, key);
    if (!p) return H.net.send(key, { t: 'full' });
    if (H.phase === 'play' && !H.players.some(x => x.id === H.turn && x.online && !x.out)) nextTurn();
    return broadcast();
  }
  const p = H.players.find(x => x.key === key); if (!p) return;
  p.seen = Date.now();
  if (msg.t === 'bye') return setOnline(p, false);
  if (!p.online) setOnline(p, true);
  if (msg.t === 'guess') hostGuess(p, String(msg.n));
  if (msg.t === 'giveup') hostGiveUp(p);
}

async function create(name) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = Array.from({ length: 5 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
    try {
      const net = await hostRoom(code, onHostMessage);
      const u = man.universes[0];
      H = { code, net, players: [], nextId: 1, phase: 'lobby', settings: { u: u.id, c: u.cats[0].id, d: 'normal', m: 'classique' }, turn: null, round: 0, log: [], recent: [], winner: null };
      addPlayer(token(), name, null);
      H.timer = setInterval(() => { const now = Date.now(); H.players.forEach(p => { if (p.key && p.online && now - p.seen > 20000) setOnline(p, false); }); }, 4000);
      setHash(code); broadcast(); return;
    } catch (e) { if (e && e.type !== 'unavailable-id') throw e; }
  }
  throw new Error('code');
}

// =================== INVITÉ ===================
async function join(code, name) {
  const c = { code, name, net: null, got: false };
  C = c;
  const hello = () => c.net && c.net.send({ t: 'join', token: token(), name });
  c.net = await joinRoom(code, msg => {
    if (C !== c) return;
    if (msg.t === 'state') { c.got = true; apply(msg.v); }
    if (msg.t === 'full') { leave(); entry('Ce salon est complet (8 joueurs).'); }
    if (msg.t === 'closed') { leave(); entry('L\'hôte a fermé le salon.'); }
  }, () => { if (C === c) reconnect(c); });
  hello();
  await new Promise((ok, ko) => { let n = 0; const t = setInterval(() => { if (c.got) { clearInterval(t); ok(); } else if (++n > 40) { clearInterval(t); ko(new Error('timeout')); } else if (n % 8 === 0) hello(); }, 200); });
  c.timer = setInterval(() => c.net && c.net.send({ t: 'ping' }), 5000);
  setHash(code);
}
async function reconnect(c) {
  status('Connexion perdue, nouvelle tentative…');
  clearInterval(c.timer);
  for (let i = 0; i < 5 && C === c; i++) {
    await new Promise(r => setTimeout(r, 2000 + i * 1500));
    if (C !== c) return;
    try { await join(c.code, c.name); return; } catch (e) { if (C && C !== c) { C.net && C.net.close(); C = c; } }
  }
  if (C === c) { leave(); entry('La connexion avec l\'hôte est perdue.'); }
}

// =================== ACTIONS ===================
const send = msg => {
  if (H) { const me = H.players[0]; if (msg.t === 'guess') hostGuess(me, msg.n); if (msg.t === 'giveup') hostGiveUp(me); }
  else if (C) C.net.send(msg);
};
export function leave() {
  if (H) { H.players.forEach(p => p.key && H.net.send(p.key, { t: 'closed' })); clearInterval(H.timer); const net = H.net; setTimeout(() => net.close(), 200); }
  if (C) { C.net && C.net.send({ t: 'bye' }); clearInterval(C.timer); const net = C.net; setTimeout(() => net && net.close(), 100); }
  H = C = V = DATA = null; lastTurn = null; lastLog = 0; lastPhase = null; seq++;
}
addEventListener('pagehide', () => { if (C && C.net) C.net.send({ t: 'bye' }); if (H) H.players.forEach(p => p.key && H.net.send(p.key, { t: 'closed' })); });
addEventListener('beforeunload', e => { if (H && H.players.length > 1) e.preventDefault(); });

const setHash = code => { try { history.replaceState(null, '', location.pathname + location.search + '#multi/' + code); } catch (e) {} };
const invite = () => location.origin + location.pathname + location.search + '#multi/' + V.code;
const status = t => { const el = $('mstatus'); if (el) el.textContent = t; };

// =================== ÉCRANS ===================
function entry(error = '', code = '') {
  $('multipage').innerHTML = `<div class="wrap narrow">
    <p class="back"><a href="#" class="backlink">← Retour</a></p>
    <h2 class="homeh">Jouer entre amis</h2>
    <p class="homep">Un personnage secret pour tout le monde, à tour de rôle. Vous voyez les noms proposés par les autres, mais seulement quelques-unes de leurs couleurs. Bluffez.</p>
    <div class="panel">
      <label class="field">Ton pseudo<input id="pname" maxlength="14" autocomplete="nickname" value="${esc(store.pseudo || '')}"></label>
      ${code ? '' : '<button class="btn main big" id="create">Créer un salon</button><div class="or">ou</div>'}
      <label class="field">Code du salon<input id="pcode" maxlength="5" autocomplete="off" autocapitalize="characters" value="${esc(code)}" placeholder="ABCDE"></label>
      <button class="btn big${code ? ' main' : ''}" id="join">Rejoindre</button>
      <p class="err" id="merr" role="alert">${esc(error)}</p>
    </div></div>`;
  const name = () => { const n = cleanName($('pname').value); store.pseudo = n; save(); return n; };
  const busy = on => { ['create', 'join'].forEach(i => $(i) && ($(i).disabled = on)); };
  const fail = e => { leave(); busy(false); if ($('merr')) $('merr').textContent = e && e.message === 'lib' ? 'Impossible de charger le module de connexion. Vérifie ta connexion internet.' : 'Salon introuvable ou connexion impossible. Vérifie le code et que l\'hôte a toujours la page ouverte.'; };
  if ($('create')) $('create').onclick = async () => { busy(true); $('merr').textContent = ''; try { await create(name()); } catch (e) { fail(e); } };
  $('join').onclick = async () => {
    const c = $('pcode').value.toUpperCase().replace(/[^A-Z]/g, '');
    if (c.length !== 5) { $('merr').textContent = 'Le code fait 5 lettres.'; return; }
    busy(true); $('merr').textContent = ''; try { await join(c, name()); } catch (e) { fail(e); }
  };
  $('pcode').addEventListener('keydown', e => { if (e.key === 'Enter') $('join').click(); });
}

const chip = p => `<li class="pl${p.out ? ' out' : ''}${V.turn === p.id && V.phase === 'play' ? ' turn' : ''}" style="--p:${p.color}">
  <span class="dot">${esc(p.name[0].toUpperCase())}</span>
  <span class="who">${esc(p.name)}${p.id === V.me ? ' <em>(toi)</em>' : ''}<small>${!p.online ? 'déconnecté' : p.out ? 'a abandonné' : V.turn === p.id && V.phase === 'play' ? 'joue' : p.id === V.host ? 'hôte' : ''}</small></span>
  <b>${p.score}</b></li>`;

function lobby() {
  if (!$('lobby')) {
    $('multipage').innerHTML = `<div class="wrap narrow" id="lobby">
      <p class="back"><a href="#" class="backlink">← Quitter le salon</a></p>
      <div class="panel codebox"><small>Code du salon</small><div class="code" id="rcode"></div><button class="btn" id="copy">Copier le lien d'invitation</button></div>
      <ul class="players" id="mplayers"></ul>
      <div class="panel" id="msettings"></div>
      <p class="info" id="mstatus"></p>
    </div>`;
    $('copy').onclick = async () => { try { await navigator.clipboard.writeText(invite()); $('copy').textContent = 'Lien copié'; } catch (e) { status(invite()); } };
  }
  $('rcode').textContent = V.code;
  $('mplayers').innerHTML = V.players.map(chip).join('');
  const s = V.settings, u = uni(s.u);
  if (V.host === V.me) {
    const opt = (v, l, cur) => `<option value="${v}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`;
    $('msettings').innerHTML = `
      <label class="field">Sujet<select id="su">${man.universes.map(x => opt(x.id, x.label, s.u)).join('')}</select></label>
      <label class="field">Catégorie<select id="sc">${u.cats.map(x => opt(x.id, x.label, s.c)).join('')}</select></label>
      <label class="field">Mode<select id="sm">${MODES.filter(x => x[0] === s.m || x[0] === 'classique').map(([k, l]) => opt(k, l, s.m)).join('')}</select></label>
      <label class="field">Difficulté<select id="sd"${s.m === 'citation' ? ' disabled' : ''}>${DIFFS.map(([k, l]) => opt(k, l, s.d)).join('')}</select></label>
      <button class="btn main big" id="start">${V.players.length < 2 ? 'Lancer (seul pour l\'instant)' : 'Lancer la partie'}</button>`;
    fillModes(s);
    $('sm').onchange = e => { H.settings = { ...H.settings, m: e.target.value }; broadcast(); };
    $('su').onchange = e => { const U = uni(e.target.value); H.settings = { ...H.settings, u: U.id, c: U.cats[0].id, m: 'classique' }; broadcast(); };
    $('sc').onchange = e => { H.settings = { ...H.settings, c: e.target.value, m: 'classique' }; broadcast(); };
    $('sd').onchange = e => { H.settings = { ...H.settings, d: e.target.value }; broadcast(); };
    $('start').onclick = () => { $('start').disabled = true; startRound().catch(() => status('Impossible de charger les données.')); };
  } else {
    $('msettings').innerHTML = `<p class="wait">Sujet : <b>${esc(u.label)}</b> · ${esc(u.cats.find(x => x.id === s.c).label)} · ${esc(MODES.find(x => x[0] === s.m)[1])} · ${esc(DIFFS.find(d => d[0] === s.d)[1])}</p><p class="wait">En attente que l'hôte lance la partie…</p>`;
  }
}

// la liste des modes dépend des données de la catégorie : on la complète une fois celles-ci chargées
async function fillModes(s) {
  let data; try { data = await loadData(s.u, s.c); await loadQuotes(); } catch (e) { return; }
  const sel = $('sm');
  if (!sel || !H || H.settings.u !== s.u || H.settings.c !== s.c) return;
  sel.innerHTML = availableModes(data, s.u + '/' + s.c).map(([k, l]) => '<option value="' + k + '"' + (k === H.settings.m ? ' selected' : '') + '>' + esc(l) + '</option>').join('');
}

function card(c, v, col, i, fresh) {
  if (!c) return `<div class="c hidden" data-l="${esc(col.label)}" title="Couleur cachée">${esc(show(v, col))}</div>`;
  return `<div class="c ${c[0]}${fresh ? '' : ' still'}" data-l="${esc(col.label)}" style="animation-delay:${i * .09}s">${esc(show(v, col))}${c[1] ? `<span class="arr">${c[1]}</span>` : ''}</div>`;
}

function board() {
  const me = V.players.find(p => p.id === V.me);
  if (!$('mgame')) {
    $('multipage').innerHTML = `<div class="wrap" id="mgame">
      <p class="back"><a href="#" class="backlink">← Quitter la partie</a></p>
      <ul class="players" id="mplayers"></ul>
      <div class="banner" id="mbanner" role="status"></div>
      <div id="mriddle" class="riddle" hidden></div>
      <div class="search"><input id="mq" autocomplete="off" aria-label="Proposer un nom"><div id="msug" role="listbox"></div></div>
      <div class="actions" id="mactions"></div>
      <p class="info" id="mstatus"></p>
      <div class="legend" id="mlegend"><span><i style="background:var(--ok)"></i>Correct</span><span><i style="background:var(--part)"></i>Partiel</span><span><i style="background:var(--no)"></i>Faux</span><span><i class="hid"></i>Caché aux autres</span></div>
      <div id="mlog"></div></div>`;
    search = searchBox($('mq'), $('msug'), () => DATA && DATA.entries, () => new Set(V.log.map(l => l.n)), n => send({ t: 'guess', n }), x => vignette(DATA, x, 'sm'));
    $('mactions').addEventListener('click', e => {
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'giveup') send({ t: 'giveup' });
      if (a === 'skip' && H) { nextTurn(); broadcast(); }
      if (a === 'next' && H) startRound();
      if (a === 'lobby' && H) { H.phase = 'lobby'; H.log = []; broadcast(); }
    });
  }
  $('mplayers').innerHTML = V.players.map(chip).join('');
  const turn = V.players.find(p => p.id === V.turn), winner = V.players.find(p => p.id === V.winner);
  const mine = V.phase === 'play' && V.turn === V.me && !me.out;
  const byName = n => DATA.entries.find(x => x.n === n);
  const b = $('mbanner');
  b.className = 'banner' + (mine ? ' mine' : V.phase === 'end' ? ' end' : '');
  b.style.setProperty('--p', (V.phase === 'end' ? winner : turn)?.color || 'var(--acc)');
  if (V.phase === 'end') {
    const t = byName(V.target);
    b.innerHTML = `${vignette(DATA, t, 'big')}<div class="ttl">${winner ? esc(winner.id === V.me ? 'Tu as trouvé !' : winner.name + ' a trouvé !') : 'Personne n\'a trouvé'}</div><p>C'était <b>${esc(V.target)}</b>. Toutes les couleurs sont maintenant visibles.</p>`;
  } else b.innerHTML = `<div class="ttl">${mine ? 'À toi de jouer' : 'Au tour de ' + esc(turn?.name || '…')}</div><p>Manche ${V.round} · ${esc(uni(V.settings.u).label)} · ${esc(DATA.label)}${me.out ? ' · tu as abandonné cette manche' : ''}</p>`;
  const classic = !V.riddle;
  drawRiddle($('mriddle'), V.riddle || { mode: 'classique' });
  $('mlegend').hidden = !classic;
  $('mlog').className = classic ? '' : 'compact';
  const q = $('mq');
  q.disabled = !mine; q.placeholder = mine ? 'Tape un nom (vrai essai… ou fausse piste)' : V.phase === 'end' ? 'Manche terminée' : 'Attends ton tour';
  if (!mine) search.hide();
  const host = V.host === V.me;
  $('mactions').innerHTML = V.phase === 'end'
    ? (host ? '<button class="btn main" data-a="next">Manche suivante</button><button class="btn" data-a="lobby">Changer de sujet</button>' : '<span class="info">En attente de l\'hôte…</span>')
    : `${me.out ? '' : '<button class="btn" data-a="giveup">J\'abandonne</button>'}${host && !mine ? '<button class="btn" data-a="skip">Passer son tour</button>' : ''}`;
  const fresh = V.log.length > lastLog ? V.log.length - 1 : -1;
  $('mlog').innerHTML = V.log.map((l, k) => {
    const p = V.players.find(x => x.id === l.by), x = byName(l.n);
    const who = l.by === V.me ? 'toi' : esc(p.name);
    if (!classic) return `<article class="move" style="--p:${p.color}"><header><span class="dot">${esc(p.name[0].toUpperCase())}</span><b>${esc(l.n)}</b><small>${who}</small><span class="verdict ${l.hit ? 'ok' : 'no'}">${l.hit ? 'Trouvé' : 'Raté'}</span></header></article>`;
    return `<article class="move" style="--p:${p.color}"><header><span class="dot">${esc(p.name[0].toUpperCase())}</span><b>${esc(l.n)}</b><small>${who}</small>${vignette(DATA, x)}</header>
      <div class="tiles">${x.v.map((v, i) => `<figure><figcaption>${esc(DATA.cols[i].label)}</figcaption>${card(l.cells[i], v, DATA.cols[i], i, k === fresh)}${l.by === V.me && V.phase === 'play' && l.open.includes(i) ? '<span class="eye">vu par les autres</span>' : ''}</figure>`).join('')}</div></article>`;
  }).reverse().join('') || '<div class="empty">Aucune proposition pour l\'instant.</div>';
}

async function apply(v) {
  const n = ++seq;
  if (v.phase !== 'lobby') { try { DATA = await loadData(v.settings.u, v.settings.c); } catch (e) { status('Impossible de charger les données.'); return; } }
  if (n !== seq || (!H && !C)) return;
  V = v;
  document.documentElement.style.setProperty('--acc', uni(v.settings.u).acc);
  if (v.phase === 'lobby') { lobby(); lastTurn = null; lastLog = 0; lastPhase = 'lobby'; return; }
  board();
  if (v.log.length > lastLog) sound('flip', v.riddle ? 1 : 4);
  if (v.phase === 'end' && lastPhase === 'play') { if (v.winner === v.me) { sound('win'); confetti(); } else sound('lose'); }
  else if (v.phase === 'play' && v.turn === v.me && lastTurn !== v.me + ':' + v.log.length) sound('turn');
  lastTurn = v.turn + ':' + v.log.length; lastLog = v.log.length; lastPhase = v.phase;
}

/** Ouvre l'écran multijoueur ; `code` pré-remplit un lien d'invitation. */
export function openMulti(manifest, code) {
  man = manifest;
  if ((H || C) && V && (!code || code === V.code)) return;
  leave();
  entry('', (code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5));
}
export const inRoom = () => !!(H || C);
