/**
 * Vol piloté de la page « Autour d'un trou noir » : la logique, sans DOM (testable).
 *
 * Le mouvement du vaisseau est calculé par le cœur d'Ergosphère lui-même, compilé en WebAssembly
 * (public/trou-noir/vol.wasm) : même intégrateur, même métrique que l'application.  Sécurité : le module n'est exécuté
 * que si son empreinte SHA-256 est celle inscrite à la construction ; il n'importe rien de la page (ni fonction, ni
 * mémoire) et n'échange avec elle que des nombres ; ses entrées sont bornées des deux côtés.
 */
import { grandeurs } from './equations';
import { VOL_OCTETS, VOL_SHA256 } from './genere/vol';
import { VALEURS_PAR_IMAGE, type Scene } from './visite';

/** Disposition des valeurs attendue du module (crates/ergosphere-web d'Ergosphère). */
const DISPOSITION = 1;
const NOMBRE_VALEURS = 38;
const EXPORTS = ['arreter', 'avancer', 'demarrer', 'disposition', 'memory', 'nombre_valeurs', 'valeur'];
/** Pesanteur terrestre normale (m/s²). */
export const G0 = 9.80665;

/** Ce qu'il est advenu du vaisseau : 0 en vol, 1 écrasé sur la surface, 2 arrivé à la singularité. */
export type Sort = 0 | 1 | 2;
export const EN_VOL = 0;

/** Poussée demandée dans le repère de bord : vers l'astre (+1) ou à l'opposé (−1), vers la droite (+1) ou la gauche. */
export interface Manche {
  versAstre: number;
  cote: number;
}

export interface EtatVol {
  /** rayon r (GM/c²) */
  r: number;
  /** temps écoulé à bord (GM/c³) */
  tau: number;
  /** dr/dτ : négatif quand on s'approche */
  vitesseRadiale: number;
  /** quadri-accélération des moteurs a^μ */
  moteurs: number[];
  /** accélération propre qu'il faudrait pour rester sur place (c⁴/GM) ; NaN là où c'est impossible */
  surPlace: number;
  horizon: number;
  sort: Sort;
}

export interface Vol {
  /** Reprend le vaisseau là où le film l'a laissé (position et vitesse de l'image) ; faux si le départ est refusé. */
  demarrer(scene: Scene, image: readonly number[]): boolean;
  /** Avance de `duree` (temps de bord, GM/c³) sous la poussée `acceleration` (c⁴/GM) ; le vaisseau reste face à l'astre. */
  avancer(duree: number, acceleration: number, manche: Manche): Sort;
  /**
   * L'état courant, dans la disposition d'une image de film (25 valeurs).  `courbure` faux : les deux invariants de
   * courbure (coûteux, utiles au seul panneau des équations) ne sont pas calculés et valent NaN.
   */
  image(courbure?: boolean): number[];
  /** rayon r (GM/c²) : lecture légère, à chaque image */
  rayon(): number;
  /** quadri-accélération des moteurs a^μ au dernier pas */
  moteurs(): number[];
  etat(): EtatVol;
  arreter(): void;
}

interface ExportsVol {
  demarrer(a: number, surface: number, x: number, y: number, z: number, vx: number, vy: number, vz: number): number;
  avancer(duree: number, acceleration: number, dx: number, dy: number, dz: number, assiste: number): number;
  valeur(i: number): number;
  disposition(): number;
  nombre_valeurs(): number;
  arreter(): void;
}

function hexa(octets: ArrayBuffer): string {
  return [...new Uint8Array(octets)].map((o) => o.toString(16).padStart(2, '0')).join('');
}

/**
 * Vérifie puis instancie le module.  Refus (exception) si la taille ou l'empreinte ne sont pas celles attendues, si le
 * module demande quoi que ce soit à la page, ou s'il n'expose pas exactement les fonctions prévues.
 */
export async function instancier(octets: ArrayBuffer, empreinte = VOL_SHA256, taille = VOL_OCTETS): Promise<Vol> {
  if (octets.byteLength !== taille) throw new Error('module de vol : taille inattendue');
  if (!globalThis.crypto?.subtle) throw new Error('module de vol : contexte non sécurisé');
  if (hexa(await crypto.subtle.digest('SHA-256', octets)) !== empreinte) throw new Error('module de vol : empreinte inattendue');
  const module = await WebAssembly.compile(octets);
  if (WebAssembly.Module.imports(module).length !== 0) throw new Error('module de vol : imports inattendus');
  const noms = WebAssembly.Module.exports(module).map((e) => e.name).sort();
  if (noms.join() !== EXPORTS.join()) throw new Error('module de vol : exports inattendus');
  const e = (await WebAssembly.instantiate(module, {})).exports as unknown as ExportsVol;
  if (e.disposition() !== DISPOSITION || e.nombre_valeurs() !== NOMBRE_VALEURS) throw new Error('module de vol : version inattendue');
  return {
    demarrer(scene, image) {
      const q = grandeurs(scene, image);
      const ut = q.u[0]!;
      if (!(ut > 0)) return false;
      return e.demarrer(scene.rotation, scene.surface, image[0]!, image[1]!, image[2]!, q.u[1]! / ut, q.u[2]! / ut, q.u[3]! / ut) === 1;
    },
    avancer(duree, acceleration, manche) {
      const d = Number.isFinite(duree) ? Math.min(Math.max(duree, 0), 1e4) : 0;
      const a = Number.isFinite(acceleration) ? Math.min(Math.max(acceleration, 0), 1e4) : 0;
      const [c, v] = [Math.sign(manche.cote) || 0, Math.sign(manche.versAstre) || 0];
      return e.avancer(d, c === 0 && v === 0 ? 0 : a, c, 0, v, 1) as Sort;
    },
    image(courbure = true) {
      const r = new Array<number>(VALEURS_PAR_IMAGE);
      for (let k = 0; k < VALEURS_PAR_IMAGE; k++) r[k] = courbure || k < 23 ? e.valeur(k) : Number.NaN;
      return r;
    },
    rayon: () => e.valeur(25),
    moteurs: () => [e.valeur(28), e.valeur(29), e.valeur(30), e.valeur(31)],
    etat() {
      return {
        r: e.valeur(25), tau: e.valeur(26), vitesseRadiale: e.valeur(34),
        moteurs: [e.valeur(28), e.valeur(29), e.valeur(30), e.valeur(31)],
        surPlace: e.valeur(32), horizon: e.valeur(37), sort: e.valeur(36) as Sort,
      };
    },
    arreter: () => e.arreter(),
  };
}

/** Télécharge le module (même origine, déjà en cache hors ligne), le vérifie et l'instancie. */
export async function chargerVol(): Promise<Vol> {
  const reponse = await fetch('trou-noir/vol.wasm');
  if (!reponse.ok) throw new Error('module de vol : ' + reponse.status);
  return instancier(await reponse.arrayBuffer());
}

/** Arrondit à la puissance de dix la plus proche (échelle logarithmique). */
export function decade(v: number): number {
  return v > 0 && Number.isFinite(v) ? 10 ** Math.round(Math.log10(v)) : 1;
}

/**
 * Poussée de départ, en g : l'ordre de grandeur de ce qu'il faut pour rester sur place là où l'on est (au moins
 * 0,1 g), comme dans Ergosphère.  Avec moins, les moteurs ne se verraient pas ; avec beaucoup plus, on part d'un bond.
 */
export function pousseeDeDepart(surPlace: number, scene: Scene): number {
  return Number.isFinite(surPlace) ? Math.max(decade((surPlace * scene.acceleration_ms2) / G0), 0.1) : 1;
}

/**
 * Temps de bord écoulé par seconde réelle (GM/c³ par seconde) : une orbite circulaire au rayon `r` prendrait
 * quarante secondes.  Près de l'horizon d'un trou noir et dessous, le temps est ralenti pour que la chute se voie :
 * de 1,5 fois l'horizon jusqu'au centre, elle dure au moins vingt-cinq secondes (durée de bord d'une chute libre
 * partie de loin : (2/3) r^{3/2}/√2).
 */
export function rythme(base: number, r: number, scene: Scene): number {
  if (scene.surface > 0 || r >= 1.5 * scene.horizon) return base;
  return Math.min(base, ((2 / 3) * (1.5 * scene.horizon) ** 1.5) / Math.SQRT2 / 25);
}

export function rythmeDeDepart(r: number): number {
  return (2 * Math.PI * Math.max(r, 1) ** 1.5) / 40;
}

/** −1 : on s'approche, +1 : on s'éloigne, 0 : distance stable (moins d'un millième de la vitesse de la lumière). */
export function tendance(vitesseRadiale: number): -1 | 0 | 1 {
  return Math.abs(vitesseRadiale) < 1e-3 ? 0 : vitesseRadiale < 0 ? -1 : 1;
}
