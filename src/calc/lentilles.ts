/**
 * Lentilles, chromatisme et rapport f/D (jumeau de `coupole/modules/anim/lentilles.py` de Coupole) : indices de
 * Sellmeier de deux verres SCHOTT, focales d'une lentille mince simple et d'un doublet achromatique accolé, spectre
 * secondaire ; échelle, échantillonnage et signal par pixel selon le rapport f/D.
 *
 * Valeurs publiées (vérifiées par SageMath : outils/verif_anim/lentilles_verif.sage de Coupole) : coefficients de
 * Sellmeier, n(d) et ν(d) de N-BK7 et F2 (catalogue SCHOTT, fichier schott_2017-01-20b.agf) ; raies g, F, e, d, C ;
 * échelle 206 265″/f et l'exemple 250 mm à f/8 avec des pixels de 3,76 µm (cours « Ondes et instruments »,
 * transparents II.37 et II.51).  Hypothèses (affichées) : lentilles minces, rayons paraxiaux ; étoile gaussienne
 * centrée sur un pixel, seeing et diffraction ajoutés en quadrature.
 */

export const SEC_PAR_RAD = 648000.0 / Math.PI;

// n² − 1 = B1 λ²/(λ² − C1) + B2 λ²/(λ² − C2) + B3 λ²/(λ² − C3), λ en µm, C en µm² (ordre B1, C1, B2, C2, B3, C3)
export const SELLMEIER: Readonly<Record<string, readonly number[]>> = {
  nbk7: [1.03961212, 0.00600069867, 0.231792344, 0.0200179144, 1.01046945, 103.560653],
  f2: [1.34533359, 0.00997743871, 0.209073176, 0.0470450767, 0.937357162, 111.886764],
};
export const CATALOGUE: Readonly<Record<string, readonly [number, number]>> = { nbk7: [1.5168, 64.17], f2: [1.62004, 36.37] };
export const VERRES = ['nbk7', 'f2'] as const;
export const RAIES: Readonly<Record<string, number>> = { g: 435.8343, F: 486.1327, e: 546.074, d: 587.5618, C: 656.2725 };
export const LENTILLES = ['nbk7', 'f2', 'doublet'] as const;
export const LAMBDA_MIN = 400.0;
export const LAMBDA_MAX = 750.0;
export const AIRY_FWHM = 1.02899397;
export const REFERENCE_FD: readonly [number, number, number] = [250.0, 8.0, 3.76];

/** Fonction d'erreur, précise à la double précision : série à termes positifs e^(−x²) Σ 2ⁿ x^(2n+1)/(2n+1)!! */
export function erf(x: number): number {
  const t = Math.abs(x);
  if (t === 0) return 0;
  if (t > 6.0) return x > 0 ? 1 : -1;
  let terme = t;
  let s = t;
  for (let n = 1; n < 400; n++) {
    terme *= (2 * t * t) / (2 * n + 1);
    s += terme;
    if (terme < 1e-17 * s) break;
  }
  const r = (2 / Math.sqrt(Math.PI)) * Math.exp(-t * t) * s;
  return x > 0 ? r : -r;
}

export function indice(verre: string, lam_nm: number): number {
  const [b1, c1, b2, c2, b3, c3] = SELLMEIER[verre]! as [number, number, number, number, number, number];
  const l2 = (lam_nm / 1000.0) ** 2;
  return Math.sqrt(1.0 + (b1 * l2) / (l2 - c1) + (b2 * l2) / (l2 - c2) + (b3 * l2) / (l2 - c3));
}

export function abbe(verre: string): number {
  return (indice(verre, RAIES.d!) - 1.0) / (indice(verre, RAIES.F!) - indice(verre, RAIES.C!));
}

export function partielle(verre: string): number {
  const nf = indice(verre, RAIES.F!);
  const nc = indice(verre, RAIES.C!);
  return (indice(verre, RAIES.g!) - nf) / (nf - nc);
}

/** Courbures K = 1/R₁ − 1/R₂ (1/mm) ; doublet : F et C au même foyer, focale f(d) voulue. */
export function courbures(lentille: string, f_d: number): number[] {
  if (lentille !== 'doublet') return [1.0 / ((indice(lentille, RAIES.d!) - 1.0) * f_d)];
  const a1 = indice('nbk7', RAIES.F!) - indice('nbk7', RAIES.C!);
  const a2 = indice('f2', RAIES.F!) - indice('f2', RAIES.C!);
  const n1 = indice('nbk7', RAIES.d!) - 1.0;
  const n2 = indice('f2', RAIES.d!) - 1.0;
  const k1 = ((1.0 / f_d) * a2) / (a2 * n1 - a1 * n2);
  const k2 = (-a1 * k1) / a2;
  return [k1, k2];
}

export function focale(lentille: string, f_d: number, lam_nm: number): number {
  const k = courbures(lentille, f_d);
  if (lentille !== 'doublet') return 1.0 / ((indice(lentille, lam_nm) - 1.0) * k[0]!);
  return 1.0 / ((indice('nbk7', lam_nm) - 1.0) * k[0]! + (indice('f2', lam_nm) - 1.0) * k[1]!);
}

export function courbe_decalage(lentille: string, f_d: number, n = 140): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const l = LAMBDA_MIN + ((LAMBDA_MAX - LAMBDA_MIN) * i) / n;
    out.push([l, focale(lentille, f_d, l) - f_d]);
  }
  return out;
}

export function lambda_focale_min(lentille: string, f_d: number): number {
  if (lentille !== 'doublet') return LAMBDA_MIN;
  let a = 450.0;
  let b = 650.0;
  const g = (Math.sqrt(5.0) - 1.0) / 2.0;
  let c = b - g * (b - a);
  let d = a + g * (b - a);
  let fc = focale(lentille, f_d, c);
  let fd = focale(lentille, f_d, d);
  for (let i = 0; i < 80; i++) {
    if (fc < fd) {
      b = d; d = c; fd = fc;
      c = b - g * (b - a);
      fc = focale(lentille, f_d, c);
    } else {
      a = c; c = d; fc = fd;
      d = a + g * (b - a);
      fd = focale(lentille, f_d, d);
    }
  }
  return (a + b) / 2.0;
}

export interface Chromatisme {
  f: Record<string, number>; ecart_fc: number; secondaire: number; lambda_min: number; f_min: number;
  taches_um: Record<string, number>; tache_um: number; tache_sec: number; airy_sec: number; f_sur_d: number;
}

export function chromatisme(lentille: string, f_d: number, d_mm: number): Chromatisme {
  const f: Record<string, number> = {};
  for (const k of ['g', 'F', 'e', 'd', 'C']) f[k] = focale(lentille, f_d, RAIES[k]!);
  const taches: Record<string, number> = {};
  for (const k of ['F', 'C']) taches[k] = ((d_mm * Math.abs(f[k]! - f_d)) / f[k]!) * 1000.0;
  const tache = Math.max(taches.F!, taches.C!);
  const lmin = lambda_focale_min(lentille, f_d);
  return {
    f, ecart_fc: f.C! - f.F!, secondaire: f.F! - f_d, lambda_min: lmin, f_min: focale(lentille, f_d, lmin),
    taches_um: taches, tache_um: tache, tache_sec: (tache / 1000.0 / f_d) * SEC_PAR_RAD,
    airy_sec: ((2.44 * RAIES.d! * 1e-6) / d_mm) * SEC_PAR_RAD, f_sur_d: f_d / d_mm,
  };
}

export const echelle_sec_mm = (f_mm: number): number => SEC_PAR_RAD / f_mm;
export const echantillonnage = (p_um: number, f_mm: number): number => (SEC_PAR_RAD * p_um * 1e-3) / f_mm;
export const diffraction_sec = (lam_nm: number, d_mm: number): number => (SEC_PAR_RAD * lam_nm * 1e-6) / d_mm;
export const largeur_etoile = (seeing: number, lam_nm: number, d_mm: number): number =>
  Math.hypot(seeing, AIRY_FWHM * diffraction_sec(lam_nm, d_mm));

export function part_pixel_central(p_sec: number, fwhm_sec: number): number {
  const sigma = fwhm_sec / (2.0 * Math.sqrt(2.0 * Math.log(2.0)));
  return erf(p_sec / (2.0 * Math.sqrt(2.0) * sigma)) ** 2;
}

export function etat_echantillonnage(ppf: number): 'sous' | 'sur' | 'bien' {
  if (ppf < 2.0) return 'sous';
  if (ppf > 3.0) return 'sur';
  return 'bien';
}

export interface RapportFD {
  f: number; echelle: number; pixel: number; fwhm: number; diffraction: number; airy_fwhm: number;
  nyquist_diffraction: number; pixels_par_fwhm: number; etat: string; eclairement: number; etendu_relatif: number;
  flux_etoile_relatif: number; part_centrale: number; part_reference: number; pic_etoile_relatif: number;
  pose_relative: number;
}

export function rapport_fd(d_mm: number, n: number, p_um: number, seeing: number, lam_nm: number): RapportFD {
  const f = n * d_mm;
  const ps = echantillonnage(p_um, f);
  const fw = largeur_etoile(seeing, lam_nm, d_mm);
  const [d0, n0, p0] = REFERENCE_FD;
  const fw0 = largeur_etoile(seeing, lam_nm, d0);
  const ps0 = echantillonnage(p0, n0 * d0);
  const part = part_pixel_central(ps, fw);
  const part0 = part_pixel_central(ps0, fw0);
  const dif = diffraction_sec(lam_nm, d_mm);
  return {
    f, echelle: echelle_sec_mm(f), pixel: ps, fwhm: fw, diffraction: dif, airy_fwhm: AIRY_FWHM * dif,
    nyquist_diffraction: dif / 2.0, pixels_par_fwhm: fw / ps, etat: etat_echantillonnage(fw / ps),
    eclairement: 1.0 / (n * n), etendu_relatif: (p_um / n) ** 2 / (p0 / n0) ** 2, flux_etoile_relatif: (d_mm / d0) ** 2,
    part_centrale: part, part_reference: part0, pic_etoile_relatif: ((d_mm / d0) ** 2 * part) / part0,
    pose_relative: (n / n0) ** 2 * (p0 / p_um) ** 2,
  };
}

export function pixels_etoile(p_sec: number, fwhm_sec: number, demi: number): number[][] {
  const sigma = fwhm_sec / (2.0 * Math.sqrt(2.0 * Math.log(2.0)));
  const s = Math.sqrt(2.0) * sigma;
  const un: number[] = [];
  for (let i = -demi; i <= demi; i++) un.push(0.5 * (erf(((i + 0.5) * p_sec) / s) - erf(((i - 0.5) * p_sec) / s)));
  return un.map((b) => un.map((a) => a * b));
}
