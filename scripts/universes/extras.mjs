// Catégories supplémentaires : Pokémon (attaques, talents), LoL (objets), Naruto (bijû, clans, techniques),
// Harry Potter (potions), MCU (films et séries), One Piece (arcs), Football (sélections).
// Usage : node extras.mjs [pokemon|lol|naruto|hp|mcu|onepiece|foot ...]  (sans argument : tout)
import fs from 'node:fs';
import path from 'node:path';
import { get, parseCSV, writeCategory, popFromScores, norm, ROOT } from '../lib/common.mjs';
const man = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'manual', f), 'utf8'));
const want = process.argv.slice(2);
const on = k => !want.length || want.includes(k);

// ---------- Pokémon : attaques et talents (CSV PokéAPI)
if (on('pokemon')) {
  console.log('Pokémon (attaques, talents)');
  const B = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/';
  const csv = async f => parseCSV(await get(B + f + '.csv', { json: false, delay: 300 }));
  const [moves, mn, tn, dcp, abil, an, pa, poke, pt] = await Promise.all(['moves', 'move_names', 'type_names', 'move_damage_class_prose', 'abilities', 'ability_names', 'pokemon_abilities', 'pokemon', 'pokemon_types'].map(csv));
  const typeFr = Object.fromEntries(tn.filter(r => r.local_language_id == 5).map(r => [r.type_id, r.name]));
  const clsFr = Object.fromEntries(dcp.filter(r => r.local_language_id == 5).map(r => [r.move_damage_class_id, r.name]));
  const mnFr = Object.fromEntries(mn.filter(r => r.local_language_id == 5).map(r => [r.move_id, r.name])), mnEn = Object.fromEntries(mn.filter(r => r.local_language_id == 9).map(r => [r.move_id, r.name]));
  const M = moves.filter(m => +m.id < 10000 && mnFr[m.id] && typeFr[m.type_id]).map(m => ({ n: mnFr[m.id], aliases: [mnEn[m.id]].filter(Boolean), id: +m.id, v: [typeFr[m.type_id], clsFr[m.damage_class_id] || 'Inconnu', +m.power || 0, +m.accuracy || 0, +m.pp || 0, +m.generation_id] }));
  const mp = popFromScores(M, x => (x.v[2] > 0 ? 1000 : 0) - x.id); M.forEach((x, i) => { x.pop = mp[i]; delete x.id; });
  writeCategory('pokemon', 'attaques', { label: 'Attaques', cols: [{ key: 'type', label: 'Type', type: 'eq' }, { key: 'cat', label: 'Catégorie', type: 'eq' }, { key: 'puiss', label: 'Puissance', type: 'num', fmt: 'dash0' }, { key: 'prec', label: 'Précision', type: 'num', fmt: 'dash0' }, { key: 'pp', label: 'PP', type: 'num' }, { key: 'gen', label: 'Génération', type: 'num' }], note: '— = pas de puissance ou de précision (attaque de statut, toujours réussie…).', sources: [{ name: 'PokéAPI (dépôt de données)', url: 'https://github.com/PokeAPI/pokeapi', licence: 'BSD-3-Clause' }], entries: M });
  const anFr = Object.fromEntries(an.filter(r => r.local_language_id == 5).map(r => [r.ability_id, r.name])), anEn = Object.fromEntries(an.filter(r => r.local_language_id == 9).map(r => [r.ability_id, r.name]));
  const defIds = new Set(poke.filter(p => p.is_default == 1 && +p.species_id <= 1025).map(p => p.id));
  const types = {}; for (const t of pt) (types[t.pokemon_id] ||= []).push(typeFr[t.type_id]);
  const by = {}; for (const r of pa) if (defIds.has(r.pokemon_id)) (by[r.ability_id] ||= []).push(r);
  const A = abil.filter(a => anFr[a.id] && by[a.id] && +a.is_main_series).map(a => {
    const rows = by[a.id], tc = {}; for (const r of rows) for (const t of types[r.pokemon_id] || []) tc[t] = (tc[t] || 0) + 1;
    const dom = Object.entries(tc).sort((x, y) => y[1] - x[1])[0]?.[0] || 'Inconnu', hid = rows.filter(r => r.is_hidden == 1).length;
    return { n: anFr[a.id], aliases: [anEn[a.id]].filter(Boolean), v: [+a.generation_id, dom, rows.length, hid === rows.length ? 'Oui' : hid ? 'Parfois' : 'Non'] };
  });
  const ap = popFromScores(A, x => x.v[2]); A.forEach((x, i) => x.pop = ap[i]);
  writeCategory('pokemon', 'talents', { label: 'Talents', cols: [{ key: 'gen', label: 'Génération', type: 'num' }, { key: 'type', label: 'Type le plus fréquent', type: 'eq' }, { key: 'nb', label: "Pokémon qui l'ont", type: 'num' }, { key: 'cache', label: 'Talent caché', type: 'eq' }], sources: [{ name: 'PokéAPI (dépôt de données)', url: 'https://github.com/PokeAPI/pokeapi', licence: 'BSD-3-Clause' }], entries: A });
}

// ---------- LoL : objets (Data Dragon)
if (on('lol')) {
  console.log('LoL (objets)');
  const ver = (await get('https://ddragon.leagueoflegends.com/api/versions.json'))[0];
  const items = (await get(`https://ddragon.leagueoflegends.com/cdn/${ver}/data/fr_FR/item.json`)).data;
  const TAG = { Boots: 'Bottes', ManaRegen: 'Régén. de mana', HealthRegen: 'Régén. de PV', Health: 'PV', CriticalStrike: 'Critique', SpellDamage: 'Puissance', Mana: 'Mana', Armor: 'Armure', SpellBlock: 'Résistance magique', LifeSteal: 'Vol de vie', SpellVamp: 'Omnivampirisme', Damage: "Dégâts d'attaque", AttackSpeed: "Vitesse d'attaque", OnHit: "À l'impact", Active: 'Actif', Tenacity: 'Ténacité', MagicPenetration: 'Pénétration magique', AbilityHaste: 'Hâte de compétence', Consumable: 'Consommable', ArmorPenetration: "Pénétration d'armure", Stealth: 'Furtivité', Vision: 'Vision', NonbootsMovement: 'Vitesse de déplacement', Aura: 'Aura', Slow: 'Ralentissement', GoldPer: 'Or', Trinket: 'Bibelot' };
  const seen = new Set(), E = [];
  for (const it of Object.values(items)) {
    if (!it.gold?.purchasable || !it.maps?.['11'] || !(it.gold.total > 0) || seen.has(it.name) || it.requiredAlly || it.requiredChampion) continue; seen.add(it.name);
    const tags = [...new Set((it.tags || []).map(t => TAG[t]).filter(Boolean))].slice(0, 3);
    E.push({ n: it.name, aliases: [it.colloq?.split(';').filter(Boolean)[0]].filter(Boolean), img: `https://ddragon.leagueoflegends.com/cdn/${ver}/img/item/${it.image.full}`, v: [tags.length ? tags : ['Aucun'], it.gold.total, it.gold.base, (it.from || []).length, (it.into || []).length, it.depth || 1] });
  }
  const ip = popFromScores(E, x => x.v[1] + x.v[4] * 50); E.forEach((x, i) => x.pop = ip[i]);
  writeCategory('lol', 'objets', { label: 'Objets', cols: [{ key: 'tags', label: 'Catégories', type: 'multi' }, { key: 'cout', label: 'Coût total', type: 'num' }, { key: 'recette', label: 'Coût de la recette', type: 'num' }, { key: 'compos', label: 'Composants', type: 'num' }, { key: 'evolue', label: 'Se transforme en', type: 'num' }, { key: 'niveau', label: 'Niveau', type: 'num' }], note: "Objets de la Faille de l'invocateur. Popularité : proxy (coût et rôle dans les recettes).", imageCredit: 'Illustrations © Riot Games, chargées depuis Data Dragon (non copiées). Projet de fan non officiel, non approuvé par Riot Games.', sources: [{ name: 'Data Dragon (Riot)', url: 'https://ddragon.leagueoflegends.com' }], entries: E });
}

// ---------- Naruto : bijû, clans, techniques (Dattebayo)
if (on('naruto')) {
  console.log('Naruto (bijû, clans, techniques)');
  const D = 'https://dattebayo-api.onrender.com/';
  const chars = []; for (let p = 1; p <= 2; p++) chars.push(...(await get(`${D}characters?limit=1000&page=${p}`, { delay: 1500 })).characters);
  const VIL = { Konohagakure: 'Konoha', Sunagakure: 'Suna', Kirigakure: 'Kiri', Kumogakure: 'Kumo', Iwagakure: 'Iwa', Amegakure: 'Ame', Otogakure: 'Oto', Takigakure: 'Taki', Kusagakure: 'Kusa', Yugakure: 'Yu', Uzushiogakure: 'Uzushio', Hoshigakure: 'Hoshi' };
  const chap = o => +(o?.debut?.manga || '').match(/#(\d+)/)?.[1] || 0;
  const vil = c => [].concat(c.personal?.affiliation || []).map(a => VIL[a]).find(Boolean);
  const top = a => { const c = {}; for (const x of a.filter(Boolean)) c[x] = (c[x] || 0) + 1; return Object.entries(c).sort((x, y) => y[1] - x[1])[0]?.[0]; };
  const KGc = c => [].concat(c.personal?.kekkeiGenkai || []).map(k => String(k).replace(/ \(.*\)$/, '').replace(/^Eternal Mangekyō Sharingan|^Mangekyō Sharingan.*/, 'Sharingan').replace(/^Sharingan.*/, 'Sharingan')).filter(k => !/Clan's|Kekkei/.test(k));
  const clans = {}; for (const c of chars) { const cl = [].concat(c.personal?.clan || [])[0]; if (cl) (clans[cl] ||= []).push(c); }
  const C = Object.entries(clans).filter(([, m]) => m.length >= 3).map(([n, m]) => ({ n, aliases: [], v: [top(m.map(vil)) || 'Inconnu', top(m.flatMap(KGc)) || 'Aucun', m.length, (m.map(chap).filter(Boolean).sort((x, y) => x - y)[0] || 0)] }));
  const cp = popFromScores(C, x => x.v[2]); C.forEach((x, i) => x.pop = cp[i]);
  writeCategory('naruto', 'clans', { label: 'Clans', cols: [{ key: 'village', label: 'Village principal', type: 'eq' }, { key: 'kg', label: 'Pouvoir héréditaire', type: 'eq' }, { key: 'membres', label: 'Membres connus', type: 'num' }, { key: 'chap', label: 'Chapitre du manga', type: 'num', fmt: 'chap' }], note: 'Chapitre — = absent du manga.', sources: [{ name: 'Dattebayo API', url: 'https://dattebayo-api.onrender.com' }], entries: C });
  const tb = (await get(`${D}tailed-beasts?limit=20`))['tailed-beasts']; const Q = { Shukaku: 1, Matatabi: 2, Isobu: 3, 'Son Gokū': 4, 'Kokuō': 5, Saiken: 6, 'Chōmei': 7, 'Gyūki': 8, Kurama: 9, 'Ten-Tails': 10 };
  const B = tb.filter(x => Q[x.name]).map(x => ({ n: x.name, aliases: [], v: [Q[x.name], VIL[[].concat(x.personal?.affiliation || [])[0]] || (x.name === 'Ten-Tails' ? 'Aucun' : 'Inconnu'), x.personal?.species || (x.name === 'Ten-Tails' ? 'Dieu-Arbre' : 'Inconnu'), [].concat(x.personal?.['jinchūriki'] || []).length, chap(x)] }));
  const bp = popFromScores(B, x => x.v[3]); B.forEach((x, i) => x.pop = bp[i]);
  writeCategory('naruto', 'biju', { label: 'Bijû', cols: [{ key: 'queues', label: 'Queues', type: 'num' }, { key: 'village', label: 'Village', type: 'eq' }, { key: 'animal', label: 'Animal', type: 'eq' }, { key: 'jin', label: 'Jinchûriki', type: 'num' }, { key: 'chap', label: 'Chapitre du manga', type: 'num', fmt: 'chap' }], note: 'Seulement 10 bijû existent : partie courte !', sources: [{ name: 'Dattebayo API', url: 'https://dattebayo-api.onrender.com' }], entries: B });
  const NAT = [['Fire Release', 'Feu'], ['Water Release', 'Eau'], ['Wind Release', 'Vent'], ['Earth Release', 'Terre'], ['Lightning Release', 'Foudre'], ['Yin Release', 'Yin'], ['Yang Release', 'Yang'], ['Wood Release', 'Bois'], ['Lava Release', 'Lave'], ['Ice Release', 'Glace'], ['Storm Release', 'Tempête'], ['Boil Release', 'Ébullition'], ['Magnet Release', 'Magnétisme'], ['Scorch Release', 'Brûlure'], ['Dust Release', 'Poussière'], ['Explosion Release', 'Explosion'], ['Crystal Release', 'Cristal'], ['Genjutsu', 'Genjutsu'], ['Summoning', 'Invocation'], ['Sage Art', 'Mode Sage'], ['Rasengan', 'Rasengan'], ['Susanoo', 'Susanoo']];
  const J = {}; for (const c of chars) for (const j of c.jutsu || []) (J[j] ||= []).push(c);
  const T = Object.entries(J).filter(([n, u]) => u.length >= 3 && !/Novel only|Game only|Movie only/.test(n)).map(([n, u]) => ({ n: n.replace(/ \(Anime only\)/, ''), aliases: [], v: [(NAT.find(([k]) => n.includes(k)) || [0, 'Autre'])[1], top(u.map(vil)) || 'Inconnu', u.length, /Anime only/.test(n) ? 'Oui' : 'Non'] }));
  const seenT = new Set(); const TT = T.filter(x => !seenT.has(norm(x.n)) && seenT.add(norm(x.n)));
  const tp = popFromScores(TT, x => x.v[2]); TT.forEach((x, i) => x.pop = tp[i]);
  writeCategory('naruto', 'techniques', { label: 'Techniques', cols: [{ key: 'nature', label: 'Nature', type: 'eq' }, { key: 'village', label: 'Village des utilisateurs', type: 'eq' }, { key: 'users', label: "Nombre d'utilisateurs", type: 'num' }, { key: 'anime', label: 'Anime seulement', type: 'eq' }], note: 'Techniques utilisées par au moins 3 personnages. Noms en anglais (source).', sources: [{ name: 'Dattebayo API', url: 'https://dattebayo-api.onrender.com' }], entries: TT });
}

// ---------- Harry Potter : potions (PotterDB)
if (on('hp')) {
  console.log('Harry Potter (potions)');
  const rows = []; for (let p = 1; p <= 2; p++) rows.push(...(await get(`https://api.potterdb.com/v1/potions?page[size]=100&page[number]=${p}`)).data.map(d => d.attributes));
  const lvl = s => /advanced/i.test(s || '') ? 'Avancé' : /moderate/i.test(s || '') ? 'Modéré' : /ordinary/i.test(s || '') ? 'Niveau B.U.S.E.' : /beginner/i.test(s || '') ? 'Débutant' : null;
  const COL = [['green', 'Vert'], ['blue', 'Bleu'], ['red', 'Rouge'], ['yellow', 'Jaune'], ['pink', 'Rose'], ['purple', 'Violet'], ['black', 'Noir'], ['white', 'Blanc'], ['silver', 'Argent'], ['gold', 'Or'], ['orange', 'Orange'], ['brown', 'Marron'], ['turquoise', 'Turquoise'], ['teal', 'Turquoise'], ['clear', 'Transparent'], ['colourless', 'Transparent'], ['grey', 'Gris'], ['gray', 'Gris']];
  const P = rows.filter(r => r.name && r.ingredients).map(r => ({ n: r.name, aliases: [], img: r.image || undefined, v: [lvl(r.difficulty) || 'Inconnu', (COL.find(([k]) => (r.characteristics || '').toLowerCase().includes(k)) || [0, 'Inconnu'])[1], r.ingredients.split(',').length, r.inventors ? 'Oui' : 'Non', r.side_effects ? 'Oui' : 'Non'], w: r.wiki ? 1 : 0, len: r.ingredients.length }));
  const pp = popFromScores(P, x => x.w * 100 + x.len); P.forEach((x, i) => { x.pop = pp[i]; delete x.w; delete x.len; });
  writeCategory('hp', 'potions', { label: 'Potions', cols: [{ key: 'diff', label: 'Difficulté', type: 'eq' }, { key: 'coul', label: 'Couleur', type: 'eq' }, { key: 'ingr', label: "Nombre d'ingrédients", type: 'num' }, { key: 'inv', label: 'Inventeur connu', type: 'eq' }, { key: 'effet', label: 'Effets secondaires', type: 'eq' }], note: "Noms en anglais (source PotterDB). Seules les potions avec une liste d'ingrédients sont retenues.", sources: [{ name: 'PotterDB', url: 'https://potterdb.com' }], entries: P });
}

// ---------- MCU : films et séries (table saisie à la main)
if (on('mcu')) {
  console.log('MCU (films et séries)');
  const W = man('mcu_works.json').map(([n, t, ph, y, d, h]) => ({ n, aliases: [], v: [t, ph, y, d, h], pop: +(1 - (ph - 1) * 0.12 - (t === 'Série' ? 0.2 : 0)).toFixed(3) }));
  writeCategory('mcu', 'oeuvres', { label: 'Films et séries', cols: [{ key: 'type', label: 'Type', type: 'eq' }, { key: 'phase', label: 'Phase', type: 'num' }, { key: 'annee', label: 'Année', type: 'num' }, { key: 'real', label: 'Réalisation', type: 'eq' }, { key: 'heros', label: 'Héros principal', type: 'eq' }], note: "Saisie manuelle jusqu'à fin 2025 (séries : réalisation du projet ou des premiers épisodes).", sources: [{ name: 'Saisie manuelle (MCU Wiki, Wikipédia)', url: '' }], entries: W });
}

// ---------- One Piece : arcs (API One Piece)
if (on('onepiece')) {
  console.log('One Piece (arcs)');
  const arcs = await get('https://api.api-onepiece.com/v2/arcs/fr');
  const startOf = s => +(String(s || '').match(/\d+/)?.[0]) || 0;
  const A = arcs.map(a => ({ n: a.title.replace(/^Arc /, ''), aliases: [a.title], v: [a.saga.title, +a.saga.saga_number, startOf(a.saga.saga_chapitre), startOf(a.saga.saga_episode), a.id] }));
  const ap = popFromScores(A, x => 100 - x.v[4]); A.forEach((x, i) => x.pop = ap[i]);
  writeCategory('onepiece', 'arcs', { label: 'Arcs', cols: [{ key: 'saga', label: 'Saga', type: 'eq' }, { key: 'nsaga', label: 'N° de saga', type: 'num' }, { key: 'chap', label: 'Chapitre de début de la saga', type: 'num', fmt: 'chap' }, { key: 'ep', label: 'Épisode de début de la saga', type: 'num' }, { key: 'ordre', label: "Ordre de l'arc", type: 'num' }], note: 'Les chapitres et épisodes sont ceux de la saga (la source ne détaille pas chaque arc).', sources: [{ name: 'API One Piece (api-onepiece.com)', url: 'https://api-onepiece.com' }], entries: A });
}

// ---------- Football : sélections nationales (table saisie à la main, jusqu'à la Coupe du monde 2022)
if (on('foot')) {
  console.log('Football (sélections)');
  const ORD = ['Phase de groupes', '8es de finale', 'Quarts de finale', 'Demi-finales', 'Finale', 'Vainqueur'];
  const T = man('wc_teams.json').map(([n, c, w, f, b]) => ({ n, aliases: [], v: [c, w, f, b], s: w * 10 + f * 3 + ORD.indexOf(b) }));
  const tp = popFromScores(T, x => x.s); T.forEach((x, i) => { x.pop = tp[i]; delete x.s; });
  writeCategory('foot', 'selections', { label: 'Sélections', cols: [{ key: 'cont', label: 'Continent', type: 'eq', groups: { 'Amérique du Sud': 'Amériques', 'Amérique du Nord': 'Amériques' } }, { key: 'titres', label: 'Coupes du monde gagnées', type: 'num' }, { key: 'finales', label: 'Finales jouées', type: 'num' }, { key: 'best', label: 'Meilleur résultat', type: 'ord', order: ORD }], note: "Palmarès de Coupe du monde masculine jusqu'à l'édition 2022 (hors édition 2026). Tchécoslovaquie → République tchèque, Yougoslavie → Serbie, URSS → Russie.", sources: [{ name: 'Saisie manuelle (FIFA, Wikipédia)', url: '' }], entries: T });
}
