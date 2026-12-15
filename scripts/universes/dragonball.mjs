// Dragon Ball : AniList (liste, genre, favoris, images, séries où le personnage apparaît) + Dragon Ball Wiki (Fandom, CC BY-SA) pour race, taille, poids, allégeance.
import { anilistCharacters, fandomInfobox, get, writeCategory, popFromScores } from '../lib/common.mjs';
const HOST = 'dragonball.fandom.com';
const clean = (s, label) => (s || '').replace(new RegExp('^' + label + '\\s*', 'i'), '').trim();
// séries dans l'ordre chronologique : [id AniList, nom] ; le premier succès donne « Première série »
const SERIES = [['Dragon Ball', [223]], ['Dragon Ball Z', [813]], ['Dragon Ball GT', [225]], ['Dragon Ball Super', [21175, 101302, 133898]], ['Dragon Ball Daima', [170083]]];
const SORDER = SERIES.map(s => s[0]);
const RACE = [[/Saiyan/i, 'Saiyan'], [/Namekian/i, 'Namekien'], [/Frieza Clan|Frieza's race|Arcosian/i, 'Clan de Freezer'], [/Android|Cyborg|Bio-Android/i, 'Androïde / Cyborg'], [/Majin/i, 'Majin'], [/Demon|Demonic|Makyan/i, 'Démon'], [/God|Kai|Angel|Destruction/i, 'Divinité'], [/Human|Earthling/i, 'Terrien'], [/Dragon|Shenron/i, 'Dragon'], [/Animal|Cat|Pig|Turtle|Wolf|Dog|Bird|Dinosaur/i, 'Animal'], [/Alien|Tuffle|Universe|Race/i, 'Extraterrestre']];
const raceOf = r => (RACE.find(([re]) => re.test(r || '')) || [])[1] || 'Autre';
const ALLEG = [[/Dragon Team|Z Fighters|Z Warriors/i, 'Guerriers Z'], [/Frieza Force|Frieza Clan/i, 'Armée de Freezer'], [/Red Ribbon/i, 'Red Ribbon'], [/Capsule/i, 'Capsule Corp.'], [/Turtle School|Orin Temple|Mutaito/i, 'Écoles d\'arts martiaux'], [/Crane School|Tien/i, 'Écoles d\'arts martiaux'], [/Team Universe 7|Universe 7/i, 'Univers 7'], [/Universe (\d+)/i, 'Autres univers'], [/Galactic Patrol/i, 'Patrouille galactique'], [/Pilaf/i, 'Bande de Pilaf'], [/Demon|Dark/i, 'Clan démoniaque'], [/Saiyan Army|Planet Vegeta/i, 'Saiyans'], [/Namekian|Namek/i, 'Namek'], [/Heavenly|Grand Kai|Supreme Kai|Kai|Otherworld|King Yemma/i, 'Au-delà et dieux'], [/Cell|Majin Buu|Buu/i, 'Antagonistes uniques'], [/Hercule|Satan|Great Saiyaman/i, 'Terre (civils)'], [/Tournament|Tenkaichi/i, 'Tournoi']];
const allegOf = a => { const cur = (a || '').split(/\s;\s/).filter(x => !/formerly/i.test(x)); for (const part of cur.length ? cur : (a || '').split(/\s;\s/)) { const r = ALLEG.find(([re]) => re.test(part)); if (r) return r[1]; } return 'Aucune'; };
// noms français et surnoms connus
const NICK = { Goku: ['Sangoku', 'Son Goku', 'Kakarot'], Vegeta: ['Végéta', 'Vegeta'], Gohan: ['Son Gohan'], Krillin: ['Krilin', 'Kuririn'], Piccolo: ['Piccolo Jr', 'Piccolo Junior'], Frieza: ['Freezer', 'Freeza'], Cell: ['Cell'], 'Majin Buu': ['Boo', 'Buu', 'Majin Boo'], Trunks: ['Trunks du futur', 'Future Trunks'], Goten: ['Son Goten'], Yamcha: ['Yamcha'], Tien: ['Tenshinhan', 'Tien Shinhan'], Chiaotzu: ['Chaozu', 'Chaoz'], 'Master Roshi': ['Tortue Géniale', 'Kame Sennin', 'Roshi'], 'Android 18': ['C-18', 'C18', 'Numéro 18'], 'Android 17': ['C-17', 'C17', 'Numéro 17'], 'Android 16': ['C-16', 'C16'], 'Android 19': ['C-19'], Beerus: ['Bills', 'Beerus'], Whis: ['Whis'], Videl: ['Videl'], 'Mr. Satan': ['Hercule', 'Hercule Satan', 'Mr Satan'], Hercule: ['Mr. Satan', 'Mr Satan'], Bulma: ['Bulma'], 'Chi-Chi': ['Chichi', 'Chi Chi'], Dende: ['Dendé'], Raditz: ['Raditz'], Nappa: ['Nappa'], 'Dr. Gero': ['Docteur Gero', 'Dr Gero', 'C-20', 'Android 20'], Broly: ['Broly'], Jiren: ['Jiren'], Hit: ['Hit'], Zeno: ['Zeno-sama', 'Zeno'], 'Goku Black': ['Black', 'Black Goku'], 'Mr. Popo': ['Popo', 'Mr Popo'], Oolong: ['Oolong'], Puar: ['Puar'], Yajirobe: ['Yajirobé'], 'Ox-King': ['Ox King', 'Roi Chapa', 'Gyumao'], 'King Kai': ['Kaio', 'Maître Kaio'], 'King Piccolo': ['Roi Piccolo', 'Piccolo Daimaoh'], 'Captain Ginyu': ['Capitaine Ginyu', 'Ginyu'], Recoome: ['Recoome'], Gogeta: ['Gogeta'], Vegito: ['Vegetto', 'Vegito'], 'Tapion': ['Tapion'], Toppo: ['Toppo'], Cabba: ['Cabba'], Caulifla: ['Caulifla'], Kale: ['Kale'], Gowasu: ['Gowasu'], Zamasu: ['Zamasu'], 'Fused Zamasu': ['Zamasu fusionné'], 'Shenron': ['Shenron', 'Shenlong'], Pan: ['Pan'], Uub: ['Oob', 'Uub'], Bardock: ['Bardock'], Turles: ['Turles'], Paragus: ['Paragus'], Android: [] };

// AniList donne des noms japonais romanisés ; le wiki utilise les titres anglais
const TITLE = { 'Gokuu Son': 'Goku', 'Gohan Son': 'Gohan', 'Goten Son': 'Goten', Freeza: 'Frieza', 'Jinzouningen 18-gou': 'Android 18', 'Jinzouningen 17-gou': 'Android 17', 'Jinzouningen 16-gou': 'Android 16', 'Jinzouningen 8-gou': 'Android 8', Kuririn: 'Krillin', 'Muten Roushi': 'Master Roshi', 'Majin Boo': 'Super Buu', Tenshinhan: 'Tien', 'Mister Satan': 'Mr. Satan', 'Shen Long': 'Shenron', 'Kita no Kaiou': 'North Kai', "Pu'ar": 'Puar', Chaozu: 'Chiaotzu', Karin: 'Korin', Umigame: 'Turtle', 'Piccolo Daimaou': 'King Piccolo', 'Higashi no Kaioushin': 'East Supreme Kai', Oob: 'Uub', Ginyu: 'Captain Ginyu', 'Briefs Hakase': 'Dr. Brief', 'Bulma no Mama': 'Panchy', Daishinkan: 'Grand Priest', 'Rou Dai Kaioshin': 'Elder Kai', Gyuumaou: 'Ox-King', 'Baba Uranai': 'Fortuneteller Baba', 'Vegeta Ou': 'King Vegeta', Vegetto: 'Vegito', 'Goku Jr. Son': 'Goku Jr.', 'Majin Kuu': 'Majin Kuu', Porunga: 'Porunga', Bra: 'Bra', Marron: 'Marron', 'Senbei Norimaki': null, 'Arale Norimaki': null, Narrator: null, 'Tenkaichi Budokai Announcer': null, 'Doctor Arinsu': null, Suppaman: null, 'Higher Dragon': null };
const OVR = { Cell: { race: 'Androïde / Cyborg' }, Broly: { alleg: 'Saiyans' }, 'Majin Buu': { alleg: 'Antagonistes uniques' }, Hit: { race: 'Extraterrestre' } };
async function wikiInfo(full) {
  const base = full.replace(/\s+/g, ' ').trim();
  if (TITLE[base] === null) return null;
  const cands = [...new Set([TITLE[base], base.replace(/^Son /, ''), base, base.split(' ').reverse().join(' ')].filter(Boolean))];
  for (const t of cands) { const i = await fandomInfobox(HOST, t); if (i && (i.Race || i.Gender || i.Height || i.Allegiance)) return { i, title: t }; }
  const s = await get(`https://${HOST}/api.php?action=opensearch&search=${encodeURIComponent(base)}&limit=1&format=json`, { delay: 700 }).catch(() => null);
  const hit = s?.[1]?.[0]; if (hit) { const i = await fandomInfobox(HOST, hit); if (i && (i.Race || i.Gender || i.Height || i.Allegiance)) return { i, title: hit }; }
  return null;
}

export async function run() {
  console.log('Dragon Ball');
  const inSeries = new Map(); // id AniList -> noms de séries
  const all = new Map();
  for (const [name, ids] of SERIES) for (const id of ids) { try { for (const a of await anilistCharacters(id, 8)) { all.set(a.id, all.get(a.id)?.favourites > a.favourites ? all.get(a.id) : a); (inSeries.get(a.id) || inSeries.set(a.id, new Set()).get(a.id)).add(name); } } catch { /* média absent */ } }
  try { for (const a of await anilistCharacters(30042, 20)) all.set(a.id, all.get(a.id)?.favourites > a.favourites ? all.get(a.id) : a); } catch { /* ignore */ }
  const top = [...all.values()].sort((a, b) => b.favourites - a.favourites).slice(0, 330);
  const E = [], miss = [];
  for (const a of top) {
    const w = await wikiInfo(a.name.full); if (!w) { miss.push(a.name.full); continue; }
    const { i, title } = w;
    const g = clean(i.Gender, 'Gender'), gender = /^Male/i.test(g) ? 'Homme' : /^Female/i.test(g) ? 'Femme' : /Male/i.test(a.gender || '') ? 'Homme' : /Female/i.test(a.gender || '') ? 'Femme' : 'Sans genre';
    const cm = +(clean(i.Height, 'Height').match(/(\d{2,4}) ?cm/)?.[1]) || 0, kg = +(clean(i.Weight, 'Weight').match(/(\d{2,4}) ?kg/)?.[1]) || 0;
    const sers = inSeries.get(a.id) || new Set(), first = SORDER.find(s => sers.has(s)) || 'Dragon Ball';
    const name = ({ 'Super Buu': 'Majin Buu', Tien: 'Tien' })[title] || title.replace(/^Son /, '');
    E.push({ n: name, aliases: [...new Set([a.name.full, a.name.native, ...(NICK[name] || [])])].filter(x => x && x !== name), img: a.image?.large, fav: a.favourites, v: [gender, OVR[name]?.race || raceOf(clean(i.Race, 'Race').split(/\s;\s/)[0]), cm, kg, OVR[name]?.alleg || allegOf(clean(i.Allegiance, 'Allegiance')), first] });
  }
  const seen = new Set(); const U = E.filter(x => { const k = x.n.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  const pop = popFromScores(U, x => x.fav); U.forEach((x, k) => { x.pop = pop[k]; delete x.fav; });
  console.log('  écartés :', miss.length, '—', miss.slice(0, 25).join(' | '));
  writeCategory('dragonball', 'perso', {
    label: 'Personnages',
    cols: [{ key: 'genre', label: 'Genre', type: 'eq' }, { key: 'race', label: 'Race', type: 'eq' }, { key: 'taille', label: 'Taille', type: 'num', fmt: 'cm' }, { key: 'poids', label: 'Poids (kg)', type: 'num', fmt: 'dash0' }, { key: 'alleg', label: 'Camp / organisation', type: 'eq' }, { key: 'serie', label: 'Première série', type: 'ord', order: SORDER }],
    note: 'Taille et poids : valeur « adulte » du wiki quand il y en a plusieurs (0 = inconnu). Première série d\'après les personnages listés dans chaque anime. Race et camp : regroupements automatiques, donc approximatifs.',
    sources: [{ name: 'AniList (liste, genre, favoris, images)', url: 'https://anilist.co' }, { name: 'Dragon Ball Wiki (CC BY-SA)', url: 'https://dragonball.fandom.com', licence: 'CC BY-SA' }], entries: U,
  });
}
if (process.argv[1].endsWith('dragonball.mjs')) await run();
