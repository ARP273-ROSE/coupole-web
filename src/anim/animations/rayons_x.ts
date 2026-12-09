/**
 * Télescopes X : l'incidence rasante.  Trois montages : (1) la réflexion des rayons X sur l'or et l'iridium — indice
 * n = 1 − δ − iβ (facteurs de Henke, CXRO), réflectivité de Fresnel selon l'angle rasant et l'énergie, angle critique
 * θc ≈ √(2δ), distance entre atomes vue réduite à d sin θ ; (2) l'optique de Wolter I de XMM-Newton (58 coquilles
 * d'or) et de Chandra (4 paires en iridium) : coupe tracée exactement, surface efficace selon l'énergie comparée aux
 * valeurs publiées, angles rasants des coquilles face à θc ; (3) le masque codé des rayons γ (une dimension, motif
 * MURA d'ordre 53 comme IBIS).  Jumeau de `animations/rayons_x.py` de Coupole (calculs : `calc/rayons_x.ts`).
 */
import * as X from '../../calc/rayons_x';
import { tr } from '../../i18n/i18n';
import * as dessin from '../../noyau/dessin';
import { Axes } from '../../noyau/graphe';
import { type Peintre, Rect } from '../../noyau/peintre';
import { Animation, type Choix, nombre, type Reglage } from '../base';
import { sci } from './microlentille';

const MONTAGES = ['reflexion', 'wolter', 'masque'] as const;
const COULEURS_REV: Record<string, string> = { au: 'accent1', ir: 'accent2' };
const N_COURBE = 160;
const COULEURS_SOURCES = ['accent3', 'accent1', 'meridien'] as const;

function arcmin(x_rad: number): number {
  return x_rad / X.ARCMIN;
}

interface Mesure { src: [number, number][]; fond: number; attendu: number[]; d: number[]; s: number[] }

export class RayonsX extends Animation {
  static override ID = 'xraymirrors';
  static override ANIMEE = false;

  montage!: Choix;
  revetement!: Choix;
  energie!: Reglage;
  angle!: Reglage;
  telescope!: Choix;
  scene!: Choix;
  decalage!: Reglage;
  coups!: Reglage;
  private cle_mesure = '';
  private mesure_: Mesure | null = null;

  override construire(): void {
    this.montage = this.choix('montage', MONTAGES.map((k) => ['anim_xraymirrors_m_' + k, k] as [string, string]), 'reflexion');
    this.revetement = this.choix('revetement', X.ORDRE_REVETEMENTS.map((k) => ['anim_xraymirrors_r_' + k, k] as [string, string]), 'au');
    this.energie = this.curseur('energie', 0.1, 12.0, 1.0, { dec: 2, unite: 'keV', log: true });
    this.angle = this.curseur('angle', 2.0, 300.0, 30.0, { dec: 1, unite: '′', log: true });
    this.telescope = this.choix('telescope', X.ORDRE_TELESCOPES.map((k) => ['anim_xraymirrors_t_' + k, k] as [string, string]), 'xmm');
    this.scene = this.choix('scene', X.ORDRE_SCENES.map((k) => ['anim_xraymirrors_s_' + k, k] as [string, string]), 'deux');
    this.decalage = this.curseur('decalage', -26.0, 26.0, 0.0, { dec: 0 });
    this.coups = this.curseur('coups', 1.0, 10000.0, 100.0, { dec: 0, log: true });
    this.telescope.currentIndexChanged.connect(() => this.revetement_du_telescope());
    this.montage.currentIndexChanged.connect(() => this.reglages_utiles());
    this.reglages_utiles();
  }

  m(): string {
    return String(this.montage.currentData());
  }

  /** Changer de télescope remet son vrai revêtement (or pour XMM-Newton, iridium pour Chandra). */
  private revetement_du_telescope(): void {
    const i = this.revetement.findData(X.TELESCOPES[String(this.telescope.currentData())]!.rev);
    if (i !== this.revetement.currentIndex()) this.revetement.setCurrentIndex(i);
  }

  private reglages_utiles(): void {
    const m = this.m();
    this.revetement.setEnabled(m !== 'masque');
    this.energie.setEnabled(m !== 'masque');
    this.angle.setEnabled(m === 'reflexion');
    this.telescope.setEnabled(m === 'wolter');
    for (const w of [this.scene, this.decalage, this.coups]) w.setEnabled(m === 'masque');
  }

  e_ev(): number {
    return 1000.0 * this.energie.value();
  }

  rev(): string {
    return String(this.revetement.currentData());
  }

  // ------------------------------------------------------------ valeurs
  override valeurs(): [string, string][] {
    const m = this.m();
    if (m === 'reflexion') return this.valeurs_reflexion();
    if (m === 'wolter') return this.valeurs_wolter();
    return this.valeurs_masque();
  }

  private valeurs_reflexion(): [string, string][] {
    const e = this.e_ev();
    const rev = this.rev();
    const [d, b] = X.indice(rev, e);
    const tc = X.angle_critique(rev, e);
    const th = this.angle.value() * X.ARCMIN;
    const r = X.reflectivite(rev, e, th);
    const autre = rev === 'au' ? 'ir' : 'au';
    return [
      [tr('anim_xraymirrors_v_photon'), tr('anim_xraymirrors_photon', { e: nombre(e / 1000.0, 2), l: nombre(X.longueur_onde_m(e) * 1e9, 3) })],
      [tr('anim_xraymirrors_v_indice'), tr('anim_xraymirrors_indice', { rev: tr('anim_xraymirrors_r_' + rev), d: sci(d, 2), b: sci(b, 2) })],
      [tr('anim_xraymirrors_v_critique'), tr('anim_xraymirrors_critique', {
        t: nombre(arcmin(tc), 1), g: nombre((tc * 180) / Math.PI, 2),
        a: nombre(arcmin(X.angle_critique(autre, e)), 1), rev: tr('anim_xraymirrors_r_' + autre),
      })],
      [tr('anim_xraymirrors_v_reflectivite'), tr('anim_xraymirrors_reflectivite', {
        r: nombre(100.0 * r, 1), t: nombre(this.angle.value(), 1), k: nombre(th / tc, 2), r2: nombre(100.0 * r * r, 1),
      })],
      [tr('anim_xraymirrors_v_projection'), tr('anim_xraymirrors_projection', { f: nombre(Math.sin(th), 4), n: nombre(1.0 / Math.sin(th), 0) })],
      [tr('anim_xraymirrors_v_constantes'), tr('anim_xraymirrors_constantes')],
      [tr('anim_xraymirrors_v_hypotheses'), tr('anim_xraymirrors_hypotheses_reflexion')],
    ];
  }

  private valeurs_wolter(): [string, string][] {
    const tel = String(this.telescope.currentData());
    const rev = this.rev();
    const e = this.e_ev();
    const t = X.TELESCOPES[tel]!;
    const ang = X.angles_coquilles(tel);
    const tc = arcmin(X.angle_critique(rev, e));
    const a = X.surface_efficace(tel, rev, e);
    const geo = X.surface_geometrique(tel);
    const n_ok = ang.filter((x) => x < tc).length;
    const sep = tr('anim_xraymirrors_sep');
    const pub = t.publie.map(([ee, pp]) => tr('anim_xraymirrors_pub_point', {
      a: nombre(pp, 0), e: nombre(ee / 1000.0, 2), m: nombre(X.surface_efficace(tel, t.rev, ee), 0),
    })).join(sep);
    let geo_txt: string;
    let extra: string;
    if (tel === 'chandra') {
      geo_txt = tr('anim_xraymirrors_geo_chandra', { g: nombre(geo, 0) });
      extra = tr('anim_xraymirrors_cones', { c: X.cones_sortie(tel).map(([h, bb]) => `${nombre(bb, 2)}–${nombre(h, 2)}°`).join(sep) });
    } else {
      geo_txt = tr('anim_xraymirrors_geo_xmm', { g: nombre(geo, 0) });
      extra = tr('anim_xraymirrors_jeu', { j: nombre(X.jeu_xmm(), 2) });
    }
    const vrai = rev === t.rev ? '' : tr('anim_xraymirrors_pas_le_vrai', { rev: tr('anim_xraymirrors_r_' + t.rev) });
    return [
      [tr('anim_xraymirrors_v_telescope'), tr('anim_xraymirrors_desc_' + tel)],
      [tr('anim_xraymirrors_v_angles'), tr('anim_xraymirrors_angles', { a: nombre(ang[0]!, 1), b: nombre(ang[ang.length - 1]!, 1), n: ang.length })],
      [tr('anim_xraymirrors_v_geo'), geo_txt],
      [tr('anim_xraymirrors_v_surface'), tr('anim_xraymirrors_surface', {
        a: nombre(a, 0), e: nombre(e / 1000.0, 2), rev: tr('anim_xraymirrors_r_' + rev), p: nombre((100.0 * a) / geo, 1),
      }) + vrai],
      [tr('anim_xraymirrors_v_coquilles'), tr('anim_xraymirrors_coquilles', { n: n_ok, N: ang.length, t: nombre(tc, 1) })],
      [tr('anim_xraymirrors_v_publie'), pub],
      [tr('anim_xraymirrors_v_controle'), extra],
      [tr('anim_xraymirrors_v_hypotheses'), tr('anim_xraymirrors_hypotheses_' + tel)],
    ];
  }

  mesure_masque(): Mesure {
    const dec = Math.round(this.decalage.value());
    const coups = this.coups.value();
    const cle = [this.scene.currentData(), dec, coups].join(',');
    if (cle !== this.cle_mesure || !this.mesure_) {
      const src = X.scene(String(this.scene.currentData()), dec, coups);
      const fond = 0.5 * coups;
      const attendu = X.ombre(src, fond);
      const d = X.bruiter(attendu, 80 + 7 * Math.round(coups) + dec);
      this.cle_mesure = cle;
      this.mesure_ = { src, fond, attendu, d, s: X.reconstruire(d) };
    }
    return this.mesure_;
  }

  private valeurs_masque(): [string, string][] {
    const { src, fond, d, s } = this.mesure_masque();
    const res = X.resolution_arcmin();
    const loin = s.filter((_, k) => src.every(([kk]) => X.distance_cyclique(k, kk) > 1));
    const bruit = loin.length ? Math.sqrt(loin.reduce((x, v) => x + v * v, 0) / loin.length) : 0.0;
    const pic = s[X.mod(src[0]![0], X.P_MURA)]!;
    const srcs = src.map(([k, f]) => tr('anim_xraymirrors_source', { p: nombre(k * res, 0), f: nombre(f, 0) })).join(tr('anim_xraymirrors_sep'));
    const snr = bruit > 0 ? nombre(pic / bruit, 1) : '∞';
    return [
      [tr('anim_xraymirrors_v_masque'), tr('anim_xraymirrors_masque')],
      [tr('anim_xraymirrors_v_resolution'), tr('anim_xraymirrors_resolution', { r: nombre(res, 1) })],
      [tr('anim_xraymirrors_v_sources'), srcs],
      [tr('anim_xraymirrors_v_detecteur'), tr('anim_xraymirrors_detecteur', { n: nombre(d.reduce((x, y) => x + y, 0), 0), f: nombre(fond, 0) })],
      [tr('anim_xraymirrors_v_reconstruction'), tr('anim_xraymirrors_reconstruction', {
        s: nombre(pic, 0), v: nombre(src[0]![1], 0), b: nombre(bruit, 1), r: snr,
      })],
      [tr('anim_xraymirrors_v_hypotheses'), tr('anim_xraymirrors_hypotheses_masque')],
    ];
  }

  // ------------------------------------------------------------ dessin
  override dessiner(p: Peintre, rect: Rect): void {
    const z = dessin.zones_principale(rect, 2);
    const m = this.m();
    if (m === 'reflexion') {
      this.courbe_angle(p, dessin.cadre(p, z[0]!, tr('anim_xraymirrors_t_angle')));
      this.courbe_energie(p, dessin.cadre(p, z[1]!, tr('anim_xraymirrors_t_energie')));
      this.rasant(p, dessin.cadre(p, z[2]!, tr('anim_xraymirrors_t_rasant')));
    } else if (m === 'wolter') {
      this.coupe(p, dessin.cadre(p, z[0]!, tr('anim_xraymirrors_t_coupe')));
      this.surface(p, dessin.cadre(p, z[1]!, tr('anim_xraymirrors_t_surface')));
      this.angles(p, dessin.cadre(p, z[2]!, tr('anim_xraymirrors_t_angles')));
    } else {
      this.masque(p, dessin.cadre(p, z[0]!, tr('anim_xraymirrors_t_masque')));
      this.ciel(p, dessin.cadre(p, z[1]!, tr('anim_xraymirrors_t_ciel')));
      this.correlation(p, dessin.cadre(p, z[2]!, tr('anim_xraymirrors_t_correlation')));
    }
  }

  // ---- réflexion
  private courbe_angle(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 70) return;
    const e = this.e_ev();
    const tcs: Record<string, number> = {};
    for (const rev of X.ORDRE_REVETEMENTS) tcs[rev] = arcmin(X.angle_critique(rev, e));
    const t1 = Math.min(600.0, Math.max(3.0 * Math.max(...Object.values(tcs)), 1.3 * this.angle.value(), 30.0));
    const ax = new Axes(r, 0.0, t1, 0.0, 1.05, false, false, [44, 8, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_xraymirrors_axe_angle'), titre_y: tr('anim_xraymirrors_axe_r') });
    for (const rev of X.ORDRE_REVETEMENTS) {
      const [d, b] = X.indice(rev, e);
      const pts: [number, number][] = [];
      for (let k = 0; k <= N_COURBE; k++) pts.push([(t1 * k) / N_COURBE, X.reflectivite_n(d, b, ((t1 * k) / N_COURBE) * X.ARCMIN)]);
      const actif = rev === this.rev();
      ax.courbe(pts, COULEURS_REV[rev]!, actif ? 2.2 : 1.2, actif ? 1.0 : 0.6);
      ax.verticale(tcs[rev]!, COULEURS_REV[rev]!, 1.0, true, actif ? tr('anim_xraymirrors_etiq_tc', { rev: tr('anim_xraymirrors_r_' + rev) }) : '');
    }
    const th = this.angle.value();
    ax.verticale(th, 'accent3', 1.4, false);
    dessin.disque(p, ax.px(th), ax.py(X.reflectivite(this.rev(), e, th * X.ARCMIN)), 4.0, 'accent3');
    const leg = tr('anim_xraymirrors_legende_rev');
    dessin.texte(p, ax.r.right - 6 - p.fontMetrics().horizontalAdvance(leg), ax.r.top + 12, leg, 'texte', { centre: false, fond: true });
  }

  private courbe_energie(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 60) return;
    const th = this.angle.value() * X.ARCMIN;
    const ax = new Axes(r, X.E_MIN / 1000.0, X.E_MAX / 1000.0, 0.0, 1.05, true, false, [40, 8, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_xraymirrors_axe_e'), titre_y: tr('anim_xraymirrors_axe_r') });
    for (const rev of X.ORDRE_REVETEMENTS) {
      const pts = X.energies(N_COURBE).map((e) => [e / 1000.0, X.reflectivite(rev, e, th)] as [number, number]);
      const actif = rev === this.rev();
      ax.courbe(pts, COULEURS_REV[rev]!, actif ? 2.0 : 1.1, actif ? 1.0 : 0.6);
    }
    ax.verticale(this.energie.value(), 'accent3', 1.2);
    dessin.texte(p, ax.r.left + 6, ax.r.bottom - 10, tr('anim_xraymirrors_legende_e', { t: nombre(this.angle.value(), 1) }), 'texte', { centre: false, fond: true });
  }

  /** Schéma du cours : sous l'incidence θ, la distance d entre atomes est vue réduite à d sin θ. */
  private rasant(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 60) return;
    const th = this.angle.value() * X.ARCMIN;
    const vu = Math.max(th, (6.0 * Math.PI) / 180);
    const y0 = r.top + 0.68 * r.h;
    const d = r.w / 9.0;
    const x0 = r.left + 1.8 * d;
    p.save();
    for (let k = 0; k < 7; k++) dessin.disque(p, x0 + k * d, y0, 4.0, 'texte');
    const L = Math.min(2.8 * d, (y0 - r.top - 24) / Math.max(Math.sin(vu), 1e-3));
    p.setPen(dessin.stylo('accent2', 2.0));
    for (const k of [0, 1]) {
      const xa = x0 + k * d;
      dessin.fleche(p, xa - L * Math.cos(vu), y0 - L * Math.sin(vu), xa, y0, dessin.stylo('accent2', 2.0));
    }
    const px_ = x0 + d * Math.sin(vu) * Math.sin(vu);
    const py_ = y0 - d * Math.sin(vu) * Math.cos(vu);
    p.setPen(dessin.stylo('accent3', 2.4));
    p.drawLine(x0, y0, px_, py_);
    p.setPen(dessin.stylo('texte', 1.0, 0.8));
    p.drawLine(x0, y0 + 14, x0 + d, y0 + 14);
    p.restore();
    dessin.texte(p, x0 + d / 2.0, y0 + 26, 'd', 'texte');
    dessin.texte(p, px_ + 4, py_ - 12, tr('anim_xraymirrors_dsin', { f: nombre(Math.sin(th), 4) }), 'accent3', { centre: false, fond: true });
    if (vu > th) dessin.texte(p, r.left + 6, r.top + 12, tr('anim_xraymirrors_exagere'), 'doux', { centre: false });
    dessin.texte(p, r.left + 6, r.bottom - 10, tr('anim_xraymirrors_lambda', { l: nombre(X.longueur_onde_m(this.e_ev()) * 1e9, 3) }), 'texte', { centre: false, fond: true });
  }

  // ---- Wolter
  private coupe(p: Peintre, r: Rect): void {
    if (r.w < 100 || r.h < 80) return;
    const tel = String(this.telescope.currentData());
    const t = X.TELESCOPES[tel]!;
    const cs = X.coquilles(tel);
    const F = t.F;
    const L = t.L;
    const rmax = cs[cs.length - 1]!.r_entree * 1.08;
    const ax = new Axes(r, -0.04 * F, F + 1.25 * L, -rmax, rmax, false, false, [48, 8, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_xraymirrors_axe_z'), titre_y: tr('anim_xraymirrors_axe_rayon') });
    const [d, b] = X.indice(this.rev(), this.e_ev());
    p.save();
    p.setClipRect(ax.r);
    const pas_r = Math.max(1, Math.floor(cs.length / 8));
    cs.forEach((c, i) => {
      const zs_p = Array.from({ length: 9 }, (_, k) => F + (L * k) / 8.0);
      const zs_h = Array.from({ length: 9 }, (_, k) => F - (L * k) / 8.0);
      for (const sg of [1.0, -1.0]) {
        ax.courbe(zs_p.map((z) => [z, sg * X.r_paraboloide(c, z)] as [number, number]), 'accent1', 1.0, 0.9, false, false);
        ax.courbe(zs_h.map((z) => [z, sg * X.r_hyperboloide(c, z)] as [number, number]), 'meridien', 1.0, 0.8, false, false);
      }
      if (i % pas_r === 0 || i === cs.length - 1) {
        const rr = 0.5 * (c.r0 + c.r_entree);
        const tt = X.tracer(c, rr);
        if (tt === null) return;
        const rf = X.reflectivite_n(d, b, tt.a1) * X.reflectivite_n(d, b, tt.a2);
        for (const sg of [1.0, -1.0]) {
          ax.courbe([[F + 1.25 * L, sg * rr], [tt.z1, sg * rr], [tt.z2, sg * tt.r2], [0.0, 0.0]], 'accent3', 1.3, Math.max(0.12, rf));
        }
      }
    });
    p.restore();
    dessin.disque(p, ax.px(0.0), ax.py(0.0), 4.0, 'accent3');
    dessin.texte(p, ax.px(0.0) + 8, ax.py(0.0) - 12, tr('anim_xraymirrors_foyer'), 'accent3', { centre: false, fond: true });
    const couleurs = ['accent1', 'meridien', 'accent3', 'doux'];
    tr('anim_xraymirrors_legende_coupe').split(tr('anim_xraymirrors_sep')).forEach((s, i) => {
      if (i < couleurs.length) dessin.texte(p, ax.r.left + 6, ax.r.top + 12 + 17.0 * i, s, couleurs[i]!, { centre: false, fond: true });
    });
  }

  private surface(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 60) return;
    const tel = String(this.telescope.currentData());
    const t = X.TELESCOPES[tel]!;
    const geo = X.surface_geometrique(tel);
    const ax = new Axes(r, X.E_MIN / 1000.0, X.E_MAX / 1000.0, 0.0, geo * 1.15, true, false, [46, 8, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_xraymirrors_axe_e'), titre_y: tr('anim_xraymirrors_axe_surface') });
    for (const rev of X.ORDRE_REVETEMENTS) {
      const actif = rev === this.rev();
      ax.courbe(X.courbe_surface(tel, rev).map(([e, a]) => [e / 1000.0, a] as [number, number]), COULEURS_REV[rev]!, actif ? 2.0 : 1.0, actif ? 1.0 : 0.5);
    }
    ax.horizontale(geo, 'doux', 1.0, true, tr('anim_xraymirrors_etiq_geo'));
    ax.points(t.publie.map(([e, a]) => [e / 1000.0, a] as [number, number]), 'accent3', 4.0, 1.0);
    ax.verticale(this.energie.value(), 'accent3', 1.0);
    dessin.texte(p, ax.r.left + 6, ax.r.bottom - 10, tr('anim_xraymirrors_legende_surface'), 'texte', { centre: false, fond: true });
  }

  private angles(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 60) return;
    const tel = String(this.telescope.currentData());
    const ang = X.angles_coquilles(tel);
    const tc = arcmin(X.angle_critique(this.rev(), this.e_ev()));
    const ymax = Math.max(60.0, 1.2 * ang[ang.length - 1]!);
    const ax = new Axes(r, 0.5, ang.length + 0.5, 0.0, ymax, false, false, [40, 8, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_xraymirrors_axe_coquille'), titre_y: tr('anim_xraymirrors_axe_alpha') });
    p.save();
    p.setClipRect(ax.r);
    const lw = Math.max(1.0, 0.7 * (ax.px(1.0) - ax.px(0.0)));
    ang.forEach((a, i) => {
      const x = ax.px(i + 1.0);
      p.fillRect(new Rect(x - lw / 2, ax.py(a), lw, ax.py(0.0) - ax.py(a)), dessin.c(a < tc ? 'accent2' : 'doux', 0.85));
    });
    p.restore();
    ax.horizontale(Math.min(tc, ymax), 'accent3', 1.4, true, tr('anim_xraymirrors_etiq_tc_e', { t: nombre(tc, 1) }));
  }

  // ---- masque codé
  private masque(p: Peintre, r: Rect): void {
    if (r.w < 100 || r.h < 80) return;
    const { src, attendu, d } = this.mesure_masque();
    const m = X.motif_mura();
    const n = m.length;
    const mr = Array.from({ length: 2 * n - 1 }, (_, i) => m[X.mod(i - ((n - 1) >> 1), n)]!);
    const el = (r.w - 20) / (2 * n - 1);
    const x0 = r.left + 10;
    const y_m = r.top + 0.42 * r.h;
    const y_d = r.top + 0.86 * r.h;
    const xd0 = x0 + ((n - 1) / 2.0) * el;
    p.save();
    src.forEach(([k], i) => {
      const cle = COULEURS_SOURCES[i]!;
      const xs = xd0 + (n * el) / 2.0 + k * el;
      for (const frac of [0.0, 1.0]) {
        const xa = xd0 + frac * n * el;
        dessin.fleche(p, xa + (k * el * (y_d - r.top - 26)) / (y_d - y_m), r.top + 26, xa, y_d, dessin.stylo(cle, 1.1, 0.5));
      }
      dessin.texte(p, xs, r.top + 14, tr('anim_xraymirrors_etiq_source', { i: i + 1 }), cle, { fond: true });
    });
    mr.forEach((v, i) => {
      if (!v) p.fillRect(new Rect(x0 + i * el, y_m - 4, el, 8), dessin.c('texte', 0.9));
    });
    const hmax = Math.max(...attendu) * 1.25;
    const hz = 0.3 * r.h;
    for (let j = 0; j < n; j++) {
      const hh = (hz * d[j]!) / hmax;
      p.fillRect(new Rect(xd0 + j * el + 0.5, y_d - hh, el - 1.0, hh), dessin.c('accent2', 0.85));
    }
    p.setPen(dessin.stylo('texte', 1.4));
    p.drawLine(xd0, y_d, xd0 + n * el, y_d);
    p.restore();
    dessin.texte(p, r.left + 6, y_m - 16, tr('anim_xraymirrors_etiq_masque'), 'texte', { centre: false, fond: true });
    dessin.texte(p, r.left + 6, y_d + 14, tr('anim_xraymirrors_etiq_detecteur'), 'texte', { centre: false, fond: true });
  }

  private ciel(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 60) return;
    const { src, s } = this.mesure_masque();
    const res = X.resolution_arcmin();
    const n = s.length;
    const h = n >> 1;
    const pts = Array.from({ length: n }, (_, k) => [(k - h) * res, s[X.mod(k - h, n)]!] as [number, number]);
    const ymax = Math.max(Math.max(...pts.map(([, v]) => v)), Math.max(...src.map(([, f]) => f))) * 1.2;
    const ymin = Math.min(0.0, Math.min(...pts.map(([, v]) => v)) * 1.2);
    const ax = new Axes(r, -(h + 0.5) * res, (h + 0.5) * res, ymin, ymax, false, false, [44, 8, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_xraymirrors_axe_ciel'), titre_y: tr('anim_xraymirrors_axe_coups') });
    p.save();
    p.setClipRect(ax.r);
    const lw = Math.max(1.0, 0.8 * (ax.px(res) - ax.px(0.0)));
    for (const [x, v] of pts) {
      const y0 = ax.py(Math.max(v, 0.0));
      const y1 = ax.py(Math.min(v, 0.0));
      p.fillRect(new Rect(ax.px(x) - lw / 2, y0, lw, y1 - y0), dessin.c('accent2', 0.85));
    }
    p.restore();
    src.forEach(([k, f], i) => dessin.disque(p, ax.px(k * res), ax.py(f), 4.0, COULEURS_SOURCES[i]!));
    dessin.texte(p, ax.r.left + 6, ax.r.top + 12, tr('anim_xraymirrors_legende_ciel'), 'texte', { centre: false, fond: true });
  }

  private correlation(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 60) return;
    const m = X.motif_mura();
    const g = X.decodage(m);
    const n = m.length;
    const c = Array.from({ length: n }, (_, k) => {
      let s = 0;
      for (let i = 0; i < n; i++) s += m[i]! * g[(i + k) % n]!;
      return s;
    });
    const h = n >> 1;
    const ax = new Axes(r, -h - 0.5, h + 0.5, -2.0, Math.max(...c) * 1.15, false, false, [40, 8, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_xraymirrors_axe_decalage'), titre_y: tr('anim_xraymirrors_axe_mg') });
    ax.courbe(Array.from({ length: n }, (_, k) => [k - h, c[X.mod(k - h, n)]!] as [number, number]), 'accent1', 1.6);
    dessin.texte(p, ax.r.left + 6, ax.r.top + 12, tr('anim_xraymirrors_legende_correlation', { n: m.reduce((x, y) => x + y, 0) }), 'texte', { centre: false, fond: true });
  }
}
