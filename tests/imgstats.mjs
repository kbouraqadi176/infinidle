// Compte les images et vérifie quelques alias de personnages connus.
import fs from 'node:fs';
import path from 'node:path';
import { OUT, norm } from '../scripts/lib/common.mjs';
const man = JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.json'), 'utf8'));
for (const u of man.universes) for (const c of u.cats) {
  const d = JSON.parse(fs.readFileSync(path.join(OUT, u.id, c.id + '.json'), 'utf8'));
  const n = d.entries.filter(e => e.img).length;
  console.log(`${(u.id + '/' + c.id).padEnd(22)} ${String(n).padStart(5)} / ${d.entries.length}`);
}
const find = (u, c, q) => JSON.parse(fs.readFileSync(path.join(OUT, u, c + '.json'), 'utf8')).entries.filter(e => [e.n, ...(e.aliases || [])].some(a => norm(a).includes(norm(q)))).map(e => e.n);
for (const [u, c, q] of [['mcu', 'perso', 'iron man'], ['mcu', 'perso', 'captain marvel'], ['mcu', 'perso', 'spider-man'], ['mcu', 'perso', 'black widow'], ['mcu', 'perso', 'hulk'], ['mha', 'perso', 'deku'], ['hp', 'perso', 'you-know-who']]) console.log(`${q} ->`, find(u, c, q).slice(0, 5).join(' | ') || 'rien');
