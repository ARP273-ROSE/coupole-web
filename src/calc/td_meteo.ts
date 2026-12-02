/**
 * Météo des créneaux (Open-Meteo) : jumeau de Coupole (coupole/modules/td/meteo.py).  Le TP de parallaxe se fait à deux
 * observateurs : un créneau ne vaut que si les DEUX lieux sont dégagés.  Selon l'échéance du créneau :
 *   J0-J2 prévision déterministe (API forecast, « best_match ») ; J3-J7 la même, marquée « tendance » ;
 *   puis probabilité de ciel dégagé d'après les 51 scénarios de l'ensemble ECMWF IFS 0,25° (≈ 15 jours) ;
 *   au-delà une statistique (pas une prévision) : part des heures dégagées à cette date (± 7 j) et heure (± 1 h) sur les
 *   dix dernières années complètes (réanalyse ERA5, API archive).
 * Seuils (SEUILS) : des choix de Coupole, expliqués dans le manuel.  Réseau : fetch direct depuis le navigateur
 * (Open-Meteo répond « Access-Control-Allow-Origin: * »), une requête par lieu et par type, cache d'une heure
 * (trente jours pour la statistique) ; échec → « météo indisponible », le planificateur marche comme avant.
 * Données : Open-Meteo.com (CC BY 4.0).  Références communes : tests/references/td_meteo_reference.json (sorties de
 * Coupole sur des réponses réelles enregistrées, td_meteo_reponses.json).
 */
import { pround } from '../noyau/py';

export const SEUILS = {
  nuages_orange: 30.0,
  nuages_rouge: 70.0,
  voile_orange: 70.0,
  pluie_orange: 20.0,
  pluie_rouge: 50.0,
  buee_ecart: 2.0,
  vent_orange: 30.0,
  rafales_orange: 50.0,
  degage: 30.0,
  proba_vert: 0.6,
  proba_orange: 0.3,
} as const;
export const JOURS_PREVISION = 3;
export const JOURS_TENDANCE = 8;
export const JOURS_ENSEMBLE = 16;
export const ANNEES_CLIMATO = 10;
const FENETRE_CLIMATO_J = 7;
const FENETRE_CLIMATO_H = 1;
const MEMBRES_MIN = 10;
const ECHANTILLONS_MIN = 30;
export const DUREE_CACHE = { prevision: 3600, ensemble: 3600, archive: 30 * 86400 } as const;
export const VARIABLES = ['cloud_cover', 'cloud_cover_low', 'cloud_cover_mid', 'cloud_cover_high', 'precipitation_probability',
  'relative_humidity_2m', 'dew_point_2m', 'temperature_2m', 'wind_speed_10m', 'wind_gusts_10m'] as const;
export const NOMS = ['nuages', 'bas', 'moyen', 'haut', 'pluie', 'hr', 'rosee', 'temp', 'vent', 'rafales'] as const;
const FIABILITE = ['prevision', 'tendance', 'ensemble', 'climatologie'];
const ORDRE: Record<string, number> = { vert: 0, orange: 1, rouge: 2 };

/** Adresses (mêmes que les sources de Coupole : meteo.prevision, meteo.ensemble, meteo.archive). */
export const URLS = {
  prevision: 'https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&hourly=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,precipitation_probability,relative_humidity_2m,dew_point_2m,temperature_2m,wind_speed_10m,wind_gusts_10m&models=best_match&forecast_days=9&timezone=GMT&timeformat=unixtime',
  ensemble: 'https://ensemble-api.open-meteo.com/v1/ensemble?latitude={lat}&longitude={lon}&hourly=cloud_cover&models=ecmwf_ifs025&forecast_days=16&timezone=GMT&timeformat=unixtime',
  archive: 'https://archive-api.open-meteo.com/v1/archive?latitude={lat}&longitude={lon}&start_date={debut}&end_date={fin}&hourly=cloud_cover&models=era5&timezone=GMT&timeformat=unixtime',
} as const;
export type Type = keyof typeof URLS;

export type Pastille = 'vert' | 'orange' | 'rouge';
export type Niveau = 'passe' | 'prevision' | 'tendance' | 'ensemble' | 'climatologie' | 'indisponible';
export interface Serie { t0: number; n: number; v: Record<string, (number | null)[]> }
export type Archive = Map<number, number>;
export interface Donnees { prevision?: Serie; ensemble?: Serie; archive?: Archive }
export interface MeteoSite {
  niveau: Niveau; pastille: Pastille | null; raisons: string[]; proba: number | null; n: number;
  nuages: number | null; bas: number | null; moyen: number | null; haut: number | null; pluie: number | null;
  hr: number | null; rosee: number | null; temp: number | null; vent: number | null; rafales: number | null;
}
export interface MeteoCreneau { niveau: Niveau; pastille: Pastille | null; sites: [MeteoSite, MeteoSite]; proba_deux: number | null }
export interface Info { etat: 'ok' | 'partielle' | 'indisponible' | 'aucune'; obtenue: Date | null; erreurs: string[]; types: Type[] }

export class MeteoIllisible extends Error {}

// ------------------------------------------------------------------ échéances
export function niveau(t: Date, maintenant: Date): 'passe' | 'prevision' | 'tendance' | 'loin' {
  const d = (t.getTime() - maintenant.getTime()) / 86_400_000;
  if (d < -1 / 24) return 'passe';
  const j = Math.floor(Math.max(d, 0));
  if (j < JOURS_PREVISION) return 'prevision';
  if (j < JOURS_TENDANCE) return 'tendance';
  return 'loin';
}

// ------------------------------------------------------------------ réponses
type Doc = { hourly?: Record<string, unknown[]> };

export function lireHoraire(doc: unknown): Serie {
  const h = (doc as Doc)?.hourly;
  const t = h?.time as number[] | undefined;
  if (!h || !Array.isArray(t) || !t.length) throw new MeteoIllisible('hourly');
  for (let k = 0; k + 1 < t.length; k++) if (t[k + 1]! - t[k]! !== 3600) throw new MeteoIllisible('time grid');
  const v: Record<string, (number | null)[]> = {};
  for (const [k, x] of Object.entries(h)) {
    if (k === 'time' || !Array.isArray(x)) continue;
    if (x.length !== t.length) throw new MeteoIllisible('length of ' + k);
    v[k] = x.map((y) => (y === null || y === undefined ? null : Number(y)));
  }
  return { t0: t[0]!, n: t.length, v };
}

export function lireArchive(doc: unknown): Archive {
  const h = (doc as Doc)?.hourly;
  if (!h || !Array.isArray(h.time) || !Array.isArray(h.cloud_cover)) throw new MeteoIllisible('hourly');
  const out: Archive = new Map();
  h.time.forEach((a, i) => {
    const b = h.cloud_cover![i];
    if (b !== null && b !== undefined) out.set(Number(a), Number(b));
  });
  return out;
}

export function interpoler(s: Serie, cle: string, t: Date): number | null {
  const x = s.v[cle];
  if (!x) return null;
  const k = (t.getTime() / 1000 - s.t0) / 3600;
  if (k < 0 || k > s.n - 1) return null;
  const i = Math.floor(k);
  const f = k - i;
  const a = x[i]!;
  if (f < 1e-9) return a;
  const b = x[i + 1]!;
  if (a === null || b === null) return null;
  return a + (b - a) * f;
}

/** Probabilité de précipitation : donnée pour l'heure PRÉCÉDENTE → l'heure pleine qui suit t. */
export function precipitation(s: Serie, t: Date): number | null {
  const x = s.v.precipitation_probability;
  if (!x) return null;
  const i = Math.ceil((t.getTime() / 1000 - s.t0) / 3600 - 1e-9);
  return i >= 0 && i < s.n ? x[i]! : null;
}

// ------------------------------------------------------------------ évaluation
export function pastillePrevision(m: Pick<MeteoSite, (typeof NOMS)[number]>): [Pastille | null, string[]] {
  const S = SEUILS;
  if (m.nuages === null && m.bas === null) return [null, []];
  const gene = m.bas !== null && m.moyen !== null ? Math.max(m.bas, m.moyen) : m.nuages!;
  const rouge: string[] = [];
  const orange: string[] = [];
  if (gene >= S.nuages_rouge) rouge.push('wx_r_nuages');
  else if (gene >= S.nuages_orange) orange.push('wx_r_nuages');
  if (m.pluie !== null) {
    if (m.pluie >= S.pluie_rouge) rouge.push('wx_r_pluie');
    else if (m.pluie >= S.pluie_orange) orange.push('wx_r_pluie');
  }
  if (m.haut !== null && m.haut >= S.voile_orange) orange.push('wx_r_voile');
  if (m.temp !== null && m.rosee !== null && m.temp - m.rosee <= S.buee_ecart) orange.push('wx_r_buee');
  if ((m.vent !== null && m.vent >= S.vent_orange) || (m.rafales !== null && m.rafales >= S.rafales_orange)) orange.push('wx_r_vent');
  return [rouge.length ? 'rouge' : orange.length ? 'orange' : 'vert', [...rouge, ...orange]];
}

export const pastilleProba = (p: number): Pastille => (p >= SEUILS.proba_vert ? 'vert' : p >= SEUILS.proba_orange ? 'orange' : 'rouge');

export function membres(s: Serie, t: Date): Map<string, number> {
  const out = new Map<string, number>();
  for (const k of Object.keys(s.v)) {
    if (k === 'cloud_cover' || k.startsWith('cloud_cover_member')) {
      const v = interpoler(s, k, t);
      if (v !== null) out.set(k, v);
    }
  }
  return out;
}

/** Heures comparables : même heure (± 1 h), même date (± 7 jours), chaque année de l'archive (29 février → 28). */
export function echantillonsClimato(a: Archive, t: Date): Map<number, number> {
  const base = new Date(t.getTime());
  base.setUTCSeconds(0, 0);
  const m = base.getUTCMinutes();
  base.setUTCMinutes(0);
  if (m >= 30) base.setUTCHours(base.getUTCHours() + 1);
  const annees = [...new Set([...a.keys()].map((k) => new Date(k * 1000).getUTCFullYear()))].sort((x, y) => x - y);
  const out = new Map<number, number>();
  for (const an of annees) {
    let jour = base.getUTCDate();
    if (base.getUTCMonth() === 1 && jour === 29 && !(an % 4 === 0 && (an % 100 !== 0 || an % 400 === 0))) jour = 28;
    const c = Date.UTC(an, base.getUTCMonth(), jour, base.getUTCHours());
    for (let dj = -FENETRE_CLIMATO_J; dj <= FENETRE_CLIMATO_J; dj++) {
      for (let dh = -FENETRE_CLIMATO_H; dh <= FENETRE_CLIMATO_H; dh++) {
        const k = (c + dj * 86_400_000 + dh * 3_600_000) / 1000;
        const v = a.get(k);
        if (v !== undefined) out.set(k, v);
      }
    }
  }
  return out;
}

const vide = (niveau: Niveau): MeteoSite => ({ niveau, pastille: null, raisons: [], proba: null, n: 0, nuages: null, bas: null, moyen: null,
  haut: null, pluie: null, hr: null, rosee: null, temp: null, vent: null, rafales: null });

export function evaluerSite(d: Donnees, t: Date, maintenant: Date): MeteoSite {
  const niv = niveau(t, maintenant);
  if (niv === 'passe') return vide('passe');
  if (niv === 'prevision' || niv === 'tendance') {
    const s = d.prevision;
    if (!s) return vide('indisponible');
    const m = vide(niv);
    VARIABLES.forEach((cle, i) => {
      const nom = NOMS[i]!;
      m[nom] = nom === 'pluie' ? precipitation(s, t) : interpoler(s, cle, t);
    });
    [m.pastille, m.raisons] = pastillePrevision(m);
    if (m.pastille === null) m.niveau = 'indisponible';
    return m;
  }
  if (d.ensemble) {
    const mb = membres(d.ensemble, t);
    if (mb.size >= MEMBRES_MIN) {
      const m = vide('ensemble');
      const vals = [...mb.values()];
      m.n = vals.length;
      m.proba = vals.filter((v) => v <= SEUILS.degage).length / vals.length;
      m.nuages = [...vals].sort((x, y) => x - y)[Math.floor(vals.length / 2)]!;
      m.pastille = pastilleProba(m.proba);
      return m;
    }
  }
  if (d.archive) {
    const e = echantillonsClimato(d.archive, t);
    if (e.size >= ECHANTILLONS_MIN) {
      const m = vide('climatologie');
      m.n = e.size;
      m.proba = [...e.values()].filter((v) => v <= SEUILS.degage).length / e.size;
      return m;
    }
  }
  return vide('indisponible');
}

export function evaluerCreneau(d1: Donnees, d2: Donnees, t: Date, maintenant: Date): MeteoCreneau {
  const s: [MeteoSite, MeteoSite] = [evaluerSite(d1, t, maintenant), evaluerSite(d2, t, maintenant)];
  const niv = s.map((x) => x.niveau);
  let n: Niveau;
  if (niv.includes('passe')) n = 'passe';
  else if (niv.includes('indisponible')) n = 'indisponible';
  else n = niv.reduce((a, b) => (FIABILITE.indexOf(b) > FIABILITE.indexOf(a) ? b : a));
  let past: Pastille | null = null;
  if ((n === 'prevision' || n === 'tendance' || n === 'ensemble') && s.every((x) => x.pastille)) {
    past = s.map((x) => x.pastille!).reduce((a, b) => (ORDRE[b]! > ORDRE[a]! ? b : a));
  }
  let deux: number | null = null;
  const S = SEUILS.degage;
  if (n === 'ensemble' && niv[0] === 'ensemble' && niv[1] === 'ensemble') {
    const m1 = membres(d1.ensemble!, t);
    const m2 = membres(d2.ensemble!, t);
    const com = [...m1.keys()].filter((k) => m2.has(k));
    if (com.length >= MEMBRES_MIN) deux = com.filter((k) => m1.get(k)! <= S && m2.get(k)! <= S).length / com.length;
  } else if (n === 'climatologie' && niv[0] === niv[1]) {
    const e1 = echantillonsClimato(d1.archive!, t);
    const e2 = echantillonsClimato(d2.archive!, t);
    const com = [...e1.keys()].filter((k) => e2.has(k));
    if (com.length >= ECHANTILLONS_MIN) deux = com.filter((k) => e1.get(k)! <= S && e2.get(k)! <= S).length / com.length;
  }
  return { niveau: n, pastille: past, sites: s, proba_deux: deux };
}

// ------------------------------------------------------------------ réseau
export function urls(lat: number, lon: number, maintenant: Date): Record<Type, string> {
  const a = maintenant.getUTCFullYear();
  const v: Record<string, string> = { lat: lat.toFixed(2), lon: lon.toFixed(2), debut: `${a - ANNEES_CLIMATO}-01-01`, fin: `${a - 1}-12-31` };
  const f = (u: string): string => u.replace(/\{(\w+)\}/g, (_, k: string) => v[k]!);
  return { prevision: f(URLS.prevision), ensemble: f(URLS.ensemble), archive: f(URLS.archive) };
}

const CLE_CACHE = 'coupole-meteo:';

function lireCache(url: string, type: Type, maintenant: Date): [unknown, Date] | null {
  try {
    const e = JSON.parse(localStorage.getItem(CLE_CACHE + url) ?? 'null') as { obtenue: string; doc: unknown } | null;
    if (!e) return null;
    const o = new Date(e.obtenue);
    const age = (maintenant.getTime() - o.getTime()) / 1000;
    return age >= 0 && age < DUREE_CACHE[type] ? [e.doc, o] : null;
  } catch {
    return null;
  }
}

/** Garde la réponse (réduite : seulement ce qui sert) ; navigation privée ou quota plein : rien n'est gardé. */
function garder(url: string, doc: unknown, obtenue: Date): void {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {             // ménage : les entrées de plus de 30 jours
      const k = localStorage.key(i);
      if (!k?.startsWith(CLE_CACHE)) continue;
      const o = Date.parse((JSON.parse(localStorage.getItem(k) ?? '{}') as { obtenue?: string }).obtenue ?? '');
      if (!(obtenue.getTime() - o < 30 * 86_400_000)) localStorage.removeItem(k);
    }
    localStorage.setItem(CLE_CACHE + url, JSON.stringify({ obtenue: obtenue.toISOString(), doc: { hourly: (doc as Doc).hourly } }));
  } catch {
    /* rien */
  }
}

export type Lecteur = (url: string) => Promise<unknown>;

async function lireReseau(url: string): Promise<unknown> {
  const arret = new AbortController();
  const minuteur = setTimeout(() => arret.abort(), 20_000);
  try {
    const r = await fetch(url, { signal: arret.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally {
    clearTimeout(minuteur);
  }
}

export async function obtenir(url: string, type: Type, maintenant: Date, lire: Lecteur | null): Promise<[unknown, Date]> {
  if (!lire) {
    const c = lireCache(url, type, maintenant);
    if (c) return c;
  }
  const doc = await (lire ?? lireReseau)(url);
  if (!lire) garder(url, doc, maintenant);
  return [doc, maintenant];
}

/** Données des lieux pour les instants donnés : une requête par lieu et par type, seulement les types utiles. */
export async function donneesSites(sites: { lat: number; lon: number }[], instants: Date[], maintenant = new Date(),
  lire: Lecteur | null = null): Promise<[Donnees[], Info]> {
  const nivs = instants.map((t) => niveau(t, maintenant));
  const types: Type[] = [];
  if (nivs.some((n) => n === 'prevision' || n === 'tendance')) types.push('prevision');
  const loin = instants.filter((_, i) => nivs[i] === 'loin');
  if (loin.some((t) => t.getTime() - maintenant.getTime() < JOURS_ENSEMBLE * 86_400_000)) types.push('ensemble');
  const out: Donnees[] = sites.map(() => ({}));
  const info: Info = { etat: 'aucune', obtenue: null, erreurs: [], types: [] };
  if (!types.length && !loin.length) return [out, info];
  let essais = 0;
  let reussis = 0;
  const charger = async (i: number, type: Type): Promise<void> => {
    essais++;
    const url = urls(sites[i]!.lat, sites[i]!.lon, maintenant)[type];
    try {
      const [doc, quand] = await obtenir(url, type, maintenant, lire);
      if (type === 'archive') out[i]!.archive = lireArchive(doc);
      else out[i]![type] = lireHoraire(doc);
      reussis++;
      if (!info.types.includes(type)) info.types.push(type);
      if (type !== 'archive' && (info.obtenue === null || quand < info.obtenue)) info.obtenue = quand;
    } catch (e) {
      info.erreurs.push(`${type}: ${String(e).slice(0, 120)}`);
    }
  };
  await Promise.all(sites.flatMap((_, i) => types.map((type) => charger(i, type))));
  const besoin = loin.some((t) => !out.every((o) => (o.ensemble ? membres(o.ensemble, t).size >= MEMBRES_MIN : false)));
  if (besoin) await Promise.all(sites.map((_, i) => charger(i, 'archive')));
  info.etat = reussis === essais ? 'ok' : reussis ? 'partielle' : 'indisponible';
  return [out, info];
}

export function heuresNuit(debut: Date, fin: Date): Date[] {
  const t = new Date(debut.getTime());
  t.setUTCMinutes(0, 0, 0);
  if (t < debut) t.setUTCHours(t.getUTCHours() + 1);
  const out: Date[] = [];
  while (t <= fin && out.length < 24) {
    out.push(new Date(t.getTime()));
    t.setUTCHours(t.getUTCHours() + 1);
  }
  return out;
}

// ------------------------------------------------------------------ exports
export const pct = (x: number | null): string => (x === null ? '' : String(pround(x)));
/** Arrondi de Python ('%.1f', '%.2f') : demi au pair, sur la valeur binaire — ici toFixed, identique pour ces valeurs. */
const fx = (x: number, c: number): string => x.toFixed(c);

export function colonnesCsv(): string[] {
  const c = ['meteo_niveau', 'meteo', 'meteo1', 'meteo2'];
  for (const n of NOMS) c.push(n + '1', n + '2');
  return [...c, 'proba1', 'proba2', 'proba_deux', 'meteo_obtenue'];
}

const isoMinute = (d: Date): string => d.toISOString().slice(0, 16) + 'Z';

export function valeursCsv(m: MeteoCreneau | null | undefined, obtenue: Date | null): string[] {
  if (!m) return colonnesCsv().map(() => '');
  const s = m.sites;
  const out = [m.niveau, m.pastille ?? '', s[0].pastille ?? '', s[1].pastille ?? ''];
  for (const n of NOMS) {
    for (const k of [0, 1]) {
      const v = s[k]![n];
      out.push(v === null ? '' : ['rosee', 'temp', 'vent', 'rafales'].includes(n) ? fx(v, 1) : pct(v));
    }
  }
  for (const k of [0, 1]) out.push(s[k]!.proba === null ? '' : fx(s[k]!.proba!, 2));
  out.push(m.proba_deux === null ? '' : fx(m.proba_deux, 2));
  out.push(obtenue && ['prevision', 'tendance', 'ensemble'].includes(m.niveau) ? isoMinute(obtenue) : '');
  return out;
}

export function resumeIcs(m: MeteoCreneau | null | undefined, obtenue: Date | null, noms: string[]): string {
  if (!m) return '';
  const n = m.niveau;
  const mots: Record<string, string> = { vert: 'favorable', orange: 'incertaine', rouge: 'défavorable' };
  const quand = obtenue ? obtenue.toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : '';
  if (n === 'passe') return '';
  if (n === 'indisponible') return 'météo indisponible';
  const probas = [0, 1].map((k) => `${noms[k]} ${pct(100 * m.sites[k]!.proba!)} %`).join(' / ');
  const deux = m.proba_deux === null ? '' : `, les deux ${pct(100 * m.proba_deux)} %`;
  if (n === 'climatologie') return `statistique ERA5 (pas une prévision) : ciel dégagé ${probas}${deux}`;
  if (n === 'ensemble') return `ensemble ECMWF du ${quand} : ciel dégagé ${probas}${deux} — ${mots[m.pastille!]}`;
  const d = m.sites.map((x, k) => `${noms[k]} nuages ${pct(x.nuages)} % (bas ${pct(x.bas)}, moyens ${pct(x.moyen)}, hauts ${pct(x.haut)}), pluie ${pct(x.pluie)} %, HR ${pct(x.hr)} %, vent ${pct(x.vent)} km·h⁻¹`).join(' / ');
  return `${n === 'prevision' ? 'prévision' : 'tendance'} Open-Meteo du ${quand} : ${mots[m.pastille!]} — ${d}`;
}

/** Probabilité « les deux lieux dégagés » ; à défaut, la plus faible des deux. */
export function probaAffichee(m: MeteoCreneau): number | null {
  if (m.proba_deux !== null) return m.proba_deux;
  const ps = m.sites.map((x) => x.proba).filter((x): x is number => x !== null);
  return ps.length ? Math.min(...ps) : null;
}
