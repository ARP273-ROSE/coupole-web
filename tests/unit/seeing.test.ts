/**
 * Seeing contre diffraction : jumeau de Coupole (coupole/modules/anim/turbulence.py).  Références communes :
 * tests/references/seeing_reference.json (noyau du bureau, outils/references_seeing.py) et seeing_sage.json (SageMath :
 * constante du spectre, fonction de structure moyenne de l'écran contre 6,88 (r/r₀)^(5/3), largeur 0,976 λ/r₀ de la
 * pose longue, limite D ≪ r₀ → Airy).  Mesure aussi la durée d'un écran et d'une pose courte.
 */
import { describe, expect, test } from 'vitest';
import { airy } from '../../src/calc/diffraction';
import * as P from '../../src/calc/pupille';
import * as T from '../../src/calc/turbulence';
import REF from '../references/seeing_reference.json';
import SAGE from '../references/seeing_sage.json';

const proche = (a: number, b: number, rel = 1e-9, abs = 1e-12): void => {
  expect(Math.abs(a - b)).toBeLessThanOrEqual(Math.max(abs, rel * Math.abs(b)));
};

interface Resume {
  dx: number;
  m: number;
  demi: number;
  pixel_sec: number;
  somme_t: number;
  tronque: boolean;
  strehl: number;
  cases: number[];
  phase: number[];
  profil: number[];
  fwhm: number;
  diffraction: number[];
}

function comparer(d: number, r0: number, lam: number, graine: number, vent: number, temps: number, r: Resume): void {
  const s = new T.Simulation(d, r0, lam, graine, vent);
  proche(s.dx, r.dx, 1e-14);
  expect(s.m).toBe(r.m);
  expect(s.demi).toBe(r.demi);
  proche(s.pixel_sec, r.pixel_sec, 1e-13);
  proche(s.somme_t, r.somme_t, 1e-12);
  expect(T.champ_tronque(s.r0l, s.dx)).toBe(r.tronque);
  const I = s.pose_courte(temps);
  const L = 2 * s.demi;
  let mx = 0;
  for (const v of I) if (v > mx) mx = v;
  proche(mx, r.strehl, 1e-7, 1e-12);
  const cases = (REF.cases as [number, number][]).filter(([x, y]) => Math.abs(x) < s.demi && Math.abs(y) < s.demi);
  cases.forEach(([x, y], k) => proche(I[(s.demi + y) * L + s.demi + x]!, r.cases[k]!, 1e-6, 1e-12));
  const phi = s.phase(temps);
  (REF.points as [number, number][]).forEach(([i, j], k) => proche(phi[(i % s.m) * s.m + (j % s.m)]!, r.phase[k]!, 1e-9, 1e-9));
  T.profil_moyen(I).slice(0, 25).forEach(([, v], k) => proche(v, r.profil[k]!, 1e-6, 1e-12));
  proche(T.fwhm_mesuree(I), r.fwhm, 1e-6, 1e-9);
  T.profil_moyen(s.diffraction()).slice(0, 12).forEach(([, v], k) => proche(v, r.diffraction[k]!, 1e-9, 1e-12));
}

describe('jumeau du bureau (noyau de Coupole)', () => {
  test('constantes, tirages, J₀, échantillonnage', () => {
    proche(T.COEF_D, REF.constantes.coef_d, 1e-13);
    proche(T.C_SPECTRE, REF.constantes.c_spectre, 1e-13);
    Array.from(T.normales(7, 30)).forEach((v, k) => proche(v, REF.normales_7[k]!, 1e-13, 1e-13));
    [0.0, 0.5, 3.0, 7.9, 8.0, 12.3, 60.0].forEach((x, k) => proche(T.j0(x), REF.j0[k]!, 1e-13, 1e-15));
    [[1.0, 0.12], [0.1, 0.12], [8.2, 0.05], [0.3, 0.04]].forEach(([d, r], k) => proche(T.pas_pupille(d!, r!), REF.pas[k]!, 1e-15));
    proche(T.tau0_ms(0.15, 7.0), REF.tau0, 1e-14);
    proche(T.r0_lambda(0.1, 1.65), REF.r0_lambda, 1e-14);
  });
  test('écran : partie FFT, sous-harmoniques, structure', () => {
    const e = new T.Ecran(3, 0.12, 0.03);
    proche(e.K, REF.ecran_3.K, 1e-14);
    const h = e.haut();
    const tout = e.complet();
    (REF.points as [number, number][]).forEach(([i, j], k) => {
      proche(h[i * 512 + j]!, REF.ecran_3.haut[k]!, 1e-9, 1e-9);
      proche(tout[i * 512 + j]!, REF.ecran_3.complet[k]!, 1e-9, 1e-9);
    });
    REF.ecran_3.modes.forEach((m, k) => m.forEach((v, i) => proche(e.modes[k]![i]!, v, 1e-12, 1e-15)));
    T.structure(tout, 512, [1, 3, 10, 40]).forEach((v, k) => proche(v, REF.ecran_3.structure[k]!, 1e-9));
  });
  test('poses courtes (6 cas : défaut, vent, petite lunette, VLT, bande K, D/r₀ > 64)', () => {
    const C = REF.cas as unknown as Record<string, Resume>;
    comparer(1.0, 0.12, 0.5, 1, 10.0, 0.0, C.defaut!);
    comparer(1.0, 0.12, 0.5, 1, 10.0, 0.0137, C.defaut_t!);
    comparer(0.08, 0.2, 0.7, 2, 5.0, 0.004, C.petit!);
    comparer(8.2, 0.12, 0.5, 1, 10.0, 0.002, C.vlt!);
    comparer(8.2, 0.12, 2.2, 4, 25.0, 0.01, C.vlt_k!);
    comparer(4.0, 0.03, 0.4, 5, 0.0, 0.0, C.large!);
  });
  test('pose longue théorique et largeurs', () => {
    for (const [dr, vals] of Object.entries(REF.pose_longue)) {
      const q = Number(dr);
      [0.0, 0.4, 1.1, 0.3 * q, 0.7 * q].forEach((t, k) => proche(T.pose_longue(t, q), vals[k]!, 1e-9, 1e-12));
      proche(T.fwhm_pose_longue(q), (REF.fwhm as Record<string, number>)[dr]!, 1e-9);
    }
  });
});

describe('vérifications SageMath', () => {
  test('constantes : 6,88, C ≈ 0,023, 3,44, 0,976 λ/r₀', () => {
    proche(T.COEF_D, SAGE.constantes.coef_D, 1e-13);
    proche(T.C_SPECTRE, SAGE.constantes.C_spectre, 1e-13);
    proche(SAGE.constantes.coef_D_par_integrale, SAGE.constantes.coef_D, 1e-6);
    expect(Math.abs(T.FWHM_SEEING - SAGE.fwhm_seeing)).toBeLessThan(1e-4);
    SAGE.normales_5.forEach((v, k) => proche(T.normales(5, 20)[k]!, v, 1e-12, 1e-12));
  });
  test('fonction de structure de l’écran (8 écrans) contre l’espérance exacte et Fried', () => {
    const s = SAGE.structure;
    const dec = s.decalages.filter((d) => d <= 16);
    const acc = new Array<number>(dec.length).fill(0);
    for (let g = 1; g <= 4; g++) {
      const e = new T.Ecran(g, s.r0, s.dx);
      T.structure(e.haut(), 512, dec).forEach((v, k) => (acc[k]! += v / 4));
    }
    dec.forEach((d, k) => {
      expect(Math.abs(acc[k]! / s.sans_sous_harmoniques[k]! - 1), String(d)).toBeLessThan(0.08);
      const rapport = s.moyenne[k]! / s.fried[k]!;
      expect(rapport > 0.88 && rapport < 0.95, String(d)).toBe(true);
    });
  });
  test('pose longue : points de Sage, 0,976 λ/r₀, limite d’Airy', () => {
    for (const [dr, c] of Object.entries(SAGE.pose_longue)) {
      const q = Number(dr);
      for (const [t, v] of Object.entries(c.points)) expect(Math.abs(T.pose_longue(Number(t), q) - v)).toBeLessThan(2e-5 + 1e-3 * v);
      proche(T.fwhm_pose_longue(q), c.fwhm_lambda_sur_D, 2e-4);
    }
    expect(Math.abs(T.fwhm_pose_longue(300) / 300 - SAGE.fwhm_seeing)).toBeLessThan(2e-3);
    for (const [t, v] of Object.entries(SAGE.limite_airy)) {
      expect(Math.abs(T.pose_longue(Number(t), 0.001) - v.airy)).toBeLessThan(1e-4);
      expect(Math.abs(airy(Math.PI * Number(t)) - v.airy)).toBeLessThan(1e-6);
    }
  });
});

describe('performance', () => {
  test('écran (une graine), puis pose courte d’un 8,2 m', () => {
    let t0 = performance.now();
    T.base_ecran(99);
    const ms_ecran = performance.now() - t0;
    const s = new T.Simulation(8.2, 0.12, 0.5, 99);
    s.pose_courte(0.0);
    const n = 5;
    t0 = performance.now();
    for (let k = 0; k < n; k++) s.pose_courte(0.001 * k);
    const ms = (performance.now() - t0) / n;
    t0 = performance.now();
    for (let k = 0; k < n; k++) new T.Simulation(1.0 + 0.1 * k, 0.12, 0.5, 99).pose_courte(0.0);
    const ms_1m = (performance.now() - t0) / n;
    console.log(`écran : ${ms_ecran.toFixed(0)} ms ; pose courte 8,2 m : ${ms.toFixed(1)} ms ; 1 m : ${ms_1m.toFixed(1)} ms`);
    expect(ms).toBeLessThan(400);
    expect(P.N).toBe(T.N);
  });
});
