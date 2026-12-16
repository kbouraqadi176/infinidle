// MCU : Wikidata (liste, noms FR, notoriété) + MCU Wiki (Fandom, CC BY-SA) pour les attributs.
import { sparql, fandomInfobox, writeCategory, popFromScores } from '../lib/common.mjs';
const HOST = 'marvelcinematicuniverse.fandom.com';
const YEARS = { 'Iron Man': 2008, 'The Incredible Hulk': 2008, 'Iron Man 2': 2010, Thor: 2011, 'Captain America: The First Avenger': 2011, 'The Avengers': 2012, 'Iron Man 3': 2013, 'Thor: The Dark World': 2013, 'Captain America: The Winter Soldier': 2014, 'Guardians of the Galaxy': 2014, 'Avengers: Age of Ultron': 2015, 'Ant-Man': 2015, 'Captain America: Civil War': 2016, 'Doctor Strange': 2016, 'Guardians of the Galaxy Vol. 2': 2017, 'Spider-Man: Homecoming': 2017, 'Thor: Ragnarok': 2017, 'Black Panther': 2018, 'Avengers: Infinity War': 2018, 'Ant-Man and the Wasp': 2018, 'Captain Marvel': 2019, 'Avengers: Endgame': 2019, 'Spider-Man: Far From Home': 2019, 'Black Widow': 2021, 'Shang-Chi and the Legend of the Ten Rings': 2021, Eternals: 2021, 'Spider-Man: No Way Home': 2021, 'Doctor Strange in the Multiverse of Madness': 2022, 'Thor: Love and Thunder': 2022, 'Black Panther: Wakanda Forever': 2022, 'Ant-Man and the Wasp: Quantumania': 2023, 'Guardians of the Galaxy Vol. 3': 2023, 'The Marvels': 2023, 'Deadpool & Wolverine': 2024, 'Captain America: Brave New World': 2025, 'Thunderbolts*': 2025, 'The Fantastic Four: First Steps': 2025, WandaVision: 2021, 'The Falcon and the Winter Soldier': 2021, Loki: 2021, 'What If...?': 2021, Hawkeye: 2021, 'Moon Knight': 2022, 'Ms. Marvel': 2022, 'She-Hulk: Attorney at Law': 2022, 'Secret Invasion': 2023, Echo: 2024, 'Agatha All Along': 2024, 'Daredevil: Born Again': 2025, "Agents of S.H.I.E.L.D.": 2013, 'Marvel One-Shot': 2011, Daredevil: 2015, 'Jessica Jones': 2015, 'Luke Cage': 2016, 'Iron Fist': 2017, 'The Defenders': 2017, 'The Punisher': 2017, 'Cloak & Dagger': 2018, Runaways: 2017, Inhumans: 2017, 'Agent Carter': 2015, 'Spider-Man: Brand New Day': 2026, 'X-Men': 2026, 'Ironheart': 2025, 'Iron Man 3 ': 2013 };
const SP = { Human: 'Humain', Asgardian: 'Asgardien', Titan: 'Titan', 'Frost Giant': 'Géant des glaces', Kree: 'Kree', Skrull: 'Skrull', Android: 'Androïde', Celestial: 'Céleste', Xandarian: 'Xandarien', Sakaaran: 'Sakaaran', Ravager: 'Ravageur', Eternal: 'Éternel', Inhuman: 'Inhumain', Mutant: 'Mutant', Flora: 'Flora colossus', Ancient: 'Ancien', 'Human/Mutant': 'Mutant' };
const clean = (s, label) => s.replace(new RegExp('^' + label + '\\s*', 'i'), '').trim();
const yearOf = s => { const parts = s.split(/\s;\s/); let best = null; for (const p of parts) { const t = p.replace(/\s*\(.*?\)/g, '').replace(/\s+/g, ' ').trim(); const y = YEARS[t] ?? Object.entries(YEARS).sort((a, b) => b[0].length - a[0].length).find(([k]) => t.startsWith(k))?.[1]; if (y && (!best || y < best)) best = y; } return best; };

export async function run() {
  console.log('MCU');
  const list = await sparql('SELECT ?p ?en ?fr ?sl WHERE { ?p wdt:P1080 wd:Q642878; wikibase:sitelinks ?sl. SERVICE wikibase:label { bd:serviceParam wikibase:language "en". ?p rdfs:label ?en } OPTIONAL{?p rdfs:label ?fr FILTER(LANG(?fr)="fr")} } ORDER BY DESC(?sl) LIMIT 450');
  // personnages de Spider-Man: Brand New Day (2026) pas encore listés par Wikidata : [titre de la page, nom affiché]
  for (const [en, fr] of [['Jean Grey', 'Jean Grey'], ['Lonnie Lincoln', 'Tombstone'], ['Frederick Myers', 'Boomerang'], ['Tarantula', 'Tarantula']]) if (!list.some(r => r.en === en || r.fr === fr)) list.push({ en, fr, sl: 20, neuf: true });
  const out = [], skipped = [];
  for (const r of list) {
    const i = await fandomInfobox(HOST, r.en); if (!i) { skipped.push(r.en); continue; }
    const g = clean(i.gender || '', 'Gender'); const gender = /^Male/.test(g) ? 'Homme' : /^Female/.test(g) ? 'Femme' : /^(Fluid|Genderfluid|Non-binary|Agender)/i.test(g) ? 'Autre' : null;
    const sp = clean(i.species || '', 'Species').split(' ; ')[0].replace(/\s*\(.*\)/, ''); const species = SP[sp] || sp || 'Inconnu';
    const st = clean(i.status || '', 'Status'); const status = /^Dec|^Dead|Killed/i.test(st) ? 'Mort' : /^Alive|^Unknown|Active/i.test(st) ? 'Vivant' : null;
    const aff = clean(i.affiliation || '', 'Affiliation').split(' ; ').filter(a => !/formerly/i.test(a)).map(a => a.replace(/\s*\(.*\)/, '').trim()).filter(Boolean);
    const apps = Object.entries(i).filter(([k]) => /movie|tv|series|show|one-?shot/i.test(k)).map(([, v]) => v.replace(/^(Movies?|TV Series|Series|Appearances?)\s*/i, '')).join(' ; ');
    const year = yearOf(apps), nApps = apps.split(/\s;\s/).filter(Boolean).length;
    if (!year && process.env.DEBUG_YEAR) console.log('  année introuvable :', r.en, '|', apps.slice(0, 80));
    const actor = clean(clean(i.actor || '', 'Actors?'), 'Portrayed by').split(/\s;\s/)[0].replace(/\s*\(.*\)/, '').replace(/\s+/g, ' ').trim() || 'Inconnu';
    if (!gender || !year) continue;
    const wikiName = (i.name || '').replace(/\s*Real Name.*$/, '').trim(); const codenames = (i.alias || '').replace(/^Aliases\s*/i, '').split(/\s;\s|Codenames|Nicknames|Undercover Aliases|In-Universe Media/).map(x => x.trim()).filter(x => x && x.length < 24 && /^[\x20-\x7e]+$/.test(x)).slice(0, 5);
    out.push({ n: r.fr || r.en, // personnages du nouveau film : pas de surnoms, pour ne rien révéler de l'intrigue
      aliases: r.neuf ? [] : [...(r.fr ? [r.en] : []), wikiName, ...codenames].filter(Boolean), img: i._img, sl: +r.sl + nApps, v: [gender, [species], aff.length ? aff.slice(0, 2) : ['Aucune'], actor, year, nApps] });
  }
  const seen = new Set(); const E = out.filter(x => !seen.has(x.n) && seen.add(x.n));
  const pop = popFromScores(E, x => x.sl); E.forEach((x, i) => { x.pop = pop[i]; delete x.sl; });
  console.log('  pages wiki introuvables:', skipped.length);
  writeCategory('mcu', 'perso', {
    label: 'Personnages',
    cols: [{ key: 'genre', label: 'Genre', type: 'eq' }, { key: 'espece', label: 'Espèce', type: 'multi' }, { key: 'aff', label: 'Affiliations', type: 'multi' }, { key: 'acteur', label: 'Acteur / actrice', type: 'eq' }, { key: 'annee', label: '1re apparition', type: 'num' }, { key: 'nb', label: 'Apparitions', type: 'num' }],
    note: 'Apparitions = nombre de films et séries (MCU Wiki).',
    sources: [{ name: 'Wikidata (CC0)', url: 'https://www.wikidata.org' }, { name: 'Marvel Cinematic Universe Wiki (CC BY-SA)', url: 'https://marvelcinematicuniverse.fandom.com' }], entries: E,
  });
}
if (process.argv[1].endsWith('mcu.mjs')) await run();
