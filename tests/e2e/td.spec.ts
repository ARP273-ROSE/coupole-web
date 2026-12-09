/**
 * Calculateurs de TD (0.6.2) : rubrique dans la navigation, calculateur « Parallaxe (TP du cours) » : exemple ISS
 * et Lune, pas-à-pas, dessin, saisie fautive dite, export du détail ; aucune erreur dans la console.
 */
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

test('Parallaxe (TP du cours) : exemple, pas-à-pas, dessin, export', async ({ page }, info) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(String(e)));
  page.on('console', (m) => {
    // WebKit signale en console les styles de ses propres listes déroulantes refusés par la politique de sécurité
    // (sans effet sur l'affichage, comme dans site.spec.ts)
    if (m.type() === 'error' && !/celestrak|Refused to apply a stylesheet/i.test(m.text())) erreurs.push(m.text());
  });
  await page.goto('./#/');
  await page.evaluate(() => localStorage.clear());
  await page.goto('./#/td');
  await expect(page.locator('h1')).toHaveText(/Calculateurs de TD|Course calculators/);
  await page.locator('a.carte-td').first().click();
  await expect(page).toHaveURL(/#\/td\/parallaxe/);
  await page.getByRole('button', { name: /^(Exemple|Example)$/ }).click();
  const etapes = page.locator('.td-etapes li');
  await expect(etapes).toHaveCount(6);
  await expect(etapes.nth(4)).toContainText(/419,99|419\.99/);
  const pixels = await page.locator('canvas.td-schema').evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    const vus = new Set<number>();
    for (let i = 0; i < d.length; i += 4 * 97) vus.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
    return vus.size;
  });
  expect(pixels).toBeGreaterThan(8);
  await page.screenshot({ path: `test-results/captures/td-iss-${info.project.name}.png`, fullPage: true });
  await page.locator('#td-cible').selectOption('lune');
  await page.getByRole('button', { name: /^(Exemple|Example)$/ }).click();
  await expect(page.locator('.td-etapes li')).toHaveCount(7);
  await expect(page.locator('.td-etapes')).toContainText(/Meeus/);
  const telechargement = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exporter le détail|Export the details/ }).click();
  expect((await telechargement).suggestedFilename()).toBe('parallaxe_tp.csv');
  await page.locator('#td-p1').fill('48°61′ N 2 E');
  await page.getByRole('button', { name: /^(Calculer|Calculate)$/ }).click();
  await expect(page.locator('.td-etat')).toContainText('≥ 60');
  expect(erreurs).toEqual([]);
});

test.describe('TLE', () => {
  // WebKit : les requêtes d'une page tenue par le service worker échappent à page.route ; ici on le coupe
  test.use({ serviceWorkers: 'block' });
test('ISS : TLE récupéré tout seul au calcul (CelesTrak permis par la politique de sécurité), puis hors ligne', async ({ page }) => {
  const ref = JSON.parse(readFileSync(new URL('../references/parallaxe_reference_skyfield.json', import.meta.url), 'utf-8'));
  const c = ref.iss[0];
  const instant = `${c.utc[1][0]}-${String(c.utc[1][1]).padStart(2, '0')}-${String(c.utc[1][2]).padStart(2, '0')} ${String(c.utc[1][3]).padStart(2, '0')}:${String(c.utc[1][4]).padStart(2, '0')}:${c.utc[1][5].toFixed(3).padStart(6, '0')}`;
  let appels = 0;
  let enLigne = true;
  await page.route('https://celestrak.org/**', (r) => {
    appels++;
    if (!enLigne) return r.abort('internetdisconnected');
    return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'text/plain' }, body: 'ISS (ZARYA)\n' + ref.tle.join('\n') + '\n' });
  });
  await page.goto('./#/');
  await page.evaluate(() => localStorage.clear());
  await page.goto('./#/td/parallaxe');
  expect(appels).toBe(0); // rien n'est demandé à l'ouverture
  await page.locator('#td-cible').selectOption('iss');
  await page.getByRole('button', { name: /^(Exemple|Example)$/ }).click();
  await page.locator('#td-instant').fill(instant);
  await page.getByRole('button', { name: /^(Calculer|Calculate)$/ }).click();
  await expect(page.locator('.td-etat')).toContainText('CelesTrak');
  await expect(page.locator('.td-eph textarea')).toHaveValue(/^1 25544/);
  expect(appels).toBe(1);
  // hors ligne : le TLE gardé sert encore, aucune nouvelle requête nécessaire (il est proche de l'instant)
  enLigne = false;
  await page.reload();
  await page.locator('#td-cible').selectOption('iss');
  await page.getByRole('button', { name: /^(Exemple|Example)$/ }).click();
  await page.locator('#td-instant').fill(instant);
  await page.getByRole('button', { name: /^(Calculer|Calculate)$/ }).click();
  await expect(page.locator('.td-etat')).toContainText(/cache/);
  expect(appels).toBe(1);
});
});

test('schéma : molette, pincement aux doigts et « gesturechange » de Safari commandent le zoom', async ({ page }) => {
  await page.goto('./#/td/parallaxe');
  await page.getByRole('button', { name: /^(Exemple|Example)$/ }).click();
  const toile = page.locator('canvas.td-schema');
  const curseur = page.locator('.td-zoom input[type=range]');
  expect(await toile.evaluate((c) => getComputedStyle(c).touchAction)).toBe('pan-y');
  await expect(curseur).toHaveValue('10');
  await toile.dispatchEvent('wheel', { deltaY: -300, deltaMode: 0 });
  await expect.poll(async () => Number(await curseur.inputValue())).toBeGreaterThan(15);
  await toile.dblclick();
  await expect(curseur).toHaveValue('10');
  const bb = (await toile.boundingBox())!;
  const cx = bb.x + bb.width / 2,
    cy = bb.y + bb.height / 2;
  const pt = (type: string, id: number, x: number) =>
    toile.dispatchEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 1, clientX: x, clientY: cy, buttons: 1 });
  await pt('pointerdown', 1, cx - 20);
  await pt('pointerdown', 2, cx + 20);
  await pt('pointermove', 1, cx - 60);
  await pt('pointermove', 2, cx + 60);
  await pt('pointerup', 1, cx - 60);
  await pt('pointerup', 2, cx + 60);
  await expect(curseur).toHaveValue('30');
  await toile.dblclick();
  const empeche = await toile.evaluate((c) => {
    const geste = (type: string, scale: number): Event => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(e, 'scale', { value: scale });
      c.dispatchEvent(e);
      return e;
    };
    const d = geste('gesturestart', 1);
    geste('gesturechange', 4);
    geste('gestureend', 4);
    return d.defaultPrevented;
  });
  expect(empeche).toBe(true);
  await expect(curseur).toHaveValue('40');
});

/** Open-Meteo simulé (réponses réelles enregistrées par Coupole) : jamais de réseau ; rend les adresses demandées. */
async function meteoSimulee(page: import('@playwright/test').Page): Promise<string[]> {
  const rep = JSON.parse(readFileSync(new URL('../references/td_meteo_reponses.json', import.meta.url), 'utf-8')) as Record<string, unknown>;
  const urls: string[] = [];
  await page.route(/https:\/\/(ensemble-api|archive-api)\.open-meteo\.com\/.*|https:\/\/api\.open-meteo\.com\/v1\/forecast.*/, (r) => {
    const u = r.request().url();
    urls.push(u);
    const t = u.includes('ensemble-api') ? 'ensemble' : u.includes('archive-api') ? 'archive' : 'prevision';
    return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
      body: JSON.stringify(rep['paris_' + t]) });
  });
  return urls;
}

test.describe('Planificateur de parallaxe', () => {
  test.use({ serviceWorkers: 'block' });
  test('ISS : CelesTrak en panne → ARISS ; créneaux, ciel, détail, agenda ; Lune', async ({ page }, info) => {
    const ref = JSON.parse(readFileSync(new URL('../references/td_planif_reference.json', import.meta.url), 'utf-8'));
    const erreurs: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error' && !/celestrak|503|Refused to apply a stylesheet/i.test(m.text())) erreurs.push(m.text());
    });
    let ariss = 0;
    await page.route('https://celestrak.org/**', (r) => r.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' }, body: '' }));
    await page.route('https://live.ariss.org/**', (r) => {
      ariss++;
      return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'text/plain' }, body: 'ISS (ZARYA)\n' + ref.tle.join('\n') + '\n' });
    });
    const meteo = await meteoSimulee(page);
    await page.goto('./#/');
    await page.evaluate(() => localStorage.clear());
    await page.goto('./#/td/planif');
    await page.getByRole('button', { name: /^(Exemple|Example)$/ }).click();
    await expect(page.locator('#pl-meteo')).toBeChecked();
    await page.locator('#pl-debut').fill('2026-11-25');
    await page.locator('#pl-jours').fill('7');
    await page.getByRole('button', { name: /^(Chercher|Search)$/ }).click();
    await expect(page.locator('.pl-tableau tbody tr')).toHaveCount(7);
    expect(ariss).toBe(1);
    await expect(page.locator('.pl-tableau tbody tr').first()).toContainText('28/11/2026');
    await expect(page.locator('.td-detail')).toContainText(/ENTRE|BETWEEN/);
    const telechargement = page.waitForEvent('download');
    await page.getByRole('button', { name: /^(Agenda|Calendar) \(\.ics\)$/ }).click();
    expect((await telechargement).suggestedFilename()).toBe('parallaxe_creneaux.ics');
    await page.locator('.pl-tableau tbody tr').nth(2).click();
    await expect(page.locator('.pl-tableau tbody tr').nth(2)).toHaveClass(/choisi/);
    if (info.project.name.startsWith('chromium')) await page.screenshot({ path: info.outputPath('planif_iss.png'), fullPage: true });
    await page.locator('#pl-cible').selectOption('lune');
    await page.locator('#pl-jours').fill('45');
    await page.getByRole('button', { name: /^(Chercher|Search)$/ }).click();
    await expect(page.locator('.pl-tableau tbody tr').first()).toContainText('Δφ');
    expect(await page.locator('.pl-tableau tbody tr').count()).toBeGreaterThan(5);
    // météo des deux lieux : colonne, état ; au plus une requête par lieu et par type (jamais une par créneau)
    await expect(page.locator('.pl-tableau thead')).toContainText(/Météo|Weather/);
    await expect(page.locator('.td-etat')).toContainText(/météo|weather/i);
    expect(meteo.length).toBeLessThanOrEqual(6);
    if (info.project.name.startsWith('chromium')) await page.screenshot({ path: info.outputPath('planif_lune.png'), fullPage: true });
    // tendance de l'ISS sur 60 jours : heures indicatives « ± n min », classement par date
    await page.locator('#pl-cible').selectOption('iss');
    await page.locator('#pl-tendance').check();
    await page.locator('#pl-jours').fill('60');
    await page.getByRole('button', { name: /^(Chercher|Search)$/ }).click();
    await expect(page.locator('.pl-tableau tbody tr').last()).toContainText(/± \d+ min/);
    expect(await page.locator('.pl-tableau tbody tr').count()).toBeGreaterThan(20);
    await expect(page.locator('.td-etat')).toContainText(/2 ou 3 jours|2 or 3 days/);
    expect(erreurs).toEqual([]);
  });
});

test.describe('Pluies de météores', () => {
  test.use({ serviceWorkers: 'block' });
  test('calendrier, nuit du maximum, campagne, réduction', async ({ page }, info) => {
    const erreurs: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error' && !/Refused to apply a stylesheet/i.test(m.text())) erreurs.push(m.text());
    });
    const meteo = await meteoSimulee(page);
    await page.goto('./#/');
    await page.evaluate(() => localStorage.clear());
    await page.goto('./#/td');
    await page.getByRole('link', { name: /Pluies de météores|Meteor showers/ }).click();
    await expect(page).toHaveURL(/#\/td\/meteores$/);
    await page.getByRole('button', { name: /^(Exemple|Example)$/ }).click();
    await page.locator('#mt-annee').fill('2026');
    await page.locator('#mt-annee').dispatchEvent('change');
    await expect(page.locator('#panneau-mt-calendrier .pl-tableau tbody tr')).toHaveCount(39);
    const gem = page.locator('#panneau-mt-calendrier tr[data-code="GEM"]');
    await expect(gem).toContainText(/14\/12,? 13:44 UTC/);
    await expect(gem).toContainText(/04\/12 – 20\/12/);
    await expect(gem).toContainText('150');
    await gem.dblclick();
    await expect(page.locator('#onglet-mt-nuit')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#mt-nuit')).toHaveValue('2026-12-14');
    await expect(page.locator('#panneau-mt-nuit .td-detail')).toContainText(/Géminides|Geminids/);
    if (info.project.name.startsWith('chromium')) await page.screenshot({ path: info.outputPath('meteores_nuit.png'), fullPage: true });
    await page.locator('#mt-nuit').fill('2026-12-13');
    await page.locator('#mt-pluie').selectOption('');
    await page.getByRole('button', { name: /^(Calculer|Compute)$/ }).click();
    await expect(page.locator('#panneau-mt-nuit .td-detail')).toContainText(/452 météores attendus|452 meteors expected/);
    await expect(page.locator('#panneau-mt-nuit .td-detail')).toContainText(/Météo de la nuit noire|Weather during full darkness/);
    expect(meteo.length).toBeLessThanOrEqual(4);
    await page.locator('#onglet-mt-campagne').click();
    await page.locator('#mt-du').fill('2026-12-10');
    await page.locator('#mt-au').fill('2026-12-16');
    await page.getByRole('button', { name: /^(Chercher les nuits|Find nights)$/ }).click();
    await expect(page.locator('#panneau-mt-campagne .pl-tableau tbody tr').first()).toBeVisible();
    await expect(page.locator('#panneau-mt-campagne .pl-tableau')).toContainText('13/12/2026');
    const telechargement = page.waitForEvent('download');
    await page.getByRole('button', { name: /^(Agenda \.ics|\.ics calendar)$/ }).click();
    expect((await telechargement).suggestedFilename()).toBe('meteores_nuits.ics');
    await page.locator('#onglet-mt-reduction').click();
    await page.locator('#mt-rpluie').selectOption('GEM');
    await expect(page.locator('#mt-r')).toHaveValue('2.6');
    await page.locator('#mt-rdeb').fill('2026-12-14 01:00');
    await page.locator('#mt-rfin').fill('2026-12-14 02:00');
    await page.locator('#mt-n').fill('48');
    await page.getByRole('button', { name: /^(Calculer le ZHR|Compute the ZHR)$/ }).click();
    await expect(page.locator('#panneau-mt-reduction .td-detail')).toContainText(/ZHR = \d/);
    await page.locator('#mt-mags').fill('-1:2 0:4 1:9 2:21 3:38 4:55 5:30');
    await page.getByRole('button', { name: /^(Estimer r|Estimate r)$/ }).click();
    await expect(page.locator('#mt-r')).toHaveValue('1.99');
    if (info.project.name.startsWith('chromium')) await page.screenshot({ path: info.outputPath('meteores_reduction.png'), fullPage: true });
    expect(erreurs).toEqual([]);
  });
});

test.describe('Planificateur de nuit des météores', () => {
  test.use({ serviceWorkers: 'block' });
  test('relief gardé (hors ligne), où regarder, heure par heure, LM par comptage, séance IMO, lieux', async ({ page, context }, info) => {
    test.setTimeout(120_000);
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(String(e)));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/Refused to apply a stylesheet/i.test(m.text())) erreurs.push(m.text());
    });
    const rel = JSON.parse(readFileSync(new URL('../references/relief_chamonix.json', import.meta.url), 'utf-8')) as { lat: number; lon: number; z0: number; z: number[] };
    const { depuisMnt, cleLieu } = await import('../../src/calc/td_relief');
    const H = depuisMnt(rel.z0, rel.z, '2026-12-09T10:07Z');
    await page.goto('./#/');
    await page.evaluate(([cle, v]) => {
      localStorage.clear();
      localStorage.setItem(cle!, v!);
      localStorage.setItem('coupole-web:installation', JSON.stringify({ visites: 0, utilise: 0, plusTard: 0, jamais: true }));
    }, ['coupole-relief-v1:' + cleLieu(rel.lat, rel.lon), JSON.stringify(H)]);
    await page.goto('./#/td/meteores');
    const remplir = async (id: string, v: string): Promise<void> => {
      await page.locator(id).fill(v);
      await page.locator(id).dispatchEvent('change');
    };
    await remplir('#mt-nom', 'Chamonix');
    await remplir('#mt-alt', String(rel.z0));
    await remplir('#mt-lueurs', '200-260');
    await remplir('#mt-p', `${rel.lat.toFixed(4)} N, ${rel.lon.toFixed(4)} E`);
    await expect(page.locator('.td-formulaire')).toContainText(/Copernicus/);
    await page.locator('#mt-relief').check();
    await page.locator('#onglet-mt-nuit').click();
    await page.locator('#mt-meteo').uncheck();
    await page.locator('#mt-nuit').fill('2026-12-13');
    await page.locator('#mt-pluie').selectOption('GEM');
    await page.getByRole('button', { name: /^(Calculer|Compute)$/ }).click();
    const d = page.locator('#panneau-mt-nuit .td-detail');
    await expect(d).toContainText(/Où regarder|Where to look/);
    await expect(d).toContainText(/α ≈ \d+°, δ ≈ [+−]\d+°/);
    await expect(d).toContainText(/Heure par heure|Hour by hour/);
    await expect(d).toContainText(/sort du relief|clears the terrain/);
    await expect(d).toContainText(/derrière le relief|behind the terrain/);
    await expect(d).toContainText(/−18°/);
    // téléphone : les tableaux défilent dans leur cadre, la page ne déborde pas
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    let t = page.waitForEvent('download');
    await page.getByRole('button', { name: /^(Tableau horaire \(CSV\)|Hourly table \(CSV\))$/ }).click();
    expect((await t).suggestedFilename()).toBe('meteores_nuit_2026-12-13.csv');
    t = page.waitForEvent('download');
    await page.getByRole('button', { name: /^(Page imprimable|Printable page)$/ }).click();
    expect((await t).suggestedFilename()).toBe('meteores_nuit_2026-12-13.html');
    if (info.project.name.startsWith('chromium')) await page.screenshot({ path: info.outputPath('meteores_planif_nuit.png'), fullPage: true });
    // lieu gardé, puis hors ligne sans profil : message clair, rien ne bloque
    await page.getByRole('button', { name: /^(Garder ce lieu|Save this place)$/ }).click();
    await expect(page.locator('#mt-lieux option')).toContainText(['—', 'Chamonix']);
    await context.setOffline(true);
    await remplir('#mt-p', '48.8366 N, 2.3360 E');
    await page.getByRole('button', { name: /^(Profil du terrain|Terrain profile)$/ }).click();
    await expect(page.locator('.td-formulaire')).toContainText(/Hors ligne|Offline/);
    await page.locator('#mt-lieux').selectOption({ label: 'Chamonix' });
    await expect(page.locator('#mt-p')).toHaveValue(/45\.9237/);
    await expect(page.locator('.td-formulaire')).toContainText(/Copernicus/);
    await context.setOffline(false);
    // magnitude limite par comptage d'étoiles
    await page.locator('#onglet-mt-reduction').click();
    await page.locator('#mt-lmc').fill('2:12 17:9 18:15');
    await page.getByRole('button', { name: /^(Convertir en LM|Convert to LM)$/ }).click();
    await expect(page.locator('#mt-lm')).toHaveValue('6.07');
    await expect(page.locator('#panneau-mt-reduction')).toContainText(/écartée|discarded/);
    // séance IMO
    await page.locator('#onglet-mt-seance').click();
    for (const [hh, c, m, lm] of [['01:00', '', '', '6.1'], ['01:15', 'GEM:21 SPO:4', 'GEM 1:3 2:5.5 3:7.5 4:5', ''], ['01:30', 'GEM:18 SPO:3', '', '6.0']]) {
      await page.locator('#mt-s_heure').fill(hh!);
      await page.locator('#mt-s_lm').fill(lm!);
      await page.locator('#mt-s_comptes').fill(c!);
      await page.locator('#mt-s_mags').fill(m!);
      await page.getByRole('button', { name: /^(Ajouter le repère|Add the mark)$/ }).click();
    }
    await page.getByRole('button', { name: /^(Intervalles et ZHR|Intervals and ZHR)$/ }).click();
    await expect(page.locator('#panneau-mt-seance .td-detail tbody tr')).toHaveCount(2);
    if (info.project.name.startsWith('chromium')) await page.screenshot({ path: info.outputPath('meteores_seance.png'), fullPage: true });
    t = page.waitForEvent('download');
    await page.getByRole('button', { name: /^(Pour le formulaire \(CSV\)|For the form \(CSV\))$/ }).click();
    expect((await t).suggestedFilename()).toBe('seance_imo.csv');
    // gardée sur l'appareil
    await page.reload();
    await page.locator('#onglet-mt-seance').click();
    await expect(page.locator('#panneau-mt-seance tbody tr')).toHaveCount(3);
    expect(erreurs).toEqual([]);
  });
});

test.describe('Choisir un lieu', () => {
  test.use({ serviceWorkers: 'block' });
  test('carte et adresse : Nominatim et Open-Meteo simulés, clic sur la carte, champs remplis', async ({ page }, info) => {
    const erreurs: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error' && !/Refused to apply a stylesheet|tile\.openstreetmap/i.test(m.text())) erreurs.push(m.text());
    });
    const requetes: string[] = [];
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mOsrq6uBwAE+gH+jTvL1gAAAABJRU5ErkJggg==', 'base64');
    await page.route('https://tile.openstreetmap.org/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: png }));
    await page.route('https://nominatim.openstreetmap.org/**', (r) => {
      requetes.push(r.request().url());
      return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
        body: JSON.stringify([{ display_name: "Observatoire, Avenue de l'Observatoire, Paris, France", name: '', lat: '48.8366', lon: '2.3360', address: { city: 'Paris' } }]) });
    });
    await page.route('https://api.open-meteo.com/**', (r) => {
      requetes.push(r.request().url());
      return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"elevation":[62.0]}' });
    });
    await page.goto('./#/');
    await page.evaluate(() => localStorage.clear());
    await page.goto('./#/td/planif');
    await page.locator('#lieu-carte-1').click();
    await expect(page.locator('.lieu-dialogue')).toBeVisible();
    expect(requetes).toEqual([]);                                   // rien n'est envoyé à l'ouverture
    await page.locator('#lieu-adresse').fill("61 avenue de l'Observatoire");
    await page.locator('.lieu-dialogue').getByRole('button', { name: /^(Chercher|Search)$/ }).click();
    await expect(page.locator('.lieu-dialogue .td-etat')).toContainText('62 m');
    await expect(page.locator('.lieu-dialogue .td-etat')).toContainText('48.83660 N, 2.33600 E');
    // un clic au centre de la carte : nouveau lieu, altitude redemandée
    const boite = await page.locator('.lieu-carte').boundingBox();
    await page.mouse.click(boite!.x + boite!.width / 2 + 40, boite!.y + boite!.height / 2);
    await expect(page.locator('.lieu-dialogue .td-etat')).not.toContainText('48.83660 N, 2.33600 E');
    await expect(page.locator('.lieu-dialogue .td-etat')).toContainText('62 m');
    // pincement à deux doigts : écarter zoome d'un cran au moins (tuiles d'un niveau plus fin), resserrer dézoome
    const niveau = (): Promise<number> => page.locator('.lieu-tuiles img').first().getAttribute('src').then((s) => Number(/org\/(\d+)\//.exec(s!)![1]));
    const pincer = (de: number, a: number): Promise<void> => page.evaluate(([de, a]) => {
      const c = document.querySelector('.lieu-carte') as HTMLElement;
      const r = c.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const ev = (t: string, id: number, dx: number): void => {
        c.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', clientX: x + dx, clientY: y, bubbles: true, isPrimary: id === 1 }));
      };
      ev('pointerdown', 1, -de);
      ev('pointerdown', 2, de);
      for (let k = 1; k <= 5; k++) {
        const d = de + ((a - de) * k) / 5;
        ev('pointermove', 1, -d);
        ev('pointermove', 2, d);
      }
      ev('pointerup', 1, -a);
      ev('pointerup', 2, a);
    }, [de, a]);
    const z0 = await niveau();
    const avant = await page.locator('.lieu-dialogue .td-etat').textContent();
    await pincer(30, 130);
    await expect.poll(niveau).toBeGreaterThan(z0);
    await pincer(130, 30);
    await expect.poll(niveau).toBe(z0);
    await expect(page.locator('.lieu-dialogue .td-etat')).toHaveText(avant!);   // un pincement ne pose pas de lieu
    // molette : un cran = un niveau ; petits pas (pavé tactile) cumulés
    const molette = (dy: number): Promise<void> => page.evaluate((dy) => {
      const c = document.querySelector('.lieu-carte') as HTMLElement;
      const r = c.getBoundingClientRect();
      c.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, clientX: r.left + 100, clientY: r.top + 80, bubbles: true, cancelable: true }));
    }, dy);
    await molette(-100);
    await expect.poll(niveau).toBe(z0 + 1);
    for (let k = 0; k < 4; k++) await molette(-20);
    expect(await niveau()).toBe(z0 + 1);
    await molette(-20);
    await expect.poll(niveau).toBe(z0 + 2);
    await molette(200);
    await expect.poll(niveau).toBe(z0);
    if (info.project.name.startsWith('chromium')) await page.screenshot({ path: info.outputPath('lieu.png') });
    await page.getByRole('button', { name: /^(Utiliser ce lieu|Use this place)$/ }).click();
    await expect(page.locator('.lieu-dialogue')).toHaveCount(0);
    await expect(page.locator('#pl-p1')).toHaveValue(/^48\.83\d+ N, 2\.3\d+ E$/);
    await expect(page.locator('#pl-alt1')).toHaveValue('62');
    await expect(page.locator('#pl-nom1')).toHaveValue('Paris');
    expect(requetes.length).toBe(3);
    expect(erreurs).toEqual([]);
  });
});
