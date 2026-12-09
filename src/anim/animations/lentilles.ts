/**
 * Lentilles, chromatisme et rapport f/D.  Deux montages : (1) le chromatisme d'une lentille simple en verre crown
 * (N-BK7) ou flint (F2), indices de Sellmeier du catalogue SCHOTT, et le doublet achromatique qui ramène le bleu (F) et
 * le rouge (C) au même foyer, avec le spectre secondaire qui reste ; (2) le rapport f/D : éclairement d'un objet étendu
 * en (D/f)², flux d'une étoile en D², échantillonnage 206 265 p/f comparé au seeing et à λ/D.  Jumeau de
 * `animations/lentilles.py` de Coupole (calculs : `calc/lentilles.ts`).  Les aberrations des miroirs sont dans « Foyers
 * et trains de miroirs ».
 */
import { couleur_longueur_onde } from '../../calc/couleurs';
import * as L from '../../calc/lentilles';
import { tr } from '../../i18n/i18n';
import * as dessin from '../../noyau/dessin';
import { Axes } from '../../noyau/graphe';
import { Couleur, type Peintre, Rect } from '../../noyau/peintre';
import { Animation, type Choix, nombre, type Reglage } from '../base';

const MONTAGES = ['chromatisme', 'fd'] as const;
const RAIES_DESSIN = ['g', 'F', 'd', 'C'] as const;
const DEMI_GRILLE = 4;
const N_MIN = 1.5;
const N_MAX = 30.0;
const MARGES: [number, number, number, number] = [52, 6, 10, 30];

const couleur = (lam: number): Couleur => {
  const [r, g, b] = couleur_longueur_onde(lam);
  return new Couleur(r, g, b);
};

export class Lentilles extends Animation {
  static override ID = 'lenses';
  static override ANIMEE = false;

  montage!: Choix;
  lentille!: Choix;
  focale!: Reglage;
  diametre!: Reglage;
  diametre_fd!: Reglage;
  rapport!: Reglage;
  pixel!: Reglage;
  seeing!: Reglage;
  lam!: Reglage;

  override construire(): void {
    this.montage = this.choix('montage', MONTAGES.map((k) => ['anim_lenses_m_' + k, k] as [string, string]), 'chromatisme');
    this.lentille = this.choix('lentille', L.LENTILLES.map((k) => ['anim_lenses_l_' + k, k] as [string, string]), 'nbk7');
    this.focale = this.curseur('focale', 200.0, 3000.0, 1000.0, { dec: 0, unite: 'mm' });
    this.diametre = this.curseur('diametre', 20.0, 300.0, 100.0, { dec: 0, unite: 'mm' });
    this.diametre_fd = this.curseur('diametre_fd', 50.0, 10000.0, 250.0, { dec: 0, unite: 'mm', log: true });
    this.rapport = this.curseur('rapport', N_MIN, N_MAX, 8.0, { dec: 1, log: true });
    this.pixel = this.curseur('pixel', 1.0, 25.0, 3.76, { dec: 2, unite: 'µm' });
    this.seeing = this.curseur('seeing', 0.2, 5.0, 2.5, { dec: 2, unite: '″' });
    this.lam = this.curseur('lambda', 350.0, 2200.0, 550.0, { dec: 0, unite: 'nm' });
    this.montage.currentIndexChanged.connect(() => this.reglagesUtiles());
    this.reglagesUtiles();
  }

  m(): string {
    return String(this.montage.currentData());
  }

  k(): string {
    return String(this.lentille.currentData());
  }

  private reglagesUtiles(): void {
    const c = this.m() === 'chromatisme';
    this.lentille.setVisible(c);
    for (const w of [this.focale, this.diametre]) w.setVisible(c);
    for (const w of [this.diametre_fd, this.rapport, this.pixel, this.seeing, this.lam]) w.setVisible(!c);
  }

  // ------------------------------------------------------------ valeurs
  override valeurs(): [string, string][] {
    return this.m() === 'chromatisme' ? this.valeurs_chromatisme() : this.valeurs_fd();
  }

  private chromatisme(): L.Chromatisme {
    return L.chromatisme(this.k(), this.focale.value(), this.diametre.value());
  }

  private valeurs_chromatisme(): [string, string][] {
    const k = this.k();
    const fd = this.focale.value();
    const c = this.chromatisme();
    let ind: string, nu: string, sec: string;
    if (k === 'doublet') {
      ind = tr('anim_lenses_indices_doublet', {
        c1: nombre(L.indice('nbk7', L.RAIES.d!), 5), c2: nombre(L.indice('f2', L.RAIES.d!), 5),
        n1: nombre(L.abbe('nbk7'), 2), n2: nombre(L.abbe('f2'), 2),
      });
      const [k1, k2] = L.courbures(k, fd);
      nu = tr('anim_lenses_courbures', { k1: nombre(1000.0 * k1!, 3), k2: nombre(1000.0 * k2!, 3) });
      sec = tr('anim_lenses_secondaire', { s: nombre(c.secondaire, 3), r: nombre(fd / c.secondaire, 0), l: nombre(c.lambda_min, 0) });
    } else {
      ind = tr('anim_lenses_indices', {
        f: nombre(L.indice(k, L.RAIES.F!), 5), d: nombre(L.indice(k, L.RAIES.d!), 5), c: nombre(L.indice(k, L.RAIES.C!), 5),
      });
      const [nd, vd] = L.CATALOGUE[k]!;
      nu = tr('anim_lenses_abbe', { v: nombre(L.abbe(k), 2), vp: nombre(vd, 2), n: nombre(nd, k === 'f2' ? 5 : 4) });
      sec = tr('anim_lenses_secondaire_simple');
    }
    const ecart = c.ecart_fc;
    const rapport = k !== 'doublet'
      ? tr('anim_lenses_ecart', { e: nombre(ecart, 2), r: nombre(fd / L.abbe(k), 1) })
      : tr('anim_lenses_ecart_doublet', { e: nombre(Math.abs(ecart), 3) });
    const fois = c.tache_sec / c.airy_sec;
    return [
      [tr('anim_lenses_v_lentille'), tr('anim_lenses_desc_' + k)],
      [tr('anim_lenses_v_indices'), ind],
      [tr(k !== 'doublet' ? 'anim_lenses_v_abbe' : 'anim_lenses_v_courbures'), nu],
      [tr('anim_lenses_v_foyers'), tr('anim_lenses_foyers', {
        g: nombre(c.f.g!, 2), f: nombre(c.f.F!, 2), d: nombre(c.f.d!, 2), c: nombre(c.f.C!, 2),
      })],
      [tr('anim_lenses_v_ecart'), rapport],
      [tr('anim_lenses_v_secondaire'), sec],
      [tr('anim_lenses_v_tache'), tr('anim_lenses_tache', { u: nombre(c.tache_um, 0), s: nombre(c.tache_sec, 2) })],
      [tr('anim_lenses_v_airy'), tr('anim_lenses_airy', { s: nombre(c.airy_sec, 2), n: nombre(c.f_sur_d, 1), x: nombre(fois, 1) })],
      [tr('anim_lenses_v_miroirs'), tr('anim_lenses_miroirs')],
    ];
  }

  private fd(): L.RapportFD {
    return L.rapport_fd(this.diametre_fd.value(), this.rapport.value(), this.pixel.value(), this.seeing.value(), this.lam.value());
  }

  private valeurs_fd(): [string, string][] {
    const r = this.fd();
    const n = this.rapport.value();
    return [
      [tr('anim_lenses_v_focale'), tr('anim_lenses_focale_fd', { f: nombre(r.f, 0), n: nombre(n, 1) })],
      [tr('anim_lenses_v_echelle'), tr('anim_lenses_echelle', { e: nombre(r.echelle, 2) })],
      [tr('anim_lenses_v_pixel'), tr('anim_lenses_pixel_val', { p: nombre(r.pixel, 3) })],
      [tr('anim_lenses_v_etoile'), tr('anim_lenses_etoile', { w: nombre(r.fwhm, 2), a: nombre(r.airy_fwhm, 3) })],
      [tr('anim_lenses_v_diffraction'), tr('anim_lenses_diffraction', { d: nombre(r.diffraction, 3), q: nombre(r.nyquist_diffraction, 3) })],
      [tr('anim_lenses_v_echantillonnage'), tr('anim_lenses_ech_' + r.etat, { k: nombre(r.pixels_par_fwhm, 1) })],
      [tr('anim_lenses_v_etendu'), tr('anim_lenses_etendu', {
        u: nombre(r.eclairement, 4), x: nombre(r.etendu_relatif, 2), t: nombre(r.pose_relative, 2),
      })],
      [tr('anim_lenses_v_etoile_signal'), tr('anim_lenses_etoile_signal', {
        d: nombre(r.flux_etoile_relatif, 2), p: nombre(100.0 * r.part_centrale, 1), x: nombre(r.pic_etoile_relatif, 2),
      })],
      [tr('anim_lenses_v_hypotheses'), tr('anim_lenses_hypotheses')],
    ];
  }

  // ------------------------------------------------------------ dessin
  override dessiner(p: Peintre, rect: Rect): void {
    const z = dessin.zones_principale(rect, 2);
    if (this.m() === 'chromatisme') {
      this.zoom(p, dessin.cadre(p, z[0]!, tr('anim_lenses_t_zoom')));
      this.schema(p, dessin.cadre(p, z[1]!, tr('anim_lenses_t_schema')));
      this.decalage(p, dessin.cadre(p, z[2]!, tr('anim_lenses_t_decalage')));
    } else {
      this.capteur(p, dessin.cadre(p, z[0]!, tr('anim_lenses_t_capteur')));
      this.echantillonnage(p, dessin.cadre(p, z[1]!, tr('anim_lenses_t_echantillonnage')));
      this.signaux(p, dessin.cadre(p, z[2]!, tr('anim_lenses_t_signaux')));
    }
  }

  private lentille_dessin(p: Peintre, ax: Axes, x: number, demi: number): void {
    const k = this.k();
    const e = 0.04 * (ax.x1 - ax.x0);
    p.save();
    if (k === 'doublet') {
      p.setBrush(dessin.c('accent1', 0.25));
      p.setPen(dessin.stylo('accent1', 1.2));
      p.drawPolygon([[ax.px(x - e), ax.px(x), ax.px(x), ax.px(x - e)], [ax.py(demi), ax.py(demi), ax.py(-demi), ax.py(-demi)]]);
      p.setBrush(dessin.c('accent2', 0.25));
      p.setPen(dessin.stylo('accent2', 1.2));
      p.drawPolygon([[ax.px(x), ax.px(x + 0.6 * e), ax.px(x + 0.6 * e), ax.px(x)], [ax.py(demi), ax.py(demi), ax.py(-demi), ax.py(-demi)]]);
    } else {
      const cle = k === 'nbk7' ? 'accent1' : 'accent2';
      p.setBrush(dessin.c(cle, 0.25));
      p.setPen(dessin.stylo(cle, 1.2));
      p.drawEllipse(ax.px(x), ax.py(0.0), (ax.px(x + e) - ax.px(x - e)) / 2, (ax.py(-demi) - ax.py(demi)) / 2);
    }
    p.restore();
  }

  private static largeur_zoom(c: L.Chromatisme, fd: number): number {
    return 1.35 * Math.max(...RAIES_DESSIN.map((k) => Math.abs(c.f[k]! - fd))) + 0.0005 * fd;
  }

  private schema(p: Peintre, r: Rect): void {
    if (r.w < 60 || r.h < 50) return;
    const fd = this.focale.value();
    const D = this.diametre.value();
    const c = this.chromatisme();
    const ax = new Axes(r, -0.25 * fd, 1.15 * fd, -0.75 * D, 0.75 * D, false, false, [8, 6, 8, 8]).avec(p);
    p.save();
    p.setClipRect(ax.r);
    p.setPen(dessin.stylo('grille', 1.0));
    p.drawLineP(ax.pt(-0.25 * fd, 0.0), ax.pt(1.15 * fd, 0.0));
    for (const k of ['F', 'd', 'C']) {
      const f = c.f[k]!;
      p.setPen(dessin.stylo(couleur(L.RAIES[k]!), 1.3, 0.9));
      for (const s of [-1.0, 1.0]) {
        const h = (s * D) / 2.0;
        p.drawLineP(ax.pt(-0.25 * fd, h), ax.pt(0.0, h));
        p.drawLineP(ax.pt(0.0, h), ax.pt(1.15 * fd, h * (1.0 - (1.15 * fd) / f)));
      }
    }
    this.lentille_dessin(p, ax, 0.0, D / 2.0);
    const w = Lentilles.largeur_zoom(c, fd);
    p.setPen(dessin.stylo('texte', 1.0, 0.7, true));
    p.setBrush(null);
    const yz = Math.max(((D / 2.0) * 1.3 * w) / fd, 0.06 * D);
    const x0 = ax.px(fd - w);
    const x1 = ax.px(fd + w);
    p.drawRect(new Rect(Math.min(x0, x1 - 6), ax.py(yz), Math.max(6.0, x1 - x0), ax.py(-yz) - ax.py(yz)));
    p.restore();
    dessin.texte(p, ax.px(fd), ax.r.top + 10, tr('anim_lenses_zone_zoom'), 'doux', { fond: true });
  }

  private zoom(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 70) return;
    const fd = this.focale.value();
    const D = this.diametre.value();
    const c = this.chromatisme();
    const w = Lentilles.largeur_zoom(c, fd);
    const ymax = ((D / 2.0) * w) / (fd - w) * 1000.0;
    const ax = new Axes(r, -w, w, -ymax, ymax, false, false, [56, 8, 10, 32]).avec(p);
    ax.fond(p, { titre_x: tr('anim_lenses_axe_z'), titre_y: tr('anim_lenses_axe_y') });
    p.save();
    p.setClipRect(ax.r);
    ax.horizontale(0.0, 'grille', 1.0, false);
    for (const k of RAIES_DESSIN) {
      const f = c.f[k]!;
      const col = couleur(L.RAIES[k]!);
      p.setPen(dessin.stylo(col, 1.8, 0.95));
      for (const s of [-1.0, 1.0]) {
        const ya = ((s * D) / 2.0) * (1.0 - (fd - w) / f) * 1000.0;
        const yb = ((s * D) / 2.0) * (1.0 - (fd + w) / f) * 1000.0;
        p.drawLineP(ax.pt(-w, ya), ax.pt(w, yb));
      }
      dessin.disque(p, ax.px(f - fd), ax.py(0.0), 3.5, col);
    }
    ax.verticale(0.0, 'texte', 1.0);
    p.restore();
    RAIES_DESSIN.forEach((k, i) => {
      const f = c.f[k]!;
      dessin.etiquette(p, ax.px(f - fd), ax.py(0.0) + 4 + 14 * (i % 2), tr('anim_lenses_foyer_raie', { r: k, l: nombre(L.RAIES[k]!, 1) }), 'texte');
    });
    dessin.texte(p, ax.r.left + 8, ax.r.top + 12, tr('anim_lenses_plan_d'), 'texte', { centre: false, fond: true });
  }

  private decalage(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 60) return;
    const k = this.k();
    const fd = this.focale.value();
    const courbes = new Map(L.LENTILLES.map((x) => [x as string, L.courbe_decalage(x, fd)]));
    const ys = courbes.get(k)!.map((q) => q[1]);
    const y0 = Math.min(...ys);
    const y1 = Math.max(...ys);
    const marge = 0.12 * (y1 - y0) + 1e-6 * fd;
    const ax = new Axes(r, L.LAMBDA_MIN, L.LAMBDA_MAX, y0 - marge, y1 + marge, false, false, MARGES).avec(p);
    ax.fond(p, { titre_x: tr('anim_lenses_axe_lambda'), titre_y: tr('anim_lenses_axe_df'), fmt_x: (v) => nombre(v, 0) });
    ax.bande_visible(0.16);
    ax.horizontale(0.0, 'grille', 1.0);
    for (const rr of RAIES_DESSIN) ax.verticale(L.RAIES[rr]!, 'doux', 0.8);
    for (const [x, cb] of courbes) if (x !== k) ax.courbe(cb, 'doux', 1.2, 0.8, true);
    ax.courbe(courbes.get(k)!, 'accent1', 2.4);
    const xl = ax.r.left + 8;
    dessin.texte(p, xl, ax.r.top + 12, tr('anim_lenses_l_' + k), 'accent1', { centre: false, fond: true });
    dessin.texte(p, xl, ax.r.top + 30, tr('anim_lenses_legende_autres'), 'doux', { centre: false, fond: true });
  }

  // ------------------------------------------------------------ rapport f/D
  private capteur(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 70) return;
    const rf = this.fd();
    const n = 2 * DEMI_GRILLE + 1;
    const larg = r.w / 2.0 - 16.0;
    const cote = Math.max(2.0, Math.min(larg / n, (r.h - 54.0) / n));
    const grille = L.pixels_etoile(rf.pixel, rf.fwhm, DEMI_GRILLE);
    const part0 = rf.part_reference;
    const y0 = r.top + Math.max(24.0, (r.h - n * cote) / 2.0 - 10.0);
    const panneaux: [string, number | null][] = [[tr('anim_lenses_capteur_etoile'), null], [tr('anim_lenses_capteur_nebuleuse'), rf.etendu_relatif]];
    panneaux.forEach(([titre, val], j) => {
      const x0 = r.left + (j * r.w) / 2.0 + (r.w / 2.0 - n * cote) / 2.0;
      p.save();
      p.setPen(null);
      for (let a = 0; a < n; a++) {
        for (let b = 0; b < n; b++) {
          const v = val === null ? (rf.flux_etoile_relatif * grille[b]![a]!) / part0 : val;
          const g = Math.round(255 * Math.max(0.0, Math.min(1.0, 0.5 * v)));
          p.setBrush(new Couleur(g, g, g));
          p.drawRect(new Rect(x0 + a * cote, y0 + b * cote, cote - 1.0, cote - 1.0));
        }
      }
      p.restore();
      dessin.texte(p, x0 + (n * cote) / 2.0, y0 - 12.0, titre, 'texte');
      let txt: string;
      if (val === null) {
        const rayon = ((0.5 * rf.fwhm) / rf.pixel) * cote;
        if (rayon < 4.0 * n * cote) {
          p.save();
          p.setClipRect(new Rect(x0, y0, n * cote, n * cote));
          p.setPen(dessin.stylo('accent2', 1.4, 0.95, true));
          p.setBrush(null);
          p.drawEllipse(x0 + (n * cote) / 2.0, y0 + (n * cote) / 2.0, rayon, rayon);
          p.restore();
        }
        txt = tr('anim_lenses_capteur_pic', { x: nombre(rf.pic_etoile_relatif, 2) });
      } else txt = tr('anim_lenses_capteur_niveau', { x: nombre(val, 2) });
      dessin.texte(p, x0 + (n * cote) / 2.0, y0 + n * cote + 14.0, txt, 'doux');
    });
    dessin.texte(p, r.left + 8, r.bottom - 10, tr('anim_lenses_capteur_legende'), 'doux', { centre: false });
  }

  private echantillonnage(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 60) return;
    const rf = this.fd();
    const d = this.diametre_fd.value();
    const pu = this.pixel.value();
    const pts: [number, number][] = [];
    for (let i = 0; i <= 60; i++) {
      const n = N_MIN * (N_MAX / N_MIN) ** (i / 60.0);
      pts.push([n, L.echantillonnage(pu, n * d)]);
    }
    const bas = Math.min(pts[60]![1], rf.fwhm / 3.0, rf.nyquist_diffraction) / 1.6;
    const haut = Math.max(pts[0]![1], rf.fwhm) * 1.6;
    const ax = new Axes(r, N_MIN, N_MAX, bas, haut, true, true, MARGES).avec(p);
    ax.fond(p, { titre_x: tr('anim_lenses_axe_n'), titre_y: tr('anim_lenses_axe_pixel') });
    p.save();
    p.setClipRect(ax.r);
    const y2 = ax.py(rf.fwhm / 2.0);
    const y3 = ax.py(rf.fwhm / 3.0);
    p.setPen(null);
    p.setBrush(dessin.c('accent3', 0.2));
    p.drawRect(new Rect(ax.r.left, y2, ax.r.w, y3 - y2));
    p.restore();
    ax.horizontale(rf.fwhm, 'accent2', 1.2, true, tr('anim_lenses_ligne_fwhm'));
    ax.horizontale(rf.nyquist_diffraction, 'doux', 1.0, true, tr('anim_lenses_ligne_nyquist'));
    ax.courbe(pts, 'accent1', 2.2);
    dessin.disque(p, ax.px(this.rapport.value()), ax.py(rf.pixel), 4.5, 'accent2');
    dessin.texte(p, ax.r.left + 8, ax.r.bottom - 10, tr('anim_lenses_bande'), 'accent3', { centre: false, fond: true });
  }

  private signaux(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 60) return;
    const d = this.diametre_fd.value();
    const pu = this.pixel.value();
    const see = this.seeing.value();
    const lam = this.lam.value();
    const ext: [number, number][] = [];
    const etl: [number, number][] = [];
    for (let i = 0; i <= 60; i++) {
      const n = N_MIN * (N_MAX / N_MIN) ** (i / 60.0);
      const q = L.rapport_fd(d, n, pu, see, lam);
      ext.push([n, q.etendu_relatif]);
      etl.push([n, q.pic_etoile_relatif]);
    }
    const tous = [...ext, ...etl].map((q) => q[1]).filter((v) => v > 0);
    const ax = new Axes(r, N_MIN, N_MAX, Math.min(...tous) / 1.5, Math.max(...tous) * 1.5, true, true, MARGES).avec(p);
    ax.fond(p, { titre_x: tr('anim_lenses_axe_n'), titre_y: tr('anim_lenses_axe_signal') });
    ax.horizontale(1.0, 'grille', 1.0);
    ax.courbe(ext, 'accent1', 2.2);
    ax.courbe(etl, 'accent2', 2.2, 1.0, true);
    const rf = this.fd();
    const n0 = this.rapport.value();
    dessin.disque(p, ax.px(n0), ax.py(rf.etendu_relatif), 4.0, 'accent1');
    dessin.disque(p, ax.px(n0), ax.py(rf.pic_etoile_relatif), 4.0, 'accent2');
    dessin.texte(p, ax.r.left + 8, ax.r.top + 12, tr('anim_lenses_legende_etendu'), 'accent1', { centre: false, fond: true });
    dessin.texte(p, ax.r.left + 8, ax.r.top + 30, tr('anim_lenses_legende_etoile'), 'accent2', { centre: false, fond: true });
  }
}
