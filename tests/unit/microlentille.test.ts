/**
 * Microlentille gravitationnelle : jumeau de Coupole (coupole/modules/anim/microlentille.py).  Références communes :
 * tests/references/microlentille_reference.json (noyau du bureau, outils/references_microlentille.py) et
 * microlentille_sage.json (SageMath : Paczyński, images, rayon d'Einstein, polynôme de degré 5, courbes critiques,
 * source finie contre des contours de 2 000 points, courbe d'OGLE-2005-BLG-390).  Mesure aussi les durées.
 */
import { describe, expect, test } from 'vitest';
import * as M from '../../src/calc/microlentille';
import REF from '../references/microlentille_reference.json';
import SAGE from '../references/microlentille_sage.json';

const proche = (a: number, b: number, rel = 1e-12, abs = 1e-13): void => {
  expect(Math.abs(a - b)).toBeLessThanOrEqual(Math.max(abs, rel * Math.abs(b)));
};
const G = SAGE as any;
const R = REF as any;
const cx = (re: number, im = 0): M.Cx => ({ re, im });

describe('lentille ponctuelle', () => {
  test('Paczyński, images, rayon d’Einstein : bureau, SageMath et cours', () => {
    for (const [u, a] of R.paczynski) proche(M.amplification(u), a, 1e-14);
    for (const [u, a] of G.paczynski) proche(M.amplification(u), a, 1e-12);
    expect(Math.round(M.amplification(0.15) * 10) / 10).toBe(6.7);
    expect(Math.round(M.amplification(0.6) * 10) / 10).toBe(1.9);
    for (const [u, v] of R.images) M.images_ponctuelle(u).forEach((x, i) => proche(x, v[i], 1e-13));
    for (const [m, dl, ds, th] of R.einstein) proche(M.theta_e_mas(m, dl, ds), th, 1e-13);
    for (const c of G.einstein) {
      const [m, dl, ds, te] = c.cas;
      const th = M.theta_e_mas(m, dl, ds);
      proche(th, c.theta_mas, 1e-10);
      proche(M.rayon_einstein_ua(th, dl), c.r_e_ua, 1e-10);
      proche(M.mouvement_mas_an(th, te), c.mu, 1e-10);
    }
    expect(M.theta_e_mas(0.3, 8, 8)).toBe(0);
    for (const [z, rho, a] of R.seule) proche(M.amplification_finie_seule(cx(z), rho), a, 1e-11);
    for (const c of G.source_finie.filter((x: any) => x.q === null)) {
      proche(M.amplification_finie_seule(cx(c.zeta[0], c.zeta[1]), c.rho), c.a_contour, 1e-9);
    }
  });
});

describe('lentille double', () => {
  test('images, amplification, caustiques', () => {
    for (const c of R.double) {
      const [q, s, z] = c.cas;
      const im = M.images_double(cx(z[0], z[1]), q, s);
      expect(im.garde.filter(Boolean).length).toBe(c.n);
      proche(M.amplification_double(cx(z[0], z[1]), q, s), c.a, 1e-9);
    }
    for (const c of G.double) {
      const im = M.images_double(cx(c.zeta[0], c.zeta[1]), c.q, c.s);
      expect(im.garde.filter(Boolean).length).toBe(c.n_images);
      proche(M.amplification_double(cx(c.zeta[0], c.zeta[1]), c.q, c.s), c.a, 1e-9);
    }
    proche(M.amplification_double(cx(0.3, 0.1), 1e-12, 1.5), G.q_nul.paczynski, 1e-9);
    const [crit, caus] = M.critiques_caustiques(1e-3, 1.2);
    expect(crit.length).toBe(R.caustique.n);
    proche(Math.min(...caus.map((z) => z.re)), R.caustique.xmin, 1e-9, 1e-11);
    proche(Math.max(...caus.map((z) => z.re)), R.caustique.xmax, 1e-9, 1e-11);
    proche(Math.max(...caus.map((z) => z.im)), G.critiques.caustique_ymax, 1e-9, 1e-11);
  });

  test('source finie : bureau et SageMath', () => {
    for (const c of R.finis) {
      const [q, s, z, rho] = c.cas;
      const [bord, Z] = M.suivre_bord(cx(z[0], z[1]), rho, q, s);
      proche(M.aire_images(bord, Z, q, s, rho) / M.aire_polygone(rho), c.a, 1e-7);
    }
    for (const c of G.source_finie.filter((x: any) => x.q !== null)) {
      const [bord, Z] = M.suivre_bord(cx(c.zeta[0], c.zeta[1]), c.rho, c.q, c.s);
      proche(M.aire_images(bord, Z, c.q, c.s, c.rho) / M.aire_polygone(c.rho), c.a_contour_2000, 1e-2);
    }
  });

  test('courbes de lumière (dont OGLE-2005-BLG-390) et durées', () => {
    for (const c of R.courbes) {
      const [u0, rho, q, s, al] = c.cas;
      const k = M.courbe(u0, rho, q, s, al);
      expect(k.tau.length).toBe(c.tau.length);
      k.tau.forEach((t, i) => proche(t, c.tau[i], 1e-13, 1e-14));
      k.a.forEach((a, i) => proche(a, c.a[i], 1e-6));
      if (c.ecart) {
        const [d, t] = M.ecart_planete(k);
        proche(d, c.ecart[0], 1e-6);
        proche(t, c.ecart[1], 1e-12);
      }
    }
    const e = M.EVENEMENTS.ogle390!;
    const q = 10 ** e.logq;
    const caus = M.critiques_caustiques(q, e.s)[1];
    for (const c of G.ogle_courbe) {
      const a = M.amplification_source(M.trajectoire(c.tau, e.u0, e.alpha), e.rho, q, e.s, caus);
      proche(a, c.a, c.fini ? 3e-3 : 1e-9);
    }
    expect(M.images_source(cx(-0.95, -0.02), 0.02557, 7.6e-5, 1.61).length).toBe(R.contours[0]);
    expect(M.images_source(cx(0.1, 0.05), 0.02, null, 1.0).length).toBe(R.contours[1]);
  });
});

describe('durées (budget 100 ms par opération)', () => {
  test('courbe de lumière complète, temps de calcul, au mieux de trois mesures', () => {
    const pires: string[] = [];
    let pire = 0;
    for (const c of R.courbes) {
      const [u0, rho, q, s, al] = c.cas;
      let d = Infinity;
      for (let i = 0; i < 3; i++) {
        // temps de calcul du processus (les autres fichiers de tests tournent en parallèle et faussent l'horloge)
        const t0 = process.cpuUsage();
        M.courbe(u0, rho, q, s, al);
        const dt = process.cpuUsage(t0);
        d = Math.min(d, (dt.user + dt.system) / 1000.0);
      }
      pire = Math.max(pire, d);
      pires.push(d.toFixed(0));
    }
    console.log(`microlentille : courbes ${pires.join(', ')} ms`);
    expect(pire).toBeLessThan(100);
  });
});
