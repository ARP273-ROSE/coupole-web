/**
 * Optique adaptative et étoile laser : front d'onde de l'étoile guide et taches du Shack-Hartmann, miroir déformable à
 * n × n actionneurs, front d'onde corrigé ; image d'une étoile sans et avec optique adaptative (Strehl) ; bilan d'erreur
 * classique comparé à la simulation, Strehl selon λ ; étoile naturelle à θ ou étoile laser sodium (cône, tip-tilt).
 * Jumeau de `animations/optique_adaptative.py` de Coupole (calculs : `calc/optique_adaptative.ts`).
 */
import * as O from '../../calc/optique_adaptative';
import * as T from '../../calc/turbulence';
import { tr } from '../../i18n/i18n';
import * as dessin from '../../noyau/dessin';
import { Axes } from '../../noyau/graphe';
import { type Peintre, Rect } from '../../noyau/peintre';
import { Animation, type Bouton, type Choix, type Coche, nombre, type Reglage } from '../base';
import { couleur_tache, type Toile, toile_rgb } from './jwst';
import { couleur_phase, eclat, sec_texte } from './seeing';

export const LAMS: number[] = Array.from({ length: 81 }, (_, k) => 0.5 + 0.025 * k);
const Z_HAUT = 100_000.0;

/** Strehl exp(−σ²) écrit, signalé comme approximation au-delà de σ² = 1 rad² (domaine de Maréchal étendu). */
export function marechal(strehl: number, variance: number): string {
  return variance > 1.0 ? tr('anim_adaptiveoptics_hors_marechal', { e: nombre(strehl, 3) }) : nombre(strehl, 3);
}

export function grille(rect: Rect): Rect[] {
  const w = rect.w,
    h = rect.h;
  const cols = w >= 1.25 * h ? 4 : 2;
  const lignes = 8 / cols;
  const lw = w / cols,
    lh = h / lignes;
  return Array.from({ length: 8 }, (_, i) => new Rect(rect.x + (i % cols) * lw, rect.y + Math.floor(i / cols) * lh, lw, lh));
}

export function y_altitude(z: number): number {
  return Math.sqrt(Math.max(0.0, z) / Z_HAUT);
}

type Cle = [number, number, number, number, number, number, number, number, string, boolean, number];

export class OptiqueAdaptative extends Animation {
  static override ID = 'adaptiveoptics';
  static override ANIMEE = true;
  static override LECTURE_AU_DEPART = true;

  d!: Reglage;
  r0!: Reglage;
  lam!: Reglage;
  n_act!: Reglage;
  freq!: Reglage;
  vent!: Reglage;
  theta!: Reglage;
  h!: Reglage;
  guide!: Choix;
  c_tt!: Coche;
  c_etirer!: Coche;
  b_ecran!: Bouton;
  graine = 1;
  temps = 0.0;
  private silence = false;
  private caches = new Map<string, [string, unknown]>();

  override construire(): void {
    this.d = this.curseur('d', 0.5, 8.2, 8.2, { dec: 2, unite: 'm', log: true });
    this.r0 = this.curseur('r0', 3.0, 40.0, 12.0, { dec: 1, unite: 'cm', log: true });
    this.lam = this.curseur('lambda', 0.5, 2.2, 2.2, { dec: 2, unite: 'µm', log: true });
    this.n_act = this.curseur('actionneurs', 2.0, O.N_ACT_MAX, 20.0, { dec: 0 });
    this.freq = this.curseur('frequence', 50.0, 3000.0, 1000.0, { dec: 0, unite: 'Hz', log: true });
    this.vent = this.curseur('vent', 0.0, 30.0, 10.0, { dec: 1, unite: 'm·s⁻¹' });
    this.theta = this.curseur('theta', 0.0, 60.0, 0.0, { dec: 1, unite: '″' });
    this.h = this.curseur('h', 0.5, 15.0, 3.0, { dec: 1, unite: 'km' });
    this.guide = this.choix('guide', O.GUIDES.map((k) => ['anim_adaptiveoptics_g_' + k, k] as [string, string]), 'naturelle');
    this.c_tt = this.coche('tiptilt', true);
    this.c_etirer = this.coche('etirer', false);
    this.b_ecran = this.bouton('anim_adaptiveoptics_nouvel_ecran', () => this.nouvel_ecran());
    this.caches = new Map();
    this.silence = false;
    this.guide.currentIndexChanged.connect(() => this.utiles());
    this.utiles();
    this.etat_initial();
  }

  private utiles(): void {
    this.c_tt.setVisible(this.guide.currentData() === 'laser');
  }

  override etat_initial(): void {
    this.graine = 1;
    this.temps = 0.0;
  }

  // ------------------------------------------------------------ calculs (mis en cache)
  private cle_sys(): Cle {
    return [this.d.value(), this.r0.value(), this.lam.value(), Math.round(this.n_act.value()), this.freq.value(), this.vent.value(), this.theta.value(), this.h.value(), String(this.guide.currentData()), this.c_tt.isChecked(), this.graine];
  }

  systeme(): O.Systeme {
    const cle = this.cle_sys();
    const k = JSON.stringify(cle);
    const c = this.caches.get('sys');
    if (c && c[0] === k) return c[1] as O.Systeme;
    const [d, r0, lam, n, f, v, th, h, g, tt, gr] = cle;
    const s = new O.Systeme(d, r0 / 100.0, lam, n, f, v, th, 1000.0 * h, g as O.Guide, tt, gr);
    this.caches = new Map([['sys', [k, s]]]);
    return s;
  }

  private memo<V>(nom: string, cle: string, calcul: () => V): V {
    const c = this.caches.get(nom);
    if (c && c[0] === cle) return c[1] as V;
    const v = calcul();
    this.caches.set(nom, [cle, v]);
    return v;
  }

  // ------------------------------------------------------------ actions
  override avancer(dt: number): void {
    this.temps += dt * T.RALENTI;
  }

  nouvel_ecran(): void {
    this.graine += 1;
    this.temps = 0.0;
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
    this.utiles();
  }

  // ------------------------------------------------------------ valeurs
  override valeurs(): [string, string][] {
    const s = this.systeme();
    const t = this.temps;
    const mo = s.modele();
    const ld = ((s.lam * 1e-6) / s.d) * T.SEC_PAR_RAD;
    const seeing = ((T.FWHM_SEEING * s.lam * 1e-6) / s.r0l) * T.SEC_PAR_RAD;
    const I0 = s.image_sans(t),
      I1 = s.image_avec(t);
    const v0 = O.variance(s.phase(t), s.t),
      v1 = O.variance(s.residu(t), s.t);
    const nm = (Math.sqrt(v1) * s.lam * 1000.0) / (2.0 * Math.PI);
    let guide: string;
    if (s.guide === 'laser')
      guide = tr('anim_adaptiveoptics_guide_laser_' + (s.tt_naturel ? 'tt' : 'sans_tt'), {
        a: s.d < 1 ? nombre(100.0 * s.alpha * s.d, 0) : nombre(s.alpha * s.d, 2),
        u: s.d < 1 ? 'cm' : 'm',
        t: nombre(s.theta_sec, 1),
      });
    else guide = tr('anim_adaptiveoptics_guide_naturelle', { t: nombre(s.theta_sec, 1) });
    const bilan =
      mo.aniso === null
        ? tr('anim_adaptiveoptics_bilan_laser', { f: nombre(mo.fitting, 3), r: nombre(mo.temporel, 3), s: nombre(mo.total, 3), e: marechal(mo.strehl, mo.total) })
        : tr('anim_adaptiveoptics_bilan', { f: nombre(mo.fitting, 3), r: nombre(mo.temporel, 3), a: nombre(mo.aniso, 3), s: nombre(mo.total, 3), e: marechal(mo.strehl, mo.total) });
    let m0 = 0,
      m1 = 0;
    for (const v of I0) if (v > m0) m0 = v;
    for (const v of I1) if (v > m1) m1 = v;
    return [
      [tr('anim_adaptiveoptics_v_r0'), tr('anim_adaptiveoptics_r0_a', { r: nombre(100.0 * s.r0l, 1), s: sec_texte(seeing), l: sec_texte(ld) })],
      [tr('anim_adaptiveoptics_v_actionneurs'), tr('anim_adaptiveoptics_actionneurs_n', { n: s.n_act, k: nombre(s.actionneurs(), 0), d: nombre(100.0 * s.pas_act, 1), q: nombre(s.pas_act / s.r0l, 2) })],
      [tr('anim_adaptiveoptics_v_boucle'), tr('anim_adaptiveoptics_boucle_t', { f: nombre(s.f_boucle, 0), r: nombre(1000.0 * s.retard, 2), t: s.vent > 0 ? nombre(mo.tau0_ms, 1) : '∞' })],
      [tr('anim_adaptiveoptics_v_guide'), guide],
      [tr('anim_adaptiveoptics_v_theta0'), tr('anim_adaptiveoptics_theta0_t', { t: nombre(mo.theta0_sec, 1), h: nombre(s.h / 1000.0, 1), p: nombre(100.0 * s.recouvrement(), 0) })],
      [tr('anim_adaptiveoptics_v_bilan'), bilan],
      [tr('anim_adaptiveoptics_v_residu'), tr('anim_adaptiveoptics_residu_t', { n: nombre(nm, 0), v: nombre(v1, 3), w: nombre(v0, 1) })],
      [tr('anim_adaptiveoptics_v_strehl'), tr('anim_adaptiveoptics_strehl_t', { a: nombre(m0, 3), b: nombre(m1, 3), m: marechal(Math.exp(-v1), v1), c: sec_texte(s.decalage_sec(I1)) })],
      [tr('anim_adaptiveoptics_v_hypotheses'), tr('anim_adaptiveoptics_hypotheses_t')],
      [tr('anim_adaptiveoptics_v_echantillon'), tr('anim_adaptiveoptics_echantillon_t', { dx: nombre(100.0 * s.dx, 2), m: s.m, t: nombre(1000.0 * t, 1) })],
    ];
  }

  // ------------------------------------------------------------ dessin
  override dessiner(p: Peintre, rect: Rect): void {
    const z = grille(rect);
    const s = this.systeme();
    const t = this.temps;
    const phi = s.phase(t);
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
    const sature = n ? 2.0 * Math.sqrt(Math.max(0, s2 / n - moy * moy)) : 1.0;
    this.panneau_sh(p, dessin.cadre(p, z[0]!, tr('anim_adaptiveoptics_t_sh')), s, sature);
    this.panneau_carte(p, dessin.cadre(p, z[1]!, tr('anim_adaptiveoptics_t_miroir', { n: s.n_act })), s, 'miroir', () => s.correction(t), sature, true);
    this.panneau_carte(p, dessin.cadre(p, z[2]!, tr('anim_adaptiveoptics_t_corrige')), s, 'corrige', () => s.residu(t), sature);
    this.panneau_geometrie(p, dessin.cadre(p, z[3]!, tr('anim_adaptiveoptics_t_geometrie')), s);
    const log = this.c_etirer.isChecked();
    const I0 = s.image_sans(t),
      I1 = s.image_avec(t);
    let m0 = 0,
      m1 = 0;
    for (const v of I0) if (v > m0) m0 = v;
    for (const v of I1) if (v > m1) m1 = v;
    this.panneau_image(p, dessin.cadre(p, z[4]!, tr('anim_adaptiveoptics_t_sans', { s: nombre(m0, 3) })), s, 'sans', I0, log);
    this.panneau_image(p, dessin.cadre(p, z[5]!, tr('anim_adaptiveoptics_t_avec', { s: nombre(m1, 3) })), s, 'avec', I1, log);
    this.panneau_bilan(p, dessin.cadre(p, z[6]!, tr('anim_adaptiveoptics_t_bilan')), s);
    this.panneau_lambda(p, dessin.cadre(p, z[7]!, tr('anim_adaptiveoptics_t_lambda')), s, m1);
  }

  private static carre(r: Rect, marge_g = 40.0, marge_b = 30.0): Rect {
    const cote = Math.max(10.0, Math.min(r.w - marge_g - 6.0, r.h - marge_b - 4.0));
    const x = r.x + marge_g + (r.w - marge_g - 6.0 - cote) / 2.0;
    return new Rect(x - marge_g, r.y, cote + marge_g + 6.0, cote + marge_b + 4.0);
  }

  private dessiner_toile(p: Peintre, ax: Axes, t: Toile | null, lisse = false): void {
    if (!t) return;
    const ctx = p.ctx as CanvasRenderingContext2D;
    const avant = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = lisse;
    p.drawImage(ax.r.x, ax.r.y, t, ax.r.w, ax.r.h);
    ctx.imageSmoothingEnabled = avant;
  }

  private axes_pupille(p: Peintre, r: Rect, s: O.Systeme): Axes {
    const demi = (s.m * s.dx) / 2.0;
    const ax = new Axes(OptiqueAdaptative.carre(r), -demi, demi, -demi, demi, false, false, [40, 2, 6, 30]).avec(p);
    const fmt = (v: number): string => nombre(v, demi < 1 ? 2 : 1);
    ax.fond(p, { titre_x: tr('anim_adaptiveoptics_axe_m'), grille: false, fmt_x: fmt, fmt_y: fmt, n_x: 4, n_y: 4 });
    return ax;
  }

  private toile_phase(nom: string, s: O.Systeme, w: () => Float64Array, sature: number): Toile | null {
    const cle = `${JSON.stringify(this.cle_sys())}|${this.temps}|${nom}`;
    return this.memo('img_' + nom, cle, () => {
      const v = w();
      return toile_rgb(s.m, (k) => couleur_phase(s.t[k]!, v[k]!, sature));
    });
  }

  private panneau_sh(p: Peintre, r: Rect, s: O.Systeme, sature: number): void {
    if (r.w < 60 || r.h < 60) return;
    const ax = this.axes_pupille(p, r, s);
    const mes = s.mesure(this.temps);
    let n = 0,
      s1 = 0;
    for (let o = 0; o < mes.length; o++)
      if (s.t[o]! > 0.5) {
        n++;
        s1 += mes[o]!;
      }
    const moy = n ? s1 / n : 0;
    const img = this.toile_phase('mesure', s, () => mes.map((v) => v - moy), sature);
    p.save();
    this.dessiner_toile(p, ax, img);
    const pentes = s.pentes(this.temps);
    const pas = s.pas_act;
    const cote = ax.px(pas) - ax.px(0.0);
    if (pentes.length && cote >= 3.0) {
      let mx = 0,
        my = 0;
      for (const q of pentes) {
        mx += q[2];
        my += q[3];
      }
      mx /= pentes.length;
      my /= pentes.length;
      let e2 = 0;
      for (const q of pentes) e2 += (q[2] - mx) ** 2 + (q[3] - my) ** 2;
      const e = Math.sqrt(e2 / pentes.length) || 1.0;
      const k = (0.22 * pas) / e;
      p.setPen(dessin.stylo('grille', 0.8, 0.55));
      p.setBrush(null);
      for (const [cx, cy] of pentes) p.drawRect(new Rect(ax.px(cx - pas / 2.0), ax.py(cy + pas / 2.0), cote, cote));
      const rayon = Math.max(1.0, Math.min(2.5, 0.12 * cote));
      p.setPen(null);
      p.setBrush(dessin.c('texte'));
      for (const [cx, cy, gx, gy] of pentes) p.drawEllipse(ax.px(cx + k * (gx - mx)), ax.py(cy + k * (gy - my)), rayon, rayon);
    }
    p.restore();
  }

  private panneau_carte(p: Peintre, r: Rect, s: O.Systeme, nom: string, w: () => Float64Array, sature: number, actionneurs = false): void {
    if (r.w < 60 || r.h < 60) return;
    const ax = this.axes_pupille(p, r, s);
    const img = this.toile_phase(nom, s, w, sature);
    p.save();
    this.dessiner_toile(p, ax, img);
    const pas = s.pas_act;
    if (actionneurs && ax.px(pas) - ax.px(0.0) >= 4.0) {
      const n = s.n_act;
      p.setPen(null);
      p.setBrush(dessin.c('texte', 0.7));
      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= n; j++) {
          const x = -s.d / 2.0 + j * pas,
            y = -s.d / 2.0 + i * pas;
          if (Math.hypot(x, y) <= s.d / 2.0 + 0.5 * pas) p.drawEllipse(ax.px(x), ax.py(y), 1.3, 1.3);
        }
    }
    p.restore();
  }

  private panneau_image(p: Peintre, r: Rect, s: O.Systeme, nom: string, I: Float64Array, log: boolean): void {
    if (r.w < 60 || r.h < 60) return;
    const demi = s.demi * s.pixel_sec;
    const ax = new Axes(OptiqueAdaptative.carre(r), -demi, demi, -demi, demi, false, false, [40, 2, 6, 30]).avec(p);
    const fmt = (v: number): string => nombre(v, demi < 1 ? 2 : 1);
    ax.fond(p, { titre_x: tr('anim_adaptiveoptics_axe_sec'), grille: false, fmt_x: fmt, fmt_y: fmt, n_x: 4, n_y: 4 });
    const img = this.memo('img_' + nom, `${JSON.stringify(this.cle_sys())}|${this.temps}|${log}`, () => {
      const e = eclat(I, log);
      return toile_rgb(2 * s.demi, (k) => couleur_tache(e[k]!));
    });
    p.save();
    this.dessiner_toile(p, ax, img, true);
    const ray = 1.22 * ((s.lam * 1e-6) / s.d) * T.SEC_PAR_RAD;
    if (ray < demi) {
      p.setPen(dessin.stylo('accent3', 1.2, 0.8, true));
      p.setBrush(null);
      const rp = ax.px(ray) - ax.px(0.0);
      p.drawEllipse(ax.px(0.0), ax.py(0.0), rp, rp);
    }
    p.restore();
  }

  private panneau_geometrie(p: Peintre, r: Rect, s: O.Systeme): void {
    if (r.w < 60 || r.h < 60) return;
    const ax = new Axes(r, -1.0, 1.0, -0.06, 1.04, false, false, [8, 8, 8, 8]).avec(p);
    p.save();
    p.setClipRect(ax.r);
    const demi = 0.16;
    const e = demi / (s.d / 2.0);
    const yh = y_altitude(s.h);
    const yna = y_altitude(O.H_SODIUM);
    p.fillRect(new Rect(ax.px(-1.0), ax.py(y_altitude(95_000.0)), ax.px(1.0) - ax.px(-1.0), ax.py(y_altitude(85_000.0)) - ax.py(y_altitude(95_000.0))), dessin.c('accent2', 0.18));
    p.fillRect(new Rect(ax.px(-1.0), ax.py(yh + 0.025), ax.px(1.0) - ax.px(-1.0), ax.py(yh - 0.025) - ax.py(yh + 0.025)), dessin.c('accent3', 0.22));
    dessin.texte(p, ax.px(-0.97), ax.py(yna) - 10, tr('anim_adaptiveoptics_geo_sodium'), 'accent2', { centre: false });
    dessin.texte(p, ax.px(-0.97), ax.py(yh) - 12, tr('anim_adaptiveoptics_geo_couche', { h: nombre(s.h / 1000.0, 1) }), 'accent3', { centre: false });
    p.setPen(dessin.stylo('accent1', 1.6));
    for (const x of [-demi, demi]) p.drawLineP(ax.pt(x, 0.0), ax.pt(x, 1.04));
    const th = s.theta_sec / T.SEC_PAR_RAD;
    const zs = Array.from({ length: 25 }, (_, k) => Z_HAUT * (k / 24.0) ** 2);
    const faisceau = (cle: string, pointille = false): void => {
      p.setPen(dessin.stylo(cle, 1.4, 0.95, pointille));
      for (const x0 of [-demi, demi]) {
        const pts = zs.map((z) => ax.pt(x0 + th * z * e, y_altitude(z)));
        for (let i = 0; i + 1 < pts.length; i++) p.drawLineP(pts[i]!, pts[i + 1]!);
      }
    };
    let empreinte: [number, number];
    if (s.guide === 'laser') {
      p.setPen(dessin.stylo('accent2', 1.6));
      for (const x of [-demi, demi]) p.drawLineP(ax.pt(x, 0.0), ax.pt(0.0, yna));
      p.setPen(dessin.stylo('accent2', 2.2, 0.6));
      p.drawLineP(ax.pt(0.0, 0.0), ax.pt(0.0, yna));
      dessin.disque(p, ax.px(0.0), ax.py(yna), 4.0, 'accent2');
      if (s.tt_naturel) faisceau('doux', true);
      empreinte = [-s.alpha * demi, s.alpha * demi];
    } else {
      faisceau('accent2');
      empreinte = [-demi + th * s.h * e, demi + th * s.h * e];
    }
    p.setPen(dessin.stylo('accent1', 4.0, 0.9));
    p.drawLineP(ax.pt(-demi, yh + 0.012), ax.pt(demi, yh + 0.012));
    p.setPen(dessin.stylo('accent2', 4.0, 0.9));
    p.drawLineP(ax.pt(empreinte[0], yh - 0.012), ax.pt(empreinte[1], yh - 0.012));
    p.setPen(dessin.stylo('texte', 3.0));
    p.drawLineP(ax.pt(-demi, 0.0), ax.pt(demi, 0.0));
    dessin.texte(p, ax.px(0.0), ax.py(0.0) + 10, tr('anim_adaptiveoptics_geo_telescope'), 'texte');
    p.restore();
    const xl = ax.px(0.62);
    dessin.texte(p, xl, ax.py(0.42), tr('anim_adaptiveoptics_geo_cible'), 'accent1', { fond: true });
    dessin.texte(p, xl, ax.py(0.42) + 18, tr('anim_adaptiveoptics_geo_' + s.guide), 'accent2', { fond: true });
  }

  private panneau_bilan(p: Peintre, r: Rect, s: O.Systeme): void {
    if (r.w < 60 || r.h < 60) return;
    const mo = s.modele();
    const v1 = O.variance(s.residu(this.temps), s.t);
    const barres: [string, number | null, string][] = [
      ['fitting', mo.fitting, 'accent1'],
      ['temporel', mo.temporel, 'accent1'],
      ['aniso', mo.aniso, 'accent1'],
      ['total', mo.total, 'accent2'],
      ['simule', v1, 'accent3'],
    ];
    let mx = 0.05;
    for (const [, v] of barres) if (v !== null && v > mx) mx = v;
    const haut = mx * 1.25;
    const ax = new Axes(r, 0.0, 5.0, 0.0, haut, false, false, [46, 6, 10, 30]).avec(p);
    ax.fond(p, { titre_y: tr('anim_adaptiveoptics_axe_rad2'), fmt_x: () => '', n_x: 5 });
    barres.forEach(([k, v, cle], i) => {
      dessin.texte(p, ax.px(i + 0.5), ax.r.bottom + 11, tr('anim_adaptiveoptics_barre_' + k), 'doux');
      if (v === null) {
        dessin.texte(p, ax.px(i + 0.5), ax.py(0.0) - 10, '—', 'doux');
        return;
      }
      const x0 = ax.px(i + 0.2),
        x1 = ax.px(i + 0.8);
      const hv = Math.min(v, haut);
      p.fillRect(new Rect(x0, ax.py(hv), x1 - x0, ax.py(0.0) - ax.py(hv)), dessin.c(cle, 0.75));
      dessin.texte(p, ax.px(i + 0.5), ax.py(hv) - 8, nombre(v, v < 10 ? 3 : 1), 'texte', { fond: true });
    });
  }

  private panneau_lambda(p: Peintre, r: Rect, s: O.Systeme, strehl_simule: number): void {
    if (r.w < 60 || r.h < 60) return;
    const mo = s.modele();
    const ax = new Axes(r, LAMS[0]!, LAMS[LAMS.length - 1]!, 0.0, 1.05, false, false, [46, 6, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_adaptiveoptics_axe_lambda'), titre_y: tr('anim_adaptiveoptics_axe_strehl'), fmt_x: (v) => nombre(v, 1) });
    const sl = O.strehl_lambda(mo.total, s.lam, LAMS);
    ax.courbe(LAMS.map((x, i) => [x, sl[i]!] as [number, number]), 'accent2', 2.0);
    for (const [lb, x] of [['J', 1.25], ['H', 1.65], ['K', 2.2]] as [string, number][]) {
      ax.verticale(x, 'grille', 0.8);
      dessin.texte(p, ax.px(x), ax.r.top + 10, lb, 'doux');
    }
    ax.verticale(s.lam, 'accent3', 1.2);
    dessin.disque(p, ax.px(s.lam), ax.py(mo.strehl), 4.0, 'accent2');
    dessin.disque(p, ax.px(s.lam), ax.py(Math.min(1.05, strehl_simule)), 4.0, 'accent3');
    const xl = ax.r.left + 8;
    dessin.texte(p, xl, ax.r.top + 26, tr('anim_adaptiveoptics_legende_modele'), 'accent2', { centre: false, fond: true });
    dessin.texte(p, xl, ax.r.top + 44, tr('anim_adaptiveoptics_legende_simule'), 'accent3', { centre: false, fond: true });
  }
}
