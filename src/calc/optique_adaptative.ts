/**
 * Optique adaptative et étoile laser : boucle analyseur de Shack-Hartmann → calcul → miroir déformable, appliquée à
 * l'écran de Kolmogorov de « Seeing contre diffraction ».  Jumeau de `coupole/modules/anim/optique_adaptative.py` de
 * Coupole (mêmes formules, mêmes hypothèses, mêmes nombres).
 *
 * Modèle simulé (hypothèses) : une couche figée à l'altitude h, poussée par le vent ; mesure sans bruit ni repliement ;
 * miroir à n × n actionneurs au pas d = D/n qui corrige toutes les fréquences |f| ≤ 1/(2d) (filtre idéal circulaire) ;
 * correction appliquée avec le retard τ = 1/f ; étoile naturelle à θ (couche décalée de θh) ou étoile laser à 90 km
 * (empreinte réduite de 1 − h/H : effet de cône ; tip-tilt retiré, repris d'une étoile naturelle à θ ou laissé).
 * Bilan classique : fitting 0,28 (d/r₀)^(5/3) (Hardy 1998) ; retard (τ/τ₀)^(5/3), τ₀ = 0,314 r₀/v (Fried 1990,
 * Roddier 1999) ; anisoplanétisme (θ/θ₀)^(5/3), θ₀ = 0,314 r₀/h (Fried 1982) ; Strehl ≈ exp(−σ²) (Maréchal).
 */
import * as P from './pupille';
import * as T from './turbulence';

export const N = T.N;
export const SEC_PAR_RAD = T.SEC_PAR_RAD;
export const H_SODIUM = 90_000.0;
export const A_HARDY = 0.28;
export const A_FILTRE = 2.0 * Math.PI * 0.6 * T.C_SPECTRE * 2.0 ** (5.0 / 3.0);
export const COEF_THETA0 = 0.314;
export const COEF_TAU0 = T.COEF_TAU0;
export const N_ACT_MAX = 40;
export const GUIDES = ['naturelle', 'laser'] as const;
export type Guide = (typeof GUIDES)[number];

export function pas_oa(d: number, r0l: number): number {
  return Math.max(Math.min(r0l / 4.0, d / 128.0), d / 256.0);
}

export function coupure(n_act: number, d: number, dx: number, n = N): number {
  return (n_act / (2.0 * d)) * n * dx;
}

const BASSES = new Map<string, Float64Array>();

/**
 * Partie FFT réduite de l'écran, filtrée (kₓ² + k_y² ≤ kc2) : ifft2(fft2(H) · masque), le masque étant symétrique.
 * Seules les colonnes où kₓ² ≤ kc2 sont transformées (les autres sont nulles après le masque).
 */
export function base_basse(graine: number, kc2: number, n = N): Float64Array {
  const cle = `${graine}|${kc2}|${n}`;
  const b = BASSES.get(cle);
  if (b) return b;
  const [H] = T.base_ecran(graine, n);
  const k = T.frequences(n);
  const re = Float64Array.from(H),
    im = new Float64Array(n * n);
  const lr = new Float64Array(n),
    li = new Float64Array(n);
  // lignes
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      lr[j] = re[i * n + j]!;
      li[j] = 0;
    }
    P.fft(lr, li);
    for (let j = 0; j < n; j++) {
      re[i * n + j] = lr[j]!;
      im[i * n + j] = li[j]!;
    }
  }
  const cols: number[] = [];
  for (let j = 0; j < n; j++) if (k[j]! * k[j]! <= kc2) cols.push(j);
  // colonnes utiles : transformée, masque, conjugué, puis transformée de nouveau (ifft = conj ∘ fft ∘ conj / n²)
  const out = new Float64Array(n * n),
    oi = new Float64Array(n * n);
  for (const j of cols) {
    for (let i = 0; i < n; i++) {
      lr[i] = re[i * n + j]!;
      li[i] = im[i * n + j]!;
    }
    P.fft(lr, li);
    for (let i = 0; i < n; i++) {
      const garde = k[i]! * k[i]! + k[j]! * k[j]! <= kc2;
      lr[i] = garde ? lr[i]! : 0;
      li[i] = garde ? -li[i]! : 0;
    }
    P.fft(lr, li);
    for (let i = 0; i < n; i++) {
      out[i * n + j] = lr[i]!;
      oi[i * n + j] = li[i]!;
    }
  }
  const inv = 1.0 / (n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      lr[j] = out[i * n + j]!;
      li[j] = oi[i * n + j]!;
    }
    P.fft(lr, li);
    for (let j = 0; j < n; j++) out[i * n + j] = lr[j]! * inv;
  }
  if (BASSES.size >= 2) BASSES.delete(BASSES.keys().next().value!);
  BASSES.set(cle, out);
  return out;
}

/** K · Hg interpolé (bilinéaire, périodique) aux points (xs[j], ys[i]) + sous-harmoniques : ny × nx à plat, rad à 500 nm. */
export function echantillon(ecran: T.Ecran, Hg: Float64Array, xs: ArrayLike<number>, ys: ArrayLike<number>): Float64Array {
  const n = ecran.n,
    dx = ecran.dx,
    nx = xs.length,
    ny = ys.length;
  const J0 = new Int32Array(nx),
    J1 = new Int32Array(nx),
    fu = new Float64Array(nx);
  for (let j = 0; j < nx; j++) {
    const u = xs[j]! / dx;
    const f = Math.floor(u);
    fu[j] = u - f;
    J0[j] = ((f % n) + n) % n;
    J1[j] = (J0[j]! + 1) % n;
  }
  const out = ecran.bas(xs, ys);
  const K = ecran.K;
  for (let i = 0; i < ny; i++) {
    const v = ys[i]! / dx;
    const f = Math.floor(v);
    const fv = v - f;
    const a = (((f % n) + n) % n) * n,
      b = (((((f % n) + n) % n) + 1) % n) * n;
    for (let j = 0; j < nx; j++) {
      const u = fu[j]!;
      const h = (1 - fv) * ((1 - u) * Hg[a + J0[j]!]! + u * Hg[a + J1[j]!]!) + fv * ((1 - u) * Hg[b + J0[j]!]! + u * Hg[b + J1[j]!]!);
      out[i * nx + j]! += K * h;
    }
  }
  return out;
}

export function resoudre3(s0: number, sx: number, sy: number, sxx: number, syy: number, sxy: number, sw: number, swx: number, swy: number): [number, number, number] {
  const det = s0 * (sxx * syy - sxy * sxy) - sx * (sx * syy - sxy * sy) + sy * (sx * sxy - sxx * sy);
  if (Math.abs(det) < 1e-300) return [0, 0, 0];
  const a = (sw * (sxx * syy - sxy * sxy) - sx * (swx * syy - sxy * swy) + sy * (swx * sxy - sxx * swy)) / det;
  const b = (s0 * (swx * syy - sxy * swy) - sw * (sx * syy - sxy * sy) + sy * (sx * swy - swx * sy)) / det;
  const c = (s0 * (sxx * swy - swx * sxy) - sx * (sx * swy - swx * sy) + sw * (sx * sxy - sxx * sy)) / det;
  return [a, b, c];
}

/** Plan a + b x + c y ajusté à w (m × m) par moindres carrés pondérés par t ; x = xr[j], y = xr[i]. */
export function plan(w: Float64Array, t: Float64Array, xr: Float64Array): [number, number, number] {
  const m = xr.length;
  let s0 = 0,
    sx = 0,
    sy = 0,
    sxx = 0,
    syy = 0,
    sxy = 0,
    sw = 0,
    swx = 0,
    swy = 0;
  for (let i = 0; i < m; i++) {
    const y = xr[i]!;
    for (let j = 0; j < m; j++) {
      const o = i * m + j,
        x = xr[j]!,
        tt = t[o]!,
        ww = w[o]!;
      s0 += tt;
      sx += tt * x;
      sy += tt * y;
      sxx += tt * x * x;
      syy += tt * y * y;
      sxy += tt * x * y;
      sw += tt * ww;
      swx += tt * ww * x;
      swy += tt * ww * y;
    }
  }
  return resoudre3(s0, sx, sy, sxx, syy, sxy, sw, swx, swy);
}

export function moyenne(w: Float64Array, t: Float64Array): number {
  let s = 0,
    sw = 0;
  for (let o = 0; o < w.length; o++) {
    s += t[o]!;
    sw += t[o]! * w[o]!;
  }
  return s > 0 ? sw / s : 0;
}

export function variance(w: Float64Array, t: Float64Array): number {
  let s = 0;
  for (let o = 0; o < t.length; o++) s += t[o]!;
  if (s <= 0) return 0;
  const m = moyenne(w, t);
  let v = 0;
  for (let o = 0; o < w.length; o++) v += t[o]! * (w[o]! - m) ** 2;
  return v / s;
}

export function recouvrement(r1: number, r2: number, s: number): number {
  if (r1 <= 0) return 0;
  if (s >= r1 + r2) return 0;
  if (s <= Math.abs(r1 - r2)) return Math.min(1, (Math.min(r1, r2) / r1) ** 2);
  const a1 = r1 * r1 * Math.acos((s * s + r1 * r1 - r2 * r2) / (2 * s * r1));
  const a2 = r2 * r2 * Math.acos((s * s + r2 * r2 - r1 * r1) / (2 * s * r2));
  const a3 = 0.5 * Math.sqrt(Math.max(0, (-s + r1 + r2) * (s + r1 - r2) * (s - r1 + r2) * (s + r1 + r2)));
  return (a1 + a2 - a3) / (Math.PI * r1 * r1);
}

export function theta0_sec(r0l: number, h: number): number {
  return h > 0 ? ((COEF_THETA0 * r0l) / h) * SEC_PAR_RAD : Infinity;
}

export interface Modele {
  fitting: number;
  temporel: number;
  aniso: number | null;
  total: number;
  strehl: number;
  tau0_ms: number;
  theta0_sec: number;
}

export function modele(d: number, r0l: number, n_act: number, f_boucle: number, vent: number, theta_sec: number, h: number, guide: Guide = 'naturelle'): Modele {
  const fit = A_HARDY * (d / n_act / r0l) ** (5.0 / 3.0);
  const tau0 = vent > 0 ? (COEF_TAU0 * r0l) / vent : Infinity;
  const temp = vent > 0 ? (1.0 / f_boucle / tau0) ** (5.0 / 3.0) : 0.0;
  const th0 = theta0_sec(r0l, h);
  const aniso = guide === 'naturelle' ? (theta_sec / th0) ** (5.0 / 3.0) : null;
  const total = fit + temp + (aniso ?? 0.0);
  return { fitting: fit, temporel: temp, aniso, total, strehl: Math.exp(-total), tau0_ms: 1000.0 * tau0, theta0_sec: th0 };
}

export function strehl_lambda(total: number, lam: number, lams: readonly number[]): number[] {
  return lams.map((x) => Math.exp(-total * (lam / x) ** 2));
}

export type Pente = [number, number, number, number];

export class Systeme {
  r0l: number;
  dx: number;
  t: Float64Array;
  m: number;
  somme_t: number;
  demi: number;
  ecran: T.Ecran;
  kc: number;
  kc2: number;
  Hb: Float64Array;
  c: number;
  xr: Float64Array;
  alpha: number;
  retard: number;
  decal: number;
  k: number;
  n_act: number;
  private memo = new Map<string, [number, unknown]>();
  private sp: [Int32Array, Uint8Array] | null = null;

  constructor(
    public d: number,
    public r0: number,
    public lam: number,
    n_act = 20,
    public f_boucle = 1000.0,
    public vent = 10.0,
    public theta_sec = 0.0,
    public h = 3000.0,
    public guide: Guide = 'naturelle',
    public tt_naturel = true,
    graine = 1,
  ) {
    this.n_act = Math.trunc(n_act);
    this.r0l = T.r0_lambda(r0, lam);
    this.dx = pas_oa(d, this.r0l);
    [this.t, this.m] = T.disque(d, this.dx);
    let s = 0;
    for (const v of this.t) s += v;
    this.somme_t = s;
    this.demi = T.demi_image(d, this.r0l, this.dx);
    this.ecran = new T.Ecran(graine, r0, this.dx);
    this.kc = coupure(this.n_act, d, this.dx);
    this.kc2 = Math.floor(this.kc * this.kc + 1e-9);
    this.Hb = base_basse(graine, this.kc2);
    this.c = ((this.m - 1) / 2.0) * this.dx;
    this.xr = new Float64Array(this.m);
    for (let j = 0; j < this.m; j++) this.xr[j] = j * this.dx - this.c;
    this.alpha = 1.0 - h / H_SODIUM;
    this.retard = 1.0 / f_boucle;
    this.decal = (theta_sec / SEC_PAR_RAD) * h;
    this.k = T.LAMBDA_REF / lam;
  }

  private garde<V>(nom: string, temps: number, calcul: () => V): V {
    const c = this.memo.get(nom);
    if (c && c[0] === temps) return c[1] as V;
    const v = calcul();
    this.memo.set(nom, [temps, v]);
    return v;
  }

  get pixel_sec(): number {
    return ((this.lam * 1e-6) / (N * this.dx)) * SEC_PAR_RAD;
  }

  get pas_act(): number {
    return this.d / this.n_act;
  }

  private fois_k(w: Float64Array): Float64Array {
    for (let o = 0; o < w.length; o++) w[o]! *= this.k;
    return w;
  }

  private cone(x0: number, Hg: Float64Array): Float64Array {
    const xs = new Float64Array(this.m),
      ys = new Float64Array(this.m);
    for (let j = 0; j < this.m; j++) {
      xs[j] = x0 + this.c + this.alpha * this.xr[j]!;
      ys[j] = this.c + this.alpha * this.xr[j]!;
    }
    return this.fois_k(echantillon(this.ecran, Hg, xs, ys));
  }

  phase(temps = 0.0): Float64Array {
    return this.garde('phase', temps, () => this.fois_k(this.ecran.phase(-this.vent * temps, 0.0, this.m)));
  }

  mesure(temps = 0.0): Float64Array {
    return this.garde('mesure', temps, () => {
      const x0 = -this.vent * temps;
      if (this.guide === 'laser') return this.cone(x0, this.ecran.H);
      return this.fois_k(this.ecran.phase(x0, this.decal, this.m));
    });
  }

  correction(temps = 0.0): Float64Array {
    return this.garde('correction', temps, () => {
      const m = this.m;
      const x0 = -this.vent * (temps - this.retard);
      const ix = new Float64Array(m),
        iy = new Float64Array(m);
      for (let j = 0; j < m; j++) {
        ix[j] = x0 + j * this.dx;
        iy[j] = this.decal + j * this.dx;
      }
      let w: Float64Array;
      if (this.guide === 'laser') {
        w = this.cone(x0, this.Hb);
        const [, b, c] = plan(w, this.t, this.xr);
        for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) w[i * m + j]! -= b * this.xr[j]! + c * this.xr[i]!;
        if (this.tt_naturel) {
          const ng = this.fois_k(echantillon(this.ecran, this.Hb, ix, iy));
          const [, b2, c2] = plan(ng, this.t, this.xr);
          for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) w[i * m + j]! += b2 * this.xr[j]! + c2 * this.xr[i]!;
        }
      } else {
        w = this.fois_k(echantillon(this.ecran, this.Hb, ix, iy));
      }
      const moy = moyenne(w, this.t);
      for (let o = 0; o < w.length; o++) w[o]! -= moy;
      return w;
    });
  }

  residu(temps = 0.0): Float64Array {
    return this.garde('residu', temps, () => {
      const p = this.phase(temps),
        c = this.correction(temps);
      const r = new Float64Array(p.length);
      for (let o = 0; o < r.length; o++) r[o] = p[o]! - c[o]!;
      const moy = moyenne(r, this.t);
      for (let o = 0; o < r.length; o++) r[o]! -= moy;
      return r;
    });
  }

  sous_pupilles(): [Int32Array, Uint8Array] {
    if (!this.sp) {
      const n = this.n_act,
        m = this.m;
      const p = new Int32Array(m);
      for (let j = 0; j < m; j++) p[j] = Math.min(n - 1, Math.max(0, Math.floor((this.xr[j]! + this.d / 2.0) / this.pas_act)));
      const lab = new Int32Array(m * m);
      const s0 = new Float64Array(n * n);
      for (let i = 0; i < m; i++)
        for (let j = 0; j < m; j++) {
          const q = p[i]! * n + p[j]!;
          lab[i * m + j] = q;
          s0[q]! += this.t[i * m + j]!;
        }
      const plein = (this.pas_act / this.dx) ** 2;
      const ok = new Uint8Array(n * n);
      for (let q = 0; q < n * n; q++) ok[q] = s0[q]! >= 0.5 * plein ? 1 : 0;
      this.sp = [lab, ok];
    }
    return this.sp;
  }

  pentes(temps = 0.0): Pente[] {
    return this.garde('pentes', temps, () => {
      const [lab, ok] = this.sous_pupilles();
      const n = this.n_act,
        m = this.m,
        nn = n * n;
      const w = this.mesure(temps);
      const S = new Float64Array(9 * nn);
      for (let i = 0; i < m; i++) {
        const y = this.xr[i]!;
        for (let j = 0; j < m; j++) {
          const o = i * m + j,
            x = this.xr[j]!,
            t = this.t[o]!,
            v = w[o]!,
            b = 9 * lab[o]!;
          S[b]! += t;
          S[b + 1]! += t * x;
          S[b + 2]! += t * y;
          S[b + 3]! += t * x * x;
          S[b + 4]! += t * y * y;
          S[b + 5]! += t * x * y;
          S[b + 6]! += t * v;
          S[b + 7]! += t * v * x;
          S[b + 8]! += t * v * y;
        }
      }
      const out: Pente[] = [];
      for (let q = 0; q < nn; q++) {
        if (!ok[q]) continue;
        const b = 9 * q;
        const [, gx, gy] = resoudre3(S[b]!, S[b + 1]!, S[b + 2]!, S[b + 3]!, S[b + 4]!, S[b + 5]!, S[b + 6]!, S[b + 7]!, S[b + 8]!);
        const i = Math.floor(q / n),
          j = q % n;
        out.push([-this.d / 2.0 + (j + 0.5) * this.pas_act, -this.d / 2.0 + (i + 0.5) * this.pas_act, gx, gy]);
      }
      return out;
    });
  }

  private image(phi: Float64Array): Float64Array {
    const re = new Float64Array(phi.length),
      im = new Float64Array(phi.length);
    for (let o = 0; o < phi.length; o++) {
      re[o] = this.t[o]! * Math.cos(phi[o]!);
      im[o] = this.t[o]! * Math.sin(phi[o]!);
    }
    const I = P.intensite_focale(re, im, this.m, this.demi, N);
    const k = 1.0 / (this.somme_t * this.somme_t);
    for (let o = 0; o < I.length; o++) I[o]! *= k;
    return I;
  }

  image_sans(temps = 0.0): Float64Array {
    return this.garde('image_sans', temps, () => this.image(this.phase(temps)));
  }

  image_avec(temps = 0.0): Float64Array {
    return this.garde('image_avec', temps, () => this.image(this.residu(temps)));
  }

  decalage_sec(image: Float64Array): number {
    const L = 2 * this.demi;
    let k = 0;
    for (let o = 1; o < image.length; o++) if (image[o]! > image[k]!) k = o;
    const i = Math.floor(k / L),
      j = k % L;
    return Math.hypot(i - this.demi, j - this.demi) * this.pixel_sec;
  }

  modele(): Modele {
    return modele(this.d, this.r0l, this.n_act, this.f_boucle, this.vent, this.theta_sec, this.h, this.guide);
  }

  recouvrement(): number {
    const r = this.d / 2.0;
    if (this.guide === 'laser') return recouvrement(r, this.alpha * r, 0.0);
    return recouvrement(r, r, Math.abs(this.decal));
  }

  actionneurs(): number {
    let s = 0;
    for (const v of this.sous_pupilles()[1]) s += v;
    return s;
  }
}
