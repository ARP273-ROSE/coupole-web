/**
 * Affichage de la météo des créneaux (jumeau des fonctions texte_court, lignes_detail, lignes_nuit et etat de
 * coupole/modules/td/meteo.py) : mêmes textes, mêmes pastilles.  Calcul : src/calc/td_meteo.ts.
 */
import * as M from '../calc/td_meteo';
import { tr } from '../i18n/i18n';
import { pround } from '../noyau/py';

/** Couleurs des pastilles (classes .wx-vert, .wx-orange, .wx-rouge de app.css), les mêmes que Coupole. */
export const COULEURS: Record<M.Pastille, string> = { vert: '#2e9d4a', orange: '#e08a1e', rouge: '#d23c3c' };

const n = (x: number | null, c = 0): string => {
  if (x === null || !Number.isFinite(x)) return '—';
  const s = (c === 0 ? String(pround(x)) : x.toFixed(c)).replace('-', '−');
  return document.documentElement.lang === 'en' ? s : s.replace('.', ',');
};
const esc = (s: string): string => s.replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[x]!);
// classes et non style="…" : la politique de sécurité (style-src 'self') refuse les styles en ligne
const point = (p: M.Pastille | null): string => (p ? `<span class="wx-pt wx-${p}">●</span> ` : '');

export function texteCourt(m: M.MeteoCreneau | null | undefined): string {
  if (!m) return '';
  let niv: string = m.niveau;
  const p = M.probaAffichee(m);
  if ((niv === 'ensemble' || niv === 'climatologie') && p === null) niv = 'indisponible';
  return tr('wx_court_' + niv, { mot: m.pastille ? tr('wx_' + m.pastille) : '', p: p === null ? '' : M.pct(100 * p) });
}

/** Pastilles d'une ligne du tableau : grande (le créneau, la pire des deux), petites (chaque lieu). */
export function pastilles(m: M.MeteoCreneau | null | undefined): string {
  if (!m?.pastille) return '';
  return `<span class="wx-pt wx-grand wx-${m.pastille}">●</span>` +
    m.sites.map((x) => (x.pastille ? `<span class="wx-pt wx-petit wx-${x.pastille}">●</span>` : '')).join('');
}

export function lignesDetail(m: M.MeteoCreneau | null | undefined, noms: string[], quand: string): string[] {
  if (!m) return [];
  if (m.niveau === 'passe') return [tr('wx_d_passe')];
  const p = M.probaAffichee(m);
  const pp = n(p === null ? null : 100 * p);
  const s = n(M.SEUILS.degage);
  let out: string[];
  if (m.niveau === 'prevision' || m.niveau === 'tendance') out = [tr('wx_d_' + m.niveau, { quand })];
  else if (m.niveau === 'ensemble') out = [tr('wx_d_ensemble', { quand, s, p: pp })];
  else if (m.niveau === 'climatologie') out = [tr('wx_d_climatologie', { a: M.ANNEES_CLIMATO, s, p: pp })];
  else out = [tr('wx_d_indisponible')];
  m.sites.forEach((x, k) => {
    const nom = esc(noms[k]!);
    let li: string;
    if (x.niveau === 'prevision' || x.niveau === 'tendance') {
      li = tr('wx_d_site', { nom, n: n(x.nuages), b: n(x.bas), m: n(x.moyen), h: n(x.haut), pl: n(x.pluie), hr: n(x.hr),
        td: n(x.rosee, 1), t: n(x.temp, 1), v: n(x.vent), r: n(x.rafales) });
      if (x.raisons.length) li += ' — ' + tr('wx_d_raisons', { liste: x.raisons.map((r) => tr(r)).join(', ') });
    } else if (x.niveau === 'ensemble') li = tr('wx_d_site_ensemble', { nom, p: n(100 * x.proba!), n: x.n, c: n(x.nuages) });
    else if (x.niveau === 'climatologie') li = tr('wx_d_site_climatologie', { nom, p: n(100 * x.proba!), n: x.n });
    else li = tr('wx_d_site_indisponible', { nom });
    out.push(point(x.pastille) + li);
  });
  if (m.niveau === 'prevision' || m.niveau === 'tendance' || m.niveau === 'ensemble') out.push(`<i>${tr('wx_d_seuils')}</i>`);
  out.push(`<small>${tr('wx_attribution')}</small>`);
  return out;
}

export function lignesNuit(ms: M.MeteoSite[], instants: Date[], heure: (t: Date) => string, quand: string): string[] {
  const out: string[] = [];
  const nivs = ms.map((m) => m.niveau);
  for (const niv of ['prevision', 'tendance', 'ensemble', 'climatologie']) {
    if (nivs.includes(niv as M.Niveau)) out.push(tr(`wx_d_${niv}_nuit`, { quand, s: n(M.SEUILS.degage), a: M.ANNEES_CLIMATO }));
  }
  ms.forEach((m, i) => {
    const h = heure(instants[i]!);
    const mot = m.pastille ? tr('wx_' + m.pastille) : '';
    let li: string;
    if (m.niveau === 'prevision' || m.niveau === 'tendance') {
      li = tr('wx_h_prevision', { heure: h, mot, n: n(m.nuages), b: n(m.bas), m: n(m.moyen), h: n(m.haut), pl: n(m.pluie), hr: n(m.hr), v: n(m.vent) });
      if (m.raisons.length) li += ` (${m.raisons.map((r) => tr(r)).join(', ')})`;
    } else if (m.niveau === 'ensemble') li = tr('wx_h_ensemble', { heure: h, mot, p: n(100 * m.proba!) });
    else if (m.niveau === 'climatologie') li = tr('wx_h_climatologie', { heure: h, p: n(100 * m.proba!) });
    else if (m.niveau === 'passe') return;
    else li = tr('wx_h_indisponible', { heure: h });
    out.push(point(m.pastille) + li);
  });
  if (nivs.some((x) => x === 'prevision' || x === 'tendance' || x === 'ensemble')) out.push(`<i>${tr('wx_d_seuils_lieu')}</i>`);
  out.push(`<small>${tr('wx_attribution')}</small>`);
  return out;
}

export function etat(info: M.Info | null | undefined, quand: string): string {
  if (!info || info.etat === 'aucune') return '';
  if (info.etat === 'indisponible') return tr('wx_etat_indisponible');
  let s = info.obtenue ? tr('wx_etat_ok', { quand }) : tr('wx_etat_statistique');
  if (info.etat === 'partielle') s += ' ' + tr('wx_etat_partielle');
  return s;
}
