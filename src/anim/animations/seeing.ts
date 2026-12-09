/**
 * Seeing contre diffraction : un écran de phase de Kolmogorov passe devant un télescope, poussé par le vent ; pose
 * courte (tache d'Airy qui danse si D < r₀, tavelures si D > r₀), pose longue qui les accumule, profils comparés à la
 * pose longue théorique et à la tache d'Airy.  Jumeau de `animations/seeing.py` de Coupole (calculs :
 * `calc/turbulence.ts`).
 */
import { airy } from '../../calc/diffraction';
import * as T from '../../calc/turbulence';
import { tr } from '../../i18n/i18n';
import * as dessin from '../../noyau/dessin';
import { Axes } from '../../noyau/graphe';
import { type Peintre, Rect } from '../../noyau/peintre';
import { Animation, type Bouton, type Coche, nombre, type Reglage } from '../base';
import { couleur_tache, type Toile, toile_rgb } from './jwst';

const DECADES = 3.0;
const FROID = [60.0, 110.0, 235.0] as const;
const CHAUD = [225.0, 75.0, 45.0] as const;
const NEUTRE = [235.0, 232.0, 220.0] as const;
const FOND = [14.0, 16.0, 22.0] as const;

const borne = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

export function couleur_phase(t: number, phi: number, sature: number): [number, number, number] {
  const a = borne(phi / Math.max(sature, 1e-9), -1.0, 1.0);
  const tt = borne(t, 0, 1);
  const out: [number, number, number] = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const base = a < 0 ? NEUTRE[k]! * (1 + a) - FROID[k]! * a : NEUTRE[k]! * (1 - a) + CHAUD[k]! * a;
    out[k] = FOND[k]! + (base - FOND[k]!) * tt;
  }
  return out;
}

/** Image → 0–1 rapportée à son propre maximum : racine carrée, ou logarithme sur DECADES décades. */
export function eclat(I: Float64Array, log: boolean): Float64Array {
  let mx = 0;
  for (const v of I) if (v > mx) mx = v;
  const out = new Float64Array(I.length);
  if (mx <= 0) return out;
  for (let o = 0; o < I.length; o++) {
    const v = I[o]! / mx;
    out[o] = log ? borne((Math.log10(Math.max(v, 1e-30)) + DECADES) / DECADES, 0.0, 1.0) : Math.sqrt(borne(v, 0.0, 1.0));
  }
  return out;
}

export function sec_texte(x: number): string {
  if (x < 0.2) return `${nombre(1000.0 * x, x < 0.01 ? 1 : 0)} mas`;
  return `${nombre(x, x < 10 ? 2 : 1)}″`;
}

type Profils = [number[], Float64Array, number[]];

export class Seeing extends Animation {
  static override ID = 'seeing';
  static override ANIMEE = true;
  static override LECTURE_AU_DEPART = true;

  d!: Reglage;
  r0!: Reglage;
  lam!: Reglage;
  vent!: Reglage;
  c_etirer!: Coche;
  b_ecran!: Bouton;
  b_effacer!: Bouton;
  graine = 1;
  temps = 0.0;
  n = 0;
  private cumul: Float64Array | null = null;
  private cle_cumul = '';
  private silence = false;
  private caches = new Map<string, [string, unknown]>();
  private sim: [string, T.Simulation] | null = null;

  override construire(): void {
    this.d = this.curseur('d', 0.05, 8.2, 1.0, { dec: 2, unite: 'm', log: true });
    this.r0 = this.curseur('r0', 3.0, 40.0, 12.0, { dec: 1, unite: 'cm', log: true });
    this.lam = this.curseur('lambda', 0.4, 2.2, 0.5, { dec: 2, unite: 'µm', log: true });
    this.vent = this.curseur('vent', 0.0, 30.0, 10.0, { dec: 1, unite: 'm·s⁻¹' });
    this.c_etirer = this.coche('etirer', false);
    this.b_ecran = this.bouton('anim_seeing_nouvel_ecran', () => this.nouvel_ecran());
    this.b_effacer = this.bouton('anim_seeing_effacer', () => this.effacer());
    this.caches = new Map();
    this.sim = null;
    this.silence = false;
    this.etat_initial();
  }

  override etat_initial(): void {
    this.graine = 1;
    this.temps = 0.0;
    this.cumul = null;
    this.n = 0;
    this.cle_cumul = '';
  }

  // ------------------------------------------------------------ calculs (mis en cache)
  private cle_sim(): string {
    return JSON.stringify([this.d.value(), this.r0.value(), this.lam.value(), this.graine]);
  }

  private cle_optique(): string {
    return JSON.stringify([this.d.value(), this.r0.value(), this.lam.value()]);
  }

  simulation(): T.Simulation {
    const cle = this.cle_sim();
    if (!this.sim || this.sim[0] !== cle) this.sim = [cle, new T.Simulation(this.d.value(), this.r0.value() / 100.0, this.lam.value(), this.graine)];
    this.sim[1].vent = this.vent.value();
    return this.sim[1];
  }

  private memo<V>(nom: string, cle: string, calcul: () => V): V {
    const c = this.caches.get(nom);
    if (c && c[0] === cle) return c[1] as V;
    const v = calcul();
    this.caches.set(nom, [cle, v]);
    return v;
  }

  pose_courte(): Float64Array {
    const s = this.simulation();
    return this.memo('courte', `${this.cle_sim()}|${s.vent}|${this.temps}`, () => s.pose_courte(this.temps));
  }

  pose_longue(): Float64Array {
    const cle = `${this.cle_sim()}|${this.vent.value()}`;
    if (this.cle_cumul !== cle || this.cumul === null) {
      this.cle_cumul = cle;
      this.cumul = this.pose_courte().slice();
      this.n = 1;
    }
    return this.cumul;
  }

  theorie(): Profils {
    const s = this.simulation();
    return this.memo('theorie', this.cle_optique(), () => {
      const nb = Math.min(s.demi, 120);
      const k: number[] = [],
        airys: number[] = [];
      const th = new Float64Array(nb);
      const ld = ((s.lam * 1e-6) / s.d) * T.SEC_PAR_RAD;
      for (let i = 0; i < nb; i++) {
        const x = nb > 1 ? ((s.demi - 1.0) * i) / (nb - 1) : 0.0;
        k.push(x);
        const t = (x * s.pixel_sec) / ld;
        th[i] = T.pose_longue(t, s.d / s.r0l);
        airys.push(airy(Math.PI * t));
      }
      return [k, th, airys] as Profils;
    });
  }

  fwhm_theorie_sec(): number {
    const s = this.simulation();
    return this.memo('fwhm', this.cle_optique(), () => T.fwhm_pose_longue(s.d / s.r0l)) * ((s.lam * 1e-6) / s.d) * T.SEC_PAR_RAD;
  }

  // ------------------------------------------------------------ actions
  override avancer(dt: number): void {
    this.pose_longue();
    this.temps += dt * T.RALENTI;
    const I = this.pose_courte();
    const c = this.cumul!;
    for (let o = 0; o < c.length; o++) c[o]! += I[o]!;
    this.n += 1;
  }

  nouvel_ecran(): void {
    this.graine += 1;
    this.temps = 0.0;
    this.rafraichir();
  }

  effacer(): void {
    this.cumul = null;
    this.rafraichir();
  }

  override reglage_change(): void {
    if (!this.silence) super.reglage_change();
  }

  override reinitialiser(): void {
    this.silence = true;
    try {
      super.reinitialiser();
    } finally {
      this.silence = false;
    }
  }

  // ------------------------------------------------------------ valeurs
  override valeurs(): [string, string][] {
    const s = this.simulation();
    const r0l = s.r0l;
    const ld = ((s.lam * 1e-6) / s.d) * T.SEC_PAR_RAD;
    const lr = ((s.lam * 1e-6) / r0l) * T.SEC_PAR_RAD;
    const I = this.pose_courte();
    const L = this.pose_longue();
    const fm = T.fwhm_mesuree(L) * s.pixel_sec;
    const dr = s.d / r0l;
    let mx = 0;
    for (const v of I) if (v > mx) mx = v;
    return [
      [tr('anim_seeing_v_r0'), tr('anim_seeing_r0_a', { r: nombre(100.0 * r0l, 1), l: nombre(s.lam, 2) })],
      [tr('anim_seeing_v_regime'), tr('anim_seeing_regime_' + (dr < 1 ? 'diffraction' : 'turbulence'), { q: nombre(dr, dr < 10 ? 2 : 1) })],
      [tr('anim_seeing_v_diffraction'), tr('anim_seeing_ld', { a: sec_texte(ld), b: sec_texte(1.22 * ld) })],
      [tr('anim_seeing_v_seeing'), tr('anim_seeing_lr', { a: sec_texte(lr), b: sec_texte(T.FWHM_SEEING * lr) })],
      [tr('anim_seeing_v_fwhm_theorie'), sec_texte(this.fwhm_theorie_sec())],
      [tr('anim_seeing_v_fwhm_mesuree'), tr(this.n > 1 ? 'anim_seeing_mesure' : 'anim_seeing_mesure_un', { f: fm > 0 ? sec_texte(fm) : '—', n: this.n })],
      [tr('anim_seeing_v_strehl'), nombre(mx, 3)],
      [tr('anim_seeing_v_tavelures'), dr > 1 ? nombre(dr * dr, 0) : tr('anim_seeing_une_tache')],
      [tr('anim_seeing_v_tau0'), s.vent > 0 ? `${nombre(T.tau0_ms(r0l, s.vent), 1)} ms` : '—'],
      [tr('anim_seeing_v_temps'), `${nombre(1000.0 * this.temps, 1)} ms`],
      [tr('anim_seeing_v_echantillon'), tr('anim_seeing_echantillon_' + (T.champ_tronque(r0l, s.dx) ? 'tronque' : 'ok'), { dx: nombre(100.0 * s.dx, 2), m: s.m })],
    ];
  }

  // ------------------------------------------------------------ dessin
  override dessiner(p: Peintre, rect: Rect): void {
    const z = dessin.zones(rect, 4, 0.8);
    const s = this.simulation();
    this.panneau_phase(p, dessin.cadre(p, z[0]!, tr('anim_seeing_t_phase')), s);
    this.panneau_image(p, dessin.cadre(p, z[1]!, tr('anim_seeing_t_courte')), this.pose_courte(), s);
    this.panneau_image(p, dessin.cadre(p, z[2]!, tr(this.n > 1 ? 'anim_seeing_t_longue' : 'anim_seeing_t_longue_un', { n: this.n })), this.pose_longue(), s);
    this.panneau_profils(p, dessin.cadre(p, z[3]!, tr('anim_seeing_t_profils')), s);
  }

  private static carre(r: Rect, marge_g = 40.0, marge_b = 30.0): Rect {
    const cote = Math.max(10.0, Math.min(r.w - marge_g - 6.0, r.h - marge_b - 4.0));
    const x = r.x + marge_g + (r.w - marge_g - 6.0 - cote) / 2.0;
    return new Rect(x - marge_g, r.y, cote + marge_g + 6.0, cote + marge_b + 4.0);
  }

  private image(p: Peintre, ax: Axes, t: Toile | null, lisse = false): void {
    if (!t) return;
    const ctx = p.ctx as CanvasRenderingContext2D;
    const avant = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = lisse;
    p.drawImage(ax.r.x, ax.r.y, t, ax.r.w, ax.r.h);
    ctx.imageSmoothingEnabled = avant;
  }

  private panneau_phase(p: Peintre, r: Rect, s: T.Simulation): void {
    if (r.w < 60 || r.h < 60) return;
    const demi = (s.m * s.dx) / 2.0;
    const ax = new Axes(Seeing.carre(r), -demi, demi, -demi, demi, false, false, [40, 2, 6, 30]).avec(p);
    const fmt = (v: number): string => nombre(v, demi < 1 ? 2 : 1);
    ax.fond(p, { titre_x: tr('anim_seeing_axe_m'), grille: false, fmt_x: fmt, fmt_y: fmt, n_x: 4, n_y: 4 });
    const phi = s.phase(this.temps);
    let n = 0,
      s1 = 0,
      s2 = 0;
    for (let o = 0; o < phi.length; o++)
      if (s.t[o]! > 0.5) {
        n++;
        s1 += phi[o]!;
        s2 += phi[o]! * phi[o]!;
      }
    const moy = n ? s1 / n : 0;
    const ect = n ? Math.sqrt(Math.max(0, s2 / n - moy * moy)) : 0;
    p.save();
    this.image(p, ax, toile_rgb(s.m, (k) => couleur_phase(s.t[k]!, phi[k]! - moy, 2.0 * ect)));
    if (s.r0l < 1.8 * demi) {
      const y = -0.9 * demi,
        x0 = -0.92 * demi;
      p.setPen(dessin.stylo('texte', 2.5));
      p.drawLineP(ax.pt(x0, y), ax.pt(x0 + s.r0l, y));
      dessin.texte(p, ax.px(x0 + s.r0l / 2.0), ax.py(y) - 9, 'r₀', 'texte', { fond: true });
    }
    p.restore();
  }

  private panneau_image(p: Peintre, r: Rect, I: Float64Array, s: T.Simulation): void {
    if (r.w < 60 || r.h < 60) return;
    const demi = s.demi * s.pixel_sec;
    const ax = new Axes(Seeing.carre(r), -demi, demi, -demi, demi, false, false, [40, 2, 6, 30]).avec(p);
    const fmt = (v: number): string => nombre(v, demi < 1 ? 2 : 1);
    ax.fond(p, { titre_x: tr('anim_seeing_axe_sec'), grille: false, fmt_x: fmt, fmt_y: fmt, n_x: 4, n_y: 4 });
    const e = eclat(I, this.c_etirer.isChecked());
    p.save();
    this.image(p, ax, toile_rgb(2 * s.demi, (k) => couleur_tache(e[k]!)), true);
    const ray = 1.22 * ((s.lam * 1e-6) / s.d) * T.SEC_PAR_RAD;
    if (ray < demi) {
      p.setPen(dessin.stylo('accent3', 1.2, 0.8, true));
      p.setBrush(null);
      const rp = ax.px(ray) - ax.px(0.0);
      p.drawEllipse(ax.px(0.0), ax.py(0.0), rp, rp);
    }
    p.restore();
  }

  private panneau_profils(p: Peintre, r: Rect, s: T.Simulation): void {
    if (r.w < 60 || r.h < 60) return;
    const pix = s.pixel_sec;
    const xmax = s.demi * pix;
    const ax = new Axes(r, 0.0, xmax, 0.0, 1.08, false, false, [46, 6, 10, 30]).avec(p);
    const fmt = (v: number): string => nombre(v, xmax < 1 ? 2 : 1);
    ax.fond(p, { titre_x: tr('anim_seeing_axe_rayon'), titre_y: tr('anim_seeing_axe_intensite'), fmt_x: fmt });
    ax.horizontale(0.5, 'grille', 1.0);
    const [k, th, airys] = this.theorie();
    ax.courbe(k.map((x, i) => [x * pix, airys[i]!] as [number, number]), 'doux', 1.4, 0.9);
    if (th[0]! > 0) ax.courbe(k.map((x, i) => [x * pix, th[i]! / th[0]!] as [number, number]), 'accent2', 1.6, 0.95, true);
    const m = T.profil_moyen(this.pose_longue());
    if (m.length && m[0]![1] > 0) {
      let mx = 0;
      for (const [, v] of m) if (v > mx) mx = v;
      ax.courbe(m.map(([x, v]) => [x * pix, v / mx] as [number, number]), 'accent1', 2.2);
    }
    ax.verticale(0.5 * this.fwhm_theorie_sec(), 'accent2', 1.0);
    const xl = ax.r.left + 0.66 * ax.r.w;
    dessin.texte(p, xl, ax.r.top + 12, tr('anim_seeing_legende_mesure'), 'accent1', { fond: true });
    dessin.texte(p, xl, ax.r.top + 30, tr('anim_seeing_legende_theorie'), 'accent2', { fond: true });
    dessin.texte(p, xl, ax.r.top + 48, tr('anim_seeing_legende_airy'), 'doux', { fond: true });
  }
}
