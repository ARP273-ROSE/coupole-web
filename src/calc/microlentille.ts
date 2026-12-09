/**
 * Microlentille gravitationnelle (jumeau de `coupole/modules/anim/microlentille.py` de Coupole).
 *
 * Lentille ponctuelle : amplification de Paczyński A(u) = (u² + 2)/(u √(u² + 4)) (Paczyński 1986, ApJ 304, 1), images
 * θ± = (u ± √(u² + 4))/2 (en θ_E), éclats (A ± 1)/2 ; rayon d'Einstein θ_E = √(4GM/c² · (D_S − D_L)/(D_L D_S)).
 * Lentille double (étoile + planète, rapport de masse q, écart s) : polynôme de degré 5 (Witt et Mao 1995, ApJ 447,
 * L105), courbes critiques de degré 4 (Witt 1990, A&A 236, 311) ; racines par la méthode de Laguerre avec déflation
 * (Coupole : valeurs propres de la matrice compagne), polies par deux pas de Newton comme chez Coupole.  Source finie :
 * aire des images par contours (Gould et Gaucherel 1997, ApJ 477, 580), mêmes règles de redécoupage que Coupole.
 *
 * Valeurs publiées (vérifiées par SageMath : outils/verif_anim/microlentille_verif.sage de Coupole) : constantes UAI
 * 2015 ; A(0,15) = 6,7, A(0,3) = 3,4, A(0,6) = 1,9 (cours, III.13) ; OGLE-2005-BLG-390 (Beaulieu et al. 2006, Nature
 * 439, 437) ; Roman (Penny et al. 2019, ApJS 241, 3).
 * Hypothèses (affichées) : source uniforme, mouvement rectiligne, sans parallaxe ni mouvement de la planète.
 */

export const GM_SOLEIL = 1.3271244e20;
export const GM_TERRE = 3.986004e14;
export const C = 299792458.0;
export const PC = 3.0856775814913673e16;
export const UA = 149597870700.0;
export const JOUR = 86400.0;
export const AN = 365.25;
export const MAS_PAR_RAD = 648000000.0 / Math.PI;
export const TERRES_PAR_SOLEIL = GM_SOLEIL / GM_TERRE;
export const COURS = [0.15, 0.3, 0.6] as const;
export const N_BORD = 40;
export const N_SOUS = 8;
export const PROF_SOUS = 2;
export const CORDE = 4.0;
export const ALLONGE = 3.0;
export const DEMI_FENETRE = 2.5;
export const N_COURBE = 200;
export const N_PHI = 128;
export const TOL_IMAGE = 1e-6;

export interface Evenement {
  u0: number; te: number; masse: number; dl: number; ds: number; planete: boolean; logq: number; s: number;
  alpha: number; rho: number;
}
export const EVENEMENTS: Readonly<Record<string, Evenement>> = {
  ogle390: {
    u0: 0.359, te: 11.03, masse: 0.22, dl: 6.6, ds: 8.5, planete: true, logq: Math.log10(7.6e-5), s: 1.61,
    alpha: 2.756 * (180 / Math.PI), rho: 0.282 / 11.03,
  },
};

// ------------------------------------------------------------------ nombres complexes
export interface Cx { re: number; im: number }
const cx = (re: number, im = 0): Cx => ({ re, im });
const add = (a: Cx, b: Cx): Cx => ({ re: a.re + b.re, im: a.im + b.im });
const sub = (a: Cx, b: Cx): Cx => ({ re: a.re - b.re, im: a.im - b.im });
const mul = (a: Cx, b: Cx): Cx => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const sca = (k: number, a: Cx): Cx => ({ re: k * a.re, im: k * a.im });
const conj = (a: Cx): Cx => ({ re: a.re, im: -a.im });
// module sans Math.hypot (lent dans V8) : écart au plus d'une unité du dernier chiffre, sans effet visible
const module_ = (x: number, y: number): number => Math.sqrt(x * x + y * y);
const abs = (a: Cx): number => module_(a.re, a.im);
function div(a: Cx, b: Cx): Cx {
  // division de Smith (comme numpy)
  if (Math.abs(b.re) >= Math.abs(b.im)) {
    if (b.re === 0 && b.im === 0) return { re: a.re / 0, im: a.im / 0 };
    const r = b.im / b.re;
    const d = b.re + b.im * r;
    return { re: (a.re + a.im * r) / d, im: (a.im - a.re * r) / d };
  }
  const r = b.re / b.im;
  const d = b.re * r + b.im;
  return { re: (a.re * r + a.im) / d, im: (a.im * r - a.re) / d };
}
const expi = (t: number): Cx => ({ re: Math.cos(t), im: Math.sin(t) });

// ------------------------------------------------------------------ lentille ponctuelle
export function amplification(u: number): number {
  u = Math.max(Math.abs(u), 1e-12);
  return (u * u + 2.0) / (u * Math.sqrt(u * u + 4.0));
}

export function u_de_t(tau: number, u0: number): number {
  return Math.hypot(u0, tau);
}

/** (θ₊, θ₋, A₊, A₋) des deux images d'une source à u (en θ_E). */
export function images_ponctuelle(u: number): [number, number, number, number] {
  u = Math.max(Math.abs(u), 1e-12);
  const r = Math.sqrt(u * u + 4.0);
  const a = amplification(u);
  return [(u + r) / 2.0, (u - r) / 2.0, (a + 1.0) / 2.0, (a - 1.0) / 2.0];
}

export function theta_e_mas(masse: number, dl_kpc: number, ds_kpc: number): number {
  if (ds_kpc <= dl_kpc) return 0.0;
  const dl = dl_kpc * 1000.0 * PC;
  const ds = ds_kpc * 1000.0 * PC;
  return Math.sqrt(((4.0 * GM_SOLEIL * masse) / (C * C)) * ((ds - dl) / (dl * ds))) * MAS_PAR_RAD;
}

export function rayon_einstein_ua(theta_mas: number, dl_kpc: number): number {
  return ((theta_mas / MAS_PAR_RAD) * dl_kpc * 1000.0 * PC) / UA;
}

export function mouvement_mas_an(theta_mas: number, te_jours: number): number {
  return (theta_mas / te_jours) * AN;
}

// ------------------------------------------------------------------ lentille double
/** (m₁, m₂, z₁, z₂) : étoile (m₁) et planète (m₂ = q m₁), centre de masse à l'origine, planète du côté négatif. */
export function lentilles(q: number, s: number): [number, number, number, number] {
  const m1 = 1.0 / (1.0 + q);
  const m2 = q / (1.0 + q);
  return [m1, m2, s * m2, -s * m1];
}

function produit(a: Cx[], b: Cx[]): Cx[] {
  const out: Cx[] = Array.from({ length: a.length + b.length - 1 }, () => cx(0));
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) out[i + j] = add(out[i + j]!, mul(a[i]!, b[j]!));
  return out;
}

/** Coefficients (du plus haut degré au plus bas) du polynôme de degré 5 dont les images de ζ sont des racines. */
export function polynome(zeta: Cx, q: number, s: number): Cx[] {
  const [m1, m2, z1, z2] = lentilles(q, s);
  const zb = conj(zeta);
  const D = [cx(1), cx(-(z1 + z2)), cx(z1 * z2)];
  const N = [zb, sub(cx(1.0), sca(z1 + z2, zb)), sub(sca(z1 * z2, zb), cx(m1 * z2 + m2 * z1))];
  const P1 = N.map((v, i) => sub(v, sca(z1, D[i]!)));
  const P2 = N.map((v, i) => sub(v, sca(z2, D[i]!)));
  const gauche = produit([cx(1), sca(-1, zeta)], produit(P1, P2));
  const droite = produit(D, P2.map((v, i) => add(sca(m1, v), sca(m2, P1[i]!))));
  for (let i = 0; i < droite.length; i++) gauche[i + 1] = sub(gauche[i + 1]!, droite[i]!);
  return gauche;
}

const FRAC = [0.0, 0.5, 0.25, 0.75, 0.13, 0.38, 0.62, 0.88, 1.0];

// Les trois fonctions suivantes calculent en réels (sans objets) : mêmes opérations, dans le même ordre, que les
// fonctions complexes ci-dessus (division de Smith, racine carrée principale), donc mêmes résultats au bit près.
let QR = 0.0;
let QI = 0.0;
/** (QR, QI) ← (ar + i ai)/(br + i bi), division de Smith comme `div`. */
function qdiv(ar: number, ai: number, br: number, bi: number): void {
  if (Math.abs(br) >= Math.abs(bi)) {
    if (br === 0 && bi === 0) {
      QR = ar / 0;
      QI = ai / 0;
      return;
    }
    const r = bi / br;
    const d = br + bi * r;
    QR = (ar + ai * r) / d;
    QI = (ai - ar * r) / d;
    return;
  }
  const r = br / bi;
  const d = br * r + bi;
  QR = (ar * r + ai) / d;
  QI = (ai * r - ar) / d;
}

/** Une racine par la méthode de Laguerre (Numerical Recipes, laguer) ; ar, ai du plus bas degré au plus haut. */
function laguerre(ar: Float64Array, ai: Float64Array, m: number, xr: number, xi: number): void {
  for (let it = 1; it <= 80; it++) {
    let br = ar[m]!;
    let bi = ai[m]!;
    let err = module_(br, bi);
    let dr = 0.0;
    let di = 0.0;
    let fr = 0.0;
    let fi = 0.0;
    const abx = module_(xr, xi);
    for (let j = m - 1; j >= 0; j--) {
      const fr1 = xr * fr - xi * fi + dr;
      const fi1 = xr * fi + xi * fr + di;
      const dr1 = xr * dr - xi * di + br;
      const di1 = xr * di + xi * dr + bi;
      const br1 = xr * br - xi * bi + ar[j]!;
      const bi1 = xr * bi + xi * br + ai[j]!;
      fr = fr1;
      fi = fi1;
      dr = dr1;
      di = di1;
      br = br1;
      bi = bi1;
      err = module_(br, bi) + abx * err;
    }
    err *= 1e-15;
    if (module_(br, bi) <= err) {
      QR = xr;
      QI = xi;
      return;
    }
    qdiv(dr, di, br, bi);
    const gr = QR;
    const gi = QI;
    const g2r = gr * gr - gi * gi;
    const g2i = gr * gi + gi * gr;
    qdiv(fr, fi, br, bi);
    const hr = g2r - 2.0 * QR;
    const hi = g2i - 2.0 * QI;
    // csqrt((m − 1)(m h − g²))
    const ur = (m - 1) * (m * hr - g2r);
    const ui = (m - 1) * (m * hi - g2i);
    let sr = 0.0;
    let si = 0.0;
    if (!(ur === 0 && ui === 0)) {
      const mm = module_(ur, ui);
      const r = Math.sqrt((mm + Math.abs(ur)) / 2);
      if (ur >= 0) {
        sr = r;
        si = ui / (2 * r);
      } else {
        sr = Math.abs(ui) / (2 * r);
        si = ui >= 0 ? r : -r;
      }
    }
    let gpr = gr + sr;
    let gpi = gi + si;
    const gmr = gr - sr;
    const gmi = gi - si;
    const abp = module_(gpr, gpi);
    const abm = module_(gmr, gmi);
    if (abp < abm) {
      gpr = gmr;
      gpi = gmi;
    }
    let dxr: number;
    let dxi: number;
    if (Math.max(abp, abm) > 0) {
      qdiv(m, 0, gpr, gpi);
      dxr = QR;
      dxi = QI;
    } else {
      dxr = (1 + abx) * Math.cos(it);
      dxi = (1 + abx) * Math.sin(it);
    }
    const x1r = xr - dxr;
    const x1i = xi - dxi;
    if (xr === x1r && xi === x1i) {
      QR = xr;
      QI = xi;
      return;
    }
    if (it % 10 !== 0) {
      xr = x1r;
      xi = x1i;
    } else {
      const k = FRAC[Math.floor(it / 10)] ?? 1.0;
      xr = xr - k * dxr;
      xi = xi - k * dxi;
    }
  }
  QR = xr;
  QI = xi;
}

/** Deux pas de Newton sur chaque racine (coefficients du plus haut degré au plus bas). */
function polir(coefs: Cx[], z: Cx[], n = 2): Cx[] {
  const out = z.slice();
  for (let r = 0; r < out.length; r++) {
    let xr = out[r]!.re;
    let xi = out[r]!.im;
    for (let k = 0; k < n; k++) {
      let pr = 0.0;
      let pi = 0.0;
      let dr = 0.0;
      let di = 0.0;
      for (const c of coefs) {
        const dr1 = dr * xr - di * xi + pr;
        const di1 = dr * xi + di * xr + pi;
        const pr1 = pr * xr - pi * xi + c.re;
        const pi1 = pr * xi + pi * xr + c.im;
        dr = dr1;
        di = di1;
        pr = pr1;
        pi = pi1;
      }
      if (module_(dr, di) > 1e-300) {
        qdiv(pr, pi, dr, di);
        xr = xr - QR;
        xi = xi - QI;
      }
    }
    out[r] = { re: xr, im: xi };
  }
  return out;
}

/** Racines d'un polynôme (coefficients du plus haut degré au plus bas) : Laguerre avec déflation, puis Laguerre
 * sur le polynôme entier. */
export function racines(coefs: Cx[]): Cx[] {
  const n = coefs.length - 1;
  const ar = new Float64Array(n + 1);
  const ai = new Float64Array(n + 1);
  for (let j = 0; j <= n; j++) {
    ar[j] = coefs[n - j]!.re;                 // du plus bas au plus haut
    ai[j] = coefs[n - j]!.im;
  }
  const dr = ar.slice();
  const di = ai.slice();
  const z: Cx[] = [];
  for (let j = n; j >= 1; j--) {
    laguerre(dr, di, j, 0.0, 0.0);
    const xr = QR;
    const xi = QI;
    z.push({ re: xr, im: xi });
    let br = dr[j]!;
    let bi = di[j]!;
    for (let jj = j - 1; jj >= 0; jj--) {
      const cr = dr[jj]!;
      const ci = di[jj]!;
      dr[jj] = br;
      di[jj] = bi;
      const br1 = xr * br - xi * bi + cr;
      const bi1 = xr * bi + xi * br + ci;
      br = br1;
      bi = bi1;
    }
  }
  return z.map((x) => {
    laguerre(ar, ai, n, x.re, x.im);
    return { re: QR, im: QI };
  });
}

function racines_polies(coefs: Cx[]): Cx[] {
  return polir(coefs, racines(coefs));
}

interface Etat { reel: boolean; signe: number }
function etat_racine(w: Cx, z: Cx, m1: number, m2: number, z1: number, z2: number): Etat {
  const zb = conj(z);
  const t1 = sub(zb, cx(z1));
  const t2 = sub(zb, cx(z2));
  const res = abs(sub(w, sub(sub(z, div(cx(m1), t1)), div(cx(m2), t2))));
  const der = add(div(cx(m1), mul(t1, t1)), div(cx(m2), mul(t2, t2)));
  const ad = abs(der);
  const det = 1.0 - ad * ad;
  return { reel: res < TOL_IMAGE * (1.0 + ad), signe: det > 0 ? 1 : det < 0 ? -1 : 0 };
}

export interface ImagesDouble { z: Cx[]; eclat: number[]; garde: boolean[] }
export function images_double(zeta: Cx, q: number, s: number): ImagesDouble {
  const [m1, m2, z1, z2] = lentilles(q, s);
  const z = racines_polies(polynome(zeta, q, s));
  const eclat: number[] = [];
  const garde: boolean[] = [];
  for (const r of z) {
    const zb = conj(r);
    const t1 = sub(zb, cx(z1));
    const t2 = sub(zb, cx(z2));
    const res = abs(sub(zeta, sub(sub(r, div(cx(m1), t1)), div(cx(m2), t2))));
    const der = abs(add(div(cx(m1), mul(t1, t1)), div(cx(m2), mul(t2, t2))));
    garde.push(res < TOL_IMAGE * (1.0 + der));
    eclat.push(1.0 / Math.max(Math.abs(1.0 - der * der), 1e-12));
  }
  return { z, eclat, garde };
}

export function amplification_double(zeta: Cx, q: number, s: number): number {
  const { eclat, garde } = images_double(zeta, q, s);
  let a = 0.0;
  for (let i = 0; i < eclat.length; i++) if (garde[i]) a += eclat[i]!;
  return a;
}

/** (courbes critiques, caustiques) : 4 n points chacune. */
export function critiques_caustiques(q: number, s: number, n = N_PHI): [Cx[], Cx[]] {
  const [m1, m2, z1, z2] = lentilles(q, s);
  const crit: Cx[] = [];
  const caus: Cx[] = [];
  const a = [cx(1), cx(-2.0 * z1), cx(z1 * z1)];
  const b = [cx(1), cx(-2.0 * z2), cx(z2 * z2)];
  const ab = produit(a, b);
  for (let k = 0; k < n; k++) {
    const e = expi((2.0 * Math.PI * (k + 0.5)) / n);
    const coefs = ab.map((v) => sca(-1, mul(e, v)));
    for (let i = 0; i < 3; i++) coefs[i + 2] = add(coefs[i + 2]!, add(sca(m1, b[i]!), sca(m2, a[i]!)));
    for (const z of racines(coefs)) {
      const zb = conj(z);
      crit.push(z);
      caus.push(sub(sub(z, div(cx(m1), sub(zb, cx(z1)))), div(cx(m2), sub(zb, cx(z2)))));
    }
  }
  return [crit, caus];
}

export function trajectoire(tau: number, u0: number, alpha_deg: number): Cx {
  const a = alpha_deg * (Math.PI / 180);
  return cx(tau * Math.cos(a) - u0 * Math.sin(a), tau * Math.sin(a) + u0 * Math.cos(a));
}

export function distance_caustique(zeta: Cx, caustique: Cx[] | null): number {
  if (!caustique || caustique.length === 0) return abs(zeta);
  let d = Infinity;
  for (const c of caustique) d = Math.min(d, abs(sub(zeta, c)));
  return d;
}

export function seuil_fini(rho: number): number {
  return 3.0 * rho + 0.005;
}

/** Range `apres` dans l'ordre de leurs plus proches voisines dans `avant` (glouton, la paire la plus proche d'abord). */
export function apparier(avant: Cx[], apres: Cx[]): Cx[] {
  const n = avant.length;
  const d: number[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) d.push(abs(sub(avant[i]!, apres[j]!)));
  const out: Cx[] = apres.slice();
  for (let t = 0; t < n; t++) {
    let k = 0;
    for (let x = 1; x < d.length; x++) if (d[x]! < d[k]!) k = x;
    const i = Math.floor(k / n);
    const j = k % n;
    out[i] = apres[j]!;
    for (let x = 0; x < n; x++) {
      d[i * n + x] = Infinity;
      d[x * n + j] = Infinity;
    }
  }
  return out;
}

function suivre(ws: Cx[], Z: Cx[][]): void {
  Z[1] = apparier(Z[0]!, Z[1]!);
  for (let k = 2; k < ws.length; k++) {
    const prevu = Z[k - 1]!.map((v, t) => sub(sca(2.0, v), Z[k - 2]![t]!));
    Z[k] = apparier(prevu, Z[k]!);
  }
}

/** Bord de la source (n_bord + 1 points) et racines appariées le long du bord. */
export function suivre_bord(centre: Cx, rho: number, q: number, s: number, n_bord = N_BORD): [Cx[], Cx[][]] {
  const bord: Cx[] = [];
  for (let k = 0; k <= n_bord; k++) bord.push(add(centre, sca(rho, expi((2.0 * Math.PI * k) / n_bord))));
  const Z = bord.map((w) => racines_polies(polynome(w, q, s)));
  suivre(bord, Z);
  return [bord, Z];
}

const lien = (a: Cx, b: Cx): number => 0.5 * (a.re * b.im - a.im * b.re);

function raccords(zk: Cx[], zk1: Cx[], rk: boolean[], rk1: boolean[], sk: number[], sk1: number[]): number {
  let fins: number[] = [];
  let debuts: number[] = [];
  for (let t = 0; t < zk.length; t++) {
    if (rk[t] && !rk1[t]) fins.push(t);
    if (rk1[t] && !rk[t]) debuts.push(t);
  }
  let total = 0.0;
  for (const [quoi, z, sg, naissance] of [['fins', zk, sk, false], ['debuts', zk1, sk1, true]] as const) {
    const pts = quoi === 'fins' ? fins : debuts;
    const paires: [number, number, number][] = [];
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i]!;
        const b = pts[j]!;
        if (sg[a] !== sg[b]) paires.push([abs(sub(z[a]!, z[b]!)), a, b]);
      }
    }
    paires.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
    const pris = new Set<number>();
    for (const [, a, b] of paires) {
      if (pris.has(a) || pris.has(b)) continue;
      pris.add(a);
      pris.add(b);
      const [pos, neg] = sg[a]! > 0 ? [a, b] : [b, a];
      total += naissance ? lien(z[neg]!, z[pos]!) : lien(z[pos]!, z[neg]!);
    }
    const reste = pts.filter((t) => !pris.has(t));
    if (quoi === 'fins') fins = reste;
    else debuts = reste;
  }
  const paires: [number, number, number][] = [];
  for (const a of fins) for (const b of debuts) paires.push([abs(sub(zk[a]!, zk1[b]!)), a, b]);
  paires.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
  const pa = new Set<number>();
  const pb = new Set<number>();
  for (const [, a, b] of paires) {
    if (pa.has(a) || pb.has(b)) continue;
    pa.add(a);
    pb.add(b);
    total += sk[a]! * lien(zk[a]!, zk1[b]!);
  }
  return total;
}

function pres_caustique(a: Cx, b: Cx, caustique: Cx[]): boolean {
  const ab = sub(b, a);
  const lg = abs(ab);
  const centre = sca(0.5, add(a, b));
  const L2 = Math.max(lg * lg, 1e-300);
  let d = Infinity;
  for (const c of caustique) {
    if (!(abs(sub(c, centre)) < lg)) continue;
    const ac = sub(c, a);
    const t = Math.min(1.0, Math.max(0.0, (ac.re * ab.re + ac.im * ab.im) / L2));
    d = Math.min(d, abs(sub(c, add(a, sca(t, ab)))));
  }
  return d < 0.5 * lg;
}

/** Aire des images d'un morceau de bord (points ws, racines Z appariées) : mêmes règles que `_somme` de Coupole. */
function somme(ws: Cx[], Z: Cx[][], q: number, s: number, prof: number, corde: number, caustique: Cx[] | null): number {
  const [m1, m2, z1, z2] = lentilles(q, s);
  const E = ws.map((w, k) => Z[k]!.map((z) => etat_racine(w, z, m1, m2, z1, z2)));
  let tot = 0.0;
  const raccorder: number[] = [];
  for (let k = 0; k + 1 < ws.length; k++) {
    const r0 = E[k]!.map((e) => e.reel);
    const r1 = E[k + 1]!.map((e) => e.reel);
    const change = r0.some((v, t) => v !== r1[t]);
    let redecouper = false;
    if (prof > 0) {
      redecouper = change;
      if (!redecouper) {
        for (let t = 0; t < 5; t++) if (r0[t] && r1[t] && abs(sub(Z[k + 1]![t]!, Z[k]![t]!)) > corde) redecouper = true;
      }
      if (!redecouper && caustique) redecouper = pres_caustique(ws[k]!, ws[k + 1]!, caustique);
    }
    if (redecouper) {
      const w0 = ws[k]!;
      const dw = sub(ws[k + 1]!, w0);
      const sw: Cx[] = [];
      for (let j = 0; j <= N_SOUS; j++) sw.push(add(w0, sca(j / N_SOUS, dw)));
      const sz: Cx[][] = sw.map((w, j) => (j === 0 ? Z[k]! : j === N_SOUS ? Z[k + 1]! : racines_polies(polynome(w, q, s))));
      suivre(sw, sz);
      tot += somme(sw, sz, q, s, prof - 1, corde / N_SOUS, null);
    } else if (change) {
      raccorder.push(k);
    } else {
      for (let t = 0; t < 5; t++) {
        if (r0[t] && r1[t]) tot += 0.5 * (Z[k]![t]!.re * Z[k + 1]![t]!.im - Z[k]![t]!.im * Z[k + 1]![t]!.re) * E[k]![t]!.signe;
      }
    }
  }
  for (const k of raccorder) {
    const r0 = E[k]!.map((e) => e.reel);
    const r1 = E[k + 1]!.map((e) => e.reel);
    const s0 = E[k]!.map((e) => e.signe);
    const s1 = E[k + 1]!.map((e) => e.signe);
    for (let t = 0; t < 5; t++) if (r0[t] && r1[t]) tot += s0[t]! * lien(Z[k]![t]!, Z[k + 1]![t]!);
    tot += raccords(Z[k]!, Z[k + 1]!, r0, r1, s0, s1);
  }
  return tot;
}

export function aire_polygone(rho: number, n_bord = N_BORD): number {
  return 0.5 * n_bord * rho * rho * Math.sin((2.0 * Math.PI) / n_bord);
}

/** Aire totale des images d'une source de rayon ρ (bord et racines de `suivre_bord`). */
export function aire_images(bord: Cx[], Z: Cx[][], q: number, s: number, rho: number, caustique: Cx[] | null = null): number {
  // morceau d'image redécoupé au-delà de CORDE ρ et d'ALLONGE fois la longueur moyenne des morceaux de cette source
  const [m1, m2, z1, z2] = lentilles(q, s);
  const reel = bord.map((w, k) => Z[k]!.map((z) => etat_racine(w, z, m1, m2, z1, z2).reel));
  let somme_lg = 0.0;
  let nb = 0;
  for (let k = 0; k + 1 < bord.length; k++) {
    for (let t = 0; t < 5; t++) {
      if (reel[k]![t] && reel[k + 1]![t]) {
        somme_lg += abs(sub(Z[k + 1]![t]!, Z[k]![t]!));
        nb += 1;
      }
    }
  }
  const corde = Math.max(CORDE * rho, (ALLONGE * somme_lg) / Math.max(nb, 1));
  return somme(bord, Z, q, s, PROF_SOUS, corde, caustique ?? critiques_caustiques(q, s)[1]);
}

export function amplification_finie_seule(centre: Cx, rho: number, n_bord = N_BORD): number {
  let aire = 0.0;
  let prec: [Cx, Cx] | null = null;
  for (let k = 0; k <= n_bord; k++) {
    const w = add(centre, sca(rho, expi((2.0 * Math.PI * k) / n_bord)));
    const u = Math.max(abs(w), 1e-12);
    const r = Math.sqrt(u * u + 4.0);
    const zp = sca((u + r) / 2.0 / u, w);
    const zm = sca((u - r) / 2.0 / u, w);
    if (prec) aire += 0.5 * ((prec[0].re * zp.im - prec[0].im * zp.re) - (prec[1].re * zm.im - prec[1].im * zm.re));
    prec = [zp, zm];
  }
  return aire / aire_polygone(rho, n_bord);
}

/** Amplification d'une source de rayon ρ : aire de ses images près d'une caustique (ou du centre pour la lentille
 * seule), source ponctuelle ailleurs. */
export function amplification_source(zeta: Cx, rho: number, q: number | null, s: number, caustique: Cx[] | null): number {
  if (q === null) {
    const u = abs(zeta);
    return u < seuil_fini(rho) ? amplification_finie_seule(zeta, rho) : amplification(u);
  }
  if (distance_caustique(zeta, caustique) < seuil_fini(rho)) {
    const [bord, Z] = suivre_bord(zeta, rho, q, s);
    return aire_images(bord, Z, q, s, rho, caustique) / aire_polygone(rho);
  }
  return amplification_double(zeta, q, s);
}

export interface Courbe { tau: number[]; a: number[]; seul: number[]; caustique: Cx[] | null }

export function courbe(u0: number, rho: number, q: number | null, s: number, alpha_deg: number, n = N_COURBE,
  demi = DEMI_FENETRE, max_fini = 40): Courbe {
  const caus = q !== null ? critiques_caustiques(q, s)[1] : null;
  const pas0 = (2.0 * demi) / (n - 1);      // comme numpy.linspace
  let taus = Array.from({ length: n }, (_, k) => (k === n - 1 ? demi : k * pas0 - demi));
  const d = taus.map((t) => {
    const z = trajectoire(t, u0, alpha_deg);
    return q === null ? abs(z) : distance_caustique(z, caus);
  });
  const proches = d.map((v, i) => (v < seuil_fini(rho) ? i : -1)).filter((i) => i >= 0);
  if (proches.length) {
    const r = Math.max(1, Math.min(4, Math.floor(max_fini / proches.length)));
    const pas = taus[1]! - taus[0]!;
    const ajout: number[] = [];
    for (const i of proches) for (let k = 1; k < r; k++) for (const sg of [-1.0, 1.0]) ajout.push(taus[i]! + (sg * pas * k) / r);
    const tous = [...taus, ...ajout].sort((x, y) => x - y);
    taus = tous.filter((t, i) => (i === 0 || t !== tous[i - 1]) && t >= -demi && t <= demi);
  }
  const a = taus.map((t) => amplification_source(trajectoire(t, u0, alpha_deg), rho, q, s, caus));
  const seul = taus.map((t) => amplification(abs(trajectoire(t, u0, alpha_deg))));
  return { tau: taus, a, seul, caustique: caus };
}

/** (écart relatif maximal A/A_seule − 1, τ où il est atteint). */
export function ecart_planete(c: Courbe): [number, number] {
  let i = 0;
  let best = -1;
  for (let k = 0; k < c.a.length; k++) {
    const rel = Math.abs(c.a[k]! / c.seul[k]! - 1.0);
    if (rel > best) {
      best = rel;
      i = k;
    }
  }
  return [c.a[i]! / c.seul[i]! - 1.0, c.tau[i]!];
}

/** Contours des images du bord de la source, pour le dessin. */
export function images_source(zeta: Cx, rho: number, q: number | null, s: number, n_bord = N_BORD): Cx[][] {
  if (q === null) {
    const p: Cx[] = [];
    const m: Cx[] = [];
    for (let k = 0; k <= n_bord; k++) {
      const w = add(zeta, sca(rho, expi((2.0 * Math.PI * k) / n_bord)));
      const u = Math.max(abs(w), 1e-12);
      const r = Math.sqrt(u * u + 4.0);
      p.push(sca((u + r) / 2.0 / u, w));
      m.push(sca((u - r) / 2.0 / u, w));
    }
    return [p, m];
  }
  const [m1, m2, z1, z2] = lentilles(q, s);
  const [bord, Z] = suivre_bord(zeta, rho, q, s, n_bord);
  const out: Cx[][] = [];
  for (let i = 0; i < 5; i++) {
    let morceau: Cx[] = [];
    for (let k = 0; k <= n_bord; k++) {
      if (etat_racine(bord[k]!, Z[k]![i]!, m1, m2, z1, z2).reel) morceau.push(Z[k]![i]!);
      else {
        if (morceau.length > 1) out.push(morceau);
        morceau = [];
      }
    }
    if (morceau.length > 1) out.push(morceau);
  }
  return out;
}
