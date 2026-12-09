/**
 * Horizon de relief d'un lieu (planificateur « Pluies de météores ») — jumeau de `coupole/modules/td/relief.py` de
 * Coupole : 72 azimuts × 21 distances (0,2 à 25 km), altitudes du MNT Copernicus GLO-90 par l'API « elevation »
 * d'Open-Meteo (100 points par requête, le lieu d'abord), puis pour chaque azimut
 *
 *   horizon(az) = max_d atan((z(d) − z0 − 1,5 m − 0,87 · d² / 2R) / d)      (courbure, réfraction terrestre k = 0,13)
 *
 * interpolé linéairement entre deux azimuts.  Repli : hauteurs saisies à la main (« 0:5 90:20 180:3 »).
 * Réseau : 600 points par minute au plus (au-delà, HTTP 429) — 5 requêtes d'affilée puis une toutes les 10 s ;
 * appels asynchrones, jamais bloquants.  Le profil est gardé dans le stockage local du navigateur, un par lieu (à 10 m
 * près) : hors ligne, il est relu sans réseau.
 */
export const AZIMUTS: readonly number[] = Array.from({ length: 72 }, (_, k) => 5 * k);
export const DISTANCES_KM: readonly number[] = [0.2, 0.4, 0.6, 0.8, 1.0, 1.3, 1.6, 2.0, 2.5, 3.0, 3.5, 4.0, 5.0, 6.0, 7.0, 8.0, 10.0, 12.0, 15.0, 20.0, 25.0];
export const R_TERRE_KM = 6371.0;
export const K_REFRACTION = 0.13;
export const OEIL_M = 1.5;
export const PAR_REQUETE = 100;
export const RAFALE = 5;
export const ESPACEMENT_S = 10;
export const ATTENTES_429_S = [30, 60];
export const URL_RELIEF = 'https://api.open-meteo.com/v1/elevation?latitude={lat}&longitude={lon}';
const CLE_CACHE = 'coupole-relief-v1:';
const RAD = Math.PI / 180;

export interface Horizon {
  az: number[];
  h: number[];
  source: 'mnt' | 'manuel';
  d_sommet: number[] | null;
  z0: number | null;
  obtenu: string;
}

export class ReliefIndisponible extends Error {
  constructor(public cle: string, public valeurs: Record<string, string> = {}) {
    super(cle);
  }
}

const mod360 = (x: number): number => ((x % 360) + 360) % 360;

/** Hauteur du relief (°) à l'azimut az, interpolée linéairement sur le cercle. */
export function hauteurRelief(H: Horizon, az: number): number {
  const a = mod360(az);
  const n = H.az.length;
  if (n === 1) return H.h[0]!;
  let k = 0;
  while (k < n && H.az[k]! <= a) k++;
  const i0 = (k - 1 + n) % n;
  const i1 = k % n;
  const a0 = H.az[i0]!;
  const a1 = H.az[i1]!;
  const larg = mod360(a1 - a0) || 360;
  const f = mod360(a - a0) / larg;
  return H.h[i0]! * (1 - f) + H.h[i1]! * f;
}

export function maximum(H: Horizon): [number, number] {
  let k = 0;
  H.h.forEach((x, i) => { if (x > H.h[k]!) k = i; });
  return [H.h[k]!, H.az[k]!];
}

// ------------------------------------------------------------------ géométrie
export function points(lat: number, lon: number): [number, number, number, number][] {
  const p1 = lat * RAD;
  const l1 = lon * RAD;
  const out: [number, number, number, number][] = [];
  for (const az of AZIMUTS) {
    const th = az * RAD;
    for (const d of DISTANCES_KM) {
      const dd = d / R_TERRE_KM;
      const p2 = Math.asin(Math.sin(p1) * Math.cos(dd) + Math.cos(p1) * Math.sin(dd) * Math.cos(th));
      const l2 = l1 + Math.atan2(Math.sin(th) * Math.sin(dd) * Math.cos(p1), Math.cos(dd) - Math.sin(p1) * Math.sin(p2));
      out.push([az, d, Math.round((p2 / RAD) * 1e6) / 1e6, Math.round((mod360(l2 / RAD + 180) - 180) * 1e6) / 1e6]);
    }
  }
  return out;
}

export function depuisAltitudes(z0: number, z: number[], oeil = OEIL_M): { h: number[]; d: number[] } {
  const nd = DISTANCES_KM.length;
  const h: number[] = [];
  const dd: number[] = [];
  for (let a = 0; a < AZIMUTS.length; a++) {
    let best = -Infinity;
    let db = 0;
    for (let k = 0; k < nd; k++) {
      const d = DISTANCES_KM[k]! * 1000;
      const ang = Math.atan((z[a * nd + k]! - z0 - oeil - ((1 - K_REFRACTION) * d * d) / (2 * R_TERRE_KM * 1000)) / d) / RAD;
      if (ang > best) {
        best = ang;
        db = DISTANCES_KM[k]!;
      }
    }
    h.push(best);
    dd.push(db);
  }
  return { h, d: dd };
}

export function depuisMnt(z0: number, z: number[], obtenu = ''): Horizon {
  const { h, d } = depuisAltitudes(z0, z);
  return { az: [...AZIMUTS], h, source: 'mnt', d_sommet: d, z0, obtenu };
}

const MORCEAU = /^\s*([+−-]?\d+(?:[.,]\d+)?)\s*[:=/]\s*([+−-]?\d+(?:[.,]\d+)?)\s*$/;

/** Hauteurs saisies : « az:h » séparés par des espaces ou des points-virgules ; une seule valeur : relief uniforme. */
export function lireManuel(texte: string): Horizon {
  const t = texte.trim().replace(',', '.').replace('−', '-');
  if (/^[+-]?\d+(?:\.\d+)?$/.test(t) && Number(t) >= -5 && Number(t) <= 60) {
    return { az: [0], h: [Number(t)], source: 'manuel', d_sommet: null, z0: null, obtenu: '' };
  }
  const pts = new Map<number, number>();
  for (const m of texte.trim().split(/[;\s]+(?=[+−-]?\d)/)) {
    if (!m.trim()) continue;
    const x = MORCEAU.exec(m);
    if (!x) throw new Error('rl_err_manuel');
    const az = Number(x[1]!.replace(',', '.').replace('−', '-'));
    const h = Number(x[2]!.replace(',', '.').replace('−', '-'));
    if (!(h >= -5 && h <= 60)) throw new Error('rl_err_manuel');
    pts.set(mod360(az), h);
  }
  if (!pts.size) throw new Error('rl_err_manuel');
  const az = [...pts.keys()].sort((a, b) => a - b);
  return { az, h: az.map((a) => pts.get(a)!), source: 'manuel', d_sommet: null, z0: null, obtenu: '' };
}

export function texteManuel(H: Horizon, pas = 30): string {
  const out: string[] = [];
  for (let a = 0; a < 360; a += pas) out.push(`${a}:${Math.round(hauteurRelief(H, a))}`);
  return out.join(' ');
}

// ------------------------------------------------------------------ réseau et cache
export const cleLieu = (lat: number, lon: number): string => `${lat.toFixed(4)}_${lon.toFixed(4)}`;

export function lireCache(lat: number, lon: number): Horizon | null {
  try {
    const v = localStorage.getItem(CLE_CACHE + cleLieu(lat, lon));
    return v ? (JSON.parse(v) as Horizon) : null;
  } catch {
    return null;
  }
}

export function garder(lat: number, lon: number, H: Horizon): void {
  try {
    localStorage.setItem(CLE_CACHE + cleLieu(lat, lon), JSON.stringify(H));
  } catch {
    /* stockage plein ou refusé : le profil n'est pas gardé */
  }
}

export function urls(lat: number, lon: number): string[] {
  const pts: [number, number][] = [[lat, lon], ...points(lat, lon).map((p) => [p[2], p[3]] as [number, number])];
  const out: string[] = [];
  for (let i = 0; i < pts.length; i += PAR_REQUETE) {
    const b = pts.slice(i, i + PAR_REQUETE);
    out.push(URL_RELIEF.replace('{lat}', b.map((p) => p[0].toFixed(6)).join(',')).replace('{lon}', b.map((p) => p[1].toFixed(6)).join(',')));
  }
  return out;
}

export type Lire = (url: string) => Promise<number[]>;
export type Attendre = (s: number) => Promise<void>;

const lireReseau: Lire = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return ((await r.json()) as { elevation?: number[] }).elevation ?? [];
};
const attendreVrai: Attendre = (s) => new Promise((ok) => setTimeout(ok, s * 1000));

/** Profil par le réseau (requêtes l'une après l'autre) ; ReliefIndisponible si une réponse manque ou est incomplète. */
export async function telecharger(lat: number, lon: number, lire: Lire = lireReseau, attendre: Attendre = attendreVrai,
  progression?: (k: number, n: number) => void, signal?: { annule: boolean }): Promise<Horizon> {
  const U = urls(lat, lon);
  const valeurs: number[] = [];
  for (let k = 0; k < U.length; k++) {
    if (signal?.annule) throw new ReliefIndisponible('rl_err_annule');
    if (k >= RAFALE) await attendre(ESPACEMENT_S);
    const u = U[k]!;
    const nAttendu = u.split('latitude=')[1]!.split('&')[0]!.split(',').length;
    let z: number[] = [];
    for (let essai = 0; ; essai++) {
      try {
        z = await lire(u);
        break;
      } catch (e) {
        if (String(e).includes('429') && essai < ATTENTES_429_S.length) {
          await attendre(ATTENTES_429_S[essai]!);
          continue;
        }
        throw new ReliefIndisponible('rl_err_reseau', { detail: String(e).slice(0, 120) });
      }
    }
    if (z.length !== nAttendu || z.some((x) => typeof x !== 'number' || !Number.isFinite(x))) throw new ReliefIndisponible('rl_err_incomplet');
    valeurs.push(...z);
    progression?.(k + 1, U.length);
  }
  return depuisMnt(valeurs[0]!, valeurs.slice(1), new Date().toISOString().slice(0, 16) + 'Z');
}

/** [profil, lu dans le cache ?] : le cache d'abord, sinon le réseau, gardé ensuite. */
export async function obtenir(lat: number, lon: number, progression?: (k: number, n: number) => void,
  signal?: { annule: boolean }, lire?: Lire, attendre?: Attendre): Promise<[Horizon, boolean]> {
  const c = lire ? null : lireCache(lat, lon);
  if (c) return [c, true];
  if (!lire && typeof navigator !== 'undefined' && navigator.onLine === false) throw new ReliefIndisponible('rl_err_hors_ligne');
  const H = await telecharger(lat, lon, lire, attendre, progression, signal);
  if (!lire) garder(lat, lon, H);
  return [H, false];
}
