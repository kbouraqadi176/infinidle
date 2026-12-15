// League of Legends : wiki officiel (Module:ChampionData : date, ressource, portée, postes),
// Universe (faction/région, FR), Data Dragon (noms FR). Espèce et genre : couche manuelle du prototype.
import { get, writeCategory, popFromScores, strip, norm } from '../lib/common.mjs';
import { PROTO } from '../lib/proto.mjs';

const RES = { Mana: 'Mana', Energy: 'Énergie', None: 'Sans ressource', Health: 'PV', Rage: 'Rage', Fury: 'Rage', Heat: 'Chaleur', Flow: 'Flux', Courage: 'Courage', Ferocity: 'Férocité', Shield: 'Bouclier', 'Blood Well': 'Puits de sang', 'Crimson Rush': 'Ruée écarlate', Grit: 'Cran', Bloodthirst: 'Soif de sang', Mixed: 'Mixte', Manaless: 'Sans ressource' };
const POS = { Top: 'Top', Jungle: 'Jungle', Middle: 'Mid', Mid: 'Mid', Bottom: 'ADC', Bot: 'ADC', ADC: 'ADC', Support: 'Support' };
const FAC = { demacia: 'Demacia', noxus: 'Noxus', ionia: 'Ionia', piltover: 'Piltover', zaun: 'Zaun', freljord: 'Freljord', bilgewater: 'Bilgewater', 'shadow-isles': 'Îles obscures', shurima: 'Shurima', targon: 'Targon', 'bandle-city': 'Bandle', ixtal: 'Ixtal', void: 'Néant', unaffiliated: 'Runeterra', 'the-void': 'Néant' };

function parseModule(src) {
  const out = {};
  const parts = src.split(/^  \["([^"]+)"\]\s*=\s*\{\s*$/m);
  for (let i = 1; i < parts.length; i += 2) {
    const b = parts[i + 1], f = k => (b.match(new RegExp(`\\["${k}"\\]\\s*=\\s*"([^"]*)"`)) || [])[1];
    const list = k => { const m = b.match(new RegExp(`\\["${k}"\\]\\s*=\\s*\\{([^}]*)\\}`)); return m ? [...m[1].matchAll(/"([^"]+)"/g)].map(x => x[1]) : []; };
    out[parts[i]] = { api: f('apiname'), date: f('date'), resource: f('resource'), range: f('rangetype'), pos: list('external_positions'), role: list('role') };
  }
  return out;
}

export async function run() {
  console.log('League of Legends');
  const mod = parseModule(await get('https://wiki.leagueoflegends.com/en-us/Module:ChampionData/data?action=raw', { json: false }));
  const ver = (await get('https://ddragon.leagueoflegends.com/api/versions.json'))[0];
  const dd = (await get(`https://ddragon.leagueoflegends.com/cdn/${ver}/data/fr_FR/champion.json`)).data;
  const uni = (await get('https://universe-meeps.leagueoflegends.com/v1/fr_fr/champion-browse/index.json')).champions;
  const facBy = Object.fromEntries(uni.map(c => [c.slug, c['associated-faction-slug']]));
  const protoRaw = PROTO.lol.champ; const proto = { get: n => protoRaw.get(n) || [...protoRaw].find(([k]) => norm(k) === norm(n))?.[1] }; // Homme/Femme ; postes ; espèce ; ressource ; portée ; régions ; année
  const missing = []; const entries = [];
  for (const c of Object.values(dd)) {
    const w = Object.values(mod).find(m => m.api === c.id) || {};
    const p = proto.get(c.name) || proto.get(c.id) || proto.get(c.name.split(' et ')[0]);
    const slug = strip(c.name).toLowerCase().replace(/[^a-z]/g, '');
    const fac = FAC[facBy[slug]] || (p ? null : 'Inconnu');
    const positions = [...new Set((w.pos || []).map(x => POS[x]).filter(Boolean))];
    if (!p) missing.push(c.name);
    entries.push({
      n: c.name, aliases: c.name !== c.id ? [c.id] : [], img: `https://ddragon.leagueoflegends.com/cdn/${ver}/img/champion/${c.id}.png`,
      v: [
        p ? p[0] : 'Inconnu',
        positions.length ? positions : p ? p[1].split(',') : ['Inconnu'],
        p ? p[2].split(',') : ['Inconnu'],
        RES[w.resource] || (p ? p[3] : 'Inconnu'),
        w.range ? (w.range === 'Melee' ? ['Mêlée'] : w.range === 'Ranged' ? ['Distance'] : ['Mêlée', 'Distance']) : p ? p[4].split(',') : ['Inconnu'],
        p ? p[5].split(',') : [fac || 'Inconnu'],
        w.date ? +w.date.slice(0, 4) : p ? +p[6] : new Date().getFullYear(),
      ],
      date: w.date || (p ? p[6] + '-06-01' : '2026-01-01'),
    });
  }
  // Popularité : proxy « ancienneté » (plus un champion est ancien, plus il est connu). À remplacer par une mesure objective si une source libre apparaît.
  const pop = popFromScores(entries, x => -Date.parse(x.date));
  entries.forEach((x, i) => { x.pop = pop[i]; delete x.date; });
  console.log('  champions sans ligne manuelle (espèce/genre « Inconnu ») :', missing.length ? missing.join(', ') : 'aucun');
  writeCategory('lol', 'champ', {
    label: 'Champions',
    cols: [{ key: 'genre', label: 'Genre', type: 'eq' }, { key: 'postes', label: 'Postes', type: 'multi' }, { key: 'espece', label: 'Espèce', type: 'multi' }, { key: 'ressource', label: 'Ressource', type: 'eq' }, { key: 'portee', label: 'Portée', type: 'multi' }, { key: 'regions', label: 'Régions', type: 'multi' }, { key: 'sortie', label: 'Sortie', type: 'num' }],
    imageCredit: 'Illustrations © Riot Games, chargées depuis Data Dragon (non copiées). Projet de fan non officiel, non approuvé par Riot Games.',
    sources: [{ name: 'Data Dragon (Riot)', url: 'https://ddragon.leagueoflegends.com' }, { name: 'Wiki officiel LoL (CC BY-SA 3.0)', url: 'https://wiki.leagueoflegends.com' }, { name: 'LoL Universe (régions)', url: 'https://universe.leagueoflegends.com' }, { name: 'Saisie manuelle (genre, espèce)', url: '' }],
    entries,
  });
}
if (process.argv[1].endsWith('lol.mjs')) await run();
