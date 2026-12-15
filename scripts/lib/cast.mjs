// Distributions saisies à la main (séries, films, youtubeurs) : les attributs viennent d'un tableau,
// les images d'un wiki (API MediaWiki « pageimages », liens distants, jamais copiés).
import { get, writeCategory, popFromScores } from './common.mjs';

const enc = encodeURIComponent;
const api = host => host.includes('wikipedia') ? `https://${host}/w/api.php` : `https://${host}/api.php`;

async function thumbs(host, titles) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 40) {
    const part = titles.slice(i, i + 40);
    const r = await get(`${api(host)}?action=query&titles=${enc(part.join('|'))}&prop=pageimages&pithumbsize=200&redirects=1&format=json`, { delay: 600 }).catch(() => null);
    if (!r?.query) continue;
    const back = new Map();
    for (const t of part) back.set(t, t);
    for (const k of ['normalized', 'redirects']) for (const m of r.query[k] || []) for (const [o, c] of back) if (c === m.from) back.set(o, m.to);
    const byTitle = new Map(Object.values(r.query.pages || {}).map(p => [p.title, p.thumbnail?.source]));
    for (const [o, c] of back) if (byTitle.get(c)) out.set(o, byTitle.get(c));
  }
  return out;
}

async function firstHit(host, q) {
  const r = await get(`${api(host)}?action=opensearch&search=${enc(q)}&limit=1&format=json`, { delay: 600 }).catch(() => null);
  return r?.[1]?.[0] || null;
}

/** rows : [{ n, w?, al?, v:[...] }] déjà classées de la plus connue à la moins connue. */
export async function buildCast({ universe, id, label, cols, rows, host, hint = '', note, sources }) {
  for (const h of [...new Set(rows.map(r => r.host || host))]) {
    const part = rows.filter(r => (r.host || host) === h), got = await thumbs(h, [...new Set(part.map(r => r.w || r.n))]);
    for (const r of part) {
      const t = r.w || r.n;
      if (got.has(t)) { r.img = got.get(t); continue; }
      const alt = await thumbs(h, (r.al || []).filter(x => x && x !== t)); const ak = [...alt.keys()][0]; if (ak) { r.img = alt.get(ak); continue; }
      const hit = await firstHit(h, `${r.n} ${hint}`.trim());
      if (hit) { const g = await thumbs(h, [hit]); if (g.has(hit)) r.img = g.get(hit); }
    }
  }
  const pop = popFromScores(rows, (_, i) => 0).map((_, i) => +(1 - i / Math.max(1, rows.length - 1)).toFixed(4));
  const entries = rows.map((r, i) => ({ n: r.n, aliases: r.al || [], pop: pop[i], ...(r.img ? { img: r.img.replace(/^http:/, 'https:') } : {}), v: r.v }));
  const nImg = entries.filter(e => e.img).length;
  console.log(`  images : ${nImg}/${entries.length}`);
  return writeCategory(universe, id, { label, cols, note, sources, entries });
}
