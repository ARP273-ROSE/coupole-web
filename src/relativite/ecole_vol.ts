/**
 * École de pilotage de la page « Autour d'un trou noir » : huit leçons, chacune avec un but vérifié sur l'état du vol.
 * La logique, sans DOM (testable).  Les leçons se volent autour de Sagittarius A* (sans rotation), départ en orbite
 * circulaire à r = 30 GM/c² ; les seuils ci-dessous sont en GM/c².
 */
import { CHUTE_HORIZON, FUITE, ORBITE, type EtatVol, type Prevision } from './vol';

export interface Situation {
  etat: EtatVol;
  prevision: Prevision | null;
  /** angle parcouru autour de l'astre depuis le début de la leçon (radians) */
  angle: number;
  /** temps réel passé immobile (« Rester sur place ») depuis le début de la leçon (s) */
  immobile: number;
}

export interface Lecon {
  /** suffixe des textes : tn_ecole_<cle>_titre, _but, _geste, _pourquoi, _bravo */
  cle: string;
  /** avancement de 0 à 1 ; 1 : la leçon est réussie */
  avancement(s: Situation): number;
}

const borne = (v: number): number => (Number.isFinite(v) ? Math.min(Math.max(v, 0), 1) : 0);
const liee = (p: Prevision | null): p is Prevision => p !== null && p.issue === ORBITE;
/** Excentricité apparente de l'orbite prévue : 0 pour un cercle. */
export const ovale = (p: Prevision): number => (p.rMax - p.rMin) / (p.rMax + p.rMin);

export const LECONS: readonly Lecon[] = [
  // 1. ne rien faire : un quart de tour en chute libre
  { cle: 'lire', avancement: (s) => borne(s.angle / (Math.PI / 2)) },
  // 2. freiner : le point bas de l'orbite prévue passe sous r = 20 (sans tomber dans le trou)
  { cle: 'descendre', avancement: (s) => (liee(s.prevision) && s.prevision.rMin > 6.5 ? borne((30 - s.prevision.rMin) / 10) : 0) },
  // 3. arrondir l'orbite en bas : presque un cercle, sous r = 24
  { cle: 'circulariser', avancement: (s) => (liee(s.prevision) && s.prevision.rMax < 24 ? borne(1 - (ovale(s.prevision) - 0.03) / 0.2) : 0) },
  // 4. accélérer : le point haut passe au-dessus de r = 40
  { cle: 'monter', avancement: (s) => (liee(s.prevision) ? borne((s.prevision.rMax - 24) / 16) : 0) },
  // 5. rester immobile huit secondes et lire les horloges
  { cle: 'surplace', avancement: (s) => borne(s.immobile / 8) },
  // 6. une orbite presque ronde juste au-dessus de la dernière orbite stable (r = 6)
  { cle: 'isco', avancement: (s) => (liee(s.prevision) && s.prevision.rMin > 5.8 && s.prevision.rMax < 9 ? borne(1 - (s.prevision.rMax - s.prevision.rMin - 1) / 2) : liee(s.prevision) ? borne((30 - s.prevision.rMax) / 21) * 0.5 : 0) },
  // 7. s'échapper : énergie E ≥ 1 en s'éloignant
  { cle: 'fuir', avancement: (s) => (s.etat.r > s.etat.horizon && s.prevision?.issue === FUITE ? 1 : s.etat.r > s.etat.horizon && s.prevision?.issue !== CHUTE_HORIZON ? borne((s.etat.energie - 0.95) / 0.05) * 0.95 : 0) },
  // 8. plonger : franchir l'horizon
  { cle: 'plonger', avancement: (s) => (s.etat.r <= s.etat.horizon ? 1 : borne((30 - s.etat.r) / 28) * 0.95) },
];

/** Angle (radians, toujours positif) entre deux positions vues du centre. */
export function angleEntre(a: readonly number[], b: readonly number[]): number {
  const [na, nb] = [Math.hypot(a[0]!, a[1]!, a[2]!), Math.hypot(b[0]!, b[1]!, b[2]!)];
  if (!(na > 0) || !(nb > 0)) return 0;
  return Math.acos(Math.min(Math.max((a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!) / (na * nb), -1), 1));
}
