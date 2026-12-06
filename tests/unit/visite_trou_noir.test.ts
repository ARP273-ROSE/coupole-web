import { describe, expect, it } from 'vitest';
import brut from '../../src/donnees/genere/trou_noir.json';
import * as V from '../../src/relativite/visite';

const D = brut as unknown as V.Donnees;

/** g^{μν} a_μ b_ν en Kerr-Schild sans rotation : η^{μν} − (2/r) l^μ l^ν, l^μ = (−1, x/r). */
function produit(x: number[], a: number[], b: number[]): number {
  const r = Math.hypot(x[0]!, x[1]!, x[2]!);
  const l = [-1, x[0]! / r, x[1]! / r, x[2]! / r];
  const la = l.reduce((s, v, i) => s + v * a[i]!, 0);
  const lb = l.reduce((s, v, i) => s + v * b[i]!, 0);
  return -a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]! + a[3]! * b[3]! - (2 / r) * la * lb;
}

describe('visite « Autour d’un trou noir »', () => {
  it('données exportées d’Ergosphère : quatre scènes, table des corps noirs', () => {
    expect(D.scenes.map((s) => s.astre)).toEqual(['sgr_a', 'sgr_a', 'cygnus_x1', 'j0740']);
    expect(D.table_couleur).toHaveLength(4 * V.TABLE_N);
    expect(D.scenes[2]!.disque_profil).toHaveLength(4096);
    expect(D.scenes[2]!.disque_profil[0]).toBe(0);            // couple nul à la dernière orbite stable
    for (const e of V.ETAPES) expect(D.scenes[e.scene]).toBeDefined();
  });

  it('le repère du vaisseau reste orthonormé tout le long de l’orbite', () => {
    for (const scene of D.scenes.filter((s) => !s.immobile)) {
      for (const phi of [0, 0.7, 1.9, 4.4]) {
        const c = V.cameraA(scene, phi);
        const x = c.slice(0, 3);
        const v = [0, 1, 2, 3].map((k) => c.slice(3 + 4 * k, 7 + 4 * k));
        expect(Math.hypot(...x)).toBeCloseTo(Math.hypot(...scene.camera.slice(0, 3)), 9);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
          expect(produit(x, v[i]!, v[j]!)).toBeCloseTo(i === j ? (i === 0 ? -1 : 1) : 0, 6);
        }
      }
    }
  });

  it('l’orbite part vers +y et revient à son point de départ', () => {
    const s = D.scenes[0]!;
    expect(V.cameraA(s, 0.01)[1]!).toBeGreaterThan(0);
    const tour = V.cameraA(s, 2 * Math.PI);
    tour.forEach((v, i) => expect(v).toBeCloseTo(s.camera[i]!, 9));
    expect(V.cameraA(D.scenes[2]!, 1.2)).toEqual(D.scenes[2]!.camera);      // immobile au-dessus du disque
  });

  it('une seule exposition : réglée sur le disque ou la surface, sinon sur le ciel', () => {
    const ciel = Math.log10(2.5e-3 / 0.55);
    expect(V.reglages(D, V.ETAPES[0]!).logCd).toBeCloseTo(ciel, 12);
    const disque = V.reglages(D, V.ETAPES[4]!);
    expect(disque.disque).toBe(true);
    expect(disque.logCd).toBeGreaterThan(ciel + 10);          // les étoiles ne se voient plus
    const froid = V.reglages(D, V.ETAPES[5]!);
    expect(froid.disqueFacteur * D.scenes[2]!.disque_temperature).toBeCloseTo(9000, 6);
    expect(froid.logCd).toBeLessThan(disque.logCd);
    const sans = V.reglages(D, V.ETAPES[6]!);
    expect(sans.disque).toBe(false);
    expect(sans.logCd).toBeCloseTo(ciel, 12);
    expect(V.reglages(D, V.ETAPES[7]!).logCd).toBeGreaterThan(ciel + 5);     // surface de l'étoile à neutrons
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
