/**
 * Les aberrations optiques de Seidel (jumeau de `coupole/modules/anim/seidel.py` de Coupole : mêmes formules, mêmes
 * constantes ; sources dans ce fichier-là et dans le NOTICE).
 *
 * Front d'onde du troisième ordre (Wyant et Creath 1992, éq. 33, tableau II), en λ, x méridien :
 *   W = W₀₄₀ ρ⁴ + W₁₃₁ H ρ³ cos θ + W₂₂₂ H² ρ² cos² θ + W₂₂₀ H² ρ² + W₃₁₁ H³ ρ cos θ (+ W₀₂₀ ρ²).
 * Rayons ε = −2 ∇W en λ/D (éq. 29) ; σ² par les polynômes de Zernike (tableaux III-VI) ; Strehl ≈ exp(−(2πσ)²)
 * (éq. 67) ; meilleur foyer −(W₀₄₀ + W₂₂₂ H²/2 + W₂₂₀ H²).  Tache de diffraction : FFT de `pupille.ts`.
 * Combinaisons de miroirs : Schroeder (2000), Korsch (1972), JDox (JWST).
 */
import * as P from './pupille';
import * as T from './trains_miroirs';

export type Terme = 'w040' | 'w131' | 'w222' | 'w220' | 'w311';
export const TERMES: readonly Terme[] = ['w040', 'w131', 'w222', 'w220', 'w311'];
export const PUISSANCE_RHO: Record<Terme, number> = { w040: 4, w131: 3, w222: 2, w220: 2, w311: 1 };
export const PUISSANCE_H: Record<Terme, number> = { w040: 0, w131: 1, w222: 2, w220: 2, w311: 3 };
export const N_REF = 8.0;
export const LAMBDA_NM = 550.0;
export const COEF_MAX = 2.0;
export const DEFOCUS_MAX = 6.0;

export const R_CASES = 64;
export const M_GRILLE = 2 * R_CASES + 4;
export const N_FFT = P.N;
export const CASES_PAR_LD = N_FFT / (2.0 * R_CASES);
export const DEMI = 80;
export const DEMI_LD = DEMI / CASES_PAR_LD;
export const GRAD_MAX = 30.0;

export type Combinaison = 'newton' | 'cassegrain' | 'rc' | 'tma';
export const COMBINAISONS: readonly Combinaison[] = ['newton', 'cassegrain', 'rc', 'tma'];
export const CORRIGEES: Record<Combinaison, readonly Terme[]> = {
  newton: ['w040'], cassegrain: ['w040'], rc: ['w040', 'w131'], tma: ['w040', 'w131', 'w222', 'w220'],
};
export const VISEES: readonly Terme[] = ['w040', 'w131', 'w222', 'w220'];
export const ILLUSTRATION = 1.0;
export const CHAMP_COMA = 10.0;

export type Coefs = Record<Terme, number>;
export interface Effectifs { a: number; c: number; s: number; k: number; t: number }
export interface Zernike { Z0: number; Z1: number; Z3: number; Z4: number; Z6: number; Z8: number }

export function effectifs(w: Coefs, h: number, n: number): Effectifs {
  const e = N_REF / n;
  return { a: w.w040 * e ** 4, c: w.w131 * h * e ** 3, s: w.w222 * h * h * e * e, k: w.w220 * h * h * e * e, t: w.w311 * h ** 3 * e };
}

export function front(co: Effectifs, d: number, x: number, y: number): number {
  const r2 = x * x + y * y;
  return co.a * r2 * r2 + co.c * r2 * x + co.s * x * x + (co.k + d) * r2 + co.t * x;
}

export function gradient(co: Effectifs, d: number, x: number, y: number): [number, number] {
  const r2 = x * x + y * y;
  const kd = co.k + d;
  const gx = 4.0 * co.a * r2 * x + co.c * (r2 + 2.0 * x * x) + 2.0 * co.s * x + 2.0 * kd * x + co.t;
  const gy = 4.0 * co.a * r2 * y + 2.0 * co.c * x * y + 2.0 * kd * y;
  return [gx, gy];
}

export function rayon(co: Effectifs, d: number, x: number, y: number): [number, number] {
  const [gx, gy] = gradient(co, d, x, y);
  return [-2.0 * gx, -2.0 * gy];
}

export function zernike(co: Effectifs, d: number): Zernike {
  const { a, c, s, k, t } = co;
  return {
    Z0: a / 3.0 + s / 4.0 + (k + d) / 2.0, Z1: (2.0 * c) / 3.0 + t, Z3: a / 2.0 + s / 4.0 + (k + d) / 2.0,
    Z4: s / 2.0, Z6: c / 3.0, Z8: a / 6.0,
  };
}

export function variance(co: Effectifs, d: number, basculement = false): number {
  const z = zernike(co, d);
  let v = z.Z8 ** 2 / 5.0 + z.Z3 ** 2 / 3.0 + z.Z4 ** 2 / 6.0 + z.Z6 ** 2 / 8.0;
  if (basculement) v += z.Z1 ** 2 / 4.0;
  return v;
}

export function sigma(co: Effectifs, d: number, basculement = false): number {
  return Math.sqrt(Math.max(0.0, variance(co, d, basculement)));
}

export function meilleur_foyer(co: Effectifs): number {
  return -(co.a + co.s / 2.0 + co.k);
}

export function marechal(s: number): number {
  return Math.exp(-((2.0 * Math.PI * s) ** 2));
}

// ------------------------------------------------------------ tache géométrique
const GL: readonly (readonly [number, number])[] = [
  [0.0694318442029737, 0.1739274225687269], [0.3300094782075719, 0.3260725774312731],
  [0.6699905217924281, 0.3260725774312731], [0.9305681557970263, 0.1739274225687269],
];
export const N_THETA_QUAD = 16;

export function moments_tache(co: Effectifs, d: number): { cx: number; cy: number; rms: number } {
  let mx = 0, my = 0, m2 = 0;
  for (const [u, wu] of GL) {
    const r = Math.sqrt(u);
    for (let j = 0; j < N_THETA_QUAD; j++) {
      const th = (2.0 * Math.PI * j) / N_THETA_QUAD;
      const [ex, ey] = rayon(co, d, r * Math.cos(th), r * Math.sin(th));
      const q = wu / N_THETA_QUAD;
      mx += q * ex;
      my += q * ey;
      m2 += q * (ex * ex + ey * ey);
    }
  }
  return { cx: mx, cy: my, rms: Math.sqrt(Math.max(0.0, m2 - mx * mx - my * my)) };
}

export function grille_rayons(n_anneaux = 16, n_az = 48): [Float64Array, Float64Array] {
  const n = 1 + n_anneaux * n_az;
  const xs = new Float64Array(n), ys = new Float64Array(n);
  let o = 1;
  for (let i = 1; i <= n_anneaux; i++) {
    const r = Math.sqrt(i / n_anneaux);
    for (let j = 0; j < n_az; j++) {
      const th = (2.0 * Math.PI * j) / n_az;
      xs[o] = r * Math.cos(th);
      ys[o] = r * Math.sin(th);
      o++;
    }
  }
  return [xs, ys];
}

export interface Tache { ex: Float64Array; ey: Float64Array; largeur_x: number; largeur_y: number; rayon_max: number; grad_max: number }

export function tache(co: Effectifs, d: number, n_anneaux = 16, n_az = 48): Tache {
  const [x, y] = grille_rayons(n_anneaux, n_az);
  const ex = new Float64Array(x.length), ey = new Float64Array(x.length);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, rm = 0;
  for (let i = 0; i < x.length; i++) {
    const [a, b] = rayon(co, d, x[i]!, y[i]!);
    ex[i] = a;
    ey[i] = b;
    x0 = Math.min(x0, a);
    x1 = Math.max(x1, a);
    y0 = Math.min(y0, b);
    y1 = Math.max(y1, b);
    rm = Math.max(rm, Math.hypot(a, b));
  }
  return { ex, ey, largeur_x: x1 - x0, largeur_y: y1 - y0, rayon_max: rm, grad_max: 0.5 * rm };
}

// ------------------------------------------------------------ tache de diffraction
export interface GrillePupille { X: Float64Array; Y: Float64Array; t: Float64Array; somme: number }
let PUPILLE: GrillePupille | null = null;

export function pupille(): GrillePupille {
  if (!PUPILLE) {
    const m = M_GRILLE;
    const X = new Float64Array(m * m), Y = new Float64Array(m * m), t = new Float64Array(m * m);
    let somme = 0;
    for (let i = 0; i < m; i++) {
      const y = (i - m / 2 + 0.5) / R_CASES;
      for (let j = 0; j < m; j++) {
        const x = (j - m / 2 + 0.5) / R_CASES;
        const o = i * m + j;
        X[o] = x;
        Y[o] = y;
        t[o] = P.couverture((1.0 - Math.hypot(x, y)) * R_CASES * P.PAS);
        somme += t[o]!;
      }
    }
    PUPILLE = { X, Y, t, somme };
  }
  return PUPILLE;
}

export function fft_possible(co: Effectifs, d: number): boolean {
  return tache(co, d, 8, 32).grad_max <= GRAD_MAX;
}

/** Tache image (2 DEMI × 2 DEMI cases, ligne = y vers le haut), rapportée au pic sans aberration. */
export function psf(co: Effectifs, d: number): Float64Array {
  const { X, Y, t, somme } = pupille();
  const re = new Float64Array(t.length), im = new Float64Array(t.length);
  for (let o = 0; o < t.length; o++) {
    if (t[o] === 0) continue;
    const ph = -2.0 * Math.PI * front(co, d, X[o]!, Y[o]!);
    re[o] = t[o]! * Math.cos(ph);
    im[o] = t[o]! * Math.sin(ph);
  }
  const I = P.intensite_focale(re, im, M_GRILLE, DEMI, N_FFT);
  const k = 1.0 / (somme * somme);
  for (let o = 0; o < I.length; o++) I[o]! *= k;
  return I;
}

export function strehl_fft(image: Float64Array): number {
  let m = 0;
  for (let o = 0; o < image.length; o++) if (image[o]! > m) m = image[o]!;
  return m;
}

/** Strehl au centre de la tache recentrée (basculement des moindres carrés ôté), somme sur la pupille. */
export function strehl(co: Effectifs, d: number): number {
  const { X, Y, t, somme } = pupille();
  const z1 = zernike(co, d).Z1;
  let sr = 0, si = 0;
  for (let o = 0; o < t.length; o++) {
    if (t[o] === 0) continue;
    const ph = -2.0 * Math.PI * (front(co, d, X[o]!, Y[o]!) - z1 * X[o]!);
    sr += t[o]! * Math.cos(ph);
    si += t[o]! * Math.sin(ph);
  }
  return (sr * sr + si * si) / (somme * somme);
}

export function coupe_x(image: Float64Array): [number, number][] {
  const L = 2 * DEMI;
  let best = 0;
  for (let o = 1; o < image.length; o++) if (image[o]! > image[best]!) best = o;
  const i = Math.floor(best / L);
  const out: [number, number][] = [];
  for (let j = 0; j < L; j++) out.push([(j - DEMI) / CASES_PAR_LD, image[i * L + j]!]);
  return out;
}

// ------------------------------------------------------------ le champ
export function rayon_champ(w: Coefs, n: number, d: number, hx: number, hy: number, x: number, y: number): [number, number] {
  const h = Math.hypot(hx, hy);
  const co = effectifs(w, h, n);
  const [cp, sp] = h > 0 ? [hx / h, hy / h] : [1.0, 0.0];
  const xl = cp * x + sp * y, yl = -sp * x + cp * y;
  const [ex, ey] = rayon(co, d, xl, yl);
  return [cp * ex - sp * ey, sp * ex + cp * ey];
}

export function distorsion(w: Coefs, n: number, h: number): number {
  return -2.0 * effectifs(w, h, n).t;
}

export interface Surfaces { sagittale: number; tangentielle: number; petzval: number; meilleure: number }

export function surfaces_focales(w: Coefs, n: number, h: number): Surfaces {
  const co = effectifs(w, h, n);
  return { sagittale: -co.k, tangentielle: -(co.k + co.s), petzval: -(co.k - co.s / 2.0), meilleure: meilleur_foyer(co) };
}

export function illustration(comb: Combinaison): Coefs {
  const out = {} as Coefs;
  for (const k of TERMES) out[k] = VISEES.includes(k) && !CORRIGEES[comb].includes(k) ? ILLUSTRATION : 0.0;
  return out;
}

export function coma_sec(comb: Combinaison, champ_arcmin: number, n: number): number {
  return comb === 'newton' || comb === 'cassegrain' ? T.coma_parabole_sec(champ_arcmin, n) : 0.0;
}

export function ld_um(n: number, lam_nm = LAMBDA_NM): number {
  return (lam_nm * n) / 1000.0;
}
