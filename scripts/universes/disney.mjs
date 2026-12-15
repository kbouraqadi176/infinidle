// Disney : personnages (tableau manuel scripts/manual/disney_persos.txt, images du wiki disney.fandom.com) et films (scripts/manual/disney_films.json).
import fs from 'node:fs';
import path from 'node:path';
import { writeCategory, popFromScores, ROOT } from '../lib/common.mjs';
import { buildCast } from '../lib/cast.mjs';

const ROLE = { P: 'Princesse', H: 'Héros / Héroïne', V: 'Méchant', C: 'Compagnon', S: 'Personnage secondaire' };
const TYPE = { h: 'Humain', a: 'Animal', f: 'Créature fantastique', o: 'Objet / Robot', e: 'Extraterrestre' };
const SEX = { M: 'Homme', F: 'Femme' };

export async function run() {
  console.log('Disney');
  const load = (file, host) => fs.readFileSync(path.join(ROOT, 'scripts', 'manual', file), 'utf8').split(/\r?\n/).filter(Boolean).map(l => {
    const [n, al, r, t, s, y, f] = l.split('|');
    return { n, al: al ? al.split(';') : [], w: n, host, v: [ROLE[r], TYPE[t], SEX[s], +y, f] };
  });
  // Disney+Pixar et DreamWorks entrelacés pour que la popularité reste équilibrée (chaque liste est classée du plus au moins connu)
  const A = load('disney_persos.txt', 'disney.fandom.com'), B = load('dreamworks_persos.txt', 'dreamworks.fandom.com');
  const rows = [...A.map((r, i) => [i / A.length, r]), ...B.map((r, i) => [(i + 0.5) / B.length * 0.9, r])].sort((x, y) => x[0] - y[0]).map(x => x[1]);
  await buildCast({
    universe: 'disney', id: 'perso', label: 'Personnages', host: 'disney.fandom.com', hint: 'Disney', rows,
    cols: [{ key: 'role', label: 'Rôle', type: 'eq' }, { key: 'type', label: 'Type', type: 'eq' }, { key: 'sexe', label: 'Sexe', type: 'eq' }, { key: 'annee', label: '1re apparition', type: 'num' }, { key: 'film', label: 'Film / série d\'origine', type: 'eq' }],
    note: "Saisie manuelle des personnages les plus connus (Disney, Pixar, DreamWorks, quelques films en prises de vues réelles), classés du plus au moins célèbre. « Princesse » = princesses officielles et assimilées. L'année est celle de la première apparition à l'écran.",
    sources: [{ name: 'Saisie manuelle', url: '' }, { name: 'Images : Disney Wiki et DreamWorks Wiki (Fandom, CC BY-SA)', url: 'https://disney.fandom.com', licence: 'CC BY-SA' }],
  });
  const F = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'manual', 'disney_films.json'), 'utf8')).map(([n, s, y, f, pr]) => ({ n, aliases: [], v: [s, y, f, pr], pop: 0 }));
  const fp = popFromScores(F, x => 2030 - x.v[1] + (x.v[0] === 'Pixar' ? 30 : 0)); F.forEach((x, i) => x.pop = fp[i]);
  writeCategory('disney', 'films', { label: 'Films', cols: [{ key: 'studio', label: 'Studio', type: 'eq' }, { key: 'annee', label: 'Année', type: 'num' }, { key: 'format', label: 'Format', type: 'eq', groups: { 'Animation 2D': 'Animation', 'Animation 3D': 'Animation', 'Stop-motion': 'Animation' } }, { key: 'princesse', label: 'Princesse Disney', type: 'eq' }], note: 'Classiques d\'animation Disney, films Pixar et DreamWorks, et quelques films en prises de vues réelles. Saisie manuelle (années de sortie en salle).', sources: [{ name: 'Saisie manuelle', url: '' }], entries: F });
}
if (process.argv[1].endsWith('disney.mjs')) await run();
