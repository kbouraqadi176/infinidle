// Super-héros (Marvel, DC et quelques autres) : superhero-api (akabab, données statiques) + liste de personnages célèbres pour la popularité.
import { get, writeCategory, popFromScores, norm } from '../lib/common.mjs';

const FAMOUS = ['Spider-Man', 'Batman', 'Superman', 'Iron Man', 'Captain America', 'Thor', 'Hulk', 'Wonder Woman', 'Joker', 'Deadpool', 'Wolverine', 'Black Widow', 'Flash', 'Aquaman', 'Thanos', 'Loki', 'Black Panther', 'Doctor Strange', 'Harley Quinn', 'Green Lantern', 'Hawkeye', 'Captain Marvel', 'Ant-Man', 'Scarlet Witch', 'Vision', 'Groot', 'Rocket Raccoon', 'Star-Lord', 'Gamora', 'Venom', 'Green Goblin', 'Catwoman', 'Robin', 'Nightwing', 'Batgirl', 'Supergirl', 'Shazam', 'Cyborg', 'Lex Luthor', 'Darkseid', 'Magneto', 'Professor X', 'Cyclops', 'Storm', 'Rogue', 'Jean Grey', 'Beast', 'Mystique', 'Daredevil', 'Punisher', 'Ghost Rider', 'Silver Surfer', 'Nick Fury', 'Galactus', 'Doctor Doom', 'Hellboy', 'Spawn', 'Bane', 'Penguin', 'Riddler', 'Two-Face', 'Poison Ivy', 'Raven', 'Starfire', 'Beast Boy', 'Martian Manhunter', 'Green Arrow', 'Black Canary', 'Falcon', 'Winter Soldier', 'Nebula', 'Drax the Destroyer', 'Gambit', 'Nightcrawler', 'Colossus', 'Iceman', 'Juggernaut', 'Sabretooth', 'Apocalypse', 'Red Skull', 'Hela', 'Ultron', 'Carnage', 'Mysterio', 'Vulture', 'Electro', 'Rhino', 'Sandman', 'Doctor Octopus', 'Kingpin', 'Bullseye', 'Elektra', 'Deathstroke', 'Deadshot', 'Mr. Freeze', 'Scarecrow', 'Zatanna', 'Mister Fantastic', 'Invisible Woman', 'Human Torch', 'Thing', 'Mr. Fantastic'];
const FAME = new Map(FAMOUS.map((n, i) => [norm(n), FAMOUS.length - i]));
const PUB = { 'Marvel Comics': 'Marvel', 'DC Comics': 'DC' };
const RACE = { Human: 'Humain', Mutant: 'Mutant', Alien: 'Extraterrestre', God: 'Dieu', Cyborg: 'Cyborg', Android: 'Androïde', Asgardian: 'Asgardien', Kryptonian: 'Kryptonien', Atlantean: 'Atlante', Amazon: 'Amazone', Symbiote: 'Symbiote', Demon: 'Démon', Inhuman: 'Inhumain', 'Human / Altered': 'Humain modifié', 'Human-Kree': 'Humain-Kree', Kree: 'Kree', Skrull: 'Skrull', Eternal: 'Éternel', Vampire: 'Vampire', Robot: 'Robot', Animal: 'Animal', Cosmic: 'Être cosmique' };
const ALIGN = { good: 'Héros', bad: 'Vilain', neutral: 'Neutre' };
const GEN = { Male: 'Homme', Female: 'Femme' };

export async function run() {
  console.log('Super-héros');
  const all = await get('https://akabab.github.io/superhero-api/api/all.json', { delay: 500 });
  const E = [];
  for (const h of all) {
    const pub = PUB[h.biography.publisher] || 'Autre', fame = FAME.get(norm(h.name)) || 0;
    if (pub === 'Autre' && !fame) continue;
    const ps = h.powerstats, nums = ['intelligence', 'strength', 'speed', 'durability', 'combat'].map(k => +ps[k] || 0);
    if (nums.every(x => !x)) continue;
    const cm = +(String(h.appearance.height?.[1] || '').match(/\d+/)?.[0]) || 0;
    const yr = +(String(h.biography.firstAppearance || '').match(/(19|20)\d\d/)?.[0]) || 0;
    const race = h.appearance.race && h.appearance.race !== 'null' ? (RACE[h.appearance.race] || h.appearance.race) : 'Inconnue';
    const al = ALIGN[h.biography.alignment] || 'Neutre';
    const aliases = [h.biography.fullName, ...(h.biography.aliases || [])].filter(a => a && a !== '-' && a.length < 30 && a !== h.name).slice(0, 6);
    E.push({ n: h.name, aliases, img: h.images.md.replace(/^http:/, 'https:'), score: fame * 1000 + (pub !== 'Autre' ? 300 : 0) + nums.reduce((a, b) => a + b, 0) / 2, v: [pub, GEN[h.appearance.gender] || 'Autre', race, al, ...nums, cm, yr] });
  }
  const names = new Set(E.map(x => norm(x.n)));
  E.forEach(x => { x.aliases = x.aliases.filter(a => !names.has(norm(a))); });
  const pop = popFromScores(E, x => x.score); E.forEach((x, i) => { x.pop = pop[i]; delete x.score; });
  writeCategory('heroes', 'perso', {
    label: 'Super-héros',
    cols: [
      { key: 'editeur', label: 'Éditeur', type: 'eq' }, { key: 'sexe', label: 'Sexe', type: 'eq' }, { key: 'race', label: 'Race', type: 'eq' }, { key: 'align', label: 'Camp', type: 'eq' },
      { key: 'int', label: 'Intelligence', type: 'num' }, { key: 'for', label: 'Force', type: 'num' }, { key: 'vit', label: 'Vitesse', type: 'num' }, { key: 'end', label: 'Endurance', type: 'num' }, { key: 'com', label: 'Combat', type: 'num' },
      { key: 'taille', label: 'Taille', type: 'num', fmt: 'cm' }, { key: 'annee', label: '1re apparition', type: 'num', fmt: 'dash0' },
    ],
    note: 'Marvel et DC (plus quelques héros d\'autres éditeurs très connus). Les statistiques (0 à 100) viennent d\'une base communautaire et sont indicatives. La popularité repose sur une liste de personnages célèbres.',
    sources: [{ name: 'Superhero API (akabab)', url: 'https://github.com/akabab/superhero-api', licence: 'MIT' }], entries: E,
  });
}
if (process.argv[1].endsWith('heroes.mjs')) await run();
