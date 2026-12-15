// Les Simpson : tableau saisi à la main (classé du plus au moins connu) + images du wiki simpsons.fandom.com.
import { buildCast } from '../lib/cast.mjs';

const F = 'Famille Simpson', S = 'École', C = 'Centrale nucléaire', T = 'Taverne de Moe', V = 'Voisins', W = 'Ville de Springfield', M = 'Médias et spectacle', X = 'Autres';
const H = 'Homme', Fe = 'Femme', Na = 'Non humain';
const DC = 'Dan Castellaneta', JK = 'Julie Kavner', NC = 'Nancy Cartwright', YS = 'Yeardley Smith', HA = 'Hank Azaria', HS = 'Harry Shearer', PH = 'Pamela Hayden', TM = 'Tress MacNeille', MR = 'Maggie Roswell', MW = 'Marcia Wallace', RT = 'Russi Taylor', PHa = 'Phil Hartman';
// [nom, alias (séparés par ;), groupe, sexe, âge (0 = inconnu), cheveux, année d'apparition (approx.), doubleur VO]
const R = [
  ['Homer Simpson', 'Homer', F, H, 39, 'Chauve', 1987, DC], ['Bart Simpson', 'Bart', F, H, 10, 'Jaune', 1987, NC], ['Marge Simpson', 'Marge', F, Fe, 36, 'Bleu', 1987, JK], ['Lisa Simpson', 'Lisa', F, Fe, 8, 'Jaune', 1987, YS], ['Maggie Simpson', 'Maggie', F, Fe, 1, 'Jaune', 1987, 'Aucun'],
  ['Abraham Simpson', 'Grand-père Simpson;Abe;Grampa', F, H, 83, 'Blanc', 1989, DC], ['Ned Flanders', 'Ned', V, H, 60, 'Brun', 1989, HS], ['Moe Szyslak', 'Moe', T, H, 45, 'Noir', 1989, HA], ['Montgomery Burns', 'M. Burns;Mr Burns;Burns', C, H, 104, 'Chauve', 1989, HS], ['Waylon Smithers', 'Smithers', C, H, 40, 'Gris', 1989, HS],
  ['Krusty le clown', 'Krusty;Krusty the Clown', M, H, 50, 'Vert', 1989, DC], ['Milhouse Van Houten', 'Milhouse', S, H, 10, 'Bleu', 1989, PH], ['Seymour Skinner', 'Principal Skinner;Skinner', S, H, 44, 'Gris', 1990, HS], ['Chef Wiggum', 'Clancy Wiggum;Wiggum', W, H, 43, 'Noir', 1989, HA], ['Ralph Wiggum', 'Ralph', S, H, 8, 'Brun', 1990, NC],
  ['Barney Gumble', 'Barney', T, H, 40, 'Brun', 1989, DC], ['Apu Nahasapeemapetilon', 'Apu', W, H, 40, 'Noir', 1990, HA], ['Nelson Muntz', 'Nelson', S, H, 10, 'Brun', 1990, NC], ['Edna Krabappel', 'Mme Krabappel;Edna', S, Fe, 49, 'Bleu', 1989, MW], ['Tahiti Bob', 'Sideshow Bob;Bob Terwilliger;Bob le Rouquin', M, H, 45, 'Roux', 1990, 'Kelsey Grammer'],
  ['Patty Bouvier', 'Patty', F, Fe, 40, 'Gris', 1989, JK], ['Selma Bouvier', 'Selma', F, Fe, 40, 'Gris', 1989, JK], ['Lenny Leonard', 'Lenny', C, H, 40, 'Noir', 1989, HS], ['Carl Carlson', 'Carl', C, H, 40, 'Noir', 1989, HA], ['Docteur Hibbert', 'Julius Hibbert;Dr Hibbert;Dr Julius Hibbert', W, H, 50, 'Noir', 1990, HS],
  ['Docteur Nick', 'Nick Riviera;Dr Nick;Dr Riviera', W, H, 45, 'Brun', 1991, HA], ['Révérend Lovejoy', 'Timothy Lovejoy;Reverend Lovejoy', W, H, 50, 'Gris', 1990, HS], ['Willie le jardinier', 'Groundskeeper Willie;Willie', S, H, 50, 'Roux', 1990, DC], ['Martin Prince', 'Martin', S, H, 10, 'Brun', 1990, RT], ['Professeur Frink', 'Frink;Professor Frink', W, H, 50, 'Brun', 1991, HA],
  ['Le Vendeur de BD', 'Comic Book Guy;Jeff Albertson', W, H, 40, 'Brun', 1991, HA], ['Maire Quimby', 'Joe Quimby;Mayor Quimby;Quimby', W, H, 55, 'Brun', 1990, DC], ['Kent Brockman', 'Brockman', M, H, 50, 'Gris', 1989, HS], ['Fat Tony', 'Gros Tony;Anthony DAmico', X, H, 50, 'Noir', 1991, 'Joe Mantegna'], ['Troy McClure', 'McClure', M, H, 50, 'Blond', 1990, PHa],
  ['Lionel Hutz', 'Hutz', W, H, 45, 'Brun', 1990, PHa], ['Cletus Spuckler', 'Cletus', X, H, 40, 'Blond', 1992, HA], ['Brandine Spuckler', 'Brandine', X, Fe, 38, 'Blond', 1992, 'Pamela Hayden'], ['Otto Mann', 'Otto', S, H, 25, 'Noir', 1990, HS], ['Jimbo Jones', 'Jimbo', S, H, 10, 'Gris', 1990, PH],
  ['Dolph Starbeam', 'Dolph', S, H, 10, 'Blond', 1990, TM], ['Kearney Zzyzwicz', 'Kearney', S, H, 17, 'Blond', 1990, NC], ['Snake Jailbird', 'Snake', X, H, 30, 'Noir', 1990, HA], ['Maude Flanders', 'Maude', V, Fe, 40, 'Brun', 1990, MR], ['Rod Flanders', 'Rod', V, H, 8, 'Brun', 1990, PH],
  ['Todd Flanders', 'Todd', V, H, 6, 'Brun', 1990, NC], ['Helen Lovejoy', 'Helen', W, Fe, 45, 'Bleu', 1990, MR], ['Hans Moleman', 'Moleman', W, H, 50, 'Chauve', 1991, DC], ['Duffman', 'Barry Duffman', M, H, 40, 'Blond', 1994, HA], ['Agnes Skinner', 'Agnes;Mère de Skinner', S, Fe, 80, 'Gris', 1990, TM],
  ['Surintendant Chalmers', 'Chalmers;Superintendent Chalmers', S, H, 55, 'Gris', 1990, HA], ['Rainier Wolfcastle', 'McBain;Wolfcastle', M, H, 50, 'Brun', 1991, HS], ['Mona Simpson', 'Mona', F, Fe, 70, 'Gris', 1991, 'Glenn Close'], ['Herb Powell', 'Herbert Powell;Herb', F, H, 50, 'Brun', 1991, 'Danny DeVito'], ['Jacqueline Bouvier', 'Jackie Bouvier;Mère de Marge', F, Fe, 80, 'Gris', 1989, JK],
  ['Luann Van Houten', 'Luann', S, Fe, 40, 'Bleu', 1990, MR], ['Kirk Van Houten', 'Kirk', S, H, 40, 'Brun', 1990, HA], ['Gil Gunderson', 'Gil', X, H, 50, 'Gris', 1991, DC], ['Disco Stu', 'Stu', X, H, 40, 'Brun', 1992, HA], ['Homme Abeille', 'Bumblebee Man;Bumblebee Guy', M, H, 40, 'Noir', 1992, HA],
  ['Sherri Mackleberry', 'Sherri;Sherri et Terri', S, Fe, 8, 'Brun', 1990, RT], ['Terri Mackleberry', 'Terri', S, Fe, 8, 'Brun', 1990, RT], ['Dame de la cantine Doris', 'Lunchlady Doris;Doris', S, Fe, 60, 'Gris', 1990, TM], ['Wendell Borton', 'Wendell', S, H, 10, 'Brun', 1990, RT], ['Sideshow Mel', 'Mel', M, H, 45, 'Noir', 1990, DC],
  ['Itchy', 'Itchy et Scratchy', M, Na, 0, 'Bleu', 1989, DC], ['Scratchy', 'Itchy et Scratchy', M, Na, 0, 'Noir', 1989, HA], ['Kang', 'Kang et Kodos', X, Na, 0, 'Aucun', 1990, DC], ['Kodos', 'Kang et Kodos', X, Na, 0, 'Aucun', 1990, HS], ['Jasper Beardley', 'Jasper', W, H, 80, 'Chauve', 1990, HS],
  ['Manjula Nahasapeemapetilon', 'Manjula', W, Fe, 40, 'Noir', 1996, 'Jan Hooks'], ['Artie Ziff', 'Artie', X, H, 40, 'Brun', 1992, 'Jon Lovitz'], ['Ruth Powers', 'Ruth', V, Fe, 40, 'Brun', 1991, 'Pamela Hayden'],
].map(([n, al, g, s, age, hair, yr, voice]) => ({ n, al: al ? al.split(';') : [], v: [g, s, age, hair, yr, voice] }));

export async function run() {
  console.log('Les Simpson');
  const hairs = [...new Set(R.map(r => r.v[3]))];
  await buildCast({
    universe: 'simpsons', id: 'perso', label: 'Personnages', host: 'simpsons.fandom.com', hint: 'Simpsons',
    rows: R,
    cols: [
      { key: 'groupe', label: 'Groupe', type: 'eq' }, { key: 'sexe', label: 'Sexe', type: 'eq' }, { key: 'age', label: 'Âge', type: 'num', fmt: 'dash0' },
      { key: 'cheveux', label: 'Cheveux', type: 'eq' }, { key: 'annee', label: 'Apparition (année)', type: 'num' }, { key: 'doubleur', label: 'Voix (VO)', type: 'eq' },
    ],
    note: "Saisie manuelle : âges et années d'apparition approximatifs, doubleurs de la version originale (anglaise). Classé du plus au moins connu.",
    sources: [{ name: 'Saisie manuelle', url: '' }, { name: 'Images : Simpsons Wiki (Fandom, CC BY-SA)', url: 'https://simpsons.fandom.com', licence: 'CC BY-SA' }],
  });
  void hairs;
}
if (process.argv[1].endsWith('simpsons.mjs')) await run();
