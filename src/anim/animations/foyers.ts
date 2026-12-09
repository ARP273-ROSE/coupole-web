/**
 * Foyers et trains de miroirs.  Trois montages : (1) un télescope du VLT à l'échelle et ses quatre foyers (primaire,
 * Cassegrain, Nasmyth, coudé), rayons tracés, focales calculées comparées aux valeurs de l'ESO, transmission Rⁿ selon
 * le nombre de miroirs et le revêtement ; (2) Newton, Cassegrain et Ritchey-Chrétien comparés par tracé exact de rayons
 * (éventail des aberrations transverses, coma) ; (3) la rotation de champ d'une monture alt-azimutale aux foyers
 * Cassegrain, Nasmyth et coudé.  Jumeau de `animations/foyers.py` de Coupole (calculs : `calc/trains_miroirs.ts`).
 */
import * as T from '../../calc/trains_miroirs';
import { tr } from '../../i18n/i18n';
import * as dessin from '../../noyau/dessin';
import { Axes } from '../../noyau/graphe';
import { type Peintre, Rect } from '../../noyau/peintre';
import { Animation, type Choix, nombre, type Reglage } from '../base';

const MONTAGES = ['foyers', 'combinaisons', 'rotation'] as const;
const COULEURS = ['accent1', 'accent1', 'accent2', 'accent3', 'meridien', 'meridien'];
const HAUTEURS = [3.8, 2.6, 1.4, -1.4, -2.6, -3.8];
const N_COURBE = 240;
const TAUX_MAX = 400.0;
type Pt2 = readonly [number, number];
type Marges = [number, number, number, number];

export function axes_egales(r: Rect, x0: number, x1: number, y0: number, y1: number, marges: Marges = [40, 6, 8, 30]): Axes {
  const [g, h, d, b] = marges;
  const w = Math.max(10.0, r.w - g - d),
    hh = Math.max(10.0, r.h - h - b);
  const s = Math.max((x1 - x0) / w, (y1 - y0) / hh);
  const cx = (x0 + x1) / 2.0,
    cy = (y0 + y1) / 2.0;
  return new Axes(r, cx - (s * w) / 2.0, cx + (s * w) / 2.0, cy - (s * hh) / 2.0, cy + (s * hh) / 2.0, false, false, marges);
}

export function miroir_plan(x: number, y: number, nx: number, ny: number, diametre: number): [Pt2, Pt2] {
  const n = Math.hypot(nx, ny);
  const tx = -ny / n,
    ty = nx / n;
  return [
    [x - (tx * diametre) / 2, y - (ty * diametre) / 2],
    [x + (tx * diametre) / 2, y + (ty * diametre) / 2],
  ];
}

export function normale_bissectrice(a: Pt2, m: Pt2, b: Pt2): [number, number] {
  const ux = m[0] - a[0],
    uy = m[1] - a[1];
  const vx = b[0] - m[0],
    vy = b[1] - m[1];
  const nu = Math.hypot(ux, uy),
    nv = Math.hypot(vx, vy);
  return [vx / nv - ux / nu, vy / nv - uy / nu];
}

const degres_texte = (x: number): string => `${nombre(x, 1)}°`;

/** Nombre signé (« +1,5 », « −1,5 », « 0,0 »). */
function signe_texte(x: number, dec: number): string {
  const v = nombre(x, dec);
  return v.startsWith('−') || v.startsWith('-') || Number(x.toFixed(dec)) === 0 ? v : '+' + v;
}

/** Étiquette d'un point gardée dans le cadre r : au-dessus à droite (ou dessous, ou à gauche), de l'autre côté si elle déborde. */
function etiquette_cadre(p: Peintre, r: Rect, x: number, y: number, s: string, cle: string, dessous = false, gauche = false): void {
  const fm = p.fontMetrics();
  const w = fm.horizontalAdvance(s) + 6,
    h = fm.height() + 2;
  const a_droite = x + 8,
    a_gauche = x - 8 - w;
  const xl = gauche ? (a_gauche >= r.left + 2 ? a_gauche : a_droite) : a_droite + w <= r.right - 2 ? a_droite : a_gauche;
  const dessus = y - 8 - h,
    sous = y + 8;
  const yl = dessous ? (sous + h <= r.bottom - 2 ? sous : dessus) : dessus >= r.top + 2 ? dessus : sous;
  dessin.texte(p, xl + 3, yl + 1 + fm.ascent(), s, cle, { centre: false, fond: true });
}

const degres = (r: number): number => (r * 180.0) / Math.PI;

export class Foyers extends Animation {
  static override ID = 'telescopefoci';
  static override ANIMEE = false;

  montage!: Choix;
  foyer!: Choix;
  revetement!: Choix;
  combinaison!: Choix;
  champ!: Reglage;
  ecart!: Reglage;
  decentre!: Reglage;
  latitude!: Reglage;
  declinaison!: Reglage;
  horaire!: Reglage;
  pose!: Reglage;

  override construire(): void {
    this.montage = this.choix('montage', MONTAGES.map((k) => ['anim_telescopefoci_m_' + k, k] as [string, string]), 'foyers');
    this.foyer = this.choix('foyer', T.FOYERS.map((k) => ['anim_telescopefoci_f_' + k, k] as [string, string]), 'nasmyth');
    this.revetement = this.choix('revetement', T.REVETEMENTS.map(([k]) => ['anim_telescopefoci_r_' + k, k] as [string, string]), 'al_visible');
    this.combinaison = this.choix('combinaison', T.COMBINAISONS.map((k) => ['anim_telescopefoci_c_' + k, k] as [string, string]), 'rc');
    this.champ = this.curseur('champ', 0.0, 15.0, 10.0, { dec: 1, unite: '′' });
    this.ecart = this.curseur('ecart', -1000.0 * T.ECART_MAX, 1000.0 * T.ECART_MAX, 0.0, { dec: 1, unite: 'mm' });
    this.decentre = this.curseur('decentre', -1000.0 * T.DECENTRE_MAX, 1000.0 * T.DECENTRE_MAX, 0.0, { dec: 1, unite: 'mm' });
    this.latitude = this.curseur('latitude', -89.0, 89.0, -24.62, { dec: 2, unite: '°' });
    this.declinaison = this.curseur('declinaison', -89.0, 89.0, -40.0, { dec: 1, unite: '°' });
    this.horaire = this.curseur('horaire', -6.0, 6.0, 1.0, { dec: 2, unite: 'h' });
    this.pose = this.curseur('pose', 1.0, 180.0, 60.0, { dec: 0, unite: 'min' });
    this.montage.currentIndexChanged.connect(() => this.reglagesUtiles());
    this.combinaison.currentIndexChanged.connect(() => this.reglagesUtiles());
    this.reglagesUtiles();
  }

  m(): string {
    return String(this.montage.currentData());
  }

  /** (écartement, décentrement) de M2 en m ; nuls pour le Newton (miroir plan : sans effet sur l'image). */
  private m2(): [number, number] {
    if (String(this.combinaison.currentData()) === 'newton') return [0.0, 0.0];
    return [this.ecart.value() / 1000.0, this.decentre.value() / 1000.0];
  }

  /** Réglages sans effet dans le montage choisi : masqués (comme dans le JWST), pas grisés sans explication. */
  private reglagesUtiles(): void {
    const m = this.m();
    const newton = String(this.combinaison.currentData()) === 'newton';
    this.foyer.setVisible(m !== 'combinaisons');
    this.revetement.setVisible(m === 'foyers');
    this.combinaison.setVisible(m === 'combinaisons');
    this.champ.setVisible(m === 'combinaisons');
    for (const w of [this.ecart, this.decentre]) w.setVisible(m === 'combinaisons' && !newton);
    for (const w of [this.latitude, this.declinaison, this.horaire, this.pose]) w.setVisible(m === 'rotation');
  }

  // ------------------------------------------------------------ valeurs
  override valeurs(): [string, string][] {
    const m = this.m();
    if (m === 'foyers') return this.valeurs_foyers();
    if (m === 'combinaisons') return this.valeurs_combinaisons();
    return this.valeurs_rotation();
  }

  private valeurs_foyers(): [string, string][] {
    const k = String(this.foyer.currentData());
    const rv = String(this.revetement.currentData());
    const f = T.foyer(k);
    const R = T.REFLECTIVITE[rv]!;
    let focale: string;
    if (f.publiee === null) focale = tr('anim_telescopefoci_focale_primaire', { v: nombre(f.efl, 2) });
    else if (k === 'coude') focale = tr('anim_telescopefoci_focale_coude', { v: nombre(f.efl, 0) });
    else focale = tr('anim_telescopefoci_focale_calculee', { v: nombre(f.efl, 2), p: nombre(f.publiee, k === 'cassegrain' ? 3 : 0) });
    const rapports: Record<string, string> = {
      primaire: tr('anim_telescopefoci_fd_primaire', { v: nombre(f.f_d, 2) }),
      cassegrain: tr('anim_telescopefoci_fd_cassegrain', { v: nombre(f.f_d, 2), p: nombre(T.F_CASSEGRAIN_PUBLIE, 4) }),
      nasmyth: tr('anim_telescopefoci_fd_nasmyth', { v: nombre(f.f_d, 2) }),
      coude: tr('anim_telescopefoci_fd_coude', { v: nombre(f.f_d, 1) }),
    };
    let echelle = tr('anim_telescopefoci_echelle', { u: nombre(f.echelle_um, 0), s: nombre(f.echelle_sec_mm, 2) });
    if (k in T.ECHELLE_PUBLIEE) echelle = tr('anim_telescopefoci_echelle_publiee', { e: echelle, p: nombre(T.ECHELLE_PUBLIEE[k]!, 0) });
    const champ = f.champ ? tr('anim_telescopefoci_champ_total', { c: nombre(f.champ, 0), mm: nombre(f.champ_mm!, 0) }) : '—';
    return [
      [tr('anim_telescopefoci_v_foyer'), tr('anim_telescopefoci_desc_' + k)],
      [tr('anim_telescopefoci_v_miroirs'), tr('anim_telescopefoci_miroirs_' + k)],
      [tr('anim_telescopefoci_v_focale'), focale],
      [tr('anim_telescopefoci_v_fd'), rapports[k]!],
      [tr('anim_telescopefoci_v_echelle'), echelle],
      [tr('anim_telescopefoci_v_champ'), champ],
      [tr('anim_telescopefoci_v_transmission'), tr('anim_telescopefoci_transmission', { r: nombre(R, 3), n: f.n, t: nombre(100.0 * T.transmission(R, f.n), 1) })],
      [tr('anim_telescopefoci_v_revetement'), tr('anim_telescopefoci_src_' + rv)],
      [tr('anim_telescopefoci_v_obstruction'), tr('anim_telescopefoci_obstruction', { o: nombre(100.0 * T.obstruction(), 1), d: nombre(T.D_M2, 3) })],
      [tr('anim_telescopefoci_v_rotation'), tr('anim_telescopefoci_rot_' + k)],
    ];
  }

  private eventail_courant(): T.Eventail {
    const [ec, de] = this.m2();
    return T.eventail(String(this.combinaison.currentData()), this.champ.value(), ec, de);
  }

  private valeurs_combinaisons(): [string, string][] {
    const c = String(this.combinaison.currentData());
    const th = this.champ.value();
    const [k1, k2] = T.coniques(c);
    const [r1, r2] = T.rc_troisieme_ordre();
    const [ec, de] = this.m2();
    const f = T.focale(c, ec);
    const fd = f / T.D_EFF;
    const e = this.eventail_courant();
    const sec = (x: number): number => (x / f) * T.SEC_PAR_RAD;
    let con: string;
    if (c === 'newton') con = tr('anim_telescopefoci_coniques_newton');
    else if (c === 'cassegrain') con = tr('anim_telescopefoci_coniques_cassegrain', { k2: nombre(k2!, 5) });
    else con = tr('anim_telescopefoci_coniques_rc', { k1: nombre(k1, 5), k2: nombre(k2!, 5) });
    const coma = c !== 'rc' ? `${nombre(T.coma_parabole_sec(th, fd), 2)}″` : tr('anim_telescopefoci_coma_corrigee' + (de !== 0.0 ? '_decentre' : ''));
    const bouge = ec !== 0.0 || de !== 0.0;
    return [
      [tr('anim_telescopefoci_v_combinaison'), tr('anim_telescopefoci_comb_' + c)],
      [tr('anim_telescopefoci_v_coniques'), con],
      [tr('anim_telescopefoci_v_rc3'), tr('anim_telescopefoci_rc3', { k1: nombre(r1, 5), k2: nombre(r2, 5) })],
      [tr('anim_telescopefoci_v_focale_comb'), tr('anim_telescopefoci_focale_comb', { f: nombre(f, 2), n: nombre(fd, 2) })],
      [tr('anim_telescopefoci_v_image'), tr('anim_telescopefoci_image', { h: nombre(1000.0 * e.image, 1) })],
      [tr('anim_telescopefoci_v_etalement'), tr('anim_telescopefoci_etalement', { u: nombre(1e6 * e.etalement, 1), s: nombre(sec(e.etalement), 3) })],
      [
        tr('anim_telescopefoci_v_etalement_net'),
        tr('anim_telescopefoci_etalement_net' + (bouge ? '_m2' : ''), { u: nombre(1e6 * e.etalement_net, 1), s: nombre(sec(e.etalement_net), 3), z: nombre(1000.0 * e.mise_au_point, 1) }),
      ],
      [tr('anim_telescopefoci_v_coma'), coma],
      [tr('anim_telescopefoci_v_m2'), this.texte_m2(c, ec, de)],
    ];
  }

  private texte_m2(c: string, ec: number, de: number): string {
    if (c === 'newton') return tr('anim_telescopefoci_m2_newton');
    if (ec === 0.0 && de === 0.0) return tr('anim_telescopefoci_m2_place');
    const th = this.champ.value();
    const dx = T.image_paraxiale(c, th, ec, de) - T.image_paraxiale(c, th);
    return tr('anim_telescopefoci_m2', {
      e: signe_texte(1000.0 * ec, 1), d: signe_texte(1000.0 * de, 1), f: signe_texte(1000.0 * T.foyer_deplace(c, ec), 1), x: signe_texte(1000.0 * dx, 2),
    });
  }

  private valeurs_rotation(): [string, string][] {
    const k = String(this.foyer.currentData());
    const lat = this.latitude.value(),
      dec = this.declinaison.value(),
      h = this.horaire.value();
    const [a, A, p] = T.positions(lat, dec, h);
    const v = T.taux_rotation(k, lat, dec, h);
    const rot = T.rotation_pendant(k, lat, dec, h, this.pose.value());
    const ad = degres(a);
    let pos: string;
    if (ad < 0) pos = tr('anim_telescopefoci_sous_horizon', { a: degres_texte(ad), z: degres_texte(degres(A)) });
    else if (ad > 89.0) pos = tr('anim_telescopefoci_zenith', { a: degres_texte(ad), z: degres_texte(degres(A)) });
    else pos = tr('anim_telescopefoci_position', { a: degres_texte(ad), z: degres_texte(degres(A)) });
    const champ = T.CHAMP_PUBLIE[k === 'primaire' ? 'cassegrain' : k]!;
    let trainee: string;
    if (k === 'primaire') trainee = '—';
    else {
      const r_sec = champ * 30.0;
      trainee = tr('anim_telescopefoci_trainee', { t: nombre(Math.abs((rot * Math.PI) / 180.0) * r_sec, 1), r: nombre(champ / 2.0, 1) });
    }
    return [
      [tr('anim_telescopefoci_v_position'), pos],
      [tr('anim_telescopefoci_v_parallactique'), degres_texte(degres(p))],
      [tr('anim_telescopefoci_v_formule'), tr('anim_telescopefoci_formule_' + k)],
      [tr('anim_telescopefoci_v_taux'), tr('anim_telescopefoci_taux', { v: nombre(v, 2) })],
      [tr('anim_telescopefoci_v_pendant'), tr('anim_telescopefoci_pendant', { r: nombre(rot, 2), t: nombre(this.pose.value(), 0) })],
      [tr('anim_telescopefoci_v_trainee'), trainee],
      [tr('anim_telescopefoci_v_omega'), tr('anim_telescopefoci_omega', { w: nombre(T.OMEGA_SEC, 4) })],
    ];
  }

  // ------------------------------------------------------------ dessin
  override dessiner(p: Peintre, rect: Rect): void {
    const m = this.m();
    const z = dessin.zones(rect, 2, 0.55);
    if (m === 'foyers') {
      this.vlt(p, dessin.cadre(p, z[0]!, tr('anim_telescopefoci_t_vlt')));
      this.transmissions(p, dessin.cadre(p, z[1]!, tr('anim_telescopefoci_t_transmission')));
    } else if (m === 'combinaisons') {
      const c = String(this.combinaison.currentData());
      this.combinaison_trace(p, dessin.cadre(p, z[0]!, tr('anim_telescopefoci_t_trace', { c: tr('anim_telescopefoci_c_' + c) })));
      this.eventail_graphe(p, dessin.cadre(p, z[1]!, tr('anim_telescopefoci_t_eventail')));
    } else {
      this.courbes_rotation(p, dessin.cadre(p, z[0]!, tr('anim_telescopefoci_t_angle')), false);
      this.courbes_rotation(p, dessin.cadre(p, z[1]!, tr('anim_telescopefoci_t_taux')), true);
    }
  }

  private static ligne(p: Peintre, ax: Axes, a: Pt2, b: Pt2): void {
    p.drawLineP(ax.pt(a[0], a[1]), ax.pt(b[0], b[1]));
  }

  private miroir_courbe(p: Peintre, ax: Axes, x0: number, x1: number, n: number, y0: number, R: number, K: number): void {
    for (let i = 0; i < n; i++) {
      const xa = x0 + ((x1 - x0) * i) / n,
        xb = x0 + ((x1 - x0) * (i + 1)) / n;
      Foyers.ligne(p, ax, [xa, y0 + T.fleche(xa, R, K)], [xb, y0 + T.fleche(xb, R, K)]);
    }
  }

  private vlt(p: Peintre, r: Rect): void {
    if (r.w < 60 || r.h < 60) return;
    const k = String(this.foyer.currentData());
    const ax = (k === 'coude' ? axes_egales(r, -4.6, 7.4, -13.6, 14.6) : axes_egales(r, -4.6, 7.4, -5.0, 15.0)).avec(p);
    ax.fond(p, { titre_x: tr('anim_telescopefoci_axe_x'), titre_y: tr('anim_telescopefoci_axe_y'), grille: false, fmt_x: (v) => nombre(v, 0), fmt_y: (v) => nombre(v, 0) });
    p.save();
    p.setClipRect(ax.r);
    for (const hh of HAUTEURS) {
      const pts = T.rayons_vlt(k, hh);
      for (let j = 0; j < pts.length - 1; j++) {
        p.setPen(dessin.stylo(COULEURS[Math.min(j, COULEURS.length - 1)]!, 1.1, 0.8));
        Foyers.ligne(p, ax, pts[j]!, pts[j + 1]!);
      }
    }
    p.setPen(dessin.stylo('soleil', 3.0));
    for (const s of [-1.0, 1.0]) this.miroir_courbe(p, ax, s * 0.5, (s * T.D_M1) / 2, 30, 0.0, T.R1, T.K1);
    if (k !== 'primaire') {
      const d = T.chaine(k === 'cassegrain' ? T.DEPLACEMENT_M2 : 0.0).d;
      this.miroir_courbe(p, ax, -T.D_M2 / 2, T.D_M2 / 2, 20, d, T.R2, T.K2);
    }
    const ym3 = T.y_m3();
    const dm3 = T.M3_DIMENSIONS[1] / 2.0 / Math.SQRT2;
    if (k === 'nasmyth' || k === 'coude') Foyers.ligne(p, ax, [-dm3, ym3 + dm3], [dm3, ym3 - dm3]);
    else if (k === 'cassegrain') {
      p.setPen(dessin.stylo('doux', 1.5, 0.7, true));
      Foyers.ligne(p, ax, [0.0, ym3 - 2 * dm3], [0.0, ym3 + 2 * dm3]);
    }
    const etiquettes: [string, number, number][] = [['M1', 3.0, -0.9]];
    if (k !== 'primaire') etiquettes.push(['M2', 1.25, T.DISTANCE_M1_M2 + 0.4]);
    if (k === 'nasmyth' || k === 'coude') etiquettes.push(['M3', -1.1, ym3 + 0.3]);
    if (k === 'coude') {
      const c = T.centres_coude();
      p.setPen(dessin.stylo('accent3', 1.6, 0.95));
      for (let j = 0; j < c.length - 1; j++) Foyers.ligne(p, ax, c[j]!, c[j + 1]!);
      p.setPen(dessin.stylo('soleil', 3.0));
      const x4 = T.COUDE[0]![1],
        y4 = T.COUDE[0]![2];
      const [a4, b4] = miroir_plan(x4, y4, -1.0, -1.0, T.COUDE[0]![3] * 4);
      Foyers.ligne(p, ax, a4, b4);
      T.COUDE.slice(1).forEach(([, x, y, dia], j) => {
        const [nx, ny] = normale_bissectrice(c[j]!, [x, y], c[j + 2]!);
        const [a, b] = miroir_plan(x, y, nx, ny, dia);
        Foyers.ligne(p, ax, a, b);
      });
      etiquettes.push(['M4', x4 + 0.5, y4 + 0.4]);
      for (const [nom, x, y] of T.COUDE.slice(1)) etiquettes.push([nom, x + (x >= 0 ? 0.7 : -0.7), y]);
    }
    const pts = T.rayons_vlt(k, 1.0);
    const [fx, fy] = k === 'coude' ? T.FOYER_COUDE : pts[pts.length - 1]!;
    dessin.disque(p, ax.px(fx), ax.py(fy), 4.0, 'accent2');
    p.restore();
    for (const [nom, x, y] of etiquettes) dessin.texte(p, ax.px(x), ax.py(y), nom, 'texte', { fond: true });
    etiquette_cadre(p, ax.r, ax.px(fx), ax.py(fy), tr('anim_telescopefoci_n_' + k), 'accent2');
  }

  private transmissions(p: Peintre, r: Rect): void {
    if (r.w < 60 || r.h < 60) return;
    const ax = new Axes(r, 0.0, 4.0, 0.0, 1.22, false, false, [46, 6, 10, 30]).avec(p);
    // noms des barres plus larges qu'une colonne (iPad, téléphone) : sur deux rangs, sans titre d'axe
    const fm = p.fontMetrics();
    const serre = Math.max(...T.FOYERS.map((k) => fm.horizontalAdvance(tr('anim_telescopefoci_barre_' + k, { n: T.N_MIROIRS[k]! })))) + 6 > ax.px(1.0) - ax.px(0.0);
    ax.fond(p, {
      titre_x: serre ? '' : tr('anim_telescopefoci_axe_foyers'), titre_y: tr('anim_telescopefoci_axe_transmission'),
      fmt_x: () => '', fmt_y: (v) => (v <= 1.0001 ? `${nombre(100 * v, 0)} %` : ''), n_x: 4,
    });
    const rv = String(this.revetement.currentData());
    const sel = String(this.foyer.currentData());
    T.FOYERS.forEach((k, i) => {
      const n = T.N_MIROIRS[k]!;
      const t = T.transmission(T.REFLECTIVITE[rv]!, n);
      const x0 = ax.px(i + 0.25),
        x1 = ax.px(i + 0.75);
      p.fillRect(new Rect(x0, ax.py(t), x1 - x0, ax.py(0.0) - ax.py(t)), dessin.c(k === sel ? 'accent1' : 'accent2', k === sel ? 0.85 : 0.5));
      for (const [k2, r2] of T.REVETEMENTS) if (k2 !== rv) dessin.disque(p, ax.px(i + 0.5), ax.py(T.transmission(r2, n)), 2.5, 'doux');
      dessin.texte(p, ax.px(i + 0.5), ax.py(t) - 8, `${nombre(100.0 * t, 1)} %`, 'texte', { fond: true });
      dessin.texte(p, ax.px(i + 0.5), ax.r.bottom + (serre && i % 2 ? 24 : 11), tr('anim_telescopefoci_barre_' + k, { n }), 'doux');
    });
    const xl = ax.r.left + 8;
    dessin.texte(p, xl, ax.r.top + 12, tr('anim_telescopefoci_legende_barres'), 'accent1', { centre: false, fond: true });
    dessin.texte(p, xl, ax.r.top + 30, tr('anim_telescopefoci_legende_points'), 'doux', { centre: false, fond: true });
  }

  private combinaison_trace(p: Peintre, r: Rect): void {
    if (r.w < 60 || r.h < 60) return;
    const c = String(this.combinaison.currentData());
    const champ = this.champ.value();
    const th = (champ / 60.0) * (Math.PI / 180.0);
    const [ec, de] = this.m2();
    const e = this.eventail_courant();
    const [xi, yi] = T.image_etoile(c, champ, ec, de, e); // repère déplié : là où les rayons convergent
    const plan = c === 'newton' ? T.R1 / 2.0 : T.chaine().y_foyer;
    const ax = (c === 'newton' ? axes_egales(r, -4.6, 6.2, -0.8, 15.2) : axes_egales(r, -4.6, 4.6, Math.min(-6.0, yi - 1.8), 14.0)).avec(p);
    ax.fond(p, { titre_x: tr('anim_telescopefoci_axe_x'), titre_y: tr('anim_telescopefoci_axe_y'), grille: false, fmt_x: (v) => nombre(v, 0), fmt_y: (v) => nombre(v, 0) });
    const [k1, k2] = T.coniques(c);
    const yd = T.R1 / 2.0 - T.NEWTON_DIAGONAL;
    const bas = Math.min(plan, yi); // les rayons vont jusqu'au plus bas du plan nominal et de l'image
    p.save();
    p.setClipRect(ax.r);
    for (const hh of HAUTEURS) {
      let pts: Pt2[] = T.tracer(c, hh, th, ec, de)[0];
      if (c === 'newton') {
        const [xa, ya] = pts[1]!,
          [xb, yb] = pts[2]!;
        const t = (ya - xa - yd) / (ya - xa - yd - (yb - xb - yd));
        const xm = xa + t * (xb - xa),
          ym = ya + t * (yb - ya);
        pts = [pts[0]!, pts[1]!, [xm, ym], [yb - yd, xb + yd]];
      } else if (bas < plan) {
        const [xa, ya] = pts[pts.length - 2]!,
          [xb, yb] = pts[pts.length - 1]!;
        pts = [...pts.slice(0, -1), [xa + ((bas - ya) * (xb - xa)) / (yb - ya), bas]];
      }
      for (let j = 0; j < pts.length - 1; j++) {
        p.setPen(dessin.stylo(COULEURS[Math.min(j, COULEURS.length - 1)]!, 1.1, 0.8));
        Foyers.ligne(p, ax, pts[j]!, pts[j + 1]!);
      }
    }
    p.setPen(dessin.stylo('soleil', 3.0));
    const trou = c === 'newton' ? 0.0 : 0.5;
    for (const s of [-1.0, 1.0]) this.miroir_courbe(p, ax, s * trou, (s * T.D_M1) / 2, 30, 0.0, T.R1, k1);
    let fx: number, fy: number, ix: number, iy: number;
    if (c === 'newton') {
      const demi = 1.5;
      Foyers.ligne(p, ax, [-demi, yd - demi], [demi, yd + demi]);
      fx = T.NEWTON_DIAGONAL; // foyer sur l'axe, replié
      fy = yd;
      ix = yi - yd; // image de l'étoile, repliée par le plan diagonal
      iy = xi + yd;
    } else {
      const xs: number[] = [];
      for (let i = 0; i <= 20; i++) xs.push(-T.D_M2 / 2 + (T.D_M2 * i) / 20);
      for (let i = 0; i < 20; i++)
        Foyers.ligne(p, ax, [de + xs[i]!, T.DISTANCE_M1_M2 + ec + T.fleche(xs[i]!, T.R2, k2!)], [de + xs[i + 1]!, T.DISTANCE_M1_M2 + ec + T.fleche(xs[i + 1]!, T.R2, k2!)]);
      // le plan focal nominal (le détecteur), qui ne bouge pas avec M2
      p.setPen(dessin.stylo('doux', 1.2, 0.8, true));
      Foyers.ligne(p, ax, [-0.9, plan], [1.2, plan]);
      fx = 0.0;
      fy = plan;
      ix = xi;
      iy = yi;
    }
    p.setPen(dessin.stylo('doux', 1.4, 0.9));
    p.setBrush(null);
    p.drawEllipse(ax.px(fx), ax.py(fy), 4.0, 4.0);
    dessin.disque(p, ax.px(ix), ax.py(iy), 4.0, 'accent2');
    p.restore();
    // étiquettes : l'image de l'étoile au-dessus, le foyer sur l'axe en dessous à gauche, le détecteur au bout des tirets
    // image passée sous le détecteur : étiquette en dessous
    etiquette_cadre(p, ax.r, ax.px(ix), ax.py(iy), tr('anim_telescopefoci_image_etoile', { t: nombre(champ, 1) }), 'accent2', c !== 'newton' && iy < plan - 0.3);
    etiquette_cadre(p, ax.r, ax.px(fx), ax.py(fy), tr('anim_telescopefoci_n_axe'), 'doux', true, true);
    if (c !== 'newton') {
      const fm = p.fontMetrics();
      dessin.texte(p, ax.px(1.2) + 6, ax.py(plan) + fm.ascent() / 2 - 1, tr('anim_telescopefoci_n_detecteur'), 'doux', { centre: false, fond: true });
    }
  }

  private eventail_graphe(p: Peintre, r: Rect): void {
    if (r.w < 60 || r.h < 60) return;
    const e = this.eventail_courant();
    let m_eps = 0,
      m_res = 0;
    for (const v of e.eps) m_eps = Math.max(m_eps, Math.abs(v));
    for (const v of e.residus) m_res = Math.max(m_res, Math.abs(v));
    // M2 déplacé : la défocalisation écrase le reste ; les résidus sont alors agrandis (× 10ⁿ, dit en légende)
    let loupe = 1.0;
    const [ec, de] = this.m2();
    if ((ec !== 0.0 || de !== 0.0) && m_res > 0 && m_eps / m_res >= 10.0) loupe = 10.0 ** Math.floor(Math.log10(m_eps / m_res));
    const mx = Math.max(1.0, 1.15e6 * Math.max(m_eps, loupe * m_res));
    const ax = new Axes(r, -T.PUPILLE_MAX, T.PUPILLE_MAX, -mx, mx, false, false, [56, 6, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_telescopefoci_axe_pupille'), titre_y: tr('anim_telescopefoci_axe_eps'), fmt_x: (v) => nombre(v, 0) });
    ax.horizontale(0.0, 'grille', 1.0);
    for (const s of [-1.0, 1.0]) {
      const a: [number, number][] = [],
        b: [number, number][] = [];
      e.p.forEach((pp, i) => {
        if (pp * s > 0) {
          a.push([pp, 1e6 * e.eps[i]!]);
          b.push([pp, 1e6 * loupe * e.residus[i]!]);
        }
      });
      ax.courbe(a, 'accent2', 1.5, 0.9, true);
      ax.courbe(b, 'accent1', 2.2);
      ax.points(b, 'accent1', 1.8, 0.9);
    }
    const xl = ax.r.left + 8;
    dessin.texte(p, xl, ax.r.top + 12, tr('anim_telescopefoci_legende_paraxial'), 'accent2', { centre: false, fond: true });
    let meilleur = tr('anim_telescopefoci_legende_meilleur');
    if (loupe > 1.0) meilleur = tr('anim_telescopefoci_legende_loupe', { t: meilleur, k: nombre(loupe, 0) });
    dessin.texte(p, xl, ax.r.top + 30, meilleur, 'accent1', { centre: false, fond: true });
  }

  private courbes_rotation(p: Peintre, r: Rect, taux: boolean): void {
    if (r.w < 60 || r.h < 60) return;
    const k = String(this.foyer.currentData());
    const lat = this.latitude.value(),
      dec = this.declinaison.value(),
      h = this.horaire.value();
    const courbes = new Map<string, T.Point[]>();
    for (const f of ['cassegrain', 'nasmyth', 'coude']) {
      if (taux) {
        const c: T.Point[] = [];
        for (let i = 0; i <= N_COURBE; i++) c.push([-6.0 + (12.0 * i) / N_COURBE, T.taux_rotation(f, lat, dec, -6.0 + (12.0 * i) / N_COURBE)]);
        courbes.set(f, c);
      } else courbes.set(f, T.courbe_angle(f, lat, dec, -6.0, 6.0, N_COURBE));
    }
    const kk = k === 'primaire' ? 'cassegrain' : k;
    const sel = courbes.get(kk)!;
    let y0: number, y1: number;
    if (taux) {
      let m = 0;
      for (const [, v] of sel) m = Math.max(m, Math.abs(v));
      const mx = Math.min(TAUX_MAX, Math.max(1.0, 1.1 * m));
      y0 = -mx;
      y1 = mx;
    } else {
      let lo = Infinity,
        hi = -Infinity;
      for (const c of courbes.values())
        for (const [, v] of c) {
          lo = Math.min(lo, v);
          hi = Math.max(hi, v);
        }
      y0 = lo - 10.0;
      y1 = hi + 10.0;
    }
    const ax = new Axes(r, -6.0, 6.0, y0, y1, false, false, [52, 6, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_telescopefoci_axe_h'), titre_y: tr(taux ? 'anim_telescopefoci_axe_taux' : 'anim_telescopefoci_axe_angle'), fmt_x: (v) => nombre(v, 0), n_x: 6 });
    const demi = T.demi_pose_heures(this.pose.value());
    p.save();
    const xa = ax.px(Math.max(-6.0, h - demi)),
      xb = ax.px(Math.min(6.0, h + demi));
    p.fillRect(new Rect(xa, ax.r.top, Math.max(1.0, xb - xa), ax.r.h), dessin.c('accent3', 0.18));
    p.setClipRect(ax.r);
    if (taux) ax.horizontale(0.0, 'grille', 1.0);
    for (const [f, c] of courbes) if (f !== kk) ax.courbe(c, 'doux', 1.2, 0.7, true);
    ax.courbe(sel, 'accent1', 2.2);
    let yv: number | null = null;
    if (taux) yv = T.taux_rotation(kk, lat, dec, h);
    else
      for (let i = 0; i < sel.length - 1; i++) {
        const [ha, va] = sel[i]!,
          [hb, vb] = sel[i + 1]!;
        if (ha <= h && h <= hb) {
          yv = va + ((vb - va) * (h - ha)) / (hb - ha);
          break;
        }
      }
    if (yv !== null) dessin.disque(p, ax.px(h), ax.py(Math.max(y0, Math.min(y1, yv))), 4.5, 'accent2');
    p.restore();
    const xl = ax.r.left + 8;
    dessin.texte(p, xl, ax.r.top + 12, tr('anim_telescopefoci_n_' + k), 'accent1', { centre: false, fond: true });
    dessin.texte(p, xl, ax.r.top + 30, tr('anim_telescopefoci_legende_autres'), 'doux', { centre: false, fond: true });
  }
}
