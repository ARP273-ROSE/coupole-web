/**
 * Planificateur de nuit « Pluies de météores » : jumeau de Coupole (td/meteores.py, td/relief.py).  Références :
 * td_meteores_planif_sage.json (SageMath, skyfield et JPL DE440s, sans le code de Coupole), td_meteores_reference.json
 * (sorties du bureau, clé « planif ») et relief_chamonix.json (altitudes réelles du MNT Copernicus GLO-90).
 * L'astronomie du web est celle de Meeus : quelques secondes à une minute d'écart sur les instants.
 */
import { describe, expect, test } from 'vitest';
import * as M from '../../src/calc/td_meteores';
import * as R from '../../src/calc/td_relief';
import SAGE from '../references/td_meteores_planif_sage.json';
import REF from '../references/td_meteores_reference.json';
import REL from '../references/relief_chamonix.json';

const H = R.depuisMnt(REL.z0, REL.z);
const jour = (s: string): [number, number, number] => s.split('-').map(Number) as [number, number, number];
const ecartAz = (a: number, b: number): number => Math.abs((((a - b + 180) % 360) + 360) % 360 - 180);
const sec = (a: Date | null, b: string | null): number => Math.abs((a?.getTime() ?? NaN) - new Date(b!).getTime()) / 1000;
type CasNuit = (typeof SAGE.nuits)[number];
const nuitDe = (c: CasNuit): M.Nuit => M.nuit({ lat: c.site[0]!, lon: c.site[1]!, alt_m: c.site[2]!, nom: c.nom }, jour(c.jour), c.lm, 1,
  ['GEM', ...c.autres], 5, {}, c.relief ? H : null);
const PLANIF = (REF as unknown as { planif: { cle: string; blocs: { i: number; j: number; alpha: number; delta: number; alpha10: number; delta10: number; note: number }[];
  horaire: { t: string; champs_lm: number[]; bloc: number | null }[]; csv: string; heures: number; attendu: number }[] }).planif;

describe('relief', () => {
  test('Chamonix : comme SageMath', () => {
    expect(REL.z.length).toBe(72 * 21);
    H.h.forEach((x, k) => expect(x).toBeCloseTo(SAGE.relief.h[k]!, 9));
    expect(H.d_sommet).toEqual(SAGE.relief.d);
    for (const [az, v] of Object.entries(SAGE.relief.interp)) expect(R.hauteurRelief(H, Number(az))).toBeCloseTo(v, 9);
    expect(R.maximum(H)[0]).toBeCloseTo(SAGE.relief.max[0]!, 9);
  });
  test('points du profil : ceux du bureau (fiche de campagne)', () => {
    const p = R.points(REL.lat, REL.lon);
    expect(p.length).toBe(1512);
    expect(R.urls(REL.lat, REL.lon).length).toBe(16);
  });
  test('saisie manuelle', () => {
    const m = R.lireManuel('0:5 90:20 ; 180:3 270,5:8');
    expect(R.hauteurRelief(m, 45)).toBeCloseTo(12.5, 12);
    expect(R.hauteurRelief(m, 315.25)).toBeCloseTo(8 + ((5 - 8) * (315.25 - 270.5)) / 89.5, 12);
    expect(R.hauteurRelief(R.lireManuel('12'), 200)).toBe(12);
    for (const faux of ['', 'nord:5', '0:80', '10-20']) expect(() => R.lireManuel(faux)).toThrow('rl_err_manuel');
  });
  test('réseau : rafale, espacement, 429, réponse incomplète (asynchrone)', async () => {
    const z = [REL.z0, ...REL.z];
    let k = 0;
    let refus = true;
    const attentes: number[] = [];
    const lire: R.Lire = async () => {
      if (k === 7 && refus) {
        refus = false;
        throw new Error('HTTP 429');
      }
      const v = z.slice(100 * k, 100 * (k + 1));
      k++;
      return v;
    };
    const Hr = await R.telecharger(REL.lat, REL.lon, lire, async (s) => { attentes.push(s); });
    expect(k).toBe(16);
    Hr.h.forEach((x, i) => expect(x).toBeCloseTo(H.h[i]!, 12));
    expect(attentes.filter((x) => x === R.ESPACEMENT_S).length).toBe(16 - R.RAFALE);
    expect(attentes).toContain(R.ATTENTES_429_S[0]);
    await expect(R.telecharger(REL.lat, REL.lon, async () => [1, 2], async () => undefined)).rejects.toThrow('rl_err_incomplet');
  });
});

describe('nuits (SageMath)', () => {
  for (const c of SAGE.nuits) {
    test(`${c.cle} : crépuscules, Lune, radiant, heures utiles`, () => {
      const N = nuitDe(c);
      for (const [k, [soir, matin]] of Object.entries(c.crepuscules)) {
        expect(sec(N.crepuscules[k]![0], soir!)).toBeLessThan(60);
        expect(sec(N.crepuscules[k]![1], matin!)).toBeLessThan(60);
      }
      expect(N.lune_evenements.map((e) => e.type)).toEqual(c.lune.map((e) => e.type));
      N.lune_evenements.forEach((e, i) => {
        expect(sec(e.t, c.lune[i]!.t)).toBeLessThan(120);
        expect(ecartAz(e.az, c.lune[i]!.az)).toBeLessThan(0.5);
      });
      const g = N.pluies.find((x) => x.code === 'GEM')!;
      expect(Math.abs(g.alpha - c.radiant[0]!)).toBeLessThan(0.02);
      expect(Math.abs(g.heures - c.heures_utiles)).toBeLessThanOrEqual(5 / 60 + 1e-9);
      expect(Math.abs(g.attendu / c.attendu - 1)).toBeLessThan(0.01);
      if (c.sortie_relief) expect(sec(g.sortie_relief![0], c.sortie_relief)).toBeLessThan(60);
      else expect(g.sortie_relief).toBeNull();
    });
    test(`${c.cle} : où regarder et heure par heure (bureau et SageMath)`, () => {
      const N = nuitDe(c);
      const B = M.champsNuit(N, 'GEM', c.eviter as [number, number][], c.autres);
      const ref = PLANIF.find((x) => x.cle === c.cle)!;
      expect(B.length).toBe(c.blocs.length);
      B.forEach((b, k) => {
        const s = c.blocs[k]!;
        expect([b.i, b.j]).toEqual([s.i, s.j]);
        expect(ecartAz(b.alpha, s.alpha)).toBeLessThan(0.1);
        expect(Math.abs(b.delta - s.delta)).toBeLessThan(0.1);
        expect(Math.abs(b.note - s.note)).toBeLessThan(0.1);
        expect([b.alpha10, b.delta10]).toEqual([ref.blocs[k]!.alpha10, ref.blocs[k]!.delta10]);
      });
      const TH = M.tableauHoraire(N, 'GEM', B);
      expect(TH.map((x) => x.t.toISOString().slice(0, 19) + 'Z')).toEqual(c.horaire.map((x) => x.t));
      TH.forEach((x, k) => {
        const s = c.horaire[k]!;
        expect(Math.abs(x.h - s.h)).toBeLessThan(0.05);
        expect(x.champs_lm.map(([n]) => n)).toEqual(s.champs_lm);
        if (x.taux !== null) expect(Math.abs(x.taux - s.taux)).toBeLessThan(Math.max(0.1, 0.01 * s.taux));
        expect(x.bloc).toBe(ref.horaire[k]!.bloc);
      });
      expect(M.csvHoraire(TH, B).split('\n')[0]).toBe(ref.csv.split('\n')[0]);
    });
  }
});

describe('magnitude limite (IMO)', () => {
  test('données : 30 champs, tables complètes, centres', () => {
    expect(M.DONNEES_LM.champs.length).toBe(30);
    for (const [n, x] of Object.entries(SAGE.centres_lm)) {
      const c = M.DONNEES_LM.champs[Number(n) - 1]!;
      expect(Math.abs(c.centre[0] - x[0]!)).toBeLessThan(0.01);
      expect(Math.abs(c.centre[1] - x[1]!)).toBeLessThan(0.01);
    }
    for (const [c, t] of Object.entries(M.DONNEES_LM.tables)) expect(t[t.length - 1]).toEqual((SAGE.lm.derniers as Record<string, number[]>)[c]);
  });
  test('conversion, valeur aberrante, moyenne pondérée (SageMath)', () => {
    const L = SAGE.lm;
    const ex = L.exemple as [number, number][];
    ex.forEach(([c, n], k) => expect(M.lmComptage(c, n).lm).toBeCloseTo(L.valeurs[k]!, 12));
    const r = M.lmDetermination(ex);
    expect(r.lm!).toBeCloseTo(L.retenue, 12);
    expect(r.valeurs.map((v) => v.garde)).toEqual([true, false, true]);
    expect(r.alertes).toContain('mt_lm_alerte_aberrant');
    expect(M.lmComptage(2, 4).saut).toBe(true);
    for (const [cle, v] of Object.entries(L.trous)) {
      const [c, n] = cle.split(':').map(Number) as [number, number];
      expect(M.lmComptage(c, n).lm).toBeCloseTo(v, 12);
    }
    expect(M.lmComptage(19, 25).au_dela).toBe(true);
    expect(() => M.lmComptage(31, 5)).toThrow('mt_lm_err_champ');
    const t0 = new Date('2026-12-14T00:00Z');
    expect(M.lmPonderee([[t0, 6.1], [new Date('2026-12-14T00:40Z'), 5.8]], t0, new Date('2026-12-14T01:15Z'))!).toBeCloseTo(L.ponderee, 12);
    expect(M.lmDetermination([[2, 4], [18, 15]]).alertes).toContain('mt_lm_alerte_saut');
  });
});

describe('séance IMO (SageMath)', () => {
  const site = { lat: REL.lat, lon: REL.lon, alt_m: REL.z0, nom: 'Chamonix' };
  for (const s of SAGE.seances) {
    test(s.cle, () => {
      const reps: M.RepereSeance[] = s.reperes.map((r) => ({
        t: new Date(`${s.jour}T${r[0]}:00Z`), pause_min: r[1] as number, nuages_pct: r[2] as number, lm: r[3] as number | null,
        comptes: { GEM: r[4] as number, SPO: r[5] as number },
        mags: Object.keys(r[6] as object).length ? { GEM: Object.fromEntries(Object.entries(r[6] as Record<string, number>).map(([k, v]) => [Number(k), v])) } as Record<string, Record<number, number>> : {},
      }));
      const I = M.seanceImo(site, reps, ['GEM', 'SPO']);
      expect(I.map((x) => [x.debut.toISOString().slice(11, 16), x.fin.toISOString().slice(11, 16)])).toEqual(s.intervalles.map((x) => [x.debut, x.fin]));
      I.forEach((x, k) => {
        const o = s.intervalles[k]!;
        expect(x.t_eff).toBeCloseTo(o.t_eff, 12);
        expect(x.k).toBeCloseTo(o.k, 12);
        expect(x.f!).toBeCloseTo(o.f, 12);
        expect(x.lm!).toBeCloseTo(o.lm, 12);
        expect(x.pluies.GEM!.n).toBe(o.n_gem);
        expect(Math.abs(x.pluies.GEM!.h! - o.h)).toBeLessThan(0.03);
        expect(Math.abs(x.pluies.GEM!.zhr! / o.zhr - 1)).toBeLessThan(2e-3);
        expect(x.pluies.GEM!.mags_ok).toBe(true);
      });
      const txt = M.texteImo(site, I, ['GEM', 'SPO'], 'XXXYY');
      expect(txt).toContain(';C;');
    });
  }
});

describe('performances (100 ms au plus par opération)', () => {
  test('nuit avec relief, champs, heure par heure, LM, profil', () => {
    const c = SAGE.nuits[1]!;
    nuitDe(c);
    const mesure = <T>(f: () => T): [T, number] => {
      const t = performance.now();
      const r = f();
      return [r, performance.now() - t];
    };
    const [N, t1] = mesure(() => nuitDe(c));
    const [B, t2] = mesure(() => M.champsNuit(N, 'GEM'));
    const [, t3] = mesure(() => M.tableauHoraire(N, 'GEM', B));
    const [, t4] = mesure(() => M.lmDetermination([[2, 12], [17, 9], [18, 15]]));
    const [, t5] = mesure(() => R.depuisMnt(REL.z0, REL.z));
    for (const t of [t1, t2, t3, t4, t5]) expect(t).toBeLessThan(100);
  });
});
