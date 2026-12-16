// PRIMA Origins : construit public/data/prima/perso.json à partir de scripts/manual/prima.txt (table tenue à la main,
// déjà expurgée des secrets de l'intrigue), puis passe le contrôle anti-spoiler. Ne lit jamais les sources du manga.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, OUT, writeCategory, norm } from '../lib/common.mjs';
import { findSpoilers } from '../prima/antispoiler.mjs';

const CONT = {
  Europe: ['Française', 'Belge', 'Espagnole', 'Russe', 'Italienne', 'Allemande', 'Anglaise', 'Varkienne'],
  'Amérique du Sud': ['Argentine', 'Brésilienne'], Afrique: ['Marocaine', 'Sénégalaise'], Asie: ['Japonaise'],
};
const NAT = { 'Franco-marocaine': ['Française', 'Marocaine'], 'Franco-japonaise': ['Française', 'Japonaise'], 'Italienne et espagnole': ['Italienne', 'Espagnole'] };
const ROLES = { Joueur: 'Terrain', Gardien: 'Terrain', 'Entraîneur': 'Encadrement', 'Staff PRIMA': 'Encadrement', 'Médecin': 'Encadrement', Famille: 'Proches', Civil: 'Proches' };

const lines = fs.readFileSync(path.join(ROOT, 'scripts', 'manual', 'prima.txt'), 'utf8').split('\n').map(l => l.trim()).filter(l => l && l[0] !== '#');
const errors = [], ids = new Set(), names = new Set();
const entries = lines.map((line, i) => {
  const c = line.split('|').map(s => s.trim()); const [id, n, genre, age, role, aff, nat, totem, al = ''] = c;
  if (c.length < 8 || c.slice(0, 8).some(x => !x)) errors.push('colonne vide : ' + line);
  if (ids.has(id) || names.has(norm(n))) errors.push('doublon : ' + id + ' / ' + n); ids.add(id); names.add(norm(n));
  if (!['Homme', 'Femme', 'Autre', 'Inconnu'].includes(genre)) errors.push('genre non normalisé : ' + id);
  if (age !== 'Inconnu' && !/^\d+$/.test(age)) errors.push('âge non normalisé : ' + id);
  const list = NAT[nat] || [nat];
  if (list.some(x => x !== 'Inconnue' && !Object.values(CONT).flat().includes(x))) errors.push('nationalité inconnue de la table : ' + nat);
  // le totem n'est pas une colonne (unique, il ne donne aucun indice) : il sert seulement à la recherche
  const alias = [...(al ? al.split(';') : []), ...(['Inconnu', 'Aucun'].includes(totem) ? [] : [totem])].map(s => s.trim()).filter(Boolean);
  const e = { n, aliases: [...new Set(alias)], pop: +(1 - i / Math.max(1, lines.length - 1)).toFixed(4),
    v: [genre, age === 'Inconnu' ? 'Inconnu' : +age, role, aff.split(';').map(s => s.trim()), list] };
  // Le CF reste une silhouette noire, même si un fichier était déposé à son nom.
  if (id === 'cf') { e.mystery = true; e.nopic = true; }
  // seul un fichier présent est demandé (un fichier absent ferait une erreur 404 dans le navigateur)
  else if (fs.existsSync(path.join(ROOT, 'public', 'images', 'prima', id + '.webp'))) e.img = `images/prima/${id}.webp`;
  else e.nopic = true;
  e.id = id;
  return e;
});
if (errors.length) { console.error('✘ PRIMA :\n  ' + errors.join('\n  ')); process.exit(1); }
const hits = findSpoilers(JSON.stringify(entries));
if (hits.length) { console.error('✘ PRIMA anti-spoiler, chaîne(s) interdite(s) : ' + hits.join(', ') + '. Rien n\'a été écrit.'); process.exit(1); }

const groups = {}; for (const [k, v] of Object.entries(CONT)) for (const x of v) groups[x] = k;
fs.mkdirSync(path.join(OUT, 'prima'), { recursive: true });
// liste des personnages sans illustration (non versionnée) : les descriptions déjà écrites à la main sont conservées
const liste = path.join(ROOT, 'public', 'images', 'prima', 'MANQUANTS.md');
const notes = {};
if (fs.existsSync(liste)) for (const l of fs.readFileSync(liste, 'utf8').split(/\r?\n/)) { const m = l.match(/^\| .+? \| `(.+?)` \| (.+) \|$/); if (m) notes[m[1]] = m[2]; }
const manque = entries.filter(e => e.nopic && !e.mystery);
fs.mkdirSync(path.dirname(liste), { recursive: true });
fs.writeFileSync(liste, `# Personnages sans illustration (${manque.length})\n\nDépose \`<identifiant>.webp\` (carré, 400×400) dans ce dossier puis lance \`node scripts/universes/prima.mjs\` et \`node scripts/build_manifest.mjs\`.\nUn portrait existant se remplace sans rien relancer. Le CF reste une silhouette noire. Ce fichier n'est pas versionné.\n\n| Personnage | Identifiant | Ce que disent les fiches |\n|---|---|---|\n` + manque.map(e => `| ${e.n} | \`${e.id}\` | ${notes[e.id] || 'aucune description physique trouvée.'} |`).join('\n') + '\n');
for (const e of entries) delete e.id;
writeCategory('prima', 'perso', {
  label: 'Personnages',
  cols: [
    { key: 'genre', label: 'Genre', type: 'eq' },
    { key: 'age', label: 'Âge', type: 'num' },
    { key: 'role', label: 'Rôle', type: 'eq', groups: ROLES },
    { key: 'affil', label: 'Affiliation', type: 'multi' },
    { key: 'nat', label: 'Nationalité', type: 'multi', groups },
  ],
  note: 'Âges en 2026. « Inconnu » : non précisé, ou tenu secret pour ne rien dévoiler.',
  sources: [{ name: 'Dossier de création de PRIMA Origins', note: 'manga original en cours d\'écriture' }],
  imageCredit: 'Illustrations de PRIMA Origins, fournies par son auteur.',
  entries,
});
const sans = entries.filter(e => e.nopic).length;
console.log(`  PRIMA : ${entries.length} personnages, ${entries.length - sans} illustrés, ${sans} sans illustration.`);
