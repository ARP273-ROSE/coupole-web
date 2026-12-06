/**
 * Visite guidée « Autour d'un trou noir » : la logique, sans DOM ni WebGL (testable).
 *
 * Toute la physique vient d'Ergosphère (même auteur, licence MIT) : le nuanceur remonte un rayon de lumière par pixel
 * dans la métrique de Kerr, et les scènes (repère du vaisseau, température du disque d'accrétion, table des corps
 * noirs) sont calculées par son cœur puis exportées par outils/exporter_ergosphere.py.  Ici : l'enchaînement des
 * étapes, la rotation du repère le long de l'orbite, l'exposition et le rangement des étoiles en texture.
 */

export interface Scene {
  astre: string;
  r0: number;
  rotation: number;
  horizon: number;
  surface: number;
  temperature_surface: number;
  disque: boolean;
  disque_interne: number;
  disque_externe: number;
  disque_temperature: number;
  disque_profil: number[];
  /** position (3), puis covecteurs u, droite, haut, avant (4 chacun) */
  camera: number[];
  immobile: boolean;
  normale: [number, number, number];
  temps_s: number;
}

export interface Donnees {
  table_couleur: number[];
  log_cd_table: number;
  scenes: Scene[];
}

export interface Etape {
  /** durée d'affichage (s) ; Infinity pour la dernière */
  duree: number;
  /** clé du texte */
  cle: string;
  /** indice de la scène (dans Donnees.scenes) */
  scene: number;
  /** disque montré à 9 000 K (pédagogique) */
  froid: boolean;
  /** disque retiré de l'image */
  sansDisque: boolean;
}

/** Les mêmes neuf étapes que la visite guidée d'Ergosphère (jeu/scripts/principal.gd, VISITE). */
export const ETAPES: readonly Etape[] = [
  { duree: 14, cle: 'tn_visite_1', scene: 0, froid: false, sansDisque: false },
  { duree: 14, cle: 'tn_visite_2', scene: 0, froid: false, sansDisque: false },
  { duree: 16, cle: 'tn_visite_3', scene: 0, froid: false, sansDisque: false },
  { duree: 16, cle: 'tn_visite_4', scene: 1, froid: false, sansDisque: false },
  { duree: 16, cle: 'tn_visite_5', scene: 2, froid: false, sansDisque: false },
  { duree: 14, cle: 'tn_visite_6', scene: 2, froid: true, sansDisque: false },
  { duree: 16, cle: 'tn_visite_7', scene: 2, froid: false, sansDisque: true },
  { duree: 16, cle: 'tn_visite_8', scene: 3, froid: false, sansDisque: false },
  { duree: Infinity, cle: 'tn_visite_9', scene: 3, froid: false, sansDisque: false },
];

/** Une orbite complète en soixante secondes d'horloge murale, quel que soit l'astre. */
export const PERIODE_AFFICHEE_S = 60;
export const TABLE_N = 256;
export const CASES_ETOILES = 128;
/** demi-champ vertical : tan = 0,7 (comme Ergosphère) */
export const TAN_DEMI_CHAMP = 0.7;
const T_FROID = 9000;

/** Rotation d'angle `phi` autour de l'axe unitaire `n` (formule de Rodrigues). */
export function tourner(v: readonly number[], n: readonly number[], phi: number): [number, number, number] {
  const [x, y, z] = [v[0]!, v[1]!, v[2]!];
  const [a, b, c] = [n[0]!, n[1]!, n[2]!];
  const cs = Math.cos(phi);
  const sn = Math.sin(phi);
  const d = (a * x + b * y + c * z) * (1 - cs);
  return [x * cs + (b * z - c * y) * sn + a * d, y * cs + (c * x - a * z) * sn + b * d, z * cs + (a * y - b * x) * sn + c * d];
}

/**
 * Repère du vaisseau à la phase `phi` de son orbite.  Autour d'un astre sans rotation l'espace-temps (en coordonnées
 * de Kerr-Schild) a la symétrie sphérique : la position et la partie spatiale des covecteurs tournent en bloc autour
 * de la normale au plan de l'orbite, les composantes de temps ne changent pas.  Le vaisseau garde l'astre devant lui.
 */
export function cameraA(scene: Scene, phi: number): number[] {
  if (scene.immobile || phi === 0) return scene.camera.slice();
  if (scene.rotation !== 0) throw new Error('orbite animée : astre sans rotation seulement');
  const c = scene.camera;
  const r = [...tourner(c.slice(0, 3), scene.normale, phi)];
  for (let k = 0; k < 4; k++) {
    const i = 3 + 4 * k;
    r.push(c[i]!, ...tourner(c.slice(i + 1, i + 4), scene.normale, phi));
  }
  return r;
}

/** log₁₀ de la luminance visible d'un corps noir (unité de la table), comme le nuanceur. */
export function logLuminance(table: readonly number[], t: number): number {
  const lt = Math.log10(Math.max(t, 1));
  const x = Math.min(Math.max((lt - 2) / 6, 0), 1) * (TABLE_N - 1);
  const i = Math.min(Math.floor(x), TABLE_N - 2);
  const a = table[4 * i + 3]!;
  const b = table[4 * i + 7]!;
  return a + (b - a) * (x - i) + Math.max(lt - 8, 0);
}

export interface Reglages {
  /** log₁₀ de la luminance (cd/m²) rendue à 1 : une seule exposition pour toute l'image */
  logCd: number;
  /** facteur appliqué à la température du disque (1 : température calculée) */
  disqueFacteur: number;
  disque: boolean;
}

/**
 * Exposition de l'étape, réglée sur ce qu'il y a de plus brillant en vue, comme un appareil photo : le disque ou la
 * surface de l'astre s'il y en a (les étoiles ne se voient alors plus), sinon le ciel étoilé.
 */
export function reglages(d: Donnees, etape: Etape): Reglages {
  const s = d.scenes[etape.scene]!;
  const disque = s.disque && !etape.sansDisque;
  const tDisque = etape.froid ? T_FROID : s.disque_temperature;
  let tExpo = 0;
  if (disque) tExpo = tDisque * (etape.froid ? 0.5 : 1);
  if (s.horizon === 0) tExpo = Math.max(tExpo, s.temperature_surface);
  // ciel seul : la valeur 1 vaut 2,5·10⁻³/0,55 cd/m² (réglage d'Ergosphère pour la Voie lactée et les étoiles)
  let logCd = Math.log10(2.5e-3 / 0.55);
  if (tExpo > 0) logCd = Math.max(logCd, logLuminance(d.table_couleur, Math.max(tExpo, 3000)) + d.log_cd_table - 0.5);
  return { logCd, disqueFacteur: tDisque / Math.max(s.disque_temperature, 1), disque };
}

/** Gain des étoiles : magnitude V → luminance, pour un pixel d'angle `anglePixel` (rad), à l'exposition `logCd`. */
export function gainEtoiles(logCd: number, anglePixel: number): number {
  // 2,54·10⁻⁶ × 10^(−0,4 V) lux hors atmosphère, répartis sur une tache gaussienne de π × 1,6 pixels
  return (2.54e-6 / (Math.PI * 1.6 * anglePixel * anglePixel)) * 10 ** -logCd;
}

/**
 * Range les étoiles (x, y, z, flux, température) dans les cases d'un cube : au plus une étoile par case, la plus
 * brillante.  Résultat : texture de 6·n × n texels (u, v sur la face, flux, température), comme dans Ergosphère.
 */
export function textureEtoiles(donnees: Float32Array, n = CASES_ETOILES): Float32Array {
  const cases = new Float32Array(6 * n * n * 4);
  for (let k = 0; k + 4 < donnees.length; k += 5) {
    const [x, y, z] = [donnees[k]!, donnees[k + 1]!, donnees[k + 2]!];
    const [ax, ay, az] = [Math.abs(x), Math.abs(y), Math.abs(z)];
    let face: number;
    let u: number;
    let v: number;
    if (ax >= ay && ax >= az) [face, u, v] = [x > 0 ? 0 : 1, y / ax, z / ax];
    else if (ay >= az) [face, u, v] = [y > 0 ? 2 : 3, x / ay, z / ay];
    else [face, u, v] = [z > 0 ? 4 : 5, x / az, y / az];
    u = u * 0.5 + 0.5;
    v = v * 0.5 + 0.5;
    const cx = Math.min(Math.max(Math.floor(u * n), 0), n - 1);
    const cy = Math.min(Math.max(Math.floor(v * n), 0), n - 1);
    const i = 4 * (cy * 6 * n + face * n + cx);
    if (donnees[k + 3]! > cases[i + 2]!) {
      cases[i] = u;
      cases[i + 1] = v;
      cases[i + 2] = donnees[k + 3]!;
      cases[i + 3] = donnees[k + 4]!;
    }
  }
  return cases;
}

/** Orientation du ciel : la Voie lactée inclinée de 60° sur le plan équatorial de l'astre (choix d'Ergosphère). */
export function rotationCiel(): Float32Array {
  const c = Math.cos(Math.PI / 3);
  const s = Math.sin(Math.PI / 3);
  // matrice de rotation autour de x, rangée par colonnes (convention de WebGL)
  return new Float32Array([1, 0, 0, 0, c, s, 0, -s, c]);
}
