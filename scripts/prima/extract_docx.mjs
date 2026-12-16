// Extrait les images des deux documents de création (LECTURE SEULE) vers .cache/prima/, avec le texte qui les précède.
// Usage : node scripts/prima/extract_docx.mjs "C:/chemin/PRIMA_Origins/SOURCES"
// .cache/ n'est pas versionné : les planches contiennent des secrets de l'intrigue, elles ne doivent jamais être publiées.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { ROOT, CACHE } from '../lib/common.mjs';

const src = process.argv[2];
if (!src) { console.error('Indique le dossier SOURCES : node scripts/prima/extract_docx.mjs <dossier>'); process.exit(1); }

/** Lecteur ZIP minimal (un .docx est un ZIP) : renvoie une fonction nom -> contenu. */
function unzip(file) {
  const b = fs.readFileSync(file);
  let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('ZIP illisible : ' + file);
  const files = new Map();
  for (let i = 0, p = b.readUInt32LE(e + 16); i < b.readUInt16LE(e + 10); i++) {
    const method = b.readUInt16LE(p + 10), size = b.readUInt32LE(p + 20), n = b.readUInt16LE(p + 28), x = b.readUInt16LE(p + 30), c = b.readUInt16LE(p + 32), at = b.readUInt32LE(p + 42);
    files.set(b.toString('utf8', p + 46, p + 46 + n), () => { const d = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28); const raw = b.subarray(d, d + size); return method === 8 ? zlib.inflateRawSync(raw) : raw; });
    p += 46 + n + x + c;
  }
  return name => files.get(name)?.();
}

for (const [tag, name] of [['crea', 'ressource_de_crea'], ['perso', 'perso']]) {
  const read = unzip(path.join(src, name + '.docx'));
  const rels = {};
  for (const m of String(read('word/_rels/document.xml.rels')).matchAll(/<Relationship [^>]*>/g)) rels[m[0].match(/Id="([^"]+)"/)[1]] = m[0].match(/Target="([^"]+)"/)[1];
  const dir = path.join(CACHE, 'prima', tag); fs.mkdirSync(dir, { recursive: true });
  const index = [], before = [];
  for (const p of String(read('word/document.xml')).match(/<w:p[ >].*?<\/w:p>/gs)) {
    for (const m of p.matchAll(/r:embed="(rId\d+)"/g)) {
      const target = rels[m[1]]; if (!target?.startsWith('media/')) continue;
      // nom de sortie imposé par nous (numéro + extension connue) : rien du document ne choisit un chemin
      const out = String(index.length).padStart(3, '0') + (/\.jpe?g$/i.test(target) ? '.jpg' : '.png');
      fs.writeFileSync(path.join(dir, out), read('word/' + target));
      index.push({ f: out, avant: before.slice(-2).join(' | ').slice(0, 120) });
    }
    const t = [...p.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map(m => m[1]).join('').trim(); if (t) before.push(t);
  }
  fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(index, null, 1));
  console.log(`${name}.docx : ${index.length} images dans ${path.relative(ROOT, dir)}`);
}
