/**
 * Synthèse d'ouverture (interférométrie radio) : chaque couple d'antennes mesure un point du plan de Fourier (u, v) ;
 * la rotation de la Terre étire ces points en arcs d'ellipses ; dirty beam, dirty image, CLEAN.  Second montage :
 * l'optique de Fourier.  Inspiré des simulateurs de synthèse d'ouverture utilisés en cours (dont APSYNSIM) ; code
 * propre.  Jumeau de `animations/synthese.py` de Coupole (calculs : `calc/synthese.ts`).
 */
import * as S from '../../calc/synthese';
import { tr } from '../../i18n/i18n';
import * as dessin from '../../noyau/dessin';
import { Axes } from '../../noyau/graphe';
import { type Peintre, Pt, Rect } from '../../noyau/peintre';
import { Animation, type Bouton, type Bouton_souris, type Choix, type Coche, nombre, type Reglage } from '../base';

const N = S.N_GRILLE;
const NITER_MAX = 500;
const GAIN_CLEAN = 0.1;
const MAX_ANTENNES = 40;
const MIN_ANTENNES = 2;

const ARRETS = [0.0, 0.15, 0.35, 0.5, 0.65, 0.85, 1.0];
const COULEURS: [number, number, number][] = [
  [0, 0, 96], [0, 48, 200], [0, 170, 230], [70, 215, 120], [235, 225, 45], [240, 110, 25], [150, 0, 0],
];

export function angle_texte(x: number): string {
  if (!Number.isFinite(x)) return '∞';
  if (x < 0.1) return `${nombre(x * 1000.0, x * 1000.0 < 10 ? 1 : 0)} mas`;
  if (x < 60.0) return `${nombre(x, x < 1 ? 2 : x < 10 ? 1 : 0)}″`;
  if (x < 3600.0) {
    const m = x / 60.0;
    return `${nombre(m, m < 10 ? 1 : 0)}′`;
  }
  const d = x / 3600.0;
  return `${nombre(d, d < 10 ? 1 : 0)}°`;
}

export function km_texte(x: number): string {
  if (x < 1.0) return `${nombre(x * 1000.0, 0)} m`;
  return `${nombre(x, x < 10 ? 2 : 1)} km`;
}

function couleur(t: number): [number, number, number] {
  t = Math.max(0, Math.min(1, t));
  for (let k = 1; k < ARRETS.length; k++) {
    if (t <= ARRETS[k]!) {
      const f = (t - ARRETS[k - 1]!) / (ARRETS[k]! - ARRETS[k - 1]!);
      const a = COULEURS[k - 1]!,
        b = COULEURS[k]!;
      return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2])];
    }
  }
  return COULEURS[COULEURS.length - 1]!;
}

/** Étirement des images modèles (valeurs positives à une puissance : les régions faibles ressortent). */
export function etirer(a: S.Image, puissance = 0.5): S.Image {
  let m = 0;
  for (let k = 0; k < a.length; k++) m = Math.max(m, a[k]!);
  if (!(m > 0)) return a;
  const out = new Float64Array(a.length);
  for (let k = 0; k < a.length; k++) out[k] = Math.max(0, a[k]! / m) ** puissance;
  return out;
}

export function apercu_modele(img: S.Image): S.Image {
  return etirer(S.convoluer(img, S.gaussienne_centree(N, 2.0)), 0.6);
}

type Toile = HTMLCanvasElement | OffscreenCanvas;
/** Image n × n (y vers le haut ; l'est à gauche si ciel) ; null hors navigateur (tests). */
function toile_image(arr: S.Image, mode: 'couleur' | 'gris', ciel: boolean, attenue: S.Image | null = null): Toile | null {
  if (typeof document === 'undefined' && typeof OffscreenCanvas === 'undefined') return null;
  let c: Toile;
  if (typeof OffscreenCanvas !== 'undefined') c = new OffscreenCanvas(N, N);
  else {
    c = document.createElement('canvas');
    c.width = c.height = N;
  }
  const ctx = c.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) return null;
  let lo = Infinity,
    hi = -Infinity;
  for (let k = 0; k < arr.length; k++) {
    lo = Math.min(lo, arr[k]!);
    hi = Math.max(hi, arr[k]!);
  }
  const im = ctx.createImageData(N, N);
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const k = i * N + j;
      let t = hi > lo ? (arr[k]! - lo) / (hi - lo) : 0;
      if (attenue && !(attenue[k]! > 0)) t *= 0.3;
      const [r, g, b] = mode === 'gris' ? [255 * t, 255 * t, 255 * t] : couleur(t);
      const y = N - 1 - i,
        x = ciel ? N - 1 - j : j;
      const o = 4 * (y * N + x);
      im.data[o] = r;
      im.data[o + 1] = g;
      im.data[o + 2] = b;
      im.data[o + 3] = 255;
    }
  ctx.putImageData(im, 0, 0);
  return c;
}

interface Calcul {
  e: S.Echantillons;
  C: S.Image;
  hors: number;
  B: S.Image;
  lobe: [Uint8Array, boolean, number, number];
  vu: S.Image;
  apercu: S.Image;
  sale: S.Image;
  bmin: number;
  bmax: number;
  res: number;
  pix: number;
  clean?: [S.Image, S.Image, number, S.Image];
  lisse?: S.Image;
}

export class Synthese extends Animation {
  static override ID = 'aperturesynthesis';

  montage!: Choix;
  reseau!: Choix;
  modele!: Choix;
  lat!: Reglage;
  dec!: Reglage;
  h0!: Reglage;
  h1!: Reglage;
  lam!: Reglage;
  champ!: Reglage;
  diametre!: Reglage;
  ponderation!: Choix;
  robuste!: Reglage;
  c_primaire!: Coche;
  c_clean!: Coche;
  niter!: Reglage;
  b_ajouter!: Bouton;
  b_retirer!: Bouton;
  masque!: Choix;
  rayon!: Reglage;
  fu!: Reglage;
  fv!: Reglage;
  antennes: S.Antenne[] = [];
  h_cour: number | null = null;
  private pause = 0.0;
  private tirage = new S.Aleatoire(4242);
  private reseau_applique: unknown = 'trois';
  private caches = new Map<string, [string, unknown]>();
  private ax_reseau: Axes | null = null;
  private ax_spectre: Axes | null = null;
  private etendue_figee: number | null = null;

  override construire(): void {
    this.montage = this.choix('montage', [['anim_aperturesynthesis_m_synthese', 'synthese'], ['anim_aperturesynthesis_m_fourier', 'fourier']], 'synthese');
    this.reseau = this.choix('reseau', S.RESEAUX.map((k) => ['anim_aperturesynthesis_r_' + k, k] as [string, string]), 'trois');
    this.modele = this.choix('modele', S.MODELES.map((k) => ['anim_aperturesynthesis_o_' + k, k] as [string, string]), 'point');
    this.lat = this.curseur('lat', -90.0, 90.0, 45.0, { dec: 1, unite: '°' });
    this.dec = this.curseur('dec', -90.0, 90.0, 45.0, { dec: 1, unite: '°' });
    this.h0 = this.curseur('h0', -12.0, 12.0, -4.0, { dec: 2, unite: 'h' });
    this.h1 = this.curseur('h1', -12.0, 12.0, 4.0, { dec: 2, unite: 'h' });
    this.lam = this.curseur('lambda', 0.3, 3000.0, 100.0, { dec: 1, unite: 'mm', log: true });
    this.champ = this.curseur('champ', 10.0, 3000.0, 100.0, { dec: 0, unite: '″', log: true });
    this.diametre = this.curseur('diametre', 1.0, 100.0, S.D_ANTENNE, { dec: 1, unite: 'm', log: true });
    this.ponderation = this.choix('ponderation', S.PONDERATIONS.map((k) => ['anim_aperturesynthesis_p_' + k, k] as [string, string]), 'naturelle');
    this.robuste = this.curseur('robuste', -2.0, 2.0, 0.0, { dec: 1 });
    this.c_primaire = this.coche('primaire', false);
    this.c_clean = this.coche('clean', false);
    this.niter = this.curseur('niter', 0.0, NITER_MAX, 200.0, { dec: 0 });
    this.b_ajouter = this.bouton('anim_aperturesynthesis_ajouter', () => this.ajouter());
    this.b_retirer = this.bouton('anim_aperturesynthesis_retirer', () => this.retirer());
    this.masque = this.choix('masque', S.MASQUES.map((k) => ['anim_aperturesynthesis_k_' + k, k] as [string, string]), 'centre');
    this.rayon = this.curseur('rayon', 1.0, 63.0, 8.0, { dec: 0 });
    this.fu = this.curseur('fu', -40.0, 40.0, 4.0, { dec: 0 });
    this.fv = this.curseur('fv', -40.0, 40.0, 0.0, { dec: 0 });
    this.reseau_applique = this.reseau.currentData();
    this.antennes = S.reseau(String(this.reseau_applique));
    this.etat_initial();
    this.montage.currentIndexChanged.connect(() => this.reglagesUtiles());
    this.reglagesUtiles();
  }

  override etat_initial(): void {
    this.h_cour = null;
    this.pause = 0.0;
    this.tirage = new S.Aleatoire(4242);
    if (this.reseau) {
      this.reseau_applique = this.reseau.currentData();
      this.antennes = S.reseau(String(this.reseau_applique));
    }
  }

  fourier(): boolean {
    return this.montage.currentData() === 'fourier';
  }

  private reglagesUtiles(): void {
    const f = this.fourier();
    for (const w of [this.reseau, this.lat, this.dec, this.h0, this.h1, this.lam, this.diametre, this.ponderation, this.robuste, this.c_primaire, this.c_clean, this.niter, this.b_ajouter, this.b_retirer])
      w.setEnabled(!f);
    for (const w of [this.masque, this.rayon, this.fu, this.fv]) w.setVisible(f);
  }

  override reglage_change(): void {
    if (this.reseau) {
      const k = this.reseau.currentData();
      if (k !== this.reseau_applique) {
        this.reseau_applique = k;
        this.antennes = S.reseau(String(k));
      }
    }
    super.reglage_change();
  }

  // ------------------------------------------------------------ antennes
  ajouter(): void {
    if (this.antennes.length >= MAX_ANTENNES) return;
    const e = this.etendue();
    const x = (2.0 * this.tirage.suivant() - 1.0) * 0.8 * e;
    const y = (2.0 * this.tirage.suivant() - 1.0) * 0.8 * e;
    this.antennes = [...this.antennes, [x, y]];
    this.rafraichir();
  }

  retirer(): void {
    if (this.antennes.length > MIN_ANTENNES) {
      this.antennes = this.antennes.slice(0, -1);
      this.rafraichir();
    }
  }

  private etendue(): number {
    if (this.etendue_figee !== null) return this.etendue_figee;
    let m = 0.4;
    for (const [e, n] of this.antennes) m = Math.max(m, Math.abs(e), Math.abs(n));
    return m * 1.25;
  }

  private antenne_sous(pos: Pt): number | null {
    const ax = this.ax_reseau;
    if (ax === null || !ax.r.contains(pos)) return null;
    let meilleur: number | null = null,
      dmin = 10.0;
    this.antennes.forEach(([e, n], i) => {
      const d = Math.hypot(ax.px(e) - pos.x, ax.py(n) - pos.y);
      if (d < dmin) {
        meilleur = i;
        dmin = d;
      }
    });
    return meilleur;
  }

  override presser(pos: Pt, _b: Bouton_souris): boolean {
    if (this.fourier()) {
      const ax = this.ax_spectre;
      if (ax !== null && ax.r.contains(pos)) {
        this._glisse = (q) => this.choisir_point(q);
        this.choisir_point(pos);
        return true;
      }
      return false;
    }
    const i = this.antenne_sous(pos);
    if (i === null) return false;
    this.etendue_figee = this.etendue();
    this._glisse = (q) => this.deplacer(i, q);
    return true;
  }

  private deplacer(i: number, pos: Pt): void {
    const ax = this.ax_reseau!;
    const e = this.etendue();
    const x = Math.max(-e, Math.min(e, ax.x_de_px(pos.x)));
    const y = Math.max(-e, Math.min(e, ax.y_de_px(pos.y)));
    if (Number.isFinite(x) && Number.isFinite(y) && i >= 0 && i < this.antennes.length) {
      const a = [...this.antennes];
      a[i] = [x, y];
      this.antennes = a;
    }
  }

  override relacher(pos: Pt): void {
    super.relacher(pos);
    if (this.etendue_figee !== null) {
      this.etendue_figee = null;
      this.rafraichir();
    }
  }

  override doubleClic(pos: Pt): boolean {
    if (this.fourier()) return false;
    const ax = this.ax_reseau;
    if (ax === null || !ax.r.contains(pos)) return false;
    const i = this.antenne_sous(pos);
    if (i !== null) {
      if (this.antennes.length > MIN_ANTENNES) this.antennes = this.antennes.filter((_, k) => k !== i);
    } else if (this.antennes.length < MAX_ANTENNES) {
      const x = ax.x_de_px(pos.x),
        y = ax.y_de_px(pos.y);
      if (Number.isFinite(x) && Number.isFinite(y)) this.antennes = [...this.antennes, [x, y]];
    }
    this.rafraichir();
    return true;
  }

  private choisir_point(pos: Pt): void {
    const ax = this.ax_spectre!;
    const fu = Math.round(ax.x_de_px(Math.max(ax.r.left, Math.min(ax.r.right, pos.x))));
    const fv = Math.round(ax.y_de_px(Math.max(ax.r.top, Math.min(ax.r.bottom, pos.y))));
    this.fu.setValue(Math.max(this.fu.mini, Math.min(this.fu.maxi, fu)));
    this.fv.setValue(Math.max(this.fv.mini, Math.min(this.fv.maxi, fv)));
  }

  // ------------------------------------------------------------ temps
  override avancer(dt: number): void {
    if (this.fourier()) return;
    const h0 = this.h0.value(),
      h1 = this.h1.value();
    if (h1 <= h0) {
      this.h_cour = null;
      return;
    }
    if (this.h_cour === null) {
      this.h_cour = h0;
      this.pause = 0.0;
    } else if (this.pause > 0.0) {
      this.pause -= dt;
      if (this.pause <= 0.0) {
        this.pause = 0.0;
        this.h_cour = h0;
      }
    } else {
      this.h_cour = Math.min(h1, Math.max(h0, this.h_cour) + S.VITESSE_H * dt);
      if (this.h_cour >= h1) this.pause = S.PAUSE_FIN;
    }
  }

  // ------------------------------------------------------------ calculs (mis en cache)
  private cache<T>(nom: string, cle: string, calcul: () => T): T {
    const c = this.caches.get(nom);
    if (c && c[0] === cle) return c[1] as T;
    const v = calcul();
    this.caches.set(nom, [cle, v]);
    return v;
  }

  calcul(): Calcul {
    const lat = this.lat.value(),
      dec = this.dec.value(),
      h0 = this.h0.value(),
      h1 = this.h1.value();
    const lam = this.lam.value(),
      champ = this.champ.value(),
      dia = this.diametre.value();
    const pond = String(this.ponderation.currentData()),
      rob = this.robuste.value();
    const mod = String(this.modele.currentData()),
      prim = this.c_primaire.isChecked();
    const cl = this.c_clean.isChecked(),
      nit = Math.round(this.niter.value());
    const ant = this.antennes;
    const h_fin = this.h_cour;
    const cle_uv = JSON.stringify([ant, lat, dec, h0, h1, lam, h_fin]);
    const k_ch = cle_uv + '|' + champ;
    const k_p = k_ch + '|' + pond + '|' + rob;
    const k_m = [mod, prim, champ, dia, lam].join('|');
    const e = this.cache('uv', cle_uv, () => S.echantillons(ant, lat, dec, h0, h1, lam, h_fin));
    const [C, hors] = this.cache('grille', k_ch, () => S.couverture(e, champ));
    const W = this.cache('poids', k_p, () => S.poids(C, pond, rob));
    const B = this.cache('faisceau', k_p, () => S.faisceau(W));
    const lobe = this.cache('lobe', k_p, () => S.lobe_principal(B));
    const img = this.cache('modele', mod, () => S.modele(mod));
    let vu = img;
    if (prim) {
      const pb = this.cache('primaire', [champ, dia, lam].join('|'), () => S.lobe_primaire(N, champ, dia, lam));
      vu = this.cache('vu', k_m, () => img.map((v, k) => v * pb[k]!));
    }
    const Vm = this.cache('tf_modele', k_m, () => S.tf(vu));
    const apercu = this.cache('apercu', k_m, () => apercu_modele(vu));
    const sale = this.cache('sale', k_p + '|' + k_m, () => S.image_sale(W, Vm));
    const [bmin, bmax] = S.longueurs(ant);
    const res = S.resolution_sec(bmax, lam);
    const pix = champ / N;
    const fwhm_px = lobe[1] && lobe[3] > 0 ? lobe[3] : Number.isFinite(res) ? res / pix : 2.0;
    const out: Calcul = { e, C, hors, B, lobe, vu, apercu, sale, bmin, bmax, res, pix };
    if (cl)
      out.clean = this.cache('clean', k_p + '|' + k_m + '|' + nit, () => {
        const [comp, R, k] = S.clean(sale, B, GAIN_CLEAN, nit);
        const conv = S.convoluer(comp, S.gaussienne_centree(N, fwhm_px));
        const rest = conv.map((v, i) => v + R[i]!);
        return [comp, R, k, rest] as [S.Image, S.Image, number, S.Image];
      });
    else {
      const f = Number.isFinite(res) ? res / pix : 2.0;
      out.lisse = this.cache('lisse', k_m + '|' + f, () => S.convoluer(vu, S.gaussienne_centree(N, f)));
    }
    return out;
  }

  calcul_fourier(): { img: S.Image; V: S.Spectre; masque: S.Image; rec: S.Image; energie: number; apercu: S.Image } {
    const mod = String(this.modele.currentData());
    const mode = String(this.masque.currentData()),
      r = this.rayon.value();
    const img = this.cache('modele', mod, () => S.modele(mod));
    const V = this.cache('tf_brut', mod, () => S.tf(img));
    const m = S.masque_fourier(N, mode, r);
    const rec = this.cache('reconstruit', [mod, mode, r].join('|'), () => S.reconstruire(V, m));
    return { img, V, masque: m, rec, energie: S.energie_gardee(V, m), apercu: this.cache('apercu_f', mod, () => apercu_modele(img)) };
  }

  // ------------------------------------------------------------ valeurs
  override valeurs(): [string, string][] {
    if (this.fourier()) return this.valeurs_fourier();
    const c = this.calcul();
    const n = this.antennes.length;
    const lam = this.lam.value();
    const nm = S.n_mesures(c.e);
    const out: [string, string][] = [
      [tr('anim_aperturesynthesis_v_antennes'), tr('anim_aperturesynthesis_n_bases', { n, b: nombre(S.n_bases(n), 0) })],
      [tr('anim_aperturesynthesis_v_bases'), tr('anim_aperturesynthesis_de_a', { a: km_texte(c.bmin), b: km_texte(c.bmax) })],
      [tr('anim_aperturesynthesis_v_resolution'), angle_texte(c.res)],
      [tr('anim_aperturesynthesis_v_echelle'), angle_texte(S.resolution_sec(c.bmin, lam))],
      [tr('anim_aperturesynthesis_v_champ'), angle_texte(S.champ_primaire_sec(this.diametre.value(), lam))],
    ];
    const nt = c.e.U.length ? c.e.ok.filter((x) => x).length : 0;
    out.push([tr('anim_aperturesynthesis_v_points'), tr('anim_aperturesynthesis_points', { n: nombre(2 * nm, 0), b: nombre(S.n_bases(n), 0), t: nt })]);
    const rmax = (c.bmax * 1000.0) / lam / S.pas_uv(this.champ.value());
    out.push([tr('anim_aperturesynthesis_v_couvert'), `${nombre(100.0 * S.fraction_couverte(c.C, rmax), 1)} %`]);
    const borne = c.lobe[1],
      second = c.lobe[2];
    if (nm === 0) out.push([tr('anim_aperturesynthesis_v_lobe'), tr('anim_aperturesynthesis_aucune')]);
    else {
      out.push([tr('anim_aperturesynthesis_v_lobe'), borne ? angle_texte(c.lobe[3] * c.pix) : tr('anim_aperturesynthesis_non_borne')]);
      out.push([tr('anim_aperturesynthesis_v_second'), `${nombre(100.0 * second, 0)} %`]);
    }
    out.push([tr('anim_aperturesynthesis_v_heure'), this.texte_heure()]);
    if (c.hors) out.push([tr('anim_aperturesynthesis_v_hors'), `${nombre((100.0 * c.hors) / Math.max(1, 2 * nm), 0)} %`]);
    if (c.clean) {
      let f = 0.0;
      for (const v of c.clean[0]) f += v;
      out.push([tr('anim_aperturesynthesis_v_clean'), tr('anim_aperturesynthesis_clean_res', { k: c.clean[2], f: nombre(f, 2) })]);
    }
    return out;
  }

  private texte_heure(): string {
    const h0 = this.h0.value(),
      h1 = this.h1.value();
    const lat = this.lat.value(),
      dec = this.dec.value();
    if (S.heures_levee(lat, dec, h0, Math.max(h0, h1)) === 0.0) return tr('anim_aperturesynthesis_couchee');
    if (h1 <= h0) return tr('anim_aperturesynthesis_instantane', { h: nombre(h0, 1) });
    if (this.h_cour !== null) return tr('anim_aperturesynthesis_h_courant', { h: nombre(this.h_cour, 1), a: nombre(h0, 1), b: nombre(h1, 1) });
    return tr('anim_aperturesynthesis_plage', { a: nombre(h0, 1), b: nombre(h1, 1), d: nombre(h1 - h0, 1) });
  }

  private valeurs_fourier(): [string, string][] {
    const c = this.calcul_fourier();
    const champ = this.champ.value(),
      r = this.rayon.value(),
      mode = String(this.masque.currentData());
    const fu = Math.round(this.fu.value()),
      fv = Math.round(this.fv.value());
    const out: [string, string][] = [[tr('anim_aperturesynthesis_v_garde'), tr('anim_aperturesynthesis_garde_' + mode, { r: nombre(r, 0) })]];
    if (mode !== 'tout') out.push([tr('anim_aperturesynthesis_v_' + (mode === 'centre' ? 'fin' : 'grand')), angle_texte(S.periode_franges(champ, r, 0.0))]);
    out.push([tr('anim_aperturesynthesis_v_energie'), `${nombre(100.0 * c.energie, 1)} %`]);
    out.push([tr('anim_aperturesynthesis_v_point'), tr('anim_aperturesynthesis_point_fu', { u: fu, v: fv })]);
    if (fu || fv)
      out.push([tr('anim_aperturesynthesis_v_periode'), tr('anim_aperturesynthesis_periode', { p: angle_texte(S.periode_franges(champ, fu, fv)), a: nombre(S.orientation_franges(-fu, fv), 0) }) /* à l'écran, l'est (x > 0) est à gauche */]);
    else out.push([tr('anim_aperturesynthesis_v_periode'), tr('anim_aperturesynthesis_fond_uniforme')]);
    return out;
  }

  // ------------------------------------------------------------ dessin
  private static grille(rect: Rect, n: number, rapports: [number, number][]): Rect[] {
    const w = rect.w,
      h = rect.h;
    let cols = 1;
    for (const [c, seuil] of rapports)
      if (w / Math.max(1.0, h) >= seuil) {
        cols = c;
        break;
      }
    const lignes = Math.ceil(n / cols);
    const lw = w / cols,
      lh = h / lignes;
    const out: Rect[] = [];
    for (let i = 0; i < n; i++) out.push(new Rect(rect.x + (i % cols) * lw, rect.y + Math.floor(i / cols) * lh, lw, lh));
    return out;
  }

  override dessiner(p: Peintre, rect: Rect): void {
    if (this.fourier()) {
      this.dessiner_fourier(p, rect);
      return;
    }
    const c = this.calcul();
    const z = Synthese.grille(rect, 6, [[3, 1.15], [2, 0.55]]);
    this.dessin_reseau(p, dessin.cadre(p, z[0]!, tr('anim_aperturesynthesis_t_reseau', { n: this.antennes.length })));
    this.plan_uv(p, dessin.cadre(p, z[1]!, tr('anim_aperturesynthesis_t_uv')), c);
    this.image(p, dessin.cadre(p, z[2]!, tr('anim_aperturesynthesis_t_faisceau')), c.B, 'couleur');
    const r = this.image(p, dessin.cadre(p, z[3]!, tr('anim_aperturesynthesis_t_modele')), c.apercu, 'couleur');
    if (r !== null) this.cercle_primaire(p, r);
    this.image(p, dessin.cadre(p, z[4]!, tr('anim_aperturesynthesis_t_sale')), c.sale, 'couleur');
    if (c.clean) this.image(p, dessin.cadre(p, z[5]!, tr('anim_aperturesynthesis_t_clean')), c.clean[3], 'couleur');
    else this.image(p, dessin.cadre(p, z[5]!, tr('anim_aperturesynthesis_t_lisse')), etirer(c.lisse!, 0.7), 'couleur');
  }

  private carre(r: Rect, marge_g = 36.0, marge_b = 26.0): Rect {
    const cote = Math.max(10.0, Math.min(r.w - marge_g - 6.0, r.h - marge_b - 4.0));
    const x = r.x + marge_g + (r.w - marge_g - 6.0 - cote) / 2.0;
    return new Rect(x, r.y + 2.0, cote, cote);
  }

  private axes_carres(r: Rect, x0: number, x1: number, y0: number, y1: number): Axes {
    const q = this.carre(r);
    return new Axes(new Rect(q.x - 36, q.y - 2, q.w + 42, q.h + 30), x0, x1, y0, y1, false, false, [36, 2, 6, 28]);
  }

  private image(p: Peintre, r: Rect, arr: S.Image, mode: 'couleur' | 'gris', ciel = true): Axes | null {
    if (r.w < 40 || r.h < 40) return null;
    const demi = this.champ.value() / 2.0;
    const ax = this.axes_carres(r, ciel ? demi : -demi, ciel ? -demi : demi, -demi, demi).avec(p);
    ax.fond(p, { titre_x: tr('anim_aperturesynthesis_axe_x'), grille: false, fmt_x: (v) => nombre(v, 0), fmt_y: (v) => nombre(v, 0), n_x: 4, n_y: 4 });
    const t = toile_image(arr, mode, ciel);
    if (t) p.drawImage(ax.r.x, ax.r.y, t, ax.r.w, ax.r.h);
    return ax;
  }

  private cercle_primaire(p: Peintre, ax: Axes): void {
    const f = S.champ_primaire_sec(this.diametre.value(), this.lam.value());
    if (!this.c_primaire.isChecked() || f / 2.0 > 2.0 * this.champ.value()) return;
    const rr = Math.abs(ax.px(f / 2.0) - ax.px(0.0));
    p.save();
    p.setClipRect(ax.r);
    p.setPen(dessin.stylo('texte', 1.2, 0.9, true));
    p.setBrush(null);
    p.drawEllipse(ax.px(0.0), ax.py(0.0), rr, rr);
    p.restore();
  }

  private dessin_reseau(p: Peintre, r: Rect): void {
    const e = this.etendue();
    const ax = this.axes_carres(r, -e, e, -e, e).avec(p);
    this.ax_reseau = ax;
    ax.fond(p, { titre_x: tr('anim_aperturesynthesis_axe_e'), n_x: 4, n_y: 4 });
    dessin.texte(p, ax.r.left + 4, ax.r.top + 12, tr('anim_aperturesynthesis_axe_n'), 'doux', { centre: false });
    const n = this.antennes.length;
    if (n <= 8) {
      p.setPen(dessin.stylo('doux', 0.8, 0.5));
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const a = this.antennes[i]!,
            b = this.antennes[j]!;
          p.drawLine(ax.px(a[0]), ax.py(a[1]), ax.px(b[0]), ax.py(b[1]));
        }
    }
    const rp = n <= 12 ? 5.0 : 3.5;
    this.antennes.forEach(([x, y], i) => {
      dessin.disque(p, ax.px(x), ax.py(y), rp, 'horizon');
      if (n <= 12) dessin.texte(p, ax.px(x) + 8, ax.py(y) - 7, String(i + 1), 'texte', { centre: false });
    });
  }

  private plan_uv(p: Peintre, r: Rect, c: Calcul): void {
    const lam = this.lam.value();
    const du = S.pas_uv(this.champ.value());
    const bord = ((N >> 1) - 0.5) * du;
    const R = Math.max(((c.bmax * 1000.0) / lam) * 1.15, 4.0 * du);
    const ax = this.axes_carres(r, R, -R, -R, R).avec(p);
    ax.fond(p, { titre_x: tr('anim_aperturesynthesis_axe_u'), n_x: 4, n_y: 4 });
    dessin.texte(p, ax.r.left + 4, ax.r.top + 12, tr('anim_aperturesynthesis_axe_v'), 'doux', { centre: false });
    p.save();
    p.setClipRect(ax.r);
    if (bord < R) {
      p.setPen(dessin.stylo('accent3', 1.0, 0.8, true));
      p.setBrush(null);
      const a = ax.pt(bord, bord),
        b = ax.pt(-bord, -bord);
      p.drawRect(new Rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y)));
    }
    const { U, V, ok } = c.e;
    const nb = U.length,
      nt = ok.length;
    const pas = Math.max(1, Math.ceil((2 * nb * nt) / 20000));
    const kx = ax.r.w / (ax.x1 - ax.x0),
      ky = ax.r.h / (ax.y1 - ax.y0);
    const x0 = ax.px(0.0),
      y0 = ax.py(0.0);
    p.setPen(dessin.stylo('horizon', nb <= 30 ? 1.6 : 1.0));
    for (const sg of [1.0, -1.0]) {
      for (let i = 0; i < nb; i++) {
        const ks: number[] = [];
        for (let k = 0; k < nt; k += pas) if (ok[k]) ks.push(k);
        if (!ks.includes(nt - 1) && ok[nt - 1]) ks.push(nt - 1);
        if (!ks.length) continue;
        const xs = ks.map((k) => x0 + sg * U[i]![k]! * kx);
        const ys = ks.map((k) => y0 - sg * V[i]![k]! * ky);
        if (ks.length === 1) dessin.disque(p, xs[0]!, ys[0]!, 3.0, 'horizon');
        else p.drawPolyline([xs, ys]);
      }
    }
    p.setPen(dessin.stylo('texte', 1.0, 0.8));
    p.drawLine(ax.px(0.06 * R), ax.py(0.0), ax.px(-0.06 * R), ax.py(0.0));
    p.drawLine(ax.px(0.0), ax.py(0.06 * R), ax.px(0.0), ax.py(-0.06 * R));
    p.restore();
  }

  private dessiner_fourier(p: Peintre, rect: Rect): void {
    const c = this.calcul_fourier();
    const z = Synthese.grille(rect, 4, [[4, 2.6], [2, 0.55]]);
    this.image(p, dessin.cadre(p, z[0]!, tr('anim_aperturesynthesis_t_image')), c.apercu, 'couleur');
    this.spectre(p, dessin.cadre(p, z[1]!, tr('anim_aperturesynthesis_t_spectre')), c);
    this.image(p, dessin.cadre(p, z[2]!, tr('anim_aperturesynthesis_t_refaite')), c.rec, 'couleur');
    const fu = Math.round(this.fu.value()),
      fv = Math.round(this.fv.value());
    this.image(p, dessin.cadre(p, z[3]!, tr('anim_aperturesynthesis_t_franges', { u: fu, v: fv })), S.franges(N, fu, fv), 'gris');
  }

  private spectre(p: Peintre, r: Rect, c: { V: S.Spectre; masque: S.Image }): void {
    if (r.w < 40 || r.h < 40) {
      this.ax_spectre = null;
      return;
    }
    const demi = N >> 1;
    const ax = this.axes_carres(r, demi, -demi, -demi, demi).avec(p);
    this.ax_spectre = ax;
    ax.fond(p, { titre_x: tr('anim_aperturesynthesis_axe_f'), grille: false, fmt_x: (v) => nombre(v, 0), fmt_y: (v) => nombre(v, 0), n_x: 4, n_y: 4 });
    const amp = new Float64Array(N * N);
    let mx = -Infinity;
    for (let k = 0; k < amp.length; k++) {
      amp[k] = Math.log10(1e-12 + Math.hypot(c.V[0][k]!, c.V[1][k]!));
      mx = Math.max(mx, amp[k]!);
    }
    for (let k = 0; k < amp.length; k++) amp[k] = Math.max(amp[k]!, mx - 6.0);
    const t = toile_image(amp, 'couleur', true, c.masque);
    const a = ax.pt(demi - 0.5, demi - 0.5),
      b = ax.pt(-demi - 0.5, -demi - 0.5);
    p.save();
    if (t) {
      const ctx = p.ctx as CanvasRenderingContext2D;
      const lisse = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      p.drawImage(Math.min(a.x, b.x), Math.min(a.y, b.y), t, Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      ctx.imageSmoothingEnabled = lisse;
    }
    p.setClipRect(ax.r);
    if (this.masque.currentData() !== 'tout') {
      const rr = Math.abs(ax.px(this.rayon.value()) - ax.px(0.0));
      p.setPen(dessin.stylo('texte', 1.4, 0.9, true));
      p.setBrush(null);
      p.drawEllipse(ax.px(0.0), ax.py(0.0), rr, rr);
    }
    const fu = this.fu.value(),
      fv = this.fv.value();
    for (const sg of [1.0, -1.0]) {
      p.setPen(dessin.stylo('texte', 2.0));
      p.setBrush(dessin.c('accent3'));
      p.drawEllipse(ax.px(sg * fu), ax.py(sg * fv), 4.5, 4.5);
    }
    p.restore();
  }
}
