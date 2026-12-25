/**
 * Visite guidée « Autour d'un trou noir » (#/trou-noir) : la page s'ouvre depuis l'accueil, le nuanceur
 * compile et l'image n'est pas vide (là où le navigateur fournit WebGL 2 ; sinon le repli est dit), les étapes
 * s'enchaînent au bouton, le panneau des équations affiche les valeurs du film ; aucune erreur dans la console.
 */
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // pas de bannière d'installation : elle peut recouvrir le panneau des équations (elle a ses propres essais)
  await page.addInitScript(() => {
    localStorage.setItem('coupole-web:installation', JSON.stringify({ visites: 0, utilise: 0, plusTard: 0, jamais: true }));
  });
});

test('Autour d’un trou noir : image calculée, étapes, repli', async ({ page }, info) => {
  test.setTimeout(180_000);      // rendu logiciel des machines d'intégration : chaque image coûte cher
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Refused to apply a stylesheet/i.test(m.text())) erreurs.push(m.text());
  });
  await page.goto('./#/td');
  await expect(page.locator('a[href="#/trou-noir"]')).toHaveCount(0);      // pas un calculateur de TD
  await page.goto('./#/');
  await page.locator('a.carte-bibliotheque[href="#/trou-noir"]').click();
  await expect(page.locator('h1')).toHaveText(/Autour d’un trou noir|Around a black hole/);
  await expect(page.locator('.tn-compteur')).toHaveText(/1 (sur|of) 10/);
  const vue = page.locator('canvas.tn-vue[data-pret]');
  const repli = page.locator('.tn-sans-webgl');
  await expect(vue.or(repli)).toBeVisible({ timeout: 90_000 });
  if (await vue.count()) {
    // étape 1 : des étoiles sur fond noir (ni image vide, ni image uniforme)
    await page.waitForTimeout(1500);
    const image = await vue.screenshot({ path: `test-results/captures/trou-noir-1-${info.project.name}.png` });
    expect(image.length).toBeGreaterThan(8000);
    // les équations en direct : orbite à r = 30, la norme vaut −1 et l'énergie (1 − 2/r)/√(1 − 3/r) = 0,9838
    await page.locator('.tn-equations > summary').click();
    const cartes = page.locator('.eq-carte');
    await expect(cartes).toHaveCount(5);
    await expect(cartes.nth(1).locator('.eq-valeur').last()).toHaveText(/^−1[.,]0000$/);
    await expect(cartes.nth(3).locator('.eq-valeur').first()).toHaveText(/^0[.,]9838$/);
    await expect(cartes.nth(0).locator('.eq-matrice .eq-valeur').first()).toHaveText(/^−0[.,]93\d\d$/);
    await expect(cartes.nth(0).locator('.eq-cours')).toHaveText(/9c, 14b/);
    await page.locator('.tn-equations').screenshot({ path: `test-results/captures/trou-noir-equations-${info.project.name}.png` });
    // formules composées en MathML : fractions empilées, indices et exposants superposés
    expect(await page.locator('.eq-carte .eq-ligne math mfrac').count()).toBe(4);
    await expect(cartes.nth(2).locator('.eq-ligne math msubsup')).toHaveCount(1);
    await page.locator('.eq-plus').evaluateAll((d) => d.forEach((e) => ((e as HTMLDetailsElement).open = true)));
    expect(await page.locator('.eq-plus math').count()).toBeGreaterThan(10);
    await page.locator('.tn-equations').screenshot({ path: `test-results/captures/trou-noir-equations-plus-${info.project.name}.png` });
    await page.locator('.tn-equations > summary').click();
  } else if (info.project.name.startsWith('chromium')) {
    throw new Error('Chromium fournit WebGL 2 : l’image aurait dû être calculée');
  }
  const suivant = page.getByRole('button', { name: /^(Suivante|Next)$/ });
  // la visite avance seule : sur une machine lente, l'étape 1 a pu se terminer pendant la lecture des équations
  const precedent = page.getByRole('button', { name: /^(Précédente|Previous)$/ });
  for (let i = 0; i < 12; i++) {
    const n = Number(/(\d+) (sur|of)/.exec((await page.locator('.tn-compteur').textContent()) ?? '')?.[1]);
    if (n === 5) break;
    await (n < 5 ? suivant : precedent).click();
  }
  await expect(page.locator('.tn-compteur')).toHaveText(/5 (sur|of) 10/);
  await expect(page.locator('.tn-legende')).toContainText(/horizon/);
  if (await vue.count()) {
    await page.waitForTimeout(1500);
    await vue.screenshot({ path: `test-results/captures/trou-noir-5-${info.project.name}.png` });
  }
  await suivant.click();
  await expect(page.locator('.tn-legende')).toContainText('Cygnus X-1');
  if (await vue.count()) {
    // l'image bouge toute seule, et le regard se tourne à la souris
    await page.waitForTimeout(1500);
    const a = await vue.screenshot({ path: `test-results/captures/trou-noir-6-${info.project.name}.png` });
    await page.waitForTimeout(2500);
    const b = await vue.screenshot();
    expect(a.equals(b)).toBe(false);
  }
  for (let i = 0; i < 4; i++) await suivant.click();
  await expect(suivant).toBeDisabled();
  await page.getByRole('button', { name: /^(Précédente|Previous)$/ }).click();
  await expect(page.locator('.tn-compteur')).toHaveText(/9 (sur|of) 10/);
  expect(erreurs).toEqual([]);
});

test('Autour d’un trou noir : prendre les commandes (cœur d’Ergosphère en WebAssembly)', async ({ page }, info) => {
  test.setTimeout(180_000);
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Refused to apply a stylesheet/i.test(m.text())) erreurs.push(m.text());
  });
  await page.goto('./#/trou-noir');
  const vue = page.locator('canvas.tn-vue[data-pret]');
  await expect(vue.or(page.locator('.tn-sans-webgl'))).toBeVisible({ timeout: 90_000 });
  const piloter = page.locator('.tn-piloter');
  if (!(await vue.count())) {
    await expect(piloter).toHaveCount(0);      // sans image, pas de pilotage
    return;
  }
  const poste = page.locator('.tn-pilote');
  await expect(poste).toBeHidden();
  await piloter.click();
  // le module est téléchargé, vérifié (empreinte) et compilé malgré la politique de sécurité stricte
  await expect(poste).toBeVisible({ timeout: 30_000 });
  await expect(piloter).toHaveText(/Reprendre la visite|Back to the tour/);
  await expect(page.locator('.tn-compteur')).toBeHidden();
  const etat = page.locator('.tn-pilote-etat');
  const rayon = async (): Promise<number> => Number(/r = ([\d.,\s]+) GM/.exec((await page.locator('.tn-trajet').textContent()) ?? '')?.[1]?.replace(/\s/g, '').replace(',', '.'));
  await expect(etat).toHaveText(/moteurs coupés|engines off/);
  const r0 = await rayon();
  expect(r0).toBeGreaterThan(29);
  expect(r0).toBeLessThan(31);
  // poussée douce au départ (un dixième du sur-place), horloges, énergie, vue de dessus
  await expect(page.locator('.tn-propulsion')).toHaveText(/(Poussée réglée|Thrust setting) ?: ?100 g/);
  await expect(page.locator('.tn-horloges')).toHaveText(/(à bord|on board).+(au loin|far away)/);
  await expect(page.locator('.tn-trajet')).toHaveText(/E = 0[.,]98\d\d < 1/);
  const dessus = page.locator('canvas.tn-dessus');
  await expect(dessus).toBeVisible();
  const vue1 = await dessus.screenshot();
  expect(vue1.length).toBeGreaterThan(3000);
  // les équations : moteurs coupés, la colonne des moteurs est nulle
  await page.locator('.tn-equations > summary').click();
  const moteurs = page.locator('.eq-moteur');
  await expect(moteurs).toHaveCount(4);
  await expect(moteurs.nth(1)).toHaveText(/^\+0[.,]0000$/);
  // pousser vers l'astre : au clavier sur ordinateur, au bouton du manche tenu enfoncé ailleurs
  const clavier = info.project.name.endsWith('bureau');
  const bouton = page.locator('.tn-manche-vers');
  if (clavier) await page.keyboard.down('ArrowUp');
  else {
    await bouton.scrollIntoViewIfNeeded();
    await bouton.hover();
    await page.mouse.down();
  }
  await expect(etat).toHaveText(/poussée vers l’astre|thrust towards the body/);
  await expect.poll(async () => (await moteurs.allTextContents()).some((t) => !/^\+0[.,]0000$/.test(t)), { timeout: 15_000 }).toBe(true);
  await expect.poll(rayon, { timeout: 90_000 }).toBeLessThan(r0 - 1);
  await expect(etat).toHaveText(/Vous vous approchez|You are getting closer/);
  await page.locator('.page-trou-noir').screenshot({ path: `test-results/captures/trou-noir-pilote-${info.project.name}.png` });
  if (clavier) await page.keyboard.up('ArrowUp');
  else await page.mouse.up();
  await expect(etat).toHaveText(/moteurs coupés|engines off/);
  // la norme de la quadrivitesse reste −1 sous la poussée
  await expect(page.locator('.eq-carte').nth(1).locator('.eq-valeur').last()).toHaveText(/^−1[.,]0000$/);
  // régler la poussée, recommencer, puis rendre la main à la visite
  // la trace s'est allongée sur la vue de dessus
  expect((await dessus.screenshot()).equals(vue1)).toBe(false);
  await page.getByRole('button', { name: /^(Poussée × 10|Thrust × 10)$/ }).click();
  await expect(page.locator('.tn-propulsion')).toHaveText(/(Poussée réglée|Thrust setting) ?: ?(1[\s ]?000|1,000) g/);
  // rester sur place : position figée, état « Immobile » ; une flèche reprend la main
  const surPlace = page.locator('.tn-sur-place');
  await surPlace.click();
  await expect(surPlace).toHaveAttribute('aria-pressed', 'true');
  await expect(etat).toHaveText(/^(Immobile|Hovering)/);
  const r1 = await rayon();
  await page.waitForTimeout(1500);
  expect(await rayon()).toBeCloseTo(r1, 2);
  // se mettre en orbite : le rayon ne bouge plus moteurs coupés, et un avis explique ce qui s'est passé
  await page.locator('.tn-orbite').click();
  await expect(surPlace).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.tn-pilote-avis')).toHaveText(/orbite circulaire|circular orbit/);
  await expect(etat).toHaveText(/Distance stable|Steady distance/);
  await page.getByRole('button', { name: /^(Recommencer|Restart)$/ }).click();
  await expect.poll(rayon).toBeGreaterThan(29);
  await piloter.click();
  await expect(poste).toBeHidden();
  await expect(page.locator('.tn-compteur')).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('Autour d’un trou noir : école de pilotage, trajectoire prévue, potentiel effectif', async ({ page }, info) => {
  test.setTimeout(180_000);
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Refused to apply a stylesheet/i.test(m.text())) erreurs.push(m.text());
  });
  await page.goto('./#/trou-noir');
  const pret = page.locator('canvas.tn-vue[data-pret]');
  const repli = page.locator('.tn-sans-webgl');
  await expect(pret.or(repli)).toBeVisible({ timeout: 90_000 });
  test.skip((await repli.count()) > 0, 'pas de WebGL 2');
  await page.locator('.tn-piloter').click();
  await expect(page.locator('.tn-pilote')).toBeVisible({ timeout: 30_000 });
  // verdict moteurs coupés, équation radiale vérifiée (formule = mesure), potentiel dessiné
  const verdict = page.locator('.tn-verdict');
  await expect(verdict).toHaveText(/orbite circulaire à r = 30|circular orbit at r = 30/, { timeout: 20_000 });
  await expect(page.locator('.tn-eq-radiale math')).toBeVisible();
  await expect(page.locator('.tn-eq-valeurs')).toHaveText(/E = 0[.,]98\d+/);
  expect((await page.locator('canvas.tn-colline').screenshot()).length).toBeGreaterThan(2000);
  // école : leçon 1, puis leçon 2 (freiner : la prévision devient un ovale qui plonge)
  await page.locator('.tn-ecole-bascule').click();
  const ecole = page.locator('.tn-ecole');
  await expect(ecole).toBeVisible();
  await expect(ecole.locator('.tn-ecole-titre')).toHaveText(/^(Leçon 1 sur 8|Lesson 1 of 8)/);
  await page.locator('.tn-ecole-suivante').click();
  await expect(ecole.locator('.tn-ecole-titre')).toHaveText(/^(Leçon 2 sur 8|Lesson 2 of 8)/);
  const jauge = ecole.locator('progress');
  expect(Number(await jauge.getAttribute('value') ?? (await jauge.evaluate((p: HTMLProgressElement) => p.value)))).toBeLessThan(0.2);
  const frein = page.locator('.tn-manche-gauche');
  await expect(frein).toHaveAccessibleName(/Freiner|Brake/);
  // freiner par à-coups jusqu'à ce que la leçon soit réussie (la poussée ×10 abrège l'essai)
  await page.getByRole('button', { name: /^(Poussée × 10|Thrust × 10)$/ }).click();
  const bureau = info.project.name.endsWith('bureau');
  await expect(async () => {
    if (bureau) {
      await page.keyboard.down('ArrowLeft');
      await page.waitForTimeout(700);
      await page.keyboard.up('ArrowLeft');
    } else {
      await frein.dispatchEvent('pointerdown', { pointerId: 1, isPrimary: true });
      await page.waitForTimeout(700);
      await frein.dispatchEvent('pointerup', { pointerId: 1, isPrimary: true });
    }
    await page.waitForTimeout(600);
    expect(await ecole.evaluate((el) => el.classList.contains('reussie'))).toBe(true);
  }).toPass({ timeout: 90_000 });
  await expect(ecole.locator('.tn-ecole-bravo')).toHaveText(/r = 20/);
  await expect(verdict).toHaveText(/entre r = |between r = /);
  await page.screenshot({ path: `test-results/captures/trou-noir-ecole-${info.project.name}.png`, fullPage: true });
  // quitter l'école puis le pilotage : la visite reprend, plus de repère sur l'image
  await page.locator('.tn-ecole-bascule').click();
  await expect(ecole).toBeHidden();
  await page.locator('.tn-piloter').click();
  await expect(page.locator('.tn-pilote')).toBeHidden();
  await expect(page.locator('.tn-repere-avant')).toBeHidden();
  expect(erreurs).toEqual([]);
});
