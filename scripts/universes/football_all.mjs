// Football : UNE seule catégorie « Joueurs » = joueurs actifs (Transfermarkt) + retraités (Wikidata) + entraîneurs (Transfermarkt × Wikidata).
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { sparql, download, parseCSV, writeCategory, popFromScores, norm, contOf, ROOT } from '../lib/common.mjs';
import { fr } from '../lib/countries.mjs';

const BDO = Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'manual', 'ballon_dor.json'), 'utf8'))).map(([k, v]) => [norm(k), v]));
const R2 = 'https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data/';
const load = async f => parseCSV(zlib.gunzipSync(fs.readFileSync(await download(R2 + f + '.csv.gz', f + '.csv.gz'))).toString('utf8'));
const LEAGUE = { GB1: 'Premier League', ES1: 'LaLiga', IT1: 'Serie A', L1: 'Bundesliga', FR1: 'Ligue 1', PO1: 'Liga Portugal', NL1: 'Eredivisie', TR1: 'Süper Lig', BE1: 'Pro League', SA1: 'Saudi Pro League', MLS1: 'MLS', RU1: 'Premier-Liga russe', GR1: 'Super League grecque', SC1: 'Premiership écossaise', DK1: 'Superliga danoise', UKR1: 'Première ligue ukrainienne', TS1: 'Liga tchèque', A1: 'Bundesliga autrichienne', C1: 'Super League suisse', BRA1: 'Brasileirão', AR1N: 'Liga argentine', JAP1: 'J1 League', GB2: 'Championship', ES2: 'Segunda División', IT2: 'Serie B', L2: 'Bundesliga 2', FR2: 'Ligue 2' };
const SUB = { 'Centre-Forward': 'Avant-centre', 'Second Striker': 'Second attaquant', 'Left Winger': 'Ailier', 'Right Winger': 'Ailier', 'Attacking Midfield': 'Milieu offensif', 'Central Midfield': 'Milieu central', 'Defensive Midfield': 'Milieu défensif', 'Left Midfield': 'Milieu', 'Right Midfield': 'Milieu', 'Centre-Back': 'Défenseur central', 'Left-Back': 'Latéral', 'Right-Back': 'Latéral', Goalkeeper: 'Gardien' };
const POSMAIN = { Attack: 'Attaquant', Midfield: 'Milieu', Defender: 'Défenseur', Goalkeeper: 'Gardien' };
const FAM = { 'Avant-centre': 'Attaquant', 'Second attaquant': 'Attaquant', Ailier: 'Attaquant', Attaquant: 'Attaquant', 'Milieu offensif': 'Milieu', 'Milieu central': 'Milieu', 'Milieu défensif': 'Milieu', Milieu: 'Milieu', 'Défenseur central': 'Défenseur', Latéral: 'Défenseur', Libéro: 'Défenseur', Défenseur: 'Défenseur', Gardien: 'Gardien' };
const WPOS = { goalkeeper: 'Gardien', goaltender: 'Gardien', defender: 'Défenseur', 'centre-back': 'Défenseur central', 'full-back': 'Latéral', 'left-back': 'Latéral', 'right-back': 'Latéral', 'wing-back': 'Latéral', sweeper: 'Libéro', midfielder: 'Milieu', 'central midfielder': 'Milieu central', 'defensive midfielder': 'Milieu défensif', 'attacking midfielder': 'Milieu offensif', 'wing half': 'Milieu', 'left midfielder': 'Milieu', 'right midfielder': 'Milieu', forward: 'Attaquant', 'centre-forward': 'Avant-centre', striker: 'Avant-centre', 'second striker': 'Second attaquant', winger: 'Ailier', 'right winger': 'Ailier', 'left winger': 'Ailier', 'inside forward': 'Attaquant' };
const CTZ = { 'Kingdom of the Netherlands': 'Netherlands', 'Federal Republic of Germany': 'Germany', 'West Germany': 'Germany', 'East Germany': 'Germany', Czechoslovakia: 'Czech Republic', 'Soviet Union': 'Russia', Yugoslavia: 'Serbia', 'Kingdom of Denmark': 'Denmark', 'Socialist Federal Republic of Yugoslavia': 'Serbia', 'United Kingdom': 'England', 'Republic of Ireland': 'Ireland', "People's Republic of China": 'China', 'Ivory Coast': "Côte d'Ivoire", 'Democratic Republic of the Congo': 'DR Congo', 'Republic of the Congo': 'Congo' };
const natFr = c => fr(CTZ[c] || c);
const qid = u => u.split('/').pop();
const commons = u => u.replace(/^http:/, 'https:') + (u.includes('?') ? '&' : '?') + 'width=200';
const clean = s => (s || '').replace(/^(Football Club|FC|AFC|AC|AS|SS|SSC|US|RC|RCD|CA) /, '').replace(/ (FC|CF|AFC|SC)$/, '');
const WD = 'SELECT ?p ?en ?fr ?sl ?ctz ?dob ?pos WHERE { ?p wdt:P106 wd:Q937857; wdt:P413 ?po; wikibase:sitelinks ?sl. FILTER(?sl>=SLMIN && ?sl<SLMAX) ?p wdt:P569 ?dob. FILTER(YEAR(?dob)<=1990) ?p wdt:P27 ?c. SERVICE wikibase:label { bd:serviceParam wikibase:language "en". ?po rdfs:label ?pos. ?p rdfs:label ?en. ?c rdfs:label ?ctz } OPTIONAL{?p rdfs:label ?fr FILTER(LANG(?fr)="fr")} } LIMIT 3000';

export async function run() {
  console.log('Football : joueurs (actifs, retraités, entraîneurs)');
  const [players, clubs] = await Promise.all([load('players'), load('clubs')]);
  const out = [];
  const seen = new Set();

  // 1. Actifs : Transfermarkt, tous championnats connus, par valeur marchande
  const act = players.filter(p => +p.last_season >= 2025 && p.current_club_id && +p.market_value_in_eur > 0 && LEAGUE[p.current_club_domestic_competition_id] && fr(p.country_of_citizenship) && (SUB[p.sub_position] || POSMAIN[p.position]) && p.date_of_birth)
    .sort((a, b) => (+b.highest_market_value_in_eur || 0) + +b.market_value_in_eur - ((+a.highest_market_value_in_eur || 0) + +a.market_value_in_eur)).slice(0, 4500);
  const actives = act.map(p => ({ k: norm(p.name), n: p.name, aliases: [], img: p.image_url || undefined, rank: (+p.highest_market_value_in_eur || 0) + +p.market_value_in_eur, st: 'Joueur actif', nat: fr(p.country_of_citizenship), pos: SUB[p.sub_position] || POSMAIN[p.position], birth: +p.date_of_birth.slice(0, 4), club: clean(p.current_club_name), champ: LEAGUE[p.current_club_domestic_competition_id] }));
  for (const a of actives) seen.add(a.k);

  // Transferts récents : le champ « club actuel » du jeu de données peut avoir une saison de retard ; le dernier transfert daté fait foi.
  const today = new Date().toISOString().slice(0, 10), since = today.slice(0, 4) + '-06-01';
  const last = new Map();
  for (const t of await load('transfers')) if (t.transfer_date >= since && t.transfer_date <= today && (!last.has(t.player_id) || last.get(t.player_id).transfer_date < t.transfer_date)) last.set(t.player_id, t);
  const clubBy = new Map(clubs.map(c => [c.club_id, c]));
  const manual = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'manual', 'transferts.json'), 'utf8')); // nom -> [club, championnat]
  act.forEach((p, i) => {
    const t = last.get(p.player_id), a = actives[i];
    if (t) {
      const c = clubBy.get(t.to_club_id);
      if (/^(Without Club|Retired|Career break|Unknown)$/i.test(t.to_club_name)) Object.assign(a, { club: 'Sans club', champ: 'Aucun' });
      else Object.assign(a, { club: clean(c?.name || t.to_club_name), champ: LEAGUE[c?.domestic_competition_id] || 'Autre' });
    }
    if (manual[p.name]) [a.club, a.champ] = manual[p.name];
  });

  // 2. Retraités : Wikidata par tranches de notoriété (nombre de pages Wikipédia)
  const wd = new Map();
  for (const [mn, mx] of [[60, 9999], [45, 60], [38, 45], [32, 38], [28, 32], [24, 28]]) {
    const rows = await sparql(WD.replace('SLMIN', mn).replace('SLMAX', mx));
    console.log(`  Wikidata ${mn}-${mx} : ${rows.length} lignes`);
    for (const r of rows) { const k = qid(r.p); const nat = natFr(r.ctz), pos = WPOS[r.pos]; if (!nat || !pos || wd.has(k)) continue; wd.set(k, { q: k, k: norm(r.en), n: r.fr || r.en, en: r.en, sl: +r.sl, nat, pos, birth: +r.dob.slice(0, 4) }); }
  }
  const retired = [...wd.values()].filter(x => !seen.has(x.k)).sort((a, b) => b.sl - a.sl).slice(0, 4500).map(x => ({ ...x, aliases: x.en !== x.n ? [x.en] : [], rank: x.sl, st: 'Retraité', club: 'Aucun', champ: 'Aucun' }));
  const ids = retired.map(x => x.q); const pics = new Map();
  for (let i = 0; i < ids.length; i += 150) for (const r of await sparql('SELECT ?p ?pic WHERE { VALUES ?p { ' + ids.slice(i, i + 150).map(q => 'wd:' + q).join(' ') + ' } ?p wdt:P18 ?pic }')) pics.set(qid(r.p), commons(r.pic));
  for (const x of retired) x.img = pics.get(x.q);

  // 3. Entraîneurs : club actuel (Transfermarkt) × Wikidata ; un ancien joueur déjà listé passe au statut « Entraîneur »
  const LG = LEAGUE;
  const cur = clubs.filter(c => c.coach_name && +c.last_season >= 2025 && LG[c.domestic_competition_id]);
  const names = [...new Set(cur.map(c => c.coach_name))];
  const cr = [];
  for (let i = 0; i < names.length; i += 20) {
    const vals = names.slice(i, i + 20).map(n => '"' + n.replace(/"/g, '') + '"@en').join(' ');
    cr.push(...await sparql('SELECT ?p ?en ?fr ?sl ?ctz ?dob ?pos ?pic WHERE { VALUES ?en { ' + vals + ' } ?p rdfs:label ?en; wdt:P106 wd:Q628099; wikibase:sitelinks ?sl; wdt:P569 ?dob; wdt:P27 ?c. ?c rdfs:label ?ctz FILTER(LANG(?ctz)="en") OPTIONAL{?p rdfs:label ?fr FILTER(LANG(?fr)="fr")} OPTIONAL{ ?p wdt:P413 ?po. ?po rdfs:label ?pos FILTER(LANG(?pos)="en") } OPTIONAL{?p wdt:P18 ?pic} }'));
  }
  const cw = new Map(); for (const r of cr) { const k = norm(r.en); if (!cw.has(k)) cw.set(k, r); }
  const byKey = new Map([...retired, ...actives].map(x => [x.k, x]));
  const coaches = [];
  for (const c of cur) {
    const k = norm(c.coach_name), r = cw.get(k); if (!r) continue;
    const club = clean(c.name), champ = LG[c.domestic_competition_id];
    const ex = byKey.get(k);
    if (ex) { Object.assign(ex, { st: 'Entraîneur', club, champ }); ex.rank = Math.max(ex.rank, 0); continue; }
    if (coaches.some(x => x.k === k)) continue;
    const nat = natFr(r.ctz); if (!nat) continue;
    coaches.push({ k, n: r.fr || r.en, aliases: [r.en, c.coach_name].filter(a => a !== (r.fr || r.en)), img: r.pic ? commons(r.pic) : undefined, rank: +r.sl, st: 'Entraîneur', nat, pos: WPOS[r.pos] || 'Inconnu', birth: +r.dob.slice(0, 4), club, champ });
  }

  // popularité : classement relatif DANS chaque groupe (les mesures diffèrent : valeur marchande / pages Wikipédia)
  const groups = [actives, retired.filter(x => x.st === 'Retraité'), [...retired.filter(x => x.st === 'Entraîneur'), ...actives.filter(x => x.st === 'Entraîneur'), ...coaches]];
  const pset = new Map();
  for (const g of groups) { const pop = popFromScores(g, x => x.rank); g.forEach((x, i) => pset.set(x, pop[i])); }
  const all = [...actives, ...retired, ...coaches].filter(x => x.pos && x.pos !== 'Inconnu');
  const E = all.map(x => ({ n: x.n, aliases: x.aliases, img: x.img, pop: pset.get(x) ?? 0.3, v: [x.st, x.nat, x.pos, x.birth, BDO[x.k] ?? BDO[norm(x.aliases?.[0] || '')] ?? 0, x.club, x.champ] }));
  const nat = [...new Set(E.map(x => x.v[1]))];
  writeCategory('foot', 'joueurs', {
    label: 'Joueurs',
    cols: [
      { key: 'statut', label: 'Statut', type: 'eq' },
      { key: 'nat', label: 'Nationalité', type: 'eq', groups: Object.fromEntries(nat.map(n => [n, contOf(n)]).filter(([, g]) => g)) },
      { key: 'poste', label: 'Poste', type: 'eq', groups: FAM },
      { key: 'naiss', label: 'Naissance', type: 'num' },
      { key: 'bdo', label: "Ballons d'Or", type: 'num' },
      { key: 'club', label: 'Club actuel', type: 'eq', groups: Object.fromEntries(E.filter(x => x.v[5] !== 'Aucun').map(x => [x.v[5], x.v[6]])) },
      { key: 'champ', label: 'Championnat', type: 'eq' },
    ],
    note: "Joueurs actifs (classés par valeur marchande), retraités (nés avant 1991, classés par notoriété sur Wikipédia) et entraîneurs actuels des grands championnats (un ancien joueur devenu entraîneur est classé « Entraîneur », son poste est celui de sa carrière). Club actuel : « Aucun » pour les retraités. Orange : même continent, même famille de poste, même championnat. Clubs au 6 juillet 2026 (dernier état du jeu de données).",
    sources: [{ name: 'Transfermarkt datasets (dcaribou, CC0)', url: 'https://github.com/dcaribou/transfermarkt-datasets', note: 'Gel du jeu de données : 6 juillet 2026.' }, { name: 'Wikidata (CC0)', url: 'https://www.wikidata.org' }, { name: "Ballons d'Or : saisie manuelle", url: '' }], entries: E,
  });
  const c = k => E.filter(x => x.v[0] === k).length;
  console.log(`  actifs ${c('Joueur actif')}, retraités ${c('Retraité')}, entraîneurs ${c('Entraîneur')}`);
}
if (process.argv[1].endsWith('football_all.mjs')) await run();
