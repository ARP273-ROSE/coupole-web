/**
 * Spectrographe et résolution spectrale : jumeau de Coupole (coupole/modules/anim/spectrographe.py).  Références
 * communes : tests/references/spectrographe_reference.json (noyau du bureau, outils/references_lentilles.py) et
 * spectrographe_sage.json (SageMath : sinus intégral, profil fente ⊗ sinc² contre l'intégrale numérique, équation des
 * réseaux, creux entre deux raies).  Mesure aussi les durées.
 */
import { describe, expect, test } from 'vitest';
import * as S from '../../src/calc/spectrographe';
import REF from '../references/spectrographe_reference.json';
import SAGE from '../references/spectrographe_sage.json';

const proche = (a: number, b: number, rel = 1e-12, abs = 1e-13): void => {
  expect(Math.abs(a - b)).toBeLessThanOrEqual(Math.max(abs, rel * Math.abs(b)));
};
const G = SAGE as any;
const R = REF as any;

describe('profil instrumental', () => {
  test('Si et profils : bureau et SageMath', () => {
    for (const [x, v] of R.si) proche(S.si(x), v, 1e-14, 1e-15);
    for (const [x, v] of G.si) proche(S.si(x), v, 1e-14, 1e-15);
    const xs = [0.0, 0.003, -0.02, 0.05, 0.11];
    for (const p of R.profils) {
      xs.forEach((x, i) => proche(S.profil(x, p.a, p.d), p.v[i], 1e-12, 1e-15));
      proche(S.largeur_profil(p.a, p.d), p.fwhm, 1e-12);
    }
    proche(S.largeur_profil(1e-9, 1), G.fwhm_sinc2, 1e-12);
    proche(S.RAYLEIGH_CREUX, G.rayleigh_creux, 1e-14);
    for (const c of G.profils) {
      proche(S.profil(0, c.a, c.d), c.p0, 1e-12);
      proche(S.largeur_profil(c.a, c.d), c.fwhm, 1e-10);
      for (const [x, v] of c.valeurs) proche(S.profil(x * c.d, c.a, c.d), v, 1e-10, 1e-14);
    }
  });
});

describe('spectrographe', () => {
  test('réseau : bureau, SageMath et exemples du cours', () => {
    for (const { cas, r } of R.instruments) {
      const o = S.instrument(cas[0], cas[1], cas[2], cas[3], cas[4], cas[5], cas[6], cas[7], cas[8]) as any;
      for (const [k, v] of Object.entries(r)) {
        if (v === null) expect(Number.isNaN(o[k])).toBe(true);
        else if (typeof v === 'boolean') expect(o[k]).toBe(v);
        else proche(o[k], v as number, 1e-12);
      }
    }
    for (const c of G.reseau) {
      const a = c.cas;
      const o = S.instrument(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8]) as any;
      for (const k of ['beta', 'n', 'r_diff', 'delta', 'fente_nm', 'r_fente', 'dispersion', 'image_fente', 'faisceau', 'f_tel', 'fente_ciel']) proche(o[k], c[k], 1e-12);
    }
    const d = S.instrument(600, 1200, 1, 0, 50, 5, 500, 500, 8.2);
    expect(d.n).toBe(G.cours.n_1200_5cm);
    proche(d.delta, G.cours.dlambda_600);
    proche(S.angle_sortie(400, 625, 1, 0)!, G.cours.cd_violet);
    proche(S.angle_sortie(700, 625, 1, 0)!, G.cours.cd_rouge);
    expect(S.angle_sortie(589, 1800, 2, 10)).toBeNull();
  });
  test('sources, creux et courbe : bureau et SageMath', () => {
    for (const s of S.SOURCES_ORDRE) {
      const r = R.sources[s];
      proche(S.r_necessaire(s), r.r);
      if (r.th === null) expect(S.largeur_thermique(s)).toBeNull();
      else proche(S.largeur_thermique(s)!, r.th);
      S.fenetre(s, 0.05).forEach((x, i) => proche(x, r.fen[i]));
      const xs = Array.from({ length: 11 }, (_, k) => S.paire(s)[0] + 0.01 * (k - 5));
      S.spectre(s, xs, 0.03, 0.01).forEach((y, i) => proche(y, r.spectre[i], 1e-11, 1e-12));
      const cas: [number, number][] = [[0.03, 0.01], [0.4, 0.05], [0.0, 0.2], [1.0, 0.5]];
      cas.forEach(([a, d], i) => {
        const o = S.separation(s, a, d);
        expect(o.etat).toBe(r.sep[i].etat);
        proche(o.creux, r.sep[i].creux, 1e-9, 1e-12);
      });
      if (G.paires[s]) proche(S.r_necessaire(s), G.paires[s].r_necessaire);
    }
    for (const c of G.creux) {
      const o = S.separation(c.source, c.a, c.d);
      if (c.creux > 0.999) expect(o.etat).toBe('confondues');
      else proche(o.creux, c.creux, 1e-6, 1e-9);
    }
    S.courbe_resolution(589.29, 1200, 1, 45, 50, 500).forEach((p, i) => p.forEach((x, j) => proche(x, R.courbe[i][j], 1e-11)));
  });
  test('durée', () => {
    const t0 = performance.now();
    const d = S.instrument(657.31, 1800, 1, 45, 200, 5, 500, 500, 8.2);
    const [x0, x1] = S.fenetre('halpha', d.fwhm);
    S.spectre('halpha', Array.from({ length: 400 }, (_, k) => x0 + ((x1 - x0) * k) / 399), d.fente_nm, d.delta);
    S.separation('halpha', d.fente_nm, d.delta);
    S.courbe_resolution(657.31, 1800, 1, 45, 200, 500);
    expect(performance.now() - t0).toBeLessThan(100);
  });
});
