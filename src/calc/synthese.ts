/**
 * Synthèse d'ouverture : imagerie par interférométrie radio — jumeau de `coupole/modules/anim/synthese.py` de Coupole
 * (mêmes formules, mêmes nombres).  Chaque couple d'antennes mesure une composante de Fourier V(u, v) du ciel, à la
 * fréquence (u, v) = base projetée sur le plan du ciel, en longueurs d'onde (Thompson, Moran et Swenson,
 * « Interferometry and Synthesis in Radio Astronomy », 3ᵉ éd., Springer, 2017) :
 *   X = −sin φ · N,  Y = E,  Z = cos φ · N ;
 *   u = sin H · X + cos H · Y ;  v = −sin δ cos H · X + sin δ sin H · Y + cos δ · Z.
 * Mesures placées sur une grille N_GRILLE × N_GRILLE (case la plus proche), pondérées (naturelle, uniforme, robuste de
 * Briggs), transformées par FFT : « dirty beam », « dirty image », CLEAN de Högbom.  Second montage : l'optique de
 * Fourier (masque du plan, franges d'une composante).
 * Les images sont des Float64Array de n × n valeurs, ligne par ligne (ligne = y ou v, colonne = x ou u, centre n/2).
 */
import { airy, FWHM_AIRY, SEC_PAR_RAD } from './diffraction';
import { degrees, pmod, radians } from '../noyau/py';

export const N_GRILLE = 128;
export const PAS_H = 0.1;
export const VITESSE_H = 1.5;
export const PAUSE_FIN = 1.5;

export const RESEAUX = ['deux', 'trois', 'ligne', 'anneau', 'aleatoire', 'y_d', 'y_c', 'y_b', 'y_a'] as const;
/** Y « façon VLA » : plus grande distance entre antennes (NRAO) ; bras à 120°, 9 antennes en r = R (k/9)^1,5. */
export const Y_BMAX: Readonly<Record<string, number>> = { y_d: 1.03, y_c: 3.4, y_b: 11.1, y_a: 36.4 };
export const Y_PUISSANCE = 1.5;
export const Y_PAR_BRAS = 9;
export const LIGNE = [0.0, 0.1, 0.25, 0.45, 0.7, 1.0, 1.4, 1.9];
export const ANNEAU: [number, number] = [8, 1.0];
export const ALEATOIRE: [number, number, number] = [12, 1.0, 2026];
export const D_ANTENNE = 25.0;

export const MODELES = ['point', 'couple', 'disque', 'gaussienne', 'radiogalaxie', 'nebuleuse'] as const;
export const PONDERATIONS = ['naturelle', 'uniforme', 'robuste'] as const;
export const MASQUES = ['tout', 'centre', 'exterieur'] as const;

export type Image = Float64Array;
export type Antenne = [number, number];

/** Générateur de Park et Miller (16807 x mod 2³¹ − 1) : mêmes tirages qu'en Python. */
export class Aleatoire {
  static M = 2_147_483_647;
  x: number;
  constructor(graine: number) {
    this.x = graine % Aleatoire.M || 1;
  }
  suivant(): number {
    this.x = (16807 * this.x) % Aleatoire.M;
    return this.x / Aleatoire.M;
  }
}

// ------------------------------------------------------------------ réseaux d'antennes
export function reseau(cle: string): Antenne[] {
  if (cle === 'deux') return [[1.0, 0.0], [0.0, 0.0]];
  if (cle === 'trois') return [[1.0, 0.0], [0.0, 0.0], [0.0, 0.5]];
  if (cle === 'ligne') {
    const m = (LIGNE[0]! + LIGNE[LIGNE.length - 1]!) / 2.0;
    return LIGNE.map((x) => [x - m, 0.0] as Antenne);
  }
  if (cle === 'anneau') {
    const [n, r] = ANNEAU;
    const out: Antenne[] = [];
    for (let k = 0; k < n; k++) out.push([r * Math.sin((2.0 * Math.PI * k) / n), r * Math.cos((2.0 * Math.PI * k) / n)]);
    return out;
  }
  if (cle === 'aleatoire') {
    const [n, r, graine] = ALEATOIRE;
    const g = new Aleatoire(graine);
    const out: Antenne[] = [];
    for (let k = 0; k < n; k++) {
      const rr = r * Math.sqrt(g.suivant());
      const t = 2.0 * Math.PI * g.suivant();
      out.push([rr * Math.cos(t), rr * Math.sin(t)]);
    }
    return out;
  }
  if (cle in Y_BMAX) {
    const R = Y_BMAX[cle]! / Math.sqrt(3.0);
    const out: Antenne[] = [];
    for (const az of [0.0, 120.0, 240.0]) {
      const a = radians(az);
      for (let k = 1; k <= Y_PAR_BRAS; k++) {
        const r = R * (k / Y_PAR_BRAS) ** Y_PUISSANCE;
        out.push([r * Math.sin(a), r * Math.cos(a)]);
      }
    }
    return out;
  }
  throw new Error(`réseau inconnu : ${cle}`);
}

export function n_bases(n: number): number {
  return (n * (n - 1)) / 2;
}

export function bases(antennes: readonly Antenne[]): Antenne[] {
  const out: Antenne[] = [];
  for (let i = 0; i < antennes.length; i++)
    for (let j = i + 1; j < antennes.length; j++) out.push([antennes[j]![0] - antennes[i]![0], antennes[j]![1] - antennes[i]![1]]);
  return out;
}

export function longueurs(antennes: readonly Antenne[]): [number, number] {
  const ls = bases(antennes).map(([e, n]) => Math.hypot(e, n));
  return ls.length ? [Math.min(...ls), Math.max(...ls)] : [0.0, 0.0];
}

export function xyz(e: number, n: number, lat: number): [number, number, number] {
  const p = radians(lat);
  return [-Math.sin(p) * n, e, Math.cos(p) * n];
}

export function uv(X: number, Y: number, Z: number, h: number, dec: number): [number, number] {
  const H = radians(15.0 * h);
  const d = radians(dec);
  const sh = Math.sin(H),
    ch = Math.cos(H),
    sd = Math.sin(d),
    cd = Math.cos(d);
  return [sh * X + ch * Y, -sd * ch * X + sd * sh * Y + cd * Z];
}

export function sin_hauteur(lat: number, dec: number, h: number): number {
  const p = radians(lat),
    d = radians(dec),
    H = radians(15.0 * h);
  return Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(H);
}

export function instants(h0: number, h1: number): number[] {
  if (h1 <= h0) return [h0];
  const n = Math.max(1, Math.ceil((h1 - h0) / PAS_H - 1e-9));
  const out: number[] = [];
  for (let k = 0; k <= n; k++) out.push(h0 + ((h1 - h0) * k) / n);
  return out;
}

export function kilo_lambda(km: number, lam_mm: number): number {
  return (km * 1000.0) / lam_mm;
}

export interface Echantillons {
  /** u, v en kλ : [base][instant] */
  U: number[][];
  V: number[][];
  /** mesures valides (source levée, H ≤ h_fin) : par instant (identiques pour toutes les bases) */
  ok: boolean[];
  ts: number[];
}

export function echantillons(antennes: readonly Antenne[], lat: number, dec: number, h0: number, h1: number, lam_mm: number, h_fin: number | null = null): Echantillons {
  const ts = instants(h0, h1);
  const bs = bases(antennes);
  const p = radians(lat),
    d = radians(dec);
  const sd = Math.sin(d),
    cd = Math.cos(d);
  const sh = ts.map((t) => Math.sin(radians(15.0 * t)));
  const ch = ts.map((t) => Math.cos(radians(15.0 * t)));
  const U: number[][] = [];
  const V: number[][] = [];
  for (const [e, n] of bs) {
    const X = -Math.sin(p) * n,
      Y = e,
      Z = Math.cos(p) * n;
    const u: number[] = [],
      v: number[] = [];
    for (let k = 0; k < ts.length; k++) {
      u.push(((sh[k]! * X + ch[k]! * Y) * 1000.0) / lam_mm);
      v.push(((-sd * ch[k]! * X + sd * sh[k]! * Y + cd * Z) * 1000.0) / lam_mm);
    }
    U.push(u);
    V.push(v);
  }
  const ok = ts.map((t) => sin_hauteur(lat, dec, t) > 0.0 && (h_fin === null || t <= h_fin + 1e-9));
  return { U, V, ok, ts };
}

export function n_mesures(e: Echantillons): number {
  return e.U.length * e.ok.filter((x) => x).length;
}

// ------------------------------------------------------------------ grille (u, v)
export function pas_uv(champ_sec: number): number {
  return 1.0 / (champ_sec / SEC_PAR_RAD) / 1000.0;
}

export function case_(x: number): number {
  return Math.floor(x + 0.5);
}

export function couverture(e: Echantillons, champ_sec: number, n = N_GRILLE): [Image, number] {
  const du = pas_uv(champ_sec);
  const c = n >> 1;
  const C = new Float64Array(n * n);
  let hors = 0;
  for (let i = 0; i < e.U.length; i++) {
    for (let k = 0; k < e.ok.length; k++) {
      if (!e.ok[k]) continue;
      const q = case_(e.U[i]![k]! / du),
        p = case_(e.V[i]![k]! / du);
      if (Math.abs(q) < c && Math.abs(p) < c) {
        C[(c + p) * n + c + q] += 1.0;
        C[(c - p) * n + c - q] += 1.0;
      } else hors += 2;
    }
  }
  return [C, hors];
}

function somme(a: Image): number {
  let s = 0.0;
  for (let i = 0; i < a.length; i++) s += a[i]!;
  return s;
}

export function poids(C: Image, mode: string, robuste = 0.0): Image {
  const W = new Float64Array(C.length);
  if (mode === 'uniforme') {
    for (let i = 0; i < C.length; i++) W[i] = C[i]! > 0 ? 1.0 : 0.0;
    return W;
  }
  if (mode === 'robuste') {
    const s1 = somme(C);
    if (s1 <= 0.0) return Float64Array.from(C);
    let s2 = 0.0;
    for (let i = 0; i < C.length; i++) s2 += C[i]! * C[i]!;
    const f2 = (5.0 * 10.0 ** -robuste) ** 2 / (s2 / s1);
    for (let i = 0; i < C.length; i++) W[i] = C[i]! / (1.0 + C[i]! * f2);
    return W;
  }
  return Float64Array.from(C);
}

export function fraction_couverte(C: Image, rayon_cases: number, n = N_GRILLE): number {
  const c = n >> 1;
  const r = Math.min(rayon_cases, c - 1);
  let tot = 0,
    occ = 0;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const d2 = (i - c) ** 2 + (j - c) ** 2;
      if (d2 <= r * r) {
        tot++;
        if (C[i * n + j]! > 0) occ++;
      }
    }
  return tot ? occ / tot : 0.0;
}

// ------------------------------------------------------------------ transformées de Fourier (centre en n/2)
/** FFT complexe en place (n puissance de 2), sens −1 (directe) ou +1 (inverse, sans division). */
function fft1(re: Float64Array, im: Float64Array, sens: number): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]!;
      re[i] = re[j]!;
      re[j] = t;
      t = im[i]!;
      im[i] = im[j]!;
      im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (sens * 2.0 * Math.PI) / len;
    const wr = Math.cos(a),
      wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1.0,
        ci = 0.0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k]!,
          ui = im[i + k]!;
        const xr = re[i + k + len / 2]!,
          xi = im[i + k + len / 2]!;
        const vr = xr * cr - xi * ci,
          vi = xr * ci + xi * cr;
        re[i + k] = ur + vr;
        im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr;
        im[i + k + len / 2] = ui - vi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}

/** Échange des quadrants (fftshift = ifftshift pour n pair). */
function decaler(a: Float64Array, n: number): Float64Array {
  const out = new Float64Array(n * n);
  const h = n >> 1;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) out[((i + h) % n) * n + ((j + h) % n)] = a[i * n + j]!;
  return out;
}

function fft2(re0: Float64Array, im0: Float64Array, n: number, sens: number): [Float64Array, Float64Array] {
  const re = decaler(re0, n),
    im = decaler(im0, n);
  const lr = new Float64Array(n),
    li = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      lr[j] = re[i * n + j]!;
      li[j] = im[i * n + j]!;
    }
    fft1(lr, li, sens);
    for (let j = 0; j < n; j++) {
      re[i * n + j] = lr[j]!;
      im[i * n + j] = li[j]!;
    }
  }
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      lr[i] = re[i * n + j]!;
      li[i] = im[i * n + j]!;
    }
    fft1(lr, li, sens);
    for (let i = 0; i < n; i++) {
      re[i * n + j] = lr[i]!;
      im[i * n + j] = li[i]!;
    }
  }
  return [decaler(re, n), decaler(im, n)];
}

/** Spectre complexe [partie réelle, partie imaginaire]. */
export type Spectre = [Float64Array, Float64Array];

export function tf(img: Image, n = N_GRILLE): Spectre {
  return fft2(img, new Float64Array(n * n), n, -1);
}

/** Somme inverse (partie réelle) Σ V e^(+2iπ(px + qy)/n), sans division par n². */
export function tf_inverse(V: Spectre, n = N_GRILLE): Image {
  return fft2(V[0], V[1], n, +1)[0];
}

/** Somme inverse complexe [réelle, imaginaire] (sans division par n²) : la partie imaginaire mesure l'écart à la
 * symétrie hermitienne (optique de Fourier à bricoler, `bricolage.ts`). */
export function tf_inverse_complexe(V: Spectre, n = N_GRILLE): Spectre {
  return fft2(V[0], V[1], n, +1);
}

function reel(a: Image): Spectre {
  return [a, new Float64Array(a.length)];
}

export function faisceau(W: Image, n = N_GRILLE): Image {
  const s = somme(W);
  if (!(s > 0)) return new Float64Array(n * n);
  const B = tf_inverse(reel(W), n);
  for (let i = 0; i < B.length; i++) B[i] = B[i]! / s;
  return B;
}

export function image_sale(W: Image, Vm: Spectre, n = N_GRILLE): Image {
  const s = somme(W);
  if (!(s > 0)) return new Float64Array(n * n);
  const re = new Float64Array(n * n),
    im = new Float64Array(n * n);
  for (let i = 0; i < re.length; i++) {
    re[i] = W[i]! * Vm[0][i]!;
    im[i] = W[i]! * Vm[1][i]!;
  }
  const D = tf_inverse([re, im], n);
  for (let i = 0; i < D.length; i++) D[i] = D[i]! / s;
  return D;
}

/** Pixels de `admis` reliés au centre (4-voisinage) ; `pas` : pas permis (de a vers b) ou tous. */
function region(n: number, admis: (k: number) => boolean, pas: ((a: number, b: number) => boolean) | null): Uint8Array {
  const c = n >> 1;
  const m = new Uint8Array(n * n);
  const pile = [c * n + c];
  m[c * n + c] = 1;
  while (pile.length) {
    const k = pile.pop()!;
    const i = Math.floor(k / n),
      j = k % n;
    const vois: number[] = [];
    if (i + 1 < n) vois.push(k + n);
    if (i > 0) vois.push(k - n);
    if (j + 1 < n) vois.push(k + 1);
    if (j > 0) vois.push(k - 1);
    for (const v of vois) {
      if (m[v] || !admis(v)) continue;
      if (pas && !pas(k, v)) continue;
      m[v] = 1;
      pile.push(v);
    }
  }
  return m;
}

function touche_bord(m: Uint8Array, n: number): boolean {
  for (let k = 0; k < n; k++) if (m[k] || m[(n - 1) * n + k] || m[k * n] || m[k * n + n - 1]) return true;
  return false;
}

/** Lobe principal : [masque, borné, lobe secondaire le plus fort (fraction du pic), largeur à mi-hauteur (pixels)]. */
export function lobe_principal(B: Image, n = N_GRILLE): [Uint8Array, boolean, number, number] {
  const c = n >> 1;
  const pic = B[c * n + c]!;
  if (pic <= 0.0) return [new Uint8Array(n * n), true, 0.0, 0.0];
  const moitie = region(n, (k) => B[k]! >= 0.5 * pic, null);
  const borne = !touche_bord(moitie, n);
  const eps = 1e-9 * pic;
  const colline = region(n, (k) => B[k]! > 0.0, (a, b) => B[b]! <= B[a]! + eps);
  let second = -Infinity,
    aire = 0;
  for (let k = 0; k < n * n; k++) {
    if (!colline[k] && B[k]! > second) second = B[k]!;
    if (moitie[k]) aire++;
  }
  second = Number.isFinite(second) ? second / pic : 0.0;
  return [colline, borne, Math.max(0.0, second), 2.0 * Math.sqrt(aire / Math.PI)];
}

/** CLEAN de Högbom : [composantes, résidu, itérations]. */
export function clean(D: Image, B: Image, gain = 0.1, niter = 100, seuil = 0.0, n = N_GRILLE): [Image, Image, number] {
  const c = n >> 1;
  const R = Float64Array.from(D);
  const comp = new Float64Array(n * n);
  let pic0 = 0.0;
  for (let k = 0; k < R.length; k++) pic0 = Math.max(pic0, Math.abs(R[k]!));
  for (let it = 0; it < niter; it++) {
    let idx = 0,
      m = -1.0;
    for (let k = 0; k < R.length; k++) {
      const a = Math.abs(R[k]!);
      if (a > m) {
        m = a;
        idx = k;
      }
    }
    const i = Math.floor(idx / n),
      j = idx % n;
    const val = R[idx]!;
    if (Math.abs(val) <= seuil * pic0 || val === 0.0) return [comp, R, it];
    comp[idx] = comp[idx]! + gain * val;
    const g = gain * val;
    const di = i - c,
      dj = j - c;
    for (let a = 0; a < n; a++) {
      const sa = (((a - di) % n) + n) % n;
      for (let b = 0; b < n; b++) {
        const sb = (((b - dj) % n) + n) % n;
        R[a * n + b] = R[a * n + b]! - g * B[sa * n + sb]!;
      }
    }
  }
  return [comp, R, niter > 0 ? niter : 0];
}

export function gaussienne_centree(n: number, fwhm_px: number): Image {
  const c = n >> 1;
  const s = Math.max(fwhm_px, 1e-6) / (2.0 * Math.sqrt(2.0 * Math.log(2.0)));
  const out = new Float64Array(n * n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) out[i * n + j] = Math.exp(-((i - c) ** 2 + (j - c) ** 2) / (2.0 * s * s));
  return out;
}

export function convoluer(img: Image, noyau: Image, n = N_GRILLE): Image {
  const [ar, ai] = tf(img, n);
  const [br, bi] = tf(noyau, n);
  const re = new Float64Array(n * n),
    im = new Float64Array(n * n);
  for (let k = 0; k < re.length; k++) {
    re[k] = ar[k]! * br[k]! - ai[k]! * bi[k]!;
    im[k] = ar[k]! * bi[k]! + ai[k]! * br[k]!;
  }
  const out = tf_inverse([re, im], n);
  for (let k = 0; k < out.length; k++) out[k] = out[k]! / (n * n);
  return out;
}

// ------------------------------------------------------------------ modèles de ciel (synthétiques, 1 Jy au total)
function ajouter_gauss(img: Image, n: number, x0: number, y0: number, sx: number, sy: number, angle_deg: number, flux: number): void {
  const c = n >> 1;
  const a = radians(angle_deg);
  const ca = Math.cos(a),
    sa = Math.sin(a);
  const g = new Float64Array(n * n);
  let s = 0.0;
  for (let i = 0; i < n; i++) {
    const y = (i - c) / n - y0;
    for (let j = 0; j < n; j++) {
      const x = (j - c) / n - x0;
      const xr = x * ca + y * sa,
        yr = -x * sa + y * ca;
      const v = Math.exp(-((xr * xr) / (2.0 * sx * sx) + (yr * yr) / (2.0 * sy * sy)));
      g[i * n + j] = v;
      s += v;
    }
  }
  if (s > 0) for (let k = 0; k < g.length; k++) img[k] = img[k]! + g[k]! * (flux / s);
}

function normaliser(img: Image): void {
  const s = somme(img);
  for (let k = 0; k < img.length; k++) img[k] = img[k]! / s;
}

export function modele(cle: string, n = N_GRILLE): Image {
  const c = n >> 1;
  const img = new Float64Array(n * n);
  if (cle === 'point') img[(c + 12) * n + c - 12] = 1.0;
  else if (cle === 'couple') {
    img[(c + 6) * n + c - 16] = 0.6;
    img[(c - 10) * n + c + 14] = 0.4;
  } else if (cle === 'disque') {
    const r = 0.15 * n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) img[i * n + j] = (i - c) ** 2 + (j - c) ** 2 <= r * r ? 1.0 : 0.0;
    normaliser(img);
  } else if (cle === 'gaussienne') ajouter_gauss(img, n, 0.0, 0.0, 0.07, 0.07, 0.0, 1.0);
  else if (cle === 'radiogalaxie') {
    const a = 20.0;
    const ca = Math.cos(radians(a)),
      sa = Math.sin(radians(a));
    img[c * n + c] = img[c * n + c]! + 0.08;
    for (const [s, fj] of [[1.0, 0.1], [-1.0, 0.06]] as [number, number][]) {
      for (let m = 1; m <= 16; m++) {
        const d = s * (0.03 + 0.015 * m);
        ajouter_gauss(img, n, d * ca, d * sa, 0.006, 0.006, 0.0, fj / 16.0);
      }
      ajouter_gauss(img, n, s * 0.29 * ca, s * 0.29 * sa, 0.045, 0.028, a, s > 0 ? 0.32 : 0.28);
      ajouter_gauss(img, n, s * 0.35 * ca, s * 0.35 * sa, 0.009, 0.009, 0.0, s > 0 ? 0.1 : 0.06);
    }
    normaliser(img);
  } else if (cle === 'nebuleuse') {
    ajouter_gauss(img, n, 0.03, -0.02, 0.17, 0.12, 30.0, 0.35);
    const arc = new Float64Array(n * n);
    let s = 0.0;
    for (let i = 0; i < n; i++) {
      const y = (i - c) / n - 0.02;
      for (let j = 0; j < n; j++) {
        const x = (j - c) / n - 0.0;
        const r = Math.sqrt(x * x + y * y);
        const th = Math.atan2(y, x);
        const v = (Math.exp(-((r - 0.24) ** 2) / (2.0 * 0.014 ** 2)) * (1.0 + Math.cos(th - 2.2))) / 2.0;
        arc[i * n + j] = v;
        s += v;
      }
    }
    for (let k = 0; k < img.length; k++) img[k] = img[k]! + arc[k]! * (0.25 / s);
    const g = new Aleatoire(1977);
    for (let k = 0; k < 14; k++) {
      const rr = 0.3 * Math.sqrt(g.suivant());
      const t = 2.0 * Math.PI * g.suivant();
      const sg = 0.008 + 0.025 * g.suivant();
      ajouter_gauss(img, n, rr * Math.cos(t), rr * Math.sin(t), sg, sg, 0.0, (0.4 / 14.0) * (0.4 + 1.2 * g.suivant()));
    }
    normaliser(img);
  } else throw new Error(`modèle inconnu : ${cle}`);
  return img;
}

export function lobe_primaire(n: number, champ_sec: number, d_m: number, lam_mm: number): Image {
  const c = n >> 1;
  const pix = champ_sec / n / SEC_PAR_RAD;
  const lam = lam_mm * 1e-3;
  const cache = new Map<number, number>();
  const out = new Float64Array(n * n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const q = (i - c) ** 2 + (j - c) ** 2;
      let v = cache.get(q);
      if (v === undefined) {
        v = airy((Math.PI * d_m * Math.sqrt(q) * pix) / lam);
        cache.set(q, v);
      }
      out[i * n + j] = v;
    }
  return out;
}

// ------------------------------------------------------------------ grandeurs affichées
export function resolution_sec(bmax_km: number, lam_mm: number): number {
  return bmax_km > 0 ? ((lam_mm * 1e-3) / (bmax_km * 1e3)) * SEC_PAR_RAD : Infinity;
}

export function champ_primaire_sec(d_m: number, lam_mm: number): number {
  return ((FWHM_AIRY * lam_mm * 1e-3) / d_m) * SEC_PAR_RAD;
}

export function heures_levee(lat: number, dec: number, h0: number, h1: number): number {
  const ts = instants(h0, h1);
  return ts.filter((t) => sin_hauteur(lat, dec, t) > 0.0).length / ts.length;
}

// ------------------------------------------------------------------ optique de Fourier
export function masque_fourier(n: number, mode: string, rayon: number): Image {
  const c = n >> 1;
  const out = new Float64Array(n * n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const d2 = (i - c) ** 2 + (j - c) ** 2;
      out[i * n + j] = mode === 'centre' ? (d2 <= rayon * rayon ? 1 : 0) : mode === 'exterieur' ? (d2 > rayon * rayon ? 1 : 0) : 1;
    }
  return out;
}

export function reconstruire(V: Spectre, masque: Image, n = N_GRILLE): Image {
  const re = new Float64Array(n * n),
    im = new Float64Array(n * n);
  for (let k = 0; k < re.length; k++) {
    re[k] = V[0][k]! * masque[k]!;
    im[k] = V[1][k]! * masque[k]!;
  }
  const out = tf_inverse([re, im], n);
  for (let k = 0; k < out.length; k++) out[k] = out[k]! / (n * n);
  return out;
}

export function energie_gardee(V: Spectre, masque: Image): number {
  let tot = 0.0,
    g = 0.0;
  for (let k = 0; k < masque.length; k++) {
    const a = V[0][k]! ** 2 + V[1][k]! ** 2;
    tot += a;
    g += a * masque[k]! * masque[k]!;
  }
  return tot > 0 ? g / tot : 0.0;
}

export function franges(n: number, fu: number, fv: number): Image {
  const c = n >> 1;
  const out = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) out[i * n + j] = Math.cos((2.0 * Math.PI * (fu * (j - c) + fv * (i - c))) / n);
  return out;
}

export function periode_franges(champ_sec: number, fu: number, fv: number): number {
  const f = Math.hypot(fu, fv);
  return f > 0 ? champ_sec / f : Infinity;
}

export function orientation_franges(fu: number, fv: number): number {
  if (fu === 0 && fv === 0) return 0.0;
  return pmod(degrees(Math.atan2(fv, fu)) + 90.0, 180.0);
}
