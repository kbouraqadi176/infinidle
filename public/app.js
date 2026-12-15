// Infinidle : jeu de devinettes infini. Les données sont chargées à la demande depuis data/<univers>/<catégorie>.json.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const DIFFS = [['facile', 'Facile'], ['normal', 'Normal'], ['expert', 'Expert']];

let store = {}; try { store = JSON.parse(localStorage.getItem('infinidle') || '{}'); } catch (e) {}
const save = () => { try { localStorage.setItem('infinidle', JSON.stringify(store)); } catch (e) {} };
const st = k => store[k] || (store[k] = { played: 0, tries: 0, streak: 0, best: 0, recent: [] });

let man, cur, cat, DATA = null, G = null, sel = 0, loadId = 0;
const cache = new Map(), games = new Map(), catSel = {}, diffOf = {};
store.diff = store.diff || {};
const imgOn = () => !!store.images;
const hasImg = () => DATA && DATA.imageCredit;
const imgTag = (x, cls = 'pic') => imgOn() && x.img && /^https:\/\//.test(x.img) ? `<img class="${cls}" src="${esc(x.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
const key = () => cur + '/' + cat;
const diff = () => store.diff[key()] || 'normal';

// ---- formats d'affichage
const FMT = {
  prime: v => v ? (v >= 1e9 ? nf.format(v / 1e9) + ' Md' : v >= 1e6 ? nf.format(v / 1e6) + ' M' : nf.format(v)) : 'Aucune',
  credits: v => v + ' crédits', m: v => nf.format(v) + ' m', kg: v => nf.format(v) + ' kg', meur: v => nf.format(v) + ' M€',
  chap: v => v ? 'Ch. ' + v : '—', dash0: v => v ? v : '—', cm: v => v ? v + ' cm' : '?',
};
const show = (v, col) => col.fmt && FMT[col.fmt] ? FMT[col.fmt](v) : Array.isArray(v) ? v.join(', ') : v;

// ---- comparaison : vert = identique, orange = même groupe / valeur en commun, rouge = faux ; flèches pour les nombres
function cmp(a, b, col) {
  if (col.type === 'num') return a === b ? ['ok', ''] : ['no', b > a ? '▲' : '▼'];
  if (col.type === 'ord') { const i = col.order.indexOf(a), j = col.order.indexOf(b); return i === j ? ['ok', ''] : ['no', j > i ? '▲' : '▼']; }
  const g = x => col.groups && col.groups[x];
  if (col.type === 'multi') {
    const A = new Set(a), B = new Set(b), i = [...A].filter(x => B.has(x)).length;
    if (i === A.size && i === B.size) return ['ok', ''];
    if (i || a.some(x => g(x) && b.some(y => g(y) === g(x)))) return ['part', ''];
    return ['no', ''];
  }
  return [a === b ? 'ok' : (g(a) && g(a) === g(b)) ? 'part' : 'no', ''];
}

// ---- difficulté : on tire la cible parmi les plus connus ; l'autocomplétion garde TOUTE la base
function pool() {
  const list = DATA.entries, n = list.length, d = diff();
  if (d === 'expert') return list;
  const share = d === 'facile' ? 0.2 : 0.5, min = d === 'facile' ? 15 : 40;
  const k = Math.min(n, Math.max(min, Math.ceil(n * share)));
  return [...list].sort((a, b) => b.pop - a.pop).slice(0, k);
}
function newGame() {
  const k = key(), s = st(k), p = pool();
  let cand = p.filter(x => !s.recent.includes(x.n)); if (!cand.length) cand = p;
  const t = cand[Math.floor(Math.random() * cand.length)];
  s.recent.push(t.n); while (s.recent.length > Math.min(25, Math.floor(p.length / 2))) s.recent.shift(); save();
  G = { t, g: [], done: false, lost: false, diff: diff() }; games.set(k + '|' + diff(), G);
}

// ---- chargement
async function loadCat() {
  const id = ++loadId, k = key();
  $('q').disabled = true; $('q').placeholder = 'Chargement…';
  $('grid').innerHTML = '<div class="empty">Chargement des données…</div>';
  try {
    if (!cache.has(k)) { const r = await fetch(`data/${cur}/${cat}.json`); if (!r.ok) throw new Error(r.status); cache.set(k, await r.json()); }
  } catch (e) { if (id === loadId) $('grid').innerHTML = '<div class="err">Impossible de charger les données. Réessaie dans un instant.</div>'; return; }
  if (id !== loadId) return;
  DATA = cache.get(k);
  G = games.get(k + '|' + diff()); if (!G) newGame();
  render();
}

// ---- affichage
function tabs() {
  $('tabs').innerHTML = man.universes.map(u => `<button role="tab" data-k="${u.id}" aria-selected="${u.id === cur}">${esc(u.label)}</button>`).join('');
  const u = man.universes.find(x => x.id === cur);
  $('cats').innerHTML = u.cats.length > 1 ? u.cats.map(c => `<button data-i="${c.id}" aria-pressed="${c.id === cat}">${esc(c.label)} <small>(${c.count})</small></button>`).join('') : '';
  $('cats').style.display = u.cats.length > 1 ? 'flex' : 'none';
  $('diff').innerHTML = DIFFS.map(([k, l]) => `<button data-d="${k}" aria-pressed="${k === diff()}">${l}</button>`).join('');
  document.documentElement.style.setProperty('--acc', u.acc);
}
function render() {
  const c = DATA, s = st(key());
  const tpl = `grid-template-columns:160px repeat(${c.cols.length},minmax(0,1fr))`;
  $('grid').style.minWidth = Math.max(520, 160 + c.cols.length * 105) + 'px';
  const rows = G.g.slice().reverse().map(x => `<div class="row" style="${tpl}"><div class="c name">${imgTag(x)}<span>${esc(x.n)}</span></div>${x.v.map((v, i) => { const [r, a] = cmp(v, G.t.v[i], c.cols[i]); return `<div class="c ${r}" style="animation-delay:${(i + 1) * .07}s">${esc(show(v, c.cols[i]))}${a ? `<span class="arr">${a}</span>` : ''}</div>`; }).join('')}</div>`).join('');
  $('grid').innerHTML = `<div class="row hd" style="${tpl}"><div>${esc(c.label)}</div>${c.cols.map(x => `<div>${esc(x.label)}</div>`).join('')}</div>` + (rows || '<div class="empty">Propose un premier nom pour commencer.</div>');
  $('q').disabled = G.done; $('giveup').hidden = G.done; $('next').hidden = !G.done;
  $('q').placeholder = G.done ? 'Partie terminée' : `Tape un nom (${c.entries.length} au choix)…`;
  $('win').style.display = G.done ? 'block' : 'none';
  if (G.done) { $('wint').innerHTML = imgTag(G.t, 'pic big') + esc(G.lost ? `C'était ${G.t.n}` : `Trouvé : ${G.t.n}`); $('winp').textContent = G.lost ? 'Série remise à zéro. On repart ?' : `En ${G.g.length} essai${G.g.length > 1 ? 's' : ''}. Appuie sur Entrée pour le suivant.`; }
  $('info').textContent = (G.g.length ? `${G.g.length} essai${G.g.length > 1 ? 's' : ''}. ` : '') + (c.note || '');
  const avg = s.played ? (s.tries / s.played).toFixed(1) : '–';
  $('stats').innerHTML = [[s.played, 'trouvés'], [avg, 'essais en moy.'], [s.streak, 'série'], [s.best, 'meilleure série']].map(([b, l]) => `<div class="stat"><b>${b}</b><small>${l}</small></div>`).join('');
  $('foot').textContent = `Données au ${c.updated.split('-').reverse().join('/')}. Projet de fan non officiel, sans lien avec les ayants droit.`;
  $('about').innerHTML = `<p>Sources de cette catégorie :</p><ul>${(c.sources || []).map(x => `<li>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>` : esc(x.name)}${x.licence ? ' — ' + esc(x.licence) : ''}${x.note ? ' — ' + esc(x.note) : ''}</li>`).join('')}</ul><p>Les données sont issues de bases publiques ou de wikis communautaires et peuvent contenir des erreurs. Les valeurs « Inconnu » signalent une information absente de la source. Aucune image officielle n'est utilisée.</p>`;
  $('imgtoggle').hidden = !hasImg(); $('imgbtn').setAttribute('aria-pressed', imgOn());
  if (hasImg()) $('about').insertAdjacentHTML('beforeend', `<p>${esc(c.imageCredit)} Les images ne sont pas hébergées par Infinidle et ne s'affichent que si tu actives l'option.</p>`);
  sugg();
}
function sugg() {
  const box = $('sug'), q = norm($('q').value);
  if (!q || !DATA || G.done) { box.style.display = 'none'; return; }
  const used = new Set(G.g.map(x => x.n)), out = [];
  for (const x of DATA.entries) {
    if (used.has(x.n)) continue;
    const nn = norm(x.n); let rank, via = null;
    if (nn.startsWith(q)) rank = 0; else if (nn.includes(q)) rank = 1;
    else { const a = (x.aliases || []).find(a => norm(a).startsWith(q)) || (x.aliases || []).find(a => norm(a).includes(q)); if (!a) continue; rank = norm(a).startsWith(q) ? 2 : 3; via = a; }
    out.push([rank, x, via]);
  }
  out.sort((a, b) => a[0] - b[0] || a[1].n.localeCompare(b[1].n, 'fr'));
  const m = out.slice(0, 8); sel = 0;
  box.innerHTML = m.map(([, x, via], i) => `<button role="option" data-n="${esc(x.n)}" aria-selected="${i === 0}">${esc(x.n)}${via ? `<small>(${esc(via)})</small>` : ''}</button>`).join('');
  box.style.display = m.length ? 'block' : 'none';
}
function guess(n) {
  const x = DATA.entries.find(y => y.n === n); if (!x || G.done || G.g.includes(x)) return;
  G.g.push(x); $('q').value = ''; $('sug').style.display = 'none';
  if (x === G.t) { G.done = true; const s = st(key()); s.played++; s.tries += G.g.length; s.streak++; s.best = Math.max(s.best, s.streak); save(); }
  render(); if (!G.done) $('q').focus();
}
function home() {
  loadId++; cur = null;
  document.documentElement.style.setProperty('--acc', '#c8aa6e');
  $('homepage').hidden = false; $('gamepage').hidden = true; $('tabs').hidden = true;
  const played = u => Object.entries(store).filter(([k]) => k.startsWith(u.id + '/')).reduce((s, [, v]) => s + (v.played || 0), 0);
  $('cards').innerHTML = man.universes.map(u => { const n = u.cats.reduce((s, c) => s + c.count, 0), p = played(u); return `<a class="card" href="#${u.id}/${u.cats[0].id}" style="--c:${u.acc}"><div class="ttl">${esc(u.label)}</div><p>${u.cats.map(c => esc(c.label)).join(' · ')}</p><small>${n.toLocaleString('fr-FR')} entrées${p ? ' · ' + p + ' trouvé' + (p > 1 ? 's' : '') : ''}</small></a>`; }).join('');
  document.title = 'Infinidle'; window.scrollTo(0, 0);
}
function go(u, c) {
  $('homepage').hidden = true; $('gamepage').hidden = false; $('tabs').hidden = false;
  cur = u; const U = man.universes.find(x => x.id === u);
  cat = c && U.cats.some(y => y.id === c) ? c : (catSel[u] || U.cats[0].id); catSel[u] = cat;
  try { history.replaceState(null, '', '#' + u + '/' + cat); } catch (e) {}
  tabs(); $('q').value = ''; $('sug').style.display = 'none'; return loadCat();
}

// aide aux tests automatisés (lecture seule, activée par localStorage.infinidle_debug)
try { if (localStorage.getItem('infinidle_debug')) window.__target = () => G && G.t.n; } catch (e) {}

// ---- événements
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.k); });
$('cats').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(cur, b.dataset.i); });
$('diff').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; store.diff[key()] = b.dataset.d; save(); go(cur, cat); });
$('imgbtn').addEventListener('click', () => { store.images = !store.images; save(); render(); });
$('q').addEventListener('input', sugg);
$('q').addEventListener('keydown', e => {
  const opts = [...$('sug').querySelectorAll('button')];
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!opts.length) return; e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length; opts.forEach((o, i) => o.setAttribute('aria-selected', i === sel)); opts[sel].scrollIntoView({ block: 'nearest' }); }
  else if (e.key === 'Enter' && opts[sel]) { e.preventDefault(); e.stopPropagation(); guess(opts[sel].dataset.n); }
  else if (e.key === 'Escape') $('sug').style.display = 'none';
});
$('sug').addEventListener('mousedown', e => { const b = e.target.closest('button'); if (b) { e.preventDefault(); guess(b.dataset.n); } });
$('giveup').addEventListener('click', () => { if (!G || G.done) return; G.done = true; G.lost = true; st(key()).streak = 0; save(); render(); });
$('next').addEventListener('click', () => { newGame(); render(); $('q').focus(); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && G && G.done && document.activeElement.tagName !== 'BUTTON') { newGame(); render(); $('q').focus(); } });
document.addEventListener('click', e => { if (!e.target.closest('.search')) $('sug').style.display = 'none'; });
function route() { const [u, c] = location.hash.slice(1).split('/'); if (man.universes.some(x => x.id === u)) { if (u !== cur || (c && c !== cat)) go(u, c); } else home(); }
addEventListener('hashchange', route);

(async () => {
  try { man = await (await fetch('data/manifest.json')).json(); }
  catch (e) { $('grid').innerHTML = '<div class="err">Impossible de charger la liste des univers.</div>'; return; }
  route();
})();
