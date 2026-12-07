import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import brut from '../../src/donnees/genere/trou_noir.json';
import { champs, grandeurs, nombre } from '../../src/relativite/equations';
import * as V from '../../src/relativite/visite';

const D = structuredClone(brut) as unknown as V.Donnees;
const octets = readFileSync('public/trou-noir/films.bin');
V.rattacherFilms(D, new Float32Array(octets.buffer, octets.byteOffset, octets.byteLength / 4));

describe('équations en direct de la visite « Autour d’un trou noir »', () => {
  it('métrique de Kerr-Schild : formes fermées sans rotation, rayon de Boyer-Lindquist avec', () => {
    const c = champs(8, 0, 0, 0);
    expect(c.r).toBeCloseTo(8, 12);
    expect(c.f).toBeCloseTo(0.25, 12);
    expect(c.l).toEqual([1, 1, 0, 0]);
    // plan équatorial d'un trou noir en rotation : x² + y² = r² + a²
    expect(champs(Math.sqrt(36 + 0.998 ** 2), 0, 0, 0.998).r).toBeCloseTo(6, 10);
  });

  it('la norme de la quadrivitesse vaut −1 tout le long de chaque film', () => {
    for (const scene of D.scenes) {
      for (const p of [0, 0.2, 0.5, 0.8, 0.97]) {
        const q = grandeurs(scene, V.cameraFilm(scene, p));
        expect(q.norme).toBeCloseTo(-1, 3);
        expect(q.u[0]).toBeGreaterThan(1);
      }
    }
  });

  it('orbite à r = 8 autour de Sagittarius A* : valeurs des formules fermées', () => {
    const scene = D.scenes[1]!;
    for (const p of [0, 0.3, 0.71]) {
      const q = grandeurs(scene, V.cameraFilm(scene, p));
      expect(q.r).toBeCloseTo(8, 2);
      expect(q.u[0]).toBeCloseTo(1 / Math.sqrt(1 - 3 / 8), 3);              // u^t = 1/√(1 − 3/r)
      expect(q.energie).toBeCloseTo(0.75 / Math.sqrt(0.625), 4);           // E = (1 − 2/r)/√(1 − 3/r)
      expect(Math.hypot(...q.courbure.slice(1))).toBeCloseTo(0.025, 4);   // r Ω² (u^t)², vers le centre
      expect(q.courbure[0]).toBeCloseTo(0, 5);
      expect(q.kretschmann).toBeCloseTo(48 / 8 ** 6, 6);
      expect(q.ricciMax).toBeLessThan(1e-12);
      expect(q.moteurs).toEqual([0, 0, 0, 0]);
    }
  });

  it('chute libre : l’énergie reste 1, g_tt change de signe sous l’horizon, la courbure explose', () => {
    const scene = D.scenes[2]!;
    const debut = grandeurs(scene, V.cameraFilm(scene, 0));
    const fin = grandeurs(scene, V.cameraFilm(scene, 1));
    for (const p of [0, 0.4, 0.8, 1]) expect(grandeurs(scene, V.cameraFilm(scene, p)).energie).toBeCloseTo(1, 3);
    expect(debut.g[0]).toBeLessThan(0);
    expect(fin.g[0]).toBeGreaterThan(0);
    expect(fin.kretschmann / (48 / fin.r ** 6)).toBeCloseTo(1, 2);
    expect(fin.kretschmann).toBeGreaterThan(1e5);
  });

  it('observateurs immobiles : les moteurs compensent le terme de courbure', () => {
    const scene = D.scenes[3]!;
    expect(scene.moteurs).toBe(true);
    const q = grandeurs(scene, V.cameraFilm(scene, 0.4));
    q.courbure.forEach((v, k) => expect(v + q.moteurs[k]!).toBe(0));
    expect(q.u.slice(1).every((v) => Math.abs(v) < 1e-6)).toBe(true);
    expect(q.ricciMax).toBeLessThan(1e-12);
  });

  it('écriture des nombres : quatre décimales, virgule française, puissance de dix hors de portée', () => {
    expect(nombre(-0.75, true)).toEqual({ texte: '−0,7500' });
    expect(nombre(1.25, false)).toEqual({ texte: '+1.2500' });
    expect(nombre(0.9487, true, false)).toEqual({ texte: '0,9487' });
    expect(nombre(1.83e-4, true, false)).toEqual({ texte: '1,83·10', exposant: '−4' });
    expect(nombre(196608, false, false)).toEqual({ texte: '1.97·10', exposant: '5' });
    expect(nombre(9.999e-5, false, false)).toEqual({ texte: '1.00·10', exposant: '−4' });
    expect(nombre(0, true)).toEqual({ texte: '+0,0000' });
    expect(nombre(-1.37e-16, true, true, 1e-9)).toEqual({ texte: '+0,0000' });      // arrondi de calcul : zéro, sans signe moins
    expect(nombre(1.3e-19, true, false)).toEqual({ texte: '1,30·10', exposant: '−19' });
    expect(nombre(NaN, true)).toEqual({ texte: '—' });
  });
});
