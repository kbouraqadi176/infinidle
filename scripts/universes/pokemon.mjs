// Pokémon : CSV du dépôt officiel PokéAPI (données statiques, un seul téléchargement par fichier).
import { get, parseCSV, writeCategory, popFromScores } from '../lib/common.mjs';
const B = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/';
const csv = async f => parseCSV(await get(B + f + '.csv', { json: false, delay: 300 }));

export async function run() {
  console.log('Pokémon');
  const [sp, names, poke, ptypes, tnames, cnames] = await Promise.all(
    ['pokemon_species', 'pokemon_species_names', 'pokemon', 'pokemon_types', 'type_names', 'pokemon_color_names'].map(csv));
  const nm = (rows, key, id, lang) => rows.find(r => r[key] == id && r.local_language_id == lang)?.name;
  const typeFr = Object.fromEntries(tnames.filter(r => r.local_language_id == 5).map(r => [r.type_id, r.name]));
  const colFr = Object.fromEntries(cnames.filter(r => r.local_language_id == 5).map(r => [r.pokemon_color_id, r.name]));
  const nameBy = {}; for (const r of names) (nameBy[r.pokemon_species_id] ||= {})[r.local_language_id] = r.name;
  const byId = Object.fromEntries(sp.map(s => [s.id, s]));
  const defPoke = Object.fromEntries(poke.filter(p => p.is_default == 1).map(p => [p.species_id, p]));
  const typesOf = {}; for (const t of ptypes.sort((a, b) => a.slot - b.slot)) (typesOf[t.pokemon_id] ||= []).push(typeFr[t.type_id]);
  const evolvesFrom = new Set(sp.map(s => s.evolves_from_species_id).filter(Boolean));
  const stage = id => { let d = 1, s = byId[id]; while (s.evolves_from_species_id) { d++; s = byId[s.evolves_from_species_id]; } return d; };
  const list = sp.filter(s => +s.id <= 1100 && defPoke[s.id] && nameBy[s.id]?.[5]).map(s => {
    const p = defPoke[s.id], n = nameBy[s.id];
    const statut = s.is_legendary == 1 ? 'Légendaire' : s.is_mythical == 1 ? 'Fabuleux' : s.is_baby == 1 ? 'Bébé' : 'Normal';
    return {
      n: n[5], aliases: [n[9], n[2], n[1]].filter(Boolean), dex: +s.id,
      v: [typesOf[p.id] || ['Inconnu'], +s.generation_id, stage(s.id), statut, colFr[s.color_id] || 'Inconnu', +(p.height / 10).toFixed(1), +(p.weight / 10).toFixed(1)],
      legend: statut !== 'Normal' && statut !== 'Bébé',
    };
  });
  // Popularité : ordre du Pokédex (génération 1 = les plus connus), bonus pour les légendaires/fabuleux et les formes finales de départ.
  const pop = popFromScores(list, x => 1000 - x.dex + (x.legend ? 120 : 0) + (x.dex <= 151 ? 150 : 0));
  list.forEach((x, i) => { x.pop = pop[i]; x.img = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${x.dex}.png`; delete x.dex; delete x.legend; });
  writeCategory('pokemon', 'pokemon', {
    label: 'Pokémon',
    cols: [
      { key: 'types', label: 'Types', type: 'multi' },
      { key: 'gen', label: 'Génération', type: 'num' },
      { key: 'stade', label: "Stade d'évolution", type: 'num' },
      { key: 'statut', label: 'Statut', type: 'eq' },
      { key: 'couleur', label: 'Couleur', type: 'eq' },
      { key: 'taille', label: 'Taille', type: 'num', fmt: 'm' },
      { key: 'poids', label: 'Poids', type: 'num', fmt: 'kg' },
    ],
    note: 'Taille et poids en flèches.',
    imageCredit: 'Illustrations © Nintendo / Game Freak / The Pokémon Company, chargées depuis le dépôt PokéAPI/sprites (non copiées).',
    sources: [{ name: 'PokéAPI (dépôt de données)', url: 'https://github.com/PokeAPI/pokeapi', licence: 'BSD-3-Clause' }],
    entries: list,
  });
}
if (process.argv[1].endsWith('pokemon.mjs')) await run();
