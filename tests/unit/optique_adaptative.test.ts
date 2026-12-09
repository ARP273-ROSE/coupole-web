/**
 * Optique adaptative et étoile laser : jumeau de Coupole (coupole/modules/anim/optique_adaptative.py).  Références
 * communes : tests/references/optique_adaptative_reference.json (noyau du bureau, outils/references_optique_adaptative.py)
 * et optique_adaptative_sage.json (SageMath : coefficient de fitting du filtre idéal, variance attendue de l'écran
 * filtré, loi de Maréchal, τ₀ et θ₀, géométrie du laser).  Mesure aussi la durée des opérations (budget 100 ms).
 */
import { describe, expect, test } from 'vitest';
import * as O from '../../src/calc/optique_adaptative';
import * as P from '../../src/calc/pupille';
import * as T from '../../src/calc/turbulence';
import REF from '../references/optique_adaptative_reference.json';
import SAGE from '../references/optique_adaptative_sage.json';

const proche = (a: number, b: number, rel = 1e-9, abs = 1e-12): void => {
  expect(Math.abs(a - b)).toBeLessThanOrEqual(Math.max(abs, rel * Math.abs(b)));
};

type Args = [number, number, number, number, number, number, number, number, string, boolean, number, number];

function systeme(a: Args): [O.Systeme, number] {
  const [d, r0, lam, n, f, v, th, h, g, tt, gr, temps] = a;
  return [new O.Systeme(d, r0, lam, n, f, v, th, h, g as O.Guide, tt, gr), temps];
}

function max(I: Float64Array): number {
  let m = 0;
  for (const v of I) if (v > m) m = v;
  return m;
}

describe('jumeau du bureau (noyau de Coupole)', () => {
  test('constantes, pas, recouvrement, θ₀, modèle', () => {
    proche(O.A_FILTRE, REF.constantes.a_filtre, 1e-13);
    expect(O.A_HARDY).toBe(REF.constantes.a_hardy);
    expect(O.H_SODIUM).toBe(REF.constantes.h_sodium);
    [[8.2, 0.71], [8.2, 0.12], [1.0, 0.12], [0.5, 0.05]].forEach(([d, r], k) => proche(O.pas_oa(d!, r!), REF.pas[k]!, 1e-14));
    [[4.1, 4.1, 0.2], [4.1, 3.0, 2.0], [1.0, 2.0, 0.5], [1.0, 1.0, 2.5], [2.0, 1.0, 0.5]].forEach(([a, b, c], k) => proche(O.recouvrement(a!, b!, c!), REF.recouvrement[k]!, 1e-12));
    proche(O.theta0_sec(0.71, 3000.0), REF.theta0[0]!, 1e-13);
    proche(O.theta0_sec(0.12, 10000.0), REF.theta0[1]!, 1e-13);
    O.strehl_lambda(0.3, 1.65, [0.5, 1.0, 2.2]).forEach((v, k) => proche(v, REF.strehl_lambda[k]!, 1e-13));
    const m = [O.modele(8.2, 0.71, 20, 1000.0, 10.0, 5.0, 3000.0, 'naturelle'), O.modele(1.0, 0.2, 6, 100.0, 0.0, 0.0, 3000.0, 'laser')];
    m.forEach((x, k) => {
      const r = REF.modeles[k]!;
      proche(x.fitting, r.fitting, 1e-13);
      proche(x.temporel, r.temporel, 1e-13);
      proche(x.total, r.total, 1e-13);
      proche(x.strehl, r.strehl, 1e-13);
      if (r.aniso === null) expect(x.aniso).toBeNull();
      else proche(x.aniso!, r.aniso, 1e-13);
      if (r.tau0_ms === null) expect(x.tau0_ms).toBe(Infinity);
      else proche(x.tau0_ms, r.tau0_ms, 1e-13);
    });
  });

  test('partie basse filtrée et échantillonnage', () => {
    const Hb = O.base_basse(1, 1600);
    [[0, 0], [3, 500], [250, 17], [511, 511], [128, 300]].forEach(([i, j], k) => proche(Hb[i! * T.N + j!]!, REF.base_basse[k]!, 1e-9, 1e-12));
    const e = new T.Ecran(1, 0.12, 0.05);
    const v = O.echantillon(e, Hb, REF.xs, REF.ys);
    REF.echantillon.forEach((ligne, i) => ligne.forEach((x, j) => proche(v[i * REF.xs.length + j]!, x, 1e-9, 1e-10)));
  });

  for (const [nom, args] of Object.entries(REF.cas_args) as [string, Args][]) {
    test(`système « ${nom} »`, () => {
      const r = (REF.cas as unknown as Record<string, (typeof REF.cas)['defaut']>)[nom]!;
      const [s, temps] = systeme(args);
      proche(s.dx, r.dx, 1e-14);
      expect(s.m).toBe(r.m);
      expect(s.demi).toBe(r.demi);
      proche(s.kc, r.kc, 1e-13);
      expect(s.kc2).toBe(r.kc2);
      proche(s.somme_t, r.somme_t, 1e-12);
      proche(s.pixel_sec, r.pixel_sec, 1e-13);
      proche(s.alpha, r.alpha, 1e-15);
      proche(s.decal, r.decal, 1e-13, 1e-15);
      expect(s.actionneurs()).toBe(r.actionneurs);
      const val = (a: Float64Array): number[] => (REF.points as [number, number][]).map(([i, j]) => a[(i % s.m) * s.m + (j % s.m)]!);
      val(s.phase(temps)).forEach((x, k) => proche(x, r.phase[k]!, 1e-9, 1e-9));
      val(s.mesure(temps)).forEach((x, k) => proche(x, r.mesure[k]!, 1e-9, 1e-9));
      val(s.correction(temps)).forEach((x, k) => proche(x, r.correction[k]!, 1e-8, 1e-9));
      val(s.residu(temps)).forEach((x, k) => proche(x, r.residu[k]!, 1e-8, 1e-9));
      proche(O.variance(s.phase(temps), s.t), r.var_turb, 1e-9);
      proche(O.variance(s.residu(temps), s.t), r.var_res, 1e-8);
      const I0 = s.image_sans(temps),
        I1 = s.image_avec(temps);
      proche(max(I0), r.strehl_sans, 1e-7, 1e-12);
      proche(max(I1), r.strehl_avec, 1e-7, 1e-12);
      const L = 2 * s.demi;
      (REF.cases as [number, number][]).forEach(([x, y], k) => proche(I1[(s.demi + y) * L + s.demi + x]!, r.cases_avec[k]!, 1e-6, 1e-12));
      proche(s.decalage_sec(I1), r.decalage, 1e-12, 1e-12);
      const pe = s.pentes(temps);
      expect(pe.length).toBe(r.n_pentes);
      r.pentes.forEach((q, k) => q.forEach((x, c) => proche(pe[k]![c]!, x, 1e-6, 1e-7))); // moindres carrés par sous-pupille : sommes mal conditionnées
      proche(s.recouvrement(), r.recouvrement, 1e-12);
      const mo = s.modele();
      proche(mo.total, r.modele.total, 1e-13);
      proche(mo.strehl, r.modele.strehl, 1e-13);
    });
  }
});

describe('SageMath', () => {
  test('coefficient de fitting et variance attendue de l’écran filtré', () => {
    proche(O.A_FILTRE, SAGE.fitting.a_disque, 1e-12);
    proche(SAGE.fitting.a_disque_par_integrale, SAGE.fitting.a_disque, 1e-9);
    expect(Math.abs(SAGE.fitting.ecart_hardy_disque)).toBeLessThan(0.03); // 0,274 contre 0,28 (Hardy 1998)
    expect(SAGE.fitting.a_carre).toBeLessThan(SAGE.fitting.a_disque);
    // résidu simulé (vent nul, étoile sur l'axe) moyenné sur 4 écrans : à 12 % de l'espérance exacte de la grille
    for (const [n, c] of Object.entries(SAGE.grille.cas)) {
      let acc = 0;
      for (let g = 1; g <= 4; g++) {
        const s = new O.Systeme(SAGE.grille.d, SAGE.grille.r0, SAGE.grille.lambda, Number(n), 1000.0, 0.0, 0.0, 3000.0, 'naturelle', true, g);
        proche(s.dx, SAGE.grille.dx, 1e-14);
        expect(s.kc2).toBe(c.kc2);
        acc += O.variance(s.residu(0), s.t);
      }
      acc /= 4;
      expect(Math.abs(acc / c.variance_grille - 1), n).toBeLessThan(0.12);
    }
  });

  test('loi de Maréchal : défocalisation pure', () => {
    // pupille de 128 cases, front d'onde σ √3 (2ρ² − 1) : Strehl sur l'axe contre la valeur exacte de Sage
    for (const [s, c] of Object.entries(SAGE.marechal.cas)) {
      const sig = Number(s);
      const [t, m] = T.disque(1.0, 1.0 / 128);
      let sr = 0,
        si = 0,
        st = 0;
      for (let i = 0; i < m; i++)
        for (let j = 0; j < m; j++) {
          const x = (j - (m - 1) / 2) / 64,
            y = (i - (m - 1) / 2) / 64;
          const ph = sig * Math.sqrt(3) * (2 * (x * x + y * y) - 1);
          const w = t[i * m + j]!;
          sr += w * Math.cos(ph);
          si += w * Math.sin(ph);
          st += w;
        }
      proche((sr * sr + si * si) / (st * st), c.exact_defocalisation, 2e-3);
      expect(Math.abs(Math.exp(-sig * sig) - c.exact_defocalisation)).toBeLessThan(sig <= 0.5 ? 0.006 : 0.03);
    }
    expect(P.N).toBe(512);
  });

  test('τ₀, θ₀ et géométrie du laser', () => {
    const n = SAGE.nombres;
    proche(T.tau0_ms(0.12, 10.0), n.tau0_ms_500, 1e-12);
    proche(O.modele(8.2, n.r0_2200, 20, 1000.0, 10.0, 0, 3000.0).tau0_ms, n.tau0_ms_2200, 1e-12);
    proche(O.theta0_sec(0.12, 3000.0), n.theta0_sec_500_h3km, 1e-12);
    proche(O.theta0_sec(n.r0_2200, 3000.0), n.theta0_sec_2200_h3km, 1e-12);
    proche(n.coef_0314, 0.314, 1e-3);
    const m = O.modele(8.2, T.r0_lambda(0.12, 2.2), 20, 1000.0, 10.0, 0.0, 3000.0);
    proche(m.fitting, n.vlt_k_20.fitting, 1e-12);
    proche(m.temporel, n.vlt_k_20.temporel, 1e-12);
    proche(m.strehl, n.vlt_k_20.strehl, 1e-12);
    const s = new O.Systeme(8.2, 0.12, 2.2, 20, 1000.0, 10.0, 0.0, 3000.0, 'laser');
    proche(s.alpha * 8.2, SAGE.laser.empreinte_8_2_h3km, 1e-12);
    for (const [d, c] of Object.entries(SAGE.laser.recouvrement)) proche(O.recouvrement(4.1, 4.1, Number(d)), c.formule, 1e-12);
    proche(O.recouvrement(4.1, 3.0, 2.0), SAGE.laser.recouvrement_inegal['r1_4.1_r2_3_s_2'], 1e-12);
  });
});

describe('durées (budget 100 ms par opération)', () => {
  test('système et images', () => {
    O.base_basse(1, 1600);
    const mesurer = (f: () => void): number => {
      const t0 = performance.now();
      f();
      return performance.now() - t0;
    };
    // nouveau filtre (nombre d'actionneurs changé) puis une image complète, au pire (8,2 m à 0,5 µm : 258 cases)
    const d1 = mesurer(() => {
      const s = new O.Systeme(8.2, 0.12, 0.5, 33, 1000.0, 10.0, 10.0, 3000.0, 'naturelle');
      s.image_sans(0.001);
      s.image_avec(0.001);
      s.pentes(0.001);
    });
    const s = new O.Systeme(8.2, 0.12, 2.2, 20, 1000.0, 10.0, 0.0, 3000.0, 'laser');
    s.image_avec(0);
    const d2 = mesurer(() => {
      s.image_sans(0.002);
      s.image_avec(0.002);
      s.pentes(0.002);
    });
    console.log(`optique adaptative : filtre + images 8,2 m à 0,5 µm ${d1.toFixed(0)} ms ; pas de temps (laser, K) ${d2.toFixed(0)} ms`);
    expect(d2).toBeLessThan(100);
    expect(d1).toBeLessThan(250);
  });
});
