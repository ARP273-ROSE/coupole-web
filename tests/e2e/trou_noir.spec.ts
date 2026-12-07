/**
 * Visite guidée « Autour d'un trou noir » (#/trou-noir) : la page s'ouvre depuis l'accueil, le nuanceur
 * compile et l'image n'est pas vide (là où le navigateur fournit WebGL 2 ; sinon le repli est dit), les étapes
 * s'enchaînent au bouton, le panneau des équations affiche les valeurs du film ; aucune erreur dans la console.
 */
import { expect, test } from '@playwright/test';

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
