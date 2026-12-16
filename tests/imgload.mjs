// Vérifie qu'un échantillon d'images de chaque catégorie s'affiche réellement dans la page (headless, un onglet).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4182;
const srv = spawn('node', [path.join(ROOT, 'scripts', 'serve.mjs')], { env: { ...process.env, PORT }, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext();
const page = await context.newPage();
try {
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.waitForSelector('.card');
  const res = await page.evaluate(async () => {
    const { refPolicy } = await import('./core.js');
    const man = await (await fetch('data/manifest.json')).json(), out = [];
    for (const u of man.universes) for (const c of u.cats) {
      const d = await (await fetch(`data/${u.id}/${c.id}.json`)).json();
      const list = d.entries.filter(e => e.img && !(e.nopic && e.img.startsWith('images/'))).sort((a, b) => b.pop - a.pop).slice(0, 12);
      if (!list.length) continue;
      const okd = await Promise.all(list.map(e => new Promise(r => { const i = new Image(); i.referrerPolicy = refPolicy(e.img); i.onload = () => r(true); i.onerror = () => r(false); setTimeout(() => r(false), 20000); i.src = e.img; })));
      out.push([u.id + '/' + c.id, okd.filter(Boolean).length, list.length]);
      await new Promise(r => setTimeout(r, 500));
    }
    return out;
  });
  for (const [k, a, b] of res) console.log((a === b ? '  ✔ ' : '  ✘ ') + k + ' ' + a + '/' + b);
} finally { await page.close(); await context.close(); await browser.close(); srv.kill(); }
