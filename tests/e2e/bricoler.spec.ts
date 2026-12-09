/**
 * Optique de Fourier « à bricoler » (troisième montage de la synthèse d'ouverture) : au doigt, dessiner dans l'image
 * saisit la toile (la page ne défile pas) et le spectre se refait ; la page ne déborde pas en largeur sur téléphone ;
 * une image chargée est mise en niveaux de gris.  Capture dans test-results/captures.
 */
import { expect, type Page, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('coupole-web:langue', JSON.stringify('fr'));
    localStorage.setItem('coupole-web:installation', JSON.stringify({ visites: 0, utilise: 0, plusTard: 0, jamais: true }));
  });
});

async function valeur(page: Page, cle: string): Promise<string> {
  return page.evaluate((c) => {
    const dt = [...document.querySelectorAll('dl.valeurs dt')].find((d) => d.textContent?.trim() === c);
    // espaces fines insécables des nombres → espaces ordinaires
    return (dt?.nextElementSibling?.textContent?.trim() ?? '').replace(/[\u00a0\u202f]/g, ' ');
  }, cle);
}

/** Centre du carré d'image du panneau dont le titre commence par `debut` (coordonnées de la toile). */
async function centrePanneau(page: Page, debut: string): Promise<[number, number]> {
  const toile = page.locator('.scene canvas');
  await expect.poll(async () => (await toile.getAttribute('data-titres')) ?? '').toContain(debut);
  const titres = JSON.parse((await toile.getAttribute('data-titres'))!) as { complet: string; panneau: number[]; boite: number[] }[];
  const t = titres.find((x) => x.complet.startsWith(debut))!;
  const [px, py, pw] = t.panneau as [number, number, number, number];
  const hTitre = t.boite[3]! / 0.95;
  const cote = Math.min(pw - 60, 300);
  return [px + pw / 2 + 12, py + 10 + hTitre + 0.45 * cote];
}

async function pointeur(page: Page, type: string, x: number, y: number, tactile: boolean): Promise<boolean> {
  return page.evaluate(
    ([type, x, y, tactile]) => {
      const c = document.querySelector('.scene canvas') as HTMLCanvasElement;
      const r = c.getBoundingClientRect();
      const X = r.left + (x as number),
        Y = r.top + (y as number);
      c.dispatchEvent(new PointerEvent(type as string, { pointerId: 7, pointerType: tactile ? 'touch' : 'mouse', isPrimary: true, clientX: X, clientY: Y, bubbles: true, cancelable: true, buttons: type === 'pointerup' ? 0 : 1 }));
      if (!tactile || type === 'pointerup') return false;
      let ev: Event;
      try {
        const t = new Touch({ identifier: 7, target: c, clientX: X, clientY: Y });
        ev = new TouchEvent(type === 'pointerdown' ? 'touchstart' : 'touchmove', { touches: [t], targetTouches: [t], changedTouches: [t], bubbles: true, cancelable: true });
      } catch {
        ev = new Event(type === 'pointerdown' ? 'touchstart' : 'touchmove', { bubbles: true, cancelable: true });
      }
      c.dispatchEvent(ev);
      return ev.defaultPrevented;
    },
    [type, x, y, tactile] as const,
  );
}

test('bricoler : dessin au doigt ou à la souris, spectre refait, page sans débordement', async ({ page }) => {
  const tactile = !!test.info().project.use.hasTouch && test.info().project.name.indexOf('firefox') < 0;
  await page.goto('./#/a/aperturesynthesis?montage=bricoler');
  const toile = page.locator('.scene canvas');
  await expect.poll(async () => (await toile.boundingBox())?.width ?? 0).toBeGreaterThan(100);
  await expect.poll(() => valeur(page, 'L’image')).toBe('double fente (largeur a, écart d = p)');
  await expect.poll(() => valeur(page, 'Énergie : Σ I² et Σ |V|² / n² (Parseval)')).toBe('1 280 et 1 280');
  // la page ne déborde pas en largeur (téléphone compris)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  const [x, y] = await centrePanneau(page, 'L’image (dessinez ici)');
  const s0 = await page.evaluate(() => window.scrollY);
  // au doigt, poser dans l'image saisit la toile : touchstart et touchmove empêchés (la page ne défile pas)
  const pris = await pointeur(page, 'pointerdown', x - 40, y - 40, tactile);
  if (tactile) expect(pris).toBe(true);
  for (let i = 1; i <= 8; i++) {
    const bloque = await pointeur(page, 'pointermove', x - 40 + 10 * i, y - 40 + 6 * i, tactile);
    if (tactile) expect(bloque).toBe(true);
  }
  await pointeur(page, 'pointerup', x + 40, y + 8, tactile);
  await expect.poll(() => valeur(page, 'L’image')).toBe('double fente (largeur a, écart d = p), retouchée');
  await expect.poll(() => valeur(page, 'Image réelle (symétrie hermitienne)')).toMatch(/^oui/);
  expect(await page.evaluate(() => window.scrollY)).toBe(s0);
  // dessiner dans le spectre : l'image se refait, toujours réelle
  const [sx, sy] = await centrePanneau(page, 'Module de sa transformée');
  const e1 = await valeur(page, 'Énergie : Σ I² et Σ |V|² / n² (Parseval)');
  await pointeur(page, 'pointerdown', sx + 20, sy - 15, tactile);
  await pointeur(page, 'pointermove', sx + 35, sy - 25, tactile);
  await pointeur(page, 'pointerup', sx + 35, sy - 25, tactile);
  await expect.poll(() => valeur(page, 'Énergie : Σ I² et Σ |V|² / n² (Parseval)')).not.toBe(e1);
  const [a, b] = (await valeur(page, 'Énergie : Σ I² et Σ |V|² / n² (Parseval)')).split(' et ');
  expect(a).toBe(b);
  await expect.poll(() => valeur(page, 'Image réelle (symétrie hermitienne)')).toMatch(/^oui/);
  const nom = test.info().project.name;
  if (nom.endsWith('telephone') || nom === 'chromium-bureau') {
    await page.screenshot({ path: `test-results/captures/bricoler-${nom}.png`, fullPage: false });
  }
});

test('bricoler : charger une image (niveaux de gris) puis remettre à zéro', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'un moteur suffit (fichier)');
  await page.goto('./#/a/aperturesynthesis?montage=bricoler');
  await expect.poll(() => valeur(page, 'L’image')).toBe('double fente (largeur a, écart d = p)');
  // PNG 2 × 1 fait dans la page : un pixel blanc, un pixel noir
  const png = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 2;
    c.height = 1;
    const x = c.getContext('2d')!;
    x.fillStyle = '#fff';
    x.fillRect(0, 0, 1, 1);
    x.fillStyle = '#000';
    x.fillRect(1, 0, 1, 1);
    const b = await new Promise<Blob>((r) => c.toBlob((v) => r(v!), 'image/png'));
    return [...new Uint8Array(await b.arrayBuffer())];
  });
  const choix = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Charger une image…' }).click();
  await (await choix).setFiles({ name: 'essai.png', mimeType: 'image/png', buffer: Buffer.from(png) });
  await expect.poll(() => valeur(page, 'L’image')).toBe('l’image chargée');
  // moitié gauche blanche sur un carré 256 × 128 centré : Σ I² ≈ 128 × 128 (bord lissé)
  const e = await valeur(page, 'Énergie : Σ I² et Σ |V|² / n² (Parseval)');
  const n = Number(e.split(' et ')[0]!.replace(/\s/g, '').replace(',', '.'));
  expect(n).toBeGreaterThan(12000);
  expect(n).toBeLessThan(21000);
  await page.getByRole('button', { name: 'Remettre à zéro' }).click();
  await expect.poll(() => valeur(page, 'L’image')).toBe('vide');
  await expect.poll(() => valeur(page, 'Énergie : Σ I² et Σ |V|² / n² (Parseval)')).toBe('0 et 0');
});
