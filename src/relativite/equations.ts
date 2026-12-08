/**
 * Les équations de la relativité générale évaluées le long d'un film de la visite « Autour d'un trou noir » :
 * la logique, sans DOM (testable).  Unités géométriques (G = c = M = 1), coordonnées de Kerr-Schild (t, x, y, z).
 *
 * La métrique g = η + f l⊗l et son inverse g⁻¹ = η − f l⊗l sont des formules fermées, évaluées ici.  Les termes qui
 * demandent de dériver la métrique (−Γ^μ_αβ u^α u^β, invariant de Kretschmann, tenseur de Ricci) sont calculés par le
 * cœur d'Ergosphère par dérivation automatique et lus dans le film, image par image.
 */
import type { Scene } from './visite';

export interface Grandeurs {
  /** rayon de Kerr-Schild (Boyer-Lindquist) */
  r: number;
  /** f = 2r³/(r⁴ + a²z²) : 0 en espace-temps plat */
  f: number;
  /** g_μν, à plat, ligne par ligne */
  g: number[];
  /** quadrivitesse u^μ */
  u: number[];
  /** covecteur u_μ */
  uBas: number[];
  /** g_μν u^μ u^ν : toujours −1 */
  norme: number;
  /** −Γ^μ_αβ u^α u^β */
  courbure: number[];
  /** quadri-accélération des moteurs a^μ */
  moteurs: number[];
  /** E = −u_t */
  energie: number;
  /** L_z = x u_y − y u_x */
  momentZ: number;
  kretschmann: number;
  /** plus grande composante |R_μν| : nulle dans le vide, aux arrondis près */
  ricciMax: number;
}

const ETA = [-1, 1, 1, 1];

/** Rayon r, fonction f et covecteur l_μ de la forme de Kerr-Schild, au point (x, y, z), pour une rotation a. */
export function champs(x: number, y: number, z: number, a: number): { r: number; f: number; l: number[] } {
  const d = x * x + y * y + z * z - a * a;
  const r2 = 0.5 * (d + Math.sqrt(d * d + 4 * a * a * z * z));
  const r = Math.sqrt(r2);
  return { r, f: (2 * r2 * r) / (r2 * r2 + a * a * z * z), l: [1, (r * x + a * y) / (r2 + a * a), (r * y - a * x) / (r2 + a * a), z / r] };
}

/**
 * Les grandeurs affichées, à partir d'une image du film (voir cameraFilm) et de sa scène.  `moteurs` : en vol piloté,
 * la quadri-accélération a^μ fournie par les moteurs (sinon elle se déduit de la scène : nulle en chute libre,
 * opposée au terme de courbure pour un observateur immobile).
 */
export function grandeurs(scene: Scene, image: readonly number[], moteurs?: readonly number[]): Grandeurs {
  const [x, y, z] = [image[0]!, image[1]!, image[2]!];
  const { r, f, l } = champs(x, y, z, scene.rotation);
  const g: number[] = [];
  for (let m = 0; m < 4; m++) for (let n = 0; n < 4; n++) g.push((m === n ? ETA[m]! : 0) + f * l[m]! * l[n]!);
  const uBas = [image[3]!, image[4]!, image[5]!, image[6]!];
  // u^μ = g^{μν} u_ν, avec g^{μν} = η^{μν} − f l^μ l^ν et l^μ = (−1, l_x, l_y, l_z)
  const lHaut = [-1, l[1]!, l[2]!, l[3]!];
  const lu = lHaut.reduce((s, v, k) => s + v * uBas[k]!, 0);
  const u = uBas.map((v, k) => ETA[k]! * v - f * lHaut[k]! * lu);
  const courbure = [image[19]!, image[20]!, image[21]!, image[22]!];
  return {
    r, f, g, u, uBas,
    norme: u.reduce((s, v, k) => s + v * uBas[k]!, 0),
    courbure,
    moteurs: moteurs ? moteurs.slice(0, 4) : courbure.map((v) => (scene.moteurs ? -v : 0)),
    energie: -uBas[0]!,
    momentZ: x * uBas[2]! - y * uBas[1]!,
    kretschmann: image[23]!,
    ricciMax: image[24]!,
  };
}

/**
 * Nombre à quatre décimales, signe compris ; hors de portée, mantisse et exposant de dix (à mettre en exposant).
 * La virgule décimale suit la langue.  `zeroSous` : en dessous de ce seuil la valeur est un arrondi de calcul, écrite 0
 * (une composante nulle par symétrie sort à 10⁻¹⁶ du calcul en virgule flottante).
 */
export function nombre(v: number, fr: boolean, signe = true, zeroSous = 0): { texte: string; exposant?: string } {
  if (!Number.isFinite(v)) return { texte: '—' };
  let a = Math.abs(v);
  if (a < zeroSous) a = 0;
  const s = a === 0 ? (signe ? '+' : '') : v < 0 ? '−' : signe ? '+' : '';
  const loc = (t: string): string => (fr ? t.replace('.', ',') : t);
  if (a !== 0 && (a < 1e-3 || a >= 1e5)) {
    let ex = Math.floor(Math.log10(a));
    let m = a / 10 ** ex;
    if (m.toFixed(2) === '10.00') {
      m = 1;
      ex += 1;
    }
    return { texte: s + loc(m.toFixed(2)) + '·10', exposant: String(ex).replace('-', '−') };
  }
  return { texte: s + loc(a.toFixed(4)) };
}
