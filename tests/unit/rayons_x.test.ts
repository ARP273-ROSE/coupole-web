/**
 * Télescopes X : l'incidence rasante — jumeau de Coupole (coupole/modules/anim/rayons_x.py).  Références communes :
 * tests/references/rayons_x_reference.json (noyau du bureau, outils/references_rayons_x.py) et rayons_x_sage.json
 * (SageMath : indices contre le calculateur du CXRO, Fresnel, foyers de Wolter, XMM-Newton, Chandra, masque MURA).
 * Mesure aussi les durées.
 */
import { describe, expect, test } from 'vitest';
import * as X from '../../src/calc/rayons_x';
import REF from '../references/rayons_x_reference.json';
import SAGE from '../references/rayons_x_sage.json';

const proche = (a: number, b: number, rel = 1e-12, abs = 1e-13): void => {
  expect(Math.abs(a - b)).toBeLessThanOrEqual(Math.max(abs, rel * Math.abs(b)));
};
const G = SAGE as any;
const R = REF as any;

describe('indice et réflectivité', () => {
  test('facteurs de Henke, δ, β, θc : bureau', () => {
    for (const [rev, e, f1, f2, d, b, tc] of R.indices) {
      const [g1, g2] = X.facteurs(rev, e);
      proche(g1, f1, 1e-13);
      proche(g2, f2, 1e-13);
      const [dd, bb] = X.indice(rev, e);
      proche(dd, d, 1e-13);
      proche(bb, b, 1e-13);
      proche(X.angle_critique(rev, e), tc, 1e-13);
    }
    R.energies.forEach((e: number, i: number) => proche(X.energies(7)[i]!, e, 1e-14));
  });
  test('SageMath et calculateur du CXRO', () => {
    proche(X.HC_EV_M * 1e9, G.hc_ev_nm, 1e-15);
    for (const [rev, pts] of Object.entries(G.indices) as [string, any[]][]) {
      for (const p of pts) {
        const [d, b] = X.indice(rev, p.E);
        proche(d, p.delta, 1e-12);
        proche(b, p.beta, 1e-12);
      }
    }
    for (const p of G.reflectivites) {
      const r = X.reflectivite(p.rev, p.E, (p.deg * Math.PI) / 180);
      proche(r, p.R, 0, 1e-10);
      expect(Math.abs(r - p.cxro)).toBeLessThan(1e-4);
    }
    for (const [rev, pts] of Object.entries(G.angles_critiques_arcmin) as [string, [number, number][]][]) {
      for (const [e, tc] of pts) proche(X.angle_critique(rev, e) / X.ARCMIN, tc, 1e-12);
    }
  });
  test('réflectivité : bureau', () => {
    for (const [rev, e, a, r] of R.reflectivites) proche(X.reflectivite(rev, e, a * X.ARCMIN), r, 1e-10, 1e-14);
  });
});

describe('optique de Wolter', () => {
  test('coquilles, tracés et surfaces : bureau', () => {
    for (const tel of X.ORDRE_TELESCOPES) {
      const cs = X.coquilles(tel);
      expect(cs.length).toBe(R.coquilles[tel].length);
      cs.forEach((c, i) => {
        for (const k of ['r0', 'alpha', 'q', 'zv', 'zp', 'zc', 'a', 'b2', 'r_entree'] as const) proche(c[k], R.coquilles[tel][i][k], 1e-9, 1e-12);
      });
      const an = X.anneaux(tel);
      expect(an.length).toBe(R.anneaux[tel].length);
      an.forEach((a, i) => a.forEach((v, j) => proche(v, R.anneaux[tel][i][j], 1e-9)));
      proche(X.surface_geometrique(tel), R.geometriques[tel], 1e-10);
    }
    proche(X.jeu_xmm(), R.jeu_xmm, 1e-8);
    for (const [tel, rev, e, a] of R.surfaces) proche(X.surface_efficace(tel, rev, e), a, 1e-10, 1e-12);
    X.courbe_surface('xmm', 'au').forEach(([e, a], i) => {
      proche(e, R.courbe_xmm[i][0], 1e-14);
      proche(a, R.courbe_xmm[i][1], 1e-10);
    });
    X.cones_sortie('chandra').forEach(([h, b], i) => {
      proche(h, R.cones[i][0], 1e-9);
      proche(b, R.cones[i][1], 1e-9);
    });
    for (const [tel, i, f, t] of R.traces) {
      const c = X.coquilles(tel)[i]!;
      const u = X.tracer(c, c.r0 + f * (c.r_entree - c.r0))!;
      for (const k of ['z1', 'r1', 'z2', 'r2', 'a1', 'a2', 'sortie'] as const) proche(u[k], t[k], 1e-9, 1e-12);
      expect(u.dans_miroir).toBe(t.dans_miroir);
    }
    const c10 = X.coquilles('xmm')[10]!;
    [7500.0, 7650.0, 7800.0].forEach((z, i) => {
      proche(X.r_paraboloide(c10, z), R.profils[i][0], 1e-10);
      proche(X.r_hyperboloide(c10, z - 300.0), R.profils[i][1], 1e-10);
    });
  });
  test('SageMath, ESA et guide de Chandra', () => {
    for (const c of G.traces) {
      const [r0, F, L, r] = c.cas;
      const q = X.coquille(r0, F, L);
      const t = X.tracer(q, r)!;
      proche(q.r_entree, c.re, 1e-12);
      for (const k of ['z2', 'r2', 'a1', 'a2', 'sortie'] as const) proche(t[k], c[k], 1e-9);
    }
    const x = G.xmm;
    proche(X.jeu_xmm(), x.jeu_mm, 1e-9);
    const a = X.angles_coquilles('xmm');
    expect(a.length).toBe(58);
    proche(a[0]!, x.alpha_arcmin[0], 1e-10);
    proche(a[57]!, x.alpha_arcmin[1], 1e-10);
    proche(X.surface_geometrique('xmm'), x.surface_geometrique, 1e-10);
    for (const [e, v, pub] of x.surfaces) {
      proche(X.surface_efficace('xmm', 'au', e), v, 1e-10);
      expect(v / pub).toBeGreaterThan(1.0);
      expect(v / pub).toBeLessThan(1.25);
    }
    const c = G.chandra;
    proche(X.surface_geometrique('chandra'), c.surface_geometrique, 1e-10);
    for (const [e, v] of c.surfaces) proche(X.surface_efficace('chandra', 'ir', e), v, 1e-10);
    X.angles_coquilles('chandra').forEach((v, i) => proche(v, c.alpha_arcmin[i], 1e-10));
  });
});

describe('masque codé', () => {
  test('motif MURA, corrélation, scènes, bruit et reconstruction : bureau et SageMath', () => {
    const M = X.motif_mura();
    expect(M).toEqual(R.masque.M);
    expect(X.decodage(M)).toEqual(R.masque.G);
    expect(M.reduce((s, v) => s + v, 0)).toBe(G.masque.ouverts);
    proche(X.resolution_arcmin(), G.masque.resolution_arcmin, 1e-12);
    const sc = G.masque.scene;
    const d = X.ombre(sc.sources, sc.fond);
    expect(d).toEqual(sc.D);
    expect(X.correler(d)).toEqual(sc.correlation);
    for (const [cle, dec, coups, src] of R.masque.scenes) expect(X.scene(cle, dec, coups)).toEqual(src);
    for (const m of R.masque.mesures) {
      const [cle, dec, coups] = m.cas;
      const src = X.scene(cle, dec, coups);
      const att = X.ombre(src, 0.5 * coups);
      att.forEach((v, i) => proche(v, m.attendu[i], 1e-14));
      const b = X.bruiter(att, 80 + 7 * Math.round(coups) + dec);
      b.forEach((v, i) => proche(v, m.bruite[i], 1e-12));
      X.reconstruire(b).forEach((v, i) => proche(v, m.reconstruit[i], 1e-10, 1e-9));
    }
    expect(X.mod(-27, 53)).toBe(26);
    expect(X.distance_cyclique(1, 52)).toBe(2);
  });
});

describe('durées', () => {
  test('chaque calcul en moins de 100 ms', () => {
    for (const [nom, f] of [
      ['coquilles', () => X.coquilles('xmm')],
      ['courbe or', () => X.courbe_surface('xmm', 'au')],
      ['courbe iridium', () => X.courbe_surface('chandra', 'ir')],
      ['surface', () => X.surface_efficace('xmm', 'ir', 4321.0)],
      ['réflectivité', () => { for (let k = 0; k < 2000; k++) X.reflectivite('au', 100 + k, 0.01); }],
      ['masque', () => X.reconstruire(X.bruiter(X.ombre(X.scene('trois', 5, 9999), 5000), 7))],
    ] as [string, () => void][]) {
      const t0 = performance.now();
      f();
      expect(performance.now() - t0, nom).toBeLessThan(100);
    }
  });
});
