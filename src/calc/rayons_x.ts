/**
 * Télescopes X : l'incidence rasante (jumeau de `coupole/modules/anim/rayons_x.py` de Coupole).
 *
 * Indice n = 1 − δ − iβ, δ = rₑ λ² nₐ f₁/(2π), β = rₑ λ² nₐ f₂/(2π), facteurs f₁, f₂ de Henke, Gullikson et Davis
 * (1993) diffusés par le CXRO (donnees/genere/henke_au_ir.json, interpolés linéairement en ln E) ; réflectivité de
 * Fresnel exacte (polarisation s) ; angle critique θc ≈ √(2δ).  Constantes : rₑ (CODATA 2018), N_A, h, c, e exacts,
 * masses atomiques CIAAW, masses volumiques du CXRO.
 *
 * Optique de Wolter I à angles égaux (tan 4α = r₀/F) tracée exactement ; XMM-Newton (ESA : 58 coquilles d'or, focale
 * 7 500 mm, rayons 153 à 350 mm, longueur axiale 600 mm, épaisseur 0,47 à 1,07 mm) et Chandra (CXC, tableau 4.1 :
 * diamètres 1,23 / 0,99 / 0,87 / 0,65 m, 84 cm, focale 10,070 m, iridium).  Masque codé à une dimension : motif MURA
 * d'ordre 53, G = 2M − 1 (Goldwurm et al. 2003), IBIS : 11,2 mm à 3 200 mm (12′).
 * Vérifié par SageMath : outils/verif_anim/rayons_x_verif.sage de Coupole.  Hypothèses (affichées) : voir NOTICE.
 */
import HENKE from '../donnees/genere/henke_au_ir.json';
import { Aleatoire } from './pupille';

export const RE = 2.8179403262e-15;
export const NA = 6.02214076e23;
export const HC_EV_M = (6.62607015e-34 * 299792458.0) / 1.602176634e-19;
export const ARCMIN = Math.PI / 10800.0;

export const REVETEMENTS: Readonly<Record<string, { rho: number; A: number; Z: number }>> = {
  au: { rho: 19.32, A: 196.96657, Z: 79 },
  ir: { rho: 22.42, A: 192.217, Z: 77 },
};
export const ORDRE_REVETEMENTS = ['au', 'ir'] as const;
export const E_MIN = 100.0;
export const E_MAX = 12000.0;

interface Table { E: number[]; f1: number[]; f2: number[] }
const TABLE = HENKE as unknown as Record<string, Table>;

function bisect_right(a: number[], x: number): number {
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (x < a[mid]!) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

export function facteurs(rev: string, e_ev: number): [number, number] {
  const t = TABLE[rev]!;
  const E = t.E;
  const i = Math.min(Math.max(bisect_right(E, e_ev) - 1, 0), E.length - 2);
  const u = (Math.log(e_ev) - Math.log(E[i]!)) / (Math.log(E[i + 1]!) - Math.log(E[i]!));
  return [t.f1[i]! + u * (t.f1[i + 1]! - t.f1[i]!), t.f2[i]! + u * (t.f2[i + 1]! - t.f2[i]!)];
}

export function atomes_m3(rev: string): number {
  const m = REVETEMENTS[rev]!;
  return ((m.rho * 1000.0) / (m.A * 1e-3)) * NA;
}

export function longueur_onde_m(e_ev: number): number {
  return HC_EV_M / e_ev;
}

export function indice(rev: string, e_ev: number): [number, number] {
  const [f1, f2] = facteurs(rev, e_ev);
  const k = (RE * longueur_onde_m(e_ev) ** 2 * atomes_m3(rev)) / (2.0 * Math.PI);
  return [k * f1, k * f2];
}

export function angle_critique(rev: string, e_ev: number): number {
  return Math.sqrt(2.0 * Math.max(indice(rev, e_ev)[0], 0.0));
}

/** Racine principale d'un complexe a + ib. */
function racine(a: number, b: number): [number, number] {
  const r = Math.sqrt(a * a + b * b);
  const x = Math.sqrt(Math.max(0.0, (r + a) / 2.0));
  const y = Math.sqrt(Math.max(0.0, (r - a) / 2.0));
  return [x, b < 0 ? -y : y];
}

/** Fresnel, polarisation s, milieu épais d'indice 1 − δ − iβ, angle rasant θ (radians). */
export function reflectivite_n(delta: number, beta: number, theta: number): number {
  const nr = 1.0 - delta;
  const ni = -beta;
  const c = Math.cos(theta);
  const [wr, wi] = racine(nr * nr - ni * ni - c * c, 2.0 * nr * ni);
  const s = Math.sin(theta);
  const ar = s - wr;
  const br = s + wr;
  return (ar * ar + wi * wi) / (br * br + wi * wi);
}

export function reflectivite(rev: string, e_ev: number, theta: number): number {
  const [d, b] = indice(rev, e_ev);
  return reflectivite_n(d, b, theta);
}

export function energies(n: number, e0 = E_MIN, e1 = E_MAX): number[] {
  return Array.from({ length: n }, (_, k) => e0 * (e1 / e0) ** (k / (n - 1)));
}

// ------------------------------------------------------------------ optique de Wolter I
export interface Telescope {
  F: number; L: number; rev: string; publie: [number, number][];
  n?: number; r_min?: number; r_max?: number; t_min?: number; t_max?: number;
  diametres?: number[]; surface_libre?: number; cones_c?: number[]; cones_d?: number[];
}
export const TELESCOPES: Readonly<Record<string, Telescope>> = {
  xmm: { F: 7500.0, L: 300.0, n: 58, r_min: 153.0, r_max: 350.0, t_min: 0.47, t_max: 1.07, rev: 'au',
    publie: [[150.0, 1900.0], [2000.0, 1500.0], [7000.0, 900.0], [10000.0, 350.0]] },
  chandra: { F: 10070.0, L: 840.0, diametres: [1230.0, 990.0, 870.0, 650.0], rev: 'ir', surface_libre: 1145.0,
    publie: [[250.0, 800.0], [5000.0, 400.0], [8000.0, 100.0]],
    cones_c: [3.42, 2.75, 2.42, 1.8], cones_d: [3.5, 2.82, 2.49, 1.9] },
};
export const ORDRE_TELESCOPES = ['xmm', 'chandra'] as const;
export const SOUS_ANNEAUX = 4;

export interface Coquille {
  r0: number; F: number; L: number; alpha: number; q: number; zv: number; zp: number; zc: number; a: number;
  b2: number; r_entree: number;
}

export function coquille(r0: number, F: number, L: number): Coquille {
  const al = Math.atan(r0 / F) / 4.0;
  const q = (r0 * Math.tan(al)) / 2.0;
  const zv = F - (r0 * r0) / (4.0 * q);
  const zp = zv + q;
  const c = -zp / 2.0;
  const zc = zp / 2.0;
  const d1 = Math.hypot(r0, F - zp);
  const d2 = Math.hypot(r0, F);
  const a = (d1 - d2) / 2.0;
  return { r0, F, L, alpha: al, q, zv, zp, zc, a, b2: c * c - a * a, r_entree: Math.sqrt(r0 * r0 + 4.0 * q * L) };
}

export function coquille_entree(r_entree: number, F: number, L: number): Coquille {
  let r0 = r_entree;
  for (let k = 0; k < 100; k++) {
    const al = Math.atan(r0 / F) / 4.0;
    const nouveau = Math.sqrt(r_entree * r_entree - 2.0 * r0 * Math.tan(al) * L);
    if (Math.abs(nouveau - r0) < 1e-13 * r_entree) {
      r0 = nouveau;
      break;
    }
    r0 = nouveau;
  }
  return coquille(r0, F, L);
}

export function r_paraboloide(c: Coquille, z: number): number {
  return Math.sqrt(Math.max(4.0 * c.q * (z - c.zv), 0.0));
}

export function r_hyperboloide(c: Coquille, z: number): number {
  const u = (z - c.zc) / c.a;
  return Math.sqrt(Math.max(c.b2 * (u * u - 1.0), 0.0));
}

export interface Trace { z1: number; r1: number; z2: number; r2: number; a1: number; a2: number; sortie: number; dans_miroir: boolean }

export function tracer(c: Coquille, r: number): Trace | null {
  const q = c.q;
  const z1 = c.zv + (r * r) / (4.0 * q);
  const a1 = Math.atan((2.0 * q) / r);
  let dz = c.zp - z1;
  let dr = -r;
  const nd = Math.hypot(dz, dr);
  dz /= nd;
  dr /= nd;
  const a2_ = c.a * c.a;
  const b2 = c.b2;
  const zc = c.zc;
  const A = (dz * dz) / a2_ - (dr * dr) / b2;
  const B = (2.0 * (z1 - zc) * dz) / a2_ - (2.0 * r * dr) / b2;
  const C = (z1 - zc) ** 2 / a2_ - (r * r) / b2 - 1.0;
  const disc = B * B - 4.0 * A * C;
  if (disc < 0.0) return null;
  const sq = Math.sqrt(disc);
  const qq = -0.5 * (B + (B < 0 ? -sq : sq));
  const racines = [A ? qq / A : Infinity, qq ? C / qq : Infinity].filter((s) => s > 1e-9).sort((x, y) => x - y);
  for (const s of racines) {
    const z2 = z1 + s * dz;
    const r2 = r + s * dr;
    if (z2 > zc && r2 > 0.0) {
      const gz = (2.0 * (z2 - zc)) / a2_;
      const gr = (-2.0 * r2) / b2;
      const a2 = Math.asin(Math.abs(dz * gz + dr * gr) / Math.hypot(gz, gr));
      return { z1, r1: r, z2, r2, a1, a2, sortie: Math.atan2(r2, z2), dans_miroir: c.F - c.L <= z2 && z2 <= c.F + 1e-9 };
    }
  }
  return null;
}

export function epaisseur_xmm(r: number): number {
  const t = TELESCOPES.xmm!;
  return t.t_min! + ((t.t_max! - t.t_min!) * (r - t.r_min!)) / (t.r_max! - t.r_min!);
}

function xmm_empile(jeu: number): Coquille[] {
  const t = TELESCOPES.xmm!;
  const cs = [coquille_entree(t.r_min!, t.F, t.L)];
  for (let k = 0; k < t.n! - 1; k++) {
    const p = cs[cs.length - 1]!;
    cs.push(coquille(p.r_entree + epaisseur_xmm(p.r_entree) + jeu, t.F, t.L));
  }
  return cs;
}

const CACHE_COQUILLES = new Map<string, Coquille[]>();

/** Coquilles de l'intérieur vers l'extérieur. */
export function coquilles(tel: string): Coquille[] {
  const deja = CACHE_COQUILLES.get(tel);
  if (deja) return deja;
  const t = TELESCOPES[tel]!;
  let cs: Coquille[];
  if (tel === 'chandra') {
    cs = [...t.diametres!].sort((a, b) => a - b).map((d) => coquille_entree(d / 2.0, t.F, t.L));
  } else {
    // jeu (mm) tel que la dernière coquille ait r_max : méthode de la sécante
    let g0 = 0.0;
    let g1 = 1.0;
    let f0 = xmm_empile(g0)[t.n! - 1]!.r_entree - t.r_max!;
    let f1 = xmm_empile(g1)[t.n! - 1]!.r_entree - t.r_max!;
    for (let k = 0; k < 30; k++) {
      if (f1 === f0) break;
      const g2 = g1 - (f1 * (g1 - g0)) / (f1 - f0);
      g0 = g1;
      f0 = f1;
      g1 = g2;
      f1 = xmm_empile(g1)[t.n! - 1]!.r_entree - t.r_max!;
      if (Math.abs(f1) < 1e-11) break;
    }
    cs = xmm_empile(g1);
  }
  CACHE_COQUILLES.set(tel, cs);
  return cs;
}

export function jeu_xmm(): number {
  const cs = coquilles('xmm');
  return cs[1]!.r0 - cs[0]!.r_entree - epaisseur_xmm(cs[0]!.r_entree);
}

const CACHE_ANNEAUX = new Map<string, [number, number, number][]>();

/** (aire en mm², α₁, α₂) des sous-anneaux d'entrée non masqués par la coquille intérieure (sur l'axe). */
export function anneaux(tel: string): [number, number, number][] {
  const deja = CACHE_ANNEAUX.get(tel);
  if (deja) return deja;
  const out: [number, number, number][] = [];
  let bord = 0.0;
  for (const c of coquilles(tel)) {
    const r_in = Math.max(c.r0, bord);
    const r_out = c.r_entree;
    for (let k = 0; k < SOUS_ANNEAUX; k++) {
      const ra = r_in + ((r_out - r_in) * k) / SOUS_ANNEAUX;
      const rb = r_in + ((r_out - r_in) * (k + 1)) / SOUS_ANNEAUX;
      const t = tracer(c, 0.5 * (ra + rb))!;
      out.push([Math.PI * (rb * rb - ra * ra), t.a1, t.a2]);
    }
    bord = r_out + (tel === 'xmm' ? epaisseur_xmm(r_out) : 0.0);
  }
  CACHE_ANNEAUX.set(tel, out);
  return out;
}

export function surface_geometrique(tel: string): number {
  let s = 0.0;
  for (const [a] of anneaux(tel)) s += a;
  return s / 100.0;
}

export function surface_efficace(tel: string, rev: string, e_ev: number): number {
  const [d, b] = indice(rev, e_ev);
  let s = 0.0;
  for (const [a, a1, a2] of anneaux(tel)) s += a * reflectivite_n(d, b, a1) * reflectivite_n(d, b, a2);
  return s / 100.0;
}

const CACHE_COURBES = new Map<string, [number, number][]>();

export function courbe_surface(tel: string, rev: string, n = 120): [number, number][] {
  const cle = `${tel},${rev},${n}`;
  const deja = CACHE_COURBES.get(cle);
  if (deja) return deja;
  const c = energies(n).map((e) => [e, surface_efficace(tel, rev, e)] as [number, number]);
  CACHE_COURBES.set(cle, c);
  return c;
}

export function angles_coquilles(tel: string): number[] {
  return coquilles(tel).map((c) => c.alpha / ARCMIN);
}

export function cones_sortie(tel: string): [number, number][] {
  return [...coquilles(tel)].reverse().map((c) => {
    const h = tracer(c, c.r_entree * (1 - 1e-12))!;
    const b = tracer(c, c.r0 * (1 + 1e-12))!;
    return [(h.sortie * 180) / Math.PI, (b.sortie * 180) / Math.PI] as [number, number];
  });
}

// ------------------------------------------------------------------ masque codé (une dimension)
export const P_MURA = 53;
export const H_IBIS = 11.2;
export const L_IBIS = 3200.0;

/** a mod p, toujours dans [0, p). */
export function mod(a: number, p: number): number {
  return ((a % p) + p) % p;
}

export function motif_mura(p = P_MURA): number[] {
  const rq = new Set<number>();
  for (let i = 1; i < p; i++) rq.add((i * i) % p);
  return [0, ...Array.from({ length: p - 1 }, (_, k) => (rq.has(k + 1) ? 1 : 0))];
}

export function decodage(m: number[]): number[] {
  return [1, ...m.slice(1).map((x) => 2 * x - 1)];
}

export function resolution_arcmin(h = H_IBIS, l = L_IBIS): number {
  return Math.atan(h / l) / ARCMIN;
}

export function ombre(sources: [number, number][], fond: number, p = P_MURA): number[] {
  const m = motif_mura(p);
  return Array.from({ length: p }, (_, j) => {
    let s = 0;
    for (const [k, f] of sources) s += f * m[mod(j + k, p)]!;
    return fond + s;
  });
}

export function bruiter(d: number[], graine: number): number[] {
  const g = new Aleatoire(graine);
  return d.map((x) => Math.max(0.0, x + Math.sqrt(x) * g.gauss()));
}

export function correler(d: number[], p = P_MURA): number[] {
  const g = decodage(motif_mura(p));
  return Array.from({ length: p }, (_, k) => {
    let s = 0;
    for (let j = 0; j < p; j++) s += d[j]! * g[(j + k) % p]!;
    return s;
  });
}

export function distance_cyclique(a: number, b: number, p = P_MURA): number {
  const d = mod(a - b, p);
  return Math.min(d, p - d);
}

export function reconstruire(d: number[], p = P_MURA): number[] {
  const c = correler(d, p);
  const s = [...c].sort((x, y) => x - y);
  const med = 0.5 * (s[(p - 1) >> 1]! + s[p >> 1]!);
  const n_ouverts = motif_mura(p).reduce((x, y) => x + y, 0);
  return c.map((x) => (x - med) / n_ouverts);
}

export const SCENES: Readonly<Record<string, [number, number][]>> = {
  une: [[0, 1.0]],
  deux: [[0, 1.0], [7, 0.5]],
  trois: [[0, 1.0], [-9, 0.6], [15, 0.3]],
};
export const ORDRE_SCENES = ['une', 'deux', 'trois'] as const;

export function scene(cle: string, decalage: number, coups: number): [number, number][] {
  return SCENES[cle]!.map(([k, f], i) => {
    const kk = k + (i === 0 ? decalage : 0);
    return [mod(kk + (P_MURA >> 1), P_MURA) - (P_MURA >> 1), f * coups] as [number, number];
  });
}
