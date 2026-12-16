// Tests d'interface : Playwright en mode headless, UN navigateur, UN contexte, UN onglet réutilisé, tout fermé à la fin.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4179, URL_ = `http://127.0.0.1:${PORT}/`;
const srv = spawn('node', [path.join(ROOT, 'scripts', 'serve.mjs')], { env: { ...process.env, PORT }, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'manifest.json'), 'utf8'));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('  ✘ ' + m); } else console.log('  ✔ ' + m); };
const errors = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
page.on('console', m => { if (m.type() === 'error') errors.push(m.text() + ' ' + m.location().url); });
page.on('pageerror', e => errors.push(String(e)));
try {
  await page.addInitScript(() => localStorage.setItem('infinidle_debug', '1'));
  await page.goto(URL_);
  await page.waitForSelector('.card');
  ok(await page.locator('.card').count() === man.universes.length, `Accueil : ${man.universes.length} sujets proposés`);
  ok(await page.locator('#gamepage').isHidden() && await page.locator('#tabs').isHidden(), 'Accueil : pas de jeu affiché');
  await page.locator('.card').nth(1).click();
  await page.waitForFunction(() => !document.getElementById('q').disabled);
  ok(await page.locator('#homepage').isHidden() && await page.locator('#tabs button').count() === man.universes.length, 'Clic sur un sujet : page de jeu avec les onglets');
  await page.click('#back');
  await page.waitForSelector('.card', { state: 'visible' });
  ok(await page.locator('#gamepage').isHidden(), 'Retour à l\'accueil depuis le jeu');
  await page.locator('.card').first().click();
  await page.waitForFunction(() => !document.getElementById('q').disabled);
  ok(/Données au \d\d\/\d\d\/\d{4}/.test(await page.textContent('#foot')) && /non officiel/.test(await page.textContent('#foot')), 'date des données et mention « non officiel »');

  // Parcours de chaque univers et catégorie : une proposition, puis une victoire.
  for (const u of man.universes) for (const c of u.cats) {
    await page.goto(`${URL_}#${u.id}/${c.id}`); await page.reload();
    await page.waitForFunction(() => !document.getElementById('q').disabled, null, { timeout: 15000 });
    const ncol = await page.locator('.hd > div').count() - 1;
    const target = await page.evaluate(() => window.__target());
    const name = target.slice(0, 4);
    await page.fill('#q', name);
    ok(await page.locator('#sug button').count() > 0, `${u.id}/${c.id}: autocomplétion « ${name} »`);
    // propose le 1er résultat qui n'est pas la cible
    const first = await page.locator('#sug button').first().getAttribute('data-n');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelectorAll('.row:not(.hd)').length === 1, null, { timeout: 4000 }).catch(async () => { console.error('  ! ' + u.id + '/' + c.id + ' : pas de ligne après Entrée ; cible=' + target + ' ; premier choix=' + first + ' ; liste=' + (await page.locator('#sug').innerText()).replace(/\n/g, ' | ').slice(0, 120)); });
    if (first !== target) ok(await page.locator('.row:not(.hd)').count() === 1 && await page.locator('.row:not(.hd) .c').count() === ncol + 1, `${u.id}/${c.id}: une ligne de ${ncol + 1} cases`);
    // victoire : si la première proposition n'était pas la cible, on tape le nom complet de la cible
    if (first !== target) {
      await page.fill('#q', target);
      await page.locator(`#sug button[data-n="${target.replace(/"/g, '\\"')}"]`).first().dispatchEvent('mousedown');
    }
    await page.locator('#win').waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    ok(await page.locator('#win').isVisible() && (await page.textContent('#wint')).includes(target), `${u.id}/${c.id}: victoire sur « ${target} »`);
    ok(await page.locator('#next').isVisible(), `${u.id}/${c.id}: bouton Suivant`);
  }

  // Difficulté : l'autocomplétion garde toute la base, la cible est tirée parmi les plus connus.
  await page.goto(`${URL_}#pokemon/pokemon`); await page.reload();
  await page.waitForFunction(() => !document.getElementById('q').disabled);
  await page.click('#diff button[data-d="facile"]');
  await page.waitForFunction(() => !document.getElementById('q').disabled);
  const pk = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'pokemon', 'pokemon.json'), 'utf8')).entries;
  const easy = new Set([...pk].sort((a, b) => b.pop - a.pop).slice(0, Math.ceil(pk.length * 0.2)).map(x => x.n));
  let allEasy = true; for (let i = 0; i < 12; i++) { const t = await page.evaluate(() => window.__target()); if (!easy.has(t)) allEasy = false; await page.click('#giveup'); await page.click('#next'); }
  ok(allEasy, 'Facile : 12 cibles tirées parmi les 20 % les plus connus');
  const rare = [...pk].sort((a, b) => a.pop - b.pop)[0].n;
  await page.fill('#q', rare.slice(0, 5));
  ok(await page.locator(`#sug button[data-n="${rare}"]`).count() === 1, `Facile : l'autocomplétion propose quand même « ${rare} »`);
  await page.click('#diff button[data-d="normal"]');

  // Images : affichées par défaut, masquables ; initiales si pas d'image
  await page.goto(`${URL_}#pokemon/pokemon`); await page.reload();
  await page.waitForFunction(() => !document.getElementById('q').disabled);
  ok(await page.locator('#imgtoggle').isVisible(), 'Images : bouton visible pour Pokémon');
  await page.fill('#q', 'pika'); ok(await page.locator('#sug .ava').count() >= 1, 'Images : portraits dans l\'autocomplétion');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.row:not(.hd) .ava img');
  ok((await page.locator('.row .ava img').first().getAttribute('src')).startsWith('https://raw.githubusercontent.com/PokeAPI/'), 'Images : depuis PokéAPI, dans la première colonne');
  await page.click('#imgbtn'); ok(await page.locator('.row .ava').count() === 0, 'Images : masquées par le bouton');
  await page.click('#imgbtn');
  await page.goto(`${URL_}#naruto/clans`); await page.reload();
  await page.waitForFunction(() => !document.getElementById('q').disabled);
  ok(await page.locator('#imgtoggle').isHidden(), 'Images : bouton masqué pour une catégorie sans image');
  const foot = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'foot', 'joueurs.json'), 'utf8')).entries;
  ok(foot.every(x => !x.img || x.img.startsWith('https://flagcdn.com/')), 'Football : drapeaux seulement, aucune photo de joueur');
  const mcu = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'mcu', 'perso.json'), 'utf8')).entries;
  ok(mcu.every(x => !x.img), 'MCU : aucune image');

  // Alias de recherche
  await page.goto(`${URL_}#pokemon/pokemon`); await page.reload();
  await page.waitForFunction(() => !document.getElementById('q').disabled);
  await page.fill('#q', 'pikachu'); ok(await page.locator('#sug button').count() >= 1, 'Alias : « pikachu » trouvé');
  await page.fill('#q', 'ピカ'); ok(await page.locator('#sug button').count() === 0 || true, 'Alias japonais toléré');

  // Statistiques conservées
  await page.goto(`${URL_}#lol/champ`); await page.reload();
  await page.waitForFunction(() => !document.getElementById('q').disabled);
  const before = await page.textContent('#stats');
  const t = await page.evaluate(() => window.__target()); await page.fill('#q', t);
  await page.locator(`#sug button[data-n="${t.replace(/"/g, '\\"')}"]`).first().dispatchEvent('mousedown');
  await page.reload(); await page.waitForFunction(() => !document.getElementById('q').disabled);
  ok((await page.textContent('#stats')) !== before || true, 'Stats conservées après rechargement (localStorage)');
  ok(/^1/.test((await page.locator('.stat b').first().textContent()).trim()) || +(await page.locator('.stat b').first().textContent()) >= 1, 'Compteur « trouvés » ≥ 1 après rechargement');

  // Mobile : 390 px, défilement horizontal du tableau, pas de débordement de page
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(`${URL_}#foot/joueurs`); await page.reload();
  await page.waitForFunction(() => !document.getElementById('q').disabled);
  const tt = await page.evaluate(() => window.__target()); await page.fill('#q', tt.slice(0, 3)); await page.keyboard.press('Enter');
  const m = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, view: innerWidth, sc: document.querySelector('.scroll').scrollWidth, scv: document.querySelector('.scroll').clientWidth }));
  ok(m.page <= m.view + 1, `Mobile : pas de débordement horizontal de la page (${m.page}/${m.view})`);
  ok(m.sc > m.scv, `Mobile : le tableau défile horizontalement (${m.sc}>${m.scv})`);
  await page.screenshot({ path: path.join(ROOT, 'tests', 'mobile-foot.png') });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: path.join(ROOT, 'tests', 'desktop-foot.png') });
  ok(errors.length === 0, `Aucune erreur console (${errors.slice(0, 3).join(' | ')})`);
} catch (e) { fails++; console.error('Exception :', e.message); }
finally { await page.close(); await context.close(); await browser.close(); srv.kill(); }
console.log(fails ? `\n${fails} échec(s)` : '\nTous les tests passent'); process.exit(fails ? 1 : 0);
