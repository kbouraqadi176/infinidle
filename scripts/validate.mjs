// Validation des JSON : doublons, attributs vides, types, libellés incohérents, part d'« Inconnu ».
import fs from 'node:fs';
import path from 'node:path';
import { OUT, norm } from './lib/common.mjs';
import { checkFiles } from './prima/antispoiler.mjs';
const man = JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.json'), 'utf8'));
let errors = 0, warns = 0; const rows = [];
const E = (m) => { errors++; console.error('  ✘ ' + m); }, W = (m) => { warns++; console.warn('  ⚠ ' + m); };
const empty = v => v === undefined || v === null || v === '' || (typeof v === 'number' && !Number.isFinite(v)) || (Array.isArray(v) && (!v.length || v.some(x => typeof x !== 'string' || !x.trim())));
for (const u of man.universes) for (const c of u.cats) {
  const tag = `${u.id}/${c.id}`; const d = JSON.parse(fs.readFileSync(path.join(OUT, u.id, c.id + '.json'), 'utf8'));
  const e0 = errors, seen = new Map(), names = new Set(d.entries.map(x => norm(x.n)));
  d.entries.forEach(x => {
    const k = norm(x.n); if (!k) E(`${tag}: nom vide ${JSON.stringify(x.n)}`);
    if (seen.has(x.n)) E(`${tag}: doublon exact « ${x.n} »`); else if (seen.has(k)) W(`${tag}: noms qui se normalisent pareil « ${x.n} » / « ${seen.get(k)} »`); seen.set(x.n, 1); seen.set(k, x.n);
    if (x.v.length !== d.cols.length) E(`${tag}: « ${x.n} » a ${x.v.length} valeurs pour ${d.cols.length} colonnes`);
    x.v.forEach((v, i) => { const col = d.cols[i]; if (!col) return;
      if (empty(v)) E(`${tag}: « ${x.n} » attribut vide (${col.label}) — utiliser « Inconnu »`);
      else if (col.type === 'num' && typeof v !== 'number' && v !== 'Inconnu') E(`${tag}: « ${x.n} » ${col.label} devrait être un nombre`);
      else if (col.type === 'multi' && !Array.isArray(v)) E(`${tag}: « ${x.n} » ${col.label} devrait être une liste`);
      else if (col.type === 'eq' && typeof v !== 'string') E(`${tag}: « ${x.n} » ${col.label} devrait être un texte`); });
    if (!(x.pop >= 0 && x.pop <= 1)) E(`${tag}: « ${x.n} » popularité invalide`);
    for (const a of x.aliases || []) if (names.has(norm(a)) && norm(a) !== k) W(`${tag}: alias « ${a} » de « ${x.n} » = nom d'une autre entrée`);
  });
  // libellés incohérents : même texte normalisé écrit de deux façons ; part d'« Inconnu »
  const unk = [];
  d.cols.forEach((col, i) => {
    if (col.type === 'num') return;
    const vals = d.entries.flatMap(x => col.type === 'multi' ? x.v[i] : [x.v[i]]);
    const by = new Map(); vals.forEach(v => { const k = norm(v); (by.get(k) || by.set(k, new Set()).get(k)).add(v); });
    for (const s of by.values()) if (s.size > 1) W(`${tag}: ${col.label} : libellés proches ${[...s].map(x => `« ${x} »`).join(' / ')}`);
    const nu = vals.filter(v => /^inconnu/i.test(v)).length / d.entries.length; if (nu > 0.25) unk.push(`${col.label} ${Math.round(nu * 100)}%`);
  });
  if (unk.length) W(`${tag}: forte part d'« Inconnu » : ${unk.join(', ')}`);
  rows.push([tag, d.entries.length, d.cols.length, errors === e0 ? 'OK' : 'ERREURS']);
}
for (const b of checkFiles()) E('anti-spoiler PRIMA : ' + b);
console.log('\nCatégorie'.padEnd(22) + 'Entrées'.padEnd(9) + 'Colonnes  État');
for (const r of rows) console.log(r[0].padEnd(21) + String(r[1]).padEnd(9) + String(r[2]).padEnd(10) + r[3]);
console.log(`\n${rows.length} catégories, ${rows.reduce((a, r) => a + r[1], 0)} entrées, ${errors} erreur(s), ${warns} avertissement(s).`);
process.exit(errors ? 1 : 0);
