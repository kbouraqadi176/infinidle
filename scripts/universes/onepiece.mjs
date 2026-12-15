// One Piece : api-onepiece.com (FR) + AniList (genre, favoris = popularité).
import { get, anilistCharacters, writeCategory, popFromScores, norm } from '../lib/common.mjs';
const B = 'https://api.api-onepiece.com/v2/';
const money = s => { const n = +String(s ?? '').replace(/[.\s,]/g, ''); return Number.isFinite(n) && n > 0 ? n : 0; };
const crewName = c => c ? c.name.replace(/^L[’']équipage (du |de la |de l[’']|des |d[’']|de )?/i, '').replace(/^(Capitaine|Pirates?) /, '').replace(/^Pirates (du |de |des )/, '').trim() : null;
const FR_TYPE = t => ({ 'Zoan Mythique': 'Zoan mythique', 'Zoan Antique': 'Zoan antique', Zoan: 'Zoan', Paramecia: 'Paramecia', Logia: 'Logia', Smile: 'Smile', Clone: 'Clone' }[t] || t || 'Inconnu');
const fold = t => t.replace(/^baggy$/, 'buggy').replace(/ou/g, 'o').replace(/uu/g, 'u').replace(/oo/g, 'o').replace(/ii/g, 'i');
const toks = s => new Set(norm0(s).filter(t => t.length > 1).map(fold));
const parts = s => String(s).split(/\s+\/\s+/);
const display = s => { const p = parts(s); if (p.length < 2) return s.trim(); return /^(le|la|les|l[’'])\s/i.test(p[1]) || p[0].trim().split(/\s+/).length === 1 ? p[0].trim() : p[1].trim(); };
const norm0 = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
function matchAni(ani, name) {
  let best = null, bs = 0;
  for (const part of parts(name)) { const T = toks(part); if (!T.size) continue;
  for (const a of ani) {
    const A = toks(a.name.full); if (!A.size) continue;
    const inter = [...A].filter(t => T.has(t)).length; const score = inter / Math.max(A.size, T.size);
    if (inter === Math.min(A.size, T.size) && score > bs && (score >= 0.5)) { best = a; bs = score; }
  } }
  return best;
}
export async function run() {
  console.log('One Piece');
  const [chars, fruits, crews] = await Promise.all(['characters', 'fruits', 'crews'].map(e => get(`${B}${e}/fr`)));
  const ani = await anilistCharacters(21, 20);
  const G = a => a?.gender === 'Male' ? 'Homme' : a?.gender === 'Female' ? 'Femme' : null;
  const rows = chars.map(c => ({ c, a: matchAni(ani, c.name) }));
  const P = [];
  for (const { c, a } of rows) {
    const crew = crewName(c.crew), bounty = money(c.bounty), g = G(a);
    if (!g || !c.status || (!crew && !bounty)) continue;
    P.push({ n: display(c.name.replace(/^Monkey D Luffy$/, 'Monkey D. Luffy')), aliases: [...parts(c.name), a.name.full, a.name.native].filter(Boolean), img: a.image?.large, fav: a.favourites,
      v: [g, crew ? [crew] : ['Aucun'], FR_TYPE(c.fruit?.type) === 'Inconnu' ? 'Aucun' : FR_TYPE(c.fruit?.type), (c.job || 'Inconnu').replace(/\s*\(.*\)/, '').trim() || 'Inconnu', /vivant/i.test(c.status) ? 'Vivant' : /d[ée]c[ée]d[ée]|mort/i.test(c.status) ? 'Décédé' : 'Inconnu', bounty] });
  }
  const pp = popFromScores(P, x => x.fav); P.forEach((x, i) => { x.pop = pp[i]; delete x.fav; });
  writeCategory('onepiece', 'perso', {
    label: 'Personnages',
    cols: [{ key: 'genre', label: 'Genre', type: 'eq' }, { key: 'crew', label: 'Équipage / camp', type: 'multi' }, { key: 'fruit', label: 'Fruit du démon', type: 'eq', groups: { 'Zoan mythique': 'Zoan', 'Zoan antique': 'Zoan', Zoan: 'Zoan' } }, { key: 'poste', label: 'Poste', type: 'eq' }, { key: 'statut', label: 'Statut', type: 'eq' }, { key: 'prime', label: 'Prime', type: 'num', fmt: 'prime' }],
    note: 'Fruit en orange : même famille (Zoan, Zoan mythique, Zoan antique). Prime : dernière connue (0 = aucune).',
    sources: [{ name: 'API One Piece (api-onepiece.com)', url: 'https://api-onepiece.com' }, { name: 'AniList (genre, favoris)', url: 'https://anilist.co' }], entries: P,
  });

  const owner = new Map(); for (const { c, a } of rows) if (c.fruit) (owner.get(c.fruit.id) || owner.set(c.fruit.id, []).get(c.fruit.id)).push({ c, a });
  const F = [];
  for (const f of fruits) {
    const o = (owner.get(f.id) || [])[0]; if (!o) continue;
    const crew = crewName(o.c.crew);
    F.push({ n: f.roman_name || f.name, aliases: [f.name], fav: o.a?.favourites || 0,
      v: [FR_TYPE(f.type), crew ? [crew] : ['Aucun'], G(o.a) || 'Inconnu', /vivant/i.test(o.c.status || '') ? 'Vivant' : /d[ée]c[ée]d[ée]|mort/i.test(o.c.status || '') ? 'Décédé' : 'Inconnu', money(o.c.bounty)] });
  }
  const fp = popFromScores(F, x => x.fav); F.forEach((x, i) => { x.pop = fp[i]; delete x.fav; });
  writeCategory('onepiece', 'fruits', {
    label: 'Fruits du démon',
    cols: [{ key: 'type', label: 'Type', type: 'eq', groups: { 'Zoan mythique': 'Zoan', 'Zoan antique': 'Zoan', Zoan: 'Zoan' } }, { key: 'camp', label: 'Camp du possesseur', type: 'multi' }, { key: 'genre', label: 'Genre du possesseur', type: 'eq' }, { key: 'statut', label: 'Possesseur', type: 'eq' }, { key: 'prime', label: 'Prime du possesseur', type: 'num', fmt: 'prime' }],
    note: 'Seuls les fruits dont on connaît un possesseur sont retenus.',
    sources: [{ name: 'API One Piece (api-onepiece.com)', url: 'https://api-onepiece.com' }], entries: F,
  });

  const capt = new Map(); for (const { c, a } of rows) if (c.crew && /capitaine|captaine/i.test(c.job || '') && !/second|2e|vice|co-/i.test(c.job)) if (!capt.has(c.crew.id)) capt.set(c.crew.id, { c, a });
  const C = [];
  for (const cr of crews) {
    const cp = capt.get(cr.id) || { c: {}, a: null }, tot = money(cr.total_prime), nb = +cr.number;
    if (!nb || !tot) continue;
    C.push({ n: crewName(cr), aliases: [cr.name, cr.roman_name].filter(Boolean), fav: cp.a?.favourites || 0,
      v: [cr.is_yonko ? 'Oui' : 'Non', /actif/i.test(cr.status || '') ? 'Actif' : /dissous/i.test(cr.status || '') ? 'Dissous' : 'Inconnu', G(cp.a) || 'Inconnu', FR_TYPE(cp.c.fruit?.type) === 'Inconnu' ? 'Aucun' : FR_TYPE(cp.c.fruit?.type), nb, tot] });
  }
  const cp2 = popFromScores(C, x => x.v[5]); C.forEach((x, i) => { x.pop = cp2[i]; delete x.fav; });
  writeCategory('onepiece', 'equipages', {
    label: 'Équipages',
    cols: [{ key: 'yonko', label: 'Yonko', type: 'eq' }, { key: 'statut', label: 'Statut', type: 'eq' }, { key: 'genre', label: 'Genre du capitaine', type: 'eq' }, { key: 'fruit', label: 'Fruit du capitaine', type: 'eq', groups: { 'Zoan mythique': 'Zoan', 'Zoan antique': 'Zoan', Zoan: 'Zoan' } }, { key: 'membres', label: 'Membres', type: 'num' }, { key: 'prime', label: 'Prime totale', type: 'num', fmt: 'prime' }],
    sources: [{ name: 'API One Piece (api-onepiece.com)', url: 'https://api-onepiece.com' }], entries: C,
  });
}
if (process.argv[1].endsWith('onepiece.mjs')) await run();
