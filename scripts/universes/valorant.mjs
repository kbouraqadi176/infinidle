// Valorant : valorant-api.com (liste à jour, FR) + couche manuelle (genre, origine, année) du prototype.
import { get, writeCategory, popFromScores, contOf } from '../lib/common.mjs';
import { PROTO } from '../lib/proto.mjs';
const L = 'language=fr-FR';
const API = 'https://valorant-api.com/v1/';
const ORIG_CONT = { 'Océan Atlantique': 'Océan', Bhoutan: 'Asie', Italie: 'Europe', Portugal: 'Europe', Norvège: 'Europe', Suède: 'Europe', 'Royaume-Uni': 'Europe', Allemagne: 'Europe', Russie: 'Europe', Turquie: 'Europe', France: 'Europe', Maroc: 'Afrique', Ghana: 'Afrique', Sénégal: 'Afrique' };
const cont = p => ORIG_CONT[p] || contOf(p) || (['États-Unis', 'Mexique'].includes(p) ? 'Amérique du Nord' : ['Brésil', 'Colombie'].includes(p) ? 'Amérique du Sud' : ['Chine', 'Corée du Sud', 'Japon', 'Inde', 'Philippines', 'Thaïlande'].includes(p) ? 'Asie' : p === 'Australie' ? 'Océanie' : null);

export async function run() {
  console.log('Valorant');
  const agents = (await get(`${API}agents?${L}&isPlayableCharacter=true`)).data;
  const pa = PROTO.valo.agents;
  const unknown = [];
  const A = agents.map(a => {
    const m = pa.get(a.displayName) || [];
    if (!m.length) unknown.push(a.displayName);
    return { n: a.displayName, aliases: [], img: a.displayIcon, v: [m[0] || 'Inconnu', a.role?.displayName || 'Inconnu', m[2] || 'Inconnu', m[3] || 'Inconnu', m[4] ? +m[4] : 2026], idx: [...pa.keys()].indexOf(a.displayName) };
  });
  const pop = popFromScores(A, x => (x.idx < 0 ? 0 : 100 - x.idx));
  A.forEach((x, i) => { x.pop = pop[i]; delete x.idx; });
  const origins = [...new Set(A.map(x => x.v[3]))];
  writeCategory('valorant', 'agents', {
    label: 'Agents',
    imageCredit: 'Illustrations © Riot Games, chargées depuis valorant-api.com (non copiées). Projet de fan non officiel, non approuvé par Riot Games.',
    cols: [{ key: 'genre', label: 'Genre', type: 'eq' }, { key: 'role', label: 'Rôle', type: 'eq' }, { key: 'type', label: 'Type', type: 'eq' },
      { key: 'origine', label: 'Origine', type: 'eq', groups: Object.fromEntries(origins.map(o => [o, cont(o)]).filter(([, g]) => g)) }, { key: 'sortie', label: 'Sortie', type: 'num' }],
    note: 'Origine en orange : même continent. Les agents récents sans donnée vérifiée sont marqués « Inconnu » (genre, type, origine) et à compléter dans scripts/manual.',
    sources: [{ name: 'valorant-api.com', url: 'https://valorant-api.com', licence: 'Données de jeu Riot, usage fan' }, { name: 'Saisie manuelle (genre, origine, année)', url: '' }],
    entries: A,
  });
  console.log('  agents sans donnée manuelle :', unknown.join(', ') || 'aucun');

  const W = (await get(`${API}weapons?${L}`)).data.filter(w => w.shopData);
  const cat = { Sidearm: 'Pistolet', SMG: 'SMG', Shotgun: 'Fusil à pompe', Rifle: "Fusil d'assaut", Sniper: 'Sniper', Heavy: 'Mitrailleuse' };
  const weapons = W.map(w => ({
    n: w.displayName, aliases: [], img: w.displayIcon,
    v: [cat[w.category.split('::')[1]] || 'Inconnu', w.shopData.cost, /SemiAutomatic/.test(w.weaponStats?.fireMode || '') ? 'Semi-auto' : 'Automatique', /Silenced/.test(w.weaponStats?.feature || '') ? 'Oui' : 'Non',
      w.weaponStats?.magazineSize ?? 0],
  }));
  const wp = popFromScores(weapons, x => x.v[1] > 0 ? x.v[1] : 5000);
  weapons.forEach((x, i) => x.pop = wp[i]);
  writeCategory('valorant', 'armes', {
    label: 'Armes',
    imageCredit: 'Illustrations © Riot Games, chargées depuis valorant-api.com (non copiées). Projet de fan non officiel, non approuvé par Riot Games.',
    cols: [{ key: 'cat', label: 'Catégorie', type: 'eq' }, { key: 'prix', label: 'Prix', type: 'num', fmt: 'credits' }, { key: 'tir', label: 'Tir', type: 'eq' }, { key: 'sil', label: 'Silencieux', type: 'eq' }, { key: 'chargeur', label: 'Chargeur', type: 'num' }],
    sources: [{ name: 'valorant-api.com', url: 'https://valorant-api.com' }], entries: weapons,
  });

  const maps = (await get(`${API}maps?${L}`)).data.filter(m => m.tacticalDescription && !/Escarmouche/.test(m.displayName));
  const pm = PROTO.valo.cartes;
  const M = maps.map(m => { const x = pm.get(m.displayName) || []; return { n: m.displayName, aliases: [], img: m.listViewIcon || m.displayIcon, v: [(m.tacticalDescription.match(/[A-C]/g) || []).length, x[1] || 'Inconnu', x[2] ? +x[2] : 2026], idx: [...pm.keys()].indexOf(m.displayName) }; });
  const mp = popFromScores(M, x => x.idx < 0 ? -1 : 100 - x.idx);
  M.forEach((x, i) => { x.pop = mp[i]; delete x.idx; });
  const lieux = [...new Set(M.map(x => x.v[1]))];
  writeCategory('valorant', 'cartes', {
    label: 'Cartes',
    cols: [{ key: 'sites', label: 'Sites', type: 'num' }, { key: 'lieu', label: 'Lieu', type: 'eq', groups: Object.fromEntries(lieux.map(o => [o, cont(o)]).filter(([, g]) => g)) }, { key: 'sortie', label: 'Sortie', type: 'num' }],
    note: 'Lieu en orange : même continent.',
    sources: [{ name: 'valorant-api.com', url: 'https://valorant-api.com' }, { name: 'Saisie manuelle (lieu, année)', url: '' }], entries: M,
  });
}
if (process.argv[1].endsWith('valorant.mjs')) await run();
