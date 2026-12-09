/**
 * Microlentille gravitationnelle.  Une étoile « lentille » passe devant une étoile plus lointaine : sur le ciel (en
 * rayons d'Einstein θ_E), la source traverse l'anneau d'Einstein et se dédouble en deux images ; leur éclat total suit
 * l'amplification de Paczyński A(u), d'où la courbe de lumière symétrique, réglée par u₀ et t_E.  Une planète de
 * l'étoile lentille ajoute des caustiques et un pic secondaire (lentille double, source de taille finie).  Jumeau de
 * `animations/microlentille.py` de Coupole (calculs : `calc/microlentille.ts`).
 */
import * as M from '../../calc/microlentille';
import { tr } from '../../i18n/i18n';
import * as dessin from '../../noyau/dessin';
import { Axes } from '../../noyau/graphe';
import { Couleur, type Peintre, Pt, type Rect } from '../../noyau/peintre';
import { Animation, type Choix, type Coche, nombre, type Reglage } from '../base';
import { axes_egales } from './foyers';

const DUREE_PASSAGE = 12.0;
const DEMI_CIEL = 2.2;
const EXPOSANTS: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };

export function exposant(n: number): string {
  return String(n).split('').map((c) => EXPOSANTS[c] ?? c).join('');
}

/** « 7,6 × 10⁻⁵ ». */
export function sci(x: number, dec = 1): string {
  if (x <= 0.0 || !Number.isFinite(x)) return nombre(x, dec);
  let n = Math.floor(Math.log10(x));
  let m = x / 10 ** n;
  if (Number(m.toFixed(dec)) >= 10.0) {
    n += 1;
    m /= 10.0;
  }
  return `${nombre(m, dec)} × 10${exposant(n)}`;
}

export class Microlentille extends Animation {
  static override ID = 'microlensing';
  static override LECTURE_AU_DEPART = true;

  evenement!: Choix;
  u0!: Reglage;
  te!: Reglage;
  masse!: Reglage;
  dl!: Reglage;
  ds!: Reglage;
  rho!: Reglage;
  c_planete!: Coche;
  logq!: Reglage;
  s!: Reglage;
  alpha!: Reglage;
  tau: number | null = null;
  private evenement_applique: string | null = null;
  private cle_courbe = '';
  private courbe_: M.Courbe | null = null;

  override construire(): void {
    this.evenement = this.choix('evenement', [['anim_microlensing_e_libre', 'libre'], ['anim_microlensing_e_ogle390', 'ogle390']], 'libre');
    this.u0 = this.curseur('u0', 0.005, 1.5, 0.15, { dec: 3, log: true });
    this.te = this.curseur('te', 1.0, 200.0, 20.0, { dec: 2, unite: 'j', log: true });
    this.masse = this.curseur('masse', 0.01, 10.0, 0.3, { dec: 2, unite: 'M☉', log: true });
    this.dl = this.curseur('dl', 0.1, 12.0, 4.0, { dec: 2, unite: 'kpc' });
    this.ds = this.curseur('ds', 0.5, 20.0, 8.0, { dec: 2, unite: 'kpc' });
    this.rho = this.curseur('rho', 0.001, 0.05, 0.01, { dec: 4, log: true });
    this.c_planete = this.coche('planete', false);
    this.logq = this.curseur('logq', -5.0, -2.0, -3.0, { dec: 3 });
    this.s = this.curseur('s', 0.4, 2.5, 1.2, { dec: 3 });
    this.alpha = this.curseur('alpha', 0.0, 360.0, 60.0, { dec: 1, unite: '°' });
    this.evenement_applique = String(this.evenement.currentData());
    this.tau = null;
    this.reglages_utiles();
  }

  private reglages_utiles(): void {
    const on = this.c_planete.isChecked();
    for (const w of [this.logq, this.s, this.alpha]) w.setEnabled(on);
  }

  override reglage_change(): void {
    if (this.evenement) {
      const k = String(this.evenement.currentData());
      if (k !== this.evenement_applique) {
        this.evenement_applique = k;
        const e = M.EVENEMENTS[k];
        if (e) {
          this.u0.setValue(e.u0);
          this.te.setValue(e.te);
          this.masse.setValue(e.masse);
          this.dl.setValue(e.dl);
          this.ds.setValue(e.ds);
          this.rho.setValue(e.rho);
          this.logq.setValue(e.logq);
          this.s.setValue(e.s);
          this.alpha.setValue(e.alpha);
          this.c_planete.setChecked(e.planete);
        }
      }
    }
    if (this.alpha) this.reglages_utiles();
    super.reglage_change();
  }

  override etat_initial(): void {
    this.tau = null;
  }

  // ------------------------------------------------------------ calculs
  q(): number | null {
    return this.c_planete.isChecked() ? 10.0 ** this.logq.value() : null;
  }

  instant(): number {
    return this.tau === null ? -M.DEMI_FENETRE : this.tau;
  }

  override avancer(dt: number): void {
    const t = this.instant() + (dt * 2.0 * M.DEMI_FENETRE) / DUREE_PASSAGE;
    this.tau = t > M.DEMI_FENETRE ? -M.DEMI_FENETRE : t;
  }

  courbe(): M.Courbe {
    const args: [number, number, number | null, number, number] = [this.u0.value(), this.rho.value(), this.q(), this.s.value(), this.alpha.value()];
    const cle = args.join(',');
    if (cle !== this.cle_courbe || !this.courbe_) {
      this.cle_courbe = cle;
      this.courbe_ = M.courbe(...args);
    }
    return this.courbe_;
  }

  source(): M.Cx {
    return M.trajectoire(this.instant(), this.u0.value(), this.alpha.value());
  }

  a_maintenant(): number {
    return M.amplification_source(this.source(), this.rho.value(), this.q(), this.s.value(), this.courbe().caustique);
  }

  // ------------------------------------------------------------ valeurs
  override valeurs(): [string, string][] {
    const ev = String(this.evenement.currentData());
    const th = M.theta_e_mas(this.masse.value(), this.dl.value(), this.ds.value());
    const te = this.te.value();
    const u0 = this.u0.value();
    const tau = this.instant();
    const zeta = this.source();
    const uz = Math.hypot(zeta.re, zeta.im);
    const a = this.a_maintenant();
    let einstein: string, mu: string;
    if (th > 0.0) {
      einstein = tr('anim_microlensing_einstein', { t: nombre(th, 3), r: nombre(M.rayon_einstein_ua(th, this.dl.value()), 2) });
      mu = tr('anim_microlensing_mu', { m: nombre(M.mouvement_mas_an(th, te), 1) });
    } else {
      einstein = tr('anim_microlensing_devant');
      mu = '—';
    }
    const q = this.q();
    let images: string, planete: string, ecart: string;
    if (q === null) {
      const [tp, tm, ap, am] = M.images_ponctuelle(uz);
      images = tr('anim_microlensing_images', { p: nombre(tp, 3), m: nombre(-tm, 3), ap: nombre(ap, 2), am: nombre(am, 2), e: nombre((tp - tm) * th, 3) });
      planete = tr('anim_microlensing_sans_planete');
      ecart = '—';
    } else {
      const im = M.images_double(zeta, q, this.s.value());
      images = tr('anim_microlensing_images_double', { n: String(im.garde.filter(Boolean).length) });
      const mp = q * this.masse.value() * M.TERRES_PAR_SOLEIL;
      planete = tr('anim_microlensing_planete_val', {
        q: sci(q, 1), m: nombre(mp, mp < 100 ? 1 : 0), s: nombre(this.s.value(), 3),
        a: nombre(this.s.value() * M.rayon_einstein_ua(th, this.dl.value()), 2),
      });
      const [d, t_d] = M.ecart_planete(this.courbe());
      ecart = tr('anim_microlensing_ecart', { d: nombre(100.0 * d, 1), t: nombre(t_d * te, 2) });
    }
    const rho = this.rho.value();
    return [
      [tr('anim_microlensing_v_evenement'), tr('anim_microlensing_desc_' + ev)],
      [tr('anim_microlensing_v_einstein'), einstein],
      [tr('anim_microlensing_v_mu'), mu],
      [tr('anim_microlensing_v_amax'), tr('anim_microlensing_amax_' + ev, { a: nombre(M.amplification(u0), 2), u: nombre(u0, 3) })],
      [tr('anim_microlensing_v_instant'), tr('anim_microlensing_instant', { t: nombre(tau * te, 2), u: nombre(uz, 3), a: nombre(a, 3) })],
      [tr('anim_microlensing_v_images'), images],
      [tr('anim_microlensing_v_planete'), planete],
      [tr('anim_microlensing_v_ecart'), ecart],
      [tr('anim_microlensing_v_source'), tr('anim_microlensing_source', { r: nombre(rho, 4), x: nombre(rho * th * 1000.0, 2) })],
      [tr('anim_microlensing_v_roman'), tr('anim_microlensing_roman')],
      [tr('anim_microlensing_v_hypotheses'), tr('anim_microlensing_hypotheses')],
    ];
  }

  // ------------------------------------------------------------ dessin
  override dessiner(p: Peintre, rect: Rect): void {
    const z = dessin.zones_principale(rect, 2, 0.5);
    this.ciel(p, dessin.cadre(p, z[0]!, tr('anim_microlensing_t_ciel')));
    this.lumiere(p, dessin.cadre(p, z[1]!, tr('anim_microlensing_t_courbe')));
    if (this.q() === null) this.geometrie(p, dessin.cadre(p, z[2]!, tr('anim_microlensing_t_geometrie')));
    else this.zoom(p, dessin.cadre(p, z[2]!, tr('anim_microlensing_t_zoom')));
  }

  private ciel(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 80) return;
    const L = DEMI_CIEL;
    const ax = axes_egales(r, -L, L, -L, L, [8, 6, 8, 8]).avec(p);
    const q = this.q();
    const s = this.s.value();
    const zeta = this.source();
    const rho = this.rho.value();
    p.save();
    p.setClipRect(ax.r);
    const ech = ax.px(1.0) - ax.px(0.0);
    const cx = ax.px(0.0);
    const cy = ax.py(0.0);
    p.setPen(dessin.stylo('accent3', 1.3, 0.9, true));
    p.setBrush(null);
    p.drawEllipse(cx, cy, ech, ech);
    const a = (this.alpha.value() * Math.PI) / 180;
    const u0 = this.u0.value();
    const d0 = [-u0 * Math.sin(a), u0 * Math.cos(a)] as const;
    const e = [Math.cos(a), Math.sin(a)] as const;
    p.setPen(dessin.stylo('doux', 1.0, 0.8, true));
    p.drawLine(ax.px(d0[0] - 3 * e[0]), ax.py(d0[1] - 3 * e[1]), ax.px(d0[0] + 3 * e[0]), ax.py(d0[1] + 3 * e[1]));
    if (q !== null) {
      const [crit, caus] = M.critiques_caustiques(q, s);
      ax.points(crit.map((z) => [z.re, z.im] as [number, number]), 'doux', 1.0, 0.6);
      ax.points(caus.map((z) => [z.re, z.im] as [number, number]), 'accent1', 1.3, 0.9);
    }
    const images = M.images_source(zeta, rho, q, s);
    for (const cont of images) {
      const pts = cont.map((z) => new Pt(ax.px(z.re), ax.py(z.im)));
      if (q === null) {
        p.setPen(dessin.stylo('accent2', 1.6));
        p.setBrush(dessin.c('accent2', 0.55));
        p.drawPolygon(pts);
      } else {
        p.setPen(dessin.stylo('accent2', 2.2));
        p.drawPolyline(pts);
      }
    }
    p.restore();
    if (q === null) dessin.disque(p, cx, cy, 4.5, 'soleil');
    else {
      const [, , z1, z2] = M.lentilles(q, s);
      dessin.disque(p, ax.px(z1), ax.py(0.0), 4.5, 'soleil');
      dessin.disque(p, ax.px(z2), ax.py(0.0), 3.0, 'terre');
      dessin.etiquette(p, ax.px(z2), ax.py(0.0), tr('anim_microlensing_n_planete'), 'texte');
    }
    const rs = Math.max(2.0, rho * ech);
    p.setPen(dessin.stylo('texte', 1.2));
    p.setBrush(new Couleur(255, 255, 255, 60 / 255));
    p.drawEllipse(ax.px(zeta.re), ax.py(zeta.im), rs, rs);
    dessin.etiquette(p, ax.px(zeta.re), ax.py(zeta.im), tr('anim_microlensing_n_source'), 'texte');
    dessin.etiquette(p, cx, cy, tr('anim_microlensing_n_lentille'), 'texte');
    dessin.texte(p, cx, ax.py(1.0) - 8, tr('anim_microlensing_n_anneau'), 'accent3', { fond: true });
    dessin.texte(p, ax.r.left + 6, ax.r.bottom - 26, tr('anim_microlensing_legende_images'), 'accent2', { centre: false, fond: true });
    if (q !== null) dessin.texte(p, ax.r.left + 6, ax.r.bottom - 10, tr('anim_microlensing_legende_caustiques'), 'accent1', { centre: false, fond: true });
    else dessin.texte(p, ax.r.left + 6, ax.r.bottom - 10, tr('anim_microlensing_echelle_ciel'), 'doux', { centre: false, fond: true });
  }

  private lumiere(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 70) return;
    const c = this.courbe();
    const te = this.te.value();
    const amax = Math.max(Math.max(...c.a), this.q() === null ? M.amplification(this.u0.value()) : 1.0, 1.5);
    const y1 = Math.min(amax * 1.12, 60.0);
    const ax = new Axes(r, -M.DEMI_FENETRE * te, M.DEMI_FENETRE * te, 0.9, y1, false, false, [44, 8, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_microlensing_axe_t'), titre_y: tr('anim_microlensing_axe_a') });
    if (this.q() === null && this.evenement.currentData() === 'libre') {
      const taus = Array.from({ length: 161 }, (_, k) => -M.DEMI_FENETRE + (2 * M.DEMI_FENETRE * k) / 160);
      for (const u of M.COURS) ax.courbe(taus.map((t) => [t * te, M.amplification(Math.hypot(u, t))] as [number, number]), 'doux', 1.0, 0.7);
    }
    if (this.q() !== null) ax.courbe(c.tau.map((t, i) => [t * te, c.seul[i]!] as [number, number]), 'doux', 1.2, 1.0, true);
    ax.courbe(c.tau.map((t, i) => [t * te, Math.min(c.a[i]!, y1)] as [number, number]), 'accent1', 2.0);
    const t = this.instant() * te;
    ax.verticale(t, 'accent3', 1.0);
    dessin.disque(p, ax.px(t), ax.py(Math.min(this.a_maintenant(), y1)), 4.0, 'accent1');
    dessin.texte(p, ax.r.left + 8, ax.r.top + 12, tr('anim_microlensing_legende_courbe'), 'accent1', { centre: false, fond: true });
    if (this.q() === null && this.evenement.currentData() === 'libre') {
      dessin.texte(p, ax.r.left + 8, ax.r.top + 30, tr('anim_microlensing_legende_cours'), 'doux', { centre: false, fond: true });
    }
  }

  private geometrie(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 60) return;
    const dl = this.dl.value();
    const ds = this.ds.value();
    const ax = new Axes(r, -0.04 * Math.max(ds, dl), 1.08 * Math.max(ds, dl), -1.0, 1.0, false, false, [10, 8, 10, 24]).avec(p);
    const y0 = ax.py(0.0);
    p.setPen(dessin.stylo('doux', 1.0, 0.8, true));
    p.drawLine(ax.px(0.0), y0, ax.px(ds), y0);
    const b = 0.55;
    p.setPen(dessin.stylo('accent2', 1.4));
    for (const sg of [1.0, -1.0]) {
      p.drawLine(ax.px(ds), y0, ax.px(dl), ax.py(sg * b));
      p.drawLine(ax.px(dl), ax.py(sg * b), ax.px(0.0), y0);
    }
    dessin.disque(p, ax.px(0.0), y0, 4.0, 'terre');
    dessin.disque(p, ax.px(dl), y0, 4.5, 'soleil');
    dessin.disque(p, ax.px(ds), y0, 3.5, 'etoile');
    for (const [x, cle] of [[0.0, 'anim_microlensing_n_observateur'], [dl, 'anim_microlensing_n_lentille'], [ds, 'anim_microlensing_n_source']] as const) {
      dessin.texte(p, ax.px(x), y0 + 16, tr(cle), 'texte');
    }
    dessin.texte(p, ax.px(dl / 2.0), ax.py(-0.85), tr('anim_microlensing_g_dl', { d: nombre(dl, 2) }), 'doux');
    dessin.texte(p, ax.px((dl + ds) / 2.0), ax.py(-0.85), tr('anim_microlensing_g_ds', { d: nombre(ds - dl, 2) }), 'doux');
    const th = M.theta_e_mas(this.masse.value(), dl, ds);
    dessin.texte(p, ax.r.left + 6, ax.r.top + 10, th > 0 ? tr('anim_microlensing_geom_theta', { t: nombre(th, 3) }) : tr('anim_microlensing_devant'),
      'accent3', { centre: false, fond: true });
    dessin.texte(p, ax.r.left + 6, ax.r.bottom + 16, tr('anim_microlensing_echelle_geom'), 'doux', { centre: false });
  }

  private zoom(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 60) return;
    const c = this.courbe();
    const te = this.te.value();
    const [d, t_d] = M.ecart_planete(c);
    const w = Math.max(4.0 * this.rho.value(), 0.04);
    const idx = c.tau.map((t, i) => (t >= t_d - w && t <= t_d + w ? i : -1)).filter((i) => i >= 0);
    if (idx.length < 2) return;
    const xs = idx.map((i) => c.tau[i]! * te);
    const ys = idx.map((i) => c.a[i]!);
    const ss = idx.map((i) => c.seul[i]!);
    const y0 = Math.min(Math.min(...ys), Math.min(...ss));
    const y1 = Math.max(Math.max(...ys), Math.max(...ss));
    const marge = Math.max(0.05 * (y1 - y0), 0.01);
    const ax = new Axes(r, (t_d - w) * te, (t_d + w) * te, y0 - marge, y1 + marge, false, false, [44, 8, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_microlensing_axe_t'), titre_y: tr('anim_microlensing_axe_a'), dec_y: 2 });
    ax.courbe(xs.map((x, i) => [x, ss[i]!] as [number, number]), 'doux', 1.2, 1.0, true);
    ax.courbe(xs.map((x, i) => [x, ys[i]!] as [number, number]), 'accent1', 2.0);
    const t = this.instant() * te;
    if ((t_d - w) * te <= t && t <= (t_d + w) * te) ax.verticale(t, 'accent3', 1.0);
    dessin.texte(p, ax.r.left + 8, ax.r.top + 12, tr('anim_microlensing_legende_zoom', { d: nombre(100.0 * d, 1) }), 'accent1', { centre: false, fond: true });
  }
}
