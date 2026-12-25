/**
 * Mouvement radial en chute libre autour d'un trou noir : la logique, sans DOM (testable).  Unités géométriques
 * (G = c = M = 1) ; E, L_z et Q par unité de masse du vaisseau.
 *
 * Sans rotation (cours : géodésiques de Schwarzschild), avec L² = L_z² + Q :
 *     (dr/dτ)² = E² − V(r),   V(r) = (1 − 2/r)(1 + L²/r²).
 * Avec rotation a (Kerr, Carter 1968) :
 *     Σ² (dr/dτ)² = R(r) = [E(r² + a²) − a L_z]² − Δ [r² + (L_z − aE)² + Q],   Δ = r² − 2r + a², Σ = r² + a² cos²θ.
 * Dans les deux cas le vaisseau ne peut aller que là où E ≥ V₊(r), V₊ étant la plus grande racine en E de R(r) = 0 :
 * c'est la « colline » que l'on trace, et l'énergie E est le niveau de l'eau.
 */

export interface Constantes {
  /** rotation de l'astre, 0 ≤ a < 1 */
  a: number;
  energie: number;
  momentZ: number;
  carter: number;
}

/** R(r) de Carter : positif là où le mouvement radial est permis. */
export function radial(r: number, c: Constantes): number {
  const { a, energie: e, momentZ: l, carter: q } = c;
  const delta = r * r - 2 * r + a * a;
  const p = e * (r * r + a * a) - a * l;
  return p * p - delta * (r * r + (l - a * e) ** 2 + q);
}

/** (dr/dτ)² au rayon r et à la colatitude de cosinus `cosTheta`. */
export function vitesseRadiale2(r: number, cosTheta: number, c: Constantes): number {
  const sigma = r * r + c.a * c.a * cosTheta * cosTheta;
  return radial(r, c) / (sigma * sigma);
}

/**
 * Potentiel effectif V₊(r) : l'énergie qu'il faut au moins pour se trouver au rayon r avec ce moment cinétique.
 * Sans rotation, V₊ = √[(1 − 2/r)(1 + L²/r²)].  NaN sous l'horizon (la notion n'y a plus de sens : tout tombe).
 */
export function potentiel(r: number, c: Constantes): number {
  const { a, momentZ: l, carter: q } = c;
  const delta = r * r - 2 * r + a * a;
  if (!(delta >= 0) || !(r > 0)) return Number.NaN;
  const r2a = r * r + a * a;
  const aa = r2a * r2a - delta * a * a;
  const cc = a * a * l * l - delta * (r * r + l * l + q);
  const disc = 16 * a * a * l * l * r * r - 4 * aa * cc;
  return (4 * a * l * r + Math.sqrt(Math.max(disc, 0))) / (2 * aa);
}

/** Horizon des événements r₊ = 1 + √(1 − a²). */
export function horizon(a: number): number {
  return 1 + Math.sqrt(Math.max(1 - a * a, 0));
}

export interface Bornes {
  /** rayon le plus bas atteint en chute libre (périastre) ; null si le vaisseau tombe jusqu'à l'horizon */
  bas: number | null;
  /** rayon le plus haut atteint (apoastre) ; null si le vaisseau part à l'infini */
  haut: number | null;
}

/**
 * Points de rebroussement de part et d'autre du rayon actuel : les rayons où E = V₊(r), cherchés par balayage puis
 * dichotomie.  `ici` doit être un rayon permis (E ≥ V₊) hors de l'horizon.
 */
export function bornes(ici: number, c: Constantes): Bornes {
  const f = (r: number): number => c.energie - potentiel(r, c);
  const racine = (dedans: number, dehors: number): number => {
    let [x, y] = [dedans, dehors];
    for (let k = 0; k < 60; k++) {
      const m = 0.5 * (x + y);
      if (f(m) >= 0) x = m;
      else y = m;
    }
    return 0.5 * (x + y);
  };
  const rh = horizon(c.a);
  let bas: number | null = null;
  let haut: number | null = null;
  // vers le bas : pas géométrique fin jusqu'à l'horizon
  for (let r = ici, k = 0; k < 4000; k++) {
    const suivant = rh + (r - rh) * 0.985;
    if (suivant - rh < 1e-6) break;
    if (f(suivant) < 0) {
      bas = racine(r, suivant);
      break;
    }
    r = suivant;
  }
  // vers le haut : jusqu'à 10⁵ ; au-delà, V₊ → 1, donc E ≥ 1 part à l'infini
  for (let r = ici, k = 0; k < 4000 && r < 1e5; k++) {
    const suivant = r * 1.01 + 0.01;
    if (f(suivant) < 0) {
      haut = racine(r, suivant);
      break;
    }
    r = suivant;
  }
  if (haut === null && c.energie < 1) haut = 2 / (1 - c.energie * c.energie);   // très loin : newtonien
  return { bas, haut };
}

/** Courbe V₊(r) échantillonnée de `rMin` à `rMax` (échelle logarithmique en r), pour le tracé. */
export function courbe(rMin: number, rMax: number, n: number, c: Constantes): { r: number[]; v: number[] } {
  const r: number[] = [];
  const v: number[] = [];
  for (let k = 0; k < n; k++) {
    const x = rMin * (rMax / rMin) ** (k / (n - 1));
    r.push(x);
    v.push(potentiel(x, c));
  }
  return { r, v };
}
