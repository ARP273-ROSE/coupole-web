/**
 * Horizon de relief d'un lieu (planificateur « Pluies de météores ») — jumeau de `coupole/modules/td/relief.py` de
 * Coupole : 72 azimuts × 21 distances (0,2 à 25 km), altitudes des « Terrain Tiles » d'AWS (quelques secondes, plus
 * bas), en repli du MNT Copernicus GLO-90 par l'API « elevation » d'Open-Meteo (100 points par requête, le lieu
 * d'abord), puis pour chaque azimut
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
  /** source des altitudes (web) : tuiles de terrain AWS (« tuiles ») ou API Open-Meteo ; absent = Open-Meteo */
  fournisseur?: 'tuiles' | 'open-meteo';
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

// ------------------------------------------------------------------ tuiles de terrain (web : quelques secondes)
/*
 * Le service d'altitude d'Open-Meteo n'accepte que quelques centaines de points par minute : les 1 513 points du profil
 * y prennent 2 min ou plus.  Le web lit d'abord les « Terrain Tiles » publiques d'AWS (Open Data, format Terrarium :
 * altitude = R·256 + V + B/256 − 32 768 m), niveau 10 (pixel ≈ 150 m · cos φ, environ 106 m à 46° N), interpolées
 * bilinéairement aux mêmes 1 513 points ; le calcul de l'horizon (depuisAltitudes) est inchangé.  Comparé au MNT d'Open-Meteo
 * à Chamonix : écart moyen 0,5° sur l'horizon, 2,6° au plus (pentes toutes proches, sous la résolution des deux MNT).
 * Repli : Open-Meteo.  Jumeau : telecharger_tuiles de relief.py (Coupole), mêmes opérations dans le même ordre ; parité
 * vérifiée sur une tuile synthétique (tests/references/relief_tuiles_parite.json).
 */
export const URL_TUILE = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png';
export const ZOOM_TUILES = 10;
export const TAILLE_TUILE = 256;

/** Pixel monde (x, y) en coordonnées Web Mercator au niveau z (centre du pixel 0 à 0,5). */
export function pixelMonde(lat: number, lon: number, z = ZOOM_TUILES): [number, number] {
  const n = 2 ** z * TAILLE_TUILE;
  const s = Math.sin(lat * RAD);
  return [((lon + 180) / 360) * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n];
}
export const altitudeTerrarium = (r: number, g: number, b: number): number => r * 256 + g + b / 256 - 32768;

/** Tuiles nécessaires (x, y) pour les points donnés, interpolation bilinéaire comprise. */
export function tuilesNecessaires(pts: [number, number][], z = ZOOM_TUILES): [number, number][] {
  const vu = new Set<string>();
  const out: [number, number][] = [];
  const n = 2 ** z;
  for (const [la, lo] of pts) {
    const [X, Y] = pixelMonde(la, lo, z);
    const x0 = Math.floor(X - 0.5);
    const y0 = Math.floor(Y - 0.5);
    for (const [px, py] of [[x0, y0], [x0 + 1, y0], [x0, y0 + 1], [x0 + 1, y0 + 1]] as const) {
      const tx = ((Math.floor(px / TAILLE_TUILE) % n) + n) % n;
      const ty = Math.min(n - 1, Math.max(0, Math.floor(py / TAILLE_TUILE)));
      const k = `${tx}/${ty}`;
      if (!vu.has(k)) {
        vu.add(k);
        out.push([tx, ty]);
      }
    }
  }
  return out;
}

/** Altitudes interpolées aux points, depuis des tuiles décodées (RGBA 256 × 256, clé « x/y »). */
export function altitudesTuiles(pts: [number, number][], tuiles: Map<string, Uint8ClampedArray>, z = ZOOM_TUILES): number[] {
  const n = 2 ** z;
  const px = (x: number, y: number): number => {
    const tx = ((Math.floor(x / TAILLE_TUILE) % n) + n) % n;
    const ty = Math.min(n - 1, Math.max(0, Math.floor(y / TAILLE_TUILE)));
    const d = tuiles.get(`${tx}/${ty}`);
    if (!d) throw new ReliefIndisponible('rl_err_incomplet');
    const i = 4 * ((((y % TAILLE_TUILE) + TAILLE_TUILE) % TAILLE_TUILE) * TAILLE_TUILE + (((x % TAILLE_TUILE) + TAILLE_TUILE) % TAILLE_TUILE));
    return altitudeTerrarium(d[i]!, d[i + 1]!, d[i + 2]!);
  };
  return pts.map(([la, lo]) => {
    const [X, Y] = pixelMonde(la, lo, z);
    const x = X - 0.5;
    const y = Y - 0.5;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    return px(x0, y0) * (1 - fx) * (1 - fy) + px(x0 + 1, y0) * fx * (1 - fy) + px(x0, y0 + 1) * (1 - fx) * fy + px(x0 + 1, y0 + 1) * fx * fy;
  });
}

export type LireTuile = (url: string) => Promise<Uint8ClampedArray>;
const lireTuileReseau: LireTuile = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  // pas de conversion de couleur ni d'alpha prémultiplié : les octets RVB SONT l'altitude
  const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(bmp.width, bmp.height) : Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height });
  const ctx = (c as HTMLCanvasElement).getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  return ctx.getImageData(0, 0, TAILLE_TUILE, TAILLE_TUILE).data;
};

/** Profil depuis les tuiles de terrain (4 téléchargements à la fois) ; ReliefIndisponible en cas d'échec. */
export async function telechargerTuiles(lat: number, lon: number, lire: LireTuile = lireTuileReseau,
  progression?: (k: number, n: number) => void, signal?: { annule: boolean }): Promise<Horizon> {
  const pts: [number, number][] = [[lat, lon], ...points(lat, lon).map((p) => [p[2], p[3]] as [number, number])];
  const T = tuilesNecessaires(pts);
  const tuiles = new Map<string, Uint8ClampedArray>();
  let fait = 0;
  let k = 0;
  const ouvrier = async (): Promise<void> => {
    while (k < T.length) {
      if (signal?.annule) throw new ReliefIndisponible('rl_err_annule');
      const [x, y] = T[k++]!;
      let d: Uint8ClampedArray;
      try {
        d = await lire(URL_TUILE.replace('{z}', String(ZOOM_TUILES)).replace('{x}', String(x)).replace('{y}', String(y)));
      } catch (e) {
        throw new ReliefIndisponible('rl_err_reseau', { detail: String(e).slice(0, 120) });
      }
      if (d.length !== 4 * TAILLE_TUILE * TAILLE_TUILE) throw new ReliefIndisponible('rl_err_incomplet');
      tuiles.set(`${x}/${y}`, d);
      progression?.(++fait, T.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, T.length) }, ouvrier));
  if (signal?.annule) throw new ReliefIndisponible('rl_err_annule');
  const z = altitudesTuiles(pts, tuiles);
  if (z.some((x) => !Number.isFinite(x))) throw new ReliefIndisponible('rl_err_incomplet');
  return { ...depuisMnt(z[0]!, z.slice(1), new Date().toISOString().slice(0, 16) + 'Z'), fournisseur: 'tuiles' };
}

/** [profil, lu dans le cache ?] : le cache d'abord, sinon les tuiles de terrain (secondes), sinon Open-Meteo (minutes). */
export async function obtenir(lat: number, lon: number, progression?: (k: number, n: number) => void,
  signal?: { annule: boolean }, lire?: Lire, attendre?: Attendre, lireTuile?: LireTuile,
  bascule?: () => void): Promise<[Horizon, boolean]> {
  const c = lire || lireTuile ? null : lireCache(lat, lon);
  if (c) return [c, true];
  if (!lire && typeof navigator !== 'undefined' && navigator.onLine === false) throw new ReliefIndisponible('rl_err_hors_ligne');
  let H: Horizon;
  try {
    if (lire && !lireTuile) throw new Error('tuiles non demandées');
    H = await telechargerTuiles(lat, lon, lireTuile, progression, signal);
  } catch (e) {
    if (e instanceof ReliefIndisponible && e.cle === 'rl_err_annule') throw e;
    bascule?.();
    H = { ...(await telecharger(lat, lon, lire, attendre, progression, signal)), fournisseur: 'open-meteo' };
  }
  if (!lire && !lireTuile) garder(lat, lon, H);
  return [H, false];
}
