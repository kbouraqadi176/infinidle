// Refuse la construction si une chaîne interdite apparaît dans les données PRIMA publiées.
// La liste est encodée (base64) : ce dépôt est public, elle ne doit pas se lire d'un coup d'œil.
// Usage : node scripts/prima/antispoiler.mjs  (lancé aussi par la construction et par validate.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const B = s => Buffer.from(s, 'base64').toString('utf8');
// chaînes cherchées n'importe où (après suppression des accents et de la casse)
const ANY = ['dmluY2Vuem8=', 'bW9yZW5uaQ==', 'cmV5ZXMgZG9zIHNhbnRvcw==', 'ZG9zIHNhbnRvcw==', 'Zy5pLnM=', 'Ni03', 'dmVuZGV1cg==', 'aHllbmU=', 'ZmF1dGV1aWw=', 'bWFzcXVl', 'ZGUgbG9yZW56'].map(B);
// mots entiers seulement (sinon « Regista » ou « fondateur » seraient refusés)
const WORD = ['Z2lz', 'Zm9uZGE=', 'Y29hY2ggZm9uZGF0ZXVy'].map(B);

const plain = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function findSpoilers(text) {
  const t = plain(text);
  return [...ANY.filter(w => t.includes(w)), ...WORD.filter(w => new RegExp('(^|[^a-z])' + w + '([^a-z]|$)').test(t))];
}
export const FILES = ['public/data/prima/perso.json', 'public/data/quotes.json', 'scripts/manual/prima.txt'];
export function checkFiles() {
  const bad = [];
  for (const f of FILES) {
    const p = path.join(ROOT, f); if (!fs.existsSync(p)) continue;
    let text = fs.readFileSync(p, 'utf8');
    if (f.endsWith('quotes.json')) text = JSON.stringify(JSON.parse(text).prima || []);
    const hits = findSpoilers(text); if (hits.length) bad.push(`${f} : ${hits.length} chaîne(s) interdite(s) : ${hits.join(', ')}`);
  }
  const dir = path.join(ROOT, 'public/images/prima');
  if (fs.existsSync(dir)) for (const n of fs.readdirSync(dir)) if (n.endsWith('.webp') && findSpoilers(n).length) bad.push('nom de fichier interdit : ' + n);
  return bad;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const bad = checkFiles();
  if (bad.length) { console.error('✘ Anti-spoiler :\n  ' + bad.join('\n  ')); process.exit(1); }
  console.log('✔ Anti-spoiler : aucune chaîne interdite.');
}
