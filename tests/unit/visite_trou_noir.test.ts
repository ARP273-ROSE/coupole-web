import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import brut from '../../src/donnees/genere/trou_noir.json';
import * as V from '../../src/relativite/visite';

const D = structuredClone(brut) as unknown as V.Donnees;
const octets = readFileSync('public/trou-noir/films.bin');
V.rattacherFilms(D, new Float32Array(octets.buffer, octets.byteOffset, octets.byteLength / 4));

/** g^{μν} a_μ b_ν en Kerr-Schild sans rotation : η^{μν} − (2/r) l^μ l^ν, l^μ = (−1, x/r). */
function produit(x: number[], a: number[], b: number[]): number {
  const r = Math.hypot(x[0]!, x[1]!, x[2]!);
  const l = [-1, x[0]! / r, x[1]! / r, x[2]! / r];
  const la = l.reduce((s, v, i) => s + v * a[i]!, 0);
  const lb = l.reduce((s, v, i) => s + v * b[i]!, 0);
  return -a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]! + a[3]! * b[3]! - (2 / r) * la * lb;
}

describe('visite « Autour d’un trou noir »', () => {
  it('données exportées d’Ergosphère : cinq scènes, leurs films, table des corps noirs', () => {
    expect(D.scenes.map((s) => s.astre)).toEqual(['sgr_a', 'sgr_a', 'sgr_a', 'cygnus_x1', 'j0740']);
    expect(D.scenes.map((s) => s.boucle)).toEqual([true, true, false, true, true]);
    expect(D.table_couleur).toHaveLength(4 * V.TABLE_N);
    expect(D.scenes[3]!.disque_profil).toHaveLength(4096);
    expect(D.scenes[3]!.disque_profil[0]).toBe(0);            // couple nul à la dernière orbite stable
    expect(V.DUREE_FILM_S).toHaveLength(D.scenes.length);
    for (const e of V.ETAPES) expect(D.scenes[e.scene]).toBeDefined();
    for (const s of D.scenes) expect(s.film).toHaveLength(V.VALEURS_PAR_IMAGE * s.images);
  });

  it('le repère du vaisseau reste orthonormé le long de chaque film, regard tourné ou non', () => {
    for (const scene of D.scenes.filter((s) => s.rotation === 0)) {
      for (const p of [0, 0.123, 0.5, 0.777, 0.9]) {       // entre deux images clés aussi
        const c = V.regarder(V.cameraFilm(scene, p), 0.6, -0.3);
        const x = c.slice(0, 3);
        const v = [0, 1, 2, 3].map((k) => c.slice(3 + 4 * k, 7 + 4 * k));
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
          expect(produit(x, v[i]!, v[j]!)).toBeCloseTo(i === j ? (i === 0 ? -1 : 1) : 0, 3);
        }
      }
    }
  });

  it('films : l’orbite garde son rayon et se referme, la chute va de 20 à 0,25 en passant l’horizon', () => {
    const rayon = (s: V.Scene, p: number): number => Math.hypot(...V.cameraFilm(s, p).slice(0, 3));
    for (const p of [0, 0.3, 0.6, 0.999]) expect(rayon(D.scenes[0]!, p)).toBeCloseTo(30, 2);     // corde entre deux images clés : 6·10⁻⁴
    V.cameraFilm(D.scenes[0]!, 1).forEach((v, i) => expect(v).toBeCloseTo(V.cameraFilm(D.scenes[0]!, 0)[i]!, 3));
    const chute = D.scenes[2]!;
    expect(rayon(chute, 0)).toBeCloseTo(20, 4);
    expect(rayon(chute, 1)).toBeCloseTo(0.25, 2);
    expect(rayon(chute, 5)).toBeCloseTo(0.25, 2);            // au-delà de la fin : dernière image
    let avant = Infinity;
    for (let k = 0; k <= 50; k++) {
      const r = rayon(chute, k / 50);
      expect(r).toBeLessThan(avant);
      avant = r;
    }
    // tour de Cygnus X-1 : toujours au-dessus du disque, hors de l'ergosphère
    for (let k = 0; k < 40; k++) {
      const c = V.cameraFilm(D.scenes[3]!, k / 40);
      expect(c[2]!).toBeGreaterThan(3);
      expect(Math.hypot(c[0]!, c[1]!, c[2]!)).toBeGreaterThan(20);
    }
  });

  it('regarder : rotation du repère de bord, sans effet sur la position ni la vitesse', () => {
    const c = V.cameraFilm(D.scenes[0]!, 0.2);
    const t = V.regarder(c, Math.PI / 2, 0);
    expect(t.slice(0, 7)).toEqual(c.slice(0, 7));
    for (let k = 0; k < 4; k++) {
      expect(t[15 + k]!).toBeCloseTo(c[7 + k]!, 12);          // un quart de tour à droite : l'avant prend la place de la droite
      expect(t[11 + k]!).toBeCloseTo(c[11 + k]!, 12);
    }
    expect(V.regarder(c, 0, 0)).toEqual(c);
  });

  it('une seule exposition : réglée sur le disque ou la surface, sinon sur le ciel', () => {
    const ciel = Math.log10(2.5e-3 / 0.55);
    expect(V.reglages(D, V.ETAPES[0]!).logCd).toBeCloseTo(ciel, 12);
    const disque = V.reglages(D, V.ETAPES[5]!);
    expect(disque.disque).toBe(true);
    expect(disque.logCd).toBeGreaterThan(ciel + 10);          // les étoiles ne se voient plus
    const froid = V.reglages(D, V.ETAPES[6]!);
    expect(froid.disqueFacteur * D.scenes[3]!.disque_temperature).toBeCloseTo(9000, 6);
    expect(froid.logCd).toBeLessThan(disque.logCd);
    const sans = V.reglages(D, V.ETAPES[7]!);
    expect(sans.disque).toBe(false);
    expect(sans.logCd).toBeCloseTo(ciel, 12);
    expect(V.reglages(D, V.ETAPES[8]!).logCd).toBeGreaterThan(ciel + 5);     // surface de l'étoile à neutrons
  });

  it('étoiles : la plus brillante de chaque case du cube', () => {
    // deux étoiles dans la même case (face +x), une sur la face −z
    const t = V.textureEtoiles(new Float32Array([1, 0.001, 0.001, 0.5, 5000, 1, 0.002, 0.002, 2.0, 9000, 0, 0, -1, 1.0, 4000]), 4);
    const pleines = [];
    for (let i = 0; i < t.length; i += 4) if (t[i + 2]! > 0) pleines.push([i / 4, t[i + 2], t[i + 3]]);
    expect(pleines).toHaveLength(2);
    expect(pleines.map((p) => p.slice(1)).sort((a, b) => a[0]! - b[0]!)).toEqual([[1.0, 4000], [2.0, 9000]]);
  });
});
