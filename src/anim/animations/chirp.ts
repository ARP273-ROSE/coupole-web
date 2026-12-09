/**
 * Ondes gravitationnelles : le chirp.  Deux corps compacts spiralent l'un vers l'autre : la fréquence de l'onde et son
 * amplitude montent jusqu'à la fusion.  La forme de l'onde h(t), la loi f(τ) à l'ordre quadrupolaire comparée pour
 * GW150914 et GW170817 avec la bande des détecteurs LIGO et Virgo, et l'orbite à l'échelle.  Jumeau de
 * `animations/chirp.py` de Coupole (calculs : `calc/chirp.ts`).
 */
import * as C from '../../calc/chirp';
import { tr } from '../../i18n/i18n';
import * as dessin from '../../noyau/dessin';
import { Axes } from '../../noyau/graphe';
import { type Peintre, Rect } from '../../noyau/peintre';
import { Animation, type Choix, nombre, type Reglage } from '../base';
import { axes_egales } from './foyers';
import { exposant, sci } from './microlentille';

const DUREE = 8.0;
const ATTENTE = 0.15;
const N_ONDE = 3000;
const CYCLES_DESSINABLES = 80;
const F_MIN_PISTE = 10.0;

/** x avec n chiffres significatifs. */
export function chiffres(x: number, n = 3): string {
  if (x <= 0.0 || !Number.isFinite(x)) return nombre(x, 0);
  return nombre(x, Math.max(0, n - 1 - Math.floor(Math.log10(x))));
}

export class Chirp extends Animation {
  static override ID = 'gwchirp';
  static override LECTURE_AU_DEPART = true;

  systeme!: Choix;
  m1!: Reglage;
  m2!: Reglage;
  distance!: Reglage;
  f0!: Reglage;
  x = 0.0;
  private cle_onde = '';
  private onde_: [number, number][] = [];

  override construire(): void {
    this.systeme = this.choix('systeme', C.ORDRE.map((k) => ['anim_gwchirp_s_' + k, k] as [string, string]), 'gw150914');
    this.m1 = this.curseur('m1', 1.0, 100.0, 36.0, { dec: 1, unite: 'M☉', log: true });
    this.m2 = this.curseur('m2', 1.0, 100.0, 29.0, { dec: 1, unite: 'M☉', log: true });
    this.distance = this.curseur('distance', 1.0, 3000.0, 410.0, { dec: 0, unite: 'Mpc', log: true });
    this.f0 = this.curseur('f0', 10.0, 100.0, 30.0, { dec: 1, unite: 'Hz', log: true });
    this.x = 0.0;
    this.reglages_utiles();
  }

  private reglages_utiles(): void {
    const libre = this.systeme.currentData() === 'libre';
    for (const w of [this.m1, this.m2, this.distance]) w.setVisible(libre);
  }

  override reglage_change(): void {
    if (this.f0) this.reglages_utiles();
    super.reglage_change();
  }

  override etat_initial(): void {
    this.x = 0.0;
  }

  override avancer(dt: number): void {
    const x = this.x + dt / DUREE;
    this.x = x > 1.0 + ATTENTE ? 0.0 : x;
  }

  // ------------------------------------------------------------ calculs
  params(): C.Systeme {
    return C.systeme(String(this.systeme.currentData()), this.m1.value(), this.m2.value(), this.distance.value());
  }

  masses(): [number, number] {
    const k = String(this.systeme.currentData());
    const P = this.params();
    if (k === 'libre') return [this.m1.value(), this.m2.value()];
    const e = C.EVENEMENTS[k]!;
    if (e.m1 === null || e.m2 === null) return [P.m_tot / 2.0, P.m_tot / 2.0];
    return [(P.m_tot * e.m1) / (e.m1 + e.m2), (P.m_tot * e.m2) / (e.m1 + e.m2)];
  }

  etat(): C.Etat {
    const P = this.params();
    return C.etat(P.mc, P.m_tot, P.d, this.f0.value(), Math.min(1.0, this.x));
  }

  onde(): [number, number][] {
    const P = this.params();
    const cle = [P.mc, P.m_tot, P.d, this.f0.value()].join(',');
    if (cle !== this.cle_onde) {
      this.cle_onde = cle;
      this.onde_ = C.forme_onde(P.mc, P.m_tot, P.d, this.f0.value(), N_ONDE);
    }
    return this.onde_;
  }

  // ------------------------------------------------------------ valeurs
  override valeurs(): [string, string][] {
    const k = String(this.systeme.currentData());
    const P = this.params();
    const E = this.etat();
    const [m1, m2] = this.masses();
    const mc = k === 'libre'
      ? tr('anim_gwchirp_mc_libre', { mc: chiffres(P.mc, 4), m1: nombre(m1, 1), m2: nombre(m2, 1) })
      : tr('anim_gwchirp_mc_evenement', { mc: chiffres(P.mc, 4), ms: chiffres(C.EVENEMENTS[k]!.mc_source, 4), z: nombre(P.z, 3) });
    const fi = C.f_isco(P.m_tot);
    const [duree, n_bande] = C.dans_la_bande(P.mc, P.m_tot);
    const bande = tr('anim_gwchirp_bande', { d: chiffres(duree, 3), n: nombre(n_bande, n_bande < 100 ? 1 : 0) });
    let pub: string;
    if (k === 'gw150914') {
      pub = tr('anim_gwchirp_pub_gw150914', { n: nombre(C.cycles(35.0, 150.0, P.mc), 1), d: nombre(C.tau_de_f(35.0, P.mc) - C.tau_de_f(150.0, P.mc), 2), f: chiffres(fi, 3) });
    } else if (k === 'gw170817') {
      pub = tr('anim_gwchirp_pub_gw170817', { d: nombre(C.tau_de_f(24.0, P.mc), 1), n: nombre(C.cycles(24.0, fi, P.mc), 0) });
    } else pub = tr('anim_gwchirp_pub_libre');
    const isco = tr('anim_gwchirp_isco', { f: chiffres(fi, 3), a: chiffres(C.separation_km(fi, P.m_tot), 3) });
    let maintenant: string;
    let h = '—';
    let a = '—';
    let restants = '—';
    if (E.possible) {
      const rs = C.rayon_schwarzschild_km(P.m_tot);
      maintenant = tr('anim_gwchirp_maintenant', { t: chiffres(E.tau! - E.tau_isco!, 3), f: chiffres(E.f!, 3), fd: chiffres(E.fdot!, 3) });
      h = tr('anim_gwchirp_h', { h: sci(E.h!, 2), dl: sci(E.h! * C.BRAS_LIGO, 1) });
      a = tr('anim_gwchirp_a', { a: chiffres(E.a!, 3), r: nombre(E.a! / rs, 1) });
      restants = tr('anim_gwchirp_cycles', { n: nombre(E.cycles!, E.cycles! < 100 ? 1 : 0), N: nombre(E.cycles_total!, E.cycles_total! < 100 ? 1 : 0) });
    } else maintenant = tr('anim_gwchirp_impossible');
    return [
      [tr('anim_gwchirp_v_systeme'), tr('anim_gwchirp_desc_' + k)],
      [tr('anim_gwchirp_v_mc'), mc],
      [tr('anim_gwchirp_v_maintenant'), maintenant],
      [tr('anim_gwchirp_v_h'), h],
      [tr('anim_gwchirp_v_a'), a],
      [tr('anim_gwchirp_v_cycles'), restants],
      [tr('anim_gwchirp_v_isco'), isco],
      [tr('anim_gwchirp_v_bande'), bande],
      [tr('anim_gwchirp_v_pub'), pub],
      [tr('anim_gwchirp_v_loi'), tr('anim_gwchirp_loi')],
      [tr('anim_gwchirp_v_hypotheses'), tr('anim_gwchirp_hypotheses')],
    ];
  }

  // ------------------------------------------------------------ dessin
  override dessiner(p: Peintre, rect: Rect): void {
    const z = dessin.zones_principale(rect, 2, 0.5);
    this.onde_dessin(p, dessin.cadre(p, z[0]!, tr('anim_gwchirp_t_onde')));
    this.pistes(p, dessin.cadre(p, z[1]!, tr('anim_gwchirp_t_pistes')));
    this.orbite(p, dessin.cadre(p, z[2]!, tr('anim_gwchirp_t_orbite')));
  }

  private onde_dessin(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 70) return;
    const E = this.etat();
    if (!E.possible) {
      dessin.texte(p, r.cx, r.cy, tr('anim_gwchirp_impossible'), 'accent3');
      return;
    }
    const pts = this.onde();
    const P = this.params();
    const span = E.tau0! - E.tau_isco!;
    const h_max = C.amplitude(E.f_isco, P.mc, P.d);
    const u = 10.0 ** Math.floor(Math.log10(h_max));
    const y1 = (h_max / u) * 1.2;
    const ax = new Axes(r, -span, 0.0, -y1, y1, false, false, [44, 8, 10, 30]).avec(p);
    const unite = '10' + exposant(Math.round(Math.log10(u)));
    ax.fond(p, { titre_x: tr('anim_gwchirp_axe_t'), titre_y: tr('anim_gwchirp_axe_h', { u: unite }) });
    const t_now = -(E.tau! - E.tau_isco!);
    const dedans = pts.filter(([t]) => t <= t_now + 1e-12).map(([t, hh]) => [t, hh / u] as [number, number]);
    if (E.cycles_total! > CYCLES_DESSINABLES) {
      const env: [number, number][] = [];
      for (let k = 0; k <= 300; k++) {
        const tau = E.tau0! - ((E.tau0! - E.tau_isco!) * k) / 300.0;
        if (E.tau_isco! - tau <= t_now + 1e-12) env.push([E.tau_isco! - tau, C.amplitude(C.f_de_tau(tau, P.mc), P.mc, P.d) / u]);
      }
      if (env.length > 1) ax.remplir([...env, ...env.slice().reverse().map(([t, y]) => [t, -y] as [number, number])], 'accent2', 0.45);
    } else ax.courbe(dedans, 'accent2', 1.4);
    ax.verticale(t_now, 'accent3', 1.0);
    dessin.texte(p, ax.r.left + 8, ax.r.top + 12, tr('anim_gwchirp_legende_onde', { f: chiffres(E.f!, 3) }), 'texte', { centre: false, fond: true });
    if (E.cycles_total! > CYCLES_DESSINABLES) {
      dessin.texte(p, ax.r.left + 8, ax.r.top + 30, tr('anim_gwchirp_enveloppe', { n: nombre(E.cycles_total!, 0) }), 'accent2', { centre: false, fond: true });
    }
  }

  private pistes(p: Peintre, r: Rect): void {
    if (r.w < 80 || r.h < 60) return;
    const ax = new Axes(r, 1000.0, 0.001, F_MIN_PISTE, 3000.0, true, true, [44, 8, 10, 30]).avec(p);
    ax.fond(p, { titre_x: tr('anim_gwchirp_axe_tau'), titre_y: tr('anim_gwchirp_axe_f') });
    p.save();
    p.setClipRect(ax.r);
    const yb0 = ax.py(C.BANDE[0]);
    const yb1 = ax.py(C.BANDE[1]);
    p.fillRect(new Rect(ax.r.left, yb1, ax.r.w, yb0 - yb1), dessin.c('accent1', 0.12));
    const ys0 = ax.py(C.BANDE_SENSIBLE[0]);
    const ys1 = ax.py(C.BANDE_SENSIBLE[1]);
    p.fillRect(new Rect(ax.r.left, ys1, ax.r.w, ys0 - ys1), dessin.c('accent1', 0.18));
    const k = String(this.systeme.currentData());
    for (const [cle, couleur] of [['gw150914', 'accent2'], ['gw170817', 'meridien']] as const) {
      const e = C.EVENEMENTS[cle]!;
      ax.courbe(C.piste(e.mc, e.m_tot, F_MIN_PISTE, 120), couleur, cle === k ? 2.2 : 1.2, cle === k ? 1.0 : 0.6);
    }
    const P = this.params();
    if (k === 'libre') ax.courbe(C.piste(P.mc, P.m_tot, F_MIN_PISTE, 120), 'accent3', 2.2);
    const E = this.etat();
    p.restore();
    if (E.possible) dessin.disque(p, ax.px(Math.max(E.tau!, 1e-3)), ax.py(E.f!), 4.0, 'accent3');
    dessin.texte(p, ax.r.left + 6, ax.r.top + 12, tr('anim_gwchirp_legende_pistes'), 'texte', { centre: false, fond: true });
    dessin.texte(p, ax.r.left + 6, ax.r.bottom - 10, tr('anim_gwchirp_legende_bande'), 'accent1', { centre: false, fond: true });
  }

  private orbite(p: Peintre, r: Rect): void {
    if (r.w < 60 || r.h < 60) return;
    const E = this.etat();
    if (!E.possible) return;
    const P = this.params();
    const [m1, m2] = this.masses();
    const a0 = C.separation_km(this.f0.value(), P.m_tot);
    const L = 0.62 * a0;
    const ax = axes_egales(r, -L, L, -L, L, [8, 6, 8, 22]).avec(p);
    const a = E.a!;
    const ang = -C.phase(E.tau!, P.mc) / 2.0;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const r1 = (a * m2) / P.m_tot;
    const r2 = (a * m1) / P.m_tot;
    const ech = ax.px(1.0) - ax.px(0.0);
    p.setPen(dessin.stylo('doux', 1.0, 0.7, true));
    p.setBrush(null);
    for (const rr of [r1, r2]) p.drawEllipse(ax.px(0.0), ax.py(0.0), rr * ech, rr * ech);
    for (const [rr, sg, m] of [[r1, 1.0, m1], [r2, -1.0, m2]] as const) {
      dessin.disque(p, ax.px(sg * rr * c), ax.py(sg * rr * s), Math.max(2.5, C.rayon_schwarzschild_km(m) * ech), 'nuit', 'texte');
    }
    dessin.texte(p, ax.r.left + 6, ax.r.top + 12, tr('anim_gwchirp_legende_orbite', { a: chiffres(a, 3) }), 'texte', { centre: false, fond: true });
    dessin.texte(p, ax.r.left + 6, ax.r.bottom + 14, tr('anim_gwchirp_echelle_orbite'), 'doux', { centre: false });
  }
}
