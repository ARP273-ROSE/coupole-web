/**
 * Les aberrations optiques (Seidel) : jumeau de Coupole (coupole/modules/anim/seidel.py).  Références communes :
 * tests/references/seidel_reference.json (noyau du bureau, outils/references_seidel.py) et seidel_sage.json (SageMath :
 * variances exactes, Zernike, meilleur foyer, Strehl exact, taches géométriques publiées).  Mesure aussi les durées.
 */
import { describe, expect, test } from 'vitest';
import * as S from '../../src/calc/seidel';
import REF from '../references/seidel_reference.json';
import SAGE from '../references/seidel_sage.json';

const proche = (a: number, b: number, rel = 1e-12, abs = 1e-13): void => {
  expect(Math.abs(a - b)).toBeLessThanOrEqual(Math.max(abs, rel * Math.abs(b)));
};
const G = SAGE as any;
const R = REF as any;
const POINTS: [number, number][] = [[0, 0], [1, 0], [0.3, -0.4], [-0.7, 0.5], [0, -1], [0.12, 0.93]];
const un = (o: Partial<S.Effectifs>): S.Effectifs => ({ a: 0, c: 0, s: 0, k: 0, t: 0, ...o });
const co_sage = (c: any): S.Effectifs => ({ a: c.co[0], c: c.co[1], s: c.co[2], k: c.co[3], t: c.co[4] });

describe('front d’onde, Zernike, variances', () => {
  test('identiques au bureau', () => {
    for (const c of R.cas) {
      POINTS.forEach(([x, y], i) => {
        proche(S.front(c.co, c.d, x, y), c.front[i]);
        const [ex, ey] = S.rayon(c.co, c.d, x, y);
        proche(ex, c.rayons[i][0]);
        proche(ey, c.rayons[i][1]);
      });
      const z = S.zernike(c.co, c.d) as any;
      for (const [k, v] of Object.entries(c.zernike)) proche(z[k], v as number);
      proche(S.variance(c.co, c.d), c.variance);
      proche(S.variance(c.co, c.d, true), c.variance_b);
      proche(S.meilleur_foyer(c.co), c.meilleur);
      const m = S.moments_tache(c.co, c.d);
      proche(m.cx, c.moments.cx, 1e-12, 1e-12);
      proche(m.cy, c.moments.cy, 1e-12, 1e-12);
      proche(m.rms, c.moments.rms, 1e-12, 1e-12);
    }
    for (const e of R.effectifs) {
      const r = S.effectifs(e.w, e.h, e.n) as any;
      for (const [k, v] of Object.entries(e.r)) proche(r[k], v as number);
    }
  });
  test('SageMath : variances exactes, tableau VI, meilleur foyer, Maréchal', () => {
    const v = G.variances_num;
    proche(S.variance(un({ a: 1 }), 0), v.spherique);
    proche(S.variance(un({ a: 1 }), -1), v.spherique_defocus);
    proche(S.variance(un({ a: 1 }), -1.5), v.spherique_moindre_diffusion);
    proche(S.variance(un({ c: 1 }), 0, true), v.coma);
    proche(S.variance(un({ c: 1 }), 0), v.coma_tilt);
    proche(S.variance(un({ s: 1 }), 0), v.astig);
    proche(S.variance(un({ s: 1 }), -0.5), v.astig_defocus);
    proche(S.variance(un({ k: 1 }), 0), v.courbure);
    proche(S.variance(un({}), 1), v.defocus);
    proche(S.variance(un({ t: 1 }), 0, true), v.distorsion);
    for (const [, [s, pub, ok]] of Object.entries(G.tableau_vi) as [string, [number, number, boolean]][]) {
      expect(ok).toBe(true);
      expect(Math.abs(s - pub)).toBeLessThan(5e-4);
    }
    expect(G.meilleur_foyer).toBe('-a - k - 1/2*s');
    proche(S.meilleur_foyer(un({ a: 1, s: 0.4, k: -0.3 })), -(1 + 0.2 - 0.3));
    proche(S.marechal(1 / 14), G.marechal_lambda_14);
    for (const c of G.cas) {
      proche(S.variance(co_sage(c), c.d), c.variance, 1e-12, 1e-15);
      proche(S.variance(co_sage(c), c.d, true), c.variance_avec_basculement, 1e-12, 1e-15);
      proche(S.meilleur_foyer(co_sage(c)), c.meilleur_foyer, 1e-12, 1e-15);
      proche(S.marechal(S.sigma(co_sage(c), c.d)), c.marechal, 1e-12, 1e-15);
    }
  });
});

describe('taches', () => {
  test('géométriques : bureau, Sage et formules publiées (8a, 2a, 6c…)', () => {
    for (const c of R.cas) {
      const t = S.tache(c.co, c.d);
      for (const k of ['largeur_x', 'largeur_y', 'rayon_max', 'grad_max']) proche((t as any)[k], c.tache[k], 1e-12, 1e-12);
      c.ex.forEach((v: number, i: number) => proche(t.ex[37 * i]!, v, 1e-12, 1e-12));
      c.ey.forEach((v: number, i: number) => proche(t.ey[37 * i]!, v, 1e-12, 1e-12));
      expect(S.fft_possible(c.co, c.d)).toBe(c.fft_possible);
    }
    const cas: Record<string, [S.Effectifs, number]> = {
      spherique_paraxial: [un({ a: 1 }), 0], spherique_moindre_diffusion: [un({ a: 1 }), -1.5],
      spherique_meilleur_foyer: [un({ a: 1 }), -1], coma: [un({ c: 1 }), 0], astig_sagittal: [un({ s: 1 }), 0],
      astig_tangentiel: [un({ s: 1 }), -1], astig_median: [un({ s: 1 }), -0.5], courbure: [un({ k: 1 }), 0],
      distorsion: [un({ t: 1 }), 0],
    };
    expect(Object.values(G.taches_publiees).every((v: any) => v[2] === true)).toBe(true);
    for (const [nom, [co, d]] of Object.entries(cas)) {
      const t = S.tache(co, d) as any;
      const ref = G.taches[nom];
      for (const q of ['largeur_x', 'largeur_y', 'rayon_max']) proche(t[q], ref[q], 1e-9, 1e-9);
      const m = S.moments_tache(co, d);
      proche(m.rms, ref.rms, 1e-12, 1e-12);
      proche(m.cx, ref.cx, 1e-12, 1e-12);
    }
  });
  test('diffraction : FFT et Strehl identiques au bureau, Strehl exact de Sage', () => {
    let somme = 0;
    const { t } = S.pupille();
    for (const v of t) somme += v;
    proche(somme, R.pupille.somme, 1e-12);
    for (const c of R.cas) {
      proche(S.strehl(c.co, c.d), c.strehl, 1e-10, 1e-12);
      if (!c.psf) continue;
      const I = S.psf(c.co, c.d);
      proche(S.strehl_fft(I), c.psf.max, 1e-9, 1e-12);
      let best = 0, tot = 0;
      for (let o = 0; o < I.length; o++) {
        tot += I[o]!;
        if (I[o]! > I[best]!) best = o;
      }
      expect([Math.floor(best / (2 * S.DEMI)), best % (2 * S.DEMI)]).toEqual([c.psf.i, c.psf.j]);
      proche(tot, c.psf.somme, 1e-9);
      const ij: [number, number][] = [[80, 80], [75, 90], [100, 60], [10, 150], [80, 140]];
      ij.forEach(([a, b], k) => proche(I[a * 2 * S.DEMI + b]!, c.psf.echantillons[k], 1e-8, 1e-12));
      S.coupe_x(I).filter((_, k) => k % 9 === 0).forEach(([x, v], k) => {
        proche(x, c.psf.coupe[k][0]);
        proche(v, c.psf.coupe[k][1], 1e-8, 1e-12);
      });
    }
    for (const c of G.cas) {
      expect(Math.abs(S.strehl(co_sage(c), c.d) - c.strehl)).toBeLessThan(3e-4);
      if (c.marechal > 0.6) expect(Math.abs(c.strehl - c.marechal)).toBeLessThan(0.01);
    }
    // basculement : image déplacée de −2t λ/D = −12 cases pour t = 1,5
    const I = S.psf(un({ t: 1.5 }), 0);
    let best = 0;
    for (let o = 0; o < I.length; o++) if (I[o]! > I[best]!) best = o;
    expect([Math.floor(best / (2 * S.DEMI)) - S.DEMI, (best % (2 * S.DEMI)) - S.DEMI]).toEqual([0, -12]);
  });
});

describe('champ et combinaisons', () => {
  test('rayons du champ, surfaces focales, distorsion, combinaisons : identiques au bureau', () => {
    for (const c of R.champ)
      POINTS.forEach(([x, y], i) => {
        const [ex, ey] = S.rayon_champ(c.w, c.n, c.d, c.hx, c.hy, x, y);
        proche(ex, c.r[i][0], 1e-12, 1e-12);
        proche(ey, c.r[i][1], 1e-12, 1e-12);
      });
    for (const s of R.surfaces) {
      const r = S.surfaces_focales(s.w, s.n, s.h) as any;
      for (const [k, v] of Object.entries(s.r)) proche(r[k], v as number);
      proche(S.distorsion(s.w, s.n, s.h), s.dist);
    }
    for (const c of S.COMBINAISONS) {
      expect(S.illustration(c)).toEqual(R.illustration[c]);
      const cas: [number, number][] = [[10, 8], [3, 4], [15, 3]];
      cas.forEach(([a, n], i) => proche(S.coma_sec(c, a, n), R.coma[c][i]));
    }
    [4, 8, 32].forEach((n, i) => proche(S.ld_um(n), R.ld_um[i]));
    // Petzval : la tangentielle trois fois plus loin que la sagittale ; barillet si W₃₁₁ > 0
    const s = S.surfaces_focales({ w040: 0, w131: 0, w222: 0.6, w220: 0.2, w311: 0 }, 8, 1);
    proche(s.tangentielle - s.petzval, 3 * (s.sagittale - s.petzval));
    expect(S.distorsion({ w040: 0, w131: 0, w222: 0, w220: 0, w311: 0.5 }, 8, 1)).toBeLessThan(0);
  });
  test('durée', () => {
    const co = S.effectifs({ w040: 0.5, w131: 0.5, w222: 0.25, w220: 0.25, w311: 0.5 }, 0.8, 8);
    S.pupille();
    const t0 = performance.now();
    S.psf(co, -0.5);
    S.strehl(co, -0.5);
    S.tache(co, -0.5);
    S.moments_tache(co, -0.5);
    expect(performance.now() - t0).toBeLessThan(100);
  });
});
