/**
 * Spectrographe et résolution spectrale (jumeau de `coupole/modules/anim/spectrographe.py` de Coupole).
 *
 * Fente de largeur s, collimateur de focale f(coll), réseau de ρ traits par millimètre éclairé sur L sous l'incidence
 * α, caméra de focale f(cam).  Équation des réseaux m λ ρ = sin α + sin β ; N = ρ L traits, R = m N (critère de
 * Rayleigh) ; image de la fente Δλ = s cos α / (m ρ f(coll)).  Profil instrumental : rectangle de la fente convolué
 * par sinc²(π (λ − λ₀)/δ), δ = λ/(m N), calculé exactement avec le sinus intégral Si (série, puis fraction continue
 * de Numerical Recipes, Lentz).
 *
 * Valeurs publiées (vérifiées par SageMath : outils/verif_anim/spectrographe_verif.sage de Coupole) : longueurs d'onde
 * dans l'air du NIST (Na I, Hg I, H I, [N II], [O II]) ; deux raies à 0,32 nm et R = 1 000 / 4 000 (cours, II.54) ;
 * SOPHIE 75 000 (II.56), NARVAL 65 000 (II.57), FLAMES-GIRAFFE ≈ 13 000 (II.69) ; CODATA 2018, IUPAC.
 * Hypothèses (affichées) : optiques parfaites, raies infiniment fines, rapports [N II]/Hα et [O II] choisis.
 */

export const C_KMS = 299792.458;
export const K_B = 1.380649e-23;
export const U_KG = 1.6605390666e-27;
export const SEC_PAR_RAD = 648000.0 / Math.PI;
export const RAYLEIGH_CREUX = 8.0 / Math.PI ** 2;

export type Raie = readonly [number, number];
export const SOURCES: Readonly<Record<string, readonly Raie[]>> = {
  cours: [[499.84, 1.0], [500.16, 1.0]],
  sodium: [[588.995095, 1.0], [589.592424, 0.5]],
  mercure: [[576.961, 1.0], [579.067, 0.9]],
  halpha: [[654.805, 1.0 / 3.0 / 2.963], [656.279, 1.0], [658.345, 1.0 / 3.0]],
  oii: [[372.6032, 1.0], [372.8815, 1.5]],
};
export const PAIRES: Readonly<Record<string, readonly [number, number]>> = {
  cours: [0, 1], sodium: [0, 1], mercure: [0, 1], halpha: [1, 2], oii: [0, 1],
};
export const ELEMENTS: Readonly<Record<string, readonly [string, number] | null>> = {
  cours: null, sodium: null, mercure: null, halpha: ['H', 1.008], oii: ['O', 15.999],
};
export const T_NEBULEUSE = 1.0e4;
export const SOURCES_ORDRE = ['cours', 'sodium', 'mercure', 'halpha', 'oii'] as const;
export const INSTRUMENTS: readonly (readonly [string, number])[] = [['spectro_ohp', 75000.0], ['narval', 65000.0], ['giraffe', 13000.0]];
export const RESEAUX = [300, 600, 1200, 1800] as const;
export const TELESCOPES: readonly (readonly [string, number])[] = [['t193', 1.93], ['vlt', 8.2]];

const rad = (d: number): number => (d * Math.PI) / 180;
const deg = (r: number): number => (r * 180) / Math.PI;

/** Si(x) = ∫₀ˣ sin t / t dt (impaire) ; précision ≈ 1e-15. */
export function si(x: number): number {
  const t = Math.abs(x);
  if (t === 0) return 0;
  let res: number;
  if (t <= 2.0) {
    let s = 0;
    let terme = t;
    let k = 0;
    for (;;) {
      const contrib = terme / (2 * k + 1);
      s += contrib;
      if (Math.abs(contrib) < 1e-17 * Math.abs(s)) break;
      k += 1;
      terme *= (-t * t) / (2 * k * (2 * k + 1));
    }
    res = s;
  } else {
    let br = 1.0;
    let bi = t;
    let cr = 1.0 / 1e-300;
    let ci = 0.0;
    let den = br * br + bi * bi;
    let dr = br / den;
    let di = -bi / den;
    let hr = dr;
    let hi = di;
    for (let i = 2; i < 200; i++) {
      const a = -((i - 1) * (i - 1));
      br += 2.0;
      const xr = a * dr + br;
      const xi = a * di + bi;
      den = xr * xr + xi * xi;
      dr = xr / den;
      di = -xi / den;
      den = cr * cr + ci * ci;
      const ncr = br + (a * cr) / den;
      const nci = bi - (a * ci) / den;
      cr = ncr;
      ci = nci;
      const delr = cr * dr - ci * di;
      const deli = cr * di + ci * dr;
      const nhr = hr * delr - hi * deli;
      const nhi = hr * deli + hi * delr;
      hr = nhr;
      hi = nhi;
      if (Math.abs(delr - 1.0) + Math.abs(deli) < 1e-16) break;
    }
    const co = Math.cos(t);
    const sn = Math.sin(t);
    res = Math.PI / 2.0 + (co * hi - sn * hr);
  }
  return x > 0 ? res : -res;
}

function g(u: number): number {
  if (u === 0) return 0;
  const pu = Math.PI * u;
  if (Math.abs(pu) < 1e-4) return u - (pu * pu * u) / 9.0;
  return (si(2.0 * pu) - Math.sin(pu) ** 2 / pu) / Math.PI;
}

export function sinc2(u: number): number {
  if (u === 0) return 1.0;
  const x = Math.PI * u;
  return (Math.sin(x) / x) ** 2;
}

/** Profil instrumental en x = λ − λ₀ (nm) ; vaut 1 au centre si a → 0, son aire vaut δ. */
export function profil(x: number, a: number, delta: number): number {
  if (a < 1e-6 * delta) return sinc2(x / delta);
  return (delta / a) * (g((x + a / 2.0) / delta) - g((x - a / 2.0) / delta));
}

export function largeur_profil(a: number, delta: number): number {
  const p0 = profil(0.0, a, delta);
  let lo = 0.0;
  let hi = a / 2.0 + delta;
  for (let i = 0; i < 50; i++) {
    const mi = 0.5 * (lo + hi);
    if (profil(mi, a, delta) > 0.5 * p0) lo = mi;
    else hi = mi;
  }
  return lo + hi;
}

export interface Instrument {
  possible: boolean; beta: number; n: number; r_diff: number; delta: number; fente_nm: number; r_fente: number;
  fwhm: number; r_instr: number; faisceau: number; f_tel: number; fente_ciel: number; dv: number; dispersion: number;
  image_fente: number;
}

export function instrument(lam_nm: number, rho: number, m: number, alpha_deg: number, l_mm: number, s_um: number,
  f_coll: number, f_cam: number, d_tel: number): Instrument {
  const al = rad(alpha_deg);
  const sb = m * rho * lam_nm * 1e-6 - Math.sin(al);
  const possible = Math.abs(sb) <= 1.0;
  const beta = possible ? Math.asin(sb) : NaN;
  const n = rho * l_mm;
  const r_diff = m * n;
  const delta = lam_nm / r_diff;
  const a = ((s_um * 1e-3 * Math.cos(al)) / (m * rho * f_coll)) * 1e6;
  const fw = largeur_profil(a, delta);
  const w = l_mm * Math.cos(al);
  const n_tel = f_coll / w;
  const phi = ((s_um * 1e-3) / (n_tel * d_tel * 1000.0)) * SEC_PAR_RAD;
  const cb = Math.cos(beta);
  return {
    possible, beta: possible ? deg(beta) : NaN, n, r_diff, delta, fente_nm: a, r_fente: lam_nm / a, fwhm: fw,
    r_instr: lam_nm / fw, faisceau: w, f_tel: n_tel, fente_ciel: phi, dv: C_KMS / (lam_nm / fw),
    dispersion: possible ? (cb / (m * rho * f_cam)) * 1e6 : NaN,
    image_fente: possible ? (((s_um * f_cam) / f_coll) * Math.cos(al)) / cb : NaN,
  };
}

export function angle_sortie(lam_nm: number, rho: number, m: number, alpha_deg: number): number | null {
  const sb = m * rho * lam_nm * 1e-6 - Math.sin(rad(alpha_deg));
  return Math.abs(sb) <= 1.0 ? deg(Math.asin(sb)) : null;
}

export const raies = (source: string): readonly Raie[] => SOURCES[source]!;

export function paire(source: string): [number, number] {
  const [i, j] = PAIRES[source]!;
  const s = SOURCES[source]!;
  return [s[i]![0], s[j]![0]];
}

export function r_necessaire(source: string): number {
  const [l1, l2] = paire(source);
  return (0.5 * (l1 + l2)) / Math.abs(l2 - l1);
}

export function largeur_thermique(source: string): number | null {
  const e = ELEMENTS[source];
  if (!e) return null;
  const lam = paire(source)[0];
  const v = Math.sqrt((8.0 * Math.log(2.0) * K_B * T_NEBULEUSE) / (e[1] * U_KG));
  return (lam * v) / (C_KMS * 1000.0);
}

export function spectre(source: string, xs: readonly number[], a: number, delta: number): number[] {
  const rs = SOURCES[source]!;
  return xs.map((x) => {
    let s = 0;
    for (const [l, i] of rs) s += (i * profil(x - l, a, delta)) / delta;
    return s;
  });
}

export function fenetre(source: string, fwhm: number): [number, number] {
  const ls = SOURCES[source]!.map((r) => r[0]);
  const mn = Math.min(...ls);
  const mx = Math.max(...ls);
  const c = 0.5 * (mn + mx);
  const demi = 0.7 * (mx - mn) + 3.0 * fwhm;
  return [c - demi, c + demi];
}

export interface Separation { creux: number; x_min: number; etat: 'resolues' | 'a_peine' | 'confondues' }

export function separation(source: string, a: number, delta: number): Separation {
  const [l1, l2] = paire(source);
  const n = 64;
  const xs: number[] = [];
  for (let k = 0; k <= n; k++) xs.push(l1 + ((l2 - l1) * k) / n);
  const ys = spectre(source, xs, a, delta);
  let k = 1;
  for (let q = 2; q < n; q++) if (ys[q]! < ys[k]!) k = q;
  let lo = xs[k - 1]!;
  let hi = xs[k + 1]!;
  const gd = (Math.sqrt(5.0) - 1.0) / 2.0;
  for (let i = 0; i < 40; i++) {
    const c = hi - gd * (hi - lo);
    const d = lo + gd * (hi - lo);
    if (spectre(source, [c], a, delta)[0]! < spectre(source, [d], a, delta)[0]!) hi = d;
    else lo = c;
  }
  const xm = 0.5 * (lo + hi);
  const ym = spectre(source, [xm], a, delta)[0]!;
  const pic = Math.min(ys[0]!, ys[n]!);
  const creux = ym / pic;
  const etat = creux <= RAYLEIGH_CREUX ? 'resolues' : creux < 0.999 ? 'a_peine' : 'confondues';
  return { creux, x_min: xm, etat };
}

export function courbe_resolution(lam_nm: number, rho: number, m: number, alpha_deg: number, l_mm: number,
  f_coll: number, s_min = 5.0, s_max = 500.0, n = 40): [number, number, number][] {
  const al = rad(alpha_deg);
  const delta = lam_nm / (m * rho * l_mm);
  const out: [number, number, number][] = [];
  for (let k = 0; k <= n; k++) {
    const s = s_min * (s_max / s_min) ** (k / n);
    const a = ((s * 1e-3 * Math.cos(al)) / (m * rho * f_coll)) * 1e6;
    out.push([s, lam_nm / a, lam_nm / largeur_profil(a, delta)]);
  }
  return out;
}
