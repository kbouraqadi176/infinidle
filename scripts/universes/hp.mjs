// Harry Potter : HP-API (attributs), Wikidata (nom français + nombre de pages Wikipédia = popularité), PotterDB (sortilèges).
import { get, sparql, writeCategory, popFromScores, norm } from '../lib/common.mjs';
const T = {
  gender: { male: 'Homme', female: 'Femme' },
  species: { human: 'Humain', werewolf: 'Loup-garou', 'half-giant': 'Demi-géant', giant: 'Géant', ghost: 'Fantôme', goblin: 'Gobelin', centaur: 'Centaure', 'house-elf': 'Elfe de maison', vampire: 'Vampire', poltergeist: 'Poltergeist', dragon: 'Dragon', 'part-goblin': 'Humain', 'half-veela': 'Part-vélane', 'half-human': 'Demi-humain', 'three-headed dog': 'Chien à trois têtes', cat: 'Chat', owl: 'Chouette', Acromantula: 'Acromentule', acromantula: 'Acromentule', hippogriff: 'Hippogriffe', 'half-vampire': 'Demi-vampire', merperson: 'Êtres de l\'eau', troll: 'Troll', phoenix: 'Phénix', snake: 'Serpent', toad: 'Crapaud' },
  anc: { 'pure-blood': 'Sang-pur', 'half-blood': 'Sang-mêlé', muggleborn: 'Né-moldu', 'muggle-born': 'Né-moldu', muggle: 'Moldu', squib: 'Cracmol', 'quarter-veela': 'Sang-mêlé', 'half-veela': 'Sang-mêlé', 'pure-blood or half-blood': 'Sang-pur', 'half-human': 'Sang-mêlé' },
  house: { Gryffindor: 'Gryffondor', Slytherin: 'Serpentard', Ravenclaw: 'Serdaigle', Hufflepuff: 'Poufsouffle' },
  spell: { Charm: 'Sortilège', Charms: 'Sortilège', Curse: 'Maléfice', Hex: 'Maléfice', Jinx: 'Sort de Mauvais Œil', Spell: 'Sort', 'Dark Charm': 'Magie noire', Transfiguration: 'Métamorphose', Conjuration: 'Conjuration', 'Healing Spell': 'Soin', 'Counter-spell': 'Contre-sort', 'Counter-jinx': 'Contre-sort', Vanishment: 'Disparition', 'Dark Arts': 'Magie noire', Enchantment: 'Enchantement', Untransfiguration: 'Métamorphose', Curses: 'Maléfice' },
  light: { Blue: 'Bleue', Red: 'Rouge', Green: 'Verte', Yellow: 'Jaune', White: 'Blanche', Purple: 'Violette', Orange: 'Orange', Pink: 'Rose', Silver: 'Argentée', Gold: 'Dorée', Scarlet: 'Rouge', 'Bright Blue': 'Bleue', 'Bright blue': 'Bleue', Black: 'Noire', Violet: 'Violette', 'Dark red': 'Rouge', 'Pale blue': 'Bleue', 'Light blue': 'Bleue', Turquoise: 'Bleue', 'Icy blue': 'Bleue', Magenta: 'Rose' },
};
const tr = (m, k, d = 'Inconnu') => (k && (m[k] || m[String(k).toLowerCase()])) || d;

export async function run() {
  console.log('Harry Potter');
  const chars = await get('https://hp-api.onrender.com/api/characters');
  const wd = await sparql('SELECT ?en ?fr ?sl WHERE { ?c wdt:P1441 wd:Q8337. ?c rdfs:label ?en FILTER(LANG(?en)="en") OPTIONAL{?c rdfs:label ?fr FILTER(LANG(?fr)="fr")} ?c wikibase:sitelinks ?sl }');
  const byEn = new Map(); for (const r of wd) { const k = norm(r.en); if (!byEn.has(k) || +r.sl > byEn.get(k).sl) byEn.set(k, { fr: r.fr, sl: +r.sl }); }
  // images : PotterDB (toutes les fiches de personnages, indexées par nom anglais)
  const pimg = new Map();
  for (let p = 1; p <= 60; p++) { const q = await get(`https://api.potterdb.com/v1/characters?page[size]=100&page[number]=${p}`).catch(() => null); if (!q) break; for (const d of q.data) if (d.attributes.image) pimg.set(norm(d.attributes.name), d.attributes.image); if (!q.meta?.pagination?.next) break; }
  const list = [];
  for (const c of chars) {
    const w = byEn.get(norm(c.name)) || (c.alternate_names || []).map(a => byEn.get(norm(a))).find(Boolean);
    const house = tr(T.house, c.house), anc = tr(T.anc, c.ancestry), sp = tr(T.species, c.species, c.species ? 'Autre' : 'Humain');
    const known = [house, anc].filter(x => x !== 'Inconnu').length + (sp !== 'Humain' ? 1 : 0);
    if (!c.gender || (known < 1 && !c.hogwartsStaff && !c.hogwartsStudent)) continue; // trop pauvre en attributs
    const nameFr = w?.fr || c.name;
    const staff = c.hogwartsStaff ? 'Professeur' : c.hogwartsStudent ? 'Élève' : 'Aucun';
    list.push({ n: nameFr, aliases: [c.name, ...(c.alternate_names || [])], img: c.image || pimg.get(norm(c.name)) || undefined, v: [tr(T.gender, c.gender), house, anc, sp, staff], sl: w?.sl || 0 });
  }
  // dédoublonne les noms FR identiques
  const seen = new Map(); const uniq = []; for (const x of list.sort((a, b) => b.sl - a.sl)) { if (seen.has(x.n)) continue; seen.set(x.n, 1); uniq.push(x); }
  const pop = popFromScores(uniq, x => x.sl); uniq.forEach((x, i) => { x.pop = pop[i]; delete x.sl; });
  writeCategory('hp', 'perso', {
    label: 'Personnages',
    cols: [{ key: 'genre', label: 'Genre', type: 'eq' }, { key: 'maison', label: 'Maison', type: 'eq' }, { key: 'sang', label: 'Ascendance', type: 'eq' }, { key: 'espece', label: 'Espèce', type: 'eq' }, { key: 'poudlard', label: 'Poudlard', type: 'eq' }],
    note: 'Seuls les personnages dont au moins une donnée (maison, ascendance, espèce) est connue sont retenus.',
    sources: [{ name: 'HP-API', url: 'https://hp-api.onrender.com' }, { name: 'Wikidata (CC0)', url: 'https://www.wikidata.org' }], entries: uniq,
  });

  const spells = [];
  for (let p = 1; p <= 5; p++) spells.push(...(await get(`https://api.potterdb.com/v1/spells?page[size]=100&page[number]=${p}`)).data.map(d => d.attributes));
  const S0 = 0; const S = spells.filter(s => s.incantation && s.category && T.spell[s.category]).map(s => ({
    n: s.incantation.replace(/\s*\(.*\)/, '').trim(), aliases: [s.name],
    v: [T.spell[s.category], tr(T.light, s.light, 'Inconnue'), s.hand ? 'Oui' : 'Non', Math.min(4, s.incantation.replace(/\s*\(.*\)/, '').trim().split(/\s+/).length)],
    len: s.name.length,
  }));
  const su = new Map(); for (const x of S) if (!su.has(x.n)) su.set(x.n, x);
  const SU = [...su.values()]; const sp2 = popFromScores(SU, x => -x.len); SU.forEach((x, i) => { x.pop = sp2[i]; delete x.len; });
  writeCategory('hp', 'sorts', {
    label: 'Sortilèges',
    cols: [{ key: 'type', label: 'Type', type: 'eq' }, { key: 'lumiere', label: 'Lumière', type: 'eq' }, { key: 'main', label: 'Geste de la main', type: 'eq' }, { key: 'mots', label: 'Nombre de mots', type: 'num' }],
    note: 'Le nom du sortilège est son incantation.', sources: [{ name: 'PotterDB', url: 'https://potterdb.com' }], entries: SU,
  });
}
if (process.argv[1].endsWith('hp.mjs')) await run();
