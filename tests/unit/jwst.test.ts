/**
 * Les miroirs du JWST : jumeau de Coupole (coupole/modules/anim/pupille.py, jwst_optique.py).  Références communes :
 * tests/references/jwst_reference.json (noyau du bureau, outils/references_jwst.py) et jwst_sage.json (SageMath :
 * Airy et anneau, figure exacte des 18 hexagones, Strehl en piston et Maréchal, chaîne paraxiale, largeur des bras).
 * Mesure aussi la durée d'un calcul de tache image (FFT élaguée 512 × 512).
 */
import { describe, expect, test } from 'vitest';
import * as J from '../../src/calc/jwst_optique';
import * as P from '../../src/calc/pupille';
import REF from '../references/jwst_reference.json';
import SAGE from '../references/jwst_sage.json';

const px = (I: Float64Array, demi: number, x: number, y: number): number => I[(demi + y) * 2 * demi + demi + x]!;
const proche = (a: number, b: number, rel = 1e-9, abs = 1e-12): void => {
  expect(Math.abs(a - b)).toBeLessThanOrEqual(Math.max(abs, rel * Math.abs(b)));
};

interface Resume {
  aire: number;
  sigma: number;
  strehl: number;
  axe: number;
  marechal: number;
  cases: number[];
  profil: number[];
  coupe30: number[];
}

function comparer(p: P.Pupille, lam: number, r: Resume): void {
  const demi = 40;
  const I = P.psf(p, lam, demi);
  proche(p.aire, r.aire, 1e-12);
  proche(p.sigma_ddm(), r.sigma, 1e-9, 1e-9);
  proche(P.strehl(I), r.strehl, 1e-9);
  proche(P.strehl_axe(p, lam), r.axe, 1e-9);
  proche(P.marechal(p, lam), r.marechal, 1e-9);
  REF.cases.forEach(([x, y], k) => proche(px(I, demi, x!, y!), r.cases[k]!, 1e-7, 1e-13));
  P.moyenne_azimutale(I).slice(0, 20).forEach(([, v], k) => proche(v, r.profil[k]!, 1e-7, 1e-13));
  P.coupe(I, 30.0).slice(0, 20).forEach(([, v], k) => proche(v, r.coupe30[k]!, 1e-7, 1e-13));
}

describe('jumeau du bureau (noyau de Coupole)', () => {
  const C = REF.cas as unknown as Record<string, Resume>;
  test('tirage au hasard identique', () => {
    const [pi, ti, tl] = P.erreurs_hasard(3, 50.0);
    [pi, ti, tl].forEach((v, k) => v.forEach((x, i) => proche(x, REF.hasard_3_50[k]![i]!, 1e-13, 1e-12)));
  });
  test('pupilles du JWST, Hubble, disque', () => {
    const [pi, ti, tl] = P.erreurs_hasard(3, 50.0);
    comparer(P.jwst(), 2.0, C.defaut_2um!);
    comparer(P.jwst({ secondaire: false }), 1.1, C.sans_secondaire_1um!);
    comparer(P.jwst({ piston: pi, tip: ti, tilt: tl }), 1.0, C.hasard_3_50_1um!);
    comparer(P.jwst({ presents: Array.from({ length: 18 }, (_, k) => k % 5 !== 2), decal: [0.3, -0.45], rotation: 37.0, largeur: 0.21 }), 4.4, C.retires_tournes!);
    comparer(P.jwst({ tip: Array.from({ length: 18 }, (_, k) => (k === 7 ? 2500 : 0)), tilt: Array.from({ length: 18 }, (_, k) => (k === 7 ? -900 : 0)) }), 2.0, C.tip_seul!);
    comparer(P.hubble(), 0.6, C.hubble!);
    comparer(P.disque_meme_aire(P.jwst()), 2.0, C.disque_meme_aire!);
    proche(P.aire_cachee_par_bras(0.125), REF.aire_cachee_0125, 1e-10);
    const pts: [number, number][] = [[0.0, 0.0], [0.0, 1.3], [2.3, 0.1], [-1.1, -2.0], [3.0, 3.0], [0.0, 0.667]];
    expect(pts.map(([x, y]) => P.segment_sous(x, y))).toEqual(REF.segment_sous);
    proche(P.pixel_mas(1.0), REF.pixel_mas, 1e-14);
    proche(P.lambda_sur_d_mas(1.0, 6.5), REF.ld_mas, 1e-14);
  });
  test('chaîne paraxiale, rayons, profils des miroirs', () => {
    const c = J.chaine() as unknown as Record<string, number>;
    for (const [k, v] of Object.entries(REF.chaine)) proche(c[k]!, v as number, 1e-14);
    for (const [h, pts] of Object.entries(REF.rayons)) J.rayon(Number(h)).forEach(([z, y], i) => {
      proche(z, pts[i]![0]!, 1e-13, 1e-14);
      proche(y, pts[i]![1]!, 1e-13, 1e-14);
    });
    for (const [k, morceaux] of Object.entries(REF.profils)) expect(J.profil(k, 7)).toEqual(morceaux);
  });
});

describe('vérifications SageMath', () => {
  test('Airy (disque de 6,5 m) et anneau de Hubble par FFT', () => {
    const d = P.psf(P.disque(6.5), 2.0, 64);
    for (const [k, v] of Object.entries(SAGE.airy_65)) expect(Math.abs(px(d, 64, Number(k), 0) - v)).toBeLessThan(3e-4);
    const h = P.psf(P.hubble(false), 0.6, 64);
    for (const [k, v] of Object.entries(SAGE.anneau_24_033)) expect(Math.abs(px(h, 64, Number(k), 0) - v)).toBeLessThan(1e-3);
  });
  test('18 segments : figure exacte (TF de l’hexagone × facteur de réseau)', () => {
    const I = P.psf(P.jwst({ secondaire: false }), 2.0, 64);
    for (const [cle, v] of Object.entries(SAGE.hex18)) {
      const [x, y] = cle.split(',').map(Number);
      expect(Math.abs(px(I, 64, x!, y!) - v)).toBeLessThanOrEqual(Math.max(2e-4, 0.02 * v));
    }
  });
  test('Strehl en piston, Maréchal, chaîne, bras', () => {
    for (const t of SAGE.strehl_piston) {
      const p = P.jwst({ piston: t.pistons, secondaire: false });
      expect(Math.abs(P.strehl_axe(p, t.lambda) - t.exact)).toBeLessThan(1e-4);
      expect(Math.abs(P.marechal(p, t.lambda) - t.marechal)).toBeLessThan(1e-4);
    }
    const c = J.chaine() as unknown as Record<string, number>;
    for (const k of ['f1', 'b2', 'm2', 'z_inter', 'b3', 'm3', 'z_foyer', 'efl12', 'efl', 'f_nombre']) proche(c[k]!, (SAGE.chaine as Record<string, number>)[k]!, 1e-12);
    expect(Math.abs(P.LARGEUR_BRAS - SAGE.bras.largeur_deduite)).toBeLessThan(0.002);
  });
});

describe('performance', () => {
  test('tache image du JWST (FFT élaguée 512 × 512, ± 32 λ/D)', () => {
    const p = P.jwst();
    P.psf(p, 2.0, 128);
    const n = 10;
    const t0 = performance.now();
    for (let k = 0; k < n; k++) P.psf(p, 2.0 + k * 0.01, 128);
    const ms = (performance.now() - t0) / n;
    const t1 = performance.now();
    for (let k = 0; k < n; k++) P.jwst({ piston: [k, 0, 0], rotation: k });
    const ms_pupille = (performance.now() - t1) / n;
    console.log(`tache image ± 32 λ/D : ${ms.toFixed(1)} ms ; pupille : ${ms_pupille.toFixed(1)} ms`);
    expect(ms).toBeLessThan(400);
  });
});
