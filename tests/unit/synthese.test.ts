/**
 * Synthèse d'ouverture : jumeau de Coupole (coupole/modules/anim/synthese.py).  Références communes :
 * tests/references/synthese_reference.json (noyau du bureau, outils/references_synthese.py) et synthese_sage.json
 * (SageMath : (u, v) par la géométrie, ellipse, nombres du cours, dirty beam par somme de Fourier directe, Briggs,
 * franges).
 */
import { describe, expect, test } from 'vitest';
import * as S from '../../src/calc/synthese';
import { FWHM_AIRY } from '../../src/calc/diffraction';
import REF from '../references/synthese_reference.json';
import SAGE from '../references/synthese_sage.json';

const N = S.N_GRILLE;
const C = N >> 1;
const px = (a: S.Image, y: number, x: number): number => a[(C + y) * N + C + x]!;

describe('géométrie et nombres du cours (SageMath)', () => {
  test('(u, v) et hauteur', () => {
    expect(SAGE.u_identique && SAGE.v_identique && SAGE.sin_h_identique && SAGE.ellipse_identique).toBe(true);
    for (const c of SAGE.uv) {
      const [X, Y, Z] = S.xyz(c.e, c.n, c.lat);
      const [u, v] = S.uv(X, Y, Z, c.h, c.dec);
      expect(S.kilo_lambda(u, c.lam)).toBeCloseTo(c.u, 9);
      expect(S.kilo_lambda(v, c.lam)).toBeCloseTo(c.v, 9);
      expect(S.sin_hauteur(c.lat, c.dec, c.h)).toBeCloseTo(c.sin_h, 12);
    }
  });
  test('bases, résolution, lobe primaire, Y', () => {
    for (const [n, b] of Object.entries(SAGE.bases)) expect(S.n_bases(Number(n))).toBe(b);
    expect(S.kilo_lambda(1.0, 106.5)).toBeCloseTo(SAGE.u_1km_106, 12);
    const [bmin, bmax] = S.longueurs(S.reseau('trois'));
    expect(bmin).toBeCloseTo(SAGE.trois_bmin_bmax[0]!, 14);
    expect(bmax).toBeCloseTo(SAGE.trois_bmin_bmax[1]!, 14);
    expect(S.resolution_sec(bmax, 100.0)).toBeCloseTo(SAGE.trois_res_100mm_sec, 10);
    expect(FWHM_AIRY).toBeCloseTo(SAGE.fwhm_airy, 12);
    expect(S.champ_primaire_sec(25.0, 100.0)).toBeCloseTo(SAGE.primaire_25m_100mm_sec, 9);
    for (const [cfg, v] of Object.entries(SAGE.y)) {
      const [a, b] = S.longueurs(S.reseau(cfg));
      expect(a).toBeCloseTo(v.bmin, 12);
      expect(b).toBeCloseTo(v.bmax, 12);
    }
    expect(S.resolution_sec(12742.0, 1.3) * 1e6).toBeCloseTo(SAGE.vlbi_1300um_terre_microsec, 9);
  });
  test('dirty beam = somme de Fourier directe', () => {
    const f = SAGE.faisceau;
    for (const [cle, h0, h1] of [['instantane', 0.0, 0.0], ['huit_heures', -4.0, 4.0]] as [string, number, number][]) {
      const e = S.echantillons(S.reseau('trois'), 45.0, 45.0, h0, h1, 100.0);
      const [Cg, hors] = S.couverture(e, 100.0);
      expect(hors).toBe(0);
      const B = S.faisceau(S.poids(Cg, 'naturelle'));
      const att = (f as unknown as Record<string, number[]>)[cle]!;
      f.pixels.forEach(([y, x], i) => expect(px(B, y!, x!)).toBeCloseTo(att[i]!, 12));
    }
  });
  test('pondération robuste de Briggs', () => {
    const Cg = Float64Array.from(SAGE.briggs.n);
    for (const [R, cle] of [[0.0, 'R0'], [-2.0, 'Rm2'], [2.0, 'Rp2']] as [number, string][]) {
      const W = S.poids(Cg, 'robuste', R);
      const att = (SAGE.briggs as unknown as Record<string, number[]>)[cle]!;
      att.forEach((v, i) => expect(W[i]! / v).toBeCloseTo(1, 12));
    }
  });
  test('franges d’une composante', () => {
    for (const fr of SAGE.franges) {
      expect(S.periode_franges(fr.champ, fr.fu, fr.fv)).toBeCloseTo(fr.periode, 12);
      expect(S.orientation_franges(fr.fu, fr.fv)).toBeCloseTo(fr.orientation, 12);
    }
  });
});

describe('mêmes nombres que Coupole', () => {
  test('réseaux et instants', () => {
    for (const [k, ant] of Object.entries(REF.reseaux)) {
      const a = S.reseau(k);
      expect(a.length).toBe(ant.length);
      a.forEach(([e, n], i) => {
        expect(e).toBeCloseTo(ant[i]![0]!, 14);
        expect(n).toBeCloseTo(ant[i]![1]!, 14);
      });
    }
    expect(S.instants(-4.0, 4.0)).toEqual(REF.instants);
  });
  test('modèles de ciel', () => {
    for (const [k, m] of Object.entries(REF.modeles)) {
      const img = S.modele(k);
      let s = 0,
        mx = 0;
      for (const v of img) {
        s += v;
        mx = Math.max(mx, v);
      }
      expect(s).toBeCloseTo(m.somme, 12);
      expect(mx).toBeCloseTo(m.max, 12);
      const pix = [[0, 0], [0, 5], [3, -7], [10, 10], [-20, 13], [40, -33], [12, -12], [-63, 1]];
      pix.forEach(([y, x], i) => expect(px(img, y!, x!)).toBeCloseTo(m.pixels[i]!, 13));
    }
  });
  test.each(REF.cas.map((c, i) => [i, c] as const))('cas %i : couverture, faisceau, image sale, CLEAN', (_i, r) => {
    const [res, lat, dec, h0, h1, lam, champ, pond, rob, mod, prim, dia, nit] = r.cas as [string, number, number, number, number, number, number, string, number, string, boolean, number, number];
    const ant = S.reseau(res);
    const e = S.echantillons(ant, lat, dec, h0, h1, lam);
    e.U.forEach((u, i) => {
      expect(u[0]!).toBeCloseTo(r.u0[i]!, 9);
      expect(e.V[i]![0]!).toBeCloseTo(r.v0[i]!, 9);
    });
    expect(S.n_mesures(e)).toBe(r.n_mesures);
    const [Cg, hors] = S.couverture(e, champ);
    expect(hors).toBe(r.hors);
    let sc = 0,
      cases = 0;
    for (const v of Cg) {
      sc += v;
      if (v > 0) cases++;
    }
    expect(sc).toBe(r.somme_c);
    expect(cases).toBe(r.cases);
    const W = S.poids(Cg, pond, rob);
    const B = S.faisceau(W);
    const [, borne, second, fwhm] = S.lobe_principal(B);
    expect(borne).toBe(r.borne);
    expect(second).toBeCloseTo(r.second, 9);
    expect(fwhm).toBeCloseTo(r.fwhm, 12);
    const [bmin, bmax] = S.longueurs(ant);
    expect(bmin).toBeGreaterThan(0);
    expect(S.fraction_couverte(Cg, (bmax * 1000.0) / lam / S.pas_uv(champ))).toBeCloseTo(r.couvert, 12);
    const img = S.modele(mod);
    const pb = prim ? S.lobe_primaire(N, champ, dia, lam) : null;
    const vu = pb ? img.map((v, k) => v * pb[k]!) : img;
    const D = S.image_sale(W, S.tf(vu));
    const pix = [[0, 0], [0, 5], [3, -7], [10, 10], [-20, 13], [40, -33], [12, -12], [-63, 1]];
    pix.forEach(([y, x], i) => {
      expect(px(B, y!, x!)).toBeCloseTo(r.B[i]!, 10);
      expect(px(D, y!, x!)).toBeCloseTo(r.D[i]!, 10);
    });
    if (r.clean) {
      const [comp, R, k] = S.clean(D, B, 0.1, nit);
      expect(k).toBe(r.clean.k);
      let f = 0,
        m = 0;
      for (const v of comp) f += v;
      for (const v of R) m = Math.max(m, Math.abs(v));
      expect(f).toBeCloseTo(r.clean.flux, 8);
      expect(m).toBeCloseTo(r.clean.residu_max, 8);
    }
  });
  test('optique de Fourier', () => {
    for (const f of REF.fourier) {
      const V = S.tf(S.modele(f.modele));
      const m = S.masque_fourier(N, f.mode, f.rayon);
      expect(S.energie_gardee(V, m)).toBeCloseTo(f.energie, 12);
      const rec = S.reconstruire(V, m);
      const pix = [[0, 0], [0, 5], [3, -7], [10, 10], [-20, 13], [40, -33], [12, -12], [-63, 1]];
      pix.forEach(([y, x], i) => expect(px(rec, y!, x!)).toBeCloseTo(f.pixels[i]!, 13));
    }
    // décomposition unique : tout garder rend l'image ; centre + extérieur = image
    const img = S.modele('nebuleuse');
    const V = S.tf(img);
    const tout = S.reconstruire(V, S.masque_fourier(N, 'tout', 8));
    const a = S.reconstruire(V, S.masque_fourier(N, 'centre', 8));
    const b = S.reconstruire(V, S.masque_fourier(N, 'exterieur', 8));
    for (let k = 0; k < img.length; k += 97) {
      expect(tout[k]!).toBeCloseTo(img[k]!, 14);
      expect(a[k]! + b[k]!).toBeCloseTo(img[k]!, 14);
    }
  });
});
