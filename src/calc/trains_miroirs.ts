/**
 * Foyers et trains de miroirs (jumeau de `coupole/modules/anim/trains_miroirs.py` de Coupole) : un télescope du VLT et
 * ses quatre foyers, le Newton, le Cassegrain et le Ritchey-Chrétien comparés par tracé exact de rayons, la
 * transmission d'un train de miroirs et la rotation de champ d'une monture alt-azimutale.
 *
 * Valeurs publiées par l'ESO (vérifiées par SageMath : outils/verif_anim/foyers_verif.sage de Coupole) : VLT Report 58
 * (Merkle, Delabre et Enard 1989 : M1, M2, distances, conversion au Cassegrain, revêtements), VLT-SPE-ESO-10000-2723
 * (2005 : focales, f/D, échelles, champs, réflectivité), VLT Report 61 (Avila et al. 1990 : train coudé), VLT Report 63
 * (Avila et Wirenstrand 1991 : rotation de champ).  Argent protégé et aluminium à 10 µm : Boccas, Gemini Newsletter 29
 * (2004).  Rotation de la Terre : IERS Conventions (2010).
 *
 * Repère des schémas : le télescope vise le zénith ; y vertical (m, origine au sommet de M1), x le long de l'axe
 * d'élévation, comme le tableau 4 du Report 61.
 */

export const SEC_PAR_RAD = 648000.0 / Math.PI;

// ------------------------------------------------------------ le télescope (VLT Report 58)
export const R1 = 28.8;
export const K1 = -1.00469;
export const R2 = 4.55357;
export const K2 = -1.66926;
export const D_M1 = 8.2;
export const D_EFF = 8.0;
export const D_M2 = 1.116;
export const DISTANCE_M1_M2 = 12.3964;
export const M3_NASMYTH = 6.8;
export const M3_CASSEGRAIN = 5.0;
export const DEPLACEMENT_M2 = 0.0282;
export const M3_DIMENSIONS: readonly [number, number] = [0.866, 1.242];
export const EFL_NASMYTH_PUBLIEE = 120.0;
export const EFL_CASSEGRAIN_PUBLIEE = 108.827;
export const PUPILLE_CASSEGRAIN = 8.115;
export const F_NASMYTH_PUBLIE = 15.0;
export const F_CASSEGRAIN_PUBLIE = 13.4106;
export const ECHELLE_PUBLIEE: Readonly<Record<string, number>> = { cassegrain: 528.0, nasmyth: 582.0, coude: 1936.0 };
export const CHAMP_PUBLIE: Readonly<Record<string, number>> = { cassegrain: 15.0, nasmyth: 30.0, coude: 2.0 };
export const COUDE: readonly (readonly [string, number, number, number])[] = [
  ['M4', 6.1, 2.5, 0.164],
  ['M5', 6.1, -6.097, 0.64],
  ['M6', 5.654, -2.928, 0.45],
  ['M7', -1.446, -10.815, 0.35],
  ['M8', 0.0, -7.503, 0.118],
];
export const FOYER_COUDE: readonly [number, number] = [0.0, -13.06];
export const EFL_COUDE_PUBLIEE = 399.0;
export const F_COUDE_PUBLIE = 49.9;

export const FOYERS = ['primaire', 'cassegrain', 'nasmyth', 'coude'] as const;
export const N_MIROIRS: Readonly<Record<string, number>> = { primaire: 1, cassegrain: 2, nasmyth: 3, coude: 8 };

// ------------------------------------------------------------ revêtements
export const R_ALUMINIUM_VISIBLE = 0.85;
export const NASMYTH_ARGENT_REPORT58 = 0.75;
export const R_ARGENT_VISIBLE = Math.sqrt(NASMYTH_ARGENT_REPORT58 / R_ALUMINIUM_VISIBLE);
export const REVETEMENTS: readonly (readonly [string, number])[] = [
  ['al_visible', R_ALUMINIUM_VISIBLE],
  ['al_neuf', 0.9],
  ['ag_visible', R_ARGENT_VISIBLE],
  ['al_10um', 0.987],
  ['ag_10um', 0.991],
];
export const REFLECTIVITE: Readonly<Record<string, number>> = Object.fromEntries(REVETEMENTS.map(([k, r]) => [k, r]));

// ------------------------------------------------------------ rotation de la Terre et site
export const OMEGA_TERRE = 7.292115e-5;
export const OMEGA_SEC = OMEGA_TERRE * SEC_PAR_RAD;
export const LATITUDE_PARANAL = -(24.0 + 37.0 / 60.0);

export type Point = [number, number];

export function fleche(y: number, R: number, K: number): number {
  if (R === 0) return 0.0;
  const c = 1.0 / R;
  return (c * y * y) / (1.0 + Math.sqrt(Math.max(0.0, 1.0 - (1.0 + K) * c * c * y * y)));
}

export interface Chaine {
  f1: number;
  f2: number;
  d: number;
  a2: number;
  b2: number;
  m: number;
  efl: number;
  y_foyer: number;
}

export function chaine(deplacement = 0.0): Chaine {
  const f1 = R1 / 2.0,
    f2 = R2 / 2.0;
  const d = DISTANCE_M1_M2 + deplacement;
  const a2 = f1 - d;
  const b2 = 1.0 / (1.0 / a2 - 1.0 / f2);
  const m = b2 / a2;
  return { f1, f2, d, a2, b2, m, efl: f1 * m, y_foyer: d - b2 };
}

export function y_m3(): number {
  return chaine().y_foyer + M3_NASMYTH;
}

export interface Foyer {
  efl: number;
  f_d: number;
  publiee: number | null;
  n: number;
  echelle_um: number;
  echelle_sec_mm: number;
  champ: number | null;
  champ_mm: number | null;
}

export function foyer(k: string): Foyer {
  let efl: number, f_d: number, publiee: number | null;
  if (k === 'primaire') {
    efl = R1 / 2.0;
    f_d = efl / D_EFF;
    publiee = null;
  } else if (k === 'cassegrain') {
    efl = chaine(DEPLACEMENT_M2).efl;
    f_d = efl / PUPILLE_CASSEGRAIN;
    publiee = EFL_CASSEGRAIN_PUBLIEE;
  } else if (k === 'nasmyth') {
    efl = chaine().efl;
    f_d = efl / D_EFF;
    publiee = EFL_NASMYTH_PUBLIEE;
  } else {
    efl = EFL_COUDE_PUBLIEE;
    f_d = F_COUDE_PUBLIE;
    publiee = EFL_COUDE_PUBLIEE;
  }
  const champ = CHAMP_PUBLIE[k] ?? null;
  return {
    efl, f_d, publiee, n: N_MIROIRS[k]!,
    echelle_um: (efl * 1e6) / SEC_PAR_RAD,
    echelle_sec_mm: SEC_PAR_RAD / (efl * 1000.0),
    champ,
    champ_mm: champ ? (((champ / 60.0) * Math.PI) / 180.0) * efl * 1000.0 : null,
  };
}

export function transmission(R: number, n: number): number {
  return R ** n;
}

export function obstruction(): number {
  return (D_M2 / D_EFF) ** 2;
}

export function rayons_vlt(k: string, h: number): Point[] {
  const y_haut = DISTANCE_M1_M2 + 1.6;
  const y1 = fleche(h, R1, K1);
  const pts: Point[] = [[h, y_haut], [h, y1]];
  const f1 = R1 / 2.0;
  if (k === 'primaire') return [...pts, [0.0, f1]];
  const c = chaine(k === 'cassegrain' ? DEPLACEMENT_M2 : 0.0);
  const xs = (h * (f1 - c.d)) / (f1 - y1);
  const ys = c.d + fleche(xs, R2, K2);
  pts.push([xs, ys]);
  const yf = c.y_foyer;
  if (k === 'cassegrain') return [...pts, [0.0, yf]];
  const ym3 = y_m3();
  const t = (ym3 - xs - ys) / (-xs + (yf - ys));
  const xm = xs + t * (0.0 - xs),
    ym = ys + t * (yf - ys);
  pts.push([xm, ym]);
  const xn = ym3 - yf,
    yn = ym3;
  if (k === 'nasmyth') return [...pts, [xn, yn]];
  const x4 = COUDE[0]![1];
  const s = (x4 - xm) / (xn - xm);
  const y4 = ym + s * (yn - ym);
  return [...pts, [x4, y4], [x4, yn - (xn - x4)]];
}

export function centres_coude(): Point[] {
  const x4 = COUDE[0]![1],
    y4 = COUDE[0]![2];
  return [[x4, y4 - 0.7], ...COUDE.slice(1).map((m) => [m[1], m[2]] as Point), [FOYER_COUDE[0], FOYER_COUDE[1]]];
}

// ------------------------------------------------------------ Newton, Cassegrain, Ritchey-Chrétien : tracé exact
export const COMBINAISONS = ['newton', 'cassegrain', 'rc'] as const;
export const PUPILLE_MIN = 0.6;
export const PUPILLE_MAX = 4.0;
export const N_EVENTAIL = 21;
export const NEWTON_DIAGONAL = 5.0;

export function rc_troisieme_ordre(): [number, number] {
  const c = chaine();
  const m = c.m;
  const beta = -c.y_foyer / c.f1;
  const k1 = -1.0 - (2.0 * (1.0 + beta)) / (m * m * (m - beta));
  const k2 = -(((m + 1.0) / (m - 1.0)) ** 2) - (2.0 * m * (m + 1.0)) / ((m - beta) * (m - 1.0) ** 3);
  return [k1, k2];
}

export function k2_cassegrain_classique(): number {
  const m = chaine().m;
  return -(((m + 1.0) / (m - 1.0)) ** 2);
}

export function coniques(comb: string): [number, number | null] {
  if (comb === 'newton') return [-1.0, null];
  if (comb === 'cassegrain') return [-1.0, k2_cassegrain_classique()];
  return [K1, K2];
}

/** Focale (m) ; M2 écarté de M1 de `ecart` (m) : focale de la chaîne paraxiale ainsi déréglée. */
export function focale(comb: string, ecart = 0.0): number {
  return comb === 'newton' ? R1 / 2.0 : chaine(ecart).efl;
}

/** Conique d'axe à l'abscisse `decal` (sommet en y = sommet) touchée par le rayon (p, u) : point et direction réfléchie. */
export function intersecte(px: number, py: number, ux: number, uy: number, sommet: number, R: number, K: number, decal = 0.0): [number, number, number, number] {
  px = px - decal;
  const w0 = py - sommet;
  const a = ux * ux + (1.0 + K) * uy * uy;
  const b = px * ux - R * uy + (1.0 + K) * w0 * uy;
  const c = px * px - 2.0 * R * w0 + (1.0 + K) * w0 * w0;
  const disc = Math.max(0.0, b * b - a * c);
  const rd = Math.sqrt(disc);
  const q = -b - (b < 0 || Object.is(b, -0) ? -rd : rd);
  const racines: number[] = q !== 0 ? [c / q] : [];
  if (Math.abs(a) > 1e-300) racines.push(q / a);
  let t = NaN,
    meilleur = Infinity;
  for (const r of racines)
    if (r > 1e-12) {
      const d = Math.abs(w0 + r * uy);
      if (d < meilleur) {
        meilleur = d;
        t = r;
      }
    }
  const x = px + t * ux,
    w = w0 + t * uy;
  let nx = 2.0 * x,
    ny = -2.0 * R + 2.0 * (1.0 + K) * w;
  const nn = Math.hypot(nx, ny);
  nx /= nn;
  ny /= nn;
  const s = ux * nx + uy * ny;
  return [x + decal, sommet + w, ux - 2.0 * s * nx, uy - 2.0 * s * ny];
}

export const ECART_MAX = 0.03; // m : M2 écarté de M1 de ± 30 mm (le VLT avance M2 de 28,2 mm pour son Cassegrain)
export const DECENTRE_MAX = 0.01; // m : M2 décentré de ± 10 mm dans le plan méridien

/**
 * Rayon méridien de hauteur p (m), champ θ (rad) : points du trajet et abscisse au plan focal paraxial nominal (le
 * détecteur, fixe).  M2 écarté de `ecart` (m, le long de l'axe) et décentré de `decentre` (m) ; ignoré pour le Newton.
 */
export function tracer(comb: string, p: number, theta: number, ecart = 0.0, decentre = 0.0): [Point[], number] {
  const y0 = DISTANCE_M1_M2 + 1.0;
  const ux = Math.sin(theta),
    uy = -Math.cos(theta);
  const px = p - y0 * Math.tan(theta);
  const [k1, k2] = coniques(comb);
  let [x1, y1, vx, vy] = intersecte(px, y0, ux, uy, 0.0, R1, k1);
  const pts: Point[] = [[px, y0], [x1, y1]];
  let plan: number;
  if (comb === 'newton') plan = R1 / 2.0;
  else {
    const [x2, y2, wx, wy] = intersecte(x1, y1, vx, vy, DISTANCE_M1_M2 + ecart, R2, k2!, decentre);
    pts.push([x2, y2]);
    x1 = x2;
    y1 = y2;
    vx = wx;
    vy = wy;
    plan = chaine().y_foyer;
  }
  const xi = x1 + ((plan - y1) * vx) / vy;
  pts.push([xi, plan]);
  return [pts, xi];
}

export function grille_pupille(): number[] {
  const out: number[] = [];
  for (const s of [-1.0, 1.0]) for (let k = 0; k < N_EVENTAIL; k++) out.push(s * (PUPILLE_MIN + ((PUPILLE_MAX - PUPILLE_MIN) * k) / (N_EVENTAIL - 1)));
  return out;
}

export interface Eventail {
  p: number[];
  eps: number[];
  residus: number[];
  etalement: number;
  etalement_net: number;
  mise_au_point: number;
  image: number;
}

/** Abscisse (m) de l'image paraxiale au plan focal nominal : moyenne des rayons à ± 1 mm sur la pupille. */
export function image_paraxiale(comb: string, champ_arcmin: number, ecart = 0.0, decentre = 0.0): number {
  const th = ((champ_arcmin / 60.0) * Math.PI) / 180.0;
  return 0.5 * (tracer(comb, 1e-3, th, ecart, decentre)[1] + tracer(comb, -1e-3, th, ecart, decentre)[1]);
}

/**
 * Aberration transverse méridienne au plan focal nominal, puis au meilleur plan (droite des moindres carrés ôtée) ;
 * `mise_au_point` est comptée vers la lumière qui arrive.
 */
export function eventail(comb: string, champ_arcmin: number, ecart = 0.0, decentre = 0.0): Eventail {
  const th = ((champ_arcmin / 60.0) * Math.PI) / 180.0;
  const ref = image_paraxiale(comb, champ_arcmin, ecart, decentre);
  const ps = grille_pupille();
  const eps = ps.map((p) => tracer(comb, p, th, ecart, decentre)[1] - ref);
  const n = ps.length;
  let sp = 0,
    se = 0,
    spp = 0,
    spe = 0;
  for (let i = 0; i < n; i++) sp += ps[i]!;
  for (let i = 0; i < n; i++) se += eps[i]!;
  for (let i = 0; i < n; i++) spp += ps[i]! * ps[i]!;
  for (let i = 0; i < n; i++) spe += ps[i]! * eps[i]!;
  const pente = (n * spe - sp * se) / (n * spp - sp * sp);
  const origine = (se - pente * sp) / n;
  const res = ps.map((p, i) => eps[i]! - (origine + pente * p));
  const f = focale(comb, ecart);
  return {
    p: ps, eps, residus: res,
    etalement: Math.max(...eps) - Math.min(...eps),
    etalement_net: Math.max(...res) - Math.min(...res),
    mise_au_point: -pente * f,
    image: ref,
  };
}

/**
 * Image de l'étoile au champ θ (repère déplié) : au meilleur plan de l'éventail (plan nominal décalé de la mise au
 * point, vers la lumière qui arrive), abscisse moyenne des rayons de l'éventail sur ce plan.  Là convergent les rayons.
 */
export function image_etoile(comb: string, champ_arcmin: number, ecart = 0.0, decentre = 0.0, e: Eventail | null = null): [number, number] {
  const ev = e ?? eventail(comb, champ_arcmin, ecart, decentre);
  const th = ((champ_arcmin / 60.0) * Math.PI) / 180.0;
  const xs: number[] = [],
    ts: number[] = [];
  let sens = 0.0,
    plan = 0.0;
  for (const p of ev.p) {
    const pts = tracer(comb, p, th, ecart, decentre)[0];
    const [xa, ya] = pts[pts.length - 2]!,
      [xb, yb] = pts[pts.length - 1]!;
    xs.push(xb);
    ts.push((xb - xa) / (yb - ya));
    sens = yb > ya ? 1.0 : -1.0;
    plan = yb;
  }
  const dy = -sens * ev.mise_au_point;
  let somme = 0.0;
  for (let i = 0; i < xs.length; i++) somme += xs[i]! + dy * ts[i]!;
  return [somme / xs.length, plan + dy];
}

/** Déplacement (m, le long de y) du foyer paraxial sur l'axe quand M2 est écarté de `ecart` (0 pour le Newton). */
export function foyer_deplace(comb: string, ecart = 0.0): number {
  if (comb === 'newton') return 0.0;
  return chaine(ecart).y_foyer - chaine().y_foyer;
}

export function coma_parabole_sec(champ_arcmin: number, f_d: number): number {
  return (3.0 * champ_arcmin * 60.0) / (16.0 * f_d * f_d);
}

// ------------------------------------------------------------ rotation de champ (monture alt-azimutale, Report 63)
const rad = (d: number): number => (d * Math.PI) / 180.0;
const deg = (r: number): number => (r * 180.0) / Math.PI;

export function positions(lat: number, dec: number, h_heures: number): [number, number, number] {
  const ph = rad(lat),
    de = rad(dec),
    H = (h_heures * Math.PI) / 12.0;
  const sa = Math.sin(de) * Math.sin(ph) + Math.cos(de) * Math.cos(H) * Math.cos(ph);
  const a = Math.asin(Math.max(-1.0, Math.min(1.0, sa)));
  const A = Math.atan2(Math.cos(de) * Math.sin(H), Math.cos(de) * Math.cos(H) * Math.sin(ph) - Math.sin(de) * Math.cos(ph));
  const p = Math.atan2(Math.cos(ph) * Math.sin(H), Math.sin(ph) * Math.cos(de) - Math.cos(ph) * Math.sin(de) * Math.cos(H));
  return [a, A, p];
}

export function derivees(lat: number, dec: number, h_heures: number): [number, number, number] {
  const [a, A] = positions(lat, dec, h_heures);
  const ph = rad(lat);
  const ca = Math.max(Math.cos(a), 1e-9);
  return [
    -Math.sin(A) * Math.cos(ph),
    Math.sin(ph) + (Math.sin(a) / ca) * Math.cos(A) * Math.cos(ph),
    (Math.cos(ph) * Math.cos(A)) / ca,
  ];
}

export function angle_champ(k: string, a: number, A: number, p: number): number {
  if (k === 'primaire' || k === 'cassegrain') return -p;
  if (k === 'nasmyth') return p + a;
  return -p - a + A + Math.PI / 2.0;
}

export function taux_rotation(k: string, lat: number, dec: number, h_heures: number): number {
  const [da, dA, dp] = derivees(lat, dec, h_heures);
  let v: number;
  if (k === 'primaire' || k === 'cassegrain') v = -dp;
  else if (k === 'nasmyth') v = dp + da;
  else v = -dp - da + dA;
  return v * OMEGA_SEC;
}

function difference(b: number, a: number): number {
  let d = (b - a + Math.PI) % (2.0 * Math.PI);
  if (d < 0) d += 2.0 * Math.PI;
  return d - Math.PI;
}

export function courbe_angle(k: string, lat: number, dec: number, h0: number, h1: number, n: number): Point[] {
  let [a, A, p] = positions(lat, dec, h0);
  let prec = angle_champ(k, a, A, p);
  let cumul = deg(difference(prec, 0.0));
  const out: Point[] = [[h0, cumul]];
  for (let i = 1; i <= n; i++) {
    const h = h0 + ((h1 - h0) * i) / n;
    [a, A, p] = positions(lat, dec, h);
    const v = angle_champ(k, a, A, p);
    cumul += deg(difference(v, prec));
    prec = v;
    out.push([h, cumul]);
  }
  return out;
}

export function demi_pose_heures(pose_min: number): number {
  return (OMEGA_TERRE * pose_min * 30.0 * 12.0) / Math.PI;
}

export function rotation_pendant(k: string, lat: number, dec: number, h_heures: number, pose_min: number, n = 240): number {
  const demi = demi_pose_heures(pose_min);
  const c = courbe_angle(k, lat, dec, h_heures - demi, h_heures + demi, n);
  return c[c.length - 1]![1] - c[0]![1];
}
