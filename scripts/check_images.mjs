// Vérifie que les images distantes répondent. Usage : node scripts/check_images.mjs [univers…]
// Écrit la liste des adresses mortes (404/403/410) ; les erreurs passagères (429, réseau) sont seulement comptées.
import fs from 'node:fs';
import path from 'node:path';
import { OUT, UA, ROOT } from './lib/common.mjs';
const man = JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.json'), 'utf8'));
const only = process.argv.slice(2);
const urls = new Map();
for (const u of man.universes) if (!only.length || only.includes(u.id)) for (const c of u.cats) {
  const d = JSON.parse(fs.readFileSync(path.join(OUT, u.id, c.id + '.json'), 'utf8'));
  for (const e of d.entries) for (const url of [e.img, e.shot]) if (url?.startsWith('https://')) urls.set(url, `${u.id}/${c.id} ${e.n}`);
}
const dead = [], unsure = [], byHost = new Map();
for (const url of urls.keys()) { const h = new URL(url).host; (byHost.get(h) || byHost.set(h, []).get(h)).push(url); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
await Promise.all([...byHost].map(async ([host, list]) => {
  const pause = /wiki|anilist/.test(host) ? 250 : 40;
  for (const url of list) {
    try {
      const headers = { 'User-Agent': UA, ...(host === 'static.wikia.nocookie.net' ? { Referer: 'https://kbouraqadi176.github.io/' } : {}) };
      const r = await fetch(url, { method: 'HEAD', headers, signal: AbortSignal.timeout(20000) });
      if ([403, 404, 410].includes(r.status)) dead.push([r.status, urls.get(url), url]);
      else if (!r.ok || !String(r.headers.get('content-type')).startsWith('image')) unsure.push([r.status, urls.get(url)]);
    } catch (e) { unsure.push(['réseau', urls.get(url)]); }
    await sleep(pause);
  }
  console.log(host, list.length, 'vérifiées');
}));
console.log(urls.size, 'images,', dead.length, 'mortes,', unsure.length, 'incertaines', JSON.stringify(unsure.slice(0, 8)));
fs.writeFileSync(path.join(ROOT, '.cache', 'images_mortes.json'), JSON.stringify(dead, null, 1));
for (const d of dead.slice(0, 30)) console.log(' ', d.join(' '));
