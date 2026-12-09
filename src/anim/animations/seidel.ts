/**
 * Les aberrations optiques (Seidel).  Trois montages : (1) l'image d'un point : front d'onde W, tache de diffraction
 * par FFT et rayons tracés, rapport de Strehl selon la défocalisation (meilleur foyer) ; (2) le champ : une grille de
 * points vue à travers le système (taches de chaque point, distorsion), surfaces focales sagittale, tangentielle et de
 * Petzval, distorsion selon H ; (3) les combinaisons de miroirs : ce que corrigent le paraboloïde (Newton), le
 * Cassegrain, le Ritchey-Chrétien et l'anastigmat à trois miroirs (JWST).  Jumeau de `animations/seidel.py` de Coupole
 * (calculs : `calc/seidel.ts`).  Tracé exact des miroirs : « Foyers et trains de miroirs » ; chromatisme : « Lentilles ».
 */
import * as S from '../../calc/seidel';
import { tr } from '../../i18n/i18n';
import * as dessin from '../../noyau/dessin';
import { Axes } from '../../noyau/graphe';
import { type Peintre, Pt, Rect } from '../../noyau/peintre';
import { Animation, type Bouton, type Choix, type Coche, nombre, type Reglage } from '../base';
import { couleur_tache, type Toile, toile_rgb } from './jwst';
import { couleur_phase, eclat } from './seeing';

const MONTAGES = ['point', 'champ', 'telescopes'] as const;
const N_GRILLE = 7;
const DEMI_CHAMP = Math.sqrt(0.5);
const N_FRONT = 64;
const F_MIN = 4.0;
const F_MAX = 32.0;
const ZOOMS = [5.0, 10.0, 20.0];

const lambda_texte = (x: number, dec = 2): string => `${nombre(x, dec)} λ`;

export class Seidel extends Animation {
  static override ID = 'aberrations';
  static override ANIMEE = false;

  montage!: Choix;
  telescope!: Choix;
  w040!: Reglage;
  w131!: Reglage;
  w222!: Reglage;
  w220!: Reglage;
  w311!: Reglage;
  champ!: Reglage;
  ouverture!: Reglage;
  defocus!: Reglage;
  c_rayons!: Coche;
  c_log!: Coche;
  b_foyer!: Bouton;
  private caches = new Map<string, [string, unknown]>();

  override construire(): void {
    this.montage = this.choix('montage', MONTAGES.map((k) => ['anim_aberrations_m_' + k, k] as [string, string]), 'point');
    this.telescope = this.choix('telescope', S.COMBINAISONS.map((k) => ['anim_aberrations_c_' + k, k] as [string, string]), 'rc');
    this.w040 = this.curseur('w040', -S.COEF_MAX, S.COEF_MAX, 0.5, { dec: 2, unite: 'λ' });
    this.w131 = this.curseur('w131', -S.COEF_MAX, S.COEF_MAX, 0.5, { dec: 2, unite: 'λ' });
    this.w222 = this.curseur('w222', -S.COEF_MAX, S.COEF_MAX, 0.25, { dec: 2, unite: 'λ' });
    this.w220 = this.curseur('w220', -S.COEF_MAX, S.COEF_MAX, 0.25, { dec: 2, unite: 'λ' });
    this.w311 = this.curseur('w311', -S.COEF_MAX, S.COEF_MAX, 0.5, { dec: 2, unite: 'λ' });
    this.champ = this.curseur('champ', 0.0, 1.0, 0.0, { dec: 2 });
    this.ouverture = this.curseur('ouverture', F_MIN, F_MAX, S.N_REF, { dec: 1, log: true });
    this.defocus = this.curseur('defocus', -S.DEFOCUS_MAX, S.DEFOCUS_MAX, 0.0, { dec: 2, unite: 'λ' });
    this.c_rayons = this.coche('rayons', true);
    this.c_log = this.coche('log', false);
    this.b_foyer = this.bouton('anim_aberrations_meilleur', () => this.meilleur_foyer());
    this.montage.currentIndexChanged.connect(() => this.reglagesUtiles());
    this.champ.valueChanged.connect(() => this.libellesH0());
    this.reglagesUtiles();
  }

  m(): string {
    return String(this.montage.currentData());
  }

  private reglagesUtiles(): void {
    const t = this.m() === 'telescopes';
    this.telescope.setVisible(t);
    for (const w of [this.w040, this.w131, this.w222, this.w220, this.w311, this.defocus, this.b_foyer]) w.setVisible(!t);
    this.champ.setVisible(!t);
    for (const w of [this.c_rayons, this.c_log]) w.setVisible(this.m() === 'point');
    this.libellesH0();
  }

  /** Image d'un point au centre du champ (H = 0) : les termes en H n'agissent pas ; leur libellé le dit. */
  private libellesH0(): void {
    const h0 = this.m() === 'point' && this.champ.value() === 0.0;
    for (const k of ['w131', 'w222', 'w220', 'w311'] as const) {
      const t = tr('anim_aberrations_' + k);
      this[k].setLibelle(h0 ? tr('anim_aberrations_sans_effet_h0', { t }) : t);
    }
  }

  // ------------------------------------------------------------ état
  w(): S.Coefs {
    return { w040: this.w040.value(), w131: this.w131.value(), w222: this.w222.value(), w220: this.w220.value(), w311: this.w311.value() };
  }

  n(): number {
    return this.ouverture.value();
  }

  co(): S.Effectifs {
    return S.effectifs(this.w(), this.champ.value(), this.n());
  }

  d(): number {
    return this.defocus.value();
  }

  private memo<T>(nom: string, cle: string, calcul: () => T): T {
    const c = this.caches.get(nom);
    if (c && c[0] === cle) return c[1] as T;
    const v = calcul();
    this.caches.set(nom, [cle, v]);
    return v;
  }

  private cle_etat(): string {
    return JSON.stringify([Object.values(this.w()), this.champ.value(), this.n(), this.d()]);
  }

  tache(): S.Tache {
    return this.memo('tache', this.cle_etat(), () => S.tache(this.co(), this.d()));
  }

  /** Tache de diffraction, ou null si la grille de la FFT ne suffit pas. */
  diffraction(): Float64Array | null {
    return this.memo('psf', this.cle_etat(), () => {
      const co = this.co(), d = this.d();
      return S.fft_possible(co, d) ? S.psf(co, d) : null;
    });
  }

  strehl(): number {
    return this.memo('strehl', this.cle_etat(), () => S.strehl(this.co(), this.d()));
  }

  meilleur_foyer(): void {
    const v = Math.max(-S.DEFOCUS_MAX, Math.min(S.DEFOCUS_MAX, S.meilleur_foyer(this.co())));
    this.defocus.setValue(Math.round(v * 100) / 100);
    this.rafraichir();
  }

  // ------------------------------------------------------------ valeurs
  override valeurs(): [string, string][] {
    return this.m() === 'telescopes' ? this.valeurs_telescopes() : this.valeurs_seidel();
  }

  private valeurs_seidel(): [string, string][] {
    const co = this.co(), d = this.d(), n = this.n(), h = this.champ.value();
    const out: [string, string][] = [[tr('anim_aberrations_v_ouverture'), tr('anim_aberrations_ouverture_val', {
      n: nombre(n, 1), h: nombre(h, 2), u: nombre(S.ld_um(n), 2), l: nombre(S.LAMBDA_NM, 0),
    })]];
    const lettres = ['a', 'c', 's', 'k', 't'] as const;
    S.TERMES.forEach((k, i) => out.push([tr('anim_aberrations_v_' + k), lambda_texte(co[lettres[i]!], 3)]));
    const best = S.meilleur_foyer(co);
    out.push([tr('anim_aberrations_v_defocus'), tr('anim_aberrations_defocus_val', { d: lambda_texte(d), b: lambda_texte(best, 3) })]);
    const s = S.sigma(co, d), sb = S.sigma(co, best);
    out.push([tr('anim_aberrations_v_sigma'), tr('anim_aberrations_sigma_val', { s: nombre(s, 3), b: nombre(sb, 3) })]);
    out.push([tr('anim_aberrations_v_strehl'), tr('anim_aberrations_strehl_val', { f: nombre(this.strehl(), 3), m: nombre(S.marechal(s), 3) })]);
    out.push([tr('anim_aberrations_v_fft'), tr('anim_aberrations_fft_' + (this.diffraction() !== null ? 'oui' : 'non'))]);
    const mo = S.moments_tache(co, d);
    out.push([tr('anim_aberrations_v_tache'), tr('anim_aberrations_tache_val', { r: nombre(mo.rms, 2), u: nombre(mo.rms * S.ld_um(n), 1) })]);
    const z = S.zernike(co, d);
    out.push([tr('anim_aberrations_v_zernike'), tr('anim_aberrations_zernike_val', {
      z3: nombre(z.Z3, 3), z4: nombre(z.Z4, 3), z6: nombre(z.Z6, 3), z8: nombre(z.Z8, 3),
    })]);
    const dd = -2.0 * co.t;
    const sens = Math.abs(dd) < 5e-4 ? 'nulle' : co.t > 0 ? 'barillet' : 'coussinet';
    out.push([tr('anim_aberrations_v_distorsion'), tr('anim_aberrations_distorsion_' + sens, { d: nombre(Math.abs(dd), 3) })]);
    out.push([tr('anim_aberrations_v_hypotheses'), tr('anim_aberrations_hypotheses')]);
    out.push([tr('anim_aberrations_v_liens'), tr('anim_aberrations_liens')]);
    return out;
  }

  private valeurs_telescopes(): [string, string][] {
    const c = String(this.telescope.currentData()) as S.Combinaison;
    const n = this.n();
    const corr = S.CORRIGEES[c].map((k) => tr('anim_aberrations_nom_' + k)).join(', ');
    const reste = S.VISEES.filter((k) => !S.CORRIGEES[c].includes(k)).map((k) => tr('anim_aberrations_nom_' + k)).join(', ');
    const coma = S.coma_sec(c, S.CHAMP_COMA, n);
    const cv = c === 'newton' || c === 'cassegrain'
      ? tr('anim_aberrations_coma_' + c, { s: nombre(coma, 2), n: nombre(n, 1), c: nombre(S.CHAMP_COMA, 0) })
      : tr('anim_aberrations_coma_nulle');
    return [
      [tr('anim_aberrations_v_combinaison'), tr('anim_aberrations_desc_' + c)],
      [tr('anim_aberrations_v_corrigees'), corr],
      [tr('anim_aberrations_v_restent'), reste || tr('anim_aberrations_aucune')],
      [tr('anim_aberrations_v_distorsion_comb'), tr('anim_aberrations_distorsion_comb')],
      [tr('anim_aberrations_v_coma', { c: nombre(S.CHAMP_COMA, 0) }), cv],
      [tr('anim_aberrations_v_source'), tr('anim_aberrations_source_' + c)],
      [tr('anim_aberrations_v_hypotheses'), tr('anim_aberrations_hypotheses_comb', { i: nombre(S.ILLUSTRATION, 0) })],
      [tr('anim_aberrations_v_liens'), tr('anim_aberrations_liens_comb')],
    ];
  }

  // ------------------------------------------------------------ dessin
  override dessiner(p: Peintre, rect: Rect): void {
    const z = dessin.zones_principale(rect, 2);
    const m = this.m();
    if (m === 'point') {
      this.panneau_tache(p, dessin.cadre(p, z[0]!, tr('anim_aberrations_t_tache')));
      this.panneau_front(p, dessin.cadre(p, z[1]!, tr('anim_aberrations_t_front')));
      this.panneau_strehl(p, dessin.cadre(p, z[2]!, tr('anim_aberrations_t_strehl')));
    } else if (m === 'champ') {
      this.grille(p, dessin.cadre(p, z[0]!, tr('anim_aberrations_t_grille')), this.w(), this.d(), this.n());
      this.surfaces(p, dessin.cadre(p, z[1]!, tr('anim_aberrations_t_surfaces')));
      this.panneau_distorsion(p, dessin.cadre(p, z[2]!, tr('anim_aberrations_t_distorsion')));
    } else {
      this.tableau(p, dessin.cadre(p, z[0]!, tr('anim_aberrations_t_tableau')));
      this.grille(p, dessin.cadre(p, z[1]!, tr('anim_aberrations_t_illustration')),
        S.illustration(String(this.telescope.currentData()) as S.Combinaison), 0.0, S.N_REF);
      this.panneau_coma(p, dessin.cadre(p, z[2]!, tr('anim_aberrations_t_coma')));
    }
  }

  private static carre(r: Rect, marge_g = 40.0, marge_b = 30.0): Rect {
    const cote = Math.max(10.0, Math.min(r.w - marge_g - 6.0, r.h - marge_b - 4.0));
    const x = r.x + marge_g + (r.w - marge_g - 6.0 - cote) / 2.0;
    return new Rect(x - marge_g, r.y, cote + marge_g + 6.0, cote + marge_b + 4.0);
  }

  private image(p: Peintre, ax: Axes, t: Toile | null, lisse: boolean): void {
    if (!t) return;
    const ctx = p.ctx as CanvasRenderingContext2D;
    const avant = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = lisse;
    p.drawImage(ax.r.x, ax.r.y, t, ax.r.w, ax.r.h);
    ctx.imageSmoothingEnabled = avant;
  }

  /** Demi-largeur (λ/D) de la vue : 5, 10 ou 20 λ/D selon la taille de la tache ; sans FFT, toute la tache. */
  static demi_affiche(rayon_max: number, fft: boolean): number {
    if (!fft) return Math.max(S.DEMI_LD, 1.1 * rayon_max);
    for (const v of ZOOMS) if (v >= 1.2 * Math.max(rayon_max, 2.0)) return v;
    return S.DEMI_LD;
  }

  private panneau_tache(p: Peintre, r: Rect): void {
    if (r.w < 60 || r.h < 60) return;
    const t = this.tache();
    const img = this.diffraction();
    const demi = Seidel.demi_affiche(t.rayon_max, img !== null);
    const ax = new Axes(Seidel.carre(r), -demi, demi, -demi, demi, false, false, [40, 2, 6, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_aberrations_axe_ld'), grille: false, fmt_x: (v) => nombre(v, 0), fmt_y: (v) => nombre(v, 0), n_x: 4, n_y: 4 });
    const rayons = this.c_rayons.isChecked() || img === null;
    p.save();
    p.setClipRect(ax.r);
    if (img !== null) {
      const log = this.c_log.isChecked();
      const k = Math.round(demi * S.CASES_PAR_LD);
      const toile = this.memo('toile', JSON.stringify([this.cle_etat(), log, k]), () => {
        const L = 2 * S.DEMI, n = 2 * k;
        const vue = new Float64Array(n * n);
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) vue[i * n + j] = img[(S.DEMI - k + i) * L + S.DEMI - k + j]!;
        const e = eclat(vue, log);
        return toile_rgb(n, (o) => couleur_tache(e[o]!));
      });
      this.image(p, ax, toile, true);
    } else p.fillRect(ax.r, dessin.c('fond'));
    if (rayons) {
      p.setPen(dessin.stylo('accent2', 2.0, 0.85));
      const pts: Pt[] = [];
      for (let i = 0; i < t.ex.length; i++) pts.push(new Pt(ax.px(t.ex[i]!), ax.py(t.ey[i]!)));
      p.drawPoints(pts);
    }
    // cercle d'Airy (1,22 λ/D) et image gaussienne
    p.setPen(dessin.stylo('accent3', 1.2, 0.8, true));
    p.setBrush(null);
    const rp = ax.px(1.22) - ax.px(0.0);
    p.drawEllipse(ax.px(0.0), ax.py(0.0), rp, rp);
    p.setPen(dessin.stylo('texte', 1.0, 0.8));
    const x0 = ax.px(0.0), y0 = ax.py(0.0);
    p.drawLine(x0 - 6, y0, x0 + 6, y0);
    p.drawLine(x0, y0 - 6, x0, y0 + 6);
    p.restore();
    const xl = ax.r.left + 8;
    if (img === null) dessin.texte(p, xl, ax.r.top + 12, tr('anim_aberrations_sans_fft'), 'accent3', { centre: false, fond: true });
    else dessin.texte(p, xl, ax.r.top + 12, tr('anim_aberrations_legende_fft'), 'texte', { centre: false, fond: true });
    if (rayons) dessin.texte(p, xl, ax.r.top + 30, tr('anim_aberrations_legende_rayons'), 'accent2', { centre: false, fond: true });
    dessin.texte(p, xl, ax.r.bottom - 10, tr('anim_aberrations_legende_airy'), 'accent3', { centre: false, fond: true });
  }

  private panneau_front(p: Peintre, r: Rect): void {
    if (r.w < 60 || r.h < 60) return;
    const co = this.co(), d = this.d();
    const ax = new Axes(Seidel.carre(r, 34.0, 26.0), -1.0, 1.0, -1.0, 1.0, false, false, [34, 2, 6, 26]).avec(p);
    ax.fond(p, { titre_x: tr('anim_aberrations_axe_pupille'), grille: false, fmt_x: (v) => nombre(v, 0), fmt_y: (v) => nombre(v, 0), n_x: 2, n_y: 2 });
    const [toile, pv] = this.memo('front', this.cle_etat(), (): [Toile | null, number] => {
      const n = N_FRONT;
      const W = new Float64Array(n * n), dedans = new Float64Array(n * n);
      let somme = 0, nb = 0, mn = Infinity, mx = -Infinity;
      for (let i = 0; i < n; i++) {
        const y = ((i + 0.5) / n) * 2.0 - 1.0;
        for (let j = 0; j < n; j++) {
          const x = ((j + 0.5) / n) * 2.0 - 1.0;
          const o = i * n + j;
          W[o] = S.front(co, d, x, y);
          if (Math.hypot(x, y) <= 1.0) {
            dedans[o] = 1;
            somme += W[o]!;
            nb++;
            mn = Math.min(mn, W[o]!);
            mx = Math.max(mx, W[o]!);
          }
        }
      }
      const moy = nb ? somme / nb : 0;
      let ecart = 0;
      for (let o = 0; o < W.length; o++) if (dedans[o]) ecart = Math.max(ecart, Math.abs(W[o]! - moy));
      return [toile_rgb(n, (o) => couleur_phase(dedans[o]!, W[o]! - moy, Math.max(ecart, 1e-6))), nb ? mx - mn : 0];
    });
    this.image(p, ax, toile, false);
    dessin.texte(p, ax.r.left + 6, ax.r.top + 12, tr('anim_aberrations_pv', { v: nombre(pv, 2) }), 'texte', { centre: false, fond: true });
    dessin.texte(p, ax.r.left + 6, ax.r.bottom - 10, tr('anim_aberrations_legende_front'), 'doux', { centre: false, fond: true });
  }

  /** Axe de la défocalisation : centré sur le meilleur foyer, assez large pour le plan choisi. */
  static plage_defocus(best: number, d: number): [number, number] {
    const L = Math.max(1.5, 1.3 * Math.abs(d - best));
    return [Math.max(-S.DEFOCUS_MAX, best - L), Math.min(S.DEFOCUS_MAX, best + L)];
  }

  private panneau_strehl(p: Peintre, r: Rect): void {
    if (r.w < 60 || r.h < 60) return;
    const co = this.co(), d = this.d();
    const best = S.meilleur_foyer(co);
    const [x0, x1] = Seidel.plage_defocus(best, d);
    const ax = new Axes(r, x0, x1, 0.0, 1.05, false, false, [40, 6, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_aberrations_axe_defocus'), titre_y: tr('anim_aberrations_axe_strehl') });
    const pts: [number, number][] = [];
    for (let i = 0; i <= 160; i++) {
      const x = x0 + ((x1 - x0) * i) / 160.0;
      pts.push([x, S.marechal(S.sigma(co, x))]);
    }
    ax.horizontale(0.8, 'grille', 1.0, true, tr('anim_aberrations_marechal'));
    ax.courbe(pts, 'accent1', 2.2);
    ax.verticale(best, 'accent3', 1.2);
    ax.verticale(d, 'texte', 1.0, false);
    dessin.disque(p, ax.px(d), ax.py(this.strehl()), 4.5, 'accent2');
    const xl = ax.r.left + 8;
    dessin.texte(p, xl, ax.r.top + 12, tr('anim_aberrations_legende_marechal'), 'accent1', { centre: false, fond: true });
    dessin.texte(p, xl, ax.r.top + 30, tr('anim_aberrations_legende_point'), 'accent2', { centre: false, fond: true });
    dessin.texte(p, xl, ax.r.top + 48, tr('anim_aberrations_legende_meilleur'), 'accent3', { centre: false, fond: true });
  }

  // ------------------------------------------------------------ le champ
  private grille(p: Peintre, r: Rect, w: S.Coefs, d: number, n: number): void {
    if (r.w < 80 || r.h < 80) return;
    const cote = Math.min(r.w - 20.0, r.h - 40.0);
    if (cote < 40) return;
    const cx = r.cx, cy = r.y + 12.0 + cote / 2.0;
    const demi_px = (cote / 2.0) * 0.86;
    const ech = demi_px / DEMI_CHAMP;
    const sp = (2.0 * demi_px) / (N_GRILLE - 1);
    const [xs, ys] = S.grille_rayons(6, 24);
    const wt: S.Coefs = { ...w, w311: 0.0 };
    const v: number[] = [];
    for (let i = 0; i < N_GRILLE; i++) v.push(-DEMI_CHAMP + (2 * DEMI_CHAMP * i) / (N_GRILLE - 1));
    const noeuds: [number, number][] = [];
    for (const a of v) for (const b of v) noeuds.push([a, b]);
    const taches: [Float64Array, Float64Array][] = [];
    let rmax = 0.0;
    for (const [hx, hy] of noeuds) {
      const ex = new Float64Array(xs.length), ey = new Float64Array(xs.length);
      for (let i = 0; i < xs.length; i++) {
        const [a, b] = S.rayon_champ(wt, n, d, hx, hy, xs[i]!, ys[i]!);
        ex[i] = a;
        ey[i] = b;
        rmax = Math.max(rmax, Math.hypot(a, b));
      }
      taches.push([ex, ey]);
    }
    const k_tache = (0.45 * sp) / Math.max(rmax, 2.0);
    const d1 = S.distorsion(w, n, 1.0);
    const k_dist = Math.abs(d1) > 1e-9 ? (0.07 * demi_px) / Math.max(Math.abs(d1), 1e-12) : 0.0;
    const place = (hx: number, hy: number): [number, number] => {
      const h = Math.hypot(hx, hy);
      const dr = S.distorsion(w, n, h) * k_dist;
      const [ux, uy] = h > 0 ? [hx / h, hy / h] : [0.0, 0.0];
      return [cx + hx * ech + ux * dr, cy - hy * ech - uy * dr];
    };
    p.save();
    p.setClipRect(r);
    p.setPen(dessin.stylo('grille', 1.0, 0.7, true));
    for (const a of v) {
      p.drawLine(cx + a * ech, cy - DEMI_CHAMP * ech, cx + a * ech, cy + DEMI_CHAMP * ech);
      p.drawLine(cx - DEMI_CHAMP * ech, cy - a * ech, cx + DEMI_CHAMP * ech, cy - a * ech);
    }
    p.setPen(dessin.stylo('doux', 1.2, 0.9));
    const t: number[] = [];
    for (let i = 0; i <= 30; i++) t.push(-DEMI_CHAMP + (2 * DEMI_CHAMP * i) / 30);
    for (const a of v) {
      p.drawPolyline(t.map((b) => { const [X, Y] = place(a, b); return new Pt(X, Y); }));
      p.drawPolyline(t.map((b) => { const [X, Y] = place(b, a); return new Pt(X, Y); }));
    }
    p.setPen(dessin.stylo('accent1', 2.0, 0.85));
    noeuds.forEach(([hx, hy], q) => {
      const [X, Y] = place(hx, hy);
      const [ex, ey] = taches[q]!;
      const pts: Pt[] = [];
      for (let i = 0; i < ex.length; i++) pts.push(new Pt(X + k_tache * ex[i]!, Y - k_tache * ey[i]!));
      p.drawPoints(pts);
    });
    p.restore();
    let L = 1.0;
    for (L of [1.0, 2.0, 5.0, 10.0, 20.0, 50.0, 100.0]) if (k_tache * L >= 0.25 * sp) break;
    const y = cy + demi_px / 0.86 + 12.0;
    const x0 = r.left + 12.0;
    p.setPen(dessin.stylo('accent1', 2.0));
    p.drawLine(x0, y, x0 + k_tache * L, y);
    dessin.texte(p, x0 + k_tache * L + 6, y + 4, tr('anim_aberrations_echelle_taches', { l: nombre(L, 0) }), 'accent1', { centre: false });
    if (k_dist > 0) {
      const s = tr('anim_aberrations_echelle_dist', { d: nombre(Math.abs(d1), 2) });
      dessin.texte(p, r.right - 8 - p.fontMetrics().horizontalAdvance(s), y + 4, s, 'doux', { centre: false });
    }
  }

  private surfaces(p: Peintre, r: Rect): void {
    if (r.w < 60 || r.h < 60) return;
    const w = this.w(), n = this.n(), d = this.d();
    const cles = ['sagittale', 'tangentielle', 'petzval', 'meilleure'] as const;
    const courbes: Record<string, [number, number][]> = {};
    for (const k of cles) courbes[k] = [];
    for (let i = 0; i <= 50; i++) {
      const h = i / 50.0;
      const s = S.surfaces_focales(w, n, h);
      for (const k of cles) courbes[k]!.push([h, s[k]]);
    }
    let y0 = d, y1 = d;
    for (const k of cles) for (const [, v] of courbes[k]!) { y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
    const marge = 0.12 * (y1 - y0) + 0.1;
    const ax = new Axes(r, 0.0, 1.0, y0 - marge, y1 + marge, false, false, [46, 6, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_aberrations_axe_h'), titre_y: tr('anim_aberrations_axe_w020') });
    ax.horizontale(d, 'texte', 1.0, false, tr('anim_aberrations_plan'));
    ax.courbe(courbes.petzval!, 'doux', 1.4, 0.9, true);
    ax.courbe(courbes.meilleure!, 'accent3', 1.6, 0.9, true);
    ax.courbe(courbes.sagittale!, 'accent1', 2.2);
    ax.courbe(courbes.tangentielle!, 'accent2', 2.2);
    const xl = ax.r.left + 8;
    const leg: [string, string][] = [['sagittale', 'accent1'], ['tangentielle', 'accent2'], ['petzval', 'doux'], ['meilleure', 'accent3']];
    leg.forEach(([k, cle], i) => dessin.texte(p, xl, ax.r.top + 12 + 18 * i, tr('anim_aberrations_legende_' + k), cle, { centre: false, fond: true }));
  }

  private panneau_distorsion(p: Peintre, r: Rect): void {
    if (r.w < 60 || r.h < 60) return;
    const w = this.w(), n = this.n();
    const pts: [number, number][] = [];
    for (let i = 0; i <= 50; i++) pts.push([i / 50.0, S.distorsion(w, n, i / 50.0)]);
    const m = Math.max(1.0, 1.15 * Math.max(...pts.map(([, v]) => Math.abs(v))));
    const ax = new Axes(r, 0.0, 1.0, -m, m, false, false, [46, 6, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_aberrations_axe_h'), titre_y: tr('anim_aberrations_axe_deplacement') });
    ax.horizontale(0.0, 'grille', 1.0);
    ax.courbe(pts, 'accent2', 2.2);
    dessin.texte(p, ax.r.left + 8, ax.r.top + 12, tr('anim_aberrations_legende_distorsion'), 'accent2', { centre: false, fond: true });
  }

  // ------------------------------------------------------------ combinaisons
  private tableau(p: Peintre, r: Rect): void {
    if (r.w < 120 || r.h < 100) return;
    const choisie = String(this.telescope.currentData());
    const lignes = S.COMBINAISONS, cols = S.TERMES;
    const x0 = r.left + 10.0, y0 = r.top + 36.0;
    const larg_nom = 0.3 * (r.w - 20.0);
    const lc = (r.w - 20.0 - larg_nom) / cols.length;
    const hl = Math.min(64.0, (r.h - 90.0) / (lignes.length + 1));
    cols.forEach((k, j) => dessin.texte(p, x0 + larg_nom + (j + 0.5) * lc, y0 + hl / 2, tr('anim_aberrations_col_' + k), 'doux'));
    lignes.forEach((c, i) => {
      const y = y0 + (i + 1) * hl;
      if (c === choisie) {
        p.save();
        p.setPen(null);
        p.setBrush(dessin.c('accent1', 0.18));
        p.drawRoundedRect(new Rect(x0 - 4, y + 2, r.w - 12, hl - 4), 6, 6);
        p.restore();
      }
      dessin.texte(p, x0, y + hl / 2 - 3, tr('anim_aberrations_c_' + c), 'texte', { centre: false });
      if (hl >= 36) {
        p.save();
        dessin.police(p, 0.8);
        dessin.texte(p, x0, y + hl / 2 + 12, tr('anim_aberrations_court_' + c), 'doux', { centre: false });
        p.restore();
      }
      cols.forEach((k, j) => {
        let etat: string, cle: string;
        if (!S.VISEES.includes(k)) [etat, cle] = ['non_visee', 'doux'];
        else if (S.CORRIGEES[c].includes(k)) [etat, cle] = ['corrigee', 'accent2'];
        else [etat, cle] = ['reste', 'accent3'];
        dessin.texte(p, x0 + larg_nom + (j + 0.5) * lc, y + hl / 2 + 4, tr('anim_aberrations_etat_' + etat), cle);
      });
    });
    const y = y0 + (lignes.length + 1) * hl + 14;
    dessin.texte(p, x0, y, tr('anim_aberrations_tableau_note'), 'doux', { centre: false });
  }

  private panneau_coma(p: Peintre, r: Rect): void {
    if (r.w < 60 || r.h < 60) return;
    const n = this.n();
    const th: number[] = [];
    for (let i = 0; i <= 30; i++) th.push((15.0 * i) / 30.0);
    const par = th.map((x) => [x, S.coma_sec('newton', x, n)] as [number, number]);
    const m = Math.max(0.05, 1.15 * par[par.length - 1]![1]);
    const ax = new Axes(r, 0.0, 15.0, 0.0, m, false, false, [46, 6, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_aberrations_axe_champ'), titre_y: tr('anim_aberrations_axe_coma'), fmt_x: (v) => nombre(v, 0) });
    const c = String(this.telescope.currentData());
    ax.courbe(par, 'accent3', c === 'newton' || c === 'cassegrain' ? 2.4 : 1.4);
    ax.courbe(th.map((x) => [x, 0.0] as [number, number]), 'accent2', c === 'rc' || c === 'tma' ? 2.4 : 1.4);
    ax.verticale(S.CHAMP_COMA, 'doux', 1.0);
    const xl = ax.r.left + 8;
    dessin.texte(p, xl, ax.r.top + 12, tr('anim_aberrations_legende_coma_par', { n: nombre(n, 1) }), 'accent3', { centre: false, fond: true });
    dessin.texte(p, xl, ax.r.top + 30, tr('anim_aberrations_legende_coma_rc'), 'accent2', { centre: false, fond: true });
  }
}
