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
const DISPOSITION = 3;
const NOMBRE_VALEURS = 45;
const EXPORTS = ['arreter', 'avancer', 'demarrer', 'disposition', 'memory', 'nombre_valeurs', 'orbite', 'prevoir', 'prevu', 'sur_place', 'valeur'];
/** Pesanteur terrestre normale (m/s²). */
export const G0 = 9.80665;

/** Ce qu'il est advenu du vaisseau : 0 en vol, 1 écrasé sur la surface, 2 arrivé à la singularité. */
export type Sort = 0 | 1 | 2;
export const EN_VOL = 0;
/** Réponse de `surPlace` là où nul ne peut rester immobile (sous l'horizon, dans l'ergosphère). */
export const IMPOSSIBLE = 3;

/**
 * Poussée demandée : vers l'astre (+1) ou à l'opposé (−1) ; dans le sens du mouvement (+1, on accélère) ou contre lui
 * (−1, on freine).  Vaisseau immobile, « le sens du mouvement » est la droite du vaisseau.
 */
export interface Manche {
  versAstre: number;
  cote: number;
}

/** Ce que devient le vaisseau moteurs coupés : 0 orbite liée, 1 surface, 2 horizon, 3 fuite, 4 indécis. */
export type Issue = 0 | 1 | 2 | 3 | 4;
export const ORBITE = 0;
export const CHUTE_SURFACE = 1;
export const CHUTE_HORIZON = 2;
export const FUITE = 3;

/** Trajectoire de chute libre calculée à l'avance par le cœur. */
export interface Prevision {
  issue: Issue;
  rMin: number;
  rMax: number;
  /** temps de bord couvert (GM/c³) */
  duree: number;
  /** points (x, y) vus de dessus, à plat */
  points: number[];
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
  /** position (x, y, z) de Kerr-Schild */
  position: number[];
  /** énergie par unité de masse vue de l'infini, E = −u_t : 1 ou plus, le vaisseau peut partir à l'infini */
  energie: number;
  /** rapidité dépensée depuis le départ (unités de c) */
  rapidite: number;
  /** temps écoulé sur l'horloge lointaine depuis le départ (GM/c³) ; infini sous l'horizon */
  tLoin: number;
  /** temps de bord par seconde lointaine (dτ/dt) ; 0 sous l'horizon */
  taux: number;
  /** moment cinétique L_z autour de l'axe de rotation (par unité de masse, GM/c) */
  momentZ: number;
  /** constante de Carter Q (nulle dans le plan équatorial ; sans rotation, L² = L_z² + Q) */
  carter: number;
  /** sens du mouvement dans le repère de bord (droite, haut, avant) ; nul si le vaisseau est immobile */
  sens: number[];
  /** vitesse mesurée par un observateur immobile sur place (c) ; NaN là où nul ne peut l'être */
  vitesse: number;
}

export interface Vol {
  /** Reprend le vaisseau là où le film l'a laissé (position et vitesse de l'image) ; faux si le départ est refusé. */
  demarrer(scene: Scene, image: readonly number[]): boolean;
  /** Avance de `duree` (temps de bord, GM/c³) sous la poussée `acceleration` (c⁴/GM) ; le vaisseau reste face à l'astre. */
  avancer(duree: number, acceleration: number, manche: Manche): Sort;
  /** Met le vaisseau sur l'orbite circulaire qui passe par sa position ; faux si aucune n'y existe. */
  orbite(): boolean;
  /** Reste immobile pendant `duree` (moteurs réglés pour compenser la gravitation) ; IMPOSSIBLE sous l'horizon ou dans l'ergosphère. */
  surPlace(duree: number): Sort | typeof IMPOSSIBLE;
  /** Trajectoire moteurs coupés, en au plus `n` points ; null si le vol est terminé. */
  prevoir(n?: number): Prevision | null;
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
  orbite(): number;
  sur_place(duree: number): number;
  prevoir(n: number): number;
  prevu(i: number): number;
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
      // sens du mouvement dans le repère de bord ; immobile : la droite du vaisseau
      let s = [e.valeur(40), e.valeur(41), e.valeur(42)];
      if (!(Math.hypot(s[0]!, s[1]!, s[2]!) > 0.5)) s = [1, 0, 0];
      return e.avancer(d, c === 0 && v === 0 ? 0 : a, c * s[0]!, c * s[1]!, v + c * s[2]!, 1) as Sort;
    },
    orbite: () => e.orbite() === 1,
    surPlace(duree) {
      const r = e.sur_place(Number.isFinite(duree) ? Math.min(Math.max(duree, 0), 1e4) : 0);
      return (r === 1 || r === 2 || r === IMPOSSIBLE ? r : EN_VOL) as Sort | typeof IMPOSSIBLE;
    },
    prevoir(n = 600) {
      const k = e.prevoir(Number.isFinite(n) ? Math.min(Math.max(Math.round(n), 2), 900) : 600);
      if (k <= 0) return null;
      const points = new Array<number>(2 * k);
      for (let i = 0; i < k; i++) {
        points[2 * i] = e.prevu(4 + 3 * i);
        points[2 * i + 1] = e.prevu(5 + 3 * i);
      }
      return { issue: e.prevu(0) as Issue, rMin: e.prevu(1), rMax: e.prevu(2), duree: e.prevu(3), points };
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
        position: [e.valeur(0), e.valeur(1), e.valeur(2)], energie: -e.valeur(3), rapidite: e.valeur(35),
        tLoin: e.valeur(38), taux: e.valeur(39), momentZ: e.valeur(43), carter: e.valeur(44),
        sens: [e.valeur(40), e.valeur(41), e.valeur(42)], vitesse: e.valeur(33),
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
 * Poussée de départ, en g : un dixième de ce qu'il faut pour rester sur place là où l'on est, arrondi à la puissance
 * de dix (au moins 0,01 g).  Avec le rythme du temps (une orbite en quarante secondes), une seconde de poussée change
 * alors la vitesse d'environ 1,6 % de la vitesse d'orbite : on voit l'effet, on garde la main.  À pleine poussée de
 * sur-place, une seconde en changeait 16 % et trois secondes suffisaient à être éjecté.
 */
export function pousseeDeDepart(surPlace: number, scene: Scene): number {
  return Number.isFinite(surPlace) ? Math.max(decade((0.1 * surPlace * scene.acceleration_ms2) / G0), 0.01) : 1;
}

/** Poussée qu'il faudrait pour rester sur place, en g (NaN là où c'est impossible). */
export function pousseeSurPlace(surPlace: number, scene: Scene): number {
  return (surPlace * scene.acceleration_ms2) / G0;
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

/** Trace de la trajectoire vue de dessus (x, y), un point chaque fois que le vaisseau a bougé d'un centième de r. */
export class Trace {
  readonly points: number[] = [];
  ajouter(x: number, y: number, r: number): void {
    const n = this.points.length;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (n >= 2 && Math.hypot(x - this.points[n - 2]!, y - this.points[n - 1]!) <= 0.01 * Math.max(r, 1)) return;
    this.points.push(x, y);
    if (this.points.length > 6000) this.points.splice(0, 2000);
  }
  vider(): void {
    this.points.length = 0;
  }
  /** Distance au centre du point le plus éloigné. */
  portee(): number {
    let m = 0;
    for (let k = 0; k < this.points.length; k += 2) m = Math.max(m, Math.hypot(this.points[k]!, this.points[k + 1]!));
    return m;
  }
}
