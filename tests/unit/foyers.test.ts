/**
 * Foyers et trains de miroirs : jumeau de Coupole (coupole/modules/anim/trains_miroirs.py).  Références communes :
 * tests/references/foyers_reference.json (noyau du bureau, outils/references_foyers.py) et foyers_sage.json (SageMath :
 * chaîne paraxiale en rationnels exacts, distances du train coudé, tracé exact de rayons en 100 bits, coniques du
 * Ritchey-Chrétien, formules de rotation de champ du VLT Report 63 dérivées symboliquement).  Mesure aussi les durées.
 */
import { describe, expect, test } from 'vitest';
import * as T from '../../src/calc/trains_miroirs';
import REF from '../references/foyers_reference.json';
import SAGE from '../references/foyers_sage.json';

const proche = (a: number, b: number, rel = 1e-12, abs = 1e-13): void => {
  expect(Math.abs(a - b)).toBeLessThanOrEqual(Math.max(abs, rel * Math.abs(b)));
};
const liste = (a: readonly number[], b: readonly number[], rel = 1e-12, abs = 1e-13): void => {
  expect(a.length).toBe(b.length);
  a.forEach((x, i) => proche(x, b[i]!, rel, abs));
};
const points = (a: readonly (readonly number[])[], b: readonly (readonly number[])[], abs = 1e-12): void => {
  expect(a.length).toBe(b.length);
  a.forEach((x, i) => liste(x, b[i]!, 1e-12, abs));
};
const S = SAGE as any;
const R = REF as any;

describe('télescope du VLT', () => {
  test('chaîne paraxiale et foyers : identiques au bureau', () => {
    const c = [T.chaine(), T.chaine(T.DEPLACEMENT_M2)];
    c.forEach((x, i) => {
      for (const k of Object.keys(R.chaine[i])) proche((x as any)[k], R.chaine[i][k]);
    });
    proche(T.y_m3(), R.y_m3);
    for (const k of T.FOYERS) {
      const f = T.foyer(k) as any;
      for (const [cle, v] of Object.entries(R.foyers[k])) {
        if (v === null) expect(f[cle]).toBeNull();
        else proche(f[cle], v as number);
      }
    }
  });
  test('chaîne paraxiale : SageMath (rationnels exacts) et valeurs de l’ESO', () => {
    const s = S.chaine;
    proche(T.chaine().efl, s.nasmyth.efl);
    proche(T.chaine(T.DEPLACEMENT_M2).efl, s.cassegrain.efl);
    proche(T.y_m3(), s.z_m3);
    proche(T.foyer('cassegrain').f_d, s.f_cass_8115);
    expect(Math.abs(T.foyer('nasmyth').efl - T.EFL_NASMYTH_PUBLIEE)).toBeLessThan(0.02);
    expect(Math.abs(T.foyer('cassegrain').f_d - T.F_CASSEGRAIN_PUBLIE)).toBeLessThan(0.006);
    expect(Math.round(T.foyer('nasmyth').echelle_um)).toBe(582);
    proche(T.foyer('coude').echelle_um, S.coude.echelle_um);
    proche(T.obstruction(), S.obstruction);
  });
  test('rayons dessinés et train coudé', () => {
    for (const k of T.FOYERS) R.rayons[k].forEach((r: number[][], i: number) => points(T.rayons_vlt(k, [3.8, -1.4, 1.0][i]!), r));
    points(T.centres_coude(), R.centres_coude);
  });
  test('transmissions Rⁿ (SageMath)', () => {
    for (const [k, r] of T.REVETEMENTS) for (const n of [1, 2, 3, 8]) proche(T.transmission(r, n), S.transmission[k][String(n)]);
    proche(T.R_ARGENT_VISIBLE, S.transmission.r_ag_deduit);
  });
});

describe('Newton, Cassegrain, Ritchey-Chrétien', () => {
  test('coniques (SageMath, 3ᵉ ordre de Schroeder)', () => {
    liste(T.rc_troisieme_ordre(), [S.rc.K1_3e_ordre, S.rc.K2_3e_ordre]);
    proche(T.k2_cassegrain_classique(), S.rc.K2_cassegrain_classique);
    liste(T.rc_troisieme_ordre(), R.rc);
  });
  test('tracé exact : identique au bureau', () => {
    for (const c of T.COMBINAISONS) {
      let i = 0;
      for (const p of [-3.7, 0.9, 2.5])
        for (const th of [0.0, 7.5]) {
          const [pts, xi] = T.tracer(c, p, ((th / 60) * Math.PI) / 180);
          points(pts, R.traces[c][i][0], 1e-11);
          proche(xi, R.traces[c][i][1], 1e-12, 1e-13);
          i++;
        }
    }
  });
  test('éventails : identiques au bureau et à SageMath (racines en 100 bits)', () => {
    for (const c of T.COMBINAISONS)
      for (const [th, r] of Object.entries(R.eventails[c]) as [string, any][]) {
        const e = T.eventail(c, Number(th));
        liste(e.p, r.p);
        liste(e.eps, r.eps, 1e-9, 1e-12);          // 1e-12 m : arrondis de l’ordre du femtomètre
        liste(e.residus, r.residus, 1e-8, 1e-12);
        for (const k of ['etalement', 'etalement_net', 'mise_au_point', 'image']) proche((e as any)[k], r[k], 1e-9, 1e-12);
      }
    const ev = S.eventails;
    expect(T.N_EVENTAIL).toBe(ev.grille_n);
    for (const [c, cas] of Object.entries(ev.cas) as [string, any][])
      for (const [th, w] of Object.entries(cas) as [string, any][]) {
        const e = T.eventail(c, Number(th));
        expect(Math.abs(e.etalement * 1e6 - w.etalement_um)).toBeLessThan(1e-6);
        expect(Math.abs(e.etalement_net * 1e6 - w.etalement_net_um)).toBeLessThan(1e-6);
        expect(Math.abs(e.mise_au_point * 1e3 - w.mise_au_point_mm)).toBeLessThan(1e-6);
      }
    proche(T.coma_parabole_sec(10, 1.8), S.coma.newton_10);
  });
});

describe('rotation de champ', () => {
  test('identique au bureau', () => {
    for (const r of R.rotation) {
      liste(T.positions(r.lat, r.dec, r.h), r.positions, 1e-12, 1e-14);
      liste(T.derivees(r.lat, r.dec, r.h), r.derivees, 1e-11, 1e-14);
      for (const k of T.FOYERS) {
        proche(T.taux_rotation(k, r.lat, r.dec, r.h), r.taux[k], 1e-11, 1e-12);
        proche(T.rotation_pendant(k, r.lat, r.dec, r.h, 45.0), r.pendant[k], 1e-10, 1e-10);
      }
      points(T.courbe_angle('coude', r.lat, r.dec, -6.0, 6.0, 48), r.courbe, 1e-10);
    }
  });
  test('SageMath : cas d’essai et tableau 1 du VLT Report 63', () => {
    proche(T.OMEGA_SEC, S.rotation.omega_sec);
    for (const c of S.rotation.cas) {
      const [a, A, p] = T.positions(c.phi, c.dec, c.h);
      expect(Math.abs((a * 180) / Math.PI - c.hauteur)).toBeLessThan(1e-9);
      expect(Math.abs((A * 180) / Math.PI - c.azimut_sud)).toBeLessThan(1e-9);
      expect(Math.abs((p * 180) / Math.PI - c.parallactique)).toBeLessThan(1e-9);
      proche(T.taux_rotation(c.foyer, c.phi, c.dec, c.h), c.taux_sec, 1e-9);
      expect(Math.abs(T.rotation_pendant(c.foyer, c.phi, c.dec, c.h, c.pose) - c.rotation_deg)).toBeLessThan(1e-6);
    }
    const lat = -(24 + 37 / 60),
      t = S.report63;
    proche(((T.taux_rotation('cassegrain', lat, -(24 + 7 / 60), 0.0) / T.OMEGA_SEC) * 15) / 60, t.cass_ON_min_par_s, 1e-9);
    proche((T.taux_rotation('coude', lat, -(24 + 7 / 60), -6.0) / T.OMEGA_SEC) * 15, t.coude_ON_sec_par_s, 1e-9);
    expect(Math.abs(t.coude_ON_sec_par_s - t.publie.coude_ON)).toBeLessThan(0.03);
  });
  test('durées (budget 100 ms par opération)', () => {
    let t0 = performance.now();
    for (const c of T.COMBINAISONS) T.eventail(c, 15.0);
    expect(performance.now() - t0).toBeLessThan(100);
    t0 = performance.now();
    for (const k of ['cassegrain', 'nasmyth', 'coude']) T.courbe_angle(k, -24.62, -40, -6, 6, 240);
    T.rotation_pendant('coude', -24.62, -40, 1, 180);
    expect(performance.now() - t0).toBeLessThan(100);
  });
});
