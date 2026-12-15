// My Hero Academia : AniList (liste, genre, favoris) + MHA Wiki (Fandom, CC BY-SA) pour les attributs.
import { anilistCharacters, fandomInfobox, writeCategory, popFromScores } from '../lib/common.mjs';
const HOST = 'myheroacademia.fandom.com';
const aliasesOf = i => (i.alias || '').replace(/^Alias\s*/i, '').split(/\s;\s/).map(c => { let t = c; for (let k = 0; k < 4; k++) t = t.replace(/\([^()]*\)/g, ''); return t.replace(/[^\x20-\x7e]/g, '').split(':').pop().trim(); }).filter(x => x.length >= 3 && x.length < 26 && !/^(Alias|Hero|Villain)$/i.test(x)).slice(0, 4);
// noms de héros / surnoms connus des fans (le wiki ne les donne pas toujours sous une forme exploitable)
const NICK = { 'Izuku Midoriya': ['Deku', 'Dekku'], 'Toshinori Yagi': ['All Might'], 'Katsuki Bakugo': ['Kacchan', 'Dynamight'], 'Shoto Todoroki': ['Shouto Todoroki'], 'Enji Todoroki': ['Endeavor'], 'Keigo Takami': ['Hawks'], 'Chizome Akaguro': ['Stain', 'Hero Killer'], 'Jin Bubaigawara': ['Twice'], 'Rumi Usagiyama': ['Mirko'], 'Nemuri Kayama': ['Midnight'], 'Shota Aizawa': ['Eraser Head'], 'Hizashi Yamada': ['Present Mic'], 'Tsuyu Asui': ['Froppy'], 'Ochaco Uraraka': ['Uravity'], 'Tenya Iida': ['Ingenium'], 'Tensei Iida': ['Ingenium'], 'Momo Yaoyorozu': ['Creati'], 'Eijiro Kirishima': ['Red Riot'], 'Denki Kaminari': ['Chargebolt'], 'Kyoka Jiro': ['Earphone Jack'], 'Mina Ashido': ['Pinky'], 'Hanta Sero': ['Cellophane'], 'Yuga Aoyama': ['Can\'t Stop Twinkling'], 'Minoru Mineta': ['Grape Juice'], 'Toru Hagakure': ['Invisible Girl'], 'Mezo Shoji': ['Tentacole'], 'Rikido Sato': ['Sugarman'], 'Koji Koda': ['Anima'], 'Tomura Shigaraki': ['Tenko Shimura'], 'Kurogiri': ['Warp Gate'], 'Dabi': ['Toya Todoroki', 'Touya Todoroki'], 'Kai Chisaki': ['Overhaul'], 'Atsuhiro Sako': ['Mr. Compress', 'Compress'], 'Shuichi Iguchi': ['Spinner'], 'Mirio Togata': ['Lemillion'], 'Tamaki Amajiki': ['Suneater'], 'Mirai Sasaki': ['Sir Nighteye', 'Nighteye'], 'Sorahiko Torino': ['Gran Torino'], 'Tsunagu Hakamada': ['Best Jeanist'], 'Taishiro Toyomitsu': ['Fat Gum'], 'Shinya Kamihara': ['Edgeshot'], 'Ryuko Tatsuma': ['Ryukyu'], 'Yu Takeyama': ['Mt. Lady'], 'Chiyo Shuzenji': ['Recovery Girl'], 'Danjuro Tobita': ['Gentle Criminal'], 'Kaina Tsutsumi': ['Lady Nagant'], 'Rikiya Yotsubashi': ['Re-Destro'], 'Ken Ishiyama': ['Cementoss'], 'Sen Kaibara': ['Vlad King'], 'Higari Maijima': ['Power Loader'], 'Shinji Nishiya': ['Kamui Woods'], 'Himiko Toga': ['Toga'], 'Hitoshi Shinso': ['Shinsou'], 'Kota Izumi': ['Kota'], 'Eri': ['Eri-chan'] };
const clean = (s, label) => (s || '').replace(new RegExp('^' + label + '\\s*', 'i'), '').trim();
const HAIR = { Green: 'Vert', Red: 'Rouge', Blond: 'Blond', Blonde: 'Blond', Black: 'Noir', White: 'Blanc', Blue: 'Bleu', Brown: 'Brun', Pink: 'Rose', Purple: 'Violet', Gray: 'Gris', Grey: 'Gris', Orange: 'Orange', Yellow: 'Jaune', Teal: 'Turquoise', Auburn: 'Brun', Chestnut: 'Brun', Dark: 'Noir', Magenta: 'Rose', Cyan: 'Bleu clair', Indigo: 'Violet', Golden: 'Blond', Tan: 'Brun', Flame: 'Rouge', Fire: 'Rouge', Crimson: 'Rouge', 'Light Blue': 'Bleu clair', Bald: 'Chauve', Silver: 'Argent', Lavender: 'Lavande' };
const AFF = [[/U\.?A\.? High/i, 'Lycée U.A.'], [/League of Villains/i, 'Ligue des Vilains'], [/Paranormal Liberation/i, 'Front de Libération Paranormale'], [/Shie Hassaikai/i, 'Shie Hassaikai'], [/Hero Public Safety/i, 'Commission de Sécurité Publique'], [/Meta Liberation/i, 'Armée de Libération Méta'], [/Hero Association|Pro Hero|Agency/i, 'Héros professionnels'], [/Shiketsu/i, 'Lycée Shiketsu'], [/Seiai/i, 'Lycée Seiai'], [/Ketsubutsu/i, 'Lycée Ketsubutsu'], [/Police/i, 'Police'], [/Yakuza|Eight Precepts/i, 'Hassaikai']];
const affFr = a => (AFF.find(([re]) => re.test(a)) || [])[1];
export async function run() {
  console.log('My Hero Academia');
  const ani = [...(await anilistCharacters(85486, 20))]; // manga
  for (const id of [21459, 21856, 100166, 104276, 117193, 139630, 163139]) { try { ani.push(...await anilistCharacters(id, 20)); } catch { /* saison inconnue : on ignore */ } }
  const best = new Map(); for (const a of ani) if (!best.has(a.id) || best.get(a.id).favourites < a.favourites) best.set(a.id, a);
  const top = [...best.values()].sort((a, b) => b.favourites - a.favourites).slice(0, 450);
  const E = [], miss = [];
  for (const a of top) {
    // AniList écrit « Bakugou Katsuki » ou « Katsuki Bakugou » (voyelles longues, ordre variable) ; le wiki « Katsuki Bakugo »
    const full = a.name.full.replace(/\s+/g, ' ').trim(), short = x => x.replace(/ou/gi, m => m[0] === 'O' ? 'O' : 'o').replace(/oo/gi, m => m[0] === 'O' ? 'O' : 'o').replace(/uu/gi, m => m[0] === 'U' ? 'U' : 'u');
    const rev = full.split(' ').reverse().join(' ');
    const k2c = x => x.replace(/Ochako/g, 'Ochaco');
    const variants = [...new Set([k2c(short(full)), k2c(short(rev)), short(full), short(rev), full, rev])]; // le plus probable d'abord
    let i = null, title = full;
    for (const v of variants) { i = await fandomInfobox(HOST, v); if (i?.gender || i?.status) { title = v; break; } i = null; }
    if (!i) { miss.push(full); continue; }
    const g = clean(i.gender, 'Gender'); const gender = /^Male/i.test(g) ? 'Homme' : /^Female/i.test(g) ? 'Femme' : null;
    const hairTxt = clean(i.hair, 'Hair Color').split(/\s;\s|\(/)[0].toLowerCase(); const hair = Object.entries(HAIR).sort((a, b) => b[0].length - a[0].length).find(([k]) => hairTxt.includes(k.toLowerCase()))?.[1] || null;
    const st = clean(i.status, 'Status'); const status = /Alive|Active|Hospital|Comatose|Recover/i.test(st) ? 'Vivant' : /Deceased|Dead/i.test(st) ? 'Décédé' : /Imprison|Incarcerat|Arrest|Custody/i.test(st) ? 'Emprisonné' : 'Inconnu';
    const affAll = clean(i.affiliation, 'Affiliation').split(/\s;\s|\s(?=[A-Z][a-z]+ (?:Agency|High|Junior)\b)/); const affCur = [...new Set(affAll.filter(x => !/formerly/i.test(x)).map(affFr).filter(Boolean))]; const aff = (affCur.length ? affCur : [...new Set(affAll.map(affFr).filter(Boolean))]).slice(0, 2);
    const occ = /Pro Hero/i.test(i.occupation || '') ? 'Héros pro' : /Student/i.test(i.occupation || '') ? 'Élève' : /Villain|Criminal|Leader|Member/i.test(i.occupation || '') ? 'Vilain' : /Teacher|Principal|Doctor|Hero Agent/i.test(i.occupation || '') ? 'Personnel' : 'Autre';
    const chap = +(clean(i.debut, 'Manga').match(/Chapter (\d+)/)?.[1]); const height = +(i.height || '').match(/(\d{2,3}) ?cm/)?.[1];
    const blood = (clean(i.bloodtype || '', 'Blood Type').match(/\b(AB|A|B|O)\b/) || [])[1] || 'Inconnu';
    if (!gender || !chap) { miss.push(full + ' (donnée manquante)'); continue; }
    E.push({ n: title, aliases: [...new Set([a.name.full, rev, short(rev), a.name.native, ...(NICK[title] || []), ...aliasesOf(i)])].filter(x => x && x !== title), img: a.image?.large, fav: a.favourites, v: [gender, aff.length ? aff : ['Aucune'], occ, hair || 'Inconnu', blood, chap, height || 0] });
  }
  const pop = popFromScores(E, x => x.fav); E.forEach((x, i) => { x.pop = pop[i]; delete x.fav; });
  console.log('  écartés :', miss.length, '—', miss.slice(0, 40).join(' | '));
  writeCategory('mha', 'perso', {
    label: 'Personnages',
    cols: [{ key: 'genre', label: 'Genre', type: 'eq' }, { key: 'aff', label: 'Affiliations', type: 'multi' }, { key: 'role', label: 'Rôle', type: 'eq' }, { key: 'cheveux', label: 'Cheveux', type: 'eq' }, { key: 'sang', label: 'Groupe sanguin', type: 'eq' }, { key: 'chap', label: 'Chapitre du manga', type: 'num', fmt: 'chap' }, { key: 'taille', label: 'Taille', type: 'num', fmt: 'cm' }],
    note: 'Taille 0 = inconnue.',
    sources: [{ name: 'AniList (liste, genre, favoris)', url: 'https://anilist.co' }, { name: 'My Hero Academia Wiki (CC BY-SA)', url: 'https://myheroacademia.fandom.com' }], entries: E,
  });
}
if (process.argv[1].endsWith('mha.mjs')) await run();
