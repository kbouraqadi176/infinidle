// Rick et Morty : The Rick and Morty API (gratuite, sans clé). Popularité = nombre d'épisodes.
import { get, writeCategory, popFromScores } from '../lib/common.mjs';

const SP = { Human: 'Humain', Alien: 'Extraterrestre', Humanoid: 'Humanoïde', Robot: 'Robot', Animal: 'Animal', Cronenberg: 'Cronenberg', 'Mythological Creature': 'Créature mythologique', Disease: 'Maladie', Poopybutthole: 'Poopybutthole', unknown: 'Inconnue' };
const GE = { Male: 'Homme', Female: 'Femme', Genderless: 'Sans genre', unknown: 'Inconnu' };
const ST = { Alive: 'Vivant', Dead: 'Mort', unknown: 'Inconnu' };
const place = s => !s || s === 'unknown' ? 'Inconnue' : s.replace(/\s*\(.*\)$/, m => /Replacement|C-137|Dimension|Doofus|Cromulon/.test(m) ? m : '').trim();

export async function run() {
  console.log('Rick et Morty');
  const all = []; let url = 'https://rickandmortyapi.com/api/character';
  while (url) { const r = await get(url, { delay: 400 }); all.push(...r.results); url = r.info.next; }
  const E = all.filter(c => c.episode.length >= 2).map(c => ({ n: c.name, aliases: [], img: c.image, eps: c.episode.length, v: [SP[c.species] || c.species, GE[c.gender] || c.gender, place(c.location.name), place(c.origin.name), c.episode.length] }));
  const pop = popFromScores(E, x => x.eps); E.forEach((x, i) => { x.pop = pop[i]; delete x.eps; });
  writeCategory('rickmorty', 'perso', {
    label: 'Personnages',
    cols: [{ key: 'espece', label: 'Espèce', type: 'eq', groups: { Humain: 'Humanoïdes', Humanoïde: 'Humanoïdes' } }, { key: 'genre', label: 'Genre', type: 'eq' }, { key: 'lieu', label: 'Dernière localisation', type: 'eq' }, { key: 'origine', label: 'Origine', type: 'eq' }, { key: 'eps', label: 'Épisodes', type: 'num' }],
    note: 'Seuls les personnages présents dans au moins 2 épisodes sont retenus. Les variantes d\'un même nom sont distinguées par leur première différence.',
    sources: [{ name: 'The Rick and Morty API', url: 'https://rickandmortyapi.com' }], entries: E,
  });
}
if (process.argv[1].endsWith('rickmorty.mjs')) await run();
