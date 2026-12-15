// Finalise les JSON de catégorie : espaces nettoyés, libellés harmonisés (même texte = même orthographe),
// noms identiques désambiguïsés, alias dédoublonnés ; puis écrit public/data/manifest.json lu par le jeu.
import fs from 'node:fs';
import path from 'node:path';
import { OUT, norm } from './lib/common.mjs';
import { UNIVERSES } from './universes/_meta.mjs';

// Colonnes retirées parce qu'elles ne donnent presque aucun indice (valeur quasi unique, quasi toujours inconnue ou toujours différente).
// Appliqué ici pour que la suppression survive à chaque régénération des données.
const DROP = {
  'lol/objets': ['evolue'], 'valorant/armes': ['sil'], 'valorant/cartes': ['sites'], 'mcu/perso': ['acteur'], 'mcu/oeuvres': ['real'],
  'naruto/perso': ['kg'], 'naruto/clans': ['kg'], 'naruto/techniques': ['anime'], 'hp/sorts': ['lumiere'], 'hp/potions': ['inv', 'effet'],
  'onepiece/equipages': ['genre', 'fruit'], 'onepiece/fruits': ['genre', 'prime'], 'foot/joueurs': ['bdo'], 'pokemon/pokemon': ['statut'],
  'dragonball/perso': ['taille', 'poids'], 'youtubeurs/createurs': ['format', 'plateforme'], 'mha/perso': ['sang'],
};
function dropCols(d) {
  const keys = DROP[d.universe + '/' + d.id]; if (!keys) return;
  const idx = new Set(d.cols.map((c, i) => keys.includes(c.key) ? i : -1).filter(i => i >= 0)); if (!idx.size) return;
  d.cols = d.cols.filter((_, i) => !idx.has(i)); for (const e of d.entries) e.v = e.v.filter((_, i) => !idx.has(i));
}
const clean = s => typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : s;
function finalize(d) {
  dropCols(d);
  d.entries = d.entries.filter(e => norm(clean(e.n)));
  for (const e of d.entries) { e.n = clean(e.n); e.v = e.v.map(v => Array.isArray(v) ? [...new Set(v.map(clean))] : clean(v)); }
  // libellés : on garde l'orthographe la plus fréquente parmi celles qui se normalisent pareil
  d.cols.forEach((col, i) => {
    if (col.type === 'num') return;
    const cnt = new Map();
    for (const e of d.entries) for (const v of col.type === 'multi' ? e.v[i] : [e.v[i]]) cnt.set(v, (cnt.get(v) || 0) + 1);
    const best = new Map(); for (const [v, n] of cnt) { const k = norm(v); if (!best.has(k) || n > cnt.get(best.get(k))) best.set(k, v); }
    const fix = v => best.get(norm(v)) ?? v;
    for (const e of d.entries) e.v[i] = col.type === 'multi' ? [...new Set(e.v[i].map(fix))] : fix(e.v[i]);
    if (col.groups) { const g = {}; for (const [k, v] of Object.entries(col.groups)) g[fix(clean(k))] = v; col.groups = g; }
  });
  // noms strictement identiques : on ajoute la première valeur qui les distingue
  const by = new Map(); for (const e of d.entries) (by.get(e.n) || by.set(e.n, []).get(e.n)).push(e);
  for (const [n, list] of by) if (list.length > 1) {
    const i = d.cols.findIndex((c, ci) => c.type !== 'num' && new Set(list.map(e => String(e.v[ci]))).size > 1);
    list.forEach((e, k) => { e.aliases = [...(e.aliases || []), n]; e.n = i >= 0 ? `${n} (${[].concat(e.v[i]).join(', ')})` : `${n} (${k + 1})`; });
  }
  const ex = new Map(); for (const e of d.entries) { let k = e.n, c = 2; while (ex.has(k)) k = `${e.n} (${c++})`; e.n = k; ex.set(k, 1); }
  for (const e of d.entries) { const seen = new Set([norm(e.n)]); e.aliases = (e.aliases || []).map(clean).filter(a => a && !seen.has(norm(a)) && seen.add(norm(a))); if (!e.aliases.length) delete e.aliases; }
  if (d.entries.some(e => e.img) && !d.imageCredit) d.imageCredit = 'Images chargées depuis leurs sites d\'origine (non copiées par Infinidle) ; droits réservés à leurs ayants droit. Projet de fan privé, non officiel.';
  return d;
}

const man = { generated: new Date().toISOString().slice(0, 10), universes: [] };
for (const u of UNIVERSES) {
  const cats = [];
  for (const id of u.cats) {
    const f = path.join(OUT, u.id, id + '.json');
    if (!fs.existsSync(f)) { console.warn(`  (absent) ${u.id}/${id}`); continue; }
    const d = finalize(JSON.parse(fs.readFileSync(f, 'utf8')));
    fs.writeFileSync(f, JSON.stringify(d));
    cats.push({ id, label: d.label, count: d.entries.length, updated: d.updated });
  }
  if (cats.length) man.universes.push({ id: u.id, label: u.label, acc: u.acc, cats });
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(man, null, 1));
console.log('manifest :', man.universes.map(u => `${u.id}(${u.cats.map(c => c.count).join('/')})`).join(' '));
