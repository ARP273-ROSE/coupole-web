/**
 * Pluies de météores (TP « Observation des météores ») — jumeau de `coupole/modules/td/meteores.py` de Coupole :
 * mêmes données (calendrier 2027 de l'IMO, pentes de Jenniskens 1994), mêmes formules, mêmes règles de la fiche IMO.
 *
 *   ZHR = N · r^(6,5 − LM) / (F · t_eff · sin h)        n = ZHR · F · sin h / r^(6,5 − LM)
 *   ZHR(λ) = ZHR_max · 10^(−B |λ − λ_max|) (deux composantes pondérées pour QUA, PER, GEM, URS) ; sans pente publiée,
 *   B = 2 / |Δλ| de chaque côté (1 % du maximum aux limites d'activité) : profil indicatif.
 *
 * Astronomie : Soleil de Meeus (astro.soleil), Lune de Meeus (lune_meeus), précession IAU 1976 et temps sidéral
 * apparent comme le planificateur de parallaxe (td_planif) ; longitude solaire J2000 = longitude apparente de Meeus
 * moins la précession générale en longitude.  Écart au bureau (ERFA) : quelques millièmes de degré.
 */
import DONNEES from '../donnees/genere/meteores_imo.json';
import LM_IMO from '../donnees/genere/lm_imo.json';
import { jour_julien, soleil } from './astro';
import { lunePosition } from './lune_meeus';
import { ecef, type V3 } from './td_parallaxe';
import { gast, hauteurAz, plages, precession, soleilTerre, versTerre, type Site } from './td_planif';
import { hauteurRelief, type Horizon } from './td_relief';

const RAD = Math.PI / 180;
export const SOLEIL_MAX = -12.0;
export const H_RADIANT_MIN = 20.0;
export const LUNE_NEGLIGEABLE = 0.25;
export const CHAMP_H = 60.0;
export const CHAMP_SEP = 30.0;
const PRECESSION_DEG_SIECLE = 1.396_971_37;
const JOUR_MS = 86_400_000;

export interface Pluie {
  code: string;
  nom: { fr: string; en: string };
  iau: number;
  debut: string;
  fin: string;
  max: string | null;
  lambda_max: number | null;
  alpha: number;
  delta: number;
  v: number;
  r: number;
  zhr: number;
  note_zhr: string;
  radiants?: [string, number, number][];
  profil?: [number, number, number][];
}

const DOC = DONNEES as unknown as { source: { imo: string; pentes: string; imo_2026?: string; modele?: string; notes?: Record<string, { fr: string; en: string }> }; annee_tableaux: number; pluies: Pluie[] };
export const PLUIES: readonly Pluie[] = DOC.pluies;
export const SOURCES = DOC.source;

export function pluie(code: string): Pluie {
  const p = PLUIES.find((x) => x.code === code);
  if (!p) throw new Error(code);
  return p;
}
export const variable = (p: Pluie): boolean => p.note_zhr === 'var';

const mod = (x: number, m: number): number => ((x % m) + m) % m;

// ------------------------------------------------------------------ temps
export const jjDe = (t: Date): number => t.getTime() / JOUR_MS + 2_440_587.5;
export const dateDeJj = (jj: number): Date => new Date((jj - 2_440_587.5) * JOUR_MS);

/** λ⊙ (°, équinoxe J2000) à la date julienne UTC jj (TT ≈ UTC + 69,184 s). */
export function longitudeSolaire(jj: number): number {
  const jt = jj + 69.184 / 86400;
  const t = (jt - 2_451_545.0) / 36_525.0;
  return mod(soleil(jt).lambda - PRECESSION_DEG_SIECLE * t, 360);
}

export function jjLongitude(lam: number, annee: number): number {
  const j0 = jour_julien(annee, 1, 1.0);
  let jj = j0 + mod(lam - longitudeSolaire(j0), 360) / 0.985_647;
  for (let k = 0; k < 6; k++) {
    const d = mod(lam - longitudeSolaire(jj) + 180, 360) - 180;
    jj += d / 0.985_647;
    if (Math.abs(d) < 1e-7) break;
  }
  return jj;
}

function lamDate(mmjj: string, annee: number, finDeJournee = false): number {
  const [m, j] = mmjj.split('-').map(Number) as [number, number];
  return longitudeSolaire(jour_julien(annee, m, j) + (finDeJournee ? 1 : 0));
}

interface Geometrie { l0: number; l1: number; lm: number | null; largeur: number; um: number | null; pts: [number, number, number][] }
const GEO = new Map<string, Geometrie>();

function geometrie(code: string): Geometrie {
  let g = GEO.get(code);
  if (g) return g;
  const p = pluie(code);
  const an = DOC.annee_tableaux;
  const l0 = lamDate(p.debut, an);
  const l1 = lamDate(p.fin, an, true);
  const lm = p.lambda_max;
  const u = (lam: number): number => mod(lam - l0 + 30, 360) - 30;
  let pts = (p.radiants ?? []).map(([d, a, de]) => [u(lamDate(d, an)), a, de] as [number, number, number]);
  pts.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
  if (pts.length) {
    const a0 = pts[0]![1];
    pts = pts.map(([x, a, de]) => [x, a0 + mod(a - a0 + 180, 360) - 180, de]);
  }
  g = { l0, l1, lm, largeur: mod(l1 - l0, 360), um: lm !== null ? u(lm) : null, pts };
  GEO.set(code, g);
  return g;
}
export const geometrieDe = geometrie;

export function actif(code: string, lam: number): boolean {
  const g = geometrie(code);
  return mod(lam - g.l0, 360) <= g.largeur;
}

export function radiant(code: string, lam: number): [number, number] {
  const p = pluie(code);
  const pts = geometrie(code).pts;
  if (!pts.length) return [p.alpha, p.delta];
  if (pts.length === 1) return [mod(pts[0]![1], 360), pts[0]![2]];
  const x = mod(lam - geometrie(code).l0 + 30, 360) - 30;
  let i = 0;
  while (i < pts.length - 2 && x > pts[i + 1]![0]) i++;
  const [x0, a0, d0] = pts[i]!;
  const [x1, a1, d1] = pts[i + 1]!;
  const f = (x - x0) / (x1 - x0);
  return [mod(a0 + f * (a1 - a0), 360), d0 + f * (d1 - d0)];
}

export function zhr(code: string, lam: number, zhrMax: number | null = null): number {
  const p = pluie(code);
  const g = geometrie(code);
  if (!actif(code, lam)) return 0;
  const zm = zhrMax ?? p.zhr;
  if (g.um === null) return zm;
  const dl = mod(lam - g.l0 + 30, 360) - 30 - g.um;
  if (p.profil?.length) {
    const tot = p.profil.reduce((s, c) => s + c[0], 0);
    return (zm * p.profil.reduce((s, c) => s + c[0] * 10 ** (-(dl < 0 ? c[1] : c[2]) * Math.abs(dl)), 0)) / tot;
  }
  const cote = dl < 0 ? g.um : g.largeur - g.um;
  return zm * 10 ** ((-2 * Math.abs(dl)) / Math.max(cote, 0.5));
}

export const pentePubliee = (code: string): boolean => !!pluie(code).profil?.length || geometrie(code).um === null;

export function tauxAttendu(z: number, h: number, lm = 6.5, f = 1, r = 2.5): number {
  return h <= 0 ? 0 : (z * f * Math.sin(h * RAD)) / r ** (6.5 - lm);
}

// ------------------------------------------------------------------ positions
function direction(alpha: number, delta: number): V3 {
  const a = alpha * RAD;
  const d = delta * RAD;
  return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
}

/** Direction J2000 → repère terrestre à l'instant t (précession puis temps sidéral apparent). */
function versTerreJ2000(u: V3, t: Date): V3 {
  const P = precession(t);
  const w: V3 = [0, 1, 2].map((k) => P[k]![0]! * u[0] + P[k]![1]! * u[1] + P[k]![2]! * u[2]) as V3;
  return versTerre(w, gast(t));
}

export function hauteurAzDe(site: Site, alpha: number, delta: number, t: Date): [number, number] {
  const [h, az] = hauteurAz(site, versTerreJ2000(direction(alpha, delta), t));
  return [h, az];
}

export function hauteurRadiant(site: Site, code: string, t: Date): number {
  const [a, d] = radiant(code, longitudeSolaire(jjDe(t)));
  return hauteurAzDe(site, a, d, t)[0];
}

export function fractionLune(t: Date): number {
  const s = soleilTerre(t);
  const l = lunePosition(t).terrestre;
  const c = (s[0] * l[0] + s[1] * l[1] + s[2] * l[2]) / (Math.hypot(...s) * Math.hypot(...l));
  return (1 - c) / 2;
}

// ------------------------------------------------------------------ calendrier
export interface LigneCalendrier {
  code: string; nom: { fr: string; en: string }; iau: number;
  debut: Date; fin: Date; max: Date | null; lambda_max: number | null;
  zhr: number; note_zhr: string; r: number; v: number; alpha: number; delta: number; pente: boolean;
  lune?: number; culmination?: number;
}
const CAL = new Map<number, LigneCalendrier[]>();

export function calendrier(annee: number, site: Site | null = null): LigneCalendrier[] {
  let base = CAL.get(annee);
  if (!base) {
    base = PLUIES.map((p) => {
      const g = geometrie(p.code);
      const jm = g.lm !== null ? jjLongitude(g.lm, annee) : null;
      let j0 = jjLongitude(g.l0, annee);
      const ref = jm ?? j0;
      if (j0 > ref) j0 = jjLongitude(g.l0, annee - 1);
      let j1 = jjLongitude(g.l1, annee);
      if (j1 < ref) j1 = jjLongitude(g.l1, annee + 1);
      const [a, d] = radiant(p.code, g.lm ?? g.l0);
      const e: LigneCalendrier = {
        code: p.code, nom: p.nom, iau: p.iau, debut: dateDeJj(j0 + 0.5), fin: dateDeJj(j1 - 0.5),
        max: jm !== null ? dateDeJj(jm) : null, lambda_max: g.lm, zhr: p.zhr, note_zhr: p.note_zhr, r: p.r, v: p.v,
        alpha: a, delta: d, pente: pentePubliee(p.code),
      };
      if (jm !== null) e.lune = fractionLune(dateDeJj(jm));
      return e;
    });
    base.sort((x, y) => (x.max ?? x.debut).getTime() - (y.max ?? y.debut).getTime());
    CAL.set(annee, base);
  }
  return base.map((e) => (site ? { ...e, culmination: 90 - Math.abs(site.lat - e.delta) } : { ...e }));
}

// ------------------------------------------------------------------ une nuit
/** Midi solaire moyen du lieu, le jour donné (jour = « AAAA-MM-JJ » ou [a, m, j]). */
export function midiLocal(site: Site, a: number, m: number, j: number): Date {
  return new Date(Date.UTC(a, m - 1, j, 12) - (site.lon / 15) * 3_600_000);
}

export function champ(azR: number, hR: number, azL: number | null): [number, number] | null {
  if (hR < H_RADIANT_MIN) return null;
  const hr = hR * RAD;
  const hc = CHAMP_H * RAD;
  const c = (Math.cos(CHAMP_SEP * RAD) - Math.sin(hr) * Math.sin(hc)) / (Math.cos(hr) * Math.cos(hc));
  const daz = Math.acos(Math.max(-1, Math.min(1, c))) / RAD;
  const cands = [mod(azR + daz, 360), mod(azR - daz, 360)];
  if (azL !== null) cands.sort((x, y) => Math.abs(mod(y - azL + 180, 360) - 180) - Math.abs(mod(x - azL + 180, 360) - 180));
  return [cands[0]!, CHAMP_H];
}

export interface PluieNuit {
  code: string; nom: { fr: string; en: string }; alpha: number; delta: number;
  h: number[]; az: number[]; zhr: number[]; taux: number[]; utile: boolean[];
  heures: number; attendu: number; r: number; variable: boolean;
  meilleur: number | null; champ: [number, number] | null;
  relief: number[]; cache: boolean[]; sortie_relief: [Date, number, number] | null;
}
export interface EvenementLune { type: 'lever' | 'coucher'; t: Date; az: number }
export interface Nuit {
  debut: Date; pas_s: number; soleil: number[]; lune: number[]; lune_az: number[]; lune_frac: number;
  nuit: [number, number] | null; pluies: PluieNuit[];
  crepuscules: Record<string, [Date | null, Date | null]>; lune_evenements: EvenementLune[]; lune_visible: boolean[];
  horizon: Horizon | null; lm: number; f: number; site: Site;
  /** matrices de précession et temps sidéral de chaque pas (directions fixes sur le ciel) */
  prec: number[][][]; th: number[];
}
export const instant = (N: Nuit, i: number): Date => new Date(N.debut.getTime() + i * N.pas_s * 1000);

export const SEUILS_SOLEIL: Record<string, number> = { soleil: -0.8333, civil: -6, nautique: -12, astro: -18 };

function passage(t0: Date, pasMs: number, f: number[], j: number): Date {
  const a = f[j - 1]!;
  const b = f[j]!;
  return new Date(t0.getTime() + pasMs * (j - 1 + a / (a - b)));
}

function soirMatin(t0: Date, pasMs: number, f: number[]): [Date | null, Date | null] {
  let soir: Date | null = null;
  let matin: Date | null = null;
  for (let j = 1; j < f.length; j++) {
    const a = f[j - 1]! > 0;
    const b = f[j]! > 0;
    if (a && !b && soir === null) soir = passage(t0, pasMs, f, j);
    if (!a && b) matin = passage(t0, pasMs, f, j);
  }
  return [soir, matin];
}

/** Réfraction (°) pour une hauteur apparente (Bennett 1982, 1010 hPa, 10 °C). */
export const refractionDeg = (hApp: number): number => {
  const h = Math.max(hApp, -1);
  return Math.max(1 / Math.tan((h + 7.31 / (h + 4.4)) * RAD), 0) / 60;
};

/** Hauteur géométrique du centre de la Lune quand son bord supérieur affleure l'horizon apparent (plat ou relief). */
export function seuilLune(azL: number, distKm: number, horizon: Horizon | null): number {
  const rel = horizon ? hauteurRelief(horizon, azL) : 0;
  return rel - refractionDeg(Math.max(rel, 0)) - Math.asin(1737.4 / distKm) / RAD;
}

export function nuit(site: Site, jour: [number, number, number], lm = 6.0, f = 1.0, codes: string[] | null = null,
  pasMin = 5.0, zhrForce: Record<string, number> = {}, horizon: Horizon | null = null): Nuit {
  const t0 = midiLocal(site, ...jour);
  const n = Math.round((24 * 60) / pasMin) + 1;
  const O = ecef(site.lat, site.lon, site.alt_m);
  const T: Date[] = [];
  const hs: number[] = [];
  const hl: number[] = [];
  const azl: number[] = [];
  const dl: number[] = [];
  const P: number[][][] = [];
  const th: number[] = [];
  let frac = 0;
  for (let i = 0; i < n; i++) {
    const t = new Date(t0.getTime() + i * pasMin * 60_000);
    T.push(t);
    P.push(precession(t));
    th.push(gast(t));
    const S = soleilTerre(t);
    hs.push(hauteurAz(site, [S[0] - O[0], S[1] - O[1], S[2] - O[2]])[0]);
    const lp = lunePosition(t);
    const L = lp.terrestre;
    const [h, az] = hauteurAz(site, [L[0] - O[0], L[1] - O[1], L[2] - O[2]]);
    hl.push(h);
    azl.push(az);
    dl.push(lp.distance_km);
    if (i === Math.floor(n / 2)) frac = fractionLune(t);
  }
  const noir = hs.map((h) => h < SOLEIL_MAX);
  const pl = plages(noir);
  const pasMs = pasMin * 60_000;
  const cre: Record<string, [Date | null, Date | null]> = {};
  for (const [k, x] of Object.entries(SEUILS_SOLEIL)) cre[k] = soirMatin(t0, pasMs, hs.map((h) => h - x));
  const fl = hl.map((h, i) => h - seuilLune(azl[i]!, dl[i]!, horizon));
  const visL = fl.map((x) => x > 0);
  const luneEv: EvenementLune[] = [];
  for (let j = 1; j < n; j++) {
    if (visL[j] === visL[j - 1]) continue;
    const x = fl[j - 1]! / (fl[j - 1]! - fl[j]!);
    const az = mod(azl[j - 1]! + (mod(azl[j]! - azl[j - 1]! + 180, 360) - 180) * x, 360);
    luneEv.push({ type: visL[j] ? 'lever' : 'coucher', t: passage(t0, pasMs, fl, j), az });
  }
  const luneOk = visL.map((v) => !v || frac <= LUNE_NEGLIGEABLE);
  const jj0 = jjDe(t0);
  const la0 = longitudeSolaire(jj0);
  const la1 = longitudeSolaire(jj0 + ((n - 1) * pasMin) / 1440);
  const lamT = T.map((_, i) => la0 + (mod(la1 - la0, 360) * i) / (n - 1));
  const lmid = mod(lamT[Math.floor(n / 2)]!, 360);
  const out: PluieNuit[] = [];
  for (const p of PLUIES) {
    if (codes !== null && !codes.includes(p.code)) continue;
    if (codes === null && !actif(p.code, lmid)) continue;
    const zm = zhrForce[p.code] ?? null;
    const [a, d] = radiant(p.code, lmid);
    const u = direction(a, d);
    const h: number[] = [];
    const az: number[] = [];
    for (let i = 0; i < n; i++) {
      const Pm = P[i]!;
      const w: V3 = [0, 1, 2].map((k) => Pm[k]![0]! * u[0] + Pm[k]![1]! * u[1] + Pm[k]![2]! * u[2]) as V3;
      const [hh, aa] = hauteurAz(site, versTerre(w, th[i]!));
      h.push(hh);
      az.push(aa);
    }
    const z = lamT.map((x) => zhr(p.code, mod(x, 360), zm));
    const taux = z.map((x, i) => (x * f * Math.sin(Math.max(h[i]!, 0) * RAD)) / p.r ** (6.5 - lm));
    const hrel = horizon ? az.map((x) => hauteurRelief(horizon, x)) : az.map(() => 0);
    const utile = noir.map((x, i) => x && h[i]! >= Math.max(H_RADIANT_MIN, hrel[i]!) && luneOk[i]!);
    const nu = utile.filter(Boolean).length;
    const e: PluieNuit = {
      code: p.code, nom: p.nom, alpha: a, delta: d, h, az, zhr: z, taux, utile,
      heures: (nu * pasMin) / 60, attendu: (taux.reduce((s, x, i) => s + (utile[i] ? x : 0), 0) * pasMin) / 60,
      r: p.r, variable: variable(p) && zm === null, meilleur: null, champ: null,
      relief: hrel, cache: h.map((x, i) => x > 0 && x < hrel[i]!), sortie_relief: null,
    };
    if (nu) {
      let best = -1;
      let v = -1;
      for (let i = 0; i < n; i++) if (utile[i] && taux[i]! > v) { v = taux[i]!; best = i; }
      e.meilleur = best;
      e.champ = champ(az[best]!, h[best]!, visL[best] ? azl[best]! : null);
    }
    if (horizon) {
      for (let j = 1; j < n; j++) {
        if (noir[j] && h[j]! >= hrel[j]! && h[j - 1]! < hrel[j - 1]!) {
          const fa = h[j - 1]! - hrel[j - 1]!;
          const fb = h[j]! - hrel[j]!;
          e.sortie_relief = [new Date(t0.getTime() + pasMs * (j - 1 + fa / (fa - fb))), az[j]!, hrel[j]!];
          break;
        }
      }
    }
    out.push(e);
  }
  out.sort((x, y) => y.attendu - x.attendu);
  return {
    debut: t0, pas_s: pasMin * 60, soleil: hs, lune: hl, lune_az: azl, lune_frac: frac, nuit: pl[0] ?? null, pluies: out,
    crepuscules: cre, lune_evenements: luneEv, lune_visible: visL, horizon, lm, f, site, prec: P, th,
  };
}

// ------------------------------------------------------------------ où regarder
export interface ChampLm { n: number; constellation: string; coins: string[]; atlas_brno: number | null; coins_radec: [number, number][]; centre: [number, number] }
export interface Repere { nom: { fr: string; en: string }; alpha: number; delta: number; v: number }
const LMD = LM_IMO as unknown as {
  source: Record<string, string>; saut_max: number; h_min: number; champ_voie_lactee: number;
  champs: ChampLm[]; tables: Record<string, [number, number][]>; reperes: Repere[];
};
export const DONNEES_LM = LMD;
export const CHAMP_HMIN = 50;
export const CHAMP_HMAX = 70;
export const CHAMP_HPAS = 2.5;
export const CHAMP_AZPAS = 5;
export const CHAMP_SEP_MIN = 30;
export const CHAMP_SEP_MAX = 40;
const CHAMP_H_VISE = 60;
const CHAMP_SEP_VISE = 35;
export const CHAMP_TENU: [number, number] = [48, 72];
const CHAMP_TENU_MAX_H = 12;
const ALIGNE_DEG = 15;
const ALIGNE_PRES_DEG = 60;
const AUTRE_RADIANT_DEG = 20;
const LUEUR_PENALITE = 12;
const RELIEF_SANS_PENALITE = 10;
const LUNE_ECART_DEG = 90;
const PAS_CHAMPS_MIN = 10;

const ps3 = (u: V3, v: V3): number => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
const sep = (u: V3, v: V3): number => Math.acos(Math.max(-1, Math.min(1, ps3(u, v)))) / RAD;
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function cap(c: V3, p: V3): number {
  const n = croix(c, p);
  let e = croix([0, 0, 1], c);
  const ne = Math.hypot(...e);
  e = [e[0] / ne, e[1] / ne, e[2] / ne];
  const nn = croix(c, e);
  const t = croix(n, c);
  return mod(Math.atan2(ps3(t, nn), ps3(t, e)) / RAD, 180);
}
function radecDe(v: V3): [number, number] {
  const r = Math.hypot(...v);
  return [mod(Math.atan2(v[1], v[0]) / RAD, 360), Math.asin(Math.max(-1, Math.min(1, v[2] / r))) / RAD];
}
export function dansSecteurs(az: number, secteurs: [number, number][]): boolean {
  return secteurs.some(([a1, a2]) => mod(az - a1, 360) <= mod(a2 - a1, 360));
}

/** Direction J2000 du point (hauteur, azimut) du ciel du lieu au pas i de la nuit. */
function altazVersJ2000(N: Nuit, i: number, alt: number, az: number): V3 {
  const la = N.site.lat * RAD;
  const lo = N.site.lon * RAD;
  const E: V3 = [-Math.sin(lo), Math.cos(lo), 0];
  const No: V3 = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)];
  const Z: V3 = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
  const a = alt * RAD;
  const z = az * RAD;
  const ca = Math.cos(a) * Math.sin(z);
  const cb = Math.cos(a) * Math.cos(z);
  const sa = Math.sin(a);
  const v: V3 = [ca * E[0] + cb * No[0] + sa * Z[0], ca * E[1] + cb * No[1] + sa * Z[1], ca * E[2] + cb * No[2] + sa * Z[2]];
  const w = versTerre(v, -N.th[i]!);
  const P = N.prec[i]!;
  return [0, 1, 2].map((k) => P[0]![k]! * w[0] + P[1]![k]! * w[1] + P[2]![k]! * w[2]) as V3;
}

function hauteurDir(N: Nuit, u: V3, i: number): [number, number] {
  const P = N.prec[i]!;
  const w: V3 = [0, 1, 2].map((k) => P[k]![0]! * u[0] + P[k]![1]! * u[1] + P[k]![2]! * u[2]) as V3;
  const [h, az] = hauteurAz(N.site, versTerre(w, N.th[i]!));
  return [h, az];
}

export function repere(u: V3): [{ fr: string; en: string }, number] {
  let best = LMD.reperes[0]!;
  let d = Infinity;
  for (const r of LMD.reperes) {
    const x = sep(direction(r.alpha, r.delta), u);
    if (x < d) {
      d = x;
      best = r;
    }
  }
  return [best.nom, d];
}

export interface BlocChamp {
  i: number; j: number; debut: Date; fin: Date; az0: number; h0: number; az1: number; h1: number;
  alpha: number; delta: number; alpha10: number; delta10: number; repere: { fr: string; en: string }; sep_repere: number;
  sep_radiant: number; note: number; code: string;
}

/** Où regarder, bloc par bloc (jumeau de meteores.champs_nuit) : centre à 30-40° du radiant, 50-70° de hauteur, note
 * −|h − 60| − 1,5 |écart − 35| moins les pénalités (radiants alignés, autre radiant, lueur, relief, Lune), puis tenu
 * fixe en α, δ tant qu'il reste entre 48 et 72° de hauteur. */
export function champsNuit(N: Nuit, code: string | null = null, eviter: [number, number][] = [], autres: string[] | null = null): BlocChamp[] {
  if (!N.nuit || !N.pluies.length) return [];
  const e = code ? N.pluies.find((x) => x.code === code) : N.pluies[0];
  if (!e) return [];
  const vG = direction(e.alpha, e.delta);
  const lam = longitudeSolaire(jjDe(instant(N, Math.floor(N.soleil.length / 2))));
  const codesAutres = autres ?? N.pluies.filter((x) => x.code !== e.code).map((x) => x.code);
  const W = codesAutres.map((c) => direction(...radiant(c, lam)));
  const ok = e.h.map((h, i) => h >= Math.max(H_RADIANT_MIN, e.relief[i]!));
  const pas = Math.max(1, Math.round((PAS_CHAMPS_MIN * 60) / N.pas_s));
  const idx: number[] = [];
  for (let i = N.nuit[0]; i <= N.nuit[1]; i += pas) idx.push(i);
  const cands: [number, number, number][] = [];
  for (let a = CHAMP_HMIN; a <= CHAMP_HMAX + 1e-9; a += CHAMP_HPAS) {
    for (let z = 0; z < 360; z += CHAMP_AZPAS) {
      const hor = N.horizon ? hauteurRelief(N.horizon, z) : 0;
      cands.push([a, z, -LUEUR_PENALITE * (dansSecteurs(z, eviter) ? 1 : 0) - 0.5 * Math.max(0, hor - RELIEF_SANS_PENALITE)]);
    }
  }
  const blocs: BlocChamp[] = [];
  let q = 0;
  while (q < idx.length) {
    const i = idx[q]!;
    if (!ok[i]) {
      q++;
      continue;
    }
    const ul = N.lune_visible[i] ? altazVersJ2000(N, i, N.lune[i]!, N.lune_az[i]!) : null;
    let best = -Infinity;
    let bu: V3 | null = null;
    for (const [a, z, pen] of cands) {
      const u = altazVersJ2000(N, i, a, z);
      const d = sep(u, vG);
      if (d < CHAMP_SEP_MIN || d > CHAMP_SEP_MAX) continue;
      let sc = -Math.abs(a - CHAMP_H_VISE) - 1.5 * Math.abs(d - CHAMP_SEP_VISE) + pen;
      if (W.length) {
        const cg = cap(u, vG);
        for (const w of W) {
          const sw = sep(u, w);
          let dc = Math.abs(cg - cap(u, w));
          dc = Math.min(dc, 180 - dc);
          if (sw < ALIGNE_PRES_DEG && dc < ALIGNE_DEG) sc -= ALIGNE_DEG - dc;
          if (sw < AUTRE_RADIANT_DEG) sc -= 2 * (AUTRE_RADIANT_DEG - sw);
        }
      }
      if (ul) sc -= 0.3 * Math.max(0, LUNE_ECART_DEG - sep(u, ul));
      if (sc > best) {
        best = sc;
        bu = u;
      }
    }
    if (!bu) {
      q++;
      continue;
    }
    const nu = Math.hypot(...bu);
    const u: V3 = [bu[0] / nu, bu[1] / nu, bu[2] / nu];
    let r = q;
    while (r + 1 < idx.length && ok[idx[r + 1]!] && (r + 1 - q) * pas * N.pas_s < CHAMP_TENU_MAX_H * 3600) {
      const hC = hauteurDir(N, u, idx[r + 1]!)[0];
      if (hC < CHAMP_TENU[0] || hC > CHAMP_TENU[1]) break;
      r++;
    }
    if (r === q) r = Math.min(q + 1, idx.length - 1);
    const j = idx[r]!;
    const [a0, d0] = radecDe(u);
    const [h0, az0] = hauteurDir(N, u, i);
    const [h1, az1] = hauteurDir(N, u, j);
    const [nom, sr] = repere(u);
    blocs.push({
      i, j, debut: instant(N, i), fin: instant(N, j), az0, h0, az1, h1, alpha: a0, delta: d0,
      alpha10: mod(10 * Math.round(a0 / 10), 360), delta10: 10 * Math.round(d0 / 10), repere: nom, sep_repere: sr,
      sep_radiant: sep(u, vG), note: best, code: e.code,
    });
    q = r + 1;
  }
  return blocs;
}

// ------------------------------------------------------------------ magnitude limite
const CENTRES_LM = LMD.champs.map((c) => [c.n, direction(c.centre[0], c.centre[1])] as [number, V3]);

function hauteurA(site: Site, u: V3, t: Date): number {
  const P = precession(t);
  const w: V3 = [0, 1, 2].map((k) => P[k]![0]! * u[0] + P[k]![1]! * u[1] + P[k]![2]! * u[2]) as V3;
  return hauteurAz(site, versTerre(w, gast(t)))[0];
}

/** Champs de magnitude limite de l'IMO dont le centre est à plus de 40° à l'instant t ([n°, hauteur]), sans le champ
 * 14 (Voie lactée) au-delà de LM 6. */
export function champsLmVisibles(site: Site, t: Date, lm = 6.0): [number, number][] {
  const out: [number, number][] = [];
  for (const [n, u] of CENTRES_LM) {
    if (n === LMD.champ_voie_lactee && lm > 6.0) continue;
    const h = hauteurA(site, u, t);
    if (h > LMD.h_min) out.push([n, h]);
  }
  return out;
}

export interface LmComptage { lm: number; saut: boolean; au_dela: boolean; n_lu: number }

export function lmComptage(champ: number, n: number): LmComptage {
  const t = LMD.tables[String(champ)];
  if (!t || n < 1) throw new Error('mt_lm_err_champ');
  const lignes = t.filter((x) => x[0] <= n);
  if (!lignes.length) throw new Error('mt_lm_err_champ');
  const k = lignes.length - 1;
  const lm = lignes[k]![1];
  const saut = k + 1 < t.length && t[k + 1]![1] - lm > LMD.saut_max + 1e-9;
  return { lm, saut, au_dela: n > t[t.length - 1]![0], n_lu: lignes[k]![0] };
}

export const ECART_ABERRANT = 0.5;
export interface ValeurLm extends LmComptage { champ: number; n: number; garde: boolean }
export interface DeterminationLm { lm: number | null; valeurs: ValeurLm[]; alertes: string[] }

export function lmDetermination(mesures: [number, number][]): DeterminationLm {
  const vals: ValeurLm[] = mesures.map(([c, n]) => ({ champ: c, n, ...lmComptage(c, n), garde: true }));
  if (!vals.length) return { lm: null, valeurs: [], alertes: [] };
  const alertes: string[] = [];
  const sansSaut = vals.filter((v) => !v.saut);
  if (sansSaut.length && sansSaut.length < vals.length) {
    for (const v of vals) if (v.saut) v.garde = false;
    alertes.push('mt_lm_alerte_saut');
  } else if (!sansSaut.length) alertes.push('mt_lm_alerte_saut_seul');
  let g = vals.filter((v) => v.garde);
  if (g.length >= 3) {
    const ec = g.map((v) => Math.abs(v.lm - g.filter((w) => w !== v).reduce((s, w) => s + w.lm, 0) / (g.length - 1)));
    let k = 0;
    ec.forEach((x, i) => { if (x > ec[k]!) k = i; });
    if (ec[k]! > ECART_ABERRANT) {
      g[k]!.garde = false;
      alertes.push('mt_lm_alerte_aberrant');
    }
  } else if (g.length === 2 && Math.abs(g[0]!.lm - g[1]!.lm) > ECART_ABERRANT) alertes.push('mt_lm_alerte_ecart');
  if (vals.some((v) => v.au_dela)) alertes.push('mt_lm_alerte_au_dela');
  if (vals.length === 1) alertes.push('mt_lm_alerte_un_champ');
  g = vals.filter((v) => v.garde);
  return { lm: g.reduce((s, v) => s + v.lm, 0) / g.length, valeurs: vals, alertes };
}

/** LM moyenne de [t0, t1] pondérée par la durée : chaque valeur vaut jusqu'à la suivante (la première dès t0). */
export function lmPonderee(lms: [Date, number][], t0: Date, t1: Date): number | null {
  const x = lms.filter(([, v]) => Number.isFinite(v)).sort((a, b) => a[0].getTime() - b[0].getTime());
  if (!x.length || t1 <= t0) return null;
  let tot = 0;
  let s = 0;
  x.forEach(([t, v], k) => {
    const a = k === 0 ? t0.getTime() : Math.max(t0.getTime(), t.getTime());
    const b = k + 1 === x.length ? t1.getTime() : Math.min(t1.getTime(), x[k + 1]![0].getTime());
    if (b > a) {
      tot += b - a;
      s += (b - a) * v;
    }
  });
  return tot ? s / tot : x[x.length - 1]![1];
}

// ------------------------------------------------------------------ heure par heure
export interface LigneHoraire {
  t: Date; h: number; az: number; relief: number; zhr: number; taux: number | null; bas: boolean;
  lune_h: number; lune_az: number; lune_visible: boolean; champs_lm: [number, number][]; bloc: number | null;
}

export function tableauHoraire(N: Nuit, code: string | null = null, blocs: BlocChamp[] = []): LigneHoraire[] {
  if (!N.nuit || !N.pluies.length) return [];
  const e = code ? N.pluies.find((x) => x.code === code) : N.pluies[0];
  if (!e) return [];
  const ta = instant(N, N.nuit[0]).getTime();
  const tb = instant(N, N.nuit[1]).getTime();
  const p = pluie(e.code);
  const out: LigneHoraire[] = [];
  const interp = (v: number[], x: number): number => {
    const k = Math.min(Math.floor(x), v.length - 2);
    return v[k]! + (v[k + 1]! - v[k]!) * (x - k);
  };
  const interpAz = (v: number[], x: number): number => {
    const k = Math.min(Math.floor(x), v.length - 2);
    return mod(v[k]! + (mod(v[k + 1]! - v[k]! + 180, 360) - 180) * (x - k), 360);
  };
  for (let t = Math.floor(ta / 3_600_000) * 3_600_000 + 3_600_000; t <= tb; t += 3_600_000) {
    const x = (t - N.debut.getTime()) / 1000 / N.pas_s;
    const h = interp(e.h, x);
    const az = interpAz(e.az, x);
    const z = interp(e.zhr, x);
    const rel = N.horizon ? hauteurRelief(N.horizon, az) : 0;
    const lh = interp(N.lune, x);
    const laz = interpAz(N.lune_az, x);
    const taux = h > 0 ? (z * N.f * Math.sin(h * RAD)) / p.r ** (6.5 - N.lm) : 0;
    const d = new Date(t);
    const bloc = blocs.findIndex((B) => B.debut.getTime() <= t && t <= B.fin.getTime() + N.pas_s * 1000);
    out.push({
      t: d, h, az, relief: rel, zhr: z, taux: N.horizon && h < rel ? null : taux, bas: h < H_RADIANT_MIN, lune_h: lh, lune_az: laz,
      lune_visible: lh > seuilLune(laz, 384_400, N.horizon), champs_lm: champsLmVisibles(N.site, d, N.lm), bloc: bloc >= 0 ? bloc : null,
    });
  }
  return out;
}

export function csvHoraire(lignes: LigneHoraire[], blocs: BlocChamp[] = []): string {
  const L = ['heure;h_radiant_deg;az_radiant_deg;relief_deg;zhr;taux_par_h;lune_h_deg;lune_az_deg;champs_lm_imo;champ_conseille;alpha_champ_deg;delta_champ_deg'];
  const sg = (x: number): string => (x >= 0 ? '+' : '') + x;
  for (const x of lignes) {
    const b = x.bloc !== null ? blocs[x.bloc] : undefined;
    L.push([x.t.toISOString().slice(0, 16).replace('T', ' ') + ' UTC', x.h.toFixed(1), x.az.toFixed(1), x.relief.toFixed(1), x.zhr.toFixed(1),
      x.taux === null ? 'cache' : x.taux.toFixed(1), x.lune_h.toFixed(1), x.lune_az.toFixed(1), x.champs_lm.map(([n]) => n).join(' '),
      x.bloc === null ? '' : String(x.bloc + 1), b ? String(b.alpha10) : '', b ? sg(b.delta10) : ''].join(';'));
  }
  return L.join('\n') + '\n';
}

// ------------------------------------------------------------------ séance IMO
export const SEANCE_PRES_MAX_MIN = 15;
export const SEANCE_DEFAUT_MIN = 60;
export const SEANCE_PRES_MAX_FRAC = 0.5;
export const SEANCE_SAUT_LM = 0.5;
export const SEANCE_K_MAX = 0.2;

export interface RepereSeance {
  t: Date; pause_min: number; nuages_pct: number; lm: number | null;
  comptes: Record<string, number>; mags: Record<string, Record<number, number>>;
}
export interface PluieIntervalle {
  n: number; mags: Record<number, number>; mags_total: number; mags_ok: boolean;
  zhr: number | null; err: number | null; h: number | null; r: number | null; alertes: string[];
}
export interface Intervalle {
  debut: Date; fin: Date; duree_h: number; t_eff: number; k: number; f: number | null; lm: number | null;
  champ: [number, number] | null; alertes: string[]; pluies: Record<string, PluieIntervalle>;
}

function presDuMax(code: string, t: Date): boolean {
  const p = pluie(code);
  if (p.lambda_max === null) return false;
  return zhr(code, longitudeSolaire(jjDe(t))) >= SEANCE_PRES_MAX_FRAC * p.zhr;
}

interface Periode { t0: Date; t1: Date; pause: number; k: number; lm: number | null; comptes: Record<string, number>; mags: Record<string, Record<number, number>> }

/** Découpe une séance en intervalles (formulaire IMO) et réduit chacun — jumeau de meteores.seance_imo. */
export function seanceImo(site: Site, reperes: RepereSeance[], codes: string[], principale: string | null = null,
  blocs: BlocChamp[] = [], dureeMin: number | null = null, fObstacles = 1): Intervalle[] {
  const R = [...reperes].sort((a, b) => a.t.getTime() - b.t.getTime());
  if (R.length < 2) return [];
  const pr = principale ?? codes.find((c) => c !== 'SPO') ?? null;
  const periodes: Periode[] = [];
  let lmCour = R[0]!.lm;
  const lms: [Date, number][] = R[0]!.lm !== null ? [[R[0]!.t, R[0]!.lm]] : [];
  for (let k = 1; k < R.length; k++) {
    const a = R[k - 1]!;
    const b = R[k]!;
    if (b.lm !== null) lms.push([b.t, b.lm]);
    periodes.push({ t0: a.t, t1: b.t, pause: b.pause_min, k: b.nuages_pct / 100, lm: lmCour ?? b.lm, comptes: b.comptes, mags: b.mags });
    if (b.lm !== null) lmCour = b.lm;
  }
  const out: Intervalle[] = [];
  let cour: Periode[] = [];
  const fermer = (): void => {
    if (cour.length) out.push(intervalle(site, cour, codes, lms, blocs, fObstacles));
  };
  for (const x of periodes) {
    if (cour.length) {
      const lim = dureeMin ?? (pr && presDuMax(pr, cour[0]!.t0) ? SEANCE_PRES_MAX_MIN : SEANCE_DEFAUT_MIN);
      const duree = (x.t1.getTime() - cour[0]!.t0.getTime()) / 60_000;
      const lm0 = cour[0]!.lm;
      if (duree > lim + 1e-6 || (lm0 !== null && x.lm !== null && Math.abs(x.lm - lm0) > SEANCE_SAUT_LM)) {
        fermer();
        cour = [];
      }
    }
    cour.push(x);
  }
  fermer();
  return out;
}

function intervalle(site: Site, per: Periode[], codes: string[], lms: [Date, number][], blocs: BlocChamp[], fObstacles: number): Intervalle {
  const t0 = per[0]!.t0;
  const t1 = per[per.length - 1]!.t1;
  const eff = per.map((x) => Math.max(0, (x.t1.getTime() - x.t0.getTime()) / 3_600_000 - x.pause / 60));
  const tEff = eff.reduce((s, x) => s + x, 0);
  const k = tEff > 0 ? eff.reduce((s, e, i) => s + e * per[i]!.k, 0) / tEff : 0;
  const f = k < 1 ? fObstacles / (1 - k) : null;
  const lm = lmPonderee(lms, t0, t1);
  const tm = new Date((t0.getTime() + t1.getTime()) / 2);
  let ch: [number, number] | null = null;
  for (const B of blocs) if (B.debut <= tm && tm.getTime() <= B.fin.getTime() + 600_000) ch = [B.alpha, B.delta];
  const alertes: string[] = [];
  if (k > SEANCE_K_MAX) alertes.push('mt_s_alerte_k');
  if (lm === null) alertes.push('mt_s_alerte_lm');
  const pluies: Record<string, PluieIntervalle> = {};
  for (const c of codes) {
    const n = per.reduce((s, x) => s + Math.trunc(x.comptes[c] ?? 0), 0);
    const mags: Record<number, number> = {};
    for (const x of per) for (const [m, v] of Object.entries(x.mags[c] ?? {})) mags[Number(m)] = (mags[Number(m)] ?? 0) + Number(v);
    const tot = Object.values(mags).reduce((s, x) => s + x, 0);
    const vide = !Object.keys(mags).length;
    const e: PluieIntervalle = {
      n, mags, mags_total: tot,
      mags_ok: vide || (Math.abs(tot - Math.round(tot)) < 1e-9 && Math.round(tot) === n && Object.values(mags).every((v) => Math.abs(2 * v - Math.round(2 * v)) < 1e-9)),
      zhr: null, err: null, h: null, r: null, alertes: [],
    };
    if (c !== 'SPO') {
      const p = pluie(c);
      e.h = hauteurRadiant(site, c, tm);
      e.r = p.r;
      if (lm !== null && f !== null && tEff > 0) {
        const r = reduction(n, tEff, lm, f, p.r, e.h);
        e.zhr = r.zhr;
        e.err = r.err;
        e.alertes = r.alertes;
      }
    }
    pluies[c] = e;
  }
  return { debut: t0, fin: t1, duree_h: (t1.getTime() - t0.getTime()) / 3_600_000, t_eff: tEff, k, f, lm, champ: ch, alertes, pluies };
}

export function texteImo(site: Site, intervalles: Intervalle[], codes: string[], observateur = '', methode = 'C'): string {
  if (!intervalles.length) return '';
  const t0 = intervalles[0]!.debut;
  const lam = longitudeSolaire(jjDe(t0));
  const hm = (t: Date): string => t.toISOString().slice(11, 16).replace(':', '');
  const sg = (x: number): string => (x >= 0 ? '+' : '') + x.toFixed(0);
  const L = ['# Coupole — aide au formulaire IMO (https://www.imo.net/members/imo_vmdb/)', `observateur;${observateur}`,
    `lieu;${site.nom};lat ${site.lat.toFixed(4)};lon ${site.lon.toFixed(4)};alt ${site.alt_m.toFixed(0)} m`,
    `date_tu;${t0.toISOString().slice(0, 10)}`, `longitude_solaire;${lam.toFixed(3)}`,
    'pluies;' + codes.map((c) => {
      if (c === 'SPO') return `${c} (—)`;
      const [a, d] = radiant(c, lam);
      return `${c} (${a.toFixed(0)}, ${sg(d)})`;
    }).join(';'),
    'debut_tu;fin_tu;alpha_champ;delta_champ;t_eff_h;F;LM;methode;' + codes.map((c) => 'N_' + c).join(';')];
  for (const x of intervalles) {
    const ch = x.champ;
    L.push([hm(x.debut), hm(x.fin), ch ? String(mod(Math.round(ch[0] / 10) * 10, 360)) : '', ch ? sg(Math.round(ch[1] / 10) * 10) : '',
      x.t_eff.toFixed(3), x.f !== null ? x.f.toFixed(2) : '', x.lm !== null ? x.lm.toFixed(2) : '', methode, ...codes.map((c) => String(x.pluies[c]!.n))].join(';'));
  }
  const bornes = Array.from({ length: 14 }, (_, k) => k - 6);
  L.push('magnitudes;debut_tu;fin_tu;pluie;' + bornes.join(';'));
  for (const x of intervalles) for (const c of codes) {
    const m = x.pluies[c]!.mags;
    if (Object.keys(m).length) L.push(['magnitudes', hm(x.debut), hm(x.fin), c, ...bornes.map((k) => String(m[k] ?? 0))].join(';'));
  }
  return L.join('\n') + '\n';
}

// ------------------------------------------------------------------ campagne
export interface LigneCampagne {
  nuit: string; code: string; nom: { fr: string; en: string }; attendu: number; heures: number; meilleur: Date;
  taux_max: number; h_radiant: number; zhr: number; lune: number; lune_levee: boolean; champ: [number, number] | null;
  note: number;
}

const iso = (a: number, m: number, j: number): string => `${a}-${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}`;

export function campagne(site: Site, debut: [number, number, number], fin: [number, number, number], lm = 6.0, f = 1.0,
  minAttendu = 5.0, codes: string[] | null = null, zhrForce: Record<string, number> = {}): LigneCampagne[] {
  const out: LigneCampagne[] = [];
  const d0 = Date.UTC(debut[0], debut[1] - 1, debut[2]);
  const d1 = Date.UTC(fin[0], fin[1] - 1, fin[2]);
  for (let d = d0; d <= d1; d += JOUR_MS) {
    const x = new Date(d);
    const jour: [number, number, number] = [x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()];
    const N = nuit(site, jour, lm, f, codes, 10.0, zhrForce);
    for (const e of N.pluies) {
      if (e.attendu >= minAttendu && e.meilleur !== null) {
        const i = e.meilleur;
        out.push({
          nuit: iso(...jour), code: e.code, nom: e.nom, attendu: e.attendu, heures: e.heures, meilleur: instant(N, i),
          taux_max: e.taux[i]!, h_radiant: e.h[i]!, zhr: e.zhr[i]!, lune: N.lune_frac, lune_levee: N.lune[i]! > 0,
          champ: e.champ, note: 0,
        });
      }
    }
  }
  if (out.length) {
    const m = Math.max(...out.map((x) => x.attendu));
    for (const x of out) x.note = Math.round((100 * Math.log1p(x.attendu)) / Math.log1p(m));
  }
  return out;
}

const ics_t = (t: Date): string => t.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function ics(lignes: LigneCampagne[], siteNom = ''): string {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Coupole//Meteores//FR', 'CALSCALE:GREGORIAN'];
  for (const x of lignes) {
    const t = x.meilleur;
    L.push('BEGIN:VEVENT', `UID:${x.code}-${ics_t(t)}@coupole`, `DTSTAMP:${ics_t(new Date())}`,
      `DTSTART:${ics_t(new Date(t.getTime() - 3_600_000))}`, `DTEND:${ics_t(new Date(t.getTime() + 3_600_000))}`,
      `SUMMARY:${x.nom.fr} (${Math.round(x.attendu)} attendus)`,
      `DESCRIPTION:${siteNom} ZHR ${x.zhr.toFixed(0)}, radiant ${x.h_radiant.toFixed(0)}°, ${x.heures.toFixed(0)} h utiles, Lune ${(100 * x.lune).toFixed(0)} %`,
      'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.join('\r\n') + '\r\n';
}

export function csv(lignes: LigneCampagne[]): string {
  const L = ['nuit;code;pluie;attendus;heures_utiles;meilleur;taux_max_par_h;h_radiant_deg;zhr;lune_pct;note'];
  for (const x of lignes) {
    L.push([x.nuit, x.code, x.nom.fr, x.attendu.toFixed(0), x.heures.toFixed(1),
      x.meilleur.toISOString().slice(0, 16).replace('T', ' ') + ' UTC', x.taux_max.toFixed(0), x.h_radiant.toFixed(0),
      x.zhr.toFixed(0), (100 * x.lune).toFixed(0), String(x.note)].join(';'));
  }
  return L.join('\n') + '\n';
}

// ------------------------------------------------------------------ réduction
export interface Reduction {
  zhr: number | null; err: number | null;
  facteurs: { temps: number; champ: number; lm: number; hauteur: number } | null;
  alertes: string[];
}

export function reduction(n: number, tEff: number, lm: number, f: number, r: number, h: number): Reduction {
  if (tEff <= 0 || f <= 0) throw new Error('mt_err_entrees');
  const alertes: string[] = [];
  if (h < H_RADIANT_MIN) alertes.push('mt_alerte_h');
  if (f < 0.8) alertes.push('mt_alerte_f');
  if (h <= 0) return { zhr: null, err: null, facteurs: null, alertes };
  const fac = { temps: 1 / tEff, champ: 1 / f, lm: r ** (6.5 - lm), hauteur: 1 / Math.sin(h * RAD) };
  const z = n * fac.temps * fac.champ * fac.lm * fac.hauteur;
  return { zhr: z, err: n > 0 ? z / Math.sqrt(n) : null, facteurs: fac, alertes };
}

export function indicePopulation(comptes: Record<number, number>, lm: number): { r: number | null; rapports: [number, number][] } {
  const ms = Object.keys(comptes).map(Number);
  if (!ms.length) return { r: null, rapports: [] };
  const cum = new Map<number, number>();
  let s = 0;
  for (let m = Math.trunc(Math.min(...ms)); m <= Math.floor(lm); m++) {
    s += comptes[m] ?? 0;
    cum.set(m, s);
  }
  const rap: [number, number][] = [];
  for (const [m, c] of cum) {
    if (cum.has(m + 1) && m + 1 <= lm - 1 && c >= 3) rap.push([m, cum.get(m + 1)! / c]);
  }
  return { r: rap.length ? rap.reduce((a, [, x]) => a + x, 0) / rap.length : null, rapports: rap };
}
