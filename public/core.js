// Fonctions communes au jeu solo et au multijoueur.
export const $ = id => document.getElementById(id);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
export const DIFFS = [['facile', 'Facile'], ['normal', 'Normal'], ['expert', 'Expert']];

export let store = {}; try { store = JSON.parse(localStorage.getItem('infinidle') || '{}'); } catch (e) {}
export const save = () => { try { localStorage.setItem('infinidle', JSON.stringify(store)); } catch (e) {} };

const cache = new Map();
export async function loadData(u, c) {
  const k = u + '/' + c;
  if (!cache.has(k)) { const r = await fetch(`data/${u}/${c}.json`); if (!r.ok) throw new Error(r.status); cache.set(k, await r.json()); }
  return cache.get(k);
}

// ---- formats d'affichage
const FMT = {
  prime: v => v ? (v >= 1e9 ? nf.format(v / 1e9) + ' Md' : v >= 1e6 ? nf.format(v / 1e6) + ' M' : nf.format(v)) : 'Aucune',
  credits: v => v + ' crédits', m: v => nf.format(v) + ' m', kg: v => nf.format(v) + ' kg', meur: v => nf.format(v) + ' M€',
  chap: v => v ? 'Ch. ' + v : '—', dash0: v => v ? v : '—', cm: v => v ? v + ' cm' : '?',
};
export const show = (v, col) => col.fmt && FMT[col.fmt] ? FMT[col.fmt](v) : Array.isArray(v) ? v.join(', ') : v;

// ---- comparaison : vert = identique, orange = même groupe / valeur en commun, rouge = faux ; flèches pour les nombres
export function cmp(a, b, col) {
  // flèches seulement si les deux nombres sont connus
  if (col.type === 'num') return a === b ? ['ok', ''] : ['no', typeof a === 'number' && typeof b === 'number' ? (b > a ? '▲' : '▼') : ''];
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

// ---- difficulté : la cible est tirée parmi les plus connus ; l'autocomplétion garde TOUTE la base
export function pool(data, d) {
  if (data.pools) return d === 'expert' || !data.pools[d] ? data.entries : [...data.entries].sort((a, b) => b.pop - a.pop).slice(0, data.pools[d]);
  const list = data.entries, n = list.length;
  if (d === 'expert') return list;
  const share = d === 'facile' ? 0.2 : 0.5, min = d === 'facile' ? 15 : 40;
  const k = Math.min(n, Math.max(min, Math.ceil(n * share)));
  return [...list].sort((a, b) => b.pop - a.pop).slice(0, k);
}

// Fandom refuse (403) les images demandées sans site d'origine : on lui envoie l'origine seule, rien aux autres hébergeurs.
export const refPolicy = url => /^https:\/\/static\.wikia\.nocookie\.net\//.test(url) ? 'origin' : 'no-referrer';
export const safeImg = x => x && x.img && /^(https:\/\/|images\/)/.test(x.img) ? x.img : null;
// « shot » : capture dédiée aux modes image (jeux vidéo : l'image de la vignette porte le titre)
export const riddleImg = x => (x.shot && x.shot.startsWith('https://') ? x.shot : safeImg(x));
export const hasPic = x => !!riddleImg(x) && !x.nopic; // utilisable pour les modes « image » (ni drapeau, ni portrait manquant)

// Vignette d'un personnage : un rond de couleur avec ses initiales, recouvert par l'image quand elle se charge.
// Jamais d'image cassée : en cas d'échec l'image est retirée et les initiales restent.
const initials = n => String(n).replace(/\(.*?\)/g, '').replace(/^(le |la |les |l'|l’|der |die )/i, '').split(/[\s-]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
const hue = n => [...String(n)].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 360, 7);
export function avatar(x, cls = '', art = '') {
  if (x.mystery) return `<span class="ava mystery ${cls}" aria-hidden="true"><i>?</i></span>`;
  const img = safeImg(x);
  // art : « cut » (déjà détourée), « flag » (drapeau) ou « decor » (médaillon avec fondu). Les images locales sont examinées au chargement.
  const kind = art || (img && img.startsWith('https://') ? 'decor' : '');
  return `<span class="ava ${kind} ${cls}" style="--h:${hue(x.n)}" aria-hidden="true"><i>${esc(initials(x.n))}</i>${img ? `<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="${refPolicy(img)}" onload="this.parentNode.classList.add('ok')" onerror="this.remove()">` : ''}</span>`;
}
// Portraits locaux : transparents -> posés sur le fond commun ; opaques -> médaillon. Permet de déposer un fichier sans toucher au code.
document.addEventListener('load', e => {
  const im = e.target; if (!im.matches?.('.ava img') || !im.getAttribute('src').startsWith('images/')) return;
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 32, 32);
  const d = g.getImageData(0, 0, 32, 32).data; let clear = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 20) clear++;
  im.parentNode.classList.add(clear > 8 ? 'cut' : 'decor');
}, true);

// ---- champ de recherche avec autocomplétion (flèches, Entrée, clic)
export function searchBox(input, box, entries, used, pick, icon = () => '') {
  // « all » : la liste déroulante complète (bouton ▾), affichée par paquets au fil du défilement
  let sel = 0, all = false, out = [], shown = 0;
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'listbtn'; btn.textContent = '▾'; btn.title = 'Voir la liste'; btn.setAttribute('aria-label', 'Voir la liste des noms'); btn.setAttribute('aria-expanded', 'false'); btn.disabled = input.disabled;
  input.after(btn);
  new MutationObserver(() => { btn.disabled = input.disabled; if (input.disabled) hide(); }).observe(input, { attributes: true, attributeFilter: ['disabled'] });
  const hide = () => { box.style.display = 'none'; all = false; box.classList.remove('liste'); btn.setAttribute('aria-expanded', 'false'); };
  const item = ([, x, via], i) => `<button role="option" data-n="${esc(x.n)}" aria-selected="${i === sel}">${icon(x)}<span>${esc(x.n)}</span>${via ? `<small>(${esc(via)})</small>` : ''}</button>`;
  const more = () => { if (shown >= out.length) return; const from = shown; shown = Math.min(out.length, shown + 80); box.insertAdjacentHTML('beforeend', out.slice(from, shown).map((o, i) => item(o, from + i)).join('')); };
  const refresh = () => {
    const q = norm(input.value), list = entries();
    if ((!q && !all) || !list || input.disabled) return hide();
    const skip = used(); out = [];
    for (const x of list) {
      if (skip.has(x.n)) continue;
      const nn = norm(x.n); let rank, via = null;
      if (!q || nn.startsWith(q)) rank = 0; else if (nn.includes(q)) rank = 1;
      else { const a = (x.aliases || []).find(a => norm(a).startsWith(q)) || (x.aliases || []).find(a => norm(a).includes(q)); if (!a) continue; rank = norm(a).startsWith(q) ? 2 : 3; via = a; }
      out.push([rank, x, via]);
    }
    out.sort((a, b) => a[0] - b[0] || a[1].n.localeCompare(b[1].n, 'fr'));
    sel = 0; shown = 0; box.innerHTML = '';
    box.classList.toggle('liste', all); btn.setAttribute('aria-expanded', String(all));
    if (all) { box.scrollTop = 0; more(); } else { shown = Math.min(8, out.length); box.innerHTML = out.slice(0, shown).map(item).join(''); }
    box.style.display = out.length ? 'block' : 'none';
  };
  btn.addEventListener('click', () => { if (all) return hide(); all = true; refresh(); });
  box.addEventListener('scroll', () => { if (all && box.scrollTop + box.clientHeight > box.scrollHeight - 200) more(); });
  const choose = n => { input.value = ''; hide(); pick(n); };
  input.addEventListener('input', refresh);
  input.addEventListener('keydown', e => {
    if (all && e.key === 'ArrowDown') more();
    const opts = box.style.display === 'none' ? [] : [...box.querySelectorAll('button')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!opts.length) return; e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length; opts.forEach((o, i) => o.setAttribute('aria-selected', i === sel)); opts[sel].scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter' && opts[sel]) { e.preventDefault(); e.stopPropagation(); choose(opts[sel].dataset.n); }
    else if (e.key === 'Escape') hide();
  });
  box.addEventListener('mousedown', e => { const b = e.target.closest('button'); if (b) { e.preventDefault(); choose(b.dataset.n); } });
  document.addEventListener('click', e => { if (!input.parentElement.contains(e.target)) hide(); });
  return { refresh, hide };
}

// ---- petits sons (aucun fichier : synthétisés), coupables d'un bouton
let ac = null;
function beep(freq, at, dur = .12, type = 'triangle', vol = .08) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
}
export function sound(kind, n = 5) {
  if (store.mute) return;
  try {
    ac = ac || new AudioContext(); if (ac.state === 'suspended') ac.resume();
    if (kind === 'flip') for (let i = 0; i < n; i++) beep(280 + i * 35, i * .09, .06, 'square', .03);
    if (kind === 'win') [523, 659, 784, 1047].forEach((f, i) => beep(f, i * .11, .22));
    if (kind === 'turn') [660, 880].forEach((f, i) => beep(f, i * .1, .14));
    if (kind === 'lose') [330, 247].forEach((f, i) => beep(f, i * .16, .25));
  } catch (e) {}
}
export function confetti() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  const colors = ['#ffcf3f', '#ff5d5d', '#3ecf8e', '#4aa8ff', '#c77dff'];
  box.innerHTML = Array.from({ length: 80 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${colors[i % 5]};animation-delay:${Math.random() * .5}s;animation-duration:${1.6 + Math.random() * 1.4}s"></i>`).join('');
  document.body.append(box); setTimeout(() => box.remove(), 3800);
}

// ---- modes de jeu (communs au solo et au multijoueur)
const SILHOUETTE = ['pokemon/pokemon', 'valorant/agents']; // images détourées (fond transparent) seulement
export const MODES = [['classique', 'Classique'], ['image', 'Image floue'], ['silhouette', 'Silhouette'], ['citation', 'Qui a dit ça ?']];
export let quotes = {};
let quotesLoad = null;
export const loadQuotes = () => quotesLoad || (quotesLoad = fetch('data/quotes.json').then(r => r.json()).then(q => { quotes = q; }).catch(() => {}));
export function availableModes(data, key) {
  const pics = data.entries.filter(hasPic).length;
  return MODES.filter(([m]) => m === 'classique' || (m === 'image' && pics >= 15) || (m === 'silhouette' && SILHOUETTE.includes(key)) || (m === 'citation' && quotes[key]));
}
/** Cibles possibles selon le mode et la difficulté. */
export function candidates(data, key, mode, d) {
  if (mode === 'citation') return quotes[key].map(q => data.entries.find(x => x.n === q.n)).filter(Boolean);
  const list = pool(data, d);
  return mode === 'classique' ? list : list.filter(hasPic);
}
export const quoteOf = (key, n) => quotes[key].find(q => q.n === n).q;
/** Indices de la citation : une catégorie après 3 erreurs, une deuxième après 5. */
export const quoteClues = (data, target, wrong) => [3, 5].flatMap((at, i) => wrong >= at && data.cols[i] ? [data.cols[i].label + ' : ' + show(target.v[i], data.cols[i])] : []);

/** Zone de l'énigme : citation, ou image floue / silhouette. */
export function drawRiddle(box, { mode, img, quote, clues, wrong, done }) {
  box.hidden = mode === 'classique';
  if (mode === 'classique') { box.innerHTML = ''; return; }
  if (mode === 'citation') { box.innerHTML = '<blockquote>« ' + esc(quote) + ' »</blockquote>' + clues.map(c => '<p class="clue">' + esc(c) + '</p>').join(''); return; }
  let el = box.querySelector('img');
  if (!el || el.getAttribute('src') !== img) {
    box.innerHTML = '<div class="frame"><img src="' + esc(img) + '" alt="Personnage à deviner" referrerpolicy="' + refPolicy(img) + '" draggable="false"></div><p class="clue"></p>';
    el = box.querySelector('img');
    el.onerror = () => { box.querySelector('.clue').textContent = 'Image indisponible : abandonne pour passer à la suivante.'; };
  }
  // petites images (visages des planches) : jamais agrandies au-delà de 128 px une fois révélées, pour ne pas paraître floues
  const borner = () => { el.style.maxWidth = el.style.maxHeight = done && img.startsWith('images/') && el.naturalWidth && el.naturalWidth <= 200 ? '128px' : ''; };
  el.onload = borner; borner();
  el.style.transition = wrong || done ? '' : 'none'; // une nouvelle énigme ne doit pas apparaître nette une fraction de seconde
  el.style.filter = done ? 'none' : mode === 'silhouette' ? 'brightness(0)' : 'blur(' + Math.max(3, 24 - wrong * 3.5) + 'px)';
  el.style.transform = done || mode === 'silhouette' ? 'none' : 'scale(' + Math.max(1, 1.5 - wrong * .08) + ')';
  box.querySelector('.clue').textContent = done ? '' : mode === 'silhouette' ? 'Qui se cache dans l\'ombre ?' : 'L\'image se précise à chaque erreur.';
}
