// Fairy Tail : AniList (liste, genre, favoris, image) + Fairy Tail Wiki (Fandom, CC BY-SA) pour les attributs.
import { anilistCharacters, fandomInfobox, writeCategory, popFromScores } from '../lib/common.mjs';
const HOST = 'fairytail.fandom.com';
const clean = (s, label) => (s || '').replace(new RegExp('^' + label + '\\s*', 'i'), '').trim();
const HAIR = { Pink: 'Rose', Blond: 'Blond', Blonde: 'Blond', Black: 'Noir', White: 'Blanc', Blue: 'Bleu', Brown: 'Brun', Red: 'Rouge', Scarlet: 'Rouge', Green: 'Vert', Purple: 'Violet', Gray: 'Gris', Grey: 'Gris', Orange: 'Orange', Silver: 'Argent', Navy: 'Bleu', Bald: 'Chauve', Lavender: 'Lavande', Violet: 'Violet', Yellow: 'Jaune', Turquoise: 'Turquoise', Teal: 'Turquoise' };
const GUILD = [[/Fairy Tail/i, 'Fairy Tail'], [/Sabertooth/i, 'Sabertooth'], [/Blue Pegasus/i, 'Blue Pegasus'], [/Lamia Scale/i, 'Lamia Scale'], [/Mermaid Heel/i, 'Mermaid Heel'], [/Quatro Cerberus/i, 'Quatro Cerberus'], [/Cait Shelter/i, 'Cait Shelter'], [/Crime Sorci/i, 'Crime Sorcière'], [/Phantom Lord/i, 'Phantom Lord'], [/Raven Tail/i, 'Raven Tail'], [/Grimoire Heart/i, 'Grimoire Heart'], [/Tartaros/i, 'Tartaros'], [/Oración Seis|Oracion Seis/i, 'Oración Seis'], [/Spriggan|Alvarez|Ishgar/i, "Empire d'Alvarez"], [/Magic Council|Rune Knights|Council/i, 'Conseil de la Magie'], [/Eclipse|Celestial|Spirit/i, 'Monde des Esprits'], [/Edolas|Royal/i, 'Edolas'], [/Avatar/i, 'Avatar'], [/Dragon/i, 'Dragons'], [/Fairy Hills|Heartfilia/i, 'Fairy Tail']];
const guildOf = a => { const cur = a.split(/\s;\s/)[0]; return (GUILD.find(([re]) => re.test(cur)) || [])[1] || 'Autre'; };
const MAGIC = [[/Slayer/i, 'Slayer (Dragon, Dieu, Démon…)'], [/Celestial Spirit|Celestial/i, 'Esprits célestes'], [/Make|Molding/i, 'Magie de création'], [/Requip|Equip|Holder|Take Over/i, 'Armes et transformations'], [/Fire|Flame|Water|Wind|Lightning|Ice|Earth|Sand|Light|Darkness|Shadow|Gravity|Poison|Sky/i, 'Magie élémentaire'], [/Time|Age|Memory|Teleport|Archive|Space/i, 'Magie du temps et de l\'espace'], [/Curse|Black|Dark/i, 'Magie noire']];
const magicOf = m => (MAGIC.find(([re]) => re.test(m || '')) || [])[1] || (m ? 'Autre magie' : 'Aucune magie');
const RACE = [[/Dragon/i, 'Dragon'], [/Exceed/i, 'Exceed'], [/Celestial Spirit|Spirit/i, 'Esprit céleste'], [/Demon|Etherious/i, 'Démon'], [/Human/i, 'Humain'], [/Cat|Animal/i, 'Animal'], [/God/i, 'Dieu'], [/Giant/i, 'Géant'], [/Angel/i, 'Ange']];
const raceOf = r => (RACE.find(([re]) => re.test(r || '')) || [])[1] || 'Autre';

export async function run() {
  console.log('Fairy Tail');
  const ani = [...(await anilistCharacters(30598, 8)), ...(await anilistCharacters(6702, 8))];
  const best = new Map(); for (const a of ani) if (!best.has(a.id) || best.get(a.id).favourites < a.favourites) best.set(a.id, a);
  const top = [...best.values()].sort((a, b) => b.favourites - a.favourites).slice(0, 320);
  const E = [], miss = [];
  for (const a of top) {
    const i = await fandomInfobox(HOST, a.name.full); if (!i?.gender) { miss.push(a.name.full); continue; }
    const g = clean(i.gender, 'Gender'), gender = /^Male/i.test(g) ? 'Homme' : /^Female/i.test(g) ? 'Femme' : null;
    const hairTxt = clean(i.hair, 'Hair Color').toLowerCase(), hair = Object.entries(HAIR).sort((x, y) => y[0].length - x[0].length).find(([k]) => hairTxt.includes(k.toLowerCase()))?.[1] || 'Inconnu';
    const eyeTxt = clean(i.eyes, 'Eye Color').toLowerCase(), eyes = Object.entries(HAIR).sort((x, y) => y[0].length - x[0].length).find(([k]) => eyeTxt.includes(k.toLowerCase()))?.[1] || 'Inconnue';
    const chap = +(clean(i['manga debut'], 'Manga Debut').match(/Chapter (\d+)/i)?.[1] || (i['manga debut'] || '').match(/(\d+)/)?.[1]);
    if (!gender || !chap) continue;
    E.push({ n: a.name.full, aliases: [a.name.native].filter(Boolean), img: a.image?.large, fav: a.favourites, v: [gender, raceOf(clean(i.race, 'Race')), hair, guildOf(clean(i.affiliation, 'Affiliation')), magicOf(clean(i.magic, 'Magic')), eyes, chap] });
  }
  const pop = popFromScores(E, x => x.fav); E.forEach((x, k) => { x.pop = pop[k]; delete x.fav; });
  console.log('  sans page wiki exploitable :', miss.length);
  writeCategory('fairytail', 'perso', {
    label: 'Personnages',
    cols: [{ key: 'genre', label: 'Genre', type: 'eq' }, { key: 'race', label: 'Race', type: 'eq' }, { key: 'cheveux', label: 'Cheveux', type: 'eq' }, { key: 'guilde', label: 'Guilde / camp', type: 'eq' }, { key: 'magie', label: 'Type de magie', type: 'eq' }, { key: 'yeux', label: 'Yeux', type: 'eq' }, { key: 'chap', label: 'Chapitre du manga', type: 'num', fmt: 'chap' }],
    note: 'Guilde = affiliation actuelle ; type de magie = famille de la première magie listée. Regroupements automatiques, donc approximatifs.',
    sources: [{ name: 'AniList (liste, genre, favoris, images)', url: 'https://anilist.co' }, { name: 'Fairy Tail Wiki (CC BY-SA)', url: 'https://fairytail.fandom.com', licence: 'CC BY-SA' }], entries: E,
  });
}
if (process.argv[1].endsWith('fairytail.mjs')) await run();
