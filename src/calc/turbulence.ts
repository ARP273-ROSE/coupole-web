/**
 * Seeing contre diffraction : écran de phase de Kolmogorov, poses courtes (tavelures) et pose longue.  Jumeau de
 * `coupole/modules/anim/turbulence.py` de Coupole (mêmes formules, mêmes constantes, mêmes tirages).
 *
 * Écran (méthode classique par transformée de Fourier, McGlamery 1976 ; sous-harmoniques de Lane, Glindemann et Dainty
 * 1992, forme de Johansson et Gavel 1994 et de Schmidt 2010) : φ(x) = Re Σ c_f e^(−2iπ f·x), c_f = (a + ib) √Φ(f) Δf,
 * Φ(f) = C r₀^(−5/3) f^(−11/3) (Noll 1976), sur 512 × 512 cases plus 5 × 8 sous-harmoniques.  C se déduit de
 * D(r) = 6,88 (r/r₀)^(5/3) (Fried 1966).  L'écran « réduit » d'une graine est le même pour tous les r₀ et tous les pas
 * (K = √C (r₀ Δf)^(−5/6)) : changer r₀, D ou λ ne demande aucune nouvelle FFT.  Pose longue théorique : FTM du
 * télescope × exp(−3,44 (λf/r₀)^(5/3)) (Fried 1966, Roddier 1981) ; τ₀ = 0,314 r₀/v (Roddier 1981).
 */
import * as P from './pupille';

export const SEC_PAR_RAD = 648_000.0 / Math.PI;
export const N = 512;
export const LAMBDA_REF = 0.5;

/** Γ(x) (Lanczos, g = 7, 9 coefficients : précision de l'ordre de 10⁻¹⁵). */
function gamma(x: number): number {
  const g = 7;
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x));
  x -= 1;
  let a = c[0]!;
  const t = x + g + 0.5;
  for (let i = 1; i < g + 2; i++) a += c[i]! / (x + i);
  return Math.sqrt(2 * Math.PI) * t ** (x + 0.5) * Math.exp(-t) * a;
}

export const COEF_D = 2.0 * ((24.0 / 5.0) * gamma(6.0 / 5.0)) ** (5.0 / 6.0);
export const C_SPECTRE = (gamma(11.0 / 6.0) ** 2 * ((24.0 / 5.0) * gamma(6.0 / 5.0)) ** (5.0 / 6.0)) / (2.0 * Math.PI ** (11.0 / 3.0));
export const COEF_FTM = COEF_D / 2.0;
export const FWHM_SEEING = 0.9759;
export const COEF_TAU0 = 0.314;
export const N_SOUS = 5;
export const RALENTI = 0.02;

// ------------------------------------------------------------------ tirages
export function normales(graine: number, n: number): Float64Array {
  const g = new P.Aleatoire(graine);
  const out = new Float64Array(n);
  for (let k = 0; k < n; k++) out[k] = g.gauss();
  return out;
}

export function frequences(n = N): Float64Array {
  const out = new Float64Array(n);
  for (let k = 0; k < n; k++) out[k] = k < n / 2 ? k : k - n;
  return out;
}

/** FFT 2D directe en place (lignes, puis colonnes), comme numpy.fft.fft2. */
export function fft2(re: Float64Array, im: Float64Array, n: number): void {
  const lr = new Float64Array(n),
    li = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      lr[j] = re[i * n + j]!;
      li[j] = im[i * n + j]!;
    }
    P.fft(lr, li);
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
    P.fft(lr, li);
    for (let i = 0; i < n; i++) {
      re[i * n + j] = lr[i]!;
      im[i * n + j] = li[i]!;
    }
  }
}

export type Mode = [number, number, number, number]; // fx, fy, Re c, Im c

const BASES = new Map<string, [Float64Array, Mode[]]>();

/** Écran « réduit » d'une graine : H = Re FFT[(a + ib)|k|^(−11/6)] et les sous-harmoniques (cycles par case). */
export function base_ecran(graine: number, n = N): [Float64Array, Mode[]] {
  const cle = `${graine}|${n}`;
  const b = BASES.get(cle);
  if (b) return b;
  const g = normales(graine, 2 * n * n + 2 * 8 * N_SOUS);
  const k = frequences(n);
  const re = new Float64Array(n * n),
    im = new Float64Array(n * n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const o = i * n + j;
      const kk = Math.hypot(k[j]!, k[i]!);
      const a = kk > 0 ? kk ** (-11.0 / 6.0) : 0;
      re[o] = g[2 * o]! * a;
      im[o] = g[2 * o + 1]! * a;
    }
  fft2(re, im, n);
  const modes: Mode[] = [];
  let o = 2 * n * n;
  for (let p = 1; p <= N_SOUS; p++)
    for (const iy of [-1, 0, 1])
      for (const ix of [-1, 0, 1]) {
        if (ix === 0 && iy === 0) continue;
        const amp = 3.0 ** ((5.0 * p) / 6.0) * Math.hypot(ix, iy) ** (-11.0 / 6.0);
        modes.push([ix / (n * 3.0 ** p), iy / (n * 3.0 ** p), g[o]! * amp, g[o + 1]! * amp]);
        o += 2;
      }
  if (BASES.size >= 2) BASES.delete(BASES.keys().next().value!);
  const r: [Float64Array, Mode[]] = [re, modes];
  BASES.set(cle, r);
  return r;
}

export class Ecran {
  H: Float64Array;
  K: number;
  modes: Mode[];
  constructor(
    public graine: number,
    public r0: number,
    public dx: number,
    public n = N,
  ) {
    const [H, modes] = base_ecran(graine, n);
    this.H = H;
    this.K = Math.sqrt(C_SPECTRE) * (r0 / (n * dx)) ** (-5.0 / 6.0);
    this.modes = modes.map(([ux, uy, a, b]) => [ux / dx, uy / dx, a * this.K, b * this.K] as Mode);
  }

  /** Partie FFT (n × n, rad à 500 nm). */
  haut(): Float64Array {
    const out = new Float64Array(this.H.length);
    for (let o = 0; o < out.length; o++) out[o] = this.K * this.H[o]!;
    return out;
  }

  /** Sous-harmoniques aux points (x[j], y[i]) : tableau ny × nx à plat. */
  bas(x: ArrayLike<number>, y: ArrayLike<number>): Float64Array {
    const nx = x.length,
      ny = y.length,
      K = this.modes.length;
    const exr = new Float64Array(K * nx),
      exi = new Float64Array(K * nx),
      eyr = new Float64Array(ny * K),
      eyi = new Float64Array(ny * K);
    this.modes.forEach(([fx, fy, cr, ci], m) => {
      for (let j = 0; j < nx; j++) {
        const a = -2 * Math.PI * fx * x[j]!;
        exr[m * nx + j] = Math.cos(a);
        exi[m * nx + j] = Math.sin(a);
      }
      for (let i = 0; i < ny; i++) {
        const a = -2 * Math.PI * fy * y[i]!;
        const c = Math.cos(a),
          s = Math.sin(a);
        eyr[i * K + m] = c * cr - s * ci;
        eyi[i * K + m] = c * ci + s * cr;
      }
    });
    const out = new Float64Array(ny * nx);
    for (let i = 0; i < ny; i++)
      for (let m = 0; m < K; m++) {
        const ar = eyr[i * K + m]!,
          ai = eyi[i * K + m]!;
        const o = i * nx;
        for (let j = 0; j < nx; j++) out[o + j]! += ar * exr[m * nx + j]! - ai * exi[m * nx + j]!;
      }
    return out;
  }

  /** Phase (rad à 500 nm) sur m × m points espacés de dx, le premier en (x0, y0) m (ligne = y). */
  phase(x0: number, y0: number, m: number): Float64Array {
    const n = this.n,
      dx = this.dx;
    const u = x0 / dx,
      v = y0 / dx;
    const j0 = Math.floor(u),
      i0 = Math.floor(v);
    const fu = u - j0,
      fv = v - i0;
    const J = new Int32Array(m + 1),
      I = new Int32Array(m + 1);
    for (let k = 0; k <= m; k++) {
      J[k] = (((j0 + k) % n) + n) % n;
      I[k] = (((i0 + k) % n) + n) % n;
    }
    const xs = new Float64Array(m),
      ys = new Float64Array(m);
    for (let k = 0; k < m; k++) {
      xs[k] = x0 + dx * k;
      ys[k] = y0 + dx * k;
    }
    const out = this.bas(xs, ys);
    const H = this.H,
      K = this.K;
    for (let i = 0; i < m; i++) {
      const a = I[i]! * n,
        b = I[i + 1]! * n;
      for (let j = 0; j < m; j++) {
        const h00 = H[a + J[j]!]!,
          h01 = H[a + J[j + 1]!]!,
          h10 = H[b + J[j]!]!,
          h11 = H[b + J[j + 1]!]!;
        out[i * m + j]! += K * ((1 - fv) * ((1 - fu) * h00 + fu * h01) + fv * ((1 - fu) * h10 + fu * h11));
      }
    }
    return out;
  }

  /** L'écran entier (n × n), sans déplacement. */
  complet(): Float64Array {
    const v = new Float64Array(this.n);
    for (let k = 0; k < this.n; k++) v[k] = this.dx * k;
    const out = this.bas(v, v);
    for (let o = 0; o < out.length; o++) out[o]! += this.K * this.H[o]!;
    return out;
  }
}

/** Fonction de structure mesurée le long de x (image n × n à plat). */
export function structure(phi: Float64Array, n: number, decalages: readonly number[]): number[] {
  return decalages.map((d) => {
    let s = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j + d < n; j++) {
      const e = phi[i * n + j + d]! - phi[i * n + j]!;
      s += e * e;
    }
    return s / (n * (n - d));
  });
}

// ------------------------------------------------------------------ télescope et échantillonnage
export function r0_lambda(r0_500: number, lam_um: number): number {
  return r0_500 * (lam_um / LAMBDA_REF) ** 1.2;
}

export function pas_pupille(d: number, r0l: number): number {
  return Math.max(Math.min(r0l / 4.0, d / 32.0), d / 256.0);
}

export function disque(d: number, dx: number): [Float64Array, number] {
  const m = Math.ceil(d / dx - 1e-9) + 2;
  const t = new Float64Array(m * m);
  for (let i = 0; i < m; i++)
    for (let j = 0; j < m; j++) {
      const x = (j - (m - 1) / 2.0) * dx,
        y = (i - (m - 1) / 2.0) * dx;
      t[i * m + j] = Math.min(1, Math.max(0, 0.5 + (d / 2.0 - Math.hypot(x, y)) / dx));
    }
  return [t, m];
}

export function demi_image(d: number, r0l: number, dx: number, n = N): number {
  return Math.min(n / 2, Math.ceil(Math.max(2.5 * ((n * dx) / r0l), 6.0 * ((n * dx) / d))));
}

export function champ_tronque(r0l: number, dx: number, n = N): boolean {
  return (2.0 * n * dx) / r0l > (n / 2) * 1.001;
}

export class Simulation {
  r0l: number;
  dx: number;
  t: Float64Array;
  m: number;
  somme_t: number;
  demi: number;
  ecran: Ecran;
  constructor(
    public d: number,
    public r0: number,
    public lam: number,
    graine = 1,
    public vent = 10.0,
  ) {
    this.r0l = r0_lambda(r0, lam);
    this.dx = pas_pupille(d, this.r0l);
    [this.t, this.m] = disque(d, this.dx);
    let s = 0;
    for (const v of this.t) s += v;
    this.somme_t = s;
    this.demi = demi_image(d, this.r0l, this.dx);
    this.ecran = new Ecran(graine, r0, this.dx);
  }

  get pixel_sec(): number {
    return ((this.lam * 1e-6) / (N * this.dx)) * SEC_PAR_RAD;
  }

  phase(temps = 0.0): Float64Array {
    const f = this.ecran.phase(-this.vent * temps, 0.0, this.m);
    const k = LAMBDA_REF / this.lam;
    for (let o = 0; o < f.length; o++) f[o]! *= k;
    return f;
  }

  pose_courte(temps = 0.0): Float64Array {
    const phi = this.phase(temps);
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

  diffraction(): Float64Array {
    const I = P.intensite_focale(this.t, new Float64Array(this.t.length), this.m, this.demi, N);
    const k = 1.0 / (this.somme_t * this.somme_t);
    for (let o = 0; o < I.length; o++) I[o]! *= k;
    return I;
  }
}

// ------------------------------------------------------------------ pose longue théorique
/** J₀ (Numerical Recipes, bessj0). */
export function j0(x: number): number {
  const ax = Math.abs(x);
  if (ax < 8.0) {
    const y = x * x;
    const a1 = 57568490574.0 + y * (-13362590354.0 + y * (651619640.7 + y * (-11214424.18 + y * (77392.33017 + y * -184.9052456))));
    const a2 = 57568490411.0 + y * (1029532985.0 + y * (9494680.718 + y * (59272.64853 + y * (267.8532712 + y))));
    return a1 / a2;
  }
  const z = 8.0 / ax;
  const y = z * z;
  const xx = ax - 0.785398164;
  const b1 = 1.0 + y * (-0.1098628627e-2 + y * (0.2734510407e-4 + y * (-0.2073370639e-5 + y * 0.2093887211e-6)));
  const b2 = -0.1562499995e-1 + y * (0.1430488765e-3 + y * (-0.6911147651e-5 + y * (0.7621095161e-6 - y * 0.934935152e-7)));
  return Math.sqrt(0.636619772 / ax) * (Math.cos(xx) * b1 - z * Math.sin(xx) * b2);
}

export function ftm_telescope(nu: number): number {
  const v = Math.min(1, Math.max(0, nu));
  return (2.0 / Math.PI) * (Math.acos(v) - v * Math.sqrt(1.0 - v * v));
}

export const N_HANKEL = 600;
const POIDS = new Map<number, [Float64Array, Float64Array, number]>();

function poids(d_sur_r0: number): [Float64Array, Float64Array, number] {
  let w = POIDS.get(d_sur_r0);
  if (!w) {
    const umax = d_sur_r0 <= 4.5 ? 1.0 : 4.5 / d_sur_r0;
    const u = new Float64Array(N_HANKEL + 1),
      p = new Float64Array(N_HANKEL + 1);
    for (let k = 0; k <= N_HANKEL; k++) {
      u[k] = (umax * k) / N_HANKEL;
      p[k] = ftm_telescope(u[k]!) * Math.exp(-COEF_FTM * (u[k]! * d_sur_r0) ** (5.0 / 3.0)) * u[k]!;
    }
    p[0]! *= 0.5;
    p[N_HANKEL]! *= 0.5;
    w = [u, p, umax / N_HANKEL];
    if (POIDS.size > 8) POIDS.clear();
    POIDS.set(d_sur_r0, w);
  }
  return w;
}

/** Profil de la pose longue (1 = pic de la tache d'Airy) à θ en λ/D. */
export function pose_longue(theta: number, d_sur_r0: number): number {
  const [u, p, h] = poids(d_sur_r0);
  let s = 0;
  for (let k = 0; k <= N_HANKEL; k++) s += j0(2.0 * Math.PI * theta * u[k]!) * p[k]!;
  return 8.0 * h * s;
}

export function fwhm_pose_longue(d_sur_r0: number): number {
  const i0 = pose_longue(0.0, d_sur_r0);
  let a = 0.0,
    b = 0.6 + 1.2 * Math.max(1.0, d_sur_r0);
  for (let k = 0; k < 44; k++) {
    const m = 0.5 * (a + b);
    if (pose_longue(m, d_sur_r0) > 0.5 * i0) a = m;
    else b = m;
  }
  return a + b;
}

const ANNEAUX = new Map<number, [Int32Array, Float64Array]>();

/** Profil moyen sur des anneaux d'une case (comme pupille.moyenne_azimutale). */
export function profil_moyen(image: Float64Array): [number, number][] {
  const L = Math.round(Math.sqrt(image.length));
  const demi = L >> 1;
  let a = ANNEAUX.get(demi);
  if (!a) {
    const k = new Int32Array(L * L);
    let kmax = 0;
    for (let i = 0; i < L; i++)
      for (let j = 0; j < L; j++) {
        const r = Math.floor(Math.hypot(i - demi, j - demi) + 0.5);
        k[i * L + j] = r;
        if (r > kmax) kmax = r;
      }
    const nb = new Float64Array(kmax + 1);
    for (const r of k) nb[r]! += 1;
    a = [k, nb];
    ANNEAUX.set(demi, a);
  }
  const [k, nb] = a;
  const somme = new Float64Array(nb.length);
  for (let o = 0; o < image.length; o++) somme[k[o]!]! += image[o]!;
  const out: [number, number][] = [];
  for (let r = 0; r < Math.min(demi, nb.length); r++) if (nb[r]! > 0) out.push([r, somme[r]! / nb[r]!]);
  return out;
}

export function fwhm_mesuree(image: Float64Array): number {
  const prof = profil_moyen(image);
  if (!prof.length || prof[0]![1] <= 0) return 0.0;
  const moitie = 0.5 * prof[0]![1];
  for (let k = 0; k + 1 < prof.length; k++) {
    const [r1, v1] = prof[k]!,
      [r2, v2] = prof[k + 1]!;
    if (v2 <= moitie && moitie < v1) return 2.0 * (r1 + ((v1 - moitie) / (v1 - v2)) * (r2 - r1));
  }
  return 0.0;
}

export function tau0_ms(r0l: number, vent: number): number {
  return vent > 0 ? (1000.0 * COEF_TAU0 * r0l) / vent : Infinity;
}
