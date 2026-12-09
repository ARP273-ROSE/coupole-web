/**
 * Simulation numérique : pas de temps et stabilité (jumeau de `coupole/modules/anim/simulation_num.py` de Coupole).
 *
 * 1. Orbite de Kepler (GM = 1, a = 1, période 2π, départ au péricentre) ou oscillateur harmonique (ω = 1) intégrés à
 *    pas fixe h = 2π/N : Euler explicite (ordre 1), Euler symplectique (ordre 1), saute-mouton « kick-drift-kick »
 *    (ordre 2), Runge-Kutta 4.  Solution exacte par l'équation de Kepler.  Oscillateur : |λ| = √(1 + h²) pour Euler,
 *    stabilité pour h ≤ 2 (schémas symplectiques), h ≤ 2√2 (RK4) (Hairer, Lubich et Wanner 2003).
 * 2. Advection u_t + c u_x = 0 sur une grille périodique, nombre de Courant C = c Δt/Δx : décentré amont,
 *    Lax-Friedrichs, Lax-Wendroff, centré (FTCS) ; facteurs de von Neumann ; stabilité pour C ≤ 1 (Courant,
 *    Friedrichs et Lewy 1928), FTCS toujours instable.
 * Coût d'une simulation explicite en dimension d : N^(d+1) (N⁴ en 3D, cours).  Vérifié par SageMath :
 * outils/verif_anim/simulation_num_verif.sage de Coupole.
 */
import { resoudre_kepler } from './astro';

export const SCHEMAS = ['euler', 'symplectique', 'leapfrog', 'rk4'] as const;
export type Schema = (typeof SCHEMAS)[number];
export const ORDRES: Readonly<Record<Schema, number>> = { euler: 1, symplectique: 1, leapfrog: 2, rk4: 4 };
export const SYSTEMES = ['kepler', 'oscillateur'] as const;
export const DEUX_PI = 2.0 * Math.PI;
export const N_GRILLE = [4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048];

export type Etat = [number, number, number, number];
type Acc = (x: number, y: number) => [number, number];

function acc_de(systeme: string): Acc {
  if (systeme === 'kepler') {
    return (x, y) => {
      const r2 = x * x + y * y;
      const k = -1.0 / (r2 * Math.sqrt(r2));
      return [k * x, k * y];
    };
  }
  return (x, y) => [-x, -y];
}

export function depart(systeme: string, e: number): Etat {
  if (systeme === 'kepler') return [1.0 - e, 0.0, 0.0, Math.sqrt((1.0 + e) / (1.0 - e))];
  return [1.0, 0.0, 0.0, 0.0];
}

export function exact(systeme: string, e: number, t: number): Etat {
  if (systeme === 'kepler') {
    const E = resoudre_kepler(t, e);
    const c = Math.cos(E);
    const s = Math.sin(E);
    const f = Math.sqrt(1.0 - e * e);
    const ed = 1.0 / (1.0 - e * c);
    return [c - e, f * s, -s * ed, f * c * ed];
  }
  return [Math.cos(t), 0.0, -Math.sin(t), 0.0];
}

export function energie(systeme: string, s: Etat): number {
  const [x, y, vx, vy] = s;
  if (systeme === 'kepler') return 0.5 * (vx * vx + vy * vy) - 1.0 / Math.sqrt(x * x + y * y);
  return 0.5 * (vx * vx + vy * vy + x * x + y * y);
}

export function pas(schema: string, s: Etat, h: number, acc: Acc): Etat {
  let [x, y, vx, vy] = s;
  if (schema === 'euler') {
    const [ax, ay] = acc(x, y);
    return [x + h * vx, y + h * vy, vx + h * ax, vy + h * ay];
  }
  if (schema === 'symplectique') {
    const [ax, ay] = acc(x, y);
    vx += h * ax;
    vy += h * ay;
    return [x + h * vx, y + h * vy, vx, vy];
  }
  if (schema === 'leapfrog') {
    let [ax, ay] = acc(x, y);
    vx += 0.5 * h * ax;
    vy += 0.5 * h * ay;
    x += h * vx;
    y += h * vy;
    [ax, ay] = acc(x, y);
    return [x, y, vx + 0.5 * h * ax, vy + 0.5 * h * ay];
  }
  const [a1x, a1y] = acc(x, y);
  const x2 = x + 0.5 * h * vx, y2 = y + 0.5 * h * vy, v2x = vx + 0.5 * h * a1x, v2y = vy + 0.5 * h * a1y;
  const [a2x, a2y] = acc(x2, y2);
  const x3 = x + 0.5 * h * v2x, y3 = y + 0.5 * h * v2y, v3x = vx + 0.5 * h * a2x, v3y = vy + 0.5 * h * a2y;
  const [a3x, a3y] = acc(x3, y3);
  const x4 = x + h * v3x, y4 = y + h * v3y, v4x = vx + h * a3x, v4y = vy + h * a3y;
  const [a4x, a4y] = acc(x4, y4);
  return [
    x + (h / 6.0) * (vx + 2.0 * v2x + 2.0 * v3x + v4x), y + (h / 6.0) * (vy + 2.0 * v2y + 2.0 * v3y + v4y),
    vx + (h / 6.0) * (a1x + 2.0 * a2x + 2.0 * a3x + a4x), vy + (h / 6.0) * (a1y + 2.0 * a2y + 2.0 * a3y + a4y),
  ];
}

export const LIMITE = 1e6;

/** États après 0, 1, …, n pas (h = 2π/N, n = ⌈N × périodes⌉) ; s'arrête si la solution diverge. */
export function integrer(systeme: string, schema: string, e: number, n_periode: number, periodes: number): Etat[] {
  const h = DEUX_PI / n_periode;
  const n = Math.ceil(n_periode * periodes - 1e-9);
  const acc = acc_de(systeme);
  let s = depart(systeme, e);
  const out: Etat[] = [s];
  for (let k = 0; k < n; k++) {
    s = pas(schema, s, h, acc);
    if (!s.every((v) => Number.isFinite(v) && Math.abs(v) < LIMITE)
      || (systeme === 'kepler' && s[0] * s[0] + s[1] * s[1] < 1e-12)) break;
    out.push(s);
  }
  return out;
}

export function ecart_position(systeme: string, e: number, s: Etat, t: number): number {
  const [x, y, vx] = exact(systeme, e, t);
  if (systeme === 'kepler') return Math.hypot(s[0] - x, s[1] - y);
  return Math.hypot(s[0] - x, s[2] - vx);
}

export function erreur_une_periode(systeme: string, schema: string, e: number, n_periode: number): number {
  const tr = integrer(systeme, schema, e, n_periode, 1.0);
  if (tr.length < n_periode + 1) return Infinity;
  return ecart_position(systeme, e, tr[tr.length - 1]!, DEUX_PI);
}

export function derive_energie(systeme: string, tr: Etat[]): number[] {
  const e0 = energie(systeme, tr[0]!);
  return tr.map((s) => Math.abs(energie(systeme, s) - e0) / Math.abs(e0));
}

export function matrice_oscillateur(schema: string, h: number): [[number, number], [number, number]] {
  if (schema === 'euler') return [[1.0, h], [-h, 1.0]];
  if (schema === 'symplectique') return [[1.0 - h * h, h], [-h, 1.0]];
  if (schema === 'leapfrog') return [[1.0 - (h * h) / 2.0, h], [-h * (1.0 - (h * h) / 4.0), 1.0 - (h * h) / 2.0]];
  const a = 1.0 - (h * h) / 2.0 + h ** 4 / 24.0;
  const b = h - h ** 3 / 6.0;
  return [[a, b], [-b, a]];
}

export function rayon_spectral(schema: string, h: number): number {
  const [[a, b], [c, d]] = matrice_oscillateur(schema, h);
  const tr = a + d;
  const det = a * d - b * c;
  const disc = (tr * tr) / 4.0 - det;
  if (disc >= 0.0) {
    const r = Math.sqrt(disc);
    return Math.max(Math.abs(tr / 2.0 + r), Math.abs(tr / 2.0 - r));
  }
  return Math.sqrt(det);
}

export const H_LIMITE: Readonly<Record<Schema, number>> = { euler: 0.0, symplectique: 2.0, leapfrog: 2.0, rk4: 2.0 * Math.sqrt(2.0) };

// ------------------------------------------------------------------ advection
export const SCHEMAS_ADV = ['amont', 'lax_friedrichs', 'lax_wendroff', 'ftcs'] as const;
export const PROFILS = ['gauss', 'creneau'] as const;
export const EXPLOSION = 1e8;

function mod1(x: number): number {
  return x - Math.floor(x);
}

export function profil(cle: string, x: number): number {
  const xx = mod1(x);
  if (cle === 'gauss') {
    const d = mod1(xx - 0.3 + 0.5) - 0.5;
    return Math.exp(-((d / 0.06) ** 2));
  }
  return xx > 0.2 && xx < 0.4 ? 1.0 : 0.0;
}

export function centres(n: number): number[] {
  return Array.from({ length: n }, (_, i) => (i + 0.5) / n);
}

export function pas_advection(schema: string, u: readonly number[], c: number): number[] {
  const n = u.length;
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const ui = u[i]!;
    const up = u[i + 1 < n ? i + 1 : 0]!;
    const um = u[i > 0 ? i - 1 : n - 1]!;
    if (schema === 'amont') out[i] = ui - c * (ui - um);
    else if (schema === 'lax_friedrichs') out[i] = 0.5 * (up + um) - 0.5 * c * (up - um);
    else if (schema === 'lax_wendroff') out[i] = ui - 0.5 * c * (up - um) + 0.5 * c * c * (up - 2.0 * ui + um);
    else out[i] = ui - 0.5 * c * (up - um);
  }
  return out;
}

/** |g(θ)| (von Neumann). */
export function amplification(schema: string, c: number, theta: number): number {
  const co = Math.cos(theta);
  const si = Math.sin(theta);
  if (schema === 'amont') return Math.hypot(1.0 - c * (1.0 - co), -c * si);
  if (schema === 'lax_friedrichs') return Math.hypot(co, -c * si);
  if (schema === 'lax_wendroff') return Math.hypot(1.0 - c * c * (1.0 - co), -c * si);
  return Math.hypot(1.0, -c * si);
}

export function amplification_max(schema: string, c: number, n = 721): number {
  let m = 0;
  for (let k = 0; k < n; k++) m = Math.max(m, amplification(schema, c, (Math.PI * k) / (n - 1)));
  return m;
}

export function pas_pour(n: number, c: number, traversees: number): number {
  return Math.ceil((traversees * n) / c - 1e-9);
}

export class Advection {
  readonly x: number[];
  u: number[];
  readonly masse0: number;
  k = 0;
  explose: number | null = null;

  readonly profil: string;

  constructor(readonly schema: string, prof: string, readonly n: number, readonly c: number) {
    this.profil = prof;
    this.x = centres(n);
    this.u = this.x.map((x) => profil(prof, x));
    this.masse0 = somme(this.u);
  }

  get t(): number {
    return (this.k * this.c) / this.n;
  }

  avancer_jusqua(k: number): void {
    while (this.k < k && this.explose === null) {
      this.u = pas_advection(this.schema, this.u, this.c);
      this.k += 1;
      const m = this.maximum();
      if (!(m <= EXPLOSION)) this.explose = this.k;     // NaN ou ∞ compris
    }
  }

  exacte(): number[] {
    return this.x.map((x) => profil(this.profil, x - this.t));
  }

  erreur(): number {
    const ex = this.exacte();
    let s = 0;
    for (let i = 0; i < this.n; i++) s += (this.u[i]! - ex[i]!) ** 2;
    return Math.sqrt(s / this.n);
  }

  maximum(): number {
    let m = 0;
    for (const v of this.u) m = Math.max(m, Math.abs(v));
    return m;
  }

  masse(): number {
    return somme(this.u);
  }
}

function somme(a: number[]): number {
  let s = 0;
  for (const v of a) s += v;
  return s;
}

export function cout_relatif(n: number, d: number): number {
  return n ** (d + 1);
}

export function gain_resolution(facteur: number, d: number): number {
  return facteur ** (1.0 / (d + 1));
}
