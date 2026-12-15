// Malcolm (Malcolm in the Middle) : saisie manuelle + images du wiki Fandom.
import { buildCast } from '../lib/cast.mjs';

const W = 'Famille Wilkerson', E = 'École', T = 'Travail', P = 'Proches';
// [nom, alias, groupe, sexe, âge au début de la série (0 = inconnu), première saison, acteur]
const R = [
  ['Malcolm', 'Malcolm Wilkerson', W, 'Homme', 12, 1, 'Frankie Muniz'], ['Reese', 'Reese Wilkerson', W, 'Homme', 14, 1, 'Justin Berfield'], ['Dewey', 'Dewey Wilkerson', W, 'Homme', 8, 1, 'Erik Per Sullivan'], ['Francis', 'Francis Wilkerson', W, 'Homme', 17, 1, 'Christopher Masterson'],
  ['Hal', 'Hal Wilkerson', W, 'Homme', 40, 1, 'Bryan Cranston'], ['Lois', 'Lois Wilkerson', W, 'Femme', 40, 1, 'Jane Kaczmarek'], ['Stevie Kenarban', 'Stevie', E, 'Homme', 12, 1, 'Craig Lamar Traylor'], ['Craig Feldspar', 'Craig', T, 'Homme', 30, 1, 'David Anthony Higgins'],
  ['Jamie', 'Jamie Wilkerson', W, 'Homme', 0, 3, 'Lukas et Mitchell Rebuck'], ['Piama Tananahaakna', 'Piama', P, 'Femme', 20, 2, 'Emy Coligado'], ['Otto Mannkusser', 'Otto', T, 'Homme', 70, 1, 'Kenneth Mars'], ['Grand-mère Ida', 'Ida;Ida Wilkerson', P, 'Femme', 70, 1, 'Cloris Leachman'],
  ['Commandant Spangler', 'Spangler;Edwin Spangler', E, 'Homme', 50, 1, 'Inconnu'],
].map(([n, al, g, s, age, saison, act]) => ({ n, al: al.split(';'), v: [g, s, age, saison, act] }));

export async function run() {
  console.log('Malcolm');
  await buildCast({
    universe: 'malcolm', id: 'perso', label: 'Personnages', host: 'malcolminthemiddle.fandom.com', hint: 'Malcolm in the Middle',
    rows: R,
    cols: [{ key: 'groupe', label: 'Groupe', type: 'eq' }, { key: 'sexe', label: 'Sexe', type: 'eq' }, { key: 'age', label: 'Âge au début', type: 'num', fmt: 'dash0' }, { key: 'saison', label: '1re saison', type: 'num' }, { key: 'acteur', label: 'Acteur', type: 'eq' }],
    note: 'Saisie manuelle (petite distribution, 13 personnages). Âges approximatifs.',
    sources: [{ name: 'Saisie manuelle', url: '' }, { name: 'Images : Malcolm in the Middle Wiki (Fandom, CC BY-SA)', url: 'https://malcolminthemiddle.fandom.com', licence: 'CC BY-SA' }],
  });
}
if (process.argv[1].endsWith('malcolm.mjs')) await run();
