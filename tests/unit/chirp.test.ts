/**
 * Ondes gravitationnelles : le chirp — jumeau de Coupole (coupole/modules/anim/chirp.py).  Références communes :
 * tests/references/chirp_reference.json (noyau du bureau, outils/references_microlentille.py) et chirp_sage.json
 * (SageMath : loi du chirp intégrée symboliquement, valeurs publiées de GW150914 et GW170817).
 */
import { describe, expect, test } from 'vitest';
import * as C from '../../src/calc/chirp';
import REF from '../references/chirp_reference.json';
import SAGE from '../references/chirp_sage.json';

const proche = (a: number, b: number, rel = 1e-12, abs = 1e-300): void => {
  expect(Math.abs(a - b)).toBeLessThanOrEqual(Math.max(abs, rel * Math.abs(b)));
};
const G = SAGE as any;
const R = REF as any;

describe('chirp', () => {
  test('bureau : temps restant, amplitude, états, forme d’onde, pistes', () => {
    for (const c of R.cas) {
      const [mc, mt, d, f0] = c.cas;
      proche(C.tau_de_f(f0, mc), c.tau);
      proche(C.fdot(f0, mc), c.fdot);
      proche(C.amplitude(f0, mc, d), c.h);
      proche(C.separation_km(f0, mt), c.a);
      proche(C.f_isco(mt), c.isco);
      C.dans_la_bande(mc, mt).forEach((x, i) => proche(x, c.bande[i], 1e-11, 1e-12));
      [0.0, 0.3, 0.77, 1.0].forEach((x, i) => {
        const e = C.etat(mc, mt, d, f0, x) as any;
        for (const [k, v] of Object.entries(c.etats[i])) {
          if (typeof v === 'boolean') expect(e[k]).toBe(v);
          else proche(e[k], v as number, 1e-11, 1e-9);
        }
      });
      C.forme_onde(mc, mt, d, f0, 50).forEach(([t, h], i) => {
        proche(t, c.onde[i][0], 1e-11, 1e-12);
        proche(h, c.onde[i][1], 1e-9, 1e-30);
      });
      C.piste(mc, mt, 10.0, 20).forEach(([t, f], i) => {
        proche(t, c.piste[i][0], 1e-12);
        proche(f, c.piste[i][1], 1e-12);
      });
    }
    for (const [m1, m2, mc] of R.mc) proche(C.masse_chirp(m1, m2), mc);
    for (const [f1, f2, mc, n] of R.cycles) proche(C.cycles(f1, f2, mc), n, 1e-12);
    for (const [t, mc, p] of R.phase) proche(C.phase(t, mc), p);
  });

  test('SageMath : loi, événements publiés', () => {
    expect(G.symbolique.exposant_f).toBe('-3/8');
    expect(G.symbolique.exposant_h).toBe('-1/4');
    proche(C.T_SOLEIL, G.t_soleil, 1e-14);
    for (const c of G.cas) {
      proche(C.tau_de_f(c.f, c.mc), c.tau, 1e-12);
      proche(C.f_de_tau(c.tau, c.mc), c.f, 1e-12);
      proche(C.amplitude(c.f, c.mc, c.d), c.h, 1e-12);
      proche(C.phase(c.tau, c.mc), c.phase, 1e-12);
      C.dans_la_bande(c.mc, c.m_tot).forEach((x, i) => proche(x, c.bande[i], 1e-11, 1e-12));
    }
    const g = G.evenements.gw150914;
    const n = G.evenements.gw170817;
    proche(C.cycles(35, 150, C.EVENEMENTS.gw150914!.mc), g.cycles_35_150, 1e-11);
    expect(Math.abs(g.duree_35_150 - 0.2)).toBeLessThan(0.05);
    proche(C.tau_de_f(24, C.EVENEMENTS.gw170817!.mc), n.tau_24, 1e-12);
    proche(n.tau_24, 100, 0.01);
  });
});
