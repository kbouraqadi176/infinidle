// Socle commun des scripts de données : requêtes polies (cache disque, délai, reprises),
// normalisation des noms, écriture des JSON de catégorie.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CACHE = path.join(ROOT, '.cache');
export const OUT = path.join(ROOT, 'public', 'data');
// User-Agent volontairement générique (aucune info personnelle).
export const UA = 'infinidle-data-pipeline/1.0 (fan project, low rate)';

const lastCall = new Map();
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Récupère une URL avec cache disque. opts: {json=true, delay=400, ttlH=24*30, headers, method, body, retries=4} */
export async function get(url, opts = {}) {
  const { json = true, delay = 400, ttlH = 24 * 30, headers = {}, method = 'GET', body, retries = 4, timeoutMs = 60000 } = opts;
  fs.mkdirSync(CACHE, { recursive: true });
  const h = crypto.createHash('sha1').update(method + url + (body || '')).digest('hex');
  const file = path.join(CACHE, h + (json ? '.json' : '.txt'));
  if (!process.env.INFINIDLE_FRESH && fs.existsSync(file) && (Date.now() - fs.statSync(file).mtimeMs) / 36e5 < ttlH) {
    const t = fs.readFileSync(file, 'utf8');
    return json ? JSON.parse(t) : t;
  }
  const host = new URL(url).host;
  let err;
  for (let a = 0; a < retries; a++) {
    const wait = (lastCall.get(host) || 0) + delay - Date.now();
    if (wait > 0) await sleep(wait);
    lastCall.set(host, Date.now());
    try {
      const ctl = new AbortController();
      const to = setTimeout(() => ctl.abort(), timeoutMs);
      const r = await fetch(url, { method, body, headers: { 'User-Agent': UA, Accept: json ? 'application/json' : '*/*', ...headers }, signal: ctl.signal });
      clearTimeout(to);
      if (r.status === 429 || r.status >= 500) { err = new Error(`HTTP ${r.status} ${url}`); await sleep(2000 * (a + 1) ** 2); continue; }
      if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
      const t = await r.text();
      const val = json ? JSON.parse(t) : t; // on ne garde en cache qu'une réponse lisible
      fs.writeFileSync(file, t);
      return val;
    } catch (e) { err = e; if (/HTTP 4/.test(e.message)) throw e; await sleep(1500 * (a + 1)); }
  }
  throw err;
}

/** Télécharge un fichier binaire vers le cache (ex. .csv.gz) et renvoie son chemin. */
export async function download(url, name, ttlH = 24 * 7) {
  fs.mkdirSync(CACHE, { recursive: true });
  const file = path.join(CACHE, name);
  if (!process.env.INFINIDLE_FRESH && fs.existsSync(file) && (Date.now() - fs.statSync(file).mtimeMs) / 36e5 < ttlH) return file;
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  return file;
}

export const strip = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
/** Même normalisation que le jeu pour la recherche : minuscules, sans accent ni ponctuation. */
export const norm = s => strip(s).toLowerCase().replace(/[^a-z0-9]/g, '');

/** Rang -> popularité 0..1 (1 = le plus connu). */
export function popFromScores(items, scoreOf) {
  const sorted = items.map((x, i) => [i, scoreOf(x) || 0]).sort((a, b) => b[1] - a[1]);
  const pop = new Array(items.length);
  sorted.forEach(([i], rank) => { pop[i] = +(1 - rank / Math.max(1, items.length - 1)).toFixed(4); });
  return pop;
}

export function writeCategory(universe, id, cat) {
  const dir = path.join(OUT, universe);
  fs.mkdirSync(dir, { recursive: true });
  const out = { universe, id, updated: new Date().toISOString().slice(0, 10), ...cat };
  fs.writeFileSync(path.join(dir, id + '.json'), JSON.stringify(out));
  console.log(`  ✔ ${universe}/${id}: ${out.entries.length} entrées`);
  return out;
}

export const CONTINENT = {
  Europe: ['France','Espagne','Allemagne','Italie','Angleterre','Portugal','Pays-Bas','Belgique','Croatie','Pologne','Suisse','Autriche','Danemark','Suède','Norvège','Serbie','Turquie','Écosse','Pays de Galles','Irlande','Irlande du Nord','République tchèque','Slovaquie','Slovénie','Hongrie','Roumanie','Bulgarie','Grèce','Ukraine','Russie','Finlande','Islande','Bosnie-Herzégovine','Albanie','Macédoine du Nord','Monténégro','Kosovo','Géorgie','Arménie','Luxembourg','Chypre','Biélorussie','Lituanie','Lettonie','Estonie','Moldavie','Malte'],
  'Amérique du Sud': ['Brésil','Argentine','Uruguay','Colombie','Chili','Équateur','Paraguay','Pérou','Venezuela','Bolivie'],
  'Amérique du Nord': ['États-Unis','Canada','Mexique','Costa Rica','Jamaïque','Panama','Honduras','Haïti','Cuba','Curaçao','Salvador','Guatemala','Trinité-et-Tobago'],
  Afrique: ['Sénégal','Maroc','Algérie','Tunisie','Égypte','Nigeria','Cameroun','Côte d\'Ivoire','Ghana','Mali','RD Congo','Guinée','Gabon','Burkina Faso','Afrique du Sud','Cap-Vert','Comores','Bénin','Togo','Zambie','Angola','Mozambique','Zimbabwe','Congo','Gambie','Mauritanie','Madagascar','Libye','Soudan','Kenya','Ouganda','Tanzanie','Namibie','Guinée-Bissau','Sierra Leone','Libéria','Niger','Centrafrique','Éthiopie'],
  Asie: ['Japon','Corée du Sud','Iran','Arabie saoudite','Qatar','Chine','Australie','Irak','Ouzbékistan','Émirats arabes unis','Israël','Syrie','Jordanie','Liban','Inde','Thaïlande','Corée du Nord','Palestine','Kazakhstan','Indonésie','Vietnam','Philippines','Nouvelle-Zélande'],
};
export const contOf = pays => { for (const [c, l] of Object.entries(CONTINENT)) if (l.includes(pays)) return c; return null; };
export const groupsFrom = (map, values) => Object.fromEntries(values.map(v => [v, map(v)]).filter(([, g]) => g));

export function log(...a) { console.log(...a); }

/** Parseur CSV minimal (guillemets, retours ligne dans les champs). Renvoie un tableau d'objets. */
export function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [h, ...b] = rows;
  return b.filter(r => r.length === h.length).map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}

/** Requête SPARQL Wikidata (GET, cache disque, 1 requête/s). */
export async function sparql(query, ttlH = 24 * 30) {
  const url = 'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(query);
  const r = await get(url, { delay: 1500, ttlH, headers: { Accept: 'application/sparql-results+json' }, timeoutMs: 170000, retries: 3 });
  return r.results.bindings.map(b => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
}

/** Personnages d'une œuvre sur AniList (GraphQL, public, sans clé) : nom, genre, favoris. Servent d'indice de popularité (remplace Jikan, injoignable depuis ce poste). */
export async function anilistCharacters(mediaId, maxPages = 12) {
  const out = [];
  for (let page = 1; page <= maxPages; page++) {
    const query = `query($id:Int,$p:Int){Media(id:$id){title{romaji} characters(sort:FAVOURITES_DESC,page:$p,perPage:50){pageInfo{hasNextPage} nodes{id name{full native alternative} gender favourites age image{large}}}}}`;
    const r = await get('https://graphql.anilist.co', { method: 'POST', body: JSON.stringify({ query, variables: { id: mediaId, p: page } }), headers: { 'Content-Type': 'application/json' }, delay: 1200 });
    const ch = r.data.Media.characters; out.push(...ch.nodes);
    if (!ch.pageInfo.hasNextPage) break;
  }
  return out;
}

/** Infobox portable d'une page Fandom (section 0 rendue) -> { champ: texte }. Un champ par attribut `data-source`. */
export async function fandomInfobox(host, title) {
  const r = await get(`https://${host}/api.php?action=parse&page=${encodeURIComponent(title.replace(/ /g, '_'))}&prop=text&section=0&redirects=1&format=json&formatversion=2`, { delay: 900 }).catch(() => null);
  const h = r?.parse?.text; if (!h) return null;
  const out = {};
  for (const m of h.matchAll(/data-source="([^"]+)"[^>]*>(.*?)<\/(?:div|td)>\s*<\/(?:div|td|tr)>/gs)) {
    const t = m[2].replace(/<sup[^>]*>.*?<\/sup>/gs, '').replace(/<br\s*\/?>/g, ' ; ').replace(/<[^>]+>/g, ' ').replace(/&#91;.*?&#93;/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
    if (!(m[1] in out)) out[m[1]] = t;
  }
  const im = h.match(/class="pi-image-thumbnail"[^>]*?src="([^"]+)"/s) || h.match(/<figure[^>]*pi-item pi-image[\s\S]*?<img[^>]*?src="([^"]+)"/);
  if (im) out._img = im[1].replace(/&amp;/g, '&').replace(/\/revision\/latest\/scale-to-width-down\/\d+/, '/revision/latest/scale-to-width-down/220');
  return out;
}
