// Multijoueur et nouveaux modes. Un navigateur headless, un contexte, UN onglet : les joueurs sont des iframes. Tout est fermé à la fin.
// `node tests/multi.mjs` (liaison locale) ; `node tests/multi.mjs --peer` ajoute un essai réel de la liaison PeerJS.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4181, URL_ = `http://127.0.0.1:${PORT}/`;
const srv = spawn('node', [path.join(ROOT, 'scripts', 'serve.mjs')], { env: { ...process.env, PORT }, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('  ✘ ' + m); } else console.log('  ✔ ' + m); };
const errors = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => { errors.push(String(e));});
page.on('dialog', d => d.accept());

async function frames(n, query) {
  await page.goto(URL_);
  await page.waitForSelector('.card');
  await page.evaluate(({ n, query }) => { document.body.innerHTML = Array.from({ length: n }, (_, i) => `<iframe name="j${i}" src="/${query}#multi" style="width:400px;height:880px;border:0"></iframe>`).join(''); }, { n, query });
  await page.waitForTimeout(1500);
  const f = Array.from({ length: n }, (_, i) => page.frame({ name: 'j' + i }));
  for (const x of f) await x.waitForSelector('#pname');
  return f;
}
const names = ['Alice', 'Bruno', 'Chloé'];
async function room(f) {
  await f[0].fill('#pname', names[0]); await f[0].click('#create');
  await f[0].waitForSelector('#rcode', { timeout: 20000 });
  const code = await f[0].textContent('#rcode');
  for (let i = 1; i < f.length; i++) { await f[i].fill('#pname', names[i]); await f[i].fill('#pcode', code); await f[i].click('#join'); await f[i].waitForSelector('#rcode', { timeout: 20000 }); }
  return code;
}
const settle = () => page.waitForTimeout(500);

try {
  const f = await frames(3, '?net=local');
  const code = await room(f);
  ok(/^[A-Z]{5}$/.test(code), 'code de salon à 5 lettres');
  await settle();
  ok(await f[0].locator('.pl').count() === 3, 'salon : 3 joueurs visibles chez l\'hôte');
  await f[0].selectOption('#su', 'pokemon'); await settle();
  ok((await f[2].textContent('#msettings')).includes('Pokémon'), 'le sujet choisi par l\'hôte s\'affiche chez les invités');
  await f[0].click('#start');
  for (const x of f) await x.waitForSelector('#mbanner .ttl');
  ok(await f[0].locator('#mq').isEnabled() && await f[1].locator('#mq').isDisabled(), 'seul le joueur dont c\'est le tour peut écrire');

  const play = async (i, text, pos = 0) => { await f[i].fill('#mq', text); await f[i].locator('#msug button').nth(pos).dispatchEvent('mousedown'); await settle(); };
  const ncol = 5;
  await play(0, 'Magicarpe');
  const hiddenOf = i => f[i].locator('.move').first().locator('.c.hidden').count();
  const total = await f[0].locator('.move').first().locator('.c').count();
  const expected = total >= 5 ? Math.round(total / 3) : Math.max(1, Math.floor(total / 2));
  const won = async () => (await f[0].getAttribute('#mbanner', 'class')).includes('end');
  if (!await won()) {
    ok(await hiddenOf(0) === 0, 'le joueur voit toutes ses couleurs');
    ok(await hiddenOf(1) === total - expected && await hiddenOf(2) === total - expected, `les autres voient ${expected} couleurs sur ${total}`);
    ok((await f[1].textContent('.move')).includes('Magicarpe'), 'les autres voient le nom proposé');
    ok(await f[0].locator('.eye').count() === expected, 'le joueur sait lesquelles de ses cases sont vues');
    ok(await f[1].locator('#mq').isEnabled() && await f[0].locator('#mq').isDisabled(), 'la main passe au joueur suivant');
    await f[1].fill('#mq', 'Magicarpe');
    ok(await f[1].locator('#msug button[data-n="Magicarpe"]').count() === 0, 'un nom proposé disparaît pour tous les joueurs');
    await f[1].fill('#mq', ''); await f[1].click('#mq + .listbtn');
    ok(await f[1].locator('#msug.liste button').count() >= 50 && await f[1].locator('#msug button[data-n="Magicarpe"]').count() === 0, 'liste déroulante : tous les noms restants');
    ok(await f[1].locator('#msug.liste button .ava').count() >= 50, 'liste déroulante : avec les images');
    await f[1].click('#mq + .listbtn');
    ok(!await f[1].locator('#msug').isVisible(), 'liste déroulante : le bouton la referme');
    await f[1].click('button[data-a="giveup"]'); await settle();
    ok(await f[2].locator('#mq').isEnabled(), 'abandon : la main passe, le joueur est sauté');
    await f[2].click('button[data-a="giveup"]'); await settle();
    ok(await f[0].locator('#mq').isEnabled(), 'il reste un joueur : c\'est de nouveau à lui');
    await f[0].click('button[data-a="giveup"]'); await settle();
  }
  ok(await won(), 'tout le monde abandonne : la manche se termine');
  const reveal = (await f[1].textContent('#mbanner p')).match(/C'était (.+?)\. Toutes/)[1];
  ok(await hiddenOf(1) === 0, 'fin de manche : toutes les couleurs sont révélées');

  // manche 2 : quelqu'un trouve (on utilise le nom révélé n'est plus possible, on essaie donc jusqu'à la victoire forcée ci-dessous)
  await f[0].click('button[data-a="lobby"]'); await settle();
  await f[0].selectOption('#su', 'valorant'); await f[0].selectOption('#sc', 'cartes'); await f[0].selectOption('#sd', 'expert'); await settle();
  await f[0].click('#start'); await settle(); await settle();
  const maps = await page.evaluate(async () => (await (await fetch('/data/valorant/cartes.json')).json()).entries.map(e => e.n));
  const done = new Set();
  for (let t = 0; t < 45 && !await won(); t++) {
    let i = -1; for (let k = 0; k < 3; k++) if (await f[k].locator('#mq').isEnabled()) i = k;
    if (i < 0) { await settle(); continue; }
    const n = maps.find(m => !done.has(m)); done.add(n);
    await f[i].fill('#mq', n); await f[i].locator(`#msug button[data-n="${n}"]`).dispatchEvent('mousedown'); await page.waitForTimeout(250);
  }
  await settle();
  ok(await won() && /trouvé/.test(await f[0].textContent('#mbanner .ttl')), 'quelqu\'un trouve : victoire annoncée');
  const scores = await f[2].locator('.pl b').allTextContents();
  ok(scores.map(Number).reduce((a, b) => a + b, 0) === 1, 'le gagnant marque 1 point');
  await page.screenshot({ path: path.join(ROOT, 'tests', 'multi.png') });
  await f[0].click('button[data-a="next"]'); await settle(); await settle();
  ok(!await won() && await f[2].locator('.move').count() === 0, 'manche suivante : plateau vide');

  // les nouveaux modes à plusieurs : même énigme pour tous, propositions visibles, sans couleurs
  for (let k = 0; k < 3; k++) { await f[k].click('button[data-a="giveup"]'); await settle(); }
  await f[0].click('button[data-a="lobby"]'); await settle();
  for (const [u, c, m] of [['pokemon', 'pokemon', 'image'], ['pokemon', 'pokemon', 'silhouette'], ['mcu', 'perso', 'citation']]) {
    await f[0].selectOption('#su', u); await f[0].selectOption('#sc', c).catch(() => {}); await settle();
    await f[0].waitForSelector(`#sm option[value="${m}"]`, { state: 'attached', timeout: 15000 });
    await f[0].selectOption('#sm', m); await settle();
    await f[0].click('#start');
    for (const x of f) await x.waitForSelector('#mriddle ' + (m === 'citation' ? 'blockquote' : 'img'), { timeout: 20000 });
    const look = i => m === 'citation' ? f[i].textContent('#mriddle blockquote') : f[i].locator('#mriddle img').evaluate(e => e.getAttribute('src') + '|' + e.style.filter);
    const seen = [await look(0), await look(1), await look(2)];
    ok(new Set(seen).size === 1, `${m} : la même énigme chez les 3 joueurs`);
    let i = 0; for (let k = 0; k < 3; k++) if (await f[k].locator('#mq').isEnabled()) i = k;
    await f[i].fill('#mq', 'a'); await f[i].locator('#msug button').first().dispatchEvent('mousedown'); await settle();
    const other = (i + 1) % 3;
    if (m !== 'citation' && !(await f[0].getAttribute('#mbanner', 'class')).includes('end')) ok(await f[other].locator('#mlog .ava, #msug .ava').count() === 0, `${m} : aucune vignette pendant la manche`);
    ok(await f[other].locator('.move .verdict').count() === 1 && await f[other].locator('.move .c').count() === 0, `${m} : proposition visible des autres, sans couleurs`);
    if (m === 'image' && !(await f[0].getAttribute('#mbanner', 'class')).includes('end')) ok((await look(other)) !== seen[other], 'image : elle se précise pour tout le monde après une erreur');
    if (m !== 'citation') await f[1].waitForFunction(() => { const e = document.querySelector('#mriddle img'); return e.complete && e.naturalWidth > 0; }, null, { timeout: 15000 }).catch(() => {});
    await settle(); await page.screenshot({ path: path.join(ROOT, 'tests', `multi-${m}.png`) });
    for (let t = 0; t < 4 && !(await f[0].getAttribute('#mbanner', 'class')).includes('end'); t++) for (let k = 0; k < 3; k++) { const b = f[k].locator('button[data-a="giveup"]'); if (await b.count()) { await b.click(); await settle(); } }
    ok((await f[2].textContent('#mbanner p')).includes("C'était") && (m === 'citation' || (await f[2].locator('#mriddle img').evaluate(e => e.style.filter)) === 'none'), `${m} : fin de manche, réponse dévoilée`);
    await f[0].click('button[data-a="lobby"]'); await settle();
  }
  await f[0].selectOption('#su', 'valorant'); await settle();
  await f[0].click('#start'); await settle(); await settle();

  // départ d'un joueur
  await page.evaluate(() => document.querySelector('iframe[name=j2]').remove()); await settle();
  ok((await f[0].textContent('#mplayers')).includes('déconnecté'), 'un joueur parti est marqué déconnecté');
  await f[0].click('.backlink'); await page.waitForTimeout(800);
  ok((await f[1].textContent('#multipage')).includes('L\'hôte a fermé le salon'), 'l\'hôte quitte : les invités sont prévenus');

  if (process.argv.includes('--peer')) {
    const g = await frames(2, '');
    await room(g); await settle();
    ok(await g[0].locator('.pl').count() === 2, 'PeerJS : un invité rejoint réellement le salon');
    await g[0].click('#start'); await g[1].waitForSelector('#mbanner .ttl', { timeout: 15000 });
    ok(true, 'PeerJS : la manche démarre chez l\'invité');
  }

  await page.goto('about:blank'); // repart d'une page intacte après les iframes
  // Modes solo
  await page.goto(`${URL_}#pokemon/pokemon`); await page.reload();
  await page.waitForFunction(() => !document.getElementById('q').disabled);
  for (const m of ['image', 'silhouette']) {
    await page.click(`#modes button[data-m="${m}"]`);
    await page.waitForSelector('#riddle img');
    const css = await page.locator('#riddle img').evaluate(e => e.style.filter);
    ok(m === 'image' ? css.startsWith('blur') : css === 'brightness(0)', `mode ${m} : image masquée (${css})`);
    await page.waitForFunction(() => { const i = document.querySelector('#riddle img'); return i.complete && i.naturalWidth > 0; }, null, { timeout: 15000 }).catch(() => {});
    ok(await page.locator('#riddle img').evaluate(e => e.naturalWidth > 0), `mode ${m} : image chargée`);
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(ROOT, 'tests', `mode-${m}.png`) });
    await page.click('#giveup');
    ok(await page.locator('#riddle img').evaluate(e => e.style.filter) === 'none', `mode ${m} : image dévoilée à la fin`);
  }
  await page.click('#modes button[data-m="classique"]');
  await page.goto(`${URL_}#mcu/perso`); await page.reload();
  await page.waitForFunction(() => !document.getElementById('q').disabled);
  await page.click('#modes button[data-m="citation"]');
  await page.waitForSelector('#riddle blockquote');
  await page.screenshot({ path: path.join(ROOT, 'tests', 'mode-citation.png') });
  const t = await page.evaluate(() => { localStorage.setItem('infinidle_debug', '1'); return true; });
  await page.reload(); await page.waitForSelector('#riddle blockquote');
  const target = await page.evaluate(() => window.__target());
  await page.fill('#q', target); await page.locator(`#sug button[data-n="${target}"]`).dispatchEvent('mousedown');
  ok(await page.locator('#win').isVisible(), 'mode citation : on peut gagner');
  await page.click('#modes button[data-m="classique"]');

  // Indice après 5 essais
  await page.waitForFunction(() => !document.getElementById('q').disabled);
  ok(await page.locator('#hint').isHidden(), 'indice : caché au début');
  const goal = await page.evaluate(() => window.__target());
  const others = await page.evaluate(async g => (await (await fetch('/data/mcu/perso.json')).json()).entries.filter(e => e.n !== g).slice(0, 5).map(e => e.n), goal);
  for (const n of others) { await page.fill('#q', n); await page.locator(`#sug button[data-n="${n.replace(/"/g, '\\"')}"]`).dispatchEvent('mousedown'); }
  ok(await page.locator('#hint').isVisible(), 'indice : proposé après 5 essais');
  await page.click('#hint');
  ok(await page.locator('.hintchip').count() === 1 && await page.locator('#hint').isHidden(), 'indice : un seul à la fois');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(ROOT, 'tests', 'jeu.png') });
  await page.goto(URL_); await page.reload(); await page.waitForSelector('.card');
  await page.screenshot({ path: path.join(ROOT, 'tests', 'accueil.png') });
  await page.setViewportSize({ width: 390, height: 800 });
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'accueil mobile sans débordement');
  await page.screenshot({ path: path.join(ROOT, 'tests', 'accueil-mobile.png') });
  ok(errors.length === 0, `aucune erreur console (${errors.slice(0, 3).join(' | ')})`);
} catch (e) { fails++; console.error('Exception :', e.message); }
finally { await page.close(); await context.close(); await browser.close(); srv.kill(); }
console.log(fails ? `\n${fails} échec(s)` : '\nTous les tests passent'); process.exit(fails ? 1 : 0);
