// Infinidle : jeu de devinettes infini. Les données sont chargées à la demande depuis data/<univers>/<catégorie>.json.
import { $, esc, DIFFS, store, save, loadData, show, cmp, safeImg, riddleImg, avatar, searchBox, sound, confetti, availableModes, candidates, loadQuotes, quoteOf, quoteClues, drawRiddle } from './core.js';
import { openMulti, leave, inRoom } from './multi.js';

const st = k => store[k] || (store[k] = { played: 0, tries: 0, streak: 0, best: 0, recent: [] });

let man, cur, cat, DATA = null, G = null, loadId = 0;
const games = new Map(), catSel = {};
store.diff = store.diff || {};
store.mode = store.mode || {};
// images affichées par défaut ; le bouton permet de les masquer
const imgOn = () => store.images !== false;
// image floue et silhouette : aucune vignette tant que la manche dure, pour ne pas deviner en comparant les images
const blind = () => G && !G.done && ['image', 'silhouette'].includes(mode());
const imgTag = (x, cls = '') => imgOn() && !blind() && DATA.avatars ? avatar(x, cls, DATA.art) : '';
const key = () => cur + '/' + cat;
const diff = () => store.diff[key()] || 'normal';

// ---- modes de jeu
const modes = () => availableModes(DATA, key());
const mode = () => modes().some(m => m[0] === store.mode[key()]) ? store.mode[key()] : 'classique';
const sk = () => mode() === 'classique' ? key() : key() + '#' + mode(); // statistiques par mode
const gk = () => sk() + '|' + diff();

function newGame() {
  const s = st(sk()), m = mode();
  const p = candidates(DATA, key(), m, diff());
  let cand = p.filter(x => !s.recent.includes(x.n)); if (!cand.length) cand = p;
  const t = cand[Math.floor(Math.random() * cand.length)];
  const quote = m === 'citation' ? quoteOf(key(), t.n) : null;
  s.recent.push(t.n); while (s.recent.length > Math.min(25, Math.floor(p.length / 2))) s.recent.shift(); save();
  G = { t, g: [], done: false, lost: false, quote, hints: [] }; games.set(gk(), G);
}

// ---- chargement
async function loadCat() {
  const id = ++loadId;
  $('q').disabled = true; $('q').placeholder = 'Chargement…';
  $('grid').innerHTML = '<div class="empty">Chargement des données…</div>';
  let data;
  try { data = await loadData(cur, cat); }
  catch (e) { if (id === loadId) $('grid').innerHTML = '<div class="err">Impossible de charger les données. Réessaie dans un instant.</div>'; return; }
  if (id !== loadId) return;
  DATA = data;
  G = games.get(gk()); if (!G) newGame();
  render();
}

// ---- affichage
function tabs() {
  $('tabs').innerHTML = man.universes.map(u => `<button role="tab" data-k="${u.id}" aria-selected="${u.id === cur}">${esc(u.label)}</button>`).join('');
  $('tabs').querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  const u = man.universes.find(x => x.id === cur);
  $('cats').innerHTML = u.cats.length > 1 ? u.cats.map(c => `<button data-i="${c.id}" aria-pressed="${c.id === cat}">${esc(c.label)} <small>(${c.count})</small></button>`).join('') : '';
  $('cats').style.display = u.cats.length > 1 ? 'flex' : 'none';
  $('diff').innerHTML = DIFFS.map(([k, l]) => `<button data-d="${k}" aria-pressed="${k === diff()}">${l}</button>`).join('');
  document.documentElement.style.setProperty('--acc', u.acc);
}

const HINT_AT = 5;
const hintsAllowed = () => G.g.length < HINT_AT ? 0 : 1 + Math.floor((G.g.length - HINT_AT) / 3);
function hintable() {
  return DATA.cols.map((c, i) => i).filter(i => !G.hints.includes(i) && !G.g.some(x => cmp(x.v[i], G.t.v[i], DATA.cols[i])[0] === 'ok'));
}

function riddle() {
  const wrong = G.g.filter(x => x !== G.t).length;
  drawRiddle($('riddle'), { mode: mode(), img: riddleImg(G.t), quote: G.quote, clues: mode() === 'citation' ? quoteClues(DATA, G.t, wrong) : [], wrong, done: G.done });
}

function render() {
  const c = DATA, s = st(sk()), m = mode(), classic = m === 'classique';
  $('modes').innerHTML = modes().length > 1 ? modes().map(([k, l]) => `<button data-m="${k}" aria-pressed="${k === m}">${l}</button>`).join('') : '';
  riddle();
  const tpl = `grid-template-columns:160px repeat(${c.cols.length},minmax(0,1fr))`;
  const flipNew = G.g.length > (G.shown || 0); G.shown = G.g.length;
  $('grid').style.minWidth = classic ? Math.max(520, 160 + c.cols.length * 105) + 'px' : '0';
  const list = G.g.slice().reverse();
  if (classic) {
    const rows = list.map((x, k) => `<div class="row" style="${tpl}"><div class="c name">${imgTag(x)}<span>${esc(x.n)}</span></div>${x.v.map((v, i) => { const [r, a] = cmp(v, G.t.v[i], c.cols[i]); return `<div class="c ${r}${k || !flipNew ? ' still' : ''}" style="animation-delay:${(i + 1) * .09}s">${esc(show(v, c.cols[i]))}${a ? `<span class="arr">${a}</span>` : ''}</div>`; }).join('')}</div>`).join('');
    $('grid').innerHTML = `<div class="row hd" style="${tpl}"><div>${esc(c.label)}</div>${c.cols.map(x => `<div>${esc(x.label)}</div>`).join('')}</div>` + (rows || '<div class="empty">Propose un premier nom pour commencer.</div>');
  } else $('grid').innerHTML = `<div class="guesses">${list.map(x => `<div class="row chipg ${x === G.t ? 'ok' : 'no'}">${imgTag(x)}<span>${esc(x.n)}</span></div>`).join('') || '<div class="empty">Propose un premier nom pour commencer.</div>'}</div>`;
  $('legend').hidden = !classic;
  $('q').disabled = G.done; $('giveup').hidden = G.done; $('next').hidden = !G.done;
  $('q').placeholder = G.done ? 'Partie terminée' : `Tape un nom (${c.entries.length} au choix)…`;
  $('hint').hidden = !(classic && !G.done && G.hints.length < hintsAllowed() && hintable().length);
  $('hints').innerHTML = classic ? G.hints.map(i => `<span class="hintchip">Indice · ${esc(c.cols[i].label)} : <b>${esc(show(G.t.v[i], c.cols[i]))}</b></span>`).join('') : '';
  $('win').style.display = G.done ? 'block' : 'none';
  if (G.done) { $('wint').innerHTML = imgTag(G.t, 'big') + esc(G.lost ? `C'était ${G.t.n}` : `Trouvé : ${G.t.n}`); $('winp').textContent = G.lost ? 'Série remise à zéro. On repart ?' : `En ${G.g.length} essai${G.g.length > 1 ? 's' : ''}. Appuie sur Entrée pour le suivant.`; }
  $('info').textContent = (G.g.length ? `${G.g.length} essai${G.g.length > 1 ? 's' : ''}. ` : '') + (classic ? (G.g.length < HINT_AT && !G.done ? `Indice possible après ${HINT_AT} essais. ` : '') + (c.note || '') : '');
  const avg = s.played ? (s.tries / s.played).toFixed(1) : '–';
  $('stats').innerHTML = [[s.played, 'trouvés'], [avg, 'essais en moy.'], [s.streak, 'série'], [s.best, 'meilleure série']].map(([b, l]) => `<div class="stat"><b>${b}</b><small>${l}</small></div>`).join('');
  $('foot').textContent = `Données au ${c.updated.split('-').reverse().join('/')}. Projet de fan non officiel, non commercial. Les images appartiennent à leurs ayants droit respectifs.${cur === 'lol' ? ' Infinidle n\'est pas approuvé par Riot Games et ne reflète pas les opinions de Riot Games ni de quiconque impliqué officiellement dans la production ou la gestion des propriétés de Riot Games. Riot Games et toutes les propriétés associées sont des marques de Riot Games, Inc.' : ''}`;
  $('about').innerHTML = `<p>Sources de cette catégorie :</p><ul>${(c.sources || []).map(x => `<li>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>` : esc(x.name)}${x.licence ? ' — ' + esc(x.licence) : ''}${x.note ? ' — ' + esc(x.note) : ''}</li>`).join('')}</ul><p>Les données sont issues de bases publiques ou de wikis communautaires et peuvent contenir des erreurs. Les valeurs « Inconnu » signalent une information absente de la source.</p>`;
  $('imgtoggle').hidden = !c.imageCredit; $('imgbtn').setAttribute('aria-pressed', imgOn());
  if (c.imageCredit) $('about').insertAdjacentHTML('beforeend', `<p>${esc(c.imageCredit)} Les images appartiennent à leurs ayants droit respectifs${cur === 'prima' ? '' : ' et ne sont pas hébergées par Infinidle'}.</p>`);
  search.refresh();
}

function guess(n) {
  const x = DATA.entries.find(y => y.n === n); if (!x || G.done || G.g.includes(x)) return;
  G.g.push(x); sound('flip', mode() === 'classique' ? DATA.cols.length : 1);
  if (x === G.t) { G.done = true; const s = st(sk()); s.played++; s.tries += G.g.length; s.streak++; s.best = Math.max(s.best, s.streak); save(); setTimeout(() => { sound('win'); confetti(); }, 500); }
  render(); if (!G.done) $('q').focus();
}

const search = searchBox($('q'), $('sug'), () => DATA && G && !G.done && DATA.entries, () => new Set(G.g.map(x => x.n)), guess, x => imgTag(x, 'sm'));

function screen(name) {
  ['homepage', 'gamepage', 'multipage'].forEach(id => { $(id).hidden = id !== name; });
  $('tabs').hidden = name !== 'gamepage';
}
function home() {
  loadId++; cur = null;
  document.documentElement.style.setProperty('--acc', '#ffcf3f');
  screen('homepage');
  const played = u => Object.entries(store).filter(([k]) => k.startsWith(u.id + '/')).reduce((s, [, v]) => s + (v.played || 0), 0);
  $('cards').innerHTML = man.universes.map((u, i) => { const n = u.cats.reduce((s, c) => s + c.count, 0), p = played(u); return `<a class="card" href="#${u.id}/${u.cats[0].id}" style="--c:${u.acc};--tilt:${[-1, .8, -.4, 1.1][i % 4]}deg"><span class="mono" aria-hidden="true">${esc(u.label[0])}</span><div class="ttl">${esc(u.label)}</div><p>${u.cats.map(c => esc(c.label)).join(' · ')}</p><small>${n.toLocaleString('fr-FR')} à deviner${p ? ' · ' + p + ' trouvé' + (p > 1 ? 's' : '') : ''}</small></a>`; }).join('');
  document.title = 'Infinidle'; window.scrollTo(0, 0);
}
function go(u, c) {
  screen('gamepage');
  cur = u; const U = man.universes.find(x => x.id === u);
  cat = c && U.cats.some(y => y.id === c) ? c : (catSel[u] || U.cats[0].id); catSel[u] = cat;
  try { history.replaceState(null, '', '#' + u + '/' + cat); } catch (e) {}
  tabs(); $('q').value = ''; search.hide(); return loadCat();
}

// aide aux tests automatisés (lecture seule, activée par localStorage.infinidle_debug)
try { if (localStorage.getItem('infinidle_debug')) window.__target = () => G && G.t.n; } catch (e) {}

// ---- événements
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.k); });
$('cats').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(cur, b.dataset.i); });
$('diff').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; store.diff[key()] = b.dataset.d; save(); go(cur, cat); });
$('modes').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; store.mode[key()] = b.dataset.m; save(); go(cur, cat); });
$('imgbtn').addEventListener('click', () => { store.images = !imgOn(); save(); render(); });
$('giveup').addEventListener('click', () => { if (!G || G.done) return; G.done = true; G.lost = true; st(sk()).streak = 0; save(); sound('lose'); render(); });
$('next').addEventListener('click', () => { newGame(); render(); $('q').focus(); });
$('hint').addEventListener('click', () => { const h = hintable(); if (!h.length) return; G.hints.push(h[Math.floor(Math.random() * h.length)]); render(); });
const muteLabel = () => { $('mute').textContent = store.mute ? 'Son coupé' : 'Son activé'; $('mute').setAttribute('aria-pressed', !store.mute); };
$('mute').addEventListener('click', () => { store.mute = !store.mute; save(); muteLabel(); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !$('gamepage').hidden && G && G.done && !['BUTTON', 'A', 'SUMMARY'].includes(document.activeElement.tagName)) { newGame(); render(); $('q').focus(); } });
document.addEventListener('click', e => { if (e.target.closest('.backlink') && inRoom() && !confirm('Quitter le salon ?')) e.preventDefault(); });

function route() {
  const [u, c] = location.hash.slice(1).split('/');
  if (u === 'multi') { loadId++; cur = null; screen('multipage'); openMulti(man, c); return; }
  leave();
  if (man.universes.some(x => x.id === u)) { if (u !== cur || (c && c !== cat)) go(u, c); } else home();
}
addEventListener('hashchange', route);

(async () => {
  muteLabel();
  try { man = await (await fetch('data/manifest.json')).json(); }
  catch (e) { screen('gamepage'); $('grid').innerHTML = '<div class="err">Impossible de charger la liste des univers.</div>'; return; }
  await loadQuotes();
  route();
})();
