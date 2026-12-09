/**
 * Simulation numérique : pas de temps et stabilité.  Deux montages : (1) une orbite de Kepler ou un oscillateur
 * intégrés à pas fixe par Euler explicite, Euler symplectique, saute-mouton (leapfrog) et Runge-Kutta 4 : trajectoires
 * comparées à la solution exacte, dérive de l'énergie, erreur après une période selon le pas (pentes 1, 2 et 4),
 * instabilité de l'oscillateur au-delà de h = 2 ; (2) l'advection d'un profil sur une grille périodique : décentré
 * amont, Lax-Friedrichs, Lax-Wendroff et centré (FTCS), condition de Courant, facteur d'amplification de von Neumann,
 * coût selon la résolution (N⁴ en 3D).  Jumeau de `animations/simulation_num.py` de Coupole
 * (calculs : `calc/simulation_num.ts`).
 */
import * as S from '../../calc/simulation_num';
import { tr } from '../../i18n/i18n';
import * as dessin from '../../noyau/dessin';
import { Axes } from '../../noyau/graphe';
import { type Peintre, Pt, type Rect } from '../../noyau/peintre';
import { Animation, type Choix, nombre, type Reglage } from '../base';
import { axes_egales } from './foyers';
import { sci } from './microlentille';

const MONTAGES = ['orbite', 'advection'] as const;
const COULEURS: Record<string, string> = { euler: 'accent3', symplectique: 'accent1', leapfrog: 'accent2', rk4: 'meridien' };
const COULEURS_ADV: Record<string, string> = { amont: 'accent1', lax_friedrichs: 'accent2', lax_wendroff: 'meridien', ftcs: 'accent3' };
const DUREE = 10.0;
const ATTENTE = 0.1;
const TRAVERSEES = 1.0;
const N_TRACE = 400;
const DIMENSIONS = [1, 2, 3];
const COULEURS_DIM = ['accent1', 'accent2', 'meridien'];
const INTERLIGNE = 17.0;

/** Légende empilée : une ligne par élément (séparés par « ; »), chacune dans la couleur de sa courbe. */
function legende(p: Peintre, x: number, y: number, texte: string, couleurs: readonly string[]): void {
  texte.split(tr('anim_numericalsim_sep')).forEach((s, i) => {
    if (i < couleurs.length) dessin.texte(p, x, y + INTERLIGNE * i, s, couleurs[i]!, { centre: false, fond: true });
  });
}

/** Arrondi au plus proche, demi vers le pair (comme round de Python). */
export function arrondi_pair(x: number): number {
  const r = Math.round(x);
  return Math.abs(x % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r;
}

/** |ΔE/E| ou une erreur, en notation scientifique lisible. */
export function court(x: number): string {
  if (!Number.isFinite(x)) return '∞';
  if (x === 0.0) return '0';
  return x < 0.01 || x >= 1000.0 ? sci(x, 1) : nombre(x, 3);
}

function echantillon<T>(pts: T[], n_max = N_TRACE): T[] {
  if (pts.length <= n_max) return pts;
  const pas = pts.length / n_max;
  return [...Array.from({ length: n_max }, (_, i) => pts[Math.floor(i * pas)]!), pts[pts.length - 1]!];
}

export class SimulationNum extends Animation {
  static override ID = 'numericalsim';
  static override LECTURE_AU_DEPART = true;

  montage!: Choix;
  systeme!: Choix;
  excentricite!: Reglage;
  pas_n!: Reglage;
  periodes!: Reglage;
  schema!: Choix;
  profil!: Choix;
  cases!: Reglage;
  courant!: Reglage;
  x = 0.0;
  private cle_orbite = '';
  private orbites_: Record<string, [S.Etat[], number[]]> = {};
  private cle_grille = '';
  private grille_: Record<string, [number, number][]> = {};
  private adv_: S.Advection | null = null;

  override construire(): void {
    this.montage = this.choix('montage', MONTAGES.map((k) => ['anim_numericalsim_m_' + k, k] as [string, string]), 'orbite');
    this.systeme = this.choix('systeme', S.SYSTEMES.map((k) => ['anim_numericalsim_s_' + k, k] as [string, string]), 'kepler');
    this.excentricite = this.curseur('excentricite', 0.0, 0.9, 0.5, { dec: 2 });
    this.pas_n = this.curseur('pas', 2.0, 500.0, 40.0, { dec: 0, log: true });
    this.periodes = this.curseur('periodes', 1.0, 10.0, 3.0, { dec: 0 });
    this.schema = this.choix('schema', S.SCHEMAS_ADV.map((k) => ['anim_numericalsim_a_' + k, k] as [string, string]), 'lax_wendroff');
    this.profil = this.choix('profil', S.PROFILS.map((k) => ['anim_numericalsim_p_' + k, k] as [string, string]), 'creneau');
    this.cases = this.curseur('cases', 20.0, 400.0, 100.0, { dec: 0, log: true });
    this.courant = this.curseur('courant', 0.1, 1.5, 0.8, { dec: 2 });
    this.x = 0.0;
    this.adv_ = null;
    this.montage.currentIndexChanged.connect(() => this.reglages_utiles());
    this.systeme.currentIndexChanged.connect(() => this.reglages_utiles());
    this.reglages_utiles();
  }

  m(): string {
    return String(this.montage.currentData());
  }

  private reglages_utiles(): void {
    const o = this.m() === 'orbite';
    this.systeme.setVisible(o);
    this.excentricite.setVisible(o && this.systeme.currentData() === 'kepler');
    this.pas_n.setVisible(o);
    this.periodes.setVisible(o);
    for (const w of [this.schema, this.profil, this.cases, this.courant]) w.setVisible(!o);
  }

  override reglage_change(): void {
    if (this.courant && this.m() === 'advection') {
      this.x = 0.0;
      this.adv_ = null;
    }
    super.reglage_change();
  }

  override etat_initial(): void {
    this.x = 0.0;
    this.adv_ = null;
  }

  override avancer(dt: number): void {
    let x = this.x + dt / DUREE;
    if (x > 1.0 + ATTENTE) {
      x = 0.0;
      this.adv_ = null;
    }
    this.x = x;
  }

  // ------------------------------------------------------------ orbite
  n_pas(): number {
    return arrondi_pair(this.pas_n.value());
  }

  e(): number {
    return this.systeme.currentData() === 'kepler' ? this.excentricite.value() : 0.0;
  }

  orbites(): Record<string, [S.Etat[], number[]]> {
    const sy = String(this.systeme.currentData());
    const e = this.e();
    const n = this.n_pas();
    const k = arrondi_pair(this.periodes.value());
    const cle = [sy, e, n, k].join(',');
    if (cle !== this.cle_orbite) {
      this.orbites_ = {};
      for (const sch of S.SCHEMAS) {
        const t = S.integrer(sy, sch, e, n, k);
        this.orbites_[sch] = [t, S.derive_energie(sy, t)];
      }
      this.cle_orbite = cle;
    }
    return this.orbites_;
  }

  grille(): Record<string, [number, number][]> {
    const sy = String(this.systeme.currentData());
    const e = this.e();
    const cle = [sy, e].join(',');
    if (cle !== this.cle_grille) {
      this.grille_ = {};
      for (const sch of S.SCHEMAS) this.grille_[sch] = S.N_GRILLE.map((n) => [n, S.erreur_une_periode(sy, sch, e, n)] as [number, number]);
      this.cle_grille = cle;
    }
    return this.grille_;
  }

  /** Pas atteint par l'animation. */
  pas_courant(): number {
    const n_tot = Math.ceil(this.n_pas() * arrondi_pair(this.periodes.value()) - 1e-9);
    return arrondi_pair(Math.min(1.0, this.x) * n_tot);
  }

  // ------------------------------------------------------------ advection
  adv(): S.Advection {
    const n = arrondi_pair(this.cases.value());
    const c = this.courant.value();
    const sch = String(this.schema.currentData());
    const pr = String(this.profil.currentData());
    let a = this.adv_;
    if (a === null || a.schema !== sch || a.profil !== pr || a.n !== n || a.c !== c) a = this.adv_ = new S.Advection(sch, pr, n, c);
    const cible = arrondi_pair(Math.min(1.0, this.x) * S.pas_pour(n, c, TRAVERSEES));
    if (cible < a.k) a = this.adv_ = new S.Advection(a.schema, a.profil, n, c);
    a.avancer_jusqua(cible);
    return a;
  }

  // ------------------------------------------------------------ valeurs
  override valeurs(): [string, string][] {
    return this.m() === 'orbite' ? this.valeurs_orbite() : this.valeurs_advection();
  }

  private valeurs_orbite(): [string, string][] {
    const sy = String(this.systeme.currentData());
    const n = this.n_pas();
    const h = S.DEUX_PI / n;
    const o = this.orbites();
    const k = this.pas_courant();
    const t = k * h;
    const derives: string[] = [];
    const ecarts: string[] = [];
    for (const sch of S.SCHEMAS) {
      const [tr_, de] = o[sch]!;
      const nom = tr('anim_numericalsim_c_' + sch);
      if (k < tr_.length) {
        derives.push(`${nom} ${court(de[k]!)}`);
        ecarts.push(`${nom} ${court(S.ecart_position(sy, this.e(), tr_[k]!, t))}`);
      } else {
        derives.push(tr('anim_numericalsim_parti', { s: nom, k: tr_.length - 1 }));
        ecarts.push(tr('anim_numericalsim_parti', { s: nom, k: tr_.length - 1 }));
      }
    }
    const sys_txt = sy === 'kepler'
      ? tr('anim_numericalsim_desc_kepler', { e: nombre(this.e(), 2) })
      : tr('anim_numericalsim_desc_oscillateur');
    const sep = tr('anim_numericalsim_sep');
    const stab = S.SCHEMAS.map((sch) => `${tr('anim_numericalsim_c_' + sch)} |λ| = ${nombre(S.rayon_spectral(sch, h), 6)}`).join(sep);
    return [
      [tr('anim_numericalsim_v_systeme'), sys_txt],
      [tr('anim_numericalsim_v_pas'), tr('anim_numericalsim_pas_val', { h: nombre(h, 4), n, t: nombre(t / S.DEUX_PI, 2), k })],
      [tr('anim_numericalsim_v_derive'), derives.join(sep)],
      [tr('anim_numericalsim_v_ecart'), ecarts.join(sep)],
      [tr('anim_numericalsim_v_stabilite'), sy === 'oscillateur' ? tr('anim_numericalsim_stabilite', { s: stab }) : tr('anim_numericalsim_stabilite_kepler')],
      [tr('anim_numericalsim_v_ordres'), tr('anim_numericalsim_ordres')],
      [tr('anim_numericalsim_v_hypotheses'), tr('anim_numericalsim_hypotheses_orbite')],
    ];
  }

  private valeurs_advection(): [string, string][] {
    const a = this.adv();
    const n = a.n;
    const c = a.c;
    const g = S.amplification_max(a.schema, c);
    const etat = g <= 1.0 + 1e-12 ? 'anim_numericalsim_stable' : 'anim_numericalsim_instable';
    const ech = a.explose !== null
      ? tr('anim_numericalsim_explose', { k: a.explose })
      : tr('anim_numericalsim_erreur', { e: court(a.erreur()), m: court(a.maximum()), q: nombre((100.0 * a.masse()) / a.masse0, 2) });
    const ops = n * S.pas_pour(n, c, TRAVERSEES);
    return [
      [tr('anim_numericalsim_v_grille'), tr('anim_numericalsim_grille', { n, dx: nombre(1.0 / n, 4), c: nombre(c, 2), dt: nombre(c / n, 5) })],
      [tr('anim_numericalsim_v_schema'), tr('anim_numericalsim_desc_' + a.schema)],
      [tr('anim_numericalsim_v_amplification'), tr(etat, { g: nombre(g, 4) })],
      [tr('anim_numericalsim_v_temps'), tr('anim_numericalsim_temps', { t: nombre(a.t, 3), k: a.k })],
      [tr('anim_numericalsim_v_resultat'), ech],
      [tr('anim_numericalsim_v_cout'), tr('anim_numericalsim_cout', { o: nombre(ops, 0), q: sci(n ** 4, 1) })],
      [tr('anim_numericalsim_v_cours'), tr('anim_numericalsim_cours', {
        g3: nombre(S.gain_resolution(1000.0, 3), 1), g2: nombre(S.gain_resolution(1000.0, 2), 1), g1: nombre(S.gain_resolution(1000.0, 1), 1),
      })],
      [tr('anim_numericalsim_v_hypotheses'), tr('anim_numericalsim_hypotheses_advection')],
    ];
  }

  // ------------------------------------------------------------ dessin
  override dessiner(p: Peintre, rect: Rect): void {
    const z = dessin.zones_principale(rect, 2);
    if (this.m() === 'orbite') {
      const titre = this.systeme.currentData() === 'kepler' ? 'anim_numericalsim_t_orbite' : 'anim_numericalsim_t_phase';
      this.trajectoires(p, dessin.cadre(p, z[0]!, tr(titre)));
      this.energie(p, dessin.cadre(p, z[1]!, tr('anim_numericalsim_t_energie')));
      this.convergence(p, dessin.cadre(p, z[2]!, tr('anim_numericalsim_t_convergence')));
    } else {
      this.profil_dessin(p, dessin.cadre(p, z[0]!, tr('anim_numericalsim_t_profil')));
      this.amplification(p, dessin.cadre(p, z[1]!, tr('anim_numericalsim_t_amplification')));
      this.cout(p, dessin.cadre(p, z[2]!, tr('anim_numericalsim_t_cout')));
    }
  }

  private trajectoires(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 70) return;
    const sy = String(this.systeme.currentData());
    const e = this.e();
    let ax: Axes;
    let ix: number;
    let iy: number;
    if (sy === 'kepler') {
      ax = axes_egales(r, -1.0 - e - 0.35, 1.0 - e + 0.35, -1.25, 1.25, [36, 8, 8, 26]).avec(p);
      ax.fond(p, { titre_x: 'x', titre_y: 'y' });
      const ex = Array.from({ length: 201 }, (_, k) => S.exact(sy, e, (S.DEUX_PI * k) / 200.0));
      ax.courbe(ex.map((s) => [s[0], s[1]] as [number, number]), 'doux', 1.2, 0.8, true);
      dessin.disque(p, ax.px(0.0), ax.py(0.0), 5.0, 'soleil');
      ix = 0;
      iy = 1;
    } else {
      ax = axes_egales(r, -1.8, 1.8, -1.8, 1.8, [36, 8, 8, 26]).avec(p);
      ax.fond(p, { titre_x: 'x', titre_y: 'v' });
      ax.courbe(Array.from({ length: 201 }, (_, k) => [Math.cos((S.DEUX_PI * k) / 200.0), -Math.sin((S.DEUX_PI * k) / 200.0)] as [number, number]), 'doux', 1.2, 0.8, true);
      ix = 0;
      iy = 2;
    }
    const o = this.orbites();
    const k = this.pas_courant();
    for (const sch of S.SCHEMAS) {
      const tr_ = o[sch]![0].slice(0, k + 1);
      ax.courbe(echantillon(tr_.map((s) => [s[ix], s[iy]] as [number, number])), COULEURS[sch]!, 1.5);
      const s = tr_[tr_.length - 1]!;
      if (Math.abs(s[ix]) < 50 && Math.abs(s[iy]) < 50) {
        const X = ax.px(s[ix]);
        const Y = ax.py(s[iy]);
        if (ax.r.contains(new Pt(X, Y))) dessin.disque(p, X, Y, 4.0, COULEURS[sch]!);
      }
    }
    const s = S.exact(sy, e, (S.DEUX_PI * k) / this.n_pas());
    dessin.disque(p, ax.px(s[ix]), ax.py(s[iy]), 3.0, 'texte');
    legende(p, ax.r.left + 6, ax.r.top + 12, tr('anim_numericalsim_legende'), [...S.SCHEMAS.map((s) => COULEURS[s]!), 'doux']);
  }

  private energie(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 60) return;
    const o = this.orbites();
    const n = this.n_pas();
    const k = this.pas_courant();
    const tmax = Math.max(1.0, arrondi_pair(this.periodes.value()));
    const ax = new Axes(r, 0.0, tmax, 1e-16, 1e2, false, true, [46, 8, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_numericalsim_axe_t'), titre_y: tr('anim_numericalsim_axe_de') });
    for (const sch of S.SCHEMAS) {
      const de = o[sch]![1].slice(0, k + 1);
      ax.courbe(echantillon(de.map((v, i) => [i / n, Math.max(v, 1e-17)] as [number, number])), COULEURS[sch]!, 1.5);
    }
    ax.verticale(k / n, 'doux', 1.0);
  }

  private convergence(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 60) return;
    const g = this.grille();
    const ax = new Axes(r, 3.0, 3000.0, 1e-12, 1e2, true, true, [46, 8, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_numericalsim_axe_n'), titre_y: tr('anim_numericalsim_axe_erreur') });
    for (const sch of S.SCHEMAS) {
      const pts = g[sch]!.filter(([, err]) => Number.isFinite(err) && err > 0).map(([n, err]) => [n, Math.min(err, 1e3)] as [number, number]);
      ax.courbe(pts, COULEURS[sch]!, 1.6);
      ax.points(pts, COULEURS[sch]!, 2.2, 1.0);
    }
    ax.verticale(this.n_pas(), 'texte', 1.0);
    dessin.texte(p, ax.r.left + 6, ax.r.bottom - 10, tr('anim_numericalsim_legende_pentes'), 'texte', { centre: false, fond: true });
  }

  private profil_dessin(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 70) return;
    const a = this.adv();
    const ax = new Axes(r, 0.0, 1.0, -0.6, 1.6, false, false, [40, 8, 10, 30]).avec(p);
    ax.fond(p, { titre_x: 'x', titre_y: 'u' });
    const ex = a.exacte();
    ax.courbe(a.x.map((x, i) => [x, ex[i]!] as [number, number]), 'doux', 1.4, 0.9, true);
    if (a.explose === null) {
      const pts = a.x.map((x, i) => [x, a.u[i]!] as [number, number]);
      ax.courbe(pts, COULEURS_ADV[a.schema]!, 2.0);
      ax.points(a.n <= 120 ? pts : [], COULEURS_ADV[a.schema]!, 1.8, 0.9);
    } else {
      dessin.texte(p, ax.r.cx, ax.r.cy, tr('anim_numericalsim_explose', { k: a.explose }), 'accent3', { fond: true });
    }
    dessin.texte(p, ax.r.left + 6, ax.r.top + 12, tr('anim_numericalsim_legende_profil', { t: nombre(a.t, 2) }), 'texte', { centre: false, fond: true });
  }

  private amplification(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 60) return;
    const sch = String(this.schema.currentData());
    const c = this.courant.value();
    const gm = S.amplification_max(sch, c);
    const ax = new Axes(r, 0.0, Math.PI, 0.0, Math.max(1.3, Math.min(3.0, 1.1 * gm)), false, false, [40, 8, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_numericalsim_axe_theta'), titre_y: '|g|' });
    ax.horizontale(1.0, 'texte', 1.0, true);
    for (const s of S.SCHEMAS_ADV) {
      const pts = Array.from({ length: 181 }, (_, k) => [(Math.PI * k) / 180.0, S.amplification(s, c, (Math.PI * k) / 180.0)] as [number, number]);
      ax.courbe(pts, COULEURS_ADV[s]!, s === sch ? 2.2 : 1.0, s === sch ? 1.0 : 0.45);
    }
    legende(p, ax.r.left + 6, ax.r.top + 12, tr('anim_numericalsim_legende_g', { c: nombre(c, 2) }), ['texte', ...S.SCHEMAS_ADV.map((s) => COULEURS_ADV[s]!)]);
  }

  private cout(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 60) return;
    const n = this.cases.value();
    const ax = new Axes(r, 10.0, 10000.0, 1e-6, 1e12, true, true, [46, 8, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_numericalsim_axe_cases'), titre_y: tr('anim_numericalsim_axe_cout') });
    DIMENSIONS.forEach((d, i) => {
      const pts = Array.from({ length: 61 }, (_, k) => {
        const x = 10.0 ** (1 + (3 * k) / 60.0);
        return [x, S.cout_relatif(x / 100.0, d)] as [number, number];
      });
      ax.courbe(pts, COULEURS_DIM[i]!, 1.8);
    });
    ax.verticale(n, 'texte', 1.0);
    legende(p, ax.r.left + 6, ax.r.top + 12, tr('anim_numericalsim_legende_cout'), COULEURS_DIM);
  }
}
