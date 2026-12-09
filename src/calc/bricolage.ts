/**
 * Optique de Fourier « à bricoler » : on dessine dans une image ou dans le module de sa transformée de Fourier, et
 * l'autre se refait aussitôt — jumeau de `coupole/modules/anim/bricolage.py` de Coupole (mêmes formules, mêmes
 * nombres).  Troisième montage de l'animation « Synthèse d'ouverture ».
 *
 * Idée reprise d'un site cité en cours pour « jouer avec » la transformée de Fourier 2D (monman53, « 2D FFT »,
 * https://monman53.github.io/2dfft/) : seule l'idée est reprise, ni code ni image.
 *
 * Conventions (celles de `synthese.ts`) : grille n × n (n = N_BRICOLE), ligne i = y vers le haut, colonne j = x,
 * centre en (n/2, n/2) ; V = TF(I) = Σ I e^(−2iπ(fu x + fv y)/n), I = Σ V e^(+2iπ(...)/n) / n² ; Parseval :
 * Σ I² = Σ |V|² / n² ; image réelle ⇔ V(−f) = V(f)* : le symétrique de (i, j) est ((n − i) mod n, (n − j) mod n).
 * Pinceau : dans l'image, la plus forte valeur au début du trait (1 si ≤ 0), gomme 0 ; dans le spectre, le plus fort
 * module (n²/4 si vide) en gardant la phase (nulle là où le module l'est), et le symétrique V(−f) = V(f)* (cases
 * propres symétriques réelles).  Les traits sont posés tout de suite ; la FFT n'est refaite qu'à la lecture
 * (`image()`, `spectre()`), une fois par image affichée au plus.
 */
import * as P from './pupille';
import * as S from './synthese';
import { pmod, radians } from '../noyau/py';

export const N_BRICOLE = 256;
export const FORMES = ['point', 'fente', 'double_fente', 'reseau', 'disque', 'anneau', 'jwst', 'sinusoide', 'radiogalaxie', 'nebuleuse'] as const;
export const TAILLE: [number, number, number] = [1.0, 100.0, 10.0];
export const PERIODE: [number, number, number] = [2.0, 128.0, 40.0];
export const PINCEAU: [number, number, number] = [0.0, 30.0, 3.0];
export const LONGUEUR_FENTE = 0.25;
export const EPAISSEUR_ANNEAU = 2.0;
export const SEUIL_PHASE = 1e-9;
export const EPS = 1e-9;
export const J0_ZERO = 2.404_825_557_695_773;
export const V1 = 3.831_705_970_207_512;

export type Image = Float64Array;
export type Spectre = S.Spectre;
export type Cible = 'image' | 'spectre';

function bande(u: number, largeur: number): boolean {
  return u >= -largeur / 2.0 - EPS && u < largeur / 2.0 - EPS;
}

/** Image (n × n, 0 à 1) d'une forme toute faite (voir `bricolage.py`). */
export function forme(cle: string, n = N_BRICOLE, taille = TAILLE[2], periode = PERIODE[2], angle = 0.0): Image {
  const c = n >> 1;
  const img = new Float64Array(n * n);
  if (cle === 'jwst') return jwst(n, taille, angle);
  if (cle === 'radiogalaxie' || cle === 'nebuleuse') {
    const m = S.modele(cle, n);
    let mx = -Infinity;
    for (let k = 0; k < m.length; k++) mx = Math.max(mx, m[k]!);
    for (let k = 0; k < m.length; k++) img[k] = Math.sqrt(m[k]! / mx);
    return img;
  }
  if (cle === 'point') {
    img[c * n + c] = 1.0;
    return img;
  }
  if (!(FORMES as readonly string[]).includes(cle)) throw new Error(`forme inconnue : ${cle}`);
  const a = radians(angle);
  const ca = Math.cos(a),
    sa = Math.sin(a);
  const L = LONGUEUR_FENTE * n;
  const ri = Math.max(0.0, taille - EPAISSEUR_ANNEAU);
  for (let i = 0; i < n; i++) {
    const y = i - c;
    for (let j = 0; j < n; j++) {
      const x = j - c;
      const xr = x * ca + y * sa,
        yr = -x * sa + y * ca;
      let v = 0.0;
      if (cle === 'fente') v = bande(xr, taille) && bande(yr, L) ? 1 : 0;
      else if (cle === 'double_fente') v = (bande(xr - periode / 2.0, taille) || bande(xr + periode / 2.0, taille)) && bande(yr, L) ? 1 : 0;
      else if (cle === 'reseau') v = pmod(xr + EPS, periode) < taille - EPS ? 1 : 0;
      else if (cle === 'disque') v = x * x + y * y <= taille * taille + EPS ? 1 : 0;
      else if (cle === 'anneau') {
        const r2 = x * x + y * y;
        v = r2 <= taille * taille + EPS && r2 > ri * ri + EPS ? 1 : 0;
      } else if (cle === 'sinusoide') v = 0.5 + 0.5 * Math.cos((2.0 * Math.PI * xr) / periode);
      img[i * n + j] = v;
    }
  }
  return img;
}

function borne01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Pupille du JWST (géométrie de `pupille.ts`), diamètre circonscrit publié (6,64 m) = 2 × rayon pixels. */
export function jwst(n: number, rayon: number, angle = 0.0): Image {
  const pas = P.D_CIRCONSCRIT_PUBLIE / (2.0 * Math.max(rayon, 0.5));
  const c = n >> 1;
  const a = radians(angle);
  const ca = Math.cos(a),
    sa = Math.sin(a);
  const out = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    const y = i - c;
    for (let j = 0; j < n; j++) {
      const x = j - c;
      const X = (x * ca + y * sa) * pas,
        Y = (-x * sa + y * ca) * pas;
      let t = 0.0;
      for (const [cx, cy] of P.CENTRES) t += borne01(0.5 + P.dist_hexagone(X, Y, cx, cy) / pas);
      t = Math.min(t, 1.0);
      if (t > 0) {
        t *= 1.0 - borne01(0.5 + (P.D_SECONDAIRE / 2.0 - Math.hypot(X, Y)) / pas);
        for (const b of P.ANGLES_BRAS) t *= 1.0 - borne01(0.5 + (P.LARGEUR_BRAS / 2.0 - P.dist_bras(X, Y, 0.0, 0.0, b, P.R_BRAS)) / pas);
      }
      out[i * n + j] = t;
    }
  }
  return out;
}

/** [clé du texte, cycles par champ] de ce que la théorie annonce pour la forme, ou null. */
export function attendu(cle: string, n: number, taille: number, periode: number): [string, number] | null {
  if (cle === 'fente') return ['fente', n / taille];
  if (cle === 'double_fente') return ['double_fente', n / periode];
  if (cle === 'reseau' || cle === 'sinusoide') return [cle, n / periode];
  if (cle === 'disque') return ['disque', (V1 * n) / (2.0 * Math.PI * taille)];
  if (cle === 'anneau') return ['anneau', (J0_ZERO * n) / (2.0 * Math.PI * Math.max(taille - EPAISSEUR_ANNEAU / 2.0, 0.5))];
  return null;
}

// ------------------------------------------------------------------ transformées
export function tf(img: Image, n = N_BRICOLE): Spectre {
  return S.tf(img, n);
}

/** Image refaite (partie réelle, divisée par n²) et max |Im| relatif au max |Re|. */
export function tf_inverse(V: Spectre, n = N_BRICOLE): [Image, number] {
  const [re, im] = S.tf_inverse_complexe(V, n);
  const k = 1 / (n * n);
  let mr = 0,
    mi = 0;
  for (let q = 0; q < re.length; q++) {
    re[q] = re[q]! * k;
    mr = Math.max(mr, Math.abs(re[q]!));
    mi = Math.max(mi, Math.abs(im[q]! * k));
  }
  return [re, mr > 0 ? mi / mr : 0.0];
}

export function module_(V: Spectre): Image {
  const out = new Float64Array(V[0].length);
  for (let k = 0; k < out.length; k++) out[k] = Math.hypot(V[0][k]!, V[1][k]!);
  return out;
}

export function phase(V: Spectre): Image {
  const out = new Float64Array(V[0].length);
  for (let k = 0; k < out.length; k++) out[k] = Math.atan2(V[1][k]!, V[0][k]!);
  return out;
}

export function symetrique(i: number, j: number, n: number): [number, number] {
  return [(n - i) % n, (n - j) % n];
}

/** max |V(−f) − V(f)*| relatif au plus fort module. */
export function ecart_hermitien(V: Spectre, n = N_BRICOLE): number {
  let e = 0,
    m = 0;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const k = i * n + j;
      const [mi, mj] = symetrique(i, j, n);
      const q = mi * n + mj;
      e = Math.max(e, Math.hypot(V[0][q]! - V[0][k]!, V[1][q]! + V[1][k]!));
      m = Math.max(m, Math.hypot(V[0][k]!, V[1][k]!));
    }
  return m > 0 ? e / m : 0.0;
}

/** [Σ I², Σ |V|² / n²]. */
export function parseval(img: Image, V: Spectre, n = N_BRICOLE): [number, number] {
  let a = 0,
    b = 0;
  for (let k = 0; k < img.length; k++) {
    a += img[k]! * img[k]!;
    b += V[0][k]! * V[0][k]! + V[1][k]! * V[1][k]!;
  }
  return [a, b / (n * n)];
}

/** Les deux hybrides : module de A et phase de B, module de B et phase de A. */
export function echange(Va: Spectre, Vb: Spectre, n = N_BRICOLE): [Image, Image] {
  const s = SEUIL_PHASE * n * n;
  const hybride = (Vm: Spectre, Vp: Spectre): Image => {
    const re = new Float64Array(n * n),
      im = new Float64Array(n * n);
    for (let k = 0; k < re.length; k++) {
      const m = Math.hypot(Vm[0][k]!, Vm[1][k]!);
      const a = Math.hypot(Vp[0][k]!, Vp[1][k]!);
      if (a > s) {
        re[k] = m * (Vp[0][k]! / a);
        im[k] = m * (Vp[1][k]! / a);
      } else re[k] = m;
    }
    const out = S.tf_inverse([re, im], n);
    const k = 1 / (n * n);
    for (let q = 0; q < out.length; q++) out[q] = out[q]! * k;
    return out;
  };
  return [hybride(Va, Vb), hybride(Vb, Va)];
}

/** Corrélation de Pearson (0 si l'une des images est uniforme). */
export function correlation(a: Image, b: Image): number {
  const n = a.length;
  let ma = 0,
    mb = 0;
  for (let k = 0; k < n; k++) {
    ma += a[k]!;
    mb += b[k]!;
  }
  ma /= n;
  mb /= n;
  let sab = 0,
    saa = 0,
    sbb = 0;
  for (let k = 0; k < n; k++) {
    const da = a[k]! - ma,
      db = b[k]! - mb;
    sab += da * db;
    saa += da * da;
    sbb += db * db;
  }
  const s = Math.sqrt(saa * sbb);
  return s > 0 ? sab / s : 0.0;
}

// ------------------------------------------------------------------ pinceau
/** Centres des empreintes le long d'un trait (points en cases : [colonne, ligne] continues). */
export function tampons(points: readonly (readonly [number, number])[], rayon: number): [number, number][] {
  if (!points.length) return [];
  const pas = Math.max(0.5, rayon / 2.0);
  const out: [number, number][] = [[points[0]![0], points[0]![1]]];
  for (let q = 1; q < points.length; q++) {
    const [u0, v0] = points[q - 1]!,
      [u1, v1] = points[q]!;
    const d = Math.hypot(u1 - u0, v1 - v0);
    const k = Math.max(1, Math.ceil(d / pas - EPS));
    for (let t = 1; t <= k; t++) out.push([u0 + ((u1 - u0) * t) / k, v0 + ((v1 - v0) * t) / k]);
  }
  return out;
}

/** Masque des cases touchées (1) : à moins de `rayon` d'une empreinte, plus la case la plus proche. */
export function cases_pinceau(n: number, points: readonly (readonly [number, number])[], rayon: number): Uint8Array {
  const m = new Uint8Array(n * n);
  const r2 = rayon * rayon + EPS;
  for (const [u, v] of tampons(points, rayon)) {
    const j0 = Math.max(0, Math.floor(u - rayon)),
      j1 = Math.min(n - 1, Math.ceil(u + rayon));
    const i0 = Math.max(0, Math.floor(v - rayon)),
      i1 = Math.min(n - 1, Math.ceil(v + rayon));
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) if ((j - u) ** 2 + (i - v) ** 2 <= r2) m[i * n + j] = 1;
    const jn = Math.floor(u + 0.5),
      inn = Math.floor(v + 0.5);
    if (jn >= 0 && jn < n && inn >= 0 && inn < n) m[inn * n + jn] = 1;
  }
  return m;
}

/** Pose `module` (0 : gomme) aux cases du masque en gardant leur phase, et au symétrique (V(−f) = V(f)*). */
export function peindre_spectre(V: Spectre, masque: Uint8Array, module: number, n = N_BRICOLE): void {
  const [re, im] = V;
  const seuil = SEUIL_PHASE * n * n;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const k = i * n + j;
      if (!masque[k]) continue;
      const [mi, mj] = symetrique(i, j, n);
      const q = mi * n + mj;
      let nr = 0,
        ni = 0;
      if (module > 0) {
        const zr = re[k]!,
          zi = im[k]!;
        if (q === k) nr = zr < 0 ? -module : module;
        else {
          const a = Math.hypot(zr, zi);
          if (a > seuil) {
            nr = zr * (module / a);
            ni = zi * (module / a);
          } else nr = module;
        }
      }
      re[k] = nr;
      im[k] = ni;
      re[q] = nr;
      im[q] = q === k ? ni : -ni;
    }
}

/** Une image et son spectre, l'une ou l'autre à jour (voir `bricolage.py`). */
let VERSIONS = 0;

export class Bricolage {
  readonly n: number;
  private I: Image;
  private V: Spectre;
  private image_ok = true;
  private spectre_ok = true;
  imag_max = 0.0;
  n_fft = 0;
  version = ++VERSIONS;

  constructor(n = N_BRICOLE) {
    this.n = n;
    this.I = new Float64Array(n * n);
    this.V = [new Float64Array(n * n), new Float64Array(n * n)];
  }

  poser(img: Image): void {
    this.I = Float64Array.from(img);
    this.image_ok = true;
    this.spectre_ok = false;
    this.imag_max = 0.0;
    this.version = ++VERSIONS;
  }

  zero(): void {
    this.I = new Float64Array(this.n * this.n);
    this.V = [new Float64Array(this.n * this.n), new Float64Array(this.n * this.n)];
    this.image_ok = this.spectre_ok = true;
    this.imag_max = 0.0;
    this.version = ++VERSIONS;
  }

  image(): Image {
    if (!this.image_ok) {
      const [I, im] = tf_inverse(this.V, this.n);
      this.I = I;
      this.imag_max = im;
      this.image_ok = true;
      this.n_fft++;
    }
    return this.I;
  }

  spectre(): Spectre {
    if (!this.spectre_ok) {
      this.V = tf(this.I, this.n);
      this.spectre_ok = true;
      this.n_fft++;
    }
    return this.V;
  }

  valeur_pinceau(cible: Cible): number {
    if (cible === 'image') {
      const I = this.image();
      let m = -Infinity;
      for (let k = 0; k < I.length; k++) m = Math.max(m, I[k]!);
      return m > 0 ? m : 1.0;
    }
    const V = this.spectre();
    let m = 0;
    for (let k = 0; k < V[0].length; k++) m = Math.max(m, Math.hypot(V[0][k]!, V[1][k]!));
    return m > 0 ? m : (this.n * this.n) / 4.0;
  }

  trait(cible: Cible, points: readonly (readonly [number, number])[], rayon: number, valeur: number): void {
    const m = cases_pinceau(this.n, points, rayon);
    if (!m.includes(1)) return;
    if (cible === 'image') {
      this.image();
      for (let k = 0; k < m.length; k++) if (m[k]) this.I[k] = valeur;
      this.spectre_ok = false;
      this.imag_max = 0.0;
    } else {
      this.spectre();
      peindre_spectre(this.V, m, valeur, this.n);
      this.image_ok = false;
    }
    this.version = ++VERSIONS;
  }
}

// ------------------------------------------------------------------ image chargée
/** Image n × n (0 à 1, ligne 0 en bas) tirée de pixels RGBA (n × n × 4, ligne 0 en haut) : luminance Rec. 601. */
export function niveaux_de_gris(rgba: ArrayLike<number>, n = N_BRICOLE): Image {
  const out = new Float64Array(n * n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const o = 4 * (i * n + j);
      out[(n - 1 - i) * n + j] = ((0.299 * rgba[o]! + 0.587 * rgba[o + 1]! + 0.114 * rgba[o + 2]!) * (rgba[o + 3]! / 255.0)) / 255.0;
    }
  return out;
}

/** Rectangle [x, y, l, h] où poser une image l × h dans le carré n × n, proportions gardées, centrée. */
export function place_image(largeur: number, hauteur: number, n = N_BRICOLE): [number, number, number, number] {
  const k = n / Math.max(largeur, hauteur, 1);
  const lw = Math.max(1, Math.floor(largeur * k + 0.5)),
    lh = Math.max(1, Math.floor(hauteur * k + 0.5));
  return [Math.floor((n - lw) / 2), Math.floor((n - lh) / 2), lw, lh];
}
