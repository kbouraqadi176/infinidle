// Disney : Disney API (personnages) + table manuelle des films (scripts/manual/disney_films.json).
import fs from 'node:fs';
import path from 'node:path';
import { get, writeCategory, popFromScores, norm, ROOT } from '../lib/common.mjs';

const A = 'Studios Disney', P = 'Pixar', L = 'Prises de vues réelles', S = 'Séries Disney';
const RULES = [
  [/Toy Story|Lightyear/, 'Toy Story', P], [/Finding (Nemo|Dory)/, 'Nemo et Dory', P], [/Incredibles/, 'Les Indestructibles', P], [/\bCars\b|Planes/, 'Cars et Planes', P], [/Monsters/, 'Monstres & Cie', P], [/Inside Out/, 'Vice-versa', P],
  [/Coco|\bSoul\b|\bUp\b|WALL|Ratatouille|\bBrave\b|\bLuca\b|Onward|Turning Red|Bug's Life|Elemental|Good Dinosaur/, 'Autres films Pixar', P],
  [/Lion King|Lion Guard|Mufasa/, 'Le Roi lion', A], [/Frozen/, 'La Reine des neiges', A], [/Aladdin/, 'Aladdin', A], [/Little Mermaid/, 'La Petite Sirène', A], [/Beauty and the Beast/, 'La Belle et la Bête', A], [/Cinderella/, 'Cendrillon', A], [/Sleeping Beauty|Maleficent/, 'La Belle au bois dormant', A], [/Snow White/, 'Blanche-Neige', A],
  [/Peter Pan|Pirate Fairy|Tinker ?Bell|Secret of the Wings|Pixie Hollow|Neverland/, 'Peter Pan et la Fée Clochette', A], [/Winnie|Pooh|Tigger|Piglet|Heffalump/, 'Winnie l\'ourson', A], [/Jungle Book/, 'Le Livre de la jungle', A], [/Hercules/, 'Hercule', A], [/Mulan/, 'Mulan', A], [/Tangled|Rapunzel/, 'Raiponce', A], [/Lilo|Stitch/, 'Lilo & Stitch', A], [/Moana/, 'Vaiana', A],
  [/Zootopia|Zootropolis/, 'Zootopie', A], [/Wreck-It|Ralph/, 'Les Mondes de Ralph', A], [/Big Hero/, 'Les Nouveaux Héros', A], [/Encanto/, 'Encanto', A], [/Alice/, 'Alice au pays des merveilles', A], [/Pinocchio/, 'Pinocchio', A], [/Bambi/, 'Bambi', A], [/Dumbo/, 'Dumbo', A], [/Dalmatians|Cruella/, 'Les 101 Dalmatiens', A],
  [/Mickey|Donald|Goofy|Minnie|House of Mouse|Fantasia|Pluto/, 'Mickey et ses amis', A], [/Princess and the Frog/, 'La Princesse et la Grenouille', A], [/Pocahontas/, 'Pocahontas', A], [/Hunchback/, 'Le Bossu de Notre-Dame', A], [/Tarzan/, 'Tarzan', A], [/Robin Hood/, 'Robin des Bois', A], [/Aristocats/, 'Les Aristochats', A], [/Rescuers/, 'Bernard et Bianca', A], [/Lady and the Tramp/, 'La Belle et le Clochard', A],
  [/Fox and the Hound|Home on the Range|Brother Bear|Emperor's New Groove|Atlantis|Treasure Planet|Meet the Robinsons|\bBolt\b|Chicken Little|Black Cauldron|Oliver & Company|Sword in the Stone|Great Mouse Detective|Raya/, 'Autres classiques animés', A], [/Nightmare Before Christmas/, 'L\'Étrange Noël de Mr. Jack', A],
  [/Pirates of the Caribbean/, 'Pirates des Caraïbes', L], [/Roger Rabbit/, 'Roger Rabbit', L], [/Hocus Pocus|Haunted Mansion|Mary Poppins|Bedknobs|Narnia|Enchanted|Disenchanted|Chip 'n Dale|Beverly Hills Chihuahua/, 'Films en prises de vues réelles', L],
  [/Phineas|Descendants|Recess|Proud Family|Sofia the First|Elena|Gravity Falls|Kim Possible|Star vs|DuckTales|Gargoyles|Darkwing|TaleSpin|Gummi|Wizards of Waverly|Jessie/, 'Séries Disney', S],
];
const FR = { 'Mickey Mouse': 'Mickey Mouse', 'Donald Duck': 'Donald Duck', Goofy: 'Dingo', 'Minnie Mouse': 'Minnie Mouse', Pluto: 'Pluto', 'Daisy Duck': 'Daisy Duck', 'Snow White': 'Blanche-Neige', Cinderella: 'Cendrillon', Aurora: 'Aurore', Ariel: 'Ariel', Belle: 'Belle', Jasmine: 'Jasmine', Pocahontas: 'Pocahontas', Mulan: 'Mulan', Tiana: 'Tiana', Rapunzel: 'Raiponce', Merida: 'Mérida', Moana: 'Vaiana', Elsa: 'Elsa', Anna: 'Anna', Olaf: 'Olaf', Kristoff: 'Kristoff', Sven: 'Sven', 'Peter Pan': 'Peter Pan', 'Captain Hook': 'Capitaine Crochet', 'Tinker Bell': 'Fée Clochette', 'Winnie the Pooh': "Winnie l'ourson", Eeyore: 'Bourriquet', Tigger: 'Tigrou', Piglet: 'Porcinet', Simba: 'Simba', Scar: 'Scar', Timon: 'Timon', Pumbaa: 'Pumbaa', Nala: 'Nala', Mufasa: 'Mufasa', Rafiki: 'Rafiki', Genie: 'Génie', Jafar: 'Jafar', Maleficent: 'Maléfique', 'Cruella de Vil': "Cruella d'Enfer", Ursula: 'Ursula', Gaston: 'Gaston', 'Buzz Lightyear': "Buzz l'Éclair", Woody: 'Woody', Nemo: 'Nemo', Dory: 'Dory', 'WALL-E': 'WALL-E', Stitch: 'Stitch', Lilo: 'Lilo', Mowgli: 'Mowgli', Baloo: 'Baloo', Bagheera: 'Bagheera', 'Shere Khan': 'Shere Khan', Dumbo: 'Dumbo', Bambi: 'Bambi', Pinocchio: 'Pinocchio', 'Jiminy Cricket': 'Jiminy Cricket', Alice: 'Alice', 'Cheshire Cat': 'Chat du Cheshire', 'Mad Hatter': 'Chapelier fou', 'Queen of Hearts': 'Reine de Cœur', Hercules: 'Hercule', Megara: 'Mégara', Hades: 'Hadès', Tarzan: 'Tarzan', Quasimodo: 'Quasimodo', Esmeralda: 'Esmeralda', Frollo: 'Frollo', 'Evil Queen': 'Reine Grimhilde', 'Mother Gothel': 'Mère Gothel', Flynn: 'Flynn Rider', 'Flynn Rider': 'Flynn Rider', Hans: 'Hans', 'Lightning McQueen': 'Flash McQueen', Mater: 'Martin', 'Sulley': 'Sulli', 'Mike Wazowski': 'Bob Razowski', 'Jack Skellington': 'Jack Skellington', 'Jack Sparrow': 'Jack Sparrow', 'Davy Jones': 'Davy Jones', 'Roger Rabbit': 'Roger Rabbit', Baymax: 'Baymax', Hiro: 'Hiro Hamada', Judy: 'Judy Hopps', 'Judy Hopps': 'Judy Hopps', 'Nick Wilde': 'Nick Wilde', Maui: 'Maui', Mirabel: 'Mirabel', Miguel: 'Miguel', Remy: 'Rémy', Carl: 'Carl Fredricksen', Russell: 'Russell', Joy: 'Joie', Sadness: 'Tristesse', Anger: 'Colère', Fear: 'Peur', Disgust: 'Dégoût' };
const sumLen = (...a) => a.reduce((s, x) => s + (x?.length || 0), 0);

export async function run() {
  console.log('Disney');
  const first = await get('https://api.disneyapi.dev/character?page=1&pageSize=1000');
  const all = [...first.data];
  for (let p = 2; p <= first.info.totalPages; p++) all.push(...(await get(`https://api.disneyapi.dev/character?page=${p}&pageSize=1000`)).data);
  const E = []; const seen = new Set();
  for (const c of all) {
    if (!c.imageUrl || !c.name || c.name.length > 40 || /[(),]/.test(c.name)) continue;
    const tally = new Map();
    for (const [list, w] of [[c.films, 4], [c.shortFilms, 1], [c.tvShows, 1]]) for (const t of list || []) { const r = RULES.find(([re]) => re.test(t)); if (r) tally.set(r[1], [(tally.get(r[1]) || [0])[0] + w * (r[1] === 'Mickey et ses amis' ? 0.3 : 1), r[2]]); }
    const best = [...tally.entries()].sort((a, b) => b[1][0] - a[1][0])[0]; if (!best) continue;
    const total = sumLen(c.films, c.shortFilms, c.tvShows, c.videoGames, c.parkAttractions);
    if (total < 4 || (c.films || []).length < 1) continue;
    const n = FR[c.name] || c.name; if (seen.has(norm(n))) continue; seen.add(norm(n));
    E.push({ n, aliases: n !== c.name ? [c.name] : [], img: c.imageUrl.replace(/^http:/, 'https:'), score: total + sumLen(c.allies, c.enemies) * 2, v: [best[0], best[1][1], c.films.length, c.shortFilms.length, c.tvShows.length, c.videoGames.length, c.parkAttractions.length ? 'Oui' : 'Non'], group: best[1][1], franchise: best[0] });
  }
  E.sort((a, b) => b.score - a.score); E.length = Math.min(E.length, 450);
  const pop = popFromScores(E, x => x.score); E.forEach((x, i) => { x.pop = pop[i]; });
  const groups = Object.fromEntries([...new Set(E.map(x => x.franchise))].map(f => [f, E.find(x => x.franchise === f).group]));
  E.forEach(x => { delete x.score; delete x.group; delete x.franchise; });
  writeCategory('disney', 'perso', {
    label: 'Personnages',
    cols: [{ key: 'franchise', label: 'Franchise', type: 'eq', groups }, { key: 'studio', label: 'Type', type: 'eq' }, { key: 'films', label: 'Films', type: 'num' }, { key: 'courts', label: 'Courts-métrages', type: 'num' }, { key: 'series', label: 'Séries TV', type: 'num' }, { key: 'jeux', label: 'Jeux vidéo', type: 'num' }, { key: 'parc', label: 'Attraction de parc', type: 'eq' }],
    note: 'Franchise en orange : même type (studios, Pixar, prises de vues réelles, séries). Seuls les 450 personnages les plus présents (films, séries, jeux, parcs) sont retenus. Noms français pour les plus connus, anglais sinon.',
    sources: [{ name: 'Disney API (disneyapi.dev)', url: 'https://disneyapi.dev' }], entries: E,
  });
  const F = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'manual', 'disney_films.json'), 'utf8')).map(([n, s, y, f, pr]) => ({ n, aliases: [], v: [s, y, f, pr], pop: 0 }));
  const fp = popFromScores(F, x => 2030 - x.v[1] + (x.v[0] === 'Pixar' ? 30 : 0)); F.forEach((x, i) => x.pop = fp[i]);
  writeCategory('disney', 'films', { label: 'Films', cols: [{ key: 'studio', label: 'Studio', type: 'eq' }, { key: 'annee', label: 'Année', type: 'num' }, { key: 'format', label: 'Format', type: 'eq', groups: { 'Animation 2D': 'Animation', 'Animation 3D': 'Animation' } }, { key: 'princesse', label: 'Princesse Disney', type: 'eq' }], note: 'Classiques d\'animation, films Pixar et quelques films en prises de vues réelles. Saisie manuelle (années de sortie en salle).', sources: [{ name: 'Saisie manuelle', url: '' }], entries: F });
}
if (process.argv[1].endsWith('disney.mjs')) await run();
