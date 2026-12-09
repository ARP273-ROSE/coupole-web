/**
 * Lentilles, chromatisme et rapport f/D : jumeau de Coupole (coupole/modules/anim/lentilles.py).  Références communes :
 * tests/references/lentilles_reference.json (noyau du bureau, outils/references_lentilles.py) et lentilles_sage.json
 * (SageMath : indices de Sellmeier en rationnels exacts, foyers et spectre secondaire du doublet, largeur d'Airy,
 * part du pixel central).  Mesure aussi les durées.
 */
import { describe, expect, test } from 'vitest';
import * as L from '../../src/calc/lentilles';
import REF from '../references/lentilles_reference.json';
import SAGE from '../references/lentilles_sage.json';

const proche = (a: number, b: number, rel = 1e-12, abs = 1e-13): void => {
  expect(Math.abs(a - b)).toBeLessThanOrEqual(Math.max(abs, rel * Math.abs(b)));
};
const S = SAGE as any;
const R = REF as any;

describe('verres et foyers', () => {
  test('indices, constringence, dispersion partielle : identiques au bureau', () => {
    for (const v of L.VERRES) {
      R.indices[v].forEach((n: number, k: number) => proche(L.indice(v, 400 + 10 * k), n, 1e-14));
      proche(L.abbe(v), R.abbe[v]);
      proche(L.partielle(v), R.partielle[v]);
    }
  });
  test('SageMath (rationnels exacts) et catalogue SCHOTT', () => {
    for (const v of L.VERRES) {
      for (const [k, n] of Object.entries(S.verres[v].n)) proche(L.indice(v, L.RAIES[k]!), n as number, 1e-14);
      proche(L.abbe(v), S.verres[v].nu_d, 1e-12);
      proche(L.partielle(v), S.verres[v].P_gF, 1e-12);
      const [nd, vd] = L.CATALOGUE[v]!;
      expect(Math.round(L.indice(v, L.RAIES.d!) * 1e5) / 1e5).toBeCloseTo(nd, 10);
      expect(Math.round(L.abbe(v) * 100) / 100).toBeCloseTo(vd, 10);
    }
  });
  test('foyers, courbures, taches : bureau et SageMath', () => {
    for (const k of L.LENTILLES) {
      R.courbures[k].forEach((c: number, i: number) => proche(L.courbures(k, 1000)[i]!, c));
      const cas: [number, number][] = [[1000, 100], [200, 20], [3000, 300]];
      cas.forEach(([f, d], i) => {
        const c = L.chromatisme(k, f, d) as any;
        const r = R.chromatisme[k][i];
        for (const cle of Object.keys(r)) {
          if (typeof r[cle] === 'number') proche(c[cle], r[cle], 1e-9, 1e-9);
          else for (const s of Object.keys(r[cle])) proche(c[cle][s], r[cle][s], 1e-12, 1e-12);
        }
      });
      L.courbe_decalage(k, 1000, 35).forEach(([l, df], i) => {
        proche(l, R.courbe[k][i][0]);
        proche(df, R.courbe[k][i][1], 1e-9, 1e-11);
      });
    }
    const d = S.doublet;
    const [k1, k2] = L.courbures('doublet', 1000);
    proche(k1!, d.K1);
    proche(k2!, d.K2);
    const c = L.chromatisme('doublet', 1000, 100);
    for (const [k, f] of Object.entries(d.f)) proche(c.f[k]!, f as number);
    proche(c.secondaire, d.secondaire, 1e-9);
    expect(Math.abs(c.lambda_min - d.lambda_min)).toBeLessThan(1e-4);
    for (const v of L.VERRES) proche(L.chromatisme(v, 1000, 100).ecart_fc, S.simples[v].ecart_fc, 1e-10);
    proche(L.AIRY_FWHM, S.airy_fwhm_lambda_sur_d, 1e-8);
  });
});

describe('rapport f/D', () => {
  test('erf et grandeurs : identiques au bureau', () => {
    for (const [x, v] of R.erf) proche(L.erf(x), v, 1e-14, 1e-16);
    for (const { cas, r } of R.fd) {
      const o = L.rapport_fd(cas[0], cas[1], cas[2], cas[3], cas[4]) as any;
      for (const [k, v] of Object.entries(r)) {
        if (typeof v === 'string') expect(o[k]).toBe(v);
        else proche(o[k], v as number, 1e-12, 1e-15);
      }
    }
    L.pixels_etoile(0.39, 2.5, 4).forEach((l, i) => l.forEach((x, j) => proche(x, R.pixels[i][j], 1e-12, 1e-15)));
  });
  test('SageMath et exemple du cours (103″/mm, 0,39″ par pixel)', () => {
    const co = S.fd.cours;
    proche(L.echelle_sec_mm(2000), co.echelle_250_f8, 1e-14);
    proche(L.echantillonnage(3.76, 2000), co.pixel_376, 1e-14);
    for (const c of S.fd.cas) {
      const r = L.rapport_fd(c.d, c.n, c.p, c.seeing, c.lam);
      proche(r.pixel, c.pixel, 1e-13);
      proche(r.fwhm, c.fwhm, 1e-8);
      proche(r.part_centrale, c.part_centrale, 1e-7);
      proche(r.eclairement, c.eclairement, 1e-15);
    }
    const r4 = L.rapport_fd(250, 4, 3.76, 2.5, 550);
    proche(r4.etendu_relatif, 4);
    proche(r4.pose_relative, 0.25);
  });
  test('durée', () => {
    const t0 = performance.now();
    for (const k of L.LENTILLES) { L.chromatisme(k, 1000, 100); L.courbe_decalage(k, 1000); }
    L.rapport_fd(250, 8, 3.76, 2.5, 550);
    expect(performance.now() - t0).toBeLessThan(100);
  });
});
