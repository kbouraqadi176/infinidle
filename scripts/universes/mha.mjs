// My Hero Academia : AniList (liste, genre, favoris) + MHA Wiki (Fandom, CC BY-SA) pour les attributs.
import { anilistCharacters, fandomInfobox, writeCategory, popFromScores } from '../lib/common.mjs';
const HOST = 'myheroacademia.fandom.com';
const aliasesOf = i => (i.alias || '').replace(/^Alias\s*/i, '').split(/\s(?=[A-Z])|\s;\s/).map(x => x.replace(/\s*\(.*?\)/g, '').replace(/^.*?:\s*/, '').trim()).filter(x => x && x.length < 22 && /^[\x20-\x7e]+$/.test(x)).slice(0, 4);
const clean = (s, label) => (s || '').replace(new RegExp('^' + label + '\\s*', 'i'), '').trim();
const HAIR = { Green: 'Vert', Red: 'Rouge', Blond: 'Blond', Blonde: 'Blond', Black: 'Noir', White: 'Blanc', Blue: 'Bleu', Brown: 'Brun', Pink: 'Rose', Purple: 'Violet', Gray: 'Gris', Grey: 'Gris', Orange: 'Orange', Yellow: 'Jaune', Teal: 'Turquoise', 'Light Blue': 'Bleu clair', Bald: 'Chauve', Silver: 'Argent', Lavender: 'Lavande' };
const AFF = [[/U\.?A\.? High/i, 'Lycée U.A.'], [/League of Villains/i, 'Ligue des Vilains'], [/Paranormal Liberation/i, 'Front de Libération Paranormale'], [/Shie Hassaikai/i, 'Shie Hassaikai'], [/Hero Public Safety/i, 'Commission de Sécurité Publique'], [/Meta Liberation/i, 'Armée de Libération Méta'], [/Hero Association|Pro Hero|Agency/i, 'Héros professionnels'], [/Shiketsu/i, 'Lycée Shiketsu'], [/Seiai/i, 'Lycée Seiai'], [/Ketsubutsu/i, 'Lycée Ketsubutsu'], [/Police/i, 'Police'], [/Yakuza|Eight Precepts/i, 'Hassaikai']];
const affFr = a => (AFF.find(([re]) => re.test(a)) || [])[1];
export async function run() {
  console.log('My Hero Academia');
  const ani = [...(await anilistCharacters(85486, 20)), ...(await anilistCharacters(21459, 20))]; // manga puis anime saison 1
  const best = new Map(); for (const a of ani) if (!best.has(a.id) || best.get(a.id).favourites < a.favourites) best.set(a.id, a);
  const top = [...best.values()].sort((a, b) => b.favourites - a.favourites).slice(0, 400);
  const E = [], miss = [];
  for (const a of top) {
    const title = a.name.full.split(' ').reverse().join(' '); // AniList : « Midoriya Izuku » ; wiki : « Izuku Midoriya »
    let i = await fandomInfobox(HOST, a.name.full); if (!i?.gender) i = await fandomInfobox(HOST, title); if (!i?.gender) { miss.push(a.name.full); continue; }
    const g = clean(i.gender, 'Gender'); const gender = /^Male/i.test(g) ? 'Homme' : /^Female/i.test(g) ? 'Femme' : null;
    const hairTxt = clean(i.hair, 'Hair Color').split(/\s;\s|\(/)[0].toLowerCase(); const hair = Object.entries(HAIR).sort((a, b) => b[0].length - a[0].length).find(([k]) => hairTxt.includes(k.toLowerCase()))?.[1] || null;
    const st = clean(i.status, 'Status'); const status = /Alive/i.test(st) ? 'Vivant' : /Deceased|Dead/i.test(st) ? 'Décédé' : /Unknown/i.test(st) ? 'Inconnu' : null;
    const affAll = clean(i.affiliation, 'Affiliation').split(/\s;\s|\s(?=[A-Z][a-z]+ (?:Agency|High|Junior)\b)/); const affCur = [...new Set(affAll.filter(x => !/formerly/i.test(x)).map(affFr).filter(Boolean))]; const aff = (affCur.length ? affCur : [...new Set(affAll.map(affFr).filter(Boolean))]).slice(0, 2);
    const occ = /Pro Hero/i.test(i.occupation || '') ? 'Héros pro' : /Student/i.test(i.occupation || '') ? 'Élève' : /Villain|Criminal|Leader|Member/i.test(i.occupation || '') ? 'Vilain' : /Teacher|Principal|Doctor|Hero Agent/i.test(i.occupation || '') ? 'Personnel' : 'Autre';
    const chap = +(clean(i.debut, 'Manga').match(/Chapter (\d+)/)?.[1]); const height = +(i.height || '').match(/(\d{2,3}) ?cm/)?.[1];
    if (!gender || !status || !chap) continue;
    E.push({ n: a.name.full.split(' ').length === 2 ? title : a.name.full, aliases: [a.name.full, a.name.native, ...aliasesOf(i)].filter(Boolean), img: a.image?.large, fav: a.favourites, v: [gender, aff.length ? aff : ['Aucune'], occ, hair || 'Inconnu', status, chap, height || 0] });
  }
  const pop = popFromScores(E, x => x.fav); E.forEach((x, i) => { x.pop = pop[i]; delete x.fav; });
  console.log('  sans page wiki exploitable:', miss.length);
  writeCategory('mha', 'perso', {
    label: 'Personnages',
    cols: [{ key: 'genre', label: 'Genre', type: 'eq' }, { key: 'aff', label: 'Affiliations', type: 'multi' }, { key: 'role', label: 'Rôle', type: 'eq' }, { key: 'cheveux', label: 'Cheveux', type: 'eq' }, { key: 'statut', label: 'Statut', type: 'eq' }, { key: 'chap', label: 'Chapitre du manga', type: 'num', fmt: 'chap' }, { key: 'taille', label: 'Taille', type: 'num', fmt: 'cm' }],
    note: 'Taille 0 = inconnue.',
    sources: [{ name: 'AniList (liste, genre, favoris)', url: 'https://anilist.co' }, { name: 'My Hero Academia Wiki (CC BY-SA)', url: 'https://myheroacademia.fandom.com' }], entries: E,
  });
}
if (process.argv[1].endsWith('mha.mjs')) await run();
