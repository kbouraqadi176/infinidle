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

// Ajouts du 16 déc. 2026, vérifiés sur les wikis officiels (wiki.leagueoflegends.com, wiki.playvalorant.com).
PROTO.lol.champ.set('Zaahen', ['Homme', 'Top', 'Darkin', 'Mana', 'Mêlée', 'Runeterra', '2025']);
PROTO.lol.champ.set('Locke', ['Homme', 'Mid', 'Humain', 'Mana', 'Mêlée', 'Demacia', '2026']);
PROTO.lol.champ.set('Nunu et Willump', ['Homme', 'Jungle', 'Humain,Yéti', 'Mana', 'Mêlée', 'Freljord', '2009']);
PROTO.valo.agents.set('Miks', ['Homme', 'Contrôleur', 'Radiant', 'Croatie', '2026']);
PROTO.valo.agents.set('Hush', ['Femme', 'Duelliste', 'Radiant', 'Chine', '2026']);
PROTO.valo.cartes.set('Summit', ['2', 'Chine', '2026']);
