// Une partie complète dans CHAQUE univers, catégorie et mode, sur ordinateur (1280 px) et téléphone (390 px).
// Vérifie : aucune erreur console, aucune image cassée, aucun texte qui déborde, anti-spoiler.
// Playwright headless, un navigateur, un contexte, un onglet, tout fermé à la fin.
// Usage : node tests/complet.mjs [--cartes]   (--cartes : avec le style commun des images)
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findSpoilers, checkFiles } from '../scripts/prima/antispoiler.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4183, URL_ = `http://127.0.0.1:${PORT}/`, cartes = process.argv.includes('--cartes');
const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'manifest.json'), 'utf8'));
const srv = spawn('node', [path.join(ROOT, 'scripts', 'serve.mjs')], { env: { ...process.env, PORT }, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const problems = new Set(); let games = 0, images = 0, where = '';
page.on('console', m => { if (['error', 'warning'].includes(m.type())) problems.add(`${where} console : ${m.text()} ${m.location().url}`); });
page.on('pageerror', e => problems.add(`${where} exception : ${e}`));
await page.addInitScript(cartes => {
  localStorage.setItem('infinidle_debug', '1');
  window.__broken = [];
  addEventListener('error', e => { if (e.target.tagName === 'IMG') window.__broken.push(e.target.src); }, true);
  if (cartes) addEventListener('DOMContentLoaded', () => document.documentElement.classList.add('cartes'));
}, cartes);
const ready = () => page.waitForFunction(() => !document.getElementById('q').disabled, null, { timeout: 20000 });
const settle = () => page.evaluate(async () => {
  const imgs = [...document.images]; imgs.forEach(i => { i.loading = 'eager'; });
  await Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.addEventListener('load', r); i.addEventListener('error', r); setTimeout(r, 15000); })));
});
async function check(step) {
  await settle();
  const r = await page.evaluate(() => {
    const vis = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
    const over = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) over.push(`page trop large (${document.documentElement.scrollWidth}/${innerWidth})`);
    for (const e of document.querySelectorAll('.c, .c > span, .chipg span, button, .ttl, .card p, .card small, .stat, .hd > div, .hintchip, .info, #winp, blockquote, .clue, #sug button, figcaption')) {
      if (!vis(e) || e.closest('#tabs')) continue;
      // texte qui sort de sa boîte : mesuré sur le texte lui-même
      const box = e.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(e); const t = range.getBoundingClientRect();
      const scroller = e.closest('#sug');
      if (t.width && (t.left < box.left - 2 || t.right > box.right + 2 || (!scroller && (t.top < box.top - 4 || t.bottom > box.bottom + 4)))) over.push(`${e.tagName.toLowerCase()}.${e.className.toString().split(' ')[0]} « ${e.textContent.trim().slice(0, 40)} » ${Math.round(t.width)}/${Math.round(box.width)} px`);
    }
    return { over, broken: [...window.__broken, ...[...document.images].filter(i => vis(i) && i.complete && !i.naturalWidth).map(i => i.src)], n: document.images.length };
  });
  images += r.n;
  r.over.slice(0, 5).forEach(o => problems.add(`${where} ${step} débordement : ${o}`));
  r.broken.forEach(b => problems.add(`${where} image cassée : ${b}`));
}
const choose = async n => { await page.fill('#q', n); await page.locator(`#sug button[data-n="${n.replace(/["\\]/g, '\\$&')}"]`).first().dispatchEvent('mousedown'); };
try {
  for (const [vp, size] of [['ordinateur', { width: 1280, height: 900 }], ['téléphone', { width: 390, height: 844 }]]) {
    await page.setViewportSize(size);
    where = `[${vp}] accueil`; await page.goto(URL_); await page.waitForSelector('.card'); await check('accueil');
    for (const u of man.universes) for (const c of u.cats) {
      const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', u.id, c.id + '.json'), 'utf8'));
      where = `[${vp}] ${u.id}/${c.id}`;
      await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('infinidle') || '{}'); s.mode = {}; localStorage.setItem('infinidle', JSON.stringify(s)); });
      await page.goto(`${URL_}#${u.id}/${c.id}`); await page.reload(); await ready();
      const modes = await page.locator('#modes button').count() ? await page.locator('#modes button').evaluateAll(b => b.map(x => x.dataset.m)) : ['classique'];
      for (const mode of modes) {
        where = `[${vp}] ${u.id}/${c.id} ${mode}`;
        if (mode !== 'classique') { await page.click(`#modes button[data-m="${mode}"]`); await ready(); }
        const target = await page.evaluate(() => window.__target());
        // noms les plus longs d'abord : ce sont eux qui débordent
        const long = [...data.entries].sort((a, b) => b.n.length - a.n.length).map(x => x.n).filter(n => n !== target).slice(0, 2);
        const wide = data.entries.filter(x => x.n !== target).sort((a, b) => JSON.stringify(b.v).length - JSON.stringify(a.v).length)[0].n;
        for (const n of new Set([...long, wide])) await choose(n);
        await page.fill('#q', target.slice(0, 3)); await check('autocomplétion'); await page.fill('#q', '');
        await check(mode);
        if (['image', 'silhouette'].includes(mode)) {
          await page.click('#q ~ .listbtn');
          if (await page.locator('#sug .ava, #grid .ava').count()) problems.add(`${where} : des vignettes permettent de deviner`);
          await page.click('#q ~ .listbtn');
        }
        await choose(target);
        await page.locator('#win').waitFor({ state: 'visible', timeout: 5000 });
        await page.waitForTimeout(150);
        await check('victoire');
        games++;
      }
      if (u.id === 'prima') findSpoilers(await page.content()).forEach(s => problems.add(`${where} anti-spoiler : ${s}`));
    }
    console.log(`${vp} : ${games} parties au total`);
  }
} catch (e) { problems.add(`${where} : ${e.message.split('\n')[0]}`); }
finally { await page.close(); await context.close(); await browser.close(); srv.kill(); }
checkFiles().forEach(s => problems.add('anti-spoiler : ' + s));
console.log(`${games} parties, ${images} images contrôlées${cartes ? ' (style cartes)' : ''}.`);
if (problems.size) { console.log([...problems].slice(0, 60).join('\n')); console.log(`\n${problems.size} problème(s)`); process.exit(1); }
console.log('Aucun problème.');
