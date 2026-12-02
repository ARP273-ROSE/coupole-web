/**
 * Météo des créneaux : jumeau de Coupole (coupole/modules/td/meteo.py).  Réponses réelles d'Open-Meteo enregistrées par
 * Coupole (td_meteo_reponses.json : prévision, ensemble ECMWF, archive ERA5 réduite, Paris et Lyon) et sorties de
 * Coupole sur ces réponses (td_meteo_reference.json) : mêmes niveaux, pastilles, valeurs, probabilités, colonnes CSV et
 * lignes d'agenda.  Jamais de réseau : le lecteur est simulé.
 */
import { describe, expect, test } from 'vitest';
import * as M from '../../src/calc/td_meteo';
import * as P from '../../src/calc/td_planif';
import REP from '../references/td_meteo_reponses.json';
import REF from '../references/td_meteo_reference.json';

const R = REP as Record<string, unknown>;
const MAINTENANT = new Date(REF.maintenant);
const donnees = (lieu: string): M.Donnees => ({ prevision: M.lireHoraire(R[lieu + '_prevision']), ensemble: M.lireHoraire(R[lieu + '_ensemble']),
  archive: M.lireArchive(R[lieu + '_archive']) });
const D1 = donnees('paris');
const D2 = donnees('lyon');

/** Lecteur simulé : la réponse enregistrée qui correspond à l'adresse ; compte les appels. */
function faux(panne = false): M.Lecteur & { appels: string[] } {
  const appels: string[] = [];
  const f = async (url: string): Promise<unknown> => {
    appels.push(url);
    if (panne) throw new Error('hors ligne');
    const lieu = url.includes('latitude=48.85') ? 'paris' : 'lyon';
    const t = url.includes('ensemble-api') ? 'ensemble' : url.includes('archive-api') ? 'archive' : 'prevision';
    return R[`${lieu}_${t}`];
  };
  return Object.assign(f, { appels });
}

describe('mêmes résultats que Coupole sur les réponses enregistrées', () => {
  test('seuils identiques', () => expect(M.SEUILS).toEqual(REF.seuils));
  test.each(REF.cas.map((c) => [c.instant, c] as const))('%s', (_, c) => {
    const m = M.evaluerCreneau(D1, D2, new Date(c.instant), MAINTENANT);
    expect(m.niveau).toBe(c.niveau);
    expect(m.pastille).toBe(c.pastille);
    if (c.proba_deux === null) expect(m.proba_deux).toBeNull();
    else expect(m.proba_deux).toBeCloseTo(c.proba_deux, 12);
    for (const k of [0, 1]) {
      const a = m.sites[k]!;
      const b = c.sites[k]! as unknown as M.MeteoSite;
      expect(a.niveau).toBe(b.niveau);
      expect(a.pastille).toBe(b.pastille);
      expect(a.raisons).toEqual(b.raisons);
      expect(a.n).toBe(b.n);
      for (const n of [...M.NOMS, 'proba'] as const) {
        if (b[n] === null) expect(a[n]).toBeNull();
        else expect(a[n]).toBeCloseTo(b[n] as number, 9);
      }
    }
    expect(M.valeursCsv(m, MAINTENANT)).toEqual(c.csv);
    expect(M.resumeIcs(m, MAINTENANT, ['Paris', 'Lyon'])).toBe(c.ics);
  });
  test('tous les niveaux sont couverts', () => {
    expect(new Set(REF.cas.map((c) => c.niveau))).toEqual(new Set(['passe', 'prevision', 'tendance', 'ensemble', 'indisponible', 'climatologie']));
  });
});

describe('calculs', () => {
  test('échéances', () => {
    const h = (x: number): Date => new Date(MAINTENANT.getTime() + x * 3_600_000);
    expect([-2, -0.5, 71.9, 72, 191.9, 192].map((x) => M.niveau(h(x), MAINTENANT))).toEqual(['passe', 'prevision', 'prevision', 'tendance', 'tendance', 'loin']);
  });
  test('interpolation et précipitation (heure précédente)', () => {
    const s = D1.prevision!;
    const t = new Date((s.t0 + 20 * 3600) * 1000);
    const a = s.v.cloud_cover![20]!;
    const b = s.v.cloud_cover![21]!;
    expect(M.interpoler(s, 'cloud_cover', new Date(t.getTime() + 15 * 60_000))).toBeCloseTo(a + (b - a) / 4, 12);
    expect(M.precipitation(s, new Date(t.getTime() + 60_000))).toBe(s.v.precipitation_probability![21]);
    expect(M.interpoler(s, 'cloud_cover', new Date((s.t0 - 3600) * 1000))).toBeNull();
  });
  test('pastilles', () => {
    const z = { nuages: 0, bas: 0, moyen: 0, haut: 0, pluie: 0, hr: 50, rosee: 0, temp: 10, vent: 0, rafales: 0 };
    expect(M.pastillePrevision(z)).toEqual(['vert', []]);
    expect(M.pastillePrevision({ ...z, moyen: 30 })).toEqual(['orange', ['wx_r_nuages']]);
    expect(M.pastillePrevision({ ...z, bas: 70 })).toEqual(['rouge', ['wx_r_nuages']]);
    expect(M.pastillePrevision({ ...z, haut: 100, pluie: 50 })).toEqual(['rouge', ['wx_r_pluie', 'wx_r_voile']]);
    expect(M.pastillePrevision({ ...z, rosee: 8 })).toEqual(['orange', ['wx_r_buee']]);
    expect(M.pastillePrevision({ ...z, rafales: 50 })).toEqual(['orange', ['wx_r_vent']]);
    expect([0.6, 0.59, 0.3, 0.29].map(M.pastilleProba)).toEqual(['vert', 'orange', 'orange', 'rouge']);
  });
  test('statistique : 10 ans × 15 jours × 3 heures', () => {
    expect(M.echantillonsClimato(D1.archive!, new Date('2027-01-15T20:00:00Z')).size).toBe(450);
  });
  test('adresses (mêmes que les sources de Coupole)', () => {
    const u = M.urls(48.8512, 2.3456, MAINTENANT);
    expect(u.prevision).toBe((R.paris_prevision as { _enregistre: { url: string } })._enregistre.url);
    expect(u.ensemble).toBe((R.paris_ensemble as { _enregistre: { url: string } })._enregistre.url);
    expect(u.archive).toBe((R.paris_archive as { _enregistre: { url: string } })._enregistre.url);
  });
});

function resultat(heures: number[]): P.Resultat {
  const creneaux = heures.map((x) => {
    const t = new Date(MAINTENANT.getTime() + x * 3_600_000);
    return { cible: 'lune', debut: t, fin: t, meilleur: t, note: 50, h: [40, 41], az: [180, 181], distance_km: [380000, 380000],
      soleil: [-20, -20], parallaxe_deg: 0.04, ecart_plan_deg: 5, entre: false, erreur_sujet_pct: 3, vitesse_deg_s: 0.004,
      synchro_s: 2, magnitude: [], altitude_km: null, phase: 0.3,
      etoile: { nom: 'α Leo', V: 1.4, sep1: 3, sep2: 3.05, delta_arcmin: 3, ideal_arcmin: 3.5 }, etoiles_proches: [], trace: [],
      remarques: [], marge_s: 0 } as P.Creneau;
  });
  return { cible: 'lune', creneaux, nombre_total: creneaux.length, base_km: 400, age_tle_j: null, debut: MAINTENANT, fin: MAINTENANT,
    source: 'meeus', sites: [{ lat: 48.85, lon: 2.35, alt_m: 35, nom: 'Paris' }, { lat: 45.76, lon: 4.84, alt_m: 170, nom: 'Lyon' }],
    alertes: [], tendance: false };
}

describe('réseau regroupé, repli, exports', () => {
  test('une requête par lieu et par type, seulement les types utiles', async () => {
    let f = faux();
    let r = await P.completerMeteo(resultat([3, 5, 30, 100]), MAINTENANT, f);
    expect(f.appels.length).toBe(2);
    expect(r.meteo!.etat).toBe('ok');
    f = faux();
    r = await P.completerMeteo(resultat([3, 200, 250, 1060, 2100]), MAINTENANT, f);
    expect(f.appels.map((u) => u.split('/v1/')[1]!.split('?')[0]).sort()).toEqual(['archive', 'archive', 'ensemble', 'ensemble', 'forecast', 'forecast']);
    expect(r.creneaux.map((c) => c.meteo!.niveau)).toEqual(['prevision', 'ensemble', 'ensemble', 'climatologie', 'indisponible']);
    const l = P.csv(r).trim().split('\n');
    const tete = l[0]!.split(';');
    expect(tete.slice(-M.colonnesCsv().length)).toEqual(M.colonnesCsv());
    expect(l.every((x) => x.split(';').length === tete.length)).toBe(true);
    const ics = P.ics(r);
    expect(ics).toContain('prévision Open-Meteo du 2026-12-02 14:00 UTC');
    expect(ics).toContain('statistique ERA5 (pas une prévision)');
    f = faux();
    await P.completerMeteo(resultat([-48]), MAINTENANT, f);
    expect(f.appels).toEqual([]);
  });
  test('sans réseau : les créneaux restent, « météo indisponible »', async () => {
    const r = await P.completerMeteo(resultat([3, 100, 250]), MAINTENANT, faux(true));
    expect(r.meteo!.etat).toBe('indisponible');
    expect(r.creneaux.length).toBe(3);
    expect(r.creneaux.every((c) => c.meteo!.niveau === 'indisponible' && c.meteo!.pastille === null)).toBe(true);
    expect(P.ics(r)).toContain('météo indisponible');
  });
  test('nuit de météores : une seule requête pour toutes les heures', async () => {
    const f = faux();
    const heures = M.heuresNuit(new Date('2026-12-03T17:40:00Z'), new Date('2026-12-04T06:10:00Z'));
    expect(heures.length).toBe(13);
    const [d, info] = await M.donneesSites([{ lat: 48.85, lon: 2.35 }], heures, MAINTENANT, f);
    expect(f.appels.length).toBe(1);
    expect(info.etat).toBe('ok');
    expect(heures.map((t) => M.evaluerSite(d[0]!, t, MAINTENANT).niveau).every((n) => n === 'prevision')).toBe(true);
  });
});
