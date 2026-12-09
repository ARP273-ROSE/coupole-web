/**
 * Optique de Fourier d'une pupille quelconque : pupilles du JWST (18 segments hexagonaux, secondaire et ses trois
 * bras), de Hubble et d'un disque plein ; tache image (PSF) par transformée de Fourier rapide, rapport de Strehl ;
 * écran de phase de Kolmogorov.  Jumeau de `coupole/modules/anim/pupille.py` de Coupole (mêmes formules, mêmes
 * constantes, mêmes tirages au hasard ; sources des valeurs dans ce fichier et dans le NOTICE).
 *
 * La FFT est écrite ici (radix 2, tables de rotation précalculées) et « élaguée » : seules les M lignes non nulles de
 * la pupille, puis les 2·demi colonnes utiles de l'image, sont transformées.
 */

export const SEC_PAR_RAD = 648_000.0 / Math.PI;
export const N = 512;
export const M = 136;
export const PAS = 0.05;
export const DEMI = 64;

// ------------------------------------------------------------------ JWST (McElwain et al. 2023 ; JDox ; NASA ; Rigby et al. 2023)
export const SEGMENT_PLATS = 1.32;
export const INTERSTICE = 0.007;
export const PAS_SEGMENTS = SEGMENT_PLATS + INTERSTICE;
export const D_CIRCONSCRIT_PUBLIE = 6.64;
export const D_EQUIVALENT_PUBLIE = 5.7;
export const AIRE_NON_OBSTRUEE = 25.4;
export const AIRE_POLIE = 26.3;
export const D_SECONDAIRE = 0.738;
export const ANGLES_BRAS = [90.0, 240.0, -60.0] as const;
export const LAMBDA_MIN = 0.6;
export const LAMBDA_MAX = 28.0;
export const LAMBDA_STREHL = 2.0;
export const DDM_LIMITE = 150.0;
export const R_BRAS = 3.5;
/** Largeur des bras : non publiée, déduite des 26,3 − 25,4 m² qu'ils cachent (voir pupille.py et jwst_verif.sage). */
export const LARGEUR_BRAS = 0.125;

// ------------------------------------------------------------------ Hubble (diffraction.ts ; Tiny Tim)
export const D_HUBBLE = 2.4;
export const EPS_HUBBLE = 0.33;
export const BRAS_HUBBLE = 0.022;
export const PATINS_HUBBLE: readonly (readonly [number, number])[] = [[0.887, 0.0], [-0.464, 0.757], [-0.461, -0.763]];
export const R_PATIN_HUBBLE = 0.071;

const rad = (d: number): number => (d * Math.PI) / 180.0;
export const NORMALES: readonly (readonly [number, number])[] = [90.0, 30.0, 150.0].map((a) => [Math.cos(rad(a)), Math.sin(rad(a))] as const);

export function centres_segments(): [number, number][] {
  const p = PAS_SEGMENTS;
  const out: [number, number][] = [];
  for (let k = 0; k < 6; k++) {
    const a = rad(90.0 - 60.0 * k);
    out.push([p * Math.cos(a), p * Math.sin(a)]);
  }
  for (let k = 0; k < 12; k++) {
    const a = rad(90.0 - 30.0 * k);
    const r = k % 2 === 0 ? 2.0 * p : Math.sqrt(3.0) * p;
    out.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return out;
}

export const CENTRES = centres_segments();
export const N_SEGMENTS = CENTRES.length;

export function couverture(s: number): number {
  const v = 0.5 + s / PAS;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Abscisse (m) du centre de la case j (ou ordonnée de la ligne i). */
export function coord(j: number, m = M): number {
  return (j - m / 2) * PAS;
}

export function dist_hexagone(x: number, y: number, cx: number, cy: number, plats = SEGMENT_PLATS): number {
  const u = x - cx,
    v = y - cy;
  let mx = 0;
  for (const [nx, ny] of NORMALES) mx = Math.max(mx, Math.abs(nx * u + ny * v));
  return plats / 2.0 - mx;
}

export function dist_bras(x: number, y: number, x0: number, y0: number, angle_deg: number, longueur: number): number {
  const ux = Math.cos(rad(angle_deg)),
    uy = Math.sin(rad(angle_deg));
  let t = (x - x0) * ux + (y - y0) * uy;
  t = t < 0 ? 0 : t > longueur ? longueur : t;
  return Math.hypot(x - x0 - t * ux, y - y0 - t * uy);
}

/** Morceau de pupille : couverture c (h × w) sur le bloc qui commence en (i0, j0), différence de marche ddm (nm). */
export interface Morceau {
  i0: number;
  j0: number;
  h: number;
  w: number;
  c: Float64Array;
  ddm: Float64Array | number;
}

export class Pupille {
  t: Float64Array;
  g: Float64Array;
  constructor(
    public parts: Morceau[],
    g: Float64Array | null = null,
    public nom = '',
    public m = M,
  ) {
    this.g = g ?? new Float64Array(m * m).fill(1);
    const t = new Float64Array(m * m);
    for (const q of parts)
      for (let a = 0; a < q.h; a++) for (let b = 0; b < q.w; b++) t[(q.i0 + a) * m + q.j0 + b]! += q.c[a * q.w + b]!;
    for (let k = 0; k < t.length; k++) t[k]! *= this.g[k]!;
    this.t = t;
  }

  get aire(): number {
    let s = 0;
    for (let k = 0; k < this.t.length; k++) s += this.t[k]!;
    return s * PAS * PAS;
  }

  somme_t(): number {
    let s = 0;
    for (let k = 0; k < this.t.length; k++) s += this.t[k]!;
    return s;
  }

  /** Champ complexe [re, im] = g · Σ c e^(iφ). */
  champ(lam_um: number): [Float64Array, Float64Array] {
    const m = this.m;
    const re = new Float64Array(m * m),
      im = new Float64Array(m * m);
    const k = (2.0 * Math.PI) / (lam_um * 1000.0);
    for (const q of this.parts) {
      const cst = typeof q.ddm === 'number';
      const c0 = cst ? Math.cos(k * (q.ddm as number)) : 0,
        s0 = cst ? Math.sin(k * (q.ddm as number)) : 0;
      for (let a = 0; a < q.h; a++)
        for (let b = 0; b < q.w; b++) {
          const v = q.c[a * q.w + b]!;
          if (v === 0) continue;
          const o = (q.i0 + a) * m + q.j0 + b;
          if (cst) {
            re[o]! += v * c0;
            im[o]! += v * s0;
          } else {
            const ph = k * (q.ddm as Float64Array)[a * q.w + b]!;
            re[o]! += v * Math.cos(ph);
            im[o]! += v * Math.sin(ph);
          }
        }
    }
    for (let o = 0; o < re.length; o++) {
      re[o]! *= this.g[o]!;
      im[o]! *= this.g[o]!;
    }
    return [re, im];
  }

  ddm_carte(): Float64Array {
    const m = this.m;
    const out = new Float64Array(m * m),
      best = new Float64Array(m * m);
    for (const q of this.parts)
      for (let a = 0; a < q.h; a++)
        for (let b = 0; b < q.w; b++) {
          const o = (q.i0 + a) * m + q.j0 + b;
          const v = q.c[a * q.w + b]!;
          if (v > best[o]!) {
            best[o] = v;
            out[o] = typeof q.ddm === 'number' ? q.ddm : q.ddm[a * q.w + b]!;
          }
        }
    return out;
  }

  sigma_ddm(): number {
    let s0 = 0,
      s1 = 0,
      s2 = 0;
    const m = this.m;
    for (const q of this.parts)
      for (let a = 0; a < q.h; a++)
        for (let b = 0; b < q.w; b++) {
          const w = q.c[a * q.w + b]! * this.g[(q.i0 + a) * m + q.j0 + b]!;
          const d = typeof q.ddm === 'number' ? q.ddm : q.ddm[a * q.w + b]!;
          s0 += w;
          s1 += w * d;
          s2 += w * d * d;
        }
    if (s0 <= 0) return 0.0;
    const mo = s1 / s0;
    return Math.sqrt(Math.max(0.0, s2 / s0 - mo * mo));
  }
}

function bloc(cx: number, cy: number, rayon: number, m = M): [number, number, number, number] {
  const j0 = Math.max(0, Math.floor((cx - rayon) / PAS + m / 2) - 1);
  const j1 = Math.min(m, Math.ceil((cx + rayon) / PAS + m / 2) + 2);
  const i0 = Math.max(0, Math.floor((cy - rayon) / PAS + m / 2) - 1);
  const i1 = Math.min(m, Math.ceil((cy + rayon) / PAS + m / 2) + 2);
  return [i0, i1, j0, j1];
}

export interface OptionsJwst {
  presents?: readonly boolean[];
  piston?: readonly number[];
  tip?: readonly number[];
  tilt?: readonly number[];
  secondaire?: boolean;
  decal?: readonly [number, number];
  rotation?: number;
  largeur?: number;
}

/** Pupille du JWST (piston, tip, tilt en nm de surface ; la différence de marche vaut le double). */
export function jwst(o: OptionsJwst = {}): Pupille {
  const presents = o.presents ?? new Array<boolean>(N_SEGMENTS).fill(true);
  const z = new Array<number>(N_SEGMENTS).fill(0);
  const piston = o.piston ?? z,
    tip = o.tip ?? z,
    tilt = o.tilt ?? z;
  const largeur = o.largeur ?? LARGEUR_BRAS;
  const parts: Morceau[] = [];
  CENTRES.forEach(([cx, cy], k) => {
    if (!presents[k]) return;
    const [i0, i1, j0, j1] = bloc(cx, cy, SEGMENT_PLATS / Math.sqrt(3.0));
    const h = i1 - i0,
      w = j1 - j0;
    const c = new Float64Array(h * w),
      ddm = new Float64Array(h * w);
    for (let a = 0; a < h; a++) {
      const y = coord(i0 + a);
      for (let b = 0; b < w; b++) {
        const x = coord(j0 + b);
        c[a * w + b] = couverture(dist_hexagone(x, y, cx, cy));
        const surf = piston[k]! + (tip[k]! * (x - cx)) / SEGMENT_PLATS + (tilt[k]! * (y - cy)) / SEGMENT_PLATS;
        ddm[a * w + b] = 2.0 * surf;
      }
    }
    parts.push({ i0, j0, h, w, c, ddm });
  });
  const g = (o.secondaire ?? true) ? obstruction_secondaire(o.decal ?? [0, 0], o.rotation ?? 0, largeur) : null;
  return new Pupille(parts, g, 'jwst');
}

export function obstruction_secondaire(decal: readonly [number, number] = [0, 0], rotation = 0, largeur = LARGEUR_BRAS, m = M): Float64Array {
  const [x0, y0] = decal;
  const g = new Float64Array(m * m);
  for (let i = 0; i < m; i++) {
    const y = coord(i, m);
    for (let j = 0; j < m; j++) {
      const x = coord(j, m);
      let v = 1.0 - couverture(D_SECONDAIRE / 2.0 - Math.hypot(x - x0, y - y0));
      if (largeur > 0) for (const a of ANGLES_BRAS) v *= 1.0 - couverture(largeur / 2.0 - dist_bras(x, y, x0, y0, a + rotation, R_BRAS));
      g[i * m + j] = v;
    }
  }
  return g;
}

function pleine(t: Float64Array, nom: string): Pupille {
  return new Pupille([{ i0: 0, j0: 0, h: M, w: M, c: t, ddm: 0.0 }], null, nom);
}

export function disque(diametre: number, eps = 0.0): Pupille {
  const t = new Float64Array(M * M);
  for (let i = 0; i < M; i++)
    for (let j = 0; j < M; j++) {
      const r = Math.hypot(coord(j), coord(i));
      let v = couverture(diametre / 2.0 - r);
      if (eps > 0) v *= 1.0 - couverture((eps * diametre) / 2.0 - r);
      t[i * M + j] = v;
    }
  return pleine(t, 'disque');
}

export function hubble(bras = true): Pupille {
  const R = D_HUBBLE / 2.0;
  const w = BRAS_HUBBLE * R;
  const t = new Float64Array(M * M);
  for (let i = 0; i < M; i++)
    for (let j = 0; j < M; j++) {
      const x = coord(j),
        y = coord(i);
      const r = Math.hypot(x, y);
      let v = couverture(R - r) * (1.0 - couverture(EPS_HUBBLE * R - r));
      if (bras) {
        v *= (1.0 - couverture(w / 2.0 - Math.abs(x))) * (1.0 - couverture(w / 2.0 - Math.abs(y)));
        for (const [v3, v2] of PATINS_HUBBLE) v *= 1.0 - couverture(R_PATIN_HUBBLE * R - Math.hypot(x - v2 * R, y - v3 * R));
      }
      t[i * M + j] = v;
    }
  return pleine(t, 'hubble');
}

export function disque_meme_aire(p: Pupille): Pupille {
  return disque(2.0 * Math.sqrt(p.aire / Math.PI));
}

// ------------------------------------------------------------------ FFT
const TABLES = new Map<number, { cos: Float64Array; sin: Float64Array; rev: Uint32Array }>();

function tables(n: number): { cos: Float64Array; sin: Float64Array; rev: Uint32Array } {
  let t = TABLES.get(n);
  if (!t) {
    const cos = new Float64Array(n / 2),
      sin = new Float64Array(n / 2);
    for (let k = 0; k < n / 2; k++) {
      cos[k] = Math.cos((2 * Math.PI * k) / n);
      sin[k] = -Math.sin((2 * Math.PI * k) / n);
    }
    const rev = new Uint32Array(n);
    const bits = Math.round(Math.log2(n));
    for (let i = 0; i < n; i++) {
      let r = 0;
      for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
      rev[i] = r;
    }
    t = { cos, sin, rev };
    TABLES.set(n, t);
  }
  return t;
}

/** FFT directe en place (e^(−2iπkn/n), comme numpy), n puissance de 2. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  const { cos, sin, rev } = tables(n);
  for (let i = 0; i < n; i++) {
    const j = rev[i]!;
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
    const h = len >> 1,
      pas = n / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < h; k++) {
        const wr = cos[k * pas]!,
          wi = sin[k * pas]!;
        const a = i + k,
          b = a + h;
        const xr = re[b]! * wr - im[b]! * wi,
          xi = re[b]! * wi + im[b]! * wr;
        re[b] = re[a]! - xr;
        im[b] = im[a]! - xi;
        re[a]! += xr;
        im[a]! += xi;
      }
    }
  }
}

/** Intensité |TF|² des 2·demi × 2·demi fréquences centrales du champ (m × m plongé dans n × n), non normalisée. */
export function intensite_focale(re0: Float64Array, im0: Float64Array, m: number, demi = DEMI, n = N): Float64Array {
  const L = 2 * demi;
  const idx = new Int32Array(L);
  for (let q = 0; q < L; q++) idx[q] = (((q - demi) % n) + n) % n;
  const Ar = new Float64Array(m * L),
    Ai = new Float64Array(m * L);
  const lr = new Float64Array(n),
    li = new Float64Array(n);
  for (let i = 0; i < m; i++) {
    lr.fill(0);
    li.fill(0);
    let vide = true;
    for (let j = 0; j < m; j++) {
      lr[j] = re0[i * m + j]!;
      li[j] = im0[i * m + j]!;
      if (lr[j] !== 0 || li[j] !== 0) vide = false;
    }
    if (vide) continue;
    fft(lr, li);
    for (let q = 0; q < L; q++) {
      Ar[i * L + q] = lr[idx[q]!]!;
      Ai[i * L + q] = li[idx[q]!]!;
    }
  }
  const out = new Float64Array(L * L);
  for (let q = 0; q < L; q++) {
    lr.fill(0);
    li.fill(0);
    for (let i = 0; i < m; i++) {
      lr[i] = Ar[i * L + q]!;
      li[i] = Ai[i * L + q]!;
    }
    fft(lr, li);
    for (let r = 0; r < L; r++) {
      const a = lr[idx[r]!]!,
        b = li[idx[r]!]!;
      out[r * L + q] = a * a + b * b;
    }
  }
  return out;
}

/** Tache image (2 demi × 2 demi, ligne = y vers le haut), normalisée par le pic de la même pupille sans erreur. */
export function psf(p: Pupille, lam_um: number, demi = DEMI): Float64Array {
  const [re, im] = p.champ(lam_um);
  const I = intensite_focale(re, im, p.m, demi);
  const s = p.somme_t();
  if (s <= 0) return new Float64Array(I.length);
  const k = 1.0 / (s * s);
  for (let o = 0; o < I.length; o++) I[o]! *= k;
  return I;
}

export function strehl(image: Float64Array): number {
  let mx = 0;
  for (let o = 0; o < image.length; o++) if (image[o]! > mx) mx = image[o]!;
  return mx;
}

export function strehl_axe(p: Pupille, lam_um: number): number {
  const [re, im] = p.champ(lam_um);
  let a = 0,
    b = 0;
  for (let o = 0; o < re.length; o++) {
    a += re[o]!;
    b += im[o]!;
  }
  const s = p.somme_t();
  return s > 0 ? (a * a + b * b) / (s * s) : 0.0;
}

export function marechal(p: Pupille, lam_um: number): number {
  const s = (2.0 * Math.PI * p.sigma_ddm()) / (lam_um * 1000.0);
  return Math.exp(-s * s);
}

export function pixel_mas(lam_um: number, n = N): number {
  return ((lam_um * 1e-6) / (n * PAS)) * SEC_PAR_RAD * 1000.0;
}

export function lambda_sur_d_mas(lam_um: number, d_m: number): number {
  return ((lam_um * 1e-6) / d_m) * SEC_PAR_RAD * 1000.0;
}

/** Côté (2·demi) d'une image carrée rangée à plat. */
function cote(image: Float64Array): number {
  return Math.round(Math.sqrt(image.length));
}

export function coupe(image: Float64Array, angle_deg = 0.0, n: number | null = null): [number, number][] {
  const L = cote(image);
  const demi = L >> 1;
  const nn = n ?? demi - 1;
  const ux = Math.cos(rad(angle_deg)),
    uy = Math.sin(rad(angle_deg));
  const out: [number, number][] = [];
  for (let k = 0; k <= nn; k++) {
    const x = demi + k * ux,
      y = demi + k * uy;
    const j0 = Math.floor(x),
      i0 = Math.floor(y);
    const fx = x - j0,
      fy = y - i0;
    if (!(j0 >= 0 && j0 < L - 1 && i0 >= 0 && i0 < L - 1)) break;
    const v = image[i0 * L + j0]! * (1 - fx) * (1 - fy) + image[i0 * L + j0 + 1]! * fx * (1 - fy) + image[(i0 + 1) * L + j0]! * (1 - fx) * fy + image[(i0 + 1) * L + j0 + 1]! * fx * fy;
    out.push([k, v]);
  }
  return out;
}

export function moyenne_azimutale(image: Float64Array, n: number | null = null): [number, number][] {
  const L = cote(image);
  const demi = L >> 1;
  const nn = n ?? demi - 1;
  const kmax = Math.floor(Math.hypot(demi, demi) + 0.5) + 1;
  const somme = new Float64Array(kmax + 1),
    nb = new Float64Array(kmax + 1);
  for (let i = 0; i < L; i++)
    for (let j = 0; j < L; j++) {
      const k = Math.floor(Math.hypot(i - demi, j - demi) + 0.5);
      somme[k]! += image[i * L + j]!;
      nb[k]! += 1;
    }
  const out: [number, number][] = [];
  for (let r = 0; r <= Math.min(nn, kmax); r++) if (nb[r]! > 0) out.push([r, somme[r]! / nb[r]!]);
  return out;
}

export function aire_cachee_par_bras(largeur: number): number {
  return jwst({ secondaire: false }).aire - jwst({ largeur }).aire;
}

// ------------------------------------------------------------------ hasard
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
  gauss(): number {
    const u1 = this.suivant();
    const u2 = this.suivant();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  }
}

export function erreurs_hasard(graine: number, sigma_nm: number): [number[], number[], number[]] {
  const g = new Aleatoire(graine);
  const piston = Array.from({ length: N_SEGMENTS }, () => sigma_nm * g.gauss());
  const tip = Array.from({ length: N_SEGMENTS }, () => 0.5 * sigma_nm * g.gauss());
  const tilt = Array.from({ length: N_SEGMENTS }, () => 0.5 * sigma_nm * g.gauss());
  return [piston, tip, tilt];
}

export function segment_sous(x: number, y: number): number | null {
  for (let k = 0; k < N_SEGMENTS; k++) {
    const [cx, cy] = CENTRES[k]!;
    const u = x - cx,
      v = y - cy;
    let mx = 0;
    for (const [nx, ny] of NORMALES) mx = Math.max(mx, Math.abs(nx * u + ny * v));
    if (mx <= SEGMENT_PLATS / 2) return k;
  }
  return null;
}
