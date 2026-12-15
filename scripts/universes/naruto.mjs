// Naruto : Dattebayo API (narutodb.xyz est mort) + AniList (genre, popularité par « favoris »).
import { get, anilistCharacters, writeCategory, popFromScores, norm } from '../lib/common.mjs';
const V = { Konohagakure: 'Konoha', Sunagakure: 'Suna', Kirigakure: 'Kiri', Kumogakure: 'Kumo', Iwagakure: 'Iwa', Amegakure: 'Ame', Otogakure: 'Oto', Takigakure: 'Taki', Kusagakure: 'Kusa', Yugakure: 'Yu', Uzushiogakure: 'Uzushio', Hoshigakure: 'Hoshi', Akatsuki: 'Akatsuki' };
const RANK = { Genin: 'Genin', Chunin: 'Chûnin', 'Chūnin': 'Chûnin', Jonin: 'Jônin', 'Jōnin': 'Jônin', 'Special Jōnin': 'Jônin', 'Special Jonin': 'Jônin', Kage: 'Kage', Hokage: 'Kage', Kazekage: 'Kage', Mizukage: 'Kage', Raikage: 'Kage', Tsuchikage: 'Kage', 'Academy Student': 'Élève', Anbu: 'Anbu', 'ANBU': 'Anbu' };
const KG = (s) => String(s).replace(/ \(.*\)$/, '').replace('Eternal Mangekyō Sharingan', 'Mangekyō Sharingan').replace('Mangekyō Sharingan', 'Sharingan').replace(/^Sharingan.*/, 'Sharingan').replace(/^Rinnegan.*/, 'Rinnegan').replace(/^Byakugan.*/, 'Byakugan');
const first = a => Array.isArray(a) ? a[0] : a;
const tokens = s => norm(String(s).split(/\s+/).sort().join(''));

export async function run() {
  console.log('Naruto');
  let chars = [];
  for (let p = 1; p <= 2; p++) chars.push(...(await get(`https://dattebayo-api.onrender.com/characters?limit=1000&page=${p}`, { delay: 1500 })).characters);
  const ani = [...await anilistCharacters(20, 20), ...await anilistCharacters(1735, 20)];
  const fav = new Map(); for (const a of ani) for (const k of [a.name.full, a.name.native, ...(a.name.alternative || [])].filter(Boolean)) { const t = tokens(k); fav.set(t, Math.max(fav.get(t) || 0, a.favourites)); }
  const imgs = new Map(); for (const a of ani) if (a.image?.large) imgs.set(tokens(a.name.full), a.image.large);
  const gender = new Map(); for (const a of ani) gender.set(tokens(a.name.full), a.gender);
  // Corrections manuelles : personnages sans genre binaire dans les sources (Orochimaru est un homme dans l'œuvre).
  gender.set(tokens('Orochimaru'), 'Male');
  const list = [];
  for (const c of chars) {
    const p = c.personal || {}; const chap = +(c.debut?.manga || '').match(/#(\d+)/)?.[1];
    const sexRaw = /^(Male|Female)$/.test(p.sex || '') ? p.sex : gender.get(tokens(c.name)); const sex = /^m/i.test(sexRaw) ? 'Homme' : /^f/i.test(sexRaw) ? 'Femme' : null;
    const aff = [].concat(p.affiliation || []).map(a => V[a]).filter(Boolean);
    if (!sex || !aff.length || !chap) continue;
    const ORDER = ['Élève', 'Genin', 'Chûnin', 'Jônin', 'Anbu', 'Kage']; const rk = Object.values(c.rank?.ninjaRank || {}).map(x => RANK[String(first(x) || '').replace(/ \(.*\)/, '')]).filter(Boolean).sort((a, b) => ORDER.indexOf(b) - ORDER.indexOf(a))[0];
    const kgs = [...new Set([].concat(p.kekkeiGenkai || []).filter(k => !/Clan's|Kekkei/.test(k)).map(KG))].slice(0, 3);
    list.push({
      n: c.name, aliases: [], img: imgs.get(tokens(c.name)) || (c.images || [])[0], fav: fav.get(tokens(c.name)) || 0,
      v: [sex, aff[0], first(p.clan) || 'Sans clan', kgs.length ? kgs : ['Aucun'], rk || 'Inconnu', chap],
    });
  }
  const pop = popFromScores(list, x => x.fav); list.forEach((x, i) => { x.pop = pop[i]; delete x.fav; });
  writeCategory('naruto', 'perso', {
    label: 'Personnages',
    cols: [{ key: 'genre', label: 'Genre', type: 'eq' }, { key: 'village', label: 'Village', type: 'eq' }, { key: 'clan', label: 'Clan', type: 'eq' }, { key: 'kg', label: 'Pouvoir héréditaire', type: 'multi' }, { key: 'rang', label: 'Rang', type: 'eq' }, { key: 'chap', label: 'Chapitre du manga', type: 'num', fmt: 'chap' }],
    note: 'Seuls les personnages présents dans le manga, avec village connu, sont retenus.',
    sources: [{ name: 'Dattebayo API', url: 'https://dattebayo-api.onrender.com' }, { name: 'AniList (favoris, genre)', url: 'https://anilist.co' }], entries: list,
  });
}
if (process.argv[1].endsWith('naruto.mjs')) await run();
