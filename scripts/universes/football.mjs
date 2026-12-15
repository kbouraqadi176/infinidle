// Football : Transfermarkt datasets (CSV, licence CC0) -> joueurs actuels, clubs, entraîneurs.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { download, parseCSV, writeCategory, popFromScores, contOf } from '../lib/common.mjs';
import { fr } from '../lib/countries.mjs';
const R2 = 'https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data/';
const load = async f => parseCSV(zlib.gunzipSync(fs.readFileSync(await download(R2 + f + '.csv.gz', f + '.csv.gz'))).toString('utf8'));
const LEAGUE = { GB1: 'Premier League', ES1: 'LaLiga', IT1: 'Serie A', L1: 'Bundesliga', FR1: 'Ligue 1', PO1: 'Liga Portugal', NL1: 'Eredivisie', TR1: 'Süper Lig', BE1: 'Pro League', SA1: 'Saudi Pro League', MLS1: 'MLS', RU1: 'Premier-Liga russe', GR1: 'Super League grecque', SC1: 'Premiership écossaise', DK1: 'Superliga danoise', UKR1: 'Première ligue ukrainienne', TS1: 'Liga tchèque', A1: 'Bundesliga autrichienne', C1: 'Super League suisse', BRA1: 'Brasileirão', AR1N: 'Liga argentine', JAP1: 'J1 League', GB2: 'Championship', ES2: 'Segunda División', IT2: 'Serie B', L2: 'Bundesliga 2', FR2: 'Ligue 2' };
const POS = { Attack: 'Attaquant', Midfield: 'Milieu', Defender: 'Défenseur', Goalkeeper: 'Gardien' };
const SUB = { 'Centre-Forward': 'Avant-centre', 'Second Striker': 'Second attaquant', 'Left Winger': 'Ailier gauche', 'Right Winger': 'Ailier droit', 'Attacking Midfield': 'Milieu offensif', 'Central Midfield': 'Milieu central', 'Defensive Midfield': 'Milieu défensif', 'Left Midfield': 'Milieu gauche', 'Right Midfield': 'Milieu droit', 'Centre-Back': 'Défenseur central', 'Left-Back': 'Latéral gauche', 'Right-Back': 'Latéral droit', Goalkeeper: 'Gardien' };
const FOOT = { right: 'Droit', left: 'Gauche', both: 'Les deux' };
const MIN_PLAYERS = 1500;

export async function run() {
  console.log('Football');
  const [players, clubs] = await Promise.all([load('players'), load('clubs')]);
  const clubBy = Object.fromEntries(clubs.map(c => [c.club_id, c]));
  const cand = players.filter(p => +p.last_season >= 2025 && p.current_club_id && +p.market_value_in_eur > 0 && fr(p.country_of_citizenship) && LEAGUE[p.current_club_domestic_competition_id] && p.foot && SUB[p.sub_position] && p.date_of_birth)
    .sort((a, b) => b.market_value_in_eur - a.market_value_in_eur).slice(0, MIN_PLAYERS);
  const E = cand.map(p => ({
    n: p.name, aliases: [], img: p.image_url || undefined, mv: +p.market_value_in_eur, hi: +p.highest_market_value_in_eur || 0,
    v: [fr(p.country_of_citizenship), SUB[p.sub_position], p.current_club_name.replace(/^(Football Club|FC|AFC|AC|AS|SS|SSC|US|RC|RCD|CA) /, '').replace(/ (FC|CF|AFC|SC)$/, ''), LEAGUE[p.current_club_domestic_competition_id], FOOT[p.foot] || 'Inconnu', +p.date_of_birth.slice(0, 4), Math.round(p.market_value_in_eur / 1e5) / 10],
  }));
  // popularité : valeur marchande maximale et actuelle (proxy du renom) ; le nombre de matchs n'est pas utilisé (fichier appearances très lourd)
  const pop = popFromScores(E, x => x.hi + x.mv); E.forEach((x, i) => { x.pop = pop[i]; delete x.mv; delete x.hi; });
  const leagues = [...new Set(E.map(x => x.v[3]))];
  const nat = [...new Set(E.map(x => x.v[0]))];
  writeCategory('foot', 'joueurs', {
    label: 'Joueurs actuels',
    cols: [{ key: 'nat', label: 'Nationalité', type: 'eq', groups: Object.fromEntries(nat.map(n => [n, contOf(n)]).filter(([, g]) => g)) },
      { key: 'poste', label: 'Poste', type: 'eq', groups: { 'Avant-centre': 'Attaquant', 'Second attaquant': 'Attaquant', 'Ailier gauche': 'Attaquant', 'Ailier droit': 'Attaquant', 'Milieu offensif': 'Milieu', 'Milieu central': 'Milieu', 'Milieu défensif': 'Milieu', 'Milieu gauche': 'Milieu', 'Milieu droit': 'Milieu', 'Défenseur central': 'Défenseur', 'Latéral gauche': 'Défenseur', 'Latéral droit': 'Défenseur', Gardien: 'Gardien' } },
      { key: 'club', label: 'Club', type: 'eq', groups: Object.fromEntries(E.map(x => [x.v[2], x.v[3]])) },
      { key: 'champ', label: 'Championnat', type: 'eq' }, { key: 'pied', label: 'Pied fort', type: 'eq' }, { key: 'naiss', label: 'Naissance', type: 'num' }, { key: 'valeur', label: 'Valeur', type: 'num', fmt: 'meur' }],
    note: 'Orange : même continent, même famille de poste, même championnat pour le club. Valeur en M€ (au 6 juillet 2026, dernier état du jeu de données).',
    sources: [{ name: 'Transfermarkt datasets (dcaribou, CC0)', url: 'https://github.com/dcaribou/transfermarkt-datasets', note: 'Gel du jeu de données : 6 juillet 2026 (le projet source ne se met plus à jour).' }], entries: E,
  });

  // Clubs : championnats principaux
  const sumMV = {}; for (const p of players) if (+p.last_season >= 2025 && p.current_club_id) sumMV[p.current_club_id] = (sumMV[p.current_club_id] || 0) + (+p.market_value_in_eur || 0);
  const C = clubs.filter(c => LEAGUE[c.domestic_competition_id] && +c.last_season >= 2025 && +c.stadium_seats > 0 && c.squad_size)
    .map(c => ({ n: c.name.replace(/^(Football Club|FC|AFC|AC|AS|SS|SSC|US|RC|RCD|CA) /, '').replace(/ (FC|CF|AFC|SC)$/, ''), aliases: [c.name], ov: sumMV[c.club_id] || 0,
      v: [LEAGUE[c.domestic_competition_id], +c.stadium_seats, +c.average_age || 0, +c.squad_size, +c.foreigners_percentage ? Math.round(+c.foreigners_percentage) : 0] }));
  const cp = popFromScores(C, x => x.ov); C.forEach((x, i) => { x.pop = cp[i]; delete x.ov; });
  writeCategory('foot', 'clubs', {
    label: 'Clubs',
    cols: [{ key: 'champ', label: 'Championnat', type: 'eq' }, { key: 'stade', label: 'Places du stade', type: 'num' }, { key: 'age', label: 'Âge moyen', type: 'num' }, { key: 'effectif', label: 'Effectif', type: 'num' }, { key: 'etr', label: '% d\'étrangers', type: 'num' }],
    sources: [{ name: 'Transfermarkt datasets (dcaribou, CC0)', url: 'https://github.com/dcaribou/transfermarkt-datasets' }], entries: C,
  });
}
if (process.argv[1].endsWith('football.mjs')) await run();
