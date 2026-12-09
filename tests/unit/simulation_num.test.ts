/**
 * Simulation numérique : pas de temps et stabilité — jumeau de Coupole (coupole/modules/anim/simulation_num.py).
 * Références communes : tests/references/simulation_num_reference.json (noyau du bureau,
 * outils/references_rayons_x.py) et simulation_num_sage.json (SageMath : matrices d'un pas de l'oscillateur, seuils de
 * stabilité, intégrations en 100 bits, pentes de convergence, von Neumann, advection exacte, coût en N⁴).
 */
import { describe, expect, test } from 'vitest';
import * as S from '../../src/calc/simulation_num';
import REF from '../references/simulation_num_reference.json';
import SAGE from '../references/simulation_num_sage.json';

const proche = (a: number, b: number, rel = 1e-12, abs = 1e-13): void => {
  expect(Math.abs(a - b)).toBeLessThanOrEqual(Math.max(abs, rel * Math.abs(b)));
};
const G = SAGE as any;
const R = REF as any;

describe('orbite et oscillateur', () => {
  test('solution exacte, énergie, intégrations : bureau', () => {
    for (const [sy, e, t, s] of R.exact) S.exact(sy, e, t).forEach((v, i) => proche(v, s[i], 1e-12, 1e-14));
    for (const [sy, e, v] of R.energie) proche(S.energie(sy, S.depart(sy, e)), v, 1e-14);
    for (const c of R.cas) {
      const [sy, sch, e, n, per] = c.cas;
      const tr = S.integrer(sy, sch, e, n, per);
      expect(tr.length, c.cas.join(' ')).toBe(c.n);
      tr[tr.length - 1]!.forEach((v, i) => proche(v, c.fin[i], 1e-9, 1e-11));
      tr[tr.length >> 1]!.forEach((v, i) => proche(v, c.milieu[i], 1e-9, 1e-11));
      proche(S.derive_energie(sy, tr)[tr.length - 1]!, c.derive, 1e-8, 1e-12);
      const err = S.erreur_une_periode(sy, sch, e, n);
      if (c.erreur === null) expect(err).toBe(Infinity);
      else proche(err, c.erreur, 1e-6, 1e-12);
    }
    for (const [sch, h, r] of R.rayons) proche(S.rayon_spectral(sch, h), r, 1e-13);
  });
  test('SageMath : seuils, intégrations exactes, pentes', () => {
    for (const [h, ...rayons] of G.oscillateur.rayons) S.SCHEMAS.forEach((sch, i) => proche(S.rayon_spectral(sch, h), rayons[i], 1e-12));
    proche(S.H_LIMITE.rk4, 2 * Math.SQRT2, 1e-15);
    proche(S.energie('kepler', S.depart('kepler', 0.6)), G.energie_kepler, 1e-14);
    for (const [e, t, ref] of G.exact) S.exact('kepler', e, t).forEach((v, i) => proche(v, ref[i], 0, 1e-12));
    for (const c of G.cas) {
      const tr = S.integrer(c.systeme, c.schema, c.e, c.N, c.n / c.N);
      expect(tr.length).toBe(c.n + 1);
      tr[tr.length - 1]!.forEach((v, i) => proche(v, c.etat[i], 1e-9, 1e-11));
      proche(S.energie(c.systeme, tr[tr.length - 1]!), c.energie, 1e-9, 1e-12);
    }
    for (const [sch, pente] of Object.entries(G.pentes_kepler_e03) as [string, number][]) {
      const e1 = S.erreur_une_periode('kepler', sch, 0.3, 256);
      const e2 = S.erreur_une_periode('kepler', sch, 0.3, 1024);
      expect(Math.abs(Math.log(e1 / e2) / Math.log(4) - pente)).toBeLessThan(1e-3);
    }
  });
});

describe('advection', () => {
  test('von Neumann, profils, simulations : bureau', () => {
    for (const [sch, c, th, g] of R.amplification) proche(S.amplification(sch, c, th), g, 1e-14);
    for (const [sch, c, g] of R.amplification_max) proche(S.amplification_max(sch, c), g, 1e-14);
    for (const [n, c, k] of R.pas_pour) expect(S.pas_pour(n, c, 1.0)).toBe(k);
    for (const [cle, x, v] of R.profils) proche(S.profil(cle, x), v, 1e-14, 1e-15);
    for (const c of R.advection) {
      const [sch, prof, n, cc] = c.cas;
      const a = new S.Advection(sch, prof, n, cc);
      a.avancer_jusqua(S.pas_pour(n, cc, 1.0));
      expect(a.k, c.cas.join(' ')).toBe(c.k);
      expect(a.explose).toBe(c.explose);
      // instable : un écart d'un ulp sur exp() au départ grandit plus vite que la solution ; comparé à l'échelle du maximum
      const instable = S.amplification_max(sch, cc) > 1 + 1e-12;
      a.u.forEach((v, i) => proche(v, c.u[i], 1e-8, (instable ? 1e-2 : 1e-10) * Math.max(1, c.maximum)));
      proche(a.masse0, c.masse0, 1e-13);
      proche(a.maximum(), c.maximum, instable ? 1e-2 : 1e-8);
      proche(a.t, c.t, 1e-14);
      if (c.erreur !== null) proche(a.erreur(), c.erreur, instable ? 1e-2 : 1e-8, 1e-12);
    }
  });
  test('SageMath : amplification, advection exacte, coût', () => {
    for (const [sch, c, g] of G.amplification_max) proche(S.amplification_max(sch, c), g, 1e-12);
    for (const c of G.advection_exacte) {
      let u = [0, 1, 1, 0, 0, 0, 0, 0];
      for (let k = 0; k < 5; k++) u = S.pas_advection(c.schema, u, c.C);
      u.forEach((v, i) => proche(v, c.u5[i], 0, 1e-12));
    }
    proche(S.gain_resolution(1000, 3), G.cout.gain_1000_3d, 1e-14);
    proche(S.gain_resolution(1000, 2), G.cout.gain_1000_2d, 1e-14);
    expect(S.cout_relatif(2, 3)).toBe(G.cout.doubler_3d);
  });
});

describe('durées', () => {
  test('chaque calcul en moins de 100 ms', () => {
    for (const [nom, f] of [
      ['orbite RK4', () => S.integrer('kepler', 'rk4', 0.9, 500, 10)],
      ['grille', () => { for (const sch of S.SCHEMAS) for (const n of S.N_GRILLE) S.erreur_une_periode('kepler', sch, 0.9, n); }],
      ['advection', () => new S.Advection('lax_wendroff', 'gauss', 400, 0.1).avancer_jusqua(4000)],
    ] as [string, () => void][]) {
      const t0 = performance.now();
      f();
      expect(performance.now() - t0, nom).toBeLessThan(100);
    }
  });
});
