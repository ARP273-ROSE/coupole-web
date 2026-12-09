/**
 * Optique de Fourier « à bricoler » (troisième montage de la synthèse d'ouverture) : jumeau de Coupole
 * (coupole/modules/anim/bricolage.py).  Références communes : tests/references/bricolage_reference.json (noyau du
 * bureau, outils/references_bricolage.py) et bricolage_sage.json (SageMath : petite grille exacte — Parseval,
 * symétrie hermitienne, aller-retour, règle du pinceau — et sommes de Fourier directes de la fente, de la double
 * fente, du réseau, du disque (Airy), de l'anneau (J₀) et de la sinusoïde).  Durées : moins de 100 ms par opération.
 */
import { describe, expect, test } from 'vitest';
import * as BR from '../../src/calc/bricolage';
import REF from '../references/bricolage_reference.json';
import SAGE from '../references/bricolage_sage.json';

const N = BR.N_BRICOLE;
const C = N >> 1;
const PIXELS: [number, number][] = [[0, 0], [0, 5], [3, -7], [10, 10], [-20, 13], [40, -33], [12, -12], [-63, 1], [100, -100], [-128, 127]];
const FREQ: [number, number][] = [[0, 0], [1, 0], [0, 3], [6, 2], [-13, 25], [32, 0], [40, -40], [-128, 0], [64, 64]];
const pixels = (a: BR.Image): number[] => PIXELS.map(([y, x]) => a[(C + y) * N + C + x]!);
const spectre = (V: BR.Spectre): [number, number][] =>
  FREQ.map(([u, v]) => {
    const k = ((C + v) % N) * N + ((C + u) % N);
    return [V[0][k]!, V[1][k]!];
  });
const somme = (a: BR.Image): number => a.reduce((s, v) => s + v, 0);
const somme2 = (a: BR.Image): number => a.reduce((s, v) => s + v * v, 0);
const module = (V: BR.Spectre, u: number, v = 0): number => {
  const k = ((C + v + N) % N) * N + ((C + u + N) % N);
  return Math.hypot(V[0][k]!, V[1][k]!);
};

function proche(a: number, b: number, rel: number, abs = 0): void {
  expect(Math.abs(a - b)).toBeLessThanOrEqual(Math.max(abs, rel * Math.abs(b)));
}

describe('formes toutes faites (références du bureau)', () => {
  test('pixels, sommes, spectre, ce que la théorie annonce', () => {
    for (const f of REF.formes) {
      const img = BR.forme(f.cle, N, f.a, f.p, f.angle);
      const msg = `${f.cle} ${f.a} ${f.p} ${f.angle}`;
      proche(somme(img), f.somme, 1e-12, 1e-9);
      proche(somme2(img), f.somme2, 1e-12, 1e-9);
      pixels(img).forEach((v, k) => proche(v, f.pixels[k]!, 1e-12, 1e-12));
      const V = BR.tf(img);
      spectre(V).forEach(([re, im], k) => {
        const tol = 1e-9 * Math.max(1, f.somme);
        expect(Math.abs(re - f.spectre[k]![0]!), msg).toBeLessThanOrEqual(tol);
        expect(Math.abs(im - f.spectre[k]![1]!), msg).toBeLessThanOrEqual(tol);
      });
      const att = BR.attendu(f.cle, N, f.a, f.p);
      if (f.attendu.length) {
        expect(att![0]).toBe(f.attendu[0]);
        proche(att![1], f.attendu[1] as number, 1e-14);
      } else expect(att).toBeNull();
    }
  });
});

describe('SageMath', () => {
  test('petite grille exacte : Parseval, symétrie hermitienne, aller-retour, pinceau', () => {
    const s = SAGE.petit;
    expect(s.parseval_exact && s.hermitien_exact && s.aller_retour_exact && s.pinceau_image_reelle && s.pinceau_modules).toBe(true);
    const n = s.n;
    const img = Float64Array.from(s.image.flat());
    const V = BR.tf(img, n);
    const [ei, ev] = BR.parseval(img, V, n);
    expect(ei).toBe(s.energie);
    proche(ev, s.energie, 1e-14);
    expect(BR.ecart_hermitien(V, n)).toBeLessThan(1e-15);
    const [I, im] = BR.tf_inverse(V, n);
    I.forEach((v, k) => proche(v, img[k]!, 0, 1e-12));
    expect(im).toBeLessThan(1e-14);
    const m = new Uint8Array(n * n);
    const cases: [number, number][] = [[5, 6], [1, 4], [0, 4], [4, 4], [0, 0]];
    for (const [i, j] of cases) m[i * n + j] = 1;
    BR.peindre_spectre(V, m, 7.0, n);
    for (const [i, j] of cases) {
      const [mi, mj] = BR.symetrique(i, j, n);
      proche(Math.hypot(V[0][i * n + j]!, V[1][i * n + j]!), 7.0, 1e-15);
      expect(V[0][mi * n + mj]).toBe(V[0][i * n + j]);
      expect(V[1][mi * n + mj]).toBe(mi * n + mj === i * n + j ? V[1][i * n + j] : -V[1][i * n + j]!);
    }
    expect(BR.tf_inverse(V, n)[1]).toBeLessThan(1e-14);
  });

  test('fente, double fente, réseau, disque, anneau, sinusoïde : sommes directes', () => {
    expect(BR.J0_ZERO).toBeCloseTo(SAGE.j0_zero, 13);
    expect(BR.V1).toBeCloseTo(SAGE.j1_zero, 13);
    const f = SAGE.fente;
    let img = BR.forme('fente', N, f.a, 40, 0);
    expect(somme(img)).toBe(f.energie);
    let V = BR.tf(img);
    for (const e of f.u) proche(module(V, e.f), e.module, 1e-9, 1e-9);
    for (const e of f.v) proche(module(V, 0, e.fv), e.module, 1e-9, 1e-9);
    proche(BR.attendu('fente', N, f.a, 40)![1], f.premier_zero, 1e-14);
    const d = SAGE.double_fente;
    img = BR.forme('double_fente', N, d.a, d.d, 0);
    expect(somme(img)).toBe(d.energie);
    V = BR.tf(img);
    for (const e of d.u) proche(module(V, e.f), e.module, 1e-9, 1e-8);
    const r = SAGE.reseau;
    img = BR.forme('reseau', N, r.a, r.p, 0);
    expect(somme(img)).toBe(r.energie);
    V = BR.tf(img);
    for (const e of r.u) proche(module(V, e.f), e.module, 0, 1e-8);
    let mx = 0;
    for (let k = 0; k < N * N; k++) mx = Math.max(mx, Math.hypot(V[0][k]!, V[1][k]!));
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) if (Math.hypot(V[0][i * N + j]!, V[1][i * N + j]!) > 1e-8 * mx) expect(i === C && (j - C) % r.pas_des_pics === 0).toBe(true);
    const dq = SAGE.disque;
    img = BR.forme('disque', N, dq.R, 40, 0);
    expect(somme(img)).toBe(dq.pixels);
    V = BR.tf(img);
    for (const e of dq.u) {
      proche(V[0][C * N + C + e.f]!, e.module, 0, 1e-8);
      proche(e.module, e.airy, 0, 0.01 * dq.pixels);
    }
    proche(BR.attendu('disque', N, dq.R, 40)![1], dq.premier_zero_airy_R, 1e-12);
    const an = SAGE.anneau;
    img = BR.forme('anneau', N, an.R, 40, 0);
    expect(somme(img)).toBe(an.pixels);
    V = BR.tf(img);
    for (const e of an.u) proche(V[0][C * N + C + e.f]!, e.module, 0, 1e-8);
    proche(BR.attendu('anneau', N, an.R, 40)![1], an.premier_zero_j0_rmoyen, 1e-12);
    proche(an.premier_zero, an.premier_zero_j0_rmoyen, 0.01);
    const si = SAGE.sinusoide;
    img = BR.forme('sinusoide', N, 10, si.p, 0);
    V = BR.tf(img);
    proche(module(V, 0), si.centre, 1e-14);
    proche(module(V, si.f_pic), si.pic, 1e-12);
    proche(module(V, -si.f_pic), si.pic, 1e-12);
    proche(BR.parseval(img, V)[0], si.energie, 1e-12);
  });
});

describe('pinceau et bricolage (références du bureau)', () => {
  test('empreintes, traits, symétrie hermitienne, une FFT par lecture', () => {
    expect(BR.tampons([[10, 10], [13, 14], [13.2, 14.1], [40, 14]], 3.0)).toEqual(REF.tampons);
    const b = new BR.Bricolage();
    b.poser(BR.forme('nebuleuse', N));
    for (const t of REF.traits) {
      const pts = t.points as [number, number][];
      const valeur = t.gomme ? 0.0 : b.valeur_pinceau(t.cible as BR.Cible);
      proche(valeur, t.valeur, 1e-12);
      expect(BR.cases_pinceau(N, pts, t.rayon).reduce((s, v) => s + v, 0)).toBe(t.cases);
      b.trait(t.cible as BR.Cible, pts, t.rayon, valeur);
      const I = b.image();
      const V = b.spectre();
      const tol = 1e-9 * Math.max(1, Math.sqrt(t.somme2));
      pixels(I).forEach((v, k) => proche(v, t.pixels[k]!, 0, tol));
      spectre(V).forEach(([re, im], k) => {
        proche(re, t.spectre[k]![0]!, 0, 1e-9 * t.valeur + 1e-6);
        proche(im, t.spectre[k]![1]!, 0, 1e-9 * t.valeur + 1e-6);
      });
      proche(somme2(I), t.somme2, 1e-10);
      expect(b.imag_max < 1e-12).toBe(t.imag_petite);
      expect(BR.ecart_hermitien(V)).toBeLessThan(1e-14);
    }
    // traits groupés : aucune FFT pendant le dessin, une à la lecture
    const k = b.n_fft;
    for (let i = 0; i < 50; i++) b.trait('spectre', [[140 + i, 120], [141 + i, 121]], 2, 1000);
    expect(b.n_fft).toBe(k);
    b.image();
    b.image();
    expect(b.n_fft).toBe(k + 1);
  });

  test('échange module/phase, niveaux de gris, place de l’image', () => {
    const A = BR.forme('radiogalaxie', N),
      B = BR.forme('jwst', N, 60);
    const [ab, ba] = BR.echange(BR.tf(A), BR.tf(B));
    pixels(ab).forEach((v, k) => proche(v, REF.echange.ab[k]!, 0, 1e-12));
    pixels(ba).forEach((v, k) => proche(v, REF.echange.ba[k]!, 0, 1e-12));
    proche(BR.correlation(ab, B), REF.echange.ab_b, 1e-10);
    proche(BR.correlation(ab, A), REF.echange.ab_a, 0, 1e-10);
    proche(BR.correlation(ba, A), REF.echange.ba_a, 1e-10);
    expect(BR.correlation(ab, B)).toBeGreaterThan(0.5);
    expect(BR.correlation(ba, A)).toBeGreaterThan(0.3);
    BR.niveaux_de_gris(REF.gris.rgba, 4).forEach((v, k) => proche(v, REF.gris.image[k]!, 1e-15, 1e-15));
    for (const [w, h, p] of REF.place) expect(BR.place_image(w as number, h as number, N)).toEqual(p);
  });

  test('durées : chaque opération en moins de 100 ms', () => {
    // meilleure de trois mesures : une machine partagée ralentit parfois un passage (premier appel compilé à la volée)
    const duree = (f: () => unknown): number => {
      let m = Infinity;
      for (let k = 0; k < 3; k++) {
        const t = performance.now();
        f();
        m = Math.min(m, performance.now() - t);
      }
      return m;
    };
    const b = new BR.Bricolage();
    const mesures: Record<string, number> = {};
    for (const cle of BR.FORMES) mesures['forme ' + cle] = duree(() => b.poser(BR.forme(cle, N, 60, 24, 15)));
    const img = BR.forme('disque', N, 20, 24, 0);
    // chaque mesure refait le calcul (le cache le rendrait gratuit) : poser + FFT, trait + FFT inverse
    mesures.fft = duree(() => { b.poser(img); return b.spectre(); });
    const A = b.valeur_pinceau('spectre');
    mesures.trait = duree(() => b.trait('spectre', [[140, 130], [200, 180]], 30, A));
    mesures.fft_inverse = duree(() => { b.trait('spectre', [[100, 100]], 2, A); return b.image(); });
    const V = b.spectre();
    mesures.echange = duree(() => BR.echange(V, V));
    for (const [k, v] of Object.entries(mesures)) expect(v, k).toBeLessThan(100);
  });
});
