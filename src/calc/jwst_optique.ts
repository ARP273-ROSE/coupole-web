/**
 * Le train de miroirs du JWST : positions, rayons de courbure, coniques et tailles (McElwain, Feinberg, Perrin et al.
 * 2023, PASP 135, 058001, tableau 2), focales paraxiales sur l'axe et trajet de quelques rayons pour le schéma.
 * Jumeau de `coupole/modules/anim/jwst_optique.py` de Coupole.
 */

export type Miroir = readonly [string, number, number, number, number];

/** (clé, rayon de courbure m (0 : plan), conique, position V1 m, demi-taille m) */
export const MIROIRS: readonly Miroir[] = [
  ['primaire', 15.8797, -0.9967, 0.0, 6.6052 / 2],
  ['secondaire', 1.7789, -1.6598, 7.169, 0.738 / 2],
  ['tertiaire', 3.0162, -0.6595, -0.7963, 0.728 / 2],
  ['fsm', 0.0, 0.0, 1.0478, 0.1725 / 2],
];
export const CLES = ['primaire', 'secondaire', 'tertiaire', 'fsm', 'instruments'] as const;
export const EFL_PRIMAIRE_SECONDAIRE_PUBLIEE = 59.4;
export const EFL_PUBLIEE = 131.4;
export const F_NOMBRE_PUBLIE = 20.0;
export const D_PUPILLE_ENTREE = 6.6;
export const TROU_CENTRAL = 1.327 - 1.32 / 2;

export function miroir(cle: string): Miroir {
  const m = MIROIRS.find((x) => x[0] === cle);
  if (!m) throw new Error(cle);
  return m;
}

export function fleche(y: number, R: number, K: number): number {
  if (R === 0) return 0.0;
  const c = 1.0 / R;
  return (c * y * y) / (1.0 + Math.sqrt(Math.max(0.0, 1.0 - (1.0 + K) * c * c * y * y)));
}

export interface Chaine {
  f1: number;
  f2: number;
  f3: number;
  a2: number;
  b2: number;
  m2: number;
  z_inter: number;
  a3: number;
  b3: number;
  m3: number;
  z_foyer: number;
  efl12: number;
  efl: number;
  f_nombre: number;
}

export function chaine(): Chaine {
  const [, R1, , z1] = miroir('primaire');
  const [, R2, , z2] = miroir('secondaire');
  const [, R3, , z3] = miroir('tertiaire');
  const [, , , z4] = miroir('fsm');
  const f1 = R1 / 2.0,
    f2 = R2 / 2.0,
    f3 = R3 / 2.0;
  const a2 = f1 - (z2 - z1);
  const b2 = 1.0 / (1.0 / a2 - 1.0 / f2);
  const m2 = b2 / a2;
  const z_inter = z2 - b2;
  const a3 = z_inter - z3;
  const b3 = 1.0 / (1.0 / f3 - 1.0 / a3);
  const m3 = b3 / a3;
  const reste = b3 - (z4 - z3);
  const z_foyer = z4 - reste;
  const efl12 = f1 * m2;
  const efl = efl12 * m3;
  return { f1, f2, f3, a2, b2, m2, z_inter, a3, b3, m3, z_foyer, efl12, efl, f_nombre: efl / D_PUPILLE_ENTREE };
}

export function rayon(h: number): [number, number][] {
  const c = chaine();
  const [, R1, K1, z1] = miroir('primaire');
  const [, R2, K2, z2] = miroir('secondaire');
  const [, R3, K3, z3] = miroir('tertiaire');
  const [, , , z4] = miroir('fsm');
  const zp = z1 + fleche(h, R1, K1);
  const ys = (h * (c.f1 - z2)) / (c.f1 - zp);
  const zs = z2 + fleche(ys, R2, K2);
  const zi = c.z_inter;
  const yt = (ys * (z3 - zi)) / (zs - zi);
  const zt = z3 + fleche(yt, R3, K3);
  const z_image3 = z3 + c.b3;
  const yf = (yt * (z_image3 - z4)) / (z_image3 - zt);
  return [[9.5, h], [zp, h], [zs, ys], [zi, 0.0], [zt, yt], [z4, yf], [c.z_foyer, 0.0]];
}

export function profil(cle: string, n = 41): [number, number][][] {
  const [, R, K, z0, demi] = miroir(cle);
  if (cle === 'primaire') {
    const haut: [number, number][] = [];
    for (let k = 0; k < n; k++) {
      const y = TROU_CENTRAL + ((demi - TROU_CENTRAL) * k) / (n - 1);
      haut.push([z0 + fleche(y, R, K), y]);
    }
    return [haut, haut.map(([z, y]) => [z, -y] as [number, number])];
  }
  const out: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    const y = -demi + (2 * demi * k) / (n - 1);
    out.push([z0 + fleche(y, R, K), y]);
  }
  return [out];
}
