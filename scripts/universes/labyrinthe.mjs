// Le Labyrinthe (Maze Runner) : saisie manuelle (films) + images du wiki Fandom.
import { buildCast } from '../lib/cast.mjs';

const B = 'Blocards', A = 'WICKED (ANGE)', R_ = 'Résistance / alliés', Z = 'Survivants de la Terre brûlée';
// [nom, alias, w, groupe, sexe, acteur, statut, films (nombre de films où il apparaît)]
const ROLE = { Thomas: 'Coureur', Newt: "Second d'Alby", Minho: 'Chef des Coureurs', Teresa: 'Dernière arrivante', Gally: 'Bâtisseur', Alby: 'Chef de la Clairière', Chuck: 'Jeune Blocard', Frypan: 'Cuisinier', Brenda: 'Contrebandière', Jorge: 'Contrebandier', 'Ava Paige': 'Directrice de WICKED', Janson: 'Agent de WICKED', Vince: 'Chef de la Résistance', Sonya: 'Résistante', 'Aris Jones': 'Sujet du Groupe B' };
const R = [
  ['Thomas', '', 'Thomas (Maze Runner)', B, 'Homme', 'Dylan O\'Brien', 'Vivant', 3], ['Newt', '', 'Newt', B, 'Homme', 'Thomas Brodie-Sangster', 'Mort', 3], ['Minho', '', 'Minho', B, 'Homme', 'Ki Hong Lee', 'Vivant', 3], ['Teresa', 'Teresa Agnes', 'Teresa Agnes', B, 'Femme', 'Kaya Scodelario', 'Mort', 3],
  ['Gally', '', 'Gally', B, 'Homme', 'Will Poulter', 'Mort', 1], ['Alby', '', 'Alby', B, 'Homme', 'Aml Ameen', 'Mort', 1], ['Chuck', '', 'Chuck', B, 'Homme', 'Blake Cooper', 'Mort', 1], ['Frypan', 'Fry-Pan', 'Frypan', B, 'Homme', 'Dexter Darden', 'Vivant', 3],
  ['Brenda', '', 'Brenda', Z, 'Femme', 'Rosa Salazar', 'Vivant', 2], ['Jorge', '', 'Jorge', Z, 'Homme', 'Giancarlo Esposito', 'Vivant', 2], ['Ava Paige', 'Dr Paige;Docteur Paige', 'Ava Paige', A, 'Femme', 'Patricia Clarkson', 'Mort', 3], ['Janson', 'Rat Man;L\'Homme-Rat', 'Janson', A, 'Homme', 'Aidan Gillen', 'Mort', 2],
  ['Vince', '', 'Vince', R_, 'Homme', 'Barry Pepper', 'Vivant', 1], ['Sonya', '', 'Sonya', R_, 'Femme', 'Katherine McNamara', 'Vivant', 2], ['Aris Jones', 'Aris', 'Aris Jones', Z, 'Homme', 'Jacob Lofland', 'Mort', 2],
].map(([n, al, w, g, s, act, st, f]) => ({ n, w, al: al ? al.split(';') : [], v: [g, s, act, ROLE[n] || 'Autre', f] }));

export async function run() {
  console.log('Le Labyrinthe');
  await buildCast({
    universe: 'labyrinthe', id: 'perso', label: 'Personnages', host: 'maze-runner.fandom.com', hint: 'Maze Runner',
    rows: R,
    cols: [{ key: 'groupe', label: 'Groupe', type: 'eq' }, { key: 'sexe', label: 'Sexe', type: 'eq' }, { key: 'acteur', label: 'Acteur (films)', type: 'eq' }, { key: 'role', label: 'Rôle', type: 'eq' }, { key: 'films', label: 'Films', type: 'num' }],
    note: 'Saisie manuelle, d\'après la trilogie de films (petite distribution, 15 personnages).',
    sources: [{ name: 'Saisie manuelle', url: '' }, { name: 'Images : Maze Runner Wiki (Fandom, CC BY-SA)', url: 'https://maze-runner.fandom.com', licence: 'CC BY-SA' }],
  });
}
if (process.argv[1].endsWith('labyrinthe.mjs')) await run();
