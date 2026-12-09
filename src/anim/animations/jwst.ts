/**
 * Les miroirs du JWST, à bricoler : trajet de la lumière (un clic sur un miroir donne son rôle), puis la pupille à
 * modifier (segments retirés ou déphasés, secondaire et bras déplacés ou tournés), la tache image par FFT, le rapport
 * de Strehl et la comparaison avec la même pupille en phase, un disque de même surface ou Hubble.  Jumeau de
 * `animations/jwst.py` de Coupole (calculs : `calc/pupille.ts`, `calc/jwst_optique.ts`).
 */
import * as J from '../../calc/jwst_optique';
import * as P from '../../calc/pupille';
import { tr } from '../../i18n/i18n';
import * as dessin from '../../noyau/dessin';
import { Axes } from '../../noyau/graphe';
import { type Peintre, type Pt, Rect } from '../../noyau/peintre';
import { Animation, type Bouton, type Bouton_souris, type Choix, type Coche, nombre, type Reglage } from '../base';

const DECADES = 5.0;
const DDM_SATURE = 500.0;
const OR = [212.0, 175.0, 55.0] as const;
const BLEU = [60.0, 110.0, 235.0] as const;
const ROUGE = [225.0, 55.0, 45.0] as const;
const FOND = [14.0, 16.0, 22.0] as const;
export const COMPARAISONS = ['parfait', 'disque', 'hubble'] as const;
export const CHAMPS = [8, 16, 32] as const;

const borne = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

export function eclat_log(v: number): number {
  return borne((Math.log10(Math.max(v, 1e-30)) + DECADES) / DECADES, 0.0, 1.0);
}

export function couleur_tache(t: number): [number, number, number] {
  t = borne(t, 0, 1);
  return [255.0 * borne(1.6 * t, 0, 1), 255.0 * borne(1.6 * t - 0.45, 0, 1), 255.0 * borne(2.2 * t - 1.2, 0, 1)];
}

export function couleur_pupille(t: number, ddm: number): [number, number, number] {
  const a = borne(ddm / DDM_SATURE, -1.0, 1.0);
  const tt = borne(t, 0, 1);
  const out: [number, number, number] = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const base = a < 0 ? OR[k]! * (1 + a) - BLEU[k]! * a : OR[k]! * (1 - a) + ROUGE[k]! * a;
    out[k] = FOND[k]! + (base - FOND[k]!) * tt;
  }
  return out;
}

export type Toile = HTMLCanvasElement | OffscreenCanvas;
/** Image n × n (ligne 0 = en bas) à partir d'une fonction couleur ; null hors navigateur (tests). */
export function toile_rgb(n: number, couleur: (k: number) => [number, number, number]): Toile | null {
  if (typeof document === 'undefined' && typeof OffscreenCanvas === 'undefined') return null;
  let c: Toile;
  if (typeof OffscreenCanvas !== 'undefined') c = new OffscreenCanvas(n, n);
  else {
    c = document.createElement('canvas');
    c.width = c.height = n;
  }
  const ctx = c.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) return null;
  const im = ctx.createImageData(n, n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const [r, g, b] = couleur(i * n + j);
      const o = 4 * ((n - 1 - i) * n + j);
      im.data[o] = borne(r, 0, 255);
      im.data[o + 1] = borne(g, 0, 255);
      im.data[o + 2] = borne(b, 0, 255);
      im.data[o + 3] = 255;
    }
  ctx.putImageData(im, 0, 0);
  return c;
}

export function mas_texte(x: number): string {
  if (x >= 1000.0) return `${nombre(x / 1000.0, x < 10000 ? 2 : 1)}″`;
  return `${nombre(x, x < 100 ? 1 : 0)} mas`;
}

export class Jwst extends Animation {
  static override ID = 'jwstmirrors';
  static override ANIMEE = false;

  montage!: Choix;
  miroir!: Choix;
  comparer!: Choix;
  champ!: Choix;
  lam!: Reglage;
  segment!: Reglage;
  c_present!: Coche;
  piston!: Reglage;
  tip!: Reglage;
  tilt!: Reglage;
  b_phaser!: Bouton;
  sigma!: Reglage;
  b_hasard!: Bouton;
  c_secondaire!: Coche;
  decal_x!: Reglage;
  decal_y!: Reglage;
  rotation!: Reglage;
  largeur!: Reglage;
  c_etirer!: Coche;
  presents: boolean[] = [];
  pistons: number[] = [];
  tips: number[] = [];
  tilts: number[] = [];
  private graine = 0;
  seg = 0;
  private silence = false;
  private caches = new Map<string, [string, unknown]>();
  private ax_pupille: Axes | null = null;
  private ax_trajet: Axes[] = [];

  override construire(): void {
    this.montage = this.choix('montage', [['anim_jwstmirrors_m_trajet', 'trajet'], ['anim_jwstmirrors_m_pupille', 'pupille']], 'trajet');
    this.miroir = this.choix('miroir', J.CLES.map((k) => ['anim_jwstmirrors_mi_' + k, k] as [string, string]), 'primaire');
    this.comparer = this.choix('comparer', COMPARAISONS.map((k) => ['anim_jwstmirrors_c_' + k, k] as [string, string]), 'hubble');
    this.champ = this.choix('champ', CHAMPS.map((c) => [`anim_jwstmirrors_ch_${c}`, c] as [string, number]), 32);
    this.lam = this.curseur('lambda', P.LAMBDA_MIN, P.LAMBDA_MAX, P.LAMBDA_STREHL, { dec: 2, unite: 'µm', log: true });
    this.segment = this.curseur('segment', 1.0, P.N_SEGMENTS, 1.0, { dec: 0 });
    this.c_present = this.coche('present', true);
    this.piston = this.curseur('piston', -1000.0, 1000.0, 0.0, { dec: 0, unite: 'nm' });
    this.tip = this.curseur('tip', -2000.0, 2000.0, 0.0, { dec: 0, unite: 'nm' });
    this.tilt = this.curseur('tilt', -2000.0, 2000.0, 0.0, { dec: 0, unite: 'nm' });
    this.b_phaser = this.bouton('anim_jwstmirrors_phaser', () => this.phaser());
    this.sigma = this.curseur('sigma', 0.0, 500.0, 30.0, { dec: 0, unite: 'nm' });
    this.b_hasard = this.bouton('anim_jwstmirrors_hasard', () => this.hasard());
    this.c_secondaire = this.coche('secondaire', true);
    this.decal_x = this.curseur('decal_x', -1.5, 1.5, 0.0, { dec: 2, unite: 'm' });
    this.decal_y = this.curseur('decal_y', -1.5, 1.5, 0.0, { dec: 2, unite: 'm' });
    this.rotation = this.curseur('rotation', -180.0, 180.0, 0.0, { dec: 0, unite: '°' });
    this.largeur = this.curseur('largeur', 0.0, 0.4, P.LARGEUR_BRAS, { dec: 3, unite: 'm' });
    this.c_etirer = this.coche('etirer', true);
    this.silence = false;
    this.caches = new Map();
    this.etat_initial();
    this.ecrire_segment();
    this.montage.currentIndexChanged.connect(() => this.reglagesUtiles());
    this.reglagesUtiles();
  }

  override etat_initial(): void {
    this.presents = new Array<boolean>(P.N_SEGMENTS).fill(true);
    this.pistons = new Array<number>(P.N_SEGMENTS).fill(0);
    this.tips = new Array<number>(P.N_SEGMENTS).fill(0);
    this.tilts = new Array<number>(P.N_SEGMENTS).fill(0);
    this.graine = 0;
    if (this.segment) this.seg = Math.round(this.segment.value()) - 1;
  }

  trajet(): boolean {
    return this.montage.currentData() === 'trajet';
  }

  private reglagesUtiles(): void {
    const t = this.trajet();
    this.miroir.setVisible(t);
    for (const w of [this.comparer, this.champ, this.lam, this.segment, this.c_present, this.piston, this.tip, this.tilt, this.b_phaser, this.sigma, this.b_hasard, this.c_secondaire, this.decal_x, this.decal_y, this.rotation, this.largeur, this.c_etirer])
      w.setVisible(!t);
  }

  // ------------------------------------------------------------ état des segments
  private ecrire_segment(): void {
    const k = this.seg;
    this.presents[k] = this.c_present.isChecked();
    this.pistons[k] = this.piston.value();
    this.tips[k] = this.tip.value();
    this.tilts[k] = this.tilt.value();
  }

  private lire_segment(): void {
    const k = this.seg;
    this.silence = true;
    try {
      this.c_present.setChecked(this.presents[k]!);
      this.piston.setValue(this.pistons[k]!);
      this.tip.setValue(this.tips[k]!);
      this.tilt.setValue(this.tilts[k]!);
    } finally {
      this.silence = false;
    }
  }

  choisir_segment(k: number): void {
    this.segment.setValue(k + 1);
  }

  phaser(): void {
    this.etat_initial();
    this.lire_segment();
    this.rafraichir();
  }

  hasard(): void {
    this.graine += 1;
    [this.pistons, this.tips, this.tilts] = P.erreurs_hasard(this.graine, this.sigma.value());
    this.lire_segment();
    this.rafraichir();
  }

  override reinitialiser(): void {
    this.silence = true;
    try {
      super.reinitialiser();
    } finally {
      this.silence = false;
    }
    this.lire_segment();
    this.rafraichir();
  }

  override reglage_change(): void {
    if (this.silence || !this.c_etirer) return;
    const k = Math.round(this.segment.value()) - 1;
    if (k !== this.seg) {
      this.seg = k;
      this.lire_segment();
    } else this.ecrire_segment();
    super.reglage_change();
  }

  // ------------------------------------------------------------ calculs (mis en cache)
  private cache<T>(nom: string, cle: string, calcul: () => T): T {
    const c = this.caches.get(nom);
    if (c && c[0] === cle) return c[1] as T;
    const v = calcul();
    this.caches.set(nom, [cle, v]);
    return v;
  }

  private cle_geometrie(): string {
    return JSON.stringify([this.presents, this.c_secondaire.isChecked(), this.decal_x.value(), this.decal_y.value(), this.rotation.value(), this.largeur.value()]);
  }

  private cle_pupille(): string {
    return JSON.stringify([this.cle_geometrie(), this.pistons, this.tips, this.tilts]);
  }

  private options_geometrie(): P.OptionsJwst {
    return { presents: this.presents, secondaire: this.c_secondaire.isChecked(), decal: [this.decal_x.value(), this.decal_y.value()], rotation: this.rotation.value(), largeur: this.largeur.value() };
  }

  pupille(): P.Pupille {
    return this.cache('pupille', this.cle_pupille(), () => P.jwst({ ...this.options_geometrie(), piston: this.pistons, tip: this.tips, tilt: this.tilts }));
  }

  private cle_comparee(): [string, string] {
    const k = String(this.comparer.currentData());
    if (k === 'parfait') return [k, this.cle_geometrie()];
    if (k === 'disque') return [k, String(Math.round(this.pupille().aire * 1e9) / 1e9)];
    return [k, ''];
  }

  pupille_comparee(): P.Pupille {
    const [k, c] = this.cle_comparee();
    if (k === 'parfait') return this.cache('cmp', k + c, () => P.jwst(this.options_geometrie()));
    if (k === 'disque') return this.cache('cmp', k + c, () => P.disque(2.0 * Math.sqrt(Number(c) / Math.PI)));
    return this.cache('cmp', k, () => P.hubble());
  }

  demi(): number {
    return Math.min(P.N / 2, 4 * Number(this.champ.currentData()));
  }

  tache(): Float64Array {
    const lam = this.lam.value(),
      d = this.demi();
    return this.cache('tache', `${this.cle_pupille()}|${lam}|${d}`, () => P.psf(this.pupille(), lam, d));
  }

  tache_comparee(): Float64Array {
    const lam = this.lam.value(),
      d = this.demi();
    return this.cache('tache_cmp', `${this.cle_comparee().join('|')}|${lam}|${d}`, () => P.psf(this.pupille_comparee(), lam, d));
  }

  // ------------------------------------------------------------ valeurs
  override valeurs(): [string, string][] {
    if (this.trajet()) {
      const c = J.chaine();
      const k = String(this.miroir.currentData());
      return [
        [tr('anim_jwstmirrors_v_role'), tr('anim_jwstmirrors_role_' + k)],
        [tr('anim_jwstmirrors_v_f1'), `${nombre(c.f1, 2)} m`],
        [tr('anim_jwstmirrors_v_efl12'), tr('anim_jwstmirrors_publie', { v: nombre(c.efl12, 1), p: nombre(J.EFL_PRIMAIRE_SECONDAIRE_PUBLIEE, 1) })],
        [tr('anim_jwstmirrors_v_efl'), tr('anim_jwstmirrors_publie', { v: nombre(c.efl, 1), p: nombre(J.EFL_PUBLIEE, 1) })],
        [tr('anim_jwstmirrors_v_fnombre'), `f/${nombre(c.f_nombre, 1)}`],
      ];
    }
    const lam = this.lam.value();
    const p = this.pupille();
    const s = P.strehl(this.tache());
    const q = this.pupille_comparee();
    return [
      [tr('anim_jwstmirrors_v_ld'), mas_texte(P.lambda_sur_d_mas(lam, 6.5))],
      [tr('anim_jwstmirrors_v_strehl'), nombre(s, 3)],
      [tr('anim_jwstmirrors_v_marechal'), nombre(P.marechal(p, lam), 3)],
      [tr('anim_jwstmirrors_v_sigma'), `${nombre(p.sigma_ddm(), 0)} nm`],
      [tr('anim_jwstmirrors_v_aire'), tr('anim_jwstmirrors_aire', { a: nombre(p.aire, 2), n: this.presents.filter((x) => x).length })],
      [tr('anim_jwstmirrors_v_deq'), `${nombre(2.0 * Math.sqrt(p.aire / Math.PI), 2)} m`],
      [tr('anim_jwstmirrors_v_pic'), nombre(q.aire > 0 ? s * (p.aire / q.aire) ** 2 : 0.0, 2)],
      [tr('anim_jwstmirrors_v_pixel'), mas_texte(P.pixel_mas(lam))],
    ];
  }

  // ------------------------------------------------------------ souris
  override presser(pos: Pt, _b: Bouton_souris): boolean {
    if (this.trajet()) {
      for (const ax of this.ax_trajet) {
        if (ax.r.contains(pos)) {
          const k = this.miroir_sous(ax, pos);
          if (k !== null) {
            this.miroir.setCurrentIndex(this.miroir.findData(k));
            return true;
          }
        }
      }
      return false;
    }
    const ax = this.ax_pupille;
    if (ax === null || !ax.r.contains(pos)) return false;
    const k = P.segment_sous(ax.x_de_px(pos.x), ax.y_de_px(pos.y));
    if (k !== null) this.choisir_segment(k);
    return true;
  }

  override doubleClic(pos: Pt): boolean {
    if (this.trajet()) return false;
    const ax = this.ax_pupille;
    if (ax === null || !ax.r.contains(pos)) return false;
    const k = P.segment_sous(ax.x_de_px(pos.x), ax.y_de_px(pos.y));
    if (k === null) return false;
    this.choisir_segment(k);
    this.c_present.setChecked(!this.presents[k]);
    return true;
  }

  private miroir_sous(ax: Axes, pos: Pt): string | null {
    let meilleur: string | null = null,
      dmin = 12.0;
    for (const k of J.CLES)
      for (const [z, y] of Jwst.points_miroir(k)) {
        const d = Math.hypot(ax.px(z) - pos.x, ax.py(y) - pos.y);
        if (d < dmin) {
          meilleur = k;
          dmin = d;
        }
      }
    return meilleur;
  }

  private static points_miroir(k: string): [number, number][] {
    if (k === 'instruments') {
      const z = J.chaine().z_foyer;
      const out: [number, number][] = [];
      for (const dz of [-0.3, 0.0, 0.3]) for (const dy of [-0.3, 0.0, 0.3]) out.push([z + dz, dy]);
      return out;
    }
    return J.profil(k, 21).flat();
  }

  // ------------------------------------------------------------ dessin
  override dessiner(p: Peintre, rect: Rect): void {
    if (this.trajet()) this.dessiner_trajet(p, rect);
    else this.dessiner_pupille(p, rect);
  }

  private dessiner_trajet(p: Peintre, rect: Rect): void {
    const z = dessin.zones(rect, 2, 0.9);
    this.ax_trajet = [];
    this.vue_trajet(p, dessin.cadre(p, z[0]!, tr('anim_jwstmirrors_t_ensemble')), -3.0, 9.6, 3.9);
    this.vue_trajet(p, dessin.cadre(p, z[1]!, tr('anim_jwstmirrors_t_coeur')), -2.6, 2.0, 0.5);
  }

  private vue_trajet(p: Peintre, r: Rect, z0: number, z1: number, ydemi: number): void {
    if (r.w < 60 || r.h < 60) return;
    const ax = new Axes(r, z0, z1, -ydemi, ydemi, false, false, [40, 6, 8, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_jwstmirrors_axe_v1'), titre_y: tr('anim_jwstmirrors_axe_v3'), fmt_x: (v) => nombre(v, 1), fmt_y: (v) => nombre(v, ydemi < 1 ? 2 : 0) });
    this.ax_trajet.push(ax);
    const c = J.chaine();
    p.save();
    p.setClipRect(ax.r);
    const hs: number[] = [];
    for (const h of [3.2, 2.4, 1.6, 0.9]) hs.push(h, -h);
    const couleurs = ['accent1', 'accent1', 'accent2', 'accent2', 'accent3', 'meridien'];
    for (const h of hs) {
      const pts = J.rayon(h);
      for (let i = 0; i < pts.length - 1; i++) {
        p.setPen(dessin.stylo(couleurs[Math.min(i, couleurs.length - 1)]!, 1.1, 0.75));
        p.drawLineP(ax.pt(...pts[i]!), ax.pt(...pts[i + 1]!));
      }
    }
    const sel = String(this.miroir.currentData());
    for (const k of J.CLES.slice(0, -1)) {
      p.setPen(dessin.stylo(k === sel ? 'texte' : 'soleil', k === sel ? 4.0 : 2.6));
      for (const morceau of J.profil(k, 41)) for (let i = 0; i < morceau.length - 1; i++) p.drawLineP(ax.pt(...morceau[i]!), ax.pt(...morceau[i + 1]!));
    }
    const zf = c.z_foyer;
    const a = ax.pt(zf - 0.45, 0.32),
      b = ax.pt(zf + 0.25, -0.32);
    p.setPen(dessin.stylo(sel === 'instruments' ? 'texte' : 'doux', sel === 'instruments' ? 2.0 : 1.2, null, sel !== 'instruments'));
    p.setBrush(null);
    p.drawRect(new Rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y)));
    for (const [zz, cle] of [[c.z_inter, 'anim_jwstmirrors_foyer_inter'], [zf, 'anim_jwstmirrors_foyer_final']] as [number, string][]) {
      dessin.disque(p, ax.px(zz), ax.py(0.0), 3.0, 'accent2');
      if (ydemi < 1.0) dessin.etiquette(p, ax.px(zz), ax.py(0.0) - 6, tr(cle), 'doux');
    }
    p.restore();
    for (const k of J.CLES) {
      const [zc, yc] = Jwst.position_nom(k, c, ydemi);
      if (ax.x0 <= zc && zc <= ax.x1) dessin.texte(p, ax.px(zc), ax.py(yc), tr('anim_jwstmirrors_n_' + k), k === sel ? 'texte' : 'doux', { fond: true });
    }
  }

  private static position_nom(k: string, c: J.Chaine, ydemi: number): [number, number] {
    if (k === 'primaire') return [0.5, ydemi > 1 ? 0.86 * ydemi : 0.42];
    if (k === 'secondaire') return [7.2, 0.62];
    if (k === 'tertiaire') return [-0.8, ydemi < 1 ? -0.82 * ydemi : -0.9];
    if (k === 'fsm') return [1.05, ydemi < 1 ? 0.2 : -1.5];
    return [c.z_foyer, ydemi < 1 ? 0.42 : 1.0];
  }

  private dessiner_pupille(p: Peintre, rect: Rect): void {
    const z = dessin.zones(rect, 4, 0.8);
    const lam = this.lam.value();
    this.panneau_pupille(p, dessin.cadre(p, z[0]!, tr('anim_jwstmirrors_t_pupille')));
    this.panneau_tache(p, dessin.cadre(p, z[1]!, tr('anim_jwstmirrors_t_tache', { l: nombre(lam, 2) })), this.tache());
    this.panneau_tache(p, dessin.cadre(p, z[2]!, tr('anim_jwstmirrors_t_compare', { c: tr('anim_jwstmirrors_c_' + String(this.comparer.currentData())) })), this.tache_comparee());
    this.panneau_profils(p, dessin.cadre(p, z[3]!, tr('anim_jwstmirrors_t_profils')));
  }

  private static carre(r: Rect, marge_g = 40.0, marge_b = 30.0): Rect {
    const cote = Math.max(10.0, Math.min(r.w - marge_g - 6.0, r.h - marge_b - 4.0));
    const x = r.x + marge_g + (r.w - marge_g - 6.0 - cote) / 2.0;
    return new Rect(x - marge_g, r.y, cote + marge_g + 6.0, cote + marge_b + 4.0);
  }

  private image(p: Peintre, ax: Axes, t: Toile | null): void {
    if (!t) return;
    const ctx = p.ctx as CanvasRenderingContext2D;
    const lisse = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    p.drawImage(ax.r.x, ax.r.y, t, ax.r.w, ax.r.h);
    ctx.imageSmoothingEnabled = lisse;
  }

  private panneau_pupille(p: Peintre, r: Rect): void {
    this.ax_pupille = null;
    if (r.w < 60 || r.h < 60) return;
    const pp = this.pupille();
    const demi = (P.M / 2) * P.PAS;
    const ax = new Axes(Jwst.carre(r), -demi, demi, -demi, demi, false, false, [40, 2, 6, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_jwstmirrors_axe_m'), grille: false, fmt_x: (v) => nombre(v, 0), fmt_y: (v) => nombre(v, 0), n_x: 5, n_y: 5 });
    this.ax_pupille = ax;
    p.save();
    const ddm = pp.ddm_carte();
    this.image(p, ax, toile_rgb(P.M, (k) => couleur_pupille(pp.t[k]!, ddm[k]!)));
    const [cx, cy] = P.CENTRES[this.seg]!;
    const rh = P.SEGMENT_PLATS / Math.sqrt(3.0);
    const poly: Pt[] = [];
    for (let i = 0; i < 6; i++) poly.push(ax.pt(cx + rh * Math.cos((Math.PI / 3) * i), cy + rh * Math.sin((Math.PI / 3) * i)));
    p.setPen(dessin.stylo('texte', 2.0));
    p.setBrush(null);
    p.drawPolygon(poly);
    dessin.police(p, 0.8);
    P.CENTRES.forEach(([x, y], k) => dessin.texte(p, ax.px(x), ax.py(y) + 4, String(k + 1), k === this.seg ? 'texte' : 'doux', { alpha: 0.8 }));
    dessin.police(p, 1 / 0.8);
    p.restore();
  }

  private panneau_tache(p: Peintre, r: Rect, I: Float64Array): void {
    if (r.w < 60 || r.h < 60) return;
    const demi = this.demi() * P.pixel_mas(this.lam.value());
    const ax = new Axes(Jwst.carre(r), -demi, demi, -demi, demi, false, false, [40, 2, 6, 30]).avec(p);
    const fmt = demi >= 1000 ? (v: number) => nombre(v / 1000.0, 1) : (v: number) => nombre(v, 0);
    ax.fond(p, { titre_x: tr(demi >= 1000 ? 'anim_jwstmirrors_axe_sec' : 'anim_jwstmirrors_axe_mas'), grille: false, fmt_x: fmt, fmt_y: fmt, n_x: 4, n_y: 4 });
    const etirer = this.c_etirer.isChecked();
    const L = 2 * this.demi();
    p.save();
    this.image(p, ax, toile_rgb(L, (k) => couleur_tache(etirer ? eclat_log(I[k]!) : borne(I[k]!, 0, 1))));
    p.restore();
  }

  private panneau_profils(p: Peintre, r: Rect): void {
    if (r.w < 60 || r.h < 60) return;
    const lam = this.lam.value();
    const pix = P.pixel_mas(lam);
    const a = P.moyenne_azimutale(this.tache());
    const b = P.moyenne_azimutale(this.tache_comparee());
    const xmax = this.demi() * pix;
    const ax = new Axes(r, 0.0, xmax, 10 ** -DECADES, 1.2, false, true, [46, 6, 10, 30]).avec(p);
    const fmt = xmax >= 1000 ? (v: number) => nombre(v / 1000.0, 1) : (v: number) => nombre(v, 0);
    ax.fond(p, { titre_x: tr(xmax >= 1000 ? 'anim_jwstmirrors_axe_rayon_sec' : 'anim_jwstmirrors_axe_rayon_mas'), titre_y: tr('anim_jwstmirrors_axe_intensite'), fmt_x: fmt });
    ax.courbe(b.map(([k, v]) => [k * pix, Math.max(v, 1e-30)] as [number, number]), 'accent2', 1.5, 0.9, true);
    ax.courbe(a.map(([k, v]) => [k * pix, Math.max(v, 1e-30)] as [number, number]), 'accent1', 2.2);
    ax.verticale(1.22 * P.lambda_sur_d_mas(lam, 6.5), 'doux', 1.0);
    const xl = ax.r.left + 0.68 * ax.r.w;
    dessin.texte(p, xl, ax.r.top + 12, tr('anim_jwstmirrors_legende_jwst'), 'accent1', { fond: true });
    dessin.texte(p, xl, ax.r.top + 30, tr('anim_jwstmirrors_c_' + String(this.comparer.currentData())), 'accent2', { fond: true });
  }
}
