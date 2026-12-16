// Relance tous les scripts de données (ou ceux passés en argument : node scripts/update_all.mjs foot pokemon),
// puis reconstruit le manifeste et valide. Un univers en échec garde ses anciens JSON.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { ROOT } from './lib/common.mjs';
const ALL = { prima: ['prima'], lol: ['lol', 'extras:lol'], valorant: ['valorant'], mcu: ['mcu', 'extras:mcu'], onepiece: ['onepiece', 'extras:onepiece'], naruto: ['naruto', 'extras:naruto'], hp: ['hp', 'extras:hp'], foot: ['football', 'football_all', 'extras:foot'], pokemon: ['pokemon', 'extras:pokemon'], disney: ['disney'], fairytail: ['fairytail'], dragonball: ['dragonball'], heroes: ['heroes'], jeux: ['jeux'], simpsons: ['simpsons'], rickmorty: ['rickmorty'], malcolm: ['malcolm'], labyrinthe: ['labyrinthe'], youtubeurs: ['youtubeurs'], mha: ['mha'] };
const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ALL);
const failed = [];
for (const u of want) for (const s of ALL[u] || []) {
  try { execFileSync('node', [path.join(ROOT, 'scripts', 'universes', s.split(':')[0] + '.mjs'), ...s.split(':').slice(1)], { stdio: 'inherit' }); }
  catch (e) { failed.push(s); console.error(`✘ ${s} a échoué : les anciennes données sont conservées.`); }
}
execFileSync('node', [path.join(ROOT, 'scripts', 'build_manifest.mjs')], { stdio: 'inherit' });
try { execFileSync('node', [path.join(ROOT, 'scripts', 'validate.mjs')], { stdio: 'inherit' }); } catch { failed.push('validate'); }
if (failed.length) { console.error('Échecs :', failed.join(', ')); process.exit(1); }
