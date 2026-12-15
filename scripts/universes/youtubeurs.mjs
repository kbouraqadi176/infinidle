// Youtubeurs et créateurs français : saisie manuelle en paliers (les chiffres exacts changent chaque jour) + images Wikipédia FR.
import { buildCast } from '../lib/cast.mjs';

const ABO = ['< 1 M', '1–3 M', '3–6 M', '6–10 M', '> 10 M'];
const DEB = ['Avant 2010', '2010-2013', '2014-2017', 'Après 2017'];
const [a0, a1, a2, a3, a4] = ABO, [d0, d1, d2, d3] = DEB;
const H = 'Homme', F = 'Femme';
// [nom, titre Wikipédia FR (ou ''), alias, contenu, abonnés, début de la chaîne, sexe, format, plateforme]
const R = [
  ['Squeezie', 'Squeezie', '', 'Divertissement / Gaming', a4, d1, H, 'Solo', 'YouTube'], ['Cyprien', 'Cyprien (humoriste)', 'Cyprien Gaillard', 'Humour', a4, d0, H, 'Solo', 'YouTube'], ['Norman', 'Norman Thavaud', 'Norman fait des vidéos;Norman Thavaud', 'Humour', a4, d1, H, 'Solo', 'YouTube'], ['Tibo InShape', 'Tibo InShape', 'Thibaud Delapart', 'Sport', a4, d1, H, 'Solo', 'YouTube'],
  ['Amixem', 'Amixem', 'Maxime Verdier', 'Divertissement / Gaming', a3, d1, H, 'Solo', 'YouTube'], ['Inoxtag', 'Inoxtag', 'Inès Benazzouz', 'Aventure / Divertissement', a3, d2, H, 'Solo', 'YouTube'], ['Michou', 'Michou (youtubeur)', 'Mickaël Marcq', 'Divertissement / Gaming', a3, d1, H, 'Solo', 'YouTube'], ['McFly et Carlito', 'McFly et Carlito', 'McFly;Carlito;Mcfly et Carlito', 'Humour / Challenges', a3, d1, H, 'Duo', 'YouTube'],
  ['Mister V', 'Mister V', 'Vincent Tirel', 'Humour / Musique', a2, d1, H, 'Solo', 'YouTube'], ['Léna Situations', 'Léna Situations', 'Lena Mahfouf;Lena Situations', 'Lifestyle', a2, d1, F, 'Solo', 'YouTube'], ['Natoo', 'Natoo', 'Nathalie Odzierejko', 'Humour', a2, d1, F, 'Solo', 'YouTube'], ['Joyca', 'Joyca', 'Joyca', 'Divertissement / Gaming', a2, d1, H, 'Solo', 'YouTube'],
  ['Locklear', 'Locklear', 'Antoine Locklear', 'Gaming', a2, d1, H, 'Solo', 'YouTube'], ['Gotaga', 'Gotaga', 'Corentin Houssein', 'Gaming / Streaming', a2, d1, H, 'Solo', 'Twitch'], ['FastGoodCuisine', 'FastGoodCuisine', 'Fast Good Cuisine;Julien', 'Cuisine', a2, d1, H, 'Solo', 'YouTube'], ['ZeratoR', 'ZeratoR', 'Adrien Nougaret', 'Gaming / Streaming', a1, d1, H, 'Solo', 'Twitch'],
  ['Hugo Décrypte', 'Hugo Travers', 'Hugo Travers;Hugo Decrypte', 'Actualité', a1, d2, H, 'Solo', 'YouTube'], ['Dr Nozman', 'Dr Nozman', 'Docteur Nozman;Nozman', 'Science', a1, d1, H, 'Solo', 'YouTube'], ['e-penser', 'e-penser', 'Bruce Benamran;Epenser', 'Science', a1, d1, H, 'Solo', 'YouTube'], ['Micode', 'Michaël Cohen', 'Michael Cohen;Underscore', 'Tech / Science', a1, d1, H, 'Solo', 'YouTube'],
  ['Fabien Olicard', 'Fabien Olicard', 'Olicard', 'Vulgarisation / Mentalisme', a1, d0, H, 'Solo', 'YouTube'], ['Nota Bene', 'Benjamin Brillaud', 'Benjamin Brillaud', 'Histoire', a1, d2, H, 'Solo', 'YouTube'], ['Le Grand JD', 'Le Grand JD', 'JD', 'Humour / Gaming', a1, d1, H, 'Solo', 'YouTube'], ['Antoine Daniel', 'Antoine Daniel', 'What the Cut', 'Humour / Cinéma', a1, d1, H, 'Solo', 'YouTube'],
  ['Salut les Geeks', 'Mathieu Sommet', 'Mathieu Sommet;SLG', 'Humour / Culture geek', a1, d1, H, 'Solo', 'YouTube'], ['DirtyBiology', 'Léo Grasset', 'Léo Grasset', 'Science', a1, d1, H, 'Solo', 'YouTube'], ['Doigby', 'Doigby', '', 'Gaming', a1, d1, H, 'Solo', 'YouTube'], ['Seb', 'Seb la Frite', 'Seb la Frite', 'Gaming', a2, d1, H, 'Solo', 'YouTube'],
  ['Domingo', 'Domingo (youtubeur)', 'Domingo', 'Gaming / Humour', a2, d1, H, 'Solo', 'YouTube'], ['Kameto', 'Kameto', 'Kamel Kebir', 'Streaming / Esport', a0, d2, H, 'Solo', 'Twitch'], ['EnjoyPhoenix', 'EnjoyPhoenix', 'Marie Lopez', 'Lifestyle / Beauté', a2, d1, F, 'Solo', 'YouTube'], ['Studio Bagel', 'Studio Bagel', '', 'Humour (sketchs)', a1, d1, H, 'Groupe', 'YouTube'],
].map(([n, w, al, type, abo, deb, sx, fmt, pf]) => ({ n, w: w || undefined, al: al ? al.split(';') : [], v: [type, abo, deb, sx, fmt, pf] }));

export async function run() {
  console.log('Youtubeurs français');
  await buildCast({
    universe: 'youtubeurs', id: 'createurs', label: 'Créateurs', host: 'fr.wikipedia.org', hint: 'youtubeur',
    rows: R,
    cols: [
      { key: 'type', label: 'Contenu', type: 'eq', groups: Object.fromEntries([...['Divertissement / Gaming', 'Gaming', 'Gaming / Streaming', 'Streaming / Esport', 'Humour / Gaming', 'Aventure / Divertissement'].map(k => [k, 'Gaming et divertissement']), ...['Humour', 'Humour / Musique', 'Humour / Challenges', 'Humour (sketchs)', 'Humour / Cinéma', 'Humour / Culture geek'].map(k => [k, 'Humour']), ...['Science', 'Tech / Science', 'Vulgarisation / Mentalisme', 'Histoire', 'Actualité'].map(k => [k, 'Savoir et actualité']), ...['Lifestyle', 'Lifestyle / Beauté', 'Cuisine', 'Sport'].map(k => [k, 'Lifestyle et sport'])]) }, { key: 'abos', label: 'Abonnés (YouTube)', type: 'ord', order: ABO }, { key: 'debut', label: 'Début de la chaîne', type: 'ord', order: DEB },
      { key: 'sexe', label: 'Sexe', type: 'eq' }, { key: 'format', label: 'Format', type: 'eq' }, { key: 'plateforme', label: 'Plateforme principale', type: 'eq' },
    ],
    note: "Saisie manuelle : les abonnés sont donnés en paliers approximatifs (les chiffres exacts changent chaque jour), le début de la chaîne par période. Liste limitée à des créateurs très connus.",
    sources: [{ name: 'Saisie manuelle', url: '' }, { name: 'Images : Wikipédia (fr)', url: 'https://fr.wikipedia.org', licence: 'selon les fichiers' }],
  });
}
if (process.argv[1].endsWith('youtubeurs.mjs')) await run();
