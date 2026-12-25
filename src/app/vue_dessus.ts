/**
 * Trajectoire vue de dessus, en vol piloté (page « Autour d'un trou noir ») : projection sur le plan équatorial, comme
 * le schéma d'Ergosphère (jeu/scripts/schemas.gd).  Un instrument : traits pleins et fins, couleurs franches, ni
 * dégradé, ni halo, ni transparence.  En coordonnées de Kerr-Schild, un cercle de rayon r a pour rayon √(r² + a²).
 */
import { tr } from '../i18n/i18n';
import { bornes, courbe, horizon, type Constantes } from '../relativite/potentiel';
import type { Scene } from '../relativite/visite';

const FOND = '#0b1020';
const REPERE = '#1c2436';
const CLAIR = '#dbe5f5';
const GRIS = '#8791a6';
const AMBRE = '#ffcf70';
const ERGO = '#3a2f16';
const ROUGE = '#ff6b5e';
const BLEU = '#8ab5ff';
const VERT = '#80d6a1';

/** Orbites remarquables d'un trou noir (sans rotation : 3 et 6 ; avec, prograde, d'après Bardeen et al. 1972). */
export function orbitesRemarquables(a: number): { photons: number; isco: number } {
  const photons = 2 * (1 + Math.cos((2 / 3) * Math.acos(-a)));
  const z1 = 1 + Math.cbrt(1 - a * a) * (Math.cbrt(1 + a) + Math.cbrt(1 - a));
  const z2 = Math.sqrt(3 * a * a + z1 * z1);
  return { photons, isco: 3 + z2 - Math.sqrt((3 - z1) * (3 + z1 + 2 * z2)) };
}

/** Pas « rond » (1, 2 ou 5 × 10ⁿ) proche de `v`. */
export function pasRond(v: number): number {
  const p = 10 ** Math.floor(Math.log10(v));
  const m = v / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

export interface Dessus {
  scene: Scene;
  /** points de la trace, à plat (x, y, x, y…) */
  trace: readonly number[];
  /** position actuelle (x, y) */
  ici: readonly [number, number];
  /** distance au centre la plus grande de la trace */
  portee: number;
  police: string;
  /** trajectoire prévue moteurs coupés, à plat (x, y…) ; absente hors vol */
  prevue?: readonly number[];
  /** la prévision se termine par une chute (surface, horizon) : son dernier point est marqué */
  chute?: boolean;
}

export function dessinerDessus(ctx: CanvasRenderingContext2D, l: number, hh: number, d: Dessus): void {
  const k = l / 320;                         // épaisseurs et textes à l'échelle du schéma
  const a = d.scene.rotation;
  const trou = d.scene.surface === 0;
  ctx.fillStyle = FOND;
  ctx.fillRect(0, 0, l, hh);
  const cx = l / 2;
  const cy = hh / 2;
  // la trajectoire prévue compte dans le cadrage, sans le laisser s'envoler quand elle part à l'infini
  let prevuLoin = 0;
  for (let i = 0; d.prevue && i + 1 < d.prevue.length; i += 2) prevuLoin = Math.max(prevuLoin, Math.hypot(d.prevue[i]!, d.prevue[i + 1]!));
  const iciLoin = Math.hypot(d.ici[0], d.ici[1]);
  const portee = Math.max(1.25 * Math.max(d.portee, iciLoin, Math.min(prevuLoin, 3 * Math.max(iciLoin, 6))), trou ? 6 * d.scene.horizon : 2 * d.scene.surface);
  const ech = (0.5 * Math.min(l, hh) - 6 * k) / portee;
  const rayon = (r: number): number => Math.sqrt(r * r + a * a) * ech;
  const cercle = (r: number, couleur: string, largeur: number, pointille = false, plein?: string): void => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 2 * Math.PI);
    if (plein) {
      ctx.fillStyle = plein;
      ctx.fill();
    }
    ctx.setLineDash(pointille ? [3 * k, 3 * k] : []);
    ctx.strokeStyle = couleur;
    ctx.lineWidth = largeur * k;
    ctx.stroke();
    ctx.setLineDash([]);
  };
  // repères de distance, très discrets
  const pas = pasRond(portee / 2.5);
  for (let i = 1; i * pas * ech < 0.75 * l; i++) cercle(i * pas * ech, REPERE, 1);
  ctx.strokeStyle = REPERE;
  ctx.lineWidth = k;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.lineTo(l, cy);
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, hh);
  ctx.stroke();

  const legende: [string, string, boolean][] = [];
  if (trou) {
    const o = orbitesRemarquables(a);
    for (const [r, couleur, cle] of [[o.isco, VERT, 'tn_dessus_isco'], [o.photons, BLEU, 'tn_dessus_photons']] as const) {
      if (rayon(r) > 2 * k) cercle(rayon(r), couleur, 1.1, true);
      legende.push([tr(cle), couleur, true]);
    }
    if (a > 0.01) {
      cercle(rayon(2), AMBRE, 1, false, ERGO);       // ergosphère, dans le plan équatorial : jusqu'à r = 2
      legende.push([tr('tn_dessus_ergo'), AMBRE, false]);
    }
    cercle(Math.max(rayon(d.scene.horizon), 1.5 * k), ROUGE, 1.3, false, '#000');
    legende.push([tr('tn_dessus_horizon'), ROUGE, false]);
  } else {
    cercle(Math.max(rayon(d.scene.surface), 1.5 * k), AMBRE, 1, false, AMBRE);
    legende.push([tr('tn_dessus_surface'), AMBRE, false]);
  }

  // la trajectoire prévue moteurs coupés : tirets clairs, sous la trace
  if (d.prevue && d.prevue.length >= 4) {
    const q = d.prevue;
    ctx.strokeStyle = CLAIR;
    ctx.lineWidth = 1.1 * k;
    ctx.setLineDash([5 * k, 4 * k]);
    ctx.beginPath();
    for (let i = 0; i + 1 < q.length; i += 2) {
      const [px, py] = [cx + q[i]! * ech, cy - q[i + 1]! * ech];
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    if (d.chute) {
      const [px, py] = [cx + q[q.length - 2]! * ech, cy - q[q.length - 1]! * ech];
      ctx.strokeStyle = ROUGE;
      ctx.lineWidth = 1.6 * k;
      ctx.beginPath();
      ctx.moveTo(px - 4 * k, py - 4 * k);
      ctx.lineTo(px + 4 * k, py + 4 * k);
      ctx.moveTo(px - 4 * k, py + 4 * k);
      ctx.lineTo(px + 4 * k, py - 4 * k);
      ctx.stroke();
    }
    legende.push([tr('tn_dessus_prevue'), CLAIR, true]);
  }
  // la trajectoire passée, puis le vaisseau : une pointe tournée dans le sens du mouvement
  const t = d.trace;
  ctx.strokeStyle = AMBRE;
  ctx.lineWidth = 1.6 * k;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i + 1 < t.length; i += 2) {
    const [px, py] = [cx + t[i]! * ech, cy - t[i + 1]! * ech];
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.lineTo(cx + d.ici[0] * ech, cy - d.ici[1] * ech);
  ctx.stroke();
  const nez = [cx + d.ici[0] * ech, cy - d.ici[1] * ech] as const;
  const n = t.length;
  let ux = 0;
  let uy = 0;
  // sens du mouvement : depuis le dernier point de la trace distinct de la position actuelle
  for (let i = n - 2; i >= 0 && !(ux || uy); i -= 2) {
    const [dx, dy] = [d.ici[0] - t[i]!, d.ici[1] - t[i + 1]!];
    const m = Math.hypot(dx, dy);
    if (m > 0) [ux, uy] = [dx / m, -dy / m];
  }
  ctx.fillStyle = AMBRE;
  ctx.beginPath();
  if (ux || uy) {
    const [wx, wy] = [-uy, ux];
    const s = 1.1 * k;
    ctx.moveTo(nez[0] + ux * 7 * s, nez[1] + uy * 7 * s);
    ctx.lineTo(nez[0] - ux * 4.5 * s + wx * 4 * s, nez[1] - uy * 4.5 * s + wy * 4 * s);
    ctx.lineTo(nez[0] - ux * 2 * s, nez[1] - uy * 2 * s);
    ctx.lineTo(nez[0] - ux * 4.5 * s - wx * 4 * s, nez[1] - uy * 4.5 * s - wy * 4 * s);
  } else ctx.arc(nez[0], nez[1], 3 * k, 0, 2 * Math.PI);
  ctx.fill();

  // légende (en bas à gauche) et échelle (en bas à droite)
  ctx.font = `${11 * k}px ${d.police}`;
  ctx.textBaseline = 'middle';
  legende.forEach(([texte, couleur, pointille], i) => {
    const y = hh - 11 * k - 15 * k * i;
    ctx.strokeStyle = couleur;
    ctx.lineWidth = 1.4 * k;
    ctx.setLineDash(pointille ? [3 * k, 3 * k] : []);
    ctx.beginPath();
    ctx.moveTo(8 * k, y);
    ctx.lineTo(24 * k, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = couleur;
    ctx.fillText(texte, 29 * k, y);
  });
  const barre = pas * ech;
  const [bx, by] = [l - 10 * k, hh - 10 * k];
  ctx.strokeStyle = CLAIR;
  ctx.lineWidth = 1.2 * k;
  ctx.beginPath();
  ctx.moveTo(bx - barre, by);
  ctx.lineTo(bx, by);
  ctx.moveTo(bx - barre, by - 3 * k);
  ctx.lineTo(bx - barre, by + 3 * k);
  ctx.moveTo(bx, by - 3 * k);
  ctx.lineTo(bx, by + 3 * k);
  ctx.stroke();
  ctx.fillStyle = CLAIR;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${pas.toLocaleString(document.documentElement.lang || 'fr')} GM/c²`, bx, by - 6 * k);
  ctx.textAlign = 'left';
  ctx.fillStyle = GRIS;
  ctx.textBaseline = 'top';
  ctx.fillText(tr('tn_dessus_titre'), 8 * k, 7 * k);
}

export interface Colline {
  constantes: Constantes;
  /** rayon actuel */
  r: number;
  /** rayon de la surface de l'astre (0 pour un trou noir) */
  surface: number;
  police: string;
}

/**
 * Le potentiel effectif V₊(r) et le niveau d'énergie E : le vaisseau ne va que là où la ligne E passe au-dessus de la
 * courbe.  Axe des rayons logarithmique, de l'horizon à loin ; la zone interdite est hachurée d'un aplat.
 */
export function dessinerPotentiel(ctx: CanvasRenderingContext2D, l: number, hh: number, d: Colline): void {
  const k = l / 320;
  const c = d.constantes;
  ctx.fillStyle = FOND;
  ctx.fillRect(0, 0, l, hh);
  const rh = d.surface > 0 ? d.surface : horizon(c.a);
  const b = Number.isFinite(c.energie) && d.r > rh ? bornes(d.r, c) : { bas: null, haut: null };
  const rMin = rh * 1.001;
  const rMax = Math.max(4 * d.r, 60, Math.min((b.haut ?? 0) * 1.6, 2000));
  const { r, v } = courbe(rMin, rMax, 240, c);
  let [vMin, vMax] = [Math.min(c.energie, 0.9), Math.max(c.energie, 1.02)];
  for (const y of v) if (Number.isFinite(y)) [vMin, vMax] = [Math.min(vMin, y), Math.max(vMax, Math.min(y, 1.6))];
  vMin = Math.max(vMin, Math.min(c.energie, 0.9) - 0.25);
  const marge = { g: 34 * k, d: 8 * k, h: 20 * k, b: 22 * k };
  const X = (x: number): number => marge.g + ((Math.log(x) - Math.log(rMin)) / (Math.log(rMax) - Math.log(rMin))) * (l - marge.g - marge.d);
  const Y = (y: number): number => hh - marge.b - ((Math.min(Math.max(y, vMin), vMax + 0.02) - vMin) / (vMax + 0.02 - vMin)) * (hh - marge.h - marge.b);
  ctx.font = `${10.5 * k}px ${d.police}`;
  // zone interdite (sous la courbe) : aplat sombre
  ctx.fillStyle = REPERE;
  ctx.beginPath();
  ctx.moveTo(X(r[0]!), hh - marge.b);
  r.forEach((x, i) => ctx.lineTo(X(x), Y(Number.isFinite(v[i]!) ? v[i]! : vMin)));
  ctx.lineTo(X(r[r.length - 1]!), hh - marge.b);
  ctx.closePath();
  ctx.fill();
  // axes : rayons ronds (2, 3, 6, 10, 30, 100…) et niveau E = 1 (limite de fuite)
  ctx.strokeStyle = GRIS;
  ctx.fillStyle = GRIS;
  ctx.lineWidth = k;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const x of [2, 3, 6, 10, 20, 30, 60, 100, 300, 1000]) {
    if (x <= rMin * 1.05 || X(x) > l - marge.d - 62 * k) continue;      // la fin de l'axe porte son nom
    ctx.beginPath();
    ctx.moveTo(X(x), hh - marge.b);
    ctx.lineTo(X(x), hh - marge.b + 3 * k);
    ctx.stroke();
    ctx.fillText(String(x), X(x), hh - marge.b + 5 * k);
  }
  ctx.textAlign = 'right';
  ctx.fillText('r (GM/c²)', l - marge.d, hh - 11 * k);
  ctx.setLineDash([2 * k, 3 * k]);
  ctx.beginPath();
  ctx.moveTo(marge.g, Y(1));
  ctx.lineTo(l - marge.d, Y(1));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.textBaseline = 'middle';
  ctx.fillText('1', marge.g - 4 * k, Y(1));
  // la courbe V₊(r)
  ctx.strokeStyle = BLEU;
  ctx.lineWidth = 1.6 * k;
  ctx.beginPath();
  let leve = true;
  r.forEach((x, i) => {
    if (!Number.isFinite(v[i]!)) return void (leve = true);
    if (leve) ctx.moveTo(X(x), Y(v[i]!));
    else ctx.lineTo(X(x), Y(v[i]!));
    leve = false;
  });
  ctx.stroke();
  // le niveau d'énergie, tracé là où le mouvement est permis, et le vaisseau dessus
  if (Number.isFinite(c.energie) && d.r > rh) {
    const [x0, x1] = [X(Math.max(b.bas ?? rMin, rMin)), X(Math.min(b.haut ?? rMax, rMax))];
    ctx.strokeStyle = AMBRE;
    ctx.lineWidth = 1.6 * k;
    ctx.beginPath();
    ctx.moveTo(x0, Y(c.energie));
    ctx.lineTo(x1, Y(c.energie));
    ctx.stroke();
    ctx.fillStyle = AMBRE;
    for (const [x, borne] of [[x0, b.bas], [x1, b.haut]] as const) {
      if (borne === null || borne > rMax) continue;
      ctx.fillRect(x - 1 * k, Y(c.energie) - 5 * k, 2 * k, 10 * k);
    }
    ctx.beginPath();
    ctx.arc(X(Math.min(d.r, rMax)), Y(c.energie), 4 * k, 0, 2 * Math.PI);
    ctx.fill();
    ctx.textAlign = 'right';
    ctx.fillText('E', marge.g - 4 * k, Y(c.energie) + (Math.abs(Y(c.energie) - Y(1)) < 9 * k ? (c.energie < 1 ? 9 * k : -9 * k) : 0));
  }
  ctx.fillStyle = GRIS;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(tr('tn_colline_titre'), 8 * k, 6 * k);
  ctx.fillStyle = BLEU;
  ctx.textAlign = 'right';
  ctx.fillText('V(r)', l - marge.d, 6 * k);
}
