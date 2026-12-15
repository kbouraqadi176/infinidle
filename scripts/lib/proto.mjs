// Couche « saisie manuelle » : tables du prototype (prototype_data.js), servant de complément
// là où aucune API ne fournit l'attribut. Renvoie { universId: { catId: Map(nom -> valeurs[]) } }.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { ROOT } from './common.mjs';
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'prototype_data.js'), 'utf8'), sandbox);
export const PROTO = {};
for (const [u, def] of Object.entries(sandbox.window.INF)) {
  PROTO[u] = {};
  for (const c of def.cats) {
    PROTO[u][c.id] = new Map(c.raw.trim().split('\n').map(l => { const p = l.split(';'); return [p[0], p.slice(1)]; }));
  }
}
