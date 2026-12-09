/**
 * Spectrographe et résolution spectrale.  Deux montages : (1) le spectrographe à réseau (fente, collimateur, réseau,
 * caméra) dessiné avec ses vrais angles (équation des réseaux), et le spectre obtenu d'une lampe, d'une nébuleuse ou
 * des deux raies du cours : profil instrumental calculé (fente × diffraction du réseau), raies résolues ou non ; (2) la
 * résolution R selon la largeur de fente : limite de la fente, limite du réseau R = m N, et R = λ/Δλ du profil,
 * comparées au R nécessaire et aux spectrographes cités par le cours.  Jumeau de `animations/spectrographe.py` de
 * Coupole (calculs : `calc/spectrographe.ts`).
 */
import { couleur_longueur_onde } from '../../calc/couleurs';
import * as S from '../../calc/spectrographe';
import { tr } from '../../i18n/i18n';
import * as dessin from '../../noyau/dessin';
import { Axes } from '../../noyau/graphe';
import { Couleur, type Peintre, Rect } from '../../noyau/peintre';
import { Animation, type Choix, nombre, type Reglage } from '../base';
import { axes_egales } from './foyers';

const MONTAGES = ['spectrographe', 'resolution'] as const;
const N_SPECTRE = 400;
const DEMI_RESEAU = 0.35;
const D_COLL = 1.1;
const D_FENTE = 1.0;
const D_CAM = 1.1;
const D_DET = 1.0;
type P2 = readonly [number, number];

const couleur = (lam: number): Couleur => {
  const [r, g, b] = couleur_longueur_onde(lam);
  return new Couleur(r, g, b);
};
const entier = (x: number): string => nombre(x, 0);
const rad = (d: number): number => (d * Math.PI) / 180;

function directions(alpha_deg: number, beta_deg: number): [P2, P2] {
  const a = rad(alpha_deg);
  const b = rad(beta_deg);
  return [[Math.sin(a), -Math.cos(a)], [-Math.sin(b), Math.cos(b)]];
}

export class Spectrographe extends Animation {
  static override ID = 'spectrograph';
  static override ANIMEE = false;

  montage!: Choix;
  source!: Choix;
  reseau!: Choix;
  ordre!: Choix;
  telescope!: Choix;
  incidence!: Reglage;
  longueur!: Reglage;
  fente!: Reglage;
  f_coll!: Reglage;
  f_cam!: Reglage;
  private courbe_cle = '';
  private courbe: [number, number, number][] = [];

  override construire(): void {
    this.montage = this.choix('montage', MONTAGES.map((k) => ['anim_spectrograph_m_' + k, k] as [string, string]), 'spectrographe');
    this.source = this.choix('source', S.SOURCES_ORDRE.map((k) => ['anim_spectrograph_s_' + k, k] as [string, string]), 'sodium');
    this.reseau = this.choix('reseau', S.RESEAUX.map((k) => ['anim_spectrograph_r_' + k, String(k)] as [string, string]), '1200');
    this.ordre = this.choix('ordre', [1, 2, 3, 4].map((k) => ['anim_spectrograph_o_' + k, String(k)] as [string, string]), '1');
    this.telescope = this.choix('telescope', S.TELESCOPES.map(([k]) => ['anim_spectrograph_t_' + k, k] as [string, string]), 'vlt');
    this.incidence = this.curseur('incidence', 0.0, 75.0, 45.0, { dec: 1, unite: '°' });
    this.longueur = this.curseur('longueur', 5.0, 200.0, 50.0, { dec: 0, unite: 'mm' });
    this.fente = this.curseur('fente', 5.0, 500.0, 50.0, { dec: 0, unite: 'µm', log: true });
    this.f_coll = this.curseur('f_coll', 100.0, 2000.0, 500.0, { dec: 0, unite: 'mm' });
    this.f_cam = this.curseur('f_cam', 100.0, 2000.0, 500.0, { dec: 0, unite: 'mm' });
  }

  // ------------------------------------------------------------ calculs
  src(): string {
    return String(this.source.currentData());
  }

  rho(): number {
    return Number(this.reseau.currentData());
  }

  m(): number {
    return Number(this.ordre.currentData());
  }

  lam0(): number {
    const [l1, l2] = S.paire(this.src());
    return 0.5 * (l1 + l2);
  }

  d_tel(): number {
    const k = String(this.telescope.currentData());
    return S.TELESCOPES.find(([c]) => c === k)![1];
  }

  inst(lam: number | null = null): S.Instrument {
    return S.instrument(lam ?? this.lam0(), this.rho(), this.m(), this.incidence.value(), this.longueur.value(),
      this.fente.value(), this.f_coll.value(), this.f_cam.value(), this.d_tel());
  }

  // ------------------------------------------------------------ valeurs
  override valeurs(): [string, string][] {
    const src = this.src();
    const lam = this.lam0();
    const d = this.inst();
    const m = this.m();
    const rho = this.rho();
    const [l1, l2] = S.paire(src);
    const sep = S.separation(src, d.fente_nm, d.delta);
    let beta: string, disp: string;
    if (d.possible) {
      beta = tr('anim_spectrograph_beta', { b: nombre(d.beta, 1), l: nombre(lam, 2) });
      disp = tr('anim_spectrograph_dispersion', {
        d: nombre(d.dispersion, 3), i: entier(d.image_fente), x: nombre((Math.abs(l2 - l1) / d.dispersion) * 1000.0, 0),
      });
    } else {
      beta = tr('anim_spectrograph_impossible', { s: nombre(m * rho * lam * 1e-6 - Math.sin(rad(this.incidence.value())), 3) });
      disp = '—';
    }
    const limite = d.fente_nm > d.delta ? 'fente' : 'reseau';
    const th = S.largeur_thermique(src);
    const therm = th === null
      ? tr('anim_spectrograph_thermique_lampe')
      : tr(th > d.fwhm ? 'anim_spectrograph_thermique_large' : 'anim_spectrograph_thermique', {
        t: nombre(th, 4), v: nombre((th / l1) * S.C_KMS, 1),
      });
    return [
      [tr('anim_spectrograph_v_source'), tr('anim_spectrograph_desc_' + src)],
      [tr('anim_spectrograph_v_beta'), beta],
      [tr('anim_spectrograph_v_traits'), tr('anim_spectrograph_traits', { n: entier(d.n), r: entier(d.r_diff), d: nombre(d.delta, 4) })],
      [tr('anim_spectrograph_v_fente'), tr('anim_spectrograph_fente_val', { a: nombre(d.fente_nm, 4), r: entier(d.r_fente) })],
      [tr('anim_spectrograph_v_profil'), tr('anim_spectrograph_profil', { w: nombre(d.fwhm, 4), r: entier(d.r_instr), v: nombre(d.dv, 1) })],
      [tr('anim_spectrograph_v_limite'), tr('anim_spectrograph_limite_' + limite)],
      [tr('anim_spectrograph_v_paire'), tr('anim_spectrograph_paire', { s: nombre(Math.abs(l2 - l1), 3), r: entier(S.r_necessaire(src)) })],
      [tr('anim_spectrograph_v_etat'), d.possible
        ? tr('anim_spectrograph_etat_' + sep.etat, { c: nombre(100.0 * Math.min(sep.creux, 1.0), 0) }) : '—'],
      [tr('anim_spectrograph_v_dispersion'), disp],
      [tr('anim_spectrograph_v_ciel'), tr('anim_spectrograph_ciel', {
        p: nombre(d.fente_ciel, 2), t: tr('anim_spectrograph_t_' + String(this.telescope.currentData())),
        n: nombre(d.f_tel, 1), w: entier(d.faisceau),
      })],
      [tr('anim_spectrograph_v_thermique'), therm],
      [tr('anim_spectrograph_v_ifu'), tr('anim_spectrograph_ifu')],
    ];
  }

  // ------------------------------------------------------------ dessin
  override dessiner(p: Peintre, rect: Rect): void {
    const z = dessin.zones(rect, 2, 0.55);
    if (this.montage.currentData() === 'spectrographe') this.schema(p, dessin.cadre(p, z[0]!, tr('anim_spectrograph_t_schema')));
    else this.courbe_r(p, dessin.cadre(p, z[0]!, tr('anim_spectrograph_t_resolution')));
    this.spectre(p, dessin.cadre(p, z[1]!, tr('anim_spectrograph_t_spectre')));
  }

  private schema(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 80) return;
    const d = this.inst();
    const al = this.incidence.value();
    const rho = this.rho();
    const m = this.m();
    const b0 = d.possible ? d.beta : 0.0;
    const [din, dout] = directions(al, b0);
    const ca = Math.cos(rad(al));
    const coll: P2 = [-din[0] * D_COLL, -din[1] * D_COLL];
    const fente: P2 = [coll[0] - din[0] * D_FENTE, coll[1] - din[1] * D_FENTE];
    const cam: P2 = [dout[0] * D_CAM, dout[1] * D_CAM];
    const det: P2 = [cam[0] + dout[0] * D_DET, cam[1] + dout[1] * D_DET];
    const xs = [fente[0], coll[0], cam[0], det[0], -0.5, 0.5];
    const ys = [fente[1], coll[1], cam[1], det[1], -0.2, 0.2];
    const mx = 0.25;
    const ax = axes_egales(r, Math.min(...xs) - mx, Math.max(...xs) + mx, Math.min(...ys) - mx, Math.max(...ys) + mx, [8, 6, 8, 22]).avec(p);
    const ligne = (a: P2, b: P2): void => p.drawLine(ax.px(a[0]), ax.py(a[1]), ax.px(b[0]), ax.py(b[1]));
    p.save();
    p.setClipRect(ax.r);
    const demi_w = DEMI_RESEAU * ca;
    const perp_in: P2 = [din[1], -din[0]];
    p.setPen(dessin.stylo('texte', 1.0, 0.75));
    for (const s of [-1.0, 1.0]) {
      const e: P2 = [coll[0] + s * demi_w * perp_in[0], coll[1] + s * demi_w * perp_in[1]];
      const t = -e[1] / din[1];
      const g: P2 = [e[0] + din[0] * t, e[1] + din[1] * t];
      ligne(fente, e);
      ligne(e, g);
    }
    const perp_cam: P2 = [dout[1], -dout[0]];
    for (let k = 0; k < 13; k++) {
      const lam = 400.0 + 25.0 * k;
      const b = S.angle_sortie(lam, rho, m, al);
      if (b === null) continue;
      const u = directions(al, b)[1];
      const cosu = u[0] * dout[0] + u[1] * dout[1];
      if (cosu <= 0.2) continue;
      const q: P2 = [(u[0] * D_CAM) / cosu, (u[1] * D_CAM) / cosu];
      const f: P2 = [cam[0] + (D_DET * u[0]) / cosu, cam[1] + (D_DET * u[1]) / cosu];
      p.setPen(dessin.stylo(couleur(lam), 1.0, 0.55));
      ligne([0.0, 0.0], q);
      ligne(q, f);
    }
    for (const [lam] of S.raies(this.src())) {
      const b = S.angle_sortie(lam, rho, m, al);
      if (b === null) continue;
      const u = directions(al, b)[1];
      const cosu = u[0] * dout[0] + u[1] * dout[1];
      if (cosu <= 0.2) continue;
      const f: P2 = [cam[0] + (D_DET * u[0]) / cosu, cam[1] + (D_DET * u[1]) / cosu];
      p.setPen(dessin.stylo(couleur(lam), 1.4, 0.9));
      for (const s of [-1.0, 1.0]) {
        const g: P2 = [s * DEMI_RESEAU, 0.0];
        const t = ((cam[0] - g[0]) * dout[0] + (cam[1] - g[1]) * dout[1]) / cosu;
        const q: P2 = [g[0] + t * u[0], g[1] + t * u[1]];
        ligne(g, q);
        ligne(q, f);
      }
    }
    p.setPen(dessin.stylo('soleil', 3.0));
    ligne([-DEMI_RESEAU, 0.0], [DEMI_RESEAU, 0.0]);
    p.setPen(dessin.stylo('accent1', 2.4));
    const h = demi_w * 1.15;
    ligne([coll[0] - h * perp_in[0], coll[1] - h * perp_in[1]], [coll[0] + h * perp_in[0], coll[1] + h * perp_in[1]]);
    const hc = demi_w * 1.6;
    ligne([cam[0] - hc * perp_cam[0], cam[1] - hc * perp_cam[1]], [cam[0] + hc * perp_cam[0], cam[1] + hc * perp_cam[1]]);
    p.setPen(dessin.stylo('texte', 2.4));
    const hd = 0.45;
    ligne([det[0] - hd * perp_cam[0], det[1] - hd * perp_cam[1]], [det[0] + hd * perp_cam[0], det[1] + hd * perp_cam[1]]);
    const hf = 0.06;
    ligne([fente[0] - hf * perp_in[0], fente[1] - hf * perp_in[1]], [fente[0] - 0.012 * perp_in[0], fente[1] - 0.012 * perp_in[1]]);
    ligne([fente[0] + 0.012 * perp_in[0], fente[1] + 0.012 * perp_in[1]], [fente[0] + hf * perp_in[0], fente[1] + hf * perp_in[1]]);
    p.setPen(dessin.stylo('doux', 1.0, 0.8, true));
    ligne([0.0, 0.0], [0.0, 0.9]);
    p.restore();
    const noms: [string, P2][] = [['anim_spectrograph_n_fente', fente], ['anim_spectrograph_n_collimateur', coll],
      ['anim_spectrograph_n_reseau', [0.0, -0.08]], ['anim_spectrograph_n_camera', cam], ['anim_spectrograph_n_detecteur', det]];
    for (const [nom, q] of noms) dessin.etiquette(p, ax.px(q[0]), ax.py(q[1]), tr(nom), 'texte');
    if (!d.possible) dessin.texte(p, ax.r.cx, ax.r.top + 14, tr('anim_spectrograph_pas_d_ordre'), 'accent2', { fond: true });
    dessin.texte(p, ax.r.left + 6, ax.r.bottom + 12, tr('anim_spectrograph_echelle_schema'), 'doux', { centre: false });
  }

  private spectre(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 70) return;
    const src = this.src();
    const d = this.inst();
    if (!d.possible) {
      dessin.texte(p, r.cx, r.cy, tr('anim_spectrograph_pas_de_spectre'), 'accent2', { fond: true });
      return;
    }
    const [x0, x1] = S.fenetre(src, d.fwhm);
    const xs = Array.from({ length: N_SPECTRE + 1 }, (_, k) => x0 + ((x1 - x0) * k) / N_SPECTRE);
    const ys = S.spectre(src, xs, d.fente_nm, d.delta);
    const mx = Math.max(...ys) || 1.0;
    const pts: [number, number][] = xs.map((x, i) => [x, ys[i]! / mx]);
    const ax = new Axes(r, x0, x1, 0.0, 1.25, false, false, [44, 22, 10, 30]).avec(p);
    const dec = x1 - x0 > 20 ? 0 : x1 - x0 > 2 ? 1 : x1 - x0 > 0.2 ? 2 : 3;
    ax.fond(p, { titre_x: tr('anim_spectrograph_axe_lambda'), titre_y: tr('anim_spectrograph_axe_intensite'), fmt_x: (v) => nombre(v, dec), n_x: 5 });
    p.save();
    p.setPen(null);
    const n = N_SPECTRE / 2;
    const larg = ax.r.w / n;
    for (let k = 0; k < n; k++) {
      const [rr, gg, bb] = couleur_longueur_onde(xs[2 * k + 1]!);
      const f = Math.max(0.0, Math.min(1.0, ys[2 * k + 1]! / mx));
      p.setBrush(new Couleur(Math.floor(rr * f), Math.floor(gg * f), Math.floor(bb * f)));
      p.drawRect(new Rect(ax.r.left + k * larg, r.top + 2, larg + 0.6, 16));
    }
    p.restore();
    for (const [lam] of S.raies(src)) ax.verticale(lam, 'doux', 1.0);
    ax.remplir(pts, 'accent1', 0.18, 0.0);
    ax.courbe(pts, 'accent1', 2.0);
    const sep = S.separation(src, d.fente_nm, d.delta);
    dessin.texte(p, ax.r.left + 8, ax.r.top + 12, tr('anim_spectrograph_etat_court_' + sep.etat), 'accent2', { centre: false, fond: true });
    dessin.texte(p, ax.r.left + 8, ax.r.top + 30, tr('anim_spectrograph_legende_raies'), 'doux', { centre: false, fond: true });
  }

  private courbe_r(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 70) return;
    const src = this.src();
    const args: [number, number, number, number, number, number] = [this.lam0(), this.rho(), this.m(), this.incidence.value(), this.longueur.value(), this.f_coll.value()];
    const cle = args.join(',');
    if (cle !== this.courbe_cle) {
      this.courbe_cle = cle;
      this.courbe = S.courbe_resolution(...args);
    }
    const c = this.courbe;
    const d = this.inst();
    const rn = S.r_necessaire(src);
    const valeurs = [...c.flatMap(([, a, b]) => [a, b]), d.r_diff, rn, ...S.INSTRUMENTS.map(([, x]) => x)];
    const y0 = Math.max(10.0, Math.min(...valeurs) / 2.0);
    const y1 = Math.max(...valeurs) * 2.0;
    const ax = new Axes(r, 5.0, 500.0, y0, y1, true, true, [56, 6, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_spectrograph_axe_fente'), titre_y: tr('anim_spectrograph_axe_r') });
    for (const [k, v] of S.INSTRUMENTS) ax.horizontale(v, 'doux', 1.0, true, tr('anim_spectrograph_i_' + k));
    ax.horizontale(rn, 'meridien', 1.4, true, tr('anim_spectrograph_r_necessaire'));
    ax.horizontale(d.r_diff, 'accent3', 1.4, false, tr('anim_spectrograph_r_mn'));
    ax.courbe(c.map(([s, a]) => [s, a] as [number, number]), 'accent2', 1.6, 1.0, true);
    ax.courbe(c.map(([s, , b]) => [s, b] as [number, number]), 'accent1', 2.4);
    dessin.disque(p, ax.px(this.fente.value()), ax.py(d.r_instr), 4.5, 'accent1');
    dessin.texte(p, ax.r.left + 8, ax.r.bottom - 28, tr('anim_spectrograph_legende_fente'), 'accent2', { centre: false, fond: true });
    dessin.texte(p, ax.r.left + 8, ax.r.bottom - 10, tr('anim_spectrograph_legende_fwhm'), 'accent1', { centre: false, fond: true });
  }
}
