// Jeux vidéo les plus connus : Wikidata (SPARQL). Popularité = nombre de pages Wikipédia (langues).
import { sparql, writeCategory, popFromScores, norm } from '../lib/common.mjs';

const id = u => u.split('/').pop();
const GENRES = [[/battle royale/i, 'Battle royale'], [/massively|mmo/i, 'MMO'], [/maze|arcade|shoot 'em up|shmup/i, 'Arcade'], [/moba|multiplayer online battle/i, 'MOBA'], [/first-person shooter|third-person shooter|shooter|shoot/i, 'Tir'], [/role-playing|jrpg|rpg/i, 'RPG'], [/action-adventure|action adventure/i, 'Action-aventure'], [/platform/i, 'Plateforme'], [/real-time strategy|strategy|tower defense|4x/i, 'Stratégie'], [/racing/i, 'Course'], [/sport|football|soccer|basketball|golf|wrestling/i, 'Sport'], [/fighting|beat/i, 'Combat'], [/puzzle/i, 'Réflexion'], [/simulation|life simulation|construction|management|city/i, 'Simulation'], [/survival|sandbox|open world/i, 'Survie / bac à sable'], [/horror/i, 'Horreur'], [/music|rhythm|dance/i, 'Musique'], [/stealth/i, 'Infiltration'], [/massively|mmo/i, 'MMO'], [/party|casual|card|board/i, 'Party / casual'], [/visual novel|interactive|point and click|graphic adventure|adventure/i, 'Aventure'], [/roguelike|dungeon/i, 'Rogue-like'], [/action/i, 'Action']];
const genreOf = list => { for (const [re, g] of GENRES) if (list.some(x => re.test(x))) return g; return 'Autre'; };
const PLAT = [[/playstation|psp|ps ?vita/i, 'PlayStation'], [/xbox/i, 'Xbox'], [/nintendo|wii|game ?boy|nes\b|snes|switch|gamecube|\bds\b|3ds/i, 'Nintendo'], [/windows|linux|macos|mac os|ms-dos|dos|pc|steam|browser|web/i, 'PC'], [/android|ios|iphone|mobile|ipad/i, 'Mobile'], [/arcade/i, 'Arcade'], [/sega|mega drive|genesis|dreamcast|saturn|master system|game gear/i, 'Sega'], [/atari|commodore|amiga|zx spectrum|amstrad|msx|neo geo|3do|turbografx/i, 'Rétro (autres)']];
const platsOf = list => [...new Set(list.map(x => (PLAT.find(([re]) => re.test(x)) || [])[1]).filter(Boolean))];
const commons = u => u.replace(/^http:/, 'https:') + (u.includes('?') ? '&' : '?') + 'width=200';
const order = ['PC', 'PlayStation', 'Xbox', 'Nintendo', 'Mobile', 'Sega', 'Arcade', 'Rétro (autres)'];

export async function run() {
  console.log('Jeux vidéo');
  const base = await sparql('SELECT ?g ?l ?sl WHERE { ?g wdt:P31 wd:Q7889; wikibase:sitelinks ?sl. FILTER(?sl>=24) SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en". ?g rdfs:label ?l } } ORDER BY DESC(?sl) LIMIT 700');
  const G = new Map();
  for (const r of base) if (!/^Q\d+$/.test(r.l) && !G.has(id(r.g))) G.set(id(r.g), { n: r.l, sl: +r.sl, q: id(r.g) });
  const ids = [...G.keys()];
  for (let i = 0; i < ids.length; i += 60) {
    const vals = ids.slice(i, i + 60).map(q => 'wd:' + q).join(' ');
    const rows = await sparql(`SELECT ?g (MIN(YEAR(?d)) AS ?y) (SAMPLE(?dv) AS ?dev) (SAMPLE(?sr) AS ?serie) (GROUP_CONCAT(DISTINCT ?gn;separator="|") AS ?genres) (GROUP_CONCAT(DISTINCT ?pn;separator="|") AS ?plats) (SAMPLE(?pic) AS ?img) (SAMPLE(?en) AS ?en) WHERE { VALUES ?g { ${vals} } OPTIONAL{?g wdt:P577 ?d} OPTIONAL{?g wdt:P178 ?d1. ?d1 rdfs:label ?dv FILTER(LANG(?dv)="en")} OPTIONAL{?g wdt:P179 ?s1. ?s1 rdfs:label ?sr FILTER(LANG(?sr)="fr")} OPTIONAL{?g wdt:P136 ?g1. ?g1 rdfs:label ?gn FILTER(LANG(?gn)="en")} OPTIONAL{?g wdt:P400 ?p1. ?p1 rdfs:label ?pn FILTER(LANG(?pn)="en")} OPTIONAL{?g wdt:P154|wdt:P3383|wdt:P18 ?pic} OPTIONAL{?g rdfs:label ?en FILTER(LANG(?en)="en")} } GROUP BY ?g`);
    for (const r of rows) { const x = G.get(id(r.g)); if (!x) continue; Object.assign(x, { y: +r.y || 0, dev: r.dev, serie: r.serie, genres: (r.genres || '').split('|').filter(Boolean), plats: platsOf((r.plats || '').split('|')), img: r.img ? commons(r.img) : undefined, en: r.en }); }
  }
  const E = [...G.values()].filter(x => x.n !== 'Wii' && x.y && x.plats?.length).map(x => ({ n: x.n, aliases: x.en && x.en !== x.n ? [x.en] : [], img: x.img, sl: x.sl, v: [genreOf(x.genres), x.plats.sort((a, b) => order.indexOf(a) - order.indexOf(b)), x.y, x.dev || 'Inconnu', x.serie || 'Aucune'] }));
  // Une seule entrée par série : le jeu le plus célèbre représente la série (année = première sortie), les autres titres deviennent des alias de recherche.
  const bySerie = new Map(), L = [];
  const baseName = n => n.split(/:| – | - /)[0].trim().replace(/\s+(\d+|[IVX]+)(\s*½)?$/, '').replace(/\s+(\d+|[IVX]+|[:\s]+.*)$/, '').trim();
  for (const x of E) { let lab = x.v[4] !== 'Aucune' ? x.v[4] : baseName(x.n); if (/^(new )?super mario/i.test(lab)) lab = 'Mario'; const k = norm(lab); if (!bySerie.has(k)) bySerie.set(k, { lab, g: [] }); bySerie.get(k).g.push(x); }
  // fusion : « Mario Kart Wii » rejoint « Mario Kart », « Assassin's Creed IV… » rejoint « Assassin's Creed »
  const labs = [...bySerie.values()].map(x => x.lab).sort((a, b) => a.length - b.length);
  for (const [k, v] of [...bySerie]) { const p = labs.find(l => l !== v.lab && v.lab.toLowerCase().startsWith(l.toLowerCase() + ' ')); if (p) { bySerie.get(norm(p)).g.push(...v.g); bySerie.delete(k); } }
  for (const { lab, g } of bySerie.values()) {
    g.sort((a, b) => b.sl - a.sl); const top = g[0];
    if (g.length === 1) { L.push(top); continue; }
    L.push({ ...top, n: lab, aliases: [...new Set([top.n, ...(top.aliases || []), ...g.slice(1).flatMap(y => [y.n, ...(y.aliases || [])])])].filter(a => norm(a) !== norm(lab)).slice(0, 12), sl: Math.max(...g.map(y => y.sl)), v: [top.v[0], [...new Set(g.flatMap(y => y.v[1]))].sort((a, b) => order.indexOf(a) - order.indexOf(b)), Math.min(...g.map(y => y.v[2])), top.v[3], 'x'] });
  }
  E.length = 0; E.push(...L); E.forEach(x => x.v.pop());
  const pop = popFromScores(E, x => x.sl); E.forEach((x, i) => { x.pop = pop[i]; delete x.sl; });
  writeCategory('jeux', 'jeux', {
    label: 'Jeux vidéo',
    cols: [{ key: 'genre', label: 'Genre', type: 'eq' }, { key: 'plats', label: 'Plateformes', type: 'multi' }, { key: 'annee', label: 'Sortie', type: 'num' }, { key: 'dev', label: 'Développeur', type: 'eq' }],
    note: 'Les jeux ayant le plus de pages Wikipédia (langues). Une seule entrée par série (la plus célèbre représente la série, les autres titres restent trouvables par la recherche). Genre simplifié à partir des genres Wikidata ; année de la première sortie ; plateformes regroupées par famille.',
    sources: [{ name: 'Wikidata', url: 'https://www.wikidata.org', licence: 'CC0' }], entries: E,
  });
}
if (process.argv[1].endsWith('jeux.mjs')) await run();
