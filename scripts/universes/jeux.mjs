// Jeux vidéo : liste depuis Wikidata (notoriété = nombre de Wikipédia), les listes Wikipédia des jeux les plus vendus / joués,
// SteamSpy et une liste d'incontournables ; attributs depuis Wikidata puis l'encadré de Wikipédia ;
// images affichées depuis leur source (Steam, sinon Wikipédia). Aucune image n'est copiée dans le dépôt.
// Pour le mode image, seule une capture du jeu (`shot`) sert : les jaquettes et en-têtes portent le titre.
import fs from 'node:fs';
import path from 'node:path';
import { get, sparql, writeCategory, popFromScores, norm, ROOT } from '../lib/common.mjs';

const manual = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'manual', f), 'utf8'));
const GENRES = [[/battle royale/i, 'Battle royale'], [/massively|mmo/i, 'MMO'], [/moba|multiplayer online battle/i, 'MOBA'], [/first-person shooter|third-person shooter|shooter|shoot/i, 'Tir'], [/role-playing|jrpg|rpg|souls/i, 'RPG'], [/action-adventure|action adventure/i, 'Action-aventure'], [/platform/i, 'Plateforme'], [/strategy|tower defense|4x|tactic|auto battler/i, 'Stratégie'], [/racing|kart/i, 'Course'], [/sports?\b|football|soccer|basketball|golf|wrestling/i, 'Sport'], [/fighting|beat ['’]em|brawler/i, 'Combat'], [/puzzle|tile-matching|match-three/i, 'Réflexion'], [/simulat|construction|management|city-building|farm/i, 'Simulation'], [/survival horror|horror/i, 'Horreur'], [/survival|sandbox|open[- ]world/i, 'Survie / bac à sable'], [/music|rhythm|dance/i, 'Musique'], [/stealth/i, 'Infiltration'], [/party|casual|card|board|social deduction/i, 'Party / cartes'], [/visual novel|interactive|point[- ]and[- ]click|adventure/i, 'Aventure'], [/roguelike|roguelite|rogue|dungeon/i, 'Rogue-like'], [/maze|arcade|endless runner|shmup/i, 'Arcade'], [/action|hack and slash/i, 'Action']];
// les deux genres les plus parlants, dans l'ordre de priorité de la table (pas l'ordre arbitraire de la source)
const genresOf = list => [...new Set(list.map(x => GENRES.findIndex(([re]) => re.test(x))).filter(i => i >= 0).sort((a, b) => a - b).map(i => GENRES[i][1]))].slice(0, 2);
const PLAT = [[/playstation|psp|ps ?vita|\bps[1-5]\b/i, 'PlayStation'], [/xbox/i, 'Xbox'], [/nintendo|wii|game ?boy|famicom|\bnes\b|snes|switch|gamecube|\bds\b|3ds/i, 'Nintendo'], [/android|ios\b|iphone|mobile|ipad|ipados/i, 'Mobile'], [/windows|linux|macos|mac os|os x|ms-dos|\bdos\b|\bpc\b|steam|browser|\bweb\b|classic mac/i, 'PC'], [/arcade/i, 'Arcade'], [/sega|mega drive|genesis|dreamcast|saturn|master system|game gear/i, 'Sega'], [/atari|commodore|amiga|zx spectrum|amstrad|msx|neo geo|3do|turbografx|apple ii/i, 'Rétro (autres)']];
const ORDER = ['PC', 'PlayStation', 'Xbox', 'Nintendo', 'Mobile', 'Sega', 'Arcade', 'Rétro (autres)'];
const platsOf = list => [...new Set(list.map(x => (PLAT.find(([re]) => re.test(x)) || [])[1]).filter(Boolean))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
const modesOf = list => ['Solo', 'Multi', 'Coopération'].filter(m => list.some(x => ({ Solo: /single/i, Multi: /multi|versus|player vs|pvp|battle royale|massively/i, 'Coopération': /co-?op/i })[m].test(x)));
const company = s => s.replace(/,?\s+(Inc|Ltd|LLC|Co|Corp|S\.A|GmbH|AB|Limited|Corporation|Company)\.?$/i, '').replace(/\s*\(.*?\)$/, '').trim();

const WIKI = 'https://en.wikipedia.org/w/api.php?format=json&formatversion=2&';
const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, (i + 1) * n));
const wiki = q => get(WIKI + q, { delay: 2500, retries: 8 });

/** Titres Wikipédia anglais -> identifiants Wikidata (redirections suivies). */
async function resolve(titles) {
  const out = new Map();
  for (const c of chunks(titles, 50)) {
    const r = await wiki('action=query&redirects=1&prop=pageprops&ppprop=wikibase_item&titles=' + encodeURIComponent(c.join('|')));
    const to = new Map(c.map(t => [t, t]));
    for (const list of [r.query.normalized, r.query.redirects]) for (const x of list || []) for (const [k, v] of to) if (v === x.from) to.set(k, x.to);
    const by = new Map(r.query.pages.map(p => [p.title, p.pageprops?.wikibase_item]));
    for (const [k, v] of to) if (by.get(v)) out.set(k, by.get(v));
  }
  return out;
}
/** Titres en italique liés dans une liste Wikipédia : ce sont les jeux. */
async function listTitles(page) {
  const r = await wiki('action=parse&prop=wikitext&redirects=1&page=' + encodeURIComponent(page)).catch(() => null);
  const t = r?.parse?.wikitext || '';
  return [...new Set([...t.matchAll(/''\s*\[\[([^\]|#]+)/g)].map(m => m[1].trim()))];
}
async function steamSpy() {
  const ids = new Set();
  for (const q of ['top100in2weeks', 'top100forever', 'top100owned']) Object.keys(await get('https://steamspy.com/api.php?request=' + q, { delay: 2000 }).catch(() => ({}))).forEach(i => ids.add(i));
  return [...ids];
}

// ---- encadré Wikipédia (secours quand Wikidata ne dit rien)
const unmark = s => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '').replace(/\{\{(?:nowrap|nobr|ubl|unbulleted list|plainlist|flatlist|hlist|collapsible list|vgrelease|video game release|vgr)\s*\|?/gi, ' | ').replace(/\{\{efn[^{}]*\}\}/gi, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/<br\s*\/?>/gi, '|').replace(/<[^>]+>/g, ' ').replace(/'{2,}/g, '').replace(/[{}]/g, ' ');
const items = s => unmark(s).split(/[|*,\n•]+/).map(x => x.replace(/^\s*\w+\s*=/, '').replace(/&nbsp;/g, ' ').trim()).filter(x => x && !/^(WW|JP|NA|EU|PAL|AU|UK|KR|CN|INT|title|bullets|list_style|class|titlestyle)$/i.test(x) && x.length < 60);
function infobox(text) {
  const start = text.search(/\{\{\s*Infobox (video game|VG)/i); if (start < 0) return {};
  const out = {}; let depth = 0, key = null, buf = '';
  for (let i = start; i < text.length; i++) {
    const two = text.slice(i, i + 2);
    if (two === '{{' || two === '[[') { depth++; buf += two; i++; continue; }
    if (two === '}}' || two === ']]') { depth--; if (depth === 0) break; buf += two; i++; continue; }
    if (text[i] === '|' && depth === 1) { if (key) out[key] = buf; const m = text.slice(i + 1).match(/^\s*([a-z_]+)\s*=/i); key = m ? m[1].toLowerCase() : null; if (m) i += m[0].length; buf = ''; continue; }
    buf += text[i];
  }
  if (key) out[key] = buf;
  return out;
}

async function wikidata(qids) {
  const D = new Map(qids.map(q => [q, { q }]));
  const id = u => u.split('/').pop();
  for (const c of chunks(qids, 60)) {
    const vals = c.map(q => 'wd:' + q).join(' ');
    const rows = await sparql(`SELECT ?g ?p ?v ?vl WHERE { VALUES ?g { ${vals} } VALUES ?p { wdt:P31 wdt:P577 wdt:P178 wdt:P123 wdt:P136 wdt:P400 wdt:P8345 wdt:P179 wdt:P404 wdt:P1733 } ?g ?p ?v. OPTIONAL { ?v rdfs:label ?l1 FILTER(LANG(?l1)="en") } OPTIONAL { ?v rdfs:label ?l2 FILTER(LANG(?l2)="mul") } BIND(COALESCE(?l1, ?l2) AS ?vl) }`);
    for (const r of rows) { const x = D.get(id(r.g)), p = id(r.p); (x[p] || (x[p] = [])).push(['P31'].includes(p) ? id(r.v) : p === 'P577' || p === 'P1733' ? r.v : r.vl); }
    const names = await sparql(`SELECT ?g ?sl ?fr ?en ?mul ?page (GROUP_CONCAT(DISTINCT ?a;separator="|") AS ?alt) WHERE { VALUES ?g { ${vals} } ?g wikibase:sitelinks ?sl. OPTIONAL{?g rdfs:label ?fr FILTER(LANG(?fr)="fr")} OPTIONAL{?g rdfs:label ?en FILTER(LANG(?en)="en")} OPTIONAL{?g rdfs:label ?mul FILTER(LANG(?mul)="mul")} OPTIONAL{?s schema:about ?g; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?page} OPTIONAL{?g skos:altLabel ?a FILTER(LANG(?a)="fr"||LANG(?a)="en")} } GROUP BY ?g ?sl ?fr ?en ?mul ?page`);
    for (const r of names) Object.assign(D.get(id(r.g)), { sl: +r.sl, fr: r.fr || r.mul, en: r.en || r.mul, page: r.page, alt: (r.alt || '').split('|') });
  }
  return D;
}

/** Images de Wikipédia : illustration principale (vignette) et capture du jeu s'il y en a une (mode image). */
async function wikiImages(titles) {
  const out = new Map(titles.map(t => [t, {}]));
  const files = new Map(); // nom de fichier -> titre
  for (const c of chunks(titles, 20)) {
    const r = await wiki('action=query&prop=pageimages&piprop=thumbnail&pithumbsize=330&pilicense=any&pilimit=50&titles=' + encodeURIComponent(c.join('|')));
    for (const p of r.query.pages) if (out.has(p.title) && p.thumbnail) out.get(p.title).img = p.thumbnail.source;
    let cont = '';
    for (let i = 0; i < 8; i++) {
      const l = await wiki('action=query&prop=images&imlimit=500&titles=' + encodeURIComponent(c.join('|')) + cont);
      for (const p of l.query.pages) for (const f of p.images || []) if (out.has(p.title) && /game ?play|screen ?shot|in[- ]game/i.test(f.title) && !/logo|cover|box|title|art\b|menu/i.test(f.title) && !out.get(p.title).file) { out.get(p.title).file = f.title; files.set(f.title, p.title); }
      if (!l.continue) break; cont = '&imcontinue=' + encodeURIComponent(l.continue.imcontinue);
    }
  }
  for (const c of chunks([...files.keys()], 40)) {
    const r = await wiki('action=query&prop=imageinfo&iiprop=url|mime&iiurlwidth=500&titles=' + encodeURIComponent(c.join('|')));
    for (const p of r.query.pages) { const i = p.imageinfo?.[0]; if (i && /image\/(png|jpeg|gif)/.test(i.mime) && files.has(p.title)) out.get(files.get(p.title)).shot = i.thumburl; }
  }
  return out;
}

export async function run() {
  console.log('Jeux vidéo');
  const inc = manual('jeux_incontournables.json');
  const skip = manual('jeux_images.json'); // captures écartées après relecture (titre visible)
  const base = await sparql('SELECT ?g ?sl WHERE { ?g wdt:P31 wd:Q7889; wikibase:sitelinks ?sl. FILTER(?sl>=17) } ORDER BY DESC(?sl) LIMIT 1800');
  const score = new Map(base.map(r => [r.g.split('/').pop(), +r.sl]));
  const forced = [...Object.keys(inc.obligatoires), ...inc.autres];
  const must = await resolve(forced);
  const absent = forced.filter(t => !must.has(t)); if (absent.length) console.log('  titres introuvables :', absent.join(' ; '));
  const listed = await resolve([...await listTitles('List of best-selling video games'), ...await listTitles('List of most-played video games by player count'), ...await listTitles('List of most-played mobile games by player count')]);
  const appids = await steamSpy();
  const steam = [];
  for (const c of chunks(appids, 80)) steam.push(...(await sparql(`SELECT ?g WHERE { VALUES ?a { ${c.map(a => `"${a}"`).join(' ')} } ?g wdt:P1733 ?a }`)).map(r => r.g.split('/').pop()));
  console.log(`  candidats : ${score.size} Wikidata, ${listed.size} listes Wikipédia, ${steam.length} SteamSpy, ${must.size} incontournables`);

  const forcedQ = new Set(must.values()), listedQ = new Set(listed.values()), steamQ = new Set(steam);
  const D = await wikidata([...new Set([...score.keys(), ...forcedQ, ...listedQ, ...steamQ])]);
  const notGame = new Set(['Q7058673', 'Q196600', 'Q7889']); // série, franchise
  const fame = x => (x.sl || 0) + (forcedQ.has(x.q) ? 25 : 0) + (listedQ.has(x.q) ? 20 : 0) + (steamQ.has(x.q) ? 12 : 0);
  const titleOf = new Map([...must].map(([t, q]) => [q, t]));
  const eligible = [...D.values()].filter(x => forcedQ.has(x.q) || (x.page && x.P400 && !(x.P31 || []).some(t => notGame.has(t) && t !== 'Q7889') && ((x.sl || 0) >= 17 || listedQ.has(x.q) || steamQ.has(x.q))));
  eligible.sort((a, b) => fame(b) - fame(a));
  // pas plus de 5 épisodes par franchise (les incontournables passent toujours)
  const perF = new Map(), keep = [];
  for (const x of eligible) {
    const f = (x.P8345 || x.P179 || [])[0];
    if (!forcedQ.has(x.q) && f && (perF.get(f) || 0) >= 5) continue;
    if (f) perF.set(f, (perF.get(f) || 0) + 1);
    keep.push(x);
  }
  const chosen = keep.filter((x, i) => forcedQ.has(x.q) || i < 760);
  // corrections à la main quand les sources sont incomplètes
  const fixOf = x => inc.corrections[titleOf.get(x.q)];
  for (const x of chosen) if (fixOf(x)?.steam) x.P1733 = [String(fixOf(x).steam)];

  // encadrés Wikipédia des pages choisies (secours)
  const boxes = new Map();
  for (const c of chunks(chosen.filter(x => x.page), 40)) {
    const r = await wiki('action=query&prop=revisions&rvprop=content&rvslots=main&rvsection=0&titles=' + encodeURIComponent(c.map(x => x.page).join('|')));
    for (const p of r.query.pages) boxes.set(p.title, infobox(p.revisions?.[0]?.slots.main.content || ''));
  }

  // Steam : images officielles, et studio / éditeur / mode quand Wikidata est muet
  const S = new Map();
  let n = 0;
  for (const x of chosen) {
    const app = (x.P1733 || []).sort((a, b) => a - b)[0]; if (!app) continue;
    const r = await get(`https://store.steampowered.com/api/appdetails?appids=${app}&l=english&filters=basic,screenshots,developers,publishers,categories`, { delay: 1600, retries: 5 }).catch(() => null);
    if (r?.[app]?.success) S.set(x.q, r[app].data);
    if (++n % 50 === 0) console.log('  Steam :', n);
  }
  const W = await wikiImages(chosen.filter(x => x.page && !(S.get(x.q)?.header_image && S.get(x.q)?.screenshots?.length)).map(x => x.page));

  const files = new Map(); // fichiers Wikipédia choisis à la main -> adresse
  const wanted = [...Object.values(skip.captures), ...Object.values(skip.vignettes)];
  for (const c of chunks(wanted, 40)) {
    const r = await wiki('action=query&prop=imageinfo&iiprop=url&iiurlwidth=500&titles=' + encodeURIComponent(c.map(f => 'File:' + f).join('|')));
    for (const p of r.query.pages) if (p.imageinfo) files.set(p.title.slice(5), p.imageinfo[0].thumburl || p.imageinfo[0].url);
  }
  const E = [], years = [];
  for (const x of chosen) {
    const b = boxes.get(x.page) || {}, s = S.get(x.q), w = W.get(x.page) || {};
    const first = (...lists) => lists.find(l => l?.length) || [];
    const uniq = a => [...new Set(a.filter(Boolean))];
    const fix = fixOf(x) || {};
    const year = fix.annee || Math.min(...(x.P577 || []).map(d => +d.slice(0, 4)).filter(y => y > 1950 && y < 2027), ...[...unmark(b.released || '').matchAll(/\b(19[5-9]\d|20[0-2]\d)\b/g)].slice(0, 1).map(m => +m[1]));
    const today = new Date().toISOString().slice(0, 10), dates = (x.P577 || []).map(d => d.slice(0, 10)).sort();
    if (dates.length && dates[0] > today) continue;
    const plats = fix.plats || platsOf(first(x.P400, items(b.platforms || b.platform || '')));
    if (!Number.isFinite(year) || !plats.length) { years.push(x.fr || x.en); continue; }
    const genre = first(genresOf((x.P136 || []).filter(Boolean)), genresOf(items(b.genre || '')));
    // l'encadré Wikipédia cite le studio et l'éditeur principaux en premier : il sert à ordonner les valeurs de Wikidata
    const ranked = (list, box) => { const t = unmark(box || '').toLowerCase(), at = v => { const i = t.indexOf(company(v).toLowerCase()); return i < 0 ? 1e9 : i; }; return [...list].sort((p, q) => at(p) - at(q)); };
    const dev = uniq(ranked(first(x.P178, items(b.developer || ''), s?.developers).filter(Boolean), b.developer).map(company)).slice(0, 2);
    const pub = uniq(ranked(first(x.P123, items(b.publisher || ''), s?.publishers).filter(Boolean), b.publisher).map(company)).slice(0, 2);
    const fr = uniq(first(x.P8345, x.P179, items(b.series || '')).filter(Boolean).map(f => f.replace(/\s*(video game )?(series|franchise)$/i, '').replace(/^./, c => c.toUpperCase()))).slice(0, 2);
    const modes = first(modesOf((x.P404 || []).filter(Boolean)), modesOf(items(b.modes || '')), modesOf((s?.categories || []).map(c => c.description)));
    const title = titleOf.get(x.q), clear = s => s?.replace(/\s*\([^)]*(video game|jeu vidéo)[^)]*\)$/i, '');
    const name = inc.noms[title] || clear(x.fr || x.en || x.page || title);
    if (!name) continue;
    const aliases = uniq([...(inc.obligatoires[title] || []), clear(x.en), x.page?.replace(/ \(.*\)$/, ''), ...(x.alt || []).filter(a => a.length > 1 && a.length < 30 && /^[\x20-\x7eÀ-ÿ’]+$/.test(a)).slice(0, 4)]).filter(a => norm(a) !== norm(name));
    const file = f => f && files.get(f);
    const img = s?.header_image || w.img || file(skip.vignettes[name]) || file(skip.captures[name]);
    const shots = s?.screenshots || [];
    const shot = skip.exclure.includes(name) ? null : file(skip.captures[name]) ? file(skip.captures[name]) : shots.length ? shots[Math.min(skip.autre?.[name] ?? 1, shots.length - 1)].path_thumbnail : w.shot;
    E.push({ n: name, aliases, ...(img ? { img } : {}), ...(shot ? { shot } : { nopic: true }), sl: fame(x), must: forcedQ.has(x.q), v: [fix.genre || (genre.length ? genre : ['Inconnu']), plats, fix.dev || (dev.length ? dev : ['Inconnu']), fix.pub || (pub.length ? pub : ['Inconnu']), year, fix.franchise || (fr.length ? fr : ['Aucune']), fix.mode || (modes.length ? modes : ['Inconnu'])] });
  }
  if (years.length) console.log('  écartés (année ou plateforme absente) :', years.length, years.slice(0, 20).join(' ; '));
  E.sort((a, b) => b.sl - a.sl);
  const seen = new Set(), U = E.filter(e => !seen.has(norm(e.n)) && seen.add(norm(e.n)));
  const pop = popFromScores(U, x => x.sl); U.forEach((x, i) => { x.pop = pop[i]; delete x.sl; delete x.must; });
  const found = new Set(U.flatMap(e => [e.n, ...e.aliases]).map(norm));
  const lack = Object.entries(inc.obligatoires).filter(([t, a]) => ![inc.noms[t], t.replace(/ \(.*\)$/, ''), ...a].some(k => k && found.has(norm(k)))).map(([t]) => t);
  console.log('  obligatoires manquants :', lack.join(' ; ') || 'aucun', '| avec capture :', U.filter(e => e.shot).length, '| avec image :', U.filter(e => e.img).length);
  writeCategory('jeux', 'jeux', {
    label: 'Jeux vidéo',
    cols: [{ key: 'genre', label: 'Genre', type: 'multi' }, { key: 'plats', label: 'Plateformes', type: 'multi' }, { key: 'dev', label: 'Studio', type: 'multi' }, { key: 'pub', label: 'Éditeur', type: 'multi' }, { key: 'annee', label: 'Sortie', type: 'num' }, { key: 'franchise', label: 'Franchise', type: 'multi' }, { key: 'mode', label: 'Mode', type: 'multi' }],
    pools: { facile: 150, normal: 400 },
    note: 'Jeux les plus connus (Wikipédia, listes des plus vendus et des plus joués, Steam). Attributs : Wikidata puis Wikipédia ; année de la première sortie ; plateformes regroupées par famille. En mode image floue, seuls les jeux qui ont une capture sans titre sont tirés.',
    imageCredit: 'Images affichées depuis Steam et Wikipédia ; les jeux et leurs images appartiennent à leurs ayants droit.',
    sources: [{ name: 'Wikidata', url: 'https://www.wikidata.org', licence: 'CC0' }, { name: 'Wikipédia (CC BY-SA)', url: 'https://en.wikipedia.org', licence: 'CC BY-SA' }, { name: 'Steam et SteamSpy', url: 'https://store.steampowered.com' }], entries: U,
  });
}
if (process.argv[1].endsWith('jeux.mjs')) await run();
