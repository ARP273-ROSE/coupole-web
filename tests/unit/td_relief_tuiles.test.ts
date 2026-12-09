/**
 * Relief du web par les tuiles de terrain (AWS Terrain Tiles, format Terrarium) : géométrie des tuiles, décodage,
 * interpolation bilinéaire (exacte sur un relief plan), téléchargement simulé et repli sur Open-Meteo ; parité avec
 * Coupole bureau (relief.py) sur une tuile synthétique en entiers (tests/references/relief_tuiles_parite.json).
 */
import { describe, expect, test } from 'vitest';
import * as R from '../../src/calc/td_relief';
import REL from '../references/relief_chamonix.json';
import PAR from '../references/relief_tuiles_parite.json';

const T = R.TAILLE_TUILE;
/** Tuile synthétique : altitude = a + b·X + c·Y (X, Y pixels monde au niveau 10, au centre du pixel), encodée en Terrarium. */
function tuilePlane(x: number, y: number, a: number, b: number, c: number): Uint8ClampedArray {
  const d = new Uint8ClampedArray(4 * T * T);
  for (let j = 0; j < T; j++) {
    for (let i = 0; i < T; i++) {
      const z = a + b * (x * T + i + 0.5) + c * (y * T + j + 0.5) + 32768;
      const r = Math.floor(z / 256);
      const g = Math.floor(z - 256 * r);
      const bb = Math.round((z - 256 * r - g) * 256);
      const k = 4 * (j * T + i);
      d[k] = r; d[k + 1] = g; d[k + 2] = Math.min(255, bb); d[k + 3] = 255;
    }
  }
  return d;
}
const lireUrl = (url: string): [number, number] => {
  const m = /\/(\d+)\/(\d+)\/(\d+)\.png$/.exec(url)!;
  expect(Number(m[1])).toBe(R.ZOOM_TUILES);
  return [Number(m[2]), Number(m[3])];
};

describe('tuiles de terrain', () => {
  test('pixel monde Web Mercator (Observatoire de Paris, niveau 10)', () => {
    const [X, Y] = R.pixelMonde(48.8361, 2.3364);
    expect(X).toBeCloseTo(132773.31, 1);
    expect(Y).toBeCloseTo(90207.67, 1);
  });
  test('décodage Terrarium', () => {
    expect(R.altitudeTerrarium(128, 0, 0)).toBe(0);
    expect(R.altitudeTerrarium(131, 232, 128)).toBeCloseTo(1000.5, 12);
    expect(R.altitudeTerrarium(127, 255, 0)).toBe(-1);
  });
  test('tuiles nécessaires : peu nombreuses (rayon de 25 km)', () => {
    const pts: [number, number][] = [[REL.lat, REL.lon], ...R.points(REL.lat, REL.lon).map((p) => [p[2], p[3]] as [number, number])];
    const t = R.tuilesNecessaires(pts);
    expect(t.length).toBeGreaterThanOrEqual(4);
    expect(t.length).toBeLessThanOrEqual(16);
  });
  test('interpolation bilinéaire exacte sur un relief plan, horizon cohérent', async () => {
    const [a, b, c] = [1000, 0.02, -0.01];
    const vues: string[] = [];
    const H = await R.telechargerTuiles(REL.lat, REL.lon, async (url) => {
      const [x, y] = lireUrl(url);
      vues.push(`${x}/${y}`);
      return tuilePlane(x, y, a, b, c);
    });
    expect(H.fournisseur).toBe('tuiles');
    expect(H.az.length).toBe(72);
    const [X0, Y0] = R.pixelMonde(REL.lat, REL.lon);
    expect(H.z0).toBeCloseTo(a + b * X0 + c * Y0, 2);
    // même résultat que le calcul d'horizon appliqué aux altitudes exactes du plan
    const z = R.points(REL.lat, REL.lon).map((p) => { const [X, Y] = R.pixelMonde(p[2], p[3]); return a + b * X + c * Y; });
    const attendu = R.depuisAltitudes(a + b * X0 + c * Y0, z);
    H.h.forEach((x, k) => expect(x).toBeCloseTo(attendu.h[k]!, 2));
    expect(new Set(vues).size).toBe(vues.length);
  });
  test('tuile illisible : ReliefIndisponible', async () => {
    await expect(R.telechargerTuiles(REL.lat, REL.lon, async () => new Uint8ClampedArray(10))).rejects.toThrow('rl_err_incomplet');
  });
  test('repli sur Open-Meteo si les tuiles échouent', async () => {
    let bascule = 0;
    const n = R.points(REL.lat, REL.lon).length + 1;
    const zz = [REL.z0, ...REL.z];
    let i = 0;
    const [H, cache] = await R.obtenir(REL.lat, REL.lon, undefined, undefined, async (url) => {
      const k = url.split('latitude=')[1]!.split('&')[0]!.split(',').length;
      const out = zz.slice(i, i + k);
      i += k;
      return out;
    }, async () => undefined, async () => { throw new Error('HTTP 503'); }, () => { bascule++; });
    expect(i).toBe(n);
    expect(bascule).toBe(1);
    expect(cache).toBe(false);
    expect(H.fournisseur).toBe('open-meteo');
    const ref = R.depuisMnt(REL.z0, REL.z);
    H.h.forEach((x, k) => expect(x).toBeCloseTo(ref.h[k]!, 12));
  });
  test('annulation', async () => {
    await expect(R.telechargerTuiles(REL.lat, REL.lon, async () => new Uint8ClampedArray(4 * T * T), undefined, { annule: true }))
      .rejects.toThrow('rl_err_annule');
  });
  test('parité avec Coupole bureau (tuile synthétique en entiers)', async () => {
    const [cx, cy] = PAR.sommet;
    // même tuile que tuile_synthetique() de outils/verif_meteores/relief_tuiles_parite.py (Coupole), en RGBA
    const synth = (x: number, y: number): Uint8ClampedArray => {
      const d = new Uint8ClampedArray(4 * T * T);
      for (let j = 0; j < T; j++) {
        for (let i = 0; i < T; i++) {
          const gx = x * T + i;
          const gy = y * T + j;
          const a = 256 * 1000 + 256 * 18 * Math.max(0, 160 - Math.abs(gx - cx) - Math.abs(gy - cy)) + ((7 * gx + 13 * gy) % 256) + 64 * ((gx * gy) % 41);
          const v = a + 256 * 32768;
          const k = 4 * (j * T + i);
          d[k] = v >> 16; d[k + 1] = (v >> 8) & 255; d[k + 2] = v & 255; d[k + 3] = 255;
        }
      }
      return d;
    };
    const [lat, lon] = PAR.lieu as [number, number];
    const pts: [number, number][] = [[lat, lon], ...R.points(lat, lon).map((p) => [p[2], p[3]] as [number, number])];
    expect(R.tuilesNecessaires(pts)).toEqual(PAR.tuiles);
    const H = await R.telechargerTuiles(lat, lon, async (url) => synth(...lireUrl(url)));
    const ecarts = { z: Math.abs(H.z0! - PAR.z0), h: 0 };
    const tuiles = new Map(PAR.tuiles.map(([x, y]) => [`${x}/${y}`, synth(x!, y!)] as const));
    R.altitudesTuiles(pts.slice(1), tuiles).forEach((z, k) => { ecarts.z = Math.max(ecarts.z, Math.abs(z - PAR.z[k]!)); });
    H.h.forEach((x, k) => { ecarts.h = Math.max(ecarts.h, Math.abs(x - PAR.h[k]!)); });
    // mesuré : 6e-10 m et 8e-11° au plus (dernier bit de Math.sin et Math.log contre la libm de Python)
    expect(ecarts.z).toBeLessThan(1e-8);
    expect(ecarts.h).toBeLessThan(1e-9);
    expect(H.d_sommet).toEqual(PAR.d);
  });
});
