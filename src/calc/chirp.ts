/**
 * Ondes gravitationnelles : le chirp d'une coalescence (jumeau de `coupole/modules/anim/chirp.py` de Coupole).
 *
 * À l'ordre quadrupolaire, tout ne dépend que de la masse de chirp ℳ = (m₁ m₂)^(3/5)/(m₁ + m₂)^(1/5) :
 * ḟ = (96/5) π^(8/3) (Gℳ/c³)^(5/3) f^(11/3) (PRL 116, 061102, éq. 1), temps restant τ = (5/256) (Gℳ/c³)^(−5/3)
 * (π f)^(−8/3), phase Φ = −2 (τ/(5 Gℳ/c³))^(5/8), amplitude de face h = 4 (Gℳ/c²)^(5/3) (π f/c)^(2/3)/D, séparation
 * (Kepler, orbite de fréquence f/2), arrêt à la dernière orbite stable f = c³/(6^(3/2) π G M).
 *
 * Valeurs publiées (vérifiées par SageMath : outils/verif_anim/chirp_verif.sage de Coupole) : GW150914 (PRL 116,
 * 061102 et 241102), GW170817 (PRL 119, 161101) ; GM☉ (UAI 2015 B3), parsec (UAI 2015 B2).
 * Hypothèses (affichées) : orbite circulaire, ni spins ni termes post-newtoniens, arrêt à la dernière orbite stable.
 */

export const GM_SOLEIL = 1.3271244e20;
export const C = 299792458.0;
export const PC = 3.0856775814913673e16;
export const T_SOLEIL = GM_SOLEIL / C ** 3;
export const L_SOLEIL = GM_SOLEIL / C ** 2;
export const BRAS_LIGO = 4000.0;
export const BANDE = [30.0, 2048.0] as const;
export const BANDE_SENSIBLE = [100.0, 300.0] as const;

export interface Evenement {
  mc: number; mc_source: number; m_tot: number; m1: number | null; m2: number | null; d: number; z: number;
}
export const EVENEMENTS: Readonly<Record<string, Evenement>> = {
  gw150914: { mc: 30.4, mc_source: 28.0, m_tot: 70.6, m1: 35.8, m2: 29.1, d: 410.0, z: 0.09 },
  gw170817: { mc: 1.1977, mc_source: 1.188, m_tot: 2.74 * 1.008, m1: null, m2: null, d: 40.0, z: 0.008 },
};
export const ORDRE = ['gw150914', 'gw170817', 'libre'] as const;

export function masse_chirp(m1: number, m2: number): number {
  return (m1 * m2) ** 0.6 / (m1 + m2) ** 0.2;
}

export function tau_de_f(f: number, mc: number): number {
  return (5.0 / 256.0) * (T_SOLEIL * mc) ** (-5.0 / 3.0) * (Math.PI * f) ** (-8.0 / 3.0);
}

export function f_de_tau(tau: number, mc: number): number {
  return ((5.0 / (256.0 * tau)) ** 0.375 * (T_SOLEIL * mc) ** -0.625) / Math.PI;
}

export function fdot(f: number, mc: number): number {
  return (96.0 / 5.0) * Math.PI ** (8.0 / 3.0) * (T_SOLEIL * mc) ** (5.0 / 3.0) * f ** (11.0 / 3.0);
}

export function phase(tau: number, mc: number): number {
  return -2.0 * (tau / (5.0 * T_SOLEIL * mc)) ** 0.625;
}

export function cycles(f1: number, f2: number, mc: number): number {
  return ((T_SOLEIL * mc) ** (-5.0 / 3.0) * (f1 ** (-5.0 / 3.0) - f2 ** (-5.0 / 3.0))) / (32.0 * Math.PI ** (8.0 / 3.0));
}

export function amplitude(f: number, mc: number, d_mpc: number): number {
  return (4.0 * (L_SOLEIL * mc) ** (5.0 / 3.0) * ((Math.PI * f) / C) ** (2.0 / 3.0)) / (d_mpc * 1e6 * PC);
}

export function separation_km(f: number, m_tot: number): number {
  return ((GM_SOLEIL * m_tot) / (Math.PI * f) ** 2) ** (1.0 / 3.0) / 1000.0;
}

export function f_isco(m_tot: number): number {
  return 1.0 / (6.0 ** 1.5 * Math.PI * T_SOLEIL * m_tot);
}

export function rayon_schwarzschild_km(m: number): number {
  return (2.0 * L_SOLEIL * m) / 1000.0;
}

export interface Systeme { mc: number; m_tot: number; d: number; z: number }
export function systeme(cle: string, m1: number, m2: number, d_mpc: number): Systeme {
  const e = EVENEMENTS[cle];
  if (e) return { mc: e.mc, m_tot: e.m_tot, d: e.d, z: e.z };
  return { mc: masse_chirp(m1, m2), m_tot: m1 + m2, d: d_mpc, z: 0.0 };
}

export interface Etat {
  possible: boolean; f_isco: number; tau0?: number; tau_isco?: number; tau?: number; f?: number; h?: number;
  a?: number; a_isco?: number; cycles?: number; cycles_total?: number; fdot?: number;
}

export function etat(mc: number, m_tot: number, d_mpc: number, f0: number, x: number): Etat {
  const fi = f_isco(m_tot);
  if (f0 >= fi) return { possible: false, f_isco: fi };
  const t0 = tau_de_f(f0, mc);
  const t1 = tau_de_f(fi, mc);
  const tau = t0 - x * (t0 - t1);
  const f = f_de_tau(tau, mc);
  return {
    possible: true, f_isco: fi, tau0: t0, tau_isco: t1, tau, f, h: amplitude(f, mc, d_mpc), a: separation_km(f, m_tot),
    a_isco: separation_km(fi, m_tot), cycles: cycles(f, fi, mc), cycles_total: cycles(f0, fi, mc), fdot: fdot(f, mc),
  };
}

export function dans_la_bande(mc: number, m_tot: number): [number, number] {
  const fi = Math.min(f_isco(m_tot), BANDE[1]);
  if (fi <= BANDE[0]) return [0.0, 0.0];
  return [tau_de_f(BANDE[0], mc) - tau_de_f(fi, mc), cycles(BANDE[0], fi, mc)];
}

export function forme_onde(mc: number, m_tot: number, d_mpc: number, f0: number, n: number): [number, number][] {
  const fi = f_isco(m_tot);
  if (f0 >= fi) return [];
  const t0 = tau_de_f(f0, mc);
  const t1 = tau_de_f(fi, mc);
  const out: [number, number][] = [];
  for (let k = 0; k <= n; k++) {
    const tau = t0 - ((t0 - t1) * k) / n;
    const f = f_de_tau(tau, mc);
    out.push([t1 - tau, amplitude(f, mc, d_mpc) * Math.cos(phase(tau, mc))]);
  }
  return out;
}

export function piste(mc: number, m_tot: number, f_min: number, n: number): [number, number][] {
  const fi = f_isco(m_tot);
  if (f_min >= fi) return [];
  const out: [number, number][] = [];
  for (let k = 0; k <= n; k++) {
    const f = f_min * (fi / f_min) ** (k / n);
    out.push([tau_de_f(f, mc), f]);
  }
  return out;
}
