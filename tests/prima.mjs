// PRIMA Origins : une partie complète, les portraits, le remplacement d'une image (déposée puis supprimée).
// Playwright headless, UN navigateur, UN contexte, UN onglet, tout fermé à la fin.
import { chromium } from 'playwright-core';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findSpoilers } from '../scripts/prima/antispoiler.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4181, URL_ = `http://127.0.0.1:${PORT}/`;
const DIR = path.join(ROOT, 'public', 'images', 'prima');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'prima', 'perso.json'), 'utf8'));
const by = n => data.entries.find(x => x.n === n);
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('  ✘ ' + m); } else console.log('  ✔ ' + m); };
// emplacement vide choisi pour l'essai de remplacement (jamais un fichier existant)
const slot = data.entries.find(x => x.nopic && !x.mystery);
const idOf = n => fs.readFileSync(path.join(ROOT, 'scripts', 'manual', 'prima.txt'), 'utf8').split('\n').map(l => l.split('|').map(s => s.trim())).find(c => c[1] === n)[0];
const slotFile = slot && path.join(DIR, idOf(slot.n) + '.webp');
const rebuild = () => { for (const s of ['universes/prima.mjs', 'build_manifest.mjs']) execFileSync('node', [path.join(ROOT, 'scripts', s)], { stdio: 'ignore' }); };

const srv = spawn('node', [path.join(ROOT, 'scripts', 'serve.mjs')], { env: { ...process.env, PORT }, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text() + ' ' + m.location().url); });
page.on('pageerror', e => errors.push(String(e)));
const ready = () => page.waitForFunction(() => !document.getElementById('q').disabled);
const propose = async n => { await page.fill('#q', n); await page.locator(`#sug button[data-n="${n.replace(/"/g, '\\"')}"]`).dispatchEvent('mousedown'); };
const loaded = sel => page.waitForFunction(s => { const i = document.querySelector(s); return i && i.complete && i.naturalWidth > 0; }, sel, { timeout: 5000 }).then(() => true, () => false);
const target = () => page.evaluate(() => window.__target());
try {
  await page.addInitScript(() => localStorage.setItem('infinidle_debug', '1'));
  await page.goto(URL_); await page.waitForSelector('.card');
  ok((await page.locator('.card .ttl').first().textContent()) === 'PRIMA Origins', 'Accueil : PRIMA Origins en premier');
  await page.locator('.card').first().click(); await ready();

  await page.fill('#q', 'vitto');
  ok(await page.locator('#sug button[data-n="Vittorio"]').count() === 1 && await loaded('#sug .ava img'), 'Autocomplétion : alias « vitto » + portrait');
  await page.fill('#q', 'corbeau'); await page.fill('#q', 'Kamil');

  // partie complète : quelques essais puis la bonne réponse
  const t = await target();
  const essais = ['Kamil Bouradrissi', 'CF', 'DD', 'Valentina', 'Juan', 'Les Écureuils'].filter(n => n !== t);
  for (const n of essais) await propose(n);
  ok(await page.locator('.row:not(.hd)').count() === essais.length, `Partie : ${essais.length} essais affichés`);
  ok(await page.locator('.row:not(.hd)').first().locator('.c').count() === data.cols.length + 1, 'Partie : nom + 6 colonnes');
  ok(await loaded('.row:not(.hd) .ava img'), 'Partie : portrait en première colonne');
  ok(await page.locator('.row:not(.hd)', { hasText: 'DD' }).locator('.ava:not(.ok)', { hasText: 'D' }).count() === 1, 'Sans illustration : rond avec initiales');
  // âge inconnu : jamais de flèche
  const age = by(t).v[1];
  const bad = await page.evaluate(([age, known]) => [...document.querySelectorAll('.row:not(.hd)')].filter(r => { const c = r.children[2]; const arrow = c.querySelector('.arr'); return arrow && (age === 'Inconnu' || !/^\d/.test(c.textContent)); }).length, [age]);
  ok(bad === 0, 'Âge « Inconnu » : aucune flèche');
  await page.screenshot({ path: path.join(ROOT, 'tests', 'prima-partie.png') });
  await propose(t);
  await page.locator('#win').waitFor({ state: 'visible' });
  ok((await page.textContent('#wint')).includes(t), `Victoire sur « ${t} »`);
  const cf = page.locator('.row:not(.hd)', { has: page.locator('.c.name > span:text-is("CF")') }).filter({ has: page.locator('.ava.mystery') });
  ok(await cf.count() === 1 && await cf.locator('img').count() === 0, 'CF : silhouette noire « ? », aucune image');
  ok(await page.locator('#wint .ava.big').count() === 1, 'Carte de victoire : portrait');
  await page.screenshot({ path: path.join(ROOT, 'tests', 'prima-victoire.png') });
  ok(findSpoilers(await page.content()).length === 0, 'Anti-spoiler : rien d\'interdit dans la page');

  // remplacement : déposer une image dans un emplacement vide, sans toucher au code ni reconstruire
  ok(!!slot, `Emplacement libre trouvé : ${slot?.n}`);
  fs.copyFileSync(path.join(DIR, 'kamil.webp'), slotFile); rebuild();
  await page.reload(); await ready();
  if (await target() === slot.n) { await page.click('#giveup'); await page.click('#next'); }
  { await ready(); await propose(slot.n); ok(await loaded('.row:not(.hd) .ava img'), 'Image déposée : affichée après reconstruction, sans toucher au code'); }
  fs.rmSync(slotFile); rebuild();
  await page.reload(); await ready(); if (await target() === slot.n) { await page.click('#giveup'); await page.click('#next'); }
  await propose(slot.n); await page.waitForTimeout(600);
  ok(await page.locator('.row:not(.hd) .ava img').count() === 0 && await page.locator('.row:not(.hd) .ava').count() === 1, 'Image supprimée : retour aux initiales, pas d\'image cassée');

  // mode image floue
  await page.click('#modes button[data-m="image"]'); await ready();
  ok(await loaded('#riddle img'), 'Mode « Image floue » : portrait chargé');
  ok((await page.locator('#riddle img').getAttribute('src')).startsWith('images/prima/'), 'Mode image : portrait PRIMA');
  await page.click('#modes button[data-m="classique"]'); await ready();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.fill('#q', 'ma'); await page.screenshot({ path: path.join(ROOT, 'tests', 'prima-mobile.png') });
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Mobile : pas de débordement');
  ok(errors.length === 0, `Aucune erreur console (${errors.slice(0, 3).join(' | ')})`);
} catch (e) { fails++; console.error('Exception :', e.message); }
finally { if (slotFile && fs.existsSync(slotFile)) { fs.rmSync(slotFile); rebuild(); } await page.close(); await context.close(); await browser.close(); srv.kill(); }
console.log(fails ? `\n${fails} échec(s)` : '\nTous les tests PRIMA passent'); process.exit(fails ? 1 : 0);
