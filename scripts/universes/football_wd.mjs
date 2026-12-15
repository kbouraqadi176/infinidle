// Football (suite) : légendes et entraîneurs via Wikidata (SPARQL) + Transfermarkt pour le club actuel des entraîneurs.
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { get, sparql, download, parseCSV, writeCategory, popFromScores, norm, contOf, ROOT } from '../lib/common.mjs';
import { fr } from '../lib/countries.mjs';
const BDO = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'manual', 'ballon_dor.json'), 'utf8'));
const bdo = Object.fromEntries(Object.entries(BDO).map(([k, v]) => [norm(k), v]));
const fam = { goalkeeper: ['Gardien', 'Gardien'], goaltender: ['Gardien', 'Gardien'], defender: ['Défenseur', 'Défenseur'], 'centre-back': ['Défenseur central', 'Défenseur'], 'full-back': ['Latéral', 'Défenseur'], sweeper: ['Libéro', 'Défenseur'], midfielder: ['Milieu', 'Milieu'], 'central midfielder': ['Milieu central', 'Milieu'], 'defensive midfielder': ['Milieu défensif', 'Milieu'], 'attacking midfielder': ['Milieu offensif', 'Milieu'], 'wing half': ['Milieu', 'Milieu'], forward: ['Attaquant', 'Attaquant'], 'centre-forward': ['Avant-centre', 'Attaquant'], 'second striker': ['Second attaquant', 'Attaquant'], winger: ['Ailier', 'Attaquant'], 'right winger': ['Ailier', 'Attaquant'], 'left winger': ['Ailier', 'Attaquant'], 'inside forward': ['Attaquant', 'Attaquant'] };
const CTZ = { 'Kingdom of the Netherlands': 'Netherlands', 'Federal Republic of Germany': 'Germany', 'West Germany': 'Germany', 'East Germany': 'Germany', Czechoslovakia: 'Czech Republic', 'Soviet Union': 'Russia', Yugoslavia: 'Serbia', 'Kingdom of Denmark': 'Denmark', 'Socialist Federal Republic of Yugoslavia': 'Serbia', 'United Kingdom': 'England', 'Republic of Ireland': 'Ireland', "People's Republic of China": 'China', 'Ivory Coast': "Côte d'Ivoire", 'Democratic Republic of the Congo': 'DR Congo', 'Republic of the Congo': 'Congo', 'South Korea': 'South Korea' };
const ctzFr = c => fr(CTZ[c] || c);
const id = u => u.split('/').pop();
const commons = u => u.replace(/^http:/, 'https:') + (u.includes('?') ? '&' : '?') + 'width=200';

export async function run() {
  console.log('Football (Wikidata)');
  const q = 'SELECT ?p ?en ?fr ?sl ?ctz ?dob ?dod ?pos WHERE { ?p wdt:P106 wd:Q937857; wdt:P413 ?po; wikibase:sitelinks ?sl. FILTER(?sl>=40) ?p wdt:P569 ?dob. FILTER(YEAR(?dob)<=1986) ?p wdt:P27 ?c. SERVICE wikibase:label { bd:serviceParam wikibase:language "en". ?po rdfs:label ?pos. ?p rdfs:label ?en. ?c rdfs:label ?ctz } OPTIONAL{?p rdfs:label ?fr FILTER(LANG(?fr)="fr")} OPTIONAL{?p wdt:P570 ?dod} } ORDER BY DESC(?sl) LIMIT 1500';
  const rows = await sparql(q);
  const seen = new Map();
  for (const r of rows) { const p = fam[r.pos]; const nat = ctzFr(r.ctz); if (!p || !nat) continue; const k = id(r.p); if (!seen.has(k)) seen.set(k, { n: r.fr || r.en, en: r.en, sl: +r.sl, nat, pos: p, dob: +r.dob.slice(0, 4), dead: !!r.dod, qid: k }); }
  const ids = [...seen.values()].map(x => x.qid); const pics = new Map();
  for (let i = 0; i < ids.length; i += 150) for (const r of await sparql('SELECT ?p ?pic WHERE { VALUES ?p { ' + ids.slice(i, i + 150).map(q => 'wd:' + q).join(' ') + ' } ?p wdt:P18 ?pic }')) pics.set(id(r.p), commons(r.pic));
  for (const x of seen.values()) x.img = pics.get(x.qid);
  const L = [...seen.values()].filter((x, i, a) => a.findIndex(y => y.n === x.n) === i).map(x => ({
    n: x.n, aliases: [x.en], img: x.img, sl: x.sl,
    v: [x.nat, x.pos[0], bdo[norm(x.n)] ?? bdo[norm(x.en)] ?? 0, x.dob, x.dead ? 'Décédé' : 'Vivant'],
  }));
  const pop = popFromScores(L, x => x.sl); L.forEach((x, i) => { x.pop = pop[i]; delete x.sl; });
  const nat = [...new Set(L.map(x => x.v[0]))], postes = [...new Set(L.map(x => x.v[1]))];
  const famOf = Object.fromEntries(Object.values(fam).map(([a, b]) => [a, b]));
  writeCategory('foot', 'legendes', {
    label: 'Légendes',
    cols: [{ key: 'nat', label: 'Nationalité', type: 'eq', groups: Object.fromEntries(nat.map(n => [n, contOf(n)]).filter(([, g]) => g)) }, { key: 'poste', label: 'Poste', type: 'eq', groups: Object.fromEntries(postes.map(p => [p, famOf[p]]).filter(([, g]) => g)) }, { key: 'bdo', label: "Ballons d'Or", type: 'num' }, { key: 'naiss', label: 'Naissance', type: 'num' }, { key: 'statut', label: 'Statut', type: 'eq' }],
    note: "Joueurs nés avant 1987 avec une forte notoriété sur Wikipédia. Ballons d'Or : liste saisie à la main (Wikidata est incomplet sur ce point).",
    sources: [{ name: 'Wikidata (CC0)', url: 'https://www.wikidata.org' }, { name: "Ballons d'Or : saisie manuelle", url: '' }], entries: L,
  });

  // Entraîneurs : clubs actuels (Transfermarkt) × Wikidata (nationalité, naissance)
  const clubs = parseCSV(zlib.gunzipSync(fs.readFileSync(await download('https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data/clubs.csv.gz', 'clubs.csv.gz'))).toString('utf8'));
  const LG = { GB1: 'Premier League', ES1: 'LaLiga', IT1: 'Serie A', L1: 'Bundesliga', FR1: 'Ligue 1', PO1: 'Liga Portugal', NL1: 'Eredivisie', TR1: 'Süper Lig', BE1: 'Pro League', SA1: 'Saudi Pro League', MLS1: 'MLS' };
  const cur = clubs.filter(c => c.coach_name && +c.last_season >= 2025 && LG[c.domestic_competition_id]);
  const names = [...new Set(cur.map(c => c.coach_name))];
  const cr = [];
  for (let i = 0; i < names.length; i += 20) {
    const vals = names.slice(i, i + 20).map(n => '"' + n.replace(/"/g, '') + '"@en').join(' ');
    cr.push(...await sparql('SELECT ?p ?en ?fr ?sl ?ctz ?dob ?pos ?pic WHERE { VALUES ?en { ' + vals + ' } ?p rdfs:label ?en; wdt:P106 wd:Q628099; wikibase:sitelinks ?sl; wdt:P569 ?dob; wdt:P27 ?c. ?c rdfs:label ?ctz FILTER(LANG(?ctz)="en") OPTIONAL{?p rdfs:label ?fr FILTER(LANG(?fr)="fr")} OPTIONAL{ ?p wdt:P413 ?po. ?po rdfs:label ?pos FILTER(LANG(?pos)="en") } OPTIONAL{?p wdt:P18 ?pic} }'));
  }
  const wd = new Map(); for (const r of cr) { const k = norm(r.en); if (!wd.has(k)) wd.set(k, r); }
  const C = []; const used = new Set();
  for (const c of cur) {
    const r = wd.get(norm(c.coach_name)); if (!r || used.has(norm(c.coach_name))) continue;
    const nat = ctzFr(r.ctz); if (!nat) continue; used.add(norm(c.coach_name));
    C.push({ n: r.fr || r.en, aliases: [r.en, c.coach_name], img: r.pic ? commons(r.pic) : undefined, sl: +r.sl, v: [nat, c.name, LG[c.domestic_competition_id], fam[r.pos]?.[1] || 'Inconnu', +r.dob.slice(0, 4)] });
  }
  const cp = popFromScores(C, x => x.sl); C.forEach((x, i) => { x.pop = cp[i]; delete x.sl; });
  const cn = [...new Set(C.map(x => x.v[0]))];
  writeCategory('foot', 'coachs', {
    label: 'Entraîneurs',
    cols: [{ key: 'nat', label: 'Nationalité', type: 'eq', groups: Object.fromEntries(cn.map(n => [n, contOf(n)]).filter(([, g]) => g)) }, { key: 'club', label: 'Club actuel', type: 'eq', groups: Object.fromEntries(C.map(x => [x.v[1], x.v[2]])) }, { key: 'champ', label: 'Championnat', type: 'eq' }, { key: 'poste', label: 'Poste de joueur', type: 'eq' }, { key: 'naiss', label: 'Naissance', type: 'num' }],
    note: 'Club actuel au 6 juillet 2026 (dernier état du jeu de données Transfermarkt).',
    sources: [{ name: 'Transfermarkt datasets (CC0)', url: 'https://github.com/dcaribou/transfermarkt-datasets' }, { name: 'Wikidata (CC0)', url: 'https://www.wikidata.org' }], entries: C,
  });
}
if (process.argv[1].endsWith('football_wd.mjs')) await run();
