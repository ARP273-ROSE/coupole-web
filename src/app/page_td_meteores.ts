/**
 * Calculateur « Pluies de météores » (#/td/meteores) : jumeau du panneau de Coupole (td/gui_meteores.py) — lieu,
 * lieux gardés, relief et réglages à gauche ; onglets Calendrier, Une nuit (graphique, crépuscules, Lune, où regarder,
 * heure par heure, exports), Campagne (meilleures nuits, agenda .ics, CSV), Réduction (ZHR, indice r, LM par comptage)
 * et Séance IMO.  Calcul : src/calc/td_meteores.ts et td_relief.ts (profil gardé dans le navigateur : hors ligne).
 */
import { CoordonneeIllisible, lireAltitude, lirePosition } from '../calc/coordonnees';
import * as M from '../calc/td_meteores';
import * as RL from '../calc/td_relief';
import * as MT from '../calc/td_meteo';
import * as V from './meteo_vue';
import type { Site } from '../calc/td_planif';
import { tr } from '../i18n/i18n';
import { onglets } from './composants';
import { h, icone } from './dom';
import type { Page } from './page_apropos';
import { boutonLieu } from './page_td';

const CLE_MEMOIRE = 'coupole-td-meteores';
const CLE_LIEUX = 'coupole-td-meteores-lieux';
const CLE_SEANCE = 'coupole-td-meteores-seance';

interface LieuGarde { nom: string; p: string; alt: string; lm: number; lueurs: string }
interface RepereSaisi { heure: string; pause: string; nuages: string; lm: string; comptes: string; mags: string }
const COULEURS = ['#e0803a', '#3a9be0', '#4caf50', '#b05fd0', '#d0b030'];

const en = (): boolean => document.documentElement.lang === 'en';
const nombre = (x: number | null | undefined, c = 1): string => {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—';
  const s = (Math.abs(x) < 0.5 * 10 ** -c ? 0 : x).toFixed(c).replace('-', '−');
  return en() ? s : s.replace('.', ',');
};
const nomDe = (x: { nom: { fr: string; en: string } }): string => (en() ? x.nom.en : x.nom.fr);
const esc = (s: string): string => s.replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[x]!);

function lire<T>(cle: string, defaut: T): T {
  try {
    const v = localStorage.getItem(cle);
    return v === null ? defaut : (JSON.parse(v) as T);
  } catch {
    return defaut;
  }
}

function ecrire(cle: string, v: unknown): void {
  try {
    localStorage.setItem(cle, JSON.stringify(v));
  } catch {
    /* navigation privée : rien n'est gardé */
  }
}

function telecharger(nom: string, contenu: string, type: string): void {
  const a = h('a', {});
  a.download = nom;
  a.href = URL.createObjectURL(new Blob([contenu], { type }));
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function lireJour(s: string): [number, number, number] {
  const m = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})\s*$/.exec(s);
  if (!m) throw new CoordonneeIllisible('mt_err_date', { texte: s });
  return [+m[1]!, +m[2]!, +m[3]!];
}

export function lireInstant(s: string, locale: boolean): Date {
  const m = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})\s*$/.exec(s);
  if (!m) throw new CoordonneeIllisible('mt_err_date', { texte: s });
  const v = [+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!] as const;
  return locale ? new Date(...v) : new Date(Date.UTC(...v));
}

export function lireMagnitudes(s: string): Record<number, number> {
  const out: Record<number, number> = {};
  for (const morceau of s.replace(/[,;]/g, ' ').split(/\s+/).filter(Boolean)) {
    const m = /^([+−-]?\d+):(\d+)$/.exec(morceau);
    if (!m) throw new CoordonneeIllisible('mt_r_mags_aide');
    const k = Number(m[1]!.replace('−', '-'));
    out[k] = (out[k] ?? 0) + Number(m[2]);
  }
  return out;
}

/** « 120-160 300-330 » → [[120, 160], [300, 330]] (jumeau de gui_meteores.lire_secteurs). */
export function lireSecteurs(s: string): [number, number][] {
  const out: [number, number][] = [];
  for (const m of s.replace(/[,;]/g, ' ').split(/\s+/).filter(Boolean)) {
    const x = /^(\d+(?:\.\d+)?)[-–/](\d+(?:\.\d+)?)$/.exec(m);
    if (!x || +x[1]! > 360 || +x[2]! > 360) throw new CoordonneeIllisible('mt_err_lueurs', { texte: s });
    out.push([+x[1]!, +x[2]!]);
  }
  return out;
}

/** « 2:12 17:9 » → [[2, 12], [17, 9]]. */
export function lireComptagesLm(s: string): [number, number][] {
  const out: [number, number][] = [];
  for (const m of s.replace(/[,;]/g, ' ').split(/\s+/).filter(Boolean)) {
    const x = /^(\d{1,2})[:=/](\d{1,3})$/.exec(m);
    if (!x) throw new CoordonneeIllisible('mt_lm_err_saisie');
    out.push([+x[1]!, +x[2]!]);
  }
  if (!out.length) throw new CoordonneeIllisible('mt_lm_err_saisie');
  return out;
}

/** « GEM:21 SPO:4 » → {GEM: 21, SPO: 4}. */
export function lireComptes(s: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const m of s.replace(/[,;]/g, ' ').split(/\s+/).filter(Boolean)) {
    const x = /^([A-Za-z]{3})[:=](\d{1,4})$/.exec(m);
    if (!x) throw new CoordonneeIllisible('mt_s_err_saisie', { texte: m });
    const c = x[1]!.toUpperCase();
    out[c] = (out[c] ?? 0) + Number(x[2]);
  }
  return out;
}

/** « GEM 1:3 2:5.5 ; SPO 3:4 » → {GEM: {1: 3, 2: 5.5}, SPO: {3: 4}} (demi-météores permis). */
export function lireMagsSeance(s: string): Record<string, Record<number, number>> {
  const out: Record<string, Record<number, number>> = {};
  let code: string | null = null;
  for (const m of s.replace(/;/g, ' ; ').split(/\s+/).filter(Boolean)) {
    if (m === ';') {
      code = null;
      continue;
    }
    if (/^[A-Za-z]{3}$/.test(m)) {
      code = m.toUpperCase();
      out[code] ??= {};
      continue;
    }
    const x = /^([+−-]?\d)[:=](\d+(?:[.,]5)?)$/.exec(m);
    if (!x || code === null) throw new CoordonneeIllisible('mt_s_err_saisie', { texte: m });
    const k = Number(x[1]!.replace('−', '-'));
    out[code]![k] = (out[code]![k] ?? 0) + Number(x[2]!.replace(',', '.'));
  }
  return out;
}

const aujourdhui = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function pageMeteores(): Page {
  const memo = lire<Record<string, string>>(CLE_MEMOIRE, {});
  const garder = (cle: string, v: string): void => {
    memo[cle] = v;
    ecrire(CLE_MEMOIRE, memo);
  };
  const champs: Record<string, HTMLInputElement> = {};
  const champ = (cle: string, libelle: string, aide: string, indice: string, attrs: Record<string, string> = {}, memoriser = true): HTMLElement => {
    const i = h('input', { type: 'text', id: 'mt-' + cle, autocomplete: 'off', spellcheck: 'false', placeholder: indice ? tr(indice) : '', title: tr(aide), ...attrs });
    i.value = (memoriser ? memo[cle] : undefined) ?? attrs.value ?? '';
    if (memoriser) i.addEventListener('change', () => garder(cle, i.value));
    if (attrs.type === 'date') {
      // un clic n'importe où dans le champ ouvre le calendrier (pas seulement la petite icône)
      i.addEventListener('click', () => {
        try {
          (i as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
        } catch {
          /* navigateur sans showPicker, ou appel refusé : la saisie au clavier reste possible */
        }
      });
    }
    champs[cle] = i;
    return h('label', { class: 'td-champ', for: 'mt-' + cle }, h('span', { text: libelle }), i);
  };
  const nombreChamp = (cle: string, libelle: string, aide: string, defaut: number, min: number, max: number, pas: number, memoriser = true): HTMLElement =>
    champ(cle, libelle, aide, '', { type: 'number', min: String(min), max: String(max), step: String(pas), value: String(defaut) }, memoriser);
  const v = (k: string): number => Number(champs[k]!.value);
  const locale = h('input', { type: 'checkbox', id: 'mt-locale', title: tr('mt_locale_aide') });
  locale.checked = memo.locale === '1';
  const etat = h('p', { class: 'td-etat', role: 'status', 'aria-live': 'polite' });
  const bExemple = h('button', { type: 'button', class: 'bouton', text: tr('pl_exemple'), title: tr('pl_exemple_aide') });

  // lieux gardés (nom, position, altitude, LM habituelle, lueurs à éviter)
  let lieux = lire<LieuGarde[]>(CLE_LIEUX, []).filter((x) => x && typeof x === 'object' && typeof x.nom === 'string');
  const choixLieu = h('select', { id: 'mt-lieux', title: tr('mt_lieux_aide') });
  const bGarderLieu = h('button', { type: 'button', class: 'bouton', text: tr('mt_lieu_garder'), title: tr('mt_lieu_garder_aide') });
  const bOublierLieu = h('button', { type: 'button', class: 'bouton', text: tr('mt_lieu_oublier'), title: tr('mt_lieu_oublier_aide') });
  const remplirLieux = (choisi = ''): void => {
    choixLieu.replaceChildren(h('option', { value: '', text: lieux.length ? '—' : tr('mt_lieux_aucun') }),
      ...lieux.map((x, k) => h('option', { value: String(k), text: x.nom })));
    const k = lieux.findIndex((x) => x.nom === choisi);
    choixLieu.value = k >= 0 ? String(k) : '';
  };
  remplirLieux();

  // relief
  const caseRelief = h('input', { type: 'checkbox', id: 'mt-relief', title: tr('rl_case_aide') });
  caseRelief.checked = memo.relief === '1';
  const bRelief = h('button', { type: 'button', class: 'bouton', text: tr('rl_mnt'), title: tr('web_rl_mnt_aide') });
  const lRelief = h('p', { class: 'td-etat', role: 'status', 'aria-live': 'polite' });
  let hMnt: RL.Horizon | null = null;
  let reliefCharge: { annule: boolean } | null = null;

  const formulaire = h('div', { class: 'td-formulaire' },
    h('fieldset', { class: 'td-lieu' }, h('legend', { text: tr('mt_lieu') }),
      champ('nom', tr('pl_nom'), 'pl_nom_aide', 'pl_nom_indice'),
      champ('p', tr('td_p'), 'td_p_aide', 'td_p_indice'),
      champ('alt', tr('td_alt'), 'td_alt_aide', 'td_alt_indice'),
      boutonLieu(1, () => champs.p!, () => champs.alt!, () => champs.nom!),
      champ('lueurs', tr('mt_lueurs'), 'mt_lueurs_aide', 'mt_lueurs_indice'),
      h('label', { class: 'td-champ', for: 'mt-lieux' }, h('span', { text: tr('mt_lieux') }), choixLieu),
      h('div', { class: 'td-boutons' }, bGarderLieu, bOublierLieu)),
    h('fieldset', { class: 'td-lieu' }, h('legend', { text: tr('rl_titre') }),
      h('label', { class: 'pl-case', for: 'mt-relief' }, caseRelief, h('span', { text: tr('rl_case') })),
      champ('relief_manuel', tr('rl_manuel'), 'rl_manuel_aide', 'rl_manuel_indice'),
      h('div', { class: 'td-boutons' }, bRelief), lRelief),
    h('div', { class: 'td-sigmas' },
      nombreChamp('lm', tr('mt_lm'), 'mt_lm_aide', 6.0, 2, 7.5, 0.1),
      nombreChamp('f', tr('mt_f'), 'mt_f_aide', 1.0, 0.1, 1, 0.05)),
    h('label', { class: 'pl-case', for: 'mt-locale' }, locale, h('span', { text: tr('mt_locale') })),
    h('div', { class: 'td-boutons' }, bExemple), etat);

  const site = (obligatoire = true): Site | null => {
    const txt = champs.p!.value;
    if (!txt.trim()) {
      if (obligatoire) throw new CoordonneeIllisible('mt_err_lieu');
      return null;
    }
    const p = lirePosition(txt);
    return { lat: p.lat, lon: p.lon, alt_m: lireAltitude(champs.alt!.value), nom: champs.nom!.value.trim() };
  };
  const probleme = (e: unknown): void => {
    etat.textContent = e instanceof CoordonneeIllisible ? tr(e.cle, e.valeurs) : String(e).slice(0, 200);
  };
  const fmt = (x: Date, o: Intl.DateTimeFormatOptions, utc = true): string => {
    const s = new Intl.DateTimeFormat(en() ? 'en-GB' : 'fr-FR', { ...o, ...(locale.checked ? {} : { timeZone: 'UTC' }) }).format(x);
    return !locale.checked && utc && o.hour ? s + ' UTC' : s;
  };
  const heure = (x: Date): string => fmt(x, { hour: '2-digit', minute: '2-digit', hour12: false });
  const jourMois = (x: Date): string => fmt(x, { day: '2-digit', month: '2-digit' });

  // ------------------------------------------------------------------ relief
  const dateCourte = (iso: string): string => iso.replace('T', ' ');
  function etatRelief(duCache = true): void {
    let txt = '';
    if (champs.relief_manuel!.value.trim()) {
      try {
        const H = RL.lireManuel(champs.relief_manuel!.value);
        const [hm, az] = RL.maximum(H);
        txt = tr('rl_manuel_ok', { n: H.az.length, h: nombre(hm, 0), az: nombre(az, 0) });
      } catch (e) {
        txt = tr(e instanceof RL.ReliefIndisponible ? e.cle : (e as Error).message);
      }
    } else if (hMnt) {
      const [hm, az] = RL.maximum(hMnt);
      txt = tr(hMnt.fournisseur === 'tuiles' ? 'web_rl_obtenu_tuiles' : 'rl_obtenu', { quand: tr(duCache ? 'rl_du_cache' : 'rl_telecharge', { date: dateCourte(hMnt.obtenu) }), h: nombre(hm, 0), az: nombre(az, 0) });
    } else if (caseRelief.checked) txt = tr('rl_absent');
    lRelief.textContent = txt;
  }
  function reliefDuLieu(): void {
    hMnt = null;
    try {
      const s = site(false);
      if (s) hMnt = RL.lireCache(s.lat, s.lon);
    } catch {
      hMnt = null;
    }
    etatRelief();
  }
  /** [horizon employé ou null, relief demandé mais absent ?] */
  function horizon(): [RL.Horizon | null, boolean] {
    if (!caseRelief.checked) return [null, false];
    if (champs.relief_manuel!.value.trim()) {
      try {
        return [RL.lireManuel(champs.relief_manuel!.value), false];
      } catch {
        return [null, true];
      }
    }
    return [hMnt, hMnt === null];
  }
  /** Profil du terrain : asynchrone (tuiles de terrain en quelques secondes, repli Open-Meteo ~2 min), jamais bloquant ; gardé ensuite. */
  async function telechargerRelief(): Promise<void> {
    let s: Site;
    try {
      s = site()!;
    } catch (e) {
      probleme(e);
      return;
    }
    if (reliefCharge) {
      reliefCharge.annule = true;
      return;
    }
    const signal = { annule: false };
    reliefCharge = signal;
    let cle = 'web_rl_en_cours';
    bRelief.textContent = tr('web_annuler');
    lRelief.textContent = tr(cle, { k: 0, n: '…' });
    try {
      const [H, duCache] = await RL.obtenir(s.lat, s.lon, (k, nn) => {
        if (!signal.annule) lRelief.textContent = tr(cle, { k: Math.min(cle === 'rl_en_cours' ? k + 1 : k, nn), n: nn });
      }, signal, undefined, undefined, undefined, () => {
        cle = 'rl_en_cours';
        if (!signal.annule) lRelief.textContent = tr('web_rl_bascule');
      });
      const ici = site(false);
      if (!ici || RL.cleLieu(ici.lat, ici.lon) !== RL.cleLieu(s.lat, s.lon)) reliefDuLieu();
      else {
        hMnt = H;
        caseRelief.checked = true;
        garder('relief', '1');
        etatRelief(duCache);
        if (N) calculerNuit();
      }
    } catch (e) {
      lRelief.textContent = e instanceof RL.ReliefIndisponible ? tr(e.cle, e.valeurs) : tr('rl_err_reseau', { detail: String(e).slice(0, 100) });
    } finally {
      reliefCharge = null;
      bRelief.textContent = tr('rl_mnt');
    }
  }

  // ------------------------------------------------------------------ calendrier
  const annee = h('input', { type: 'number', id: 'mt-annee', min: '1900', max: '2100', step: '1', title: tr('mt_annee_aide') });
  const now = new Date();
  annee.value = String(now.getFullYear() + (now.getMonth() === 11 ? 1 : 0));
  const tCal = h('table', { class: 'pl-tableau', title: tr('mt_calendrier_aide') });
  let cal: M.LigneCalendrier[] = [];
  let choisiCal = -1;
  const bNuitMax = h('button', { type: 'button', class: 'bouton', text: tr('mt_voir_nuit') });
  const panCal = h('div', {},
    h('div', { class: 'td-boutons' }, h('label', { class: 'td-champ', for: 'mt-annee' }, h('span', { text: tr('mt_annee') }), annee), bNuitMax),
    h('div', { class: 'pl-defile' }, tCal), h('p', { class: 'td-etat', text: tr('mt_sources') }));

  function calendrier(): void {
    let s: Site | null = null;
    try {
      s = site(false);
    } catch {
      s = null;
    }
    const a = Math.round(Number(annee.value));
    if (!(a >= 1900 && a <= 2100)) return;
    cal = M.calendrier(a, s);
    tCal.replaceChildren(h('thead', {}, h('tr', {}, ...['mt_col_pluie', 'mt_col_activite', 'mt_col_max', 'mt_col_zhr', 'mt_col_r', 'mt_col_v', 'mt_col_radiant', 'mt_col_culm', 'mt_col_lune']
      .map((k) => h('th', { scope: 'col', text: tr(k) })))));
    const corps = h('tbody', {});
    cal.forEach((e, i) => {
      const z = e.note_zhr === 'var' ? tr('mt_zhr_var') : e.note_zhr === '+' ? tr('mt_zhr_plus', { z: e.zhr }) : String(e.zhr);
      const culm = e.culmination === undefined ? '—' : e.culmination > 0 ? nombre(e.culmination, 0) + '°' : tr('mt_jamais');
      const ligne = h('tr', { tabindex: '0', class: i === choisiCal ? 'choisi' : '', 'data-code': e.code },
        h('td', { text: `${nomDe(e)} (${e.code})` }), h('td', { text: `${jourMois(e.debut)} – ${jourMois(e.fin)}` }),
        h('td', { text: e.max ? fmt(e.max, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) : '—' }),
        h('td', { class: 'nb', text: z }), h('td', { class: 'nb', text: nombre(e.r, 1) }), h('td', { class: 'nb', text: String(e.v) }),
        h('td', { text: `${nombre(e.alpha, 0)}°, ${nombre(e.delta, 0)}°` }), h('td', { class: 'nb', text: culm }),
        h('td', { class: 'nb', text: e.lune === undefined ? '—' : Math.round(100 * e.lune) + ' %' }));
      const choisir = (): void => {
        choisiCal = i;
        for (const x of corps.children) x.classList.toggle('choisi', x === ligne);
      };
      ligne.addEventListener('click', choisir);
      ligne.addEventListener('dblclick', () => {
        choisir();
        nuitDuMax();
      });
      ligne.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          choisir();
          nuitDuMax();
        } else if (ev.key === ' ') {
          ev.preventDefault();
          choisir();
        }
      });
      corps.append(ligne);
    });
    tCal.append(corps);
  }

  // ------------------------------------------------------------------ une nuit
  const choixPluie = h('select', { id: 'mt-pluie', title: tr('mt_nuit_pluie') },
    h('option', { value: '', text: tr('mt_pluie_toutes') }), ...M.PLUIES.map((p) => h('option', { value: p.code, text: `${nomDe(p)} (${p.code})` })));
  const bNuit = h('button', { type: 'button', class: 'bouton principal', text: tr('mt_calculer') });
  const toile = h('canvas', { class: 'pl-ciel mt-graphe', role: 'img', 'aria-label': tr('mt_graphe_aide') });
  const dNuit = h('div', { class: 'td-detail' });
  let N: M.Nuit | null = null;
  let meteoNuit: { heures: Date[]; ms: MT.MeteoSite[]; info: MT.Info } | null = null;
  const caseMeteo = h('input', { type: 'checkbox', id: 'mt-meteo', title: tr('wx_nuit_aide') });
  caseMeteo.checked = memo.meteo !== '0';
  caseMeteo.addEventListener('change', () => garder('meteo', caseMeteo.checked ? '1' : '0'));
  const bHCsv = h('button', { type: 'button', class: 'bouton', text: tr('mt_exporter_nuit'), title: tr('mt_exporter_nuit_aide'), disabled: true });
  const bHPage = h('button', { type: 'button', class: 'bouton', text: tr('mt_imprimer_nuit'), title: tr('mt_imprimer_nuit_aide'), disabled: true });
  let blocsNuit: M.BlocChamp[] = [];
  let horaire: M.LigneHoraire[] = [];
  let reliefAbsent = false;
  let autres: string[] | null = null;
  const panNuit = h('div', {},
    h('div', { class: 'td-sigmas' }, champ('nuit', tr('mt_nuit_date'), 'mt_nuit_date_aide', 'mt_nuit_indice', { type: 'date', value: aujourdhui() }, false),
      h('label', { class: 'td-champ', for: 'mt-pluie' }, h('span', { text: tr('mt_nuit_pluie') }), choixPluie),
      nombreChamp('zhr', tr('mt_zhr_force'), 'mt_zhr_force_aide', 0, 0, 10000, 1, false)),
    h('div', { class: 'td-boutons' }, bNuit, h('label', { class: 'pl-case', for: 'mt-meteo' }, caseMeteo, h('span', { text: tr('wx_nuit') })), bHCsv, bHPage),
    toile, dNuit);

  function calculerNuit(): void {
    try {
      const s = site()!;
      const jour = lireJour(champs.nuit!.value);
      const code = choixPluie.value;
      const force: Record<string, number> = code && v('zhr') > 0 ? { [code]: v('zhr') } : {};
      const eviter = lireSecteurs(champs.lueurs!.value);
      let H: RL.Horizon | null;
      [H, reliefAbsent] = horizon();
      N = M.nuit(s, jour, v('lm'), v('f'), code ? [code] : null, 5, force, H);
      autres = null;
      if (code) {                                        // les autres radiants actifs, pour ne pas les aligner
        const lam = M.longitudeSolaire(M.jjDe(M.instant(N, Math.floor(N.soleil.length / 2))));
        autres = M.PLUIES.filter((x) => x.code !== code && M.actif(x.code, lam)).map((x) => x.code);
      }
      blocsNuit = N.pluies.length ? M.champsNuit(N, null, eviter, autres) : [];
      horaire = N.pluies.length ? M.tableauHoraire(N, null, blocsNuit) : [];
      bHCsv.disabled = bHPage.disabled = !horaire.length;
      etat.textContent = '';
      meteoNuit = null;
      montrerNuit();
      if (caseMeteo.checked && N.nuit) void chercherMeteo(N, s);
    } catch (e) {
      probleme(e);
    }
  }

  /** Météo du lieu à chaque heure pleine de la nuit noire : une requête (Open-Meteo), même module que le planificateur. */
  async function chercherMeteo(n: M.Nuit, s: Site): Promise<void> {
    const heures = MT.heuresNuit(M.instant(n, n.nuit![0]), M.instant(n, n.nuit![1]));
    if (!heures.length) return;
    etat.textContent = tr('wx_nuit_en_cours');
    const maintenant = new Date();
    let d: MT.Donnees[] = [{}];
    let info: MT.Info;
    try {
      [d, info] = await MT.donneesSites([s], heures, maintenant);
    } catch (e) {
      info = { etat: 'indisponible', obtenue: null, erreurs: [String(e)], types: [] };
    }
    if (n !== N) return;                                       // une autre nuit a été demandée entre-temps
    meteoNuit = { heures, ms: heures.map((t) => MT.evaluerSite(d[0]!, t, maintenant)), info };
    etat.textContent = V.etat(info, quandMeteo());
    montrerNuit();
  }

  function quandMeteo(): string {
    const o = meteoNuit?.info.obtenue;
    return o ? fmt(o, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : '';
  }

  function montrerNuit(): void {
    dessiner();
    dNuit.replaceChildren();
    if (!N) return;
    const p = (html: string): HTMLElement => {
      const x = h('p', {});
      x.innerHTML = html;
      return x;
    };
    dNuit.append(h('h2', { text: tr('mt_n_titre', { date: fmt(N.debut, { day: '2-digit', month: '2-digit', year: 'numeric' }) }) }));
    dNuit.append(p(N.nuit ? tr('mt_n_noire', { debut: esc(heure(M.instant(N, N.nuit[0]))), fin: esc(heure(M.instant(N, N.nuit[1]))) }) : tr('mt_n_pas_nuit')));
    const c = N.crepuscules;
    if (c.soleil) {
      const f = (x: Date | null | undefined): string => (x ? heure(x) : '—');
      dNuit.append(h('p', { text: tr('mt_n_crepuscules', { c: f(c.soleil[0]), civ: f(c.civil?.[0]), nau: f(c.nautique?.[0]), ast: f(c.astro?.[0]),
        ast2: f(c.astro?.[1]), nau2: f(c.nautique?.[1]), civ2: f(c.civil?.[1]), l: f(c.soleil[1]) }) }));
    }
    dNuit.append(h('p', { text: N.lune_evenements.length
      ? tr('mt_n_lune_ev', { rel: N.horizon ? tr('mt_n_lune_rel') : '', liste: N.lune_evenements.map((x) => tr('mt_lune_' + x.type, { h: heure(x.t), az: nombre(x.az, 0) })).join(', ') })
      : tr('mt_n_lune_sans') }));
    dNuit.append(p(tr('mt_n_lune', { p: Math.round(100 * N.lune_frac) }) + tr(N.lune_frac <= M.LUNE_NEGLIGEABLE ? 'mt_n_lune_ok' : 'mt_n_lune_ko')));
    if (reliefAbsent) dNuit.append(h('p', {}, h('b', { text: tr('mt_n_relief_absent') })));
    if (!N.pluies.length) dNuit.append(p(tr('mt_n_aucune')));
    for (const x of N.pluies) {
      let s: string;
      if (x.meilleur === null || x.attendu <= 0) s = tr('mt_n_pluie_rien', { nom: esc(nomDe(x)) });
      else {
        const i = x.meilleur;
        s = tr('mt_n_pluie', { nom: esc(nomDe(x)), n: nombre(x.attendu, 0), heures: nombre(x.heures, 1),
          taux: nombre(x.taux[i]!, x.taux[i]! >= 10 ? 0 : 1), heure: esc(heure(M.instant(N, i))), h: nombre(x.h[i]!, 0),
          z: nombre(x.zhr[i]!, x.zhr[i]! >= 10 ? 0 : 1) });
        if (x.champ && x !== N.pluies[0]) s += ' ' + tr('mt_n_champ', { az: nombre(x.champ[0], 0), h: nombre(x.champ[1], 0) });
      }
      if (x.variable) s += tr('mt_n_var');
      dNuit.append(p(s));
      if (x.sortie_relief) {
        const [t, az, r] = x.sortie_relief;
        dNuit.append(h('p', { text: tr('mt_n_sortie', { nom: nomDe(x), rel: nombre(r, 0), az: nombre(az, 0), h: heure(t) }) }));
      }
      const note = M.SOURCES.notes?.[x.code];
      if (note && x === N.pluies[0]) dNuit.append(h('p', {}, h('small', { text: en() ? note.en : note.fr })));
    }
    if (N.pluies.length) dNuit.append(...ouRegarder(N));
    if (horaire.length) dNuit.append(...heureParHeure());
    if (meteoNuit) {
      dNuit.append(h('h3', { text: tr('wx_d_titre_nuit') }), ...V.lignesNuit(meteoNuit.ms, meteoNuit.heures, heure, quandMeteo()).map(p));
    }
    dNuit.append(h('p', {}, h('i', { text: tr('mt_n_conseil') })), h('p', {}, h('small', { text: tr('mt_sources') })));
  }

  function tableau(entetes: string[], lignes: (string | number)[][], classe = 'pl-tableau mt-tableau'): HTMLElement {
    return h('div', { class: 'pl-defile' }, h('table', { class: classe },
      h('thead', {}, h('tr', {}, ...entetes.map((k) => h('th', { scope: 'col', text: k })))),
      h('tbody', {}, ...lignes.map((l) => h('tr', {}, ...l.map((x) => h('td', { text: String(x) })))))));
  }

  function ouRegarder(n: M.Nuit): HTMLElement[] {
    const nom = nomDe(n.pluies[0]!);
    const out: HTMLElement[] = [h('h3', { text: tr('mt_o_titre', { nom }) })];
    if (!blocsNuit.length) return [...out, h('p', { text: tr('mt_o_aucun') })];
    const azh = (az: number, hh: number): string => `az ${nombre(az, 0)}°, h ${nombre(hh, 0)}°`;
    out.push(h('p', { text: tr('mt_o_intro') }),
      tableau(['mt_o_de', 'mt_o_regarder', 'mt_o_centre', 'mt_o_repere', 'mt_o_rad'].map((k) => tr(k)),
        blocsNuit.map((b, k) => [`${k + 1}. ${heure(b.debut)} → ${heure(b.fin)}`, `${azh(b.az0, b.h0)} → ${azh(b.az1, b.h1)}`,
          `α ≈ ${b.alpha10}°, δ ≈ ${b.delta10 >= 0 ? '+' : '−'}${Math.abs(b.delta10)}°`,
          `${en() ? b.repere.en : b.repere.fr} (${nombre(b.sep_repere, 0)}°)`, nombre(b.sep_radiant, 0) + '°'])),
      h('p', {}, h('small', { text: tr('mt_o_hyp', { autres: (autres ?? n.pluies.slice(1).map((x) => x.code)).join(', ') || '—' }) })));
    return out;
  }

  function heureParHeure(): HTMLElement[] {
    const lignes = horaire.map((x) => {
      const taux = x.taux === null ? tr('mt_h_cache') : x.bas ? `(${nombre(x.taux, 0)})` : nombre(x.taux, 0);
      return [heure(x.t), nombre(x.h, 0) + '°', nombre(x.az, 0) + '°', nombre(x.relief, 0) + '°', nombre(x.zhr, 0), taux,
        x.lune_visible ? nombre(x.lune_h, 0) + '°' : tr('mt_h_couchee'), x.champs_lm.map(([n]) => n).join(', '), x.bloc === null ? '' : String(x.bloc + 1)];
    });
    return [h('h3', { text: tr('mt_h_titre') }),
      tableau(['mt_h_heure', 'mt_h_hrad', 'mt_h_azrad', 'mt_h_relief', 'mt_h_zhr', 'mt_h_taux', 'mt_h_lune', 'mt_h_champs', 'mt_h_champ'].map((k) => tr(k)), lignes),
      h('p', {}, h('small', { text: tr('mt_h_note', { lm: nombre(v('lm'), 1) }) }))];
  }

  /** La nuit en page HTML autonome (imprimable, lisible hors ligne). */
  function pageNuit(): string {
    const s = site(false);
    const titre = tr('mt_page_titre', { date: fmt(N!.debut, { day: '2-digit', month: '2-digit', year: 'numeric' }), lieu: s?.nom ?? '' });
    const corps = dNuit.cloneNode(true) as HTMLElement;
    return `<!DOCTYPE html><html lang="${en() ? 'en' : 'fr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">` +
      `<title>${esc(titre)}</title><style>body{font-family:sans-serif;max-width:60em;margin:auto;padding:0.5em}table{border-collapse:collapse;font-size:0.9em}` +
      `td,th{border:1px solid #888;padding:2px 4px}</style></head><body><h1>${esc(titre)}</h1>${corps.innerHTML}</body></html>\n`;
  }

  function dessiner(): void {
    const r = toile.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(320, Math.round(r.width || 640));
    const hh = Math.max(220, Math.round(r.height || 280));
    toile.width = w * dpr;
    toile.height = hh * dpr;
    const c = toile.getContext('2d');
    if (!c) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    dessinerNuit(c, w, hh, N, locale.checked);
  }

  // ------------------------------------------------------------------ campagne
  const bCamp = h('button', { type: 'button', class: 'bouton principal', text: tr('mt_chercher') });
  const bIcs = h('button', { type: 'button', class: 'bouton', text: tr('mt_ics'), disabled: true });
  const bCsv = h('button', { type: 'button', class: 'bouton', text: tr('mt_csv'), disabled: true });
  const tCamp = h('table', { class: 'pl-tableau', title: tr('mt_campagne_aide') });
  let camp: M.LigneCampagne[] = [];
  let campSite: Site | null = null;
  const panCamp = h('div', {},
    h('div', { class: 'td-sigmas' }, champ('du', tr('mt_du'), 'mt_du_aide', 'mt_nuit_indice', { type: 'date' }, false),
      champ('au', tr('mt_au'), 'mt_au_aide', 'mt_nuit_indice', { type: 'date' }, false),
      nombreChamp('min', `${tr('mt_min')} (${tr('mt_unite_met')})`, 'mt_min_aide', 20, 1, 1000, 1)),
    h('div', { class: 'td-boutons' }, bCamp, bIcs, bCsv), h('div', { class: 'pl-defile' }, tCamp));

  async function chercher(): Promise<void> {
    let s: Site;
    let du: [number, number, number];
    let au: [number, number, number];
    try {
      s = site()!;
      if (champs.du!.value.trim()) du = lireJour(champs.du!.value);
      else {
        const d = new Date();
        du = [d.getFullYear(), d.getMonth() + 1, d.getDate()];
      }
      au = champs.au!.value.trim() ? lireJour(champs.au!.value) : [du[0] + (du[1] > 8 ? 1 : 0), 8, 31];
    } catch (e) {
      probleme(e);
      return;
    }
    bCamp.setAttribute('disabled', '');
    etat.textContent = tr('mt_en_cours');
    await new Promise((r) => setTimeout(r, 30));
    try {
      camp = M.campagne(s, du, au, v('lm'), v('f'), v('min'));
      campSite = s;
      remplirCampagne();
      bIcs.disabled = bCsv.disabled = !camp.length;
      const f = (x: [number, number, number]): string => `${String(x[2]).padStart(2, '0')}/${String(x[1]).padStart(2, '0')}/${x[0]}`;
      etat.textContent = camp.length ? tr('mt_c_fini', { n: new Set(camp.map((x) => x.nuit)).size, debut: f(du), fin: f(au) }) : tr('mt_c_aucun');
    } finally {
      bCamp.removeAttribute('disabled');
    }
  }

  function remplirCampagne(): void {
    tCamp.replaceChildren();
    if (!camp.length) return;
    tCamp.append(h('thead', {}, h('tr', {}, ...['mt_col_nuit', 'mt_col_pluie', 'mt_col_attendus', 'mt_col_heures', 'mt_col_meilleur', 'mt_col_taux', 'mt_col_hr', 'mt_col_lune', 'mt_col_note']
      .map((k) => h('th', { scope: 'col', text: tr(k) })))));
    const corps = h('tbody', {});
    for (const x of camp) {
      const [a, m, j] = x.nuit.split('-');
      const ligne = h('tr', { tabindex: '0' },
        h('td', { text: `${j}/${m}/${a}` }), h('td', { text: `${nomDe(x)} (${x.code})` }), h('td', { class: 'nb', text: nombre(x.attendu, 0) }),
        h('td', { class: 'nb', text: nombre(x.heures, 1) }), h('td', { text: heure(x.meilleur) }), h('td', { class: 'nb', text: nombre(x.taux_max, 0) }),
        h('td', { class: 'nb', text: nombre(x.h_radiant, 0) + '°' }), h('td', { class: 'nb', text: Math.round(100 * x.lune) + ' %' }),
        h('td', { class: 'nb', text: String(x.note) }));
      const ouvrir = (): void => {
        champs.nuit!.value = x.nuit;
        choixPluie.value = x.code;
        allerA('nuit');
        calculerNuit();
      };
      ligne.addEventListener('dblclick', ouvrir);
      ligne.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') ouvrir();
      });
      corps.append(ligne);
    }
    tCamp.append(corps);
  }

  // ------------------------------------------------------------------ réduction
  const choixRed = h('select', { id: 'mt-rpluie', title: tr('mt_nuit_pluie') }, ...M.PLUIES.map((p) => h('option', { value: p.code, text: `${nomDe(p)} (${p.code})` })));
  choixRed.value = memo.rpluie ?? 'GEM';
  const bRed = h('button', { type: 'button', class: 'bouton principal', text: tr('mt_r_calculer') });
  const bR = h('button', { type: 'button', class: 'bouton', text: tr('mt_r_r_calc') });
  const lZhr = h('div', { class: 'td-detail', role: 'status' });
  const bLmc = h('button', { type: 'button', class: 'bouton', text: tr('mt_lm_calculer'), title: tr('mt_lm_calculer_aide') });
  const lLmc = h('p', { class: 'td-etat', role: 'status' });
  const lR = h('p', { class: 'td-etat' });
  const panRed = h('div', {},
    h('p', { text: tr('mt_r_intro') }),
    h('label', { class: 'td-champ', for: 'mt-rpluie' }, h('span', { text: tr('mt_r_pluie') }), choixRed),
    h('div', { class: 'td-sigmas' }, champ('rdeb', tr('mt_r_debut'), 'mt_r_heure_aide', 'pl_debut_indice', {}, false),
      champ('rfin', tr('mt_r_fin'), 'mt_r_heure_aide', 'pl_debut_indice', {}, false),
      nombreChamp('pause', `${tr('mt_r_pause')} (${tr('mt_unite_min')})`, 'mt_r_pause_aide', 0, 0, 600, 1, false)),
    h('div', { class: 'td-sigmas' }, nombreChamp('n', tr('mt_r_n'), 'mt_r_n_aide', 0, 0, 100000, 1, false),
      nombreChamp('r', tr('mt_r_r'), 'mt_r_r_aide', M.pluie(choixRed.value).r, 1.2, 5, 0.01, false)),
    h('div', { class: 'td-boutons' }, bRed), lZhr,
    champ('mags', tr('mt_r_mags'), 'mt_r_mags_aide', 'mt_r_mags_indice', {}, false),
    h('div', { class: 'td-boutons' }, bR), lR,
    h('h3', { text: tr('mt_lm_titre') }), h('p', { text: tr('mt_lm_intro') }),
    champ('lmc', tr('mt_lm_mesures'), 'mt_lm_mesures_aide', 'mt_lm_mesures_indice', {}, false),
    h('div', { class: 'td-boutons' }, bLmc), lLmc);

  function lmParComptage(): void {
    let r: M.DeterminationLm;
    try {
      r = M.lmDetermination(lireComptagesLm(champs.lmc!.value));
    } catch (e) {
      lLmc.textContent = e instanceof CoordonneeIllisible ? tr(e.cle) : tr((e as Error).message);
      return;
    }
    if (r.lm === null) {
      lLmc.textContent = tr('mt_lm_err_champ');
      return;
    }
    const liste = r.valeurs.map((x) => tr('mt_lm_valeur', { c: x.champ, n: x.n, lm: nombre(x.lm, 2) }) + (x.garde ? '' : tr('mt_lm_ecartee'))).join(', ');
    let html = tr('mt_lm_resultat', { lm: nombre(r.lm, 2), liste: esc(liste) });
    for (const a of r.alertes) html += '<br>' + esc(tr(a));
    try {
      const s = site()!;
      const t = champs.rdeb!.value.trim() ? lireInstant(champs.rdeb!.value, locale.checked) : new Date();
      const vis = M.champsLmVisibles(s, t, r.lm);
      const quand = fmt(t, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
      html += '<br>' + esc(vis.length ? tr('mt_lm_visibles', { h: quand, liste: vis.map(([n, hh]) => `${n} (${nombre(hh, 0)}°)`).join(', ') }) : tr('mt_lm_aucun_visible', { h: quand }));
    } catch {
      /* lieu ou heure absents : pas de liste des champs */
    }
    lLmc.innerHTML = html;
    champs.lm!.value = r.lm.toFixed(2);
    garder('lm', champs.lm!.value);
  }

  // ------------------------------------------------------------------ séance IMO
  let seance = lire<RepereSaisi[]>(CLE_SEANCE, []).filter((x) => x && typeof x === 'object' && typeof x.heure === 'string');
  let intervalles: M.Intervalle[] = [];
  let codesSeance: string[] = [];
  const tSeance = h('div', {});
  const dSeance = h('div', { class: 'td-detail', role: 'status' });
  const bSAjout = h('button', { type: 'button', class: 'bouton principal', text: tr('mt_s_ajouter'), title: tr('mt_s_ajouter_aide') });
  const bSRetire = h('button', { type: 'button', class: 'bouton', text: tr('mt_s_retirer'), title: tr('mt_s_retirer_aide') });
  const bSVide = h('button', { type: 'button', class: 'bouton', text: tr('mt_s_vider'), title: tr('mt_s_vider_aide') });
  const bSCalc = h('button', { type: 'button', class: 'bouton principal', text: tr('mt_s_calculer'), title: tr('mt_s_calculer_aide') });
  const bSCsv = h('button', { type: 'button', class: 'bouton', text: tr('mt_s_exporter'), title: tr('mt_s_exporter_aide'), disabled: true });
  const panSeance = h('div', {},
    h('p', { text: tr('mt_s_intro') }),
    h('div', { class: 'td-sigmas' },
      champ('s_heure', tr('mt_s_heure'), 'mt_s_intro', 'mt_s_heure_indice', { inputmode: 'numeric' }, false),
      champ('s_pause', tr('mt_s_pause'), 'mt_s_pause', '', { inputmode: 'decimal' }, false),
      champ('s_nuages', tr('mt_s_nuages'), 'mt_s_nuages', '', { inputmode: 'decimal' }, false),
      champ('s_lm', tr('mt_s_lm'), 'mt_s_lm', '', { inputmode: 'decimal' }, false)),
    champ('s_comptes', tr('mt_s_comptes'), 'mt_s_comptes_aide', 'mt_s_comptes_indice', {}, false),
    champ('s_mags', tr('mt_s_mags'), 'mt_s_mags_aide', 'mt_s_mags_indice', {}, false),
    h('div', { class: 'td-boutons' }, bSAjout, bSRetire, bSVide), tSeance,
    champ('observateur', tr('mt_s_observateur'), 'mt_s_observateur_aide', ''),
    h('div', { class: 'td-boutons' }, bSCalc, bSCsv), dSeance);

  function remplirSeance(): void {
    tSeance.replaceChildren(seance.length ? tableau(tr('mt_s_col_reperes').split(';'), seance.map((x) => [x.heure, x.pause, x.nuages, x.lm, x.comptes, x.mags])) : h('span', {}));
  }
  remplirSeance();

  function ajouterRepere(): void {
    const hh = champs.s_heure!.value.trim();
    try {
      const m = /^(\d{1,2})[:h](\d{2})$/.exec(hh);
      if (!m || +m[1]! > 23 || +m[2]! > 59) throw new CoordonneeIllisible('mt_s_err_heure', { texte: hh });
      for (const k of ['s_pause', 's_nuages', 's_lm']) {
        const t = champs[k]!.value.trim().replace(',', '.');
        if (t && !Number.isFinite(Number(t))) throw new CoordonneeIllisible('mt_s_err_saisie', { texte: t });
      }
      lireComptes(champs.s_comptes!.value);
      lireMagsSeance(champs.s_mags!.value);
      seance.push({ heure: `${m[1]!.padStart(2, '0')}:${m[2]}`, pause: champs.s_pause!.value.trim(), nuages: champs.s_nuages!.value.trim(),
        lm: champs.s_lm!.value.trim(), comptes: champs.s_comptes!.value.trim(), mags: champs.s_mags!.value.trim() });
    } catch (e) {
      probleme(e);
      return;
    }
    for (const k of ['s_heure', 's_pause', 's_nuages', 's_comptes', 's_mags']) champs[k]!.value = '';
    ecrire(CLE_SEANCE, seance);
    remplirSeance();
    etat.textContent = '';
  }

  /** Repères en instants : date de la nuit (onglet « Une nuit ») ; une heure avant midi appartient au lendemain matin. */
  function reperes(): M.RepereSeance[] {
    const [a, mo, j] = lireJour(champs.nuit!.value);
    return seance.map((x) => {
      const [hh, mm] = x.heure.split(':').map(Number) as [number, number];
      const v_ = [a, mo - 1, j + (hh < 12 ? 1 : 0), hh, mm] as const;
      const num = (t: string): number | null => (t ? Number(t.replace(',', '.')) : null);
      return { t: locale.checked ? new Date(...v_) : new Date(Date.UTC(...v_)), pause_min: num(x.pause) ?? 0, nuages_pct: num(x.nuages) ?? 0,
        lm: num(x.lm), comptes: lireComptes(x.comptes), mags: lireMagsSeance(x.mags) };
    });
  }

  function calculerSeance(): void {
    let s: Site;
    let R: M.RepereSeance[];
    try {
      s = site()!;
      R = reperes();
    } catch (e) {
      probleme(e);
      return;
    }
    if (R.length < 2) {
      dSeance.textContent = tr('mt_s_peu');
      return;
    }
    let codes: string[] = [];
    for (const r of R) for (const c of Object.keys(r.comptes)) if (!codes.includes(c)) codes.push(c);
    const principal = choixPluie.value || codes.find((c) => c !== 'SPO') || null;
    codes = codes.filter((c) => c === 'SPO' || M.PLUIES.some((p) => p.code === c));
    if (principal && !codes.includes(principal)) codes.unshift(principal);
    codes.sort((x, y) => Number(x === 'SPO') - Number(y === 'SPO') || Number(x !== principal) - Number(y !== principal));
    codesSeance = codes;
    intervalles = M.seanceImo(s, R, codes, principal, blocsNuit);
    const lignes = intervalles.map((x) => {
      const pr = principal ? x.pluies[principal] : undefined;
      const al = [...x.alertes.map((a) => tr(a)), ...Object.entries(x.pluies).filter(([, y]) => !y.mags_ok).map(([c]) => `${tr('mt_s_alerte_mags')} (${c})`)];
      const ch = x.champ ? `${(Math.round(x.champ[0] / 10) * 10) % 360}°, ${Math.round(x.champ[1] / 10) * 10}°` : '—';
      const z = pr && pr.zhr !== null && pr.err !== null ? `${nombre(pr.zhr, 0)} ± ${nombre(pr.err, 0)}` : '—';
      return [`${heure(x.debut)}–${heure(x.fin)}`, nombre(x.t_eff, 3), nombre(x.f, 2), nombre(x.lm, 2), ch,
        Object.entries(x.pluies).map(([c, y]) => `${c} ${y.n}`).join(' '), pr && pr.h !== null ? nombre(pr.h, 0) + '°' : '—', z + (al.length ? ' — ' + al.join(' ; ') : '')];
    });
    dSeance.replaceChildren(tableau(tr('mt_s_col_intervalles').split(';'), lignes), h('p', {}, h('small', { text: tr('mt_s_regle') })));
    bSCsv.disabled = !intervalles.length;
    etat.textContent = '';
  }

  function reduire(): void {
    try {
      const s = site()!;
      const t0 = lireInstant(champs.rdeb!.value, locale.checked);
      const t1 = lireInstant(champs.rfin!.value, locale.checked);
      const tEff = ((t1.getTime() - t0.getTime()) / 60_000 - v('pause')) / 60;
      const hr = M.hauteurRadiant(s, choixRed.value, new Date((t0.getTime() + t1.getTime()) / 2));
      let r: M.Reduction;
      try {
        r = M.reduction(v('n'), tEff, v('lm'), v('f'), v('r'), hr);
      } catch (e) {
        lZhr.textContent = tr((e as Error).message);
        return;
      }
      let html: string;
      if (r.zhr === null) html = tr('mt_r_couche');
      else {
        const fa = r.facteurs!;
        html = tr('mt_r_resultat', { z: nombre(r.zhr, 1), e: nombre(r.err, 1), t: nombre(tEff, 2), h: nombre(hr, 1) }) + '<br>' +
          tr('mt_r_facteurs', { t: nombre(fa.temps, 2), f: nombre(fa.champ, 2), lm: nombre(fa.lm, 2), h: nombre(fa.hauteur, 2) });
      }
      for (const a of r.alertes) html += '<br><b>' + esc(tr(a)) + '</b>';
      lZhr.innerHTML = html;
      etat.textContent = '';
    } catch (e) {
      probleme(e);
    }
  }

  function estimerR(): void {
    let c: Record<number, number>;
    try {
      c = lireMagnitudes(champs.mags!.value);
    } catch (e) {
      lR.textContent = e instanceof CoordonneeIllisible ? tr(e.cle) : String(e);
      return;
    }
    const r = M.indicePopulation(c, v('lm'));
    if (r.r === null) {
      lR.textContent = tr('mt_r_indice_aucun');
      return;
    }
    lR.textContent = tr('mt_r_indice', { r: nombre(r.r, 2), liste: r.rapports.map(([, x]) => nombre(x, 2)).join(', ') });
    champs.r!.value = r.r.toFixed(2);
  }

  // ------------------------------------------------------------------ assemblage
  const blocs: Record<string, HTMLElement> = { calendrier: panCal, nuit: panNuit, campagne: panCamp, reduction: panRed, seance: panSeance };
  const ongletActif = memo.onglet && memo.onglet in blocs ? memo.onglet : 'calendrier';
  const barre = onglets(Object.keys(blocs).map((id) => ({ id: 'mt-' + id, libelle: tr('mt_onglet_' + id), remplir: (p: HTMLElement) => {
    p.append(blocs[id]!);
    if (id === 'nuit') setTimeout(() => dessiner(), 0);
  } })), 'mt-' + ongletActif, (id) => garder('onglet', id.slice(3)), tr('td_calc_meteores'));
  const allerA = (id: string): void => (barre.querySelector(`#onglet-mt-${id}`) as HTMLButtonElement).click();

  const el = h('div', { class: 'page page-td' },
    h('nav', { class: 'fil', 'aria-label': tr('web_retour') }, h('a', { href: '#/td' }, icone('retour'), tr('web_nav_td'))),
    h('h1', { text: tr('td_calc_meteores') }), h('p', { class: 'chapo', text: tr('mt_intro') }),
    h('div', { class: 'td-grille' }, formulaire, h('div', { class: 'td-resultats' }, barre)));

  function nuitDuMax(): void {
    const e = cal[choisiCal];
    if (!e?.max) return;
    // la nuit « du soir » : un maximum au petit matin appartient à la nuit de la veille (heure locale du navigateur)
    const t = new Date(e.max.getTime() - 12 * 3_600_000);
    champs.nuit!.value = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    choixPluie.value = e.code;
    allerA('nuit');
    calculerNuit();
  }

  bExemple.addEventListener('click', () => {
    for (const [k, x] of Object.entries({ nom: 'Paris', p: '48.8366 N, 2.3360 E', alt: '67' })) {
      champs[k]!.value = x;
      garder(k, x);
    }
    calendrier();
  });
  champs.p!.addEventListener('change', () => calendrier());
  annee.addEventListener('change', () => calendrier());
  locale.addEventListener('change', () => {
    garder('locale', locale.checked ? '1' : '0');
    calendrier();
    if (N) montrerNuit();
    remplirCampagne();
  });
  bNuitMax.addEventListener('click', nuitDuMax);
  bNuit.addEventListener('click', calculerNuit);
  const jourNuit = (): string => champs.nuit!.value.trim();
  bHCsv.addEventListener('click', () => horaire.length && telecharger(`meteores_nuit_${jourNuit()}.csv`, '\ufeff' + M.csvHoraire(horaire, blocsNuit), 'text/csv'));
  bHPage.addEventListener('click', () => N && telecharger(`meteores_nuit_${jourNuit()}.html`, pageNuit(), 'text/html'));
  bRelief.addEventListener('click', () => void telechargerRelief());
  caseRelief.addEventListener('change', () => {
    garder('relief', caseRelief.checked ? '1' : '0');
    etatRelief();
  });
  champs.relief_manuel!.addEventListener('input', () => etatRelief());
  champs.p!.addEventListener('change', () => reliefDuLieu());
  choixLieu.addEventListener('change', () => {
    const x = lieux[Number(choixLieu.value)];
    if (!choixLieu.value || !x) return;
    for (const [k, val] of Object.entries({ nom: x.nom, p: x.p, alt: x.alt, lueurs: x.lueurs, lm: String(x.lm) })) {
      champs[k]!.value = val;
      garder(k, val);
    }
    calendrier();
    reliefDuLieu();
  });
  bGarderLieu.addEventListener('click', () => {
    try {
      site();
      lireSecteurs(champs.lueurs!.value);
    } catch (e) {
      probleme(e);
      return;
    }
    const nom = champs.nom!.value.trim() || champs.p!.value.trim();
    const x: LieuGarde = { nom, p: champs.p!.value.trim(), alt: champs.alt!.value.trim(), lm: Math.round(v('lm') * 10) / 10, lueurs: champs.lueurs!.value.trim() };
    lieux = [...lieux.filter((y) => y.nom !== nom), x].sort((a, b) => a.nom.localeCompare(b.nom));
    ecrire(CLE_LIEUX, lieux);
    remplirLieux(nom);
    etat.textContent = tr('mt_lieu_garde', { nom });
  });
  bOublierLieu.addEventListener('click', () => {
    const k = Number(choixLieu.value);
    if (!choixLieu.value || !lieux[k]) return;
    lieux.splice(k, 1);
    ecrire(CLE_LIEUX, lieux);
    remplirLieux();
  });
  bCamp.addEventListener('click', () => void chercher());
  bIcs.addEventListener('click', () => camp.length && telecharger('meteores_nuits.ics', M.ics(camp, campSite?.nom ?? ''), 'text/calendar'));
  bCsv.addEventListener('click', () => camp.length && telecharger('meteores_nuits.csv', '﻿' + M.csv(camp), 'text/csv'));
  choixRed.addEventListener('change', () => {
    garder('rpluie', choixRed.value);
    champs.r!.value = String(M.pluie(choixRed.value).r);
  });
  bRed.addEventListener('click', reduire);
  bLmc.addEventListener('click', lmParComptage);
  bSAjout.addEventListener('click', ajouterRepere);
  champs.s_mags!.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') ajouterRepere();
  });
  bSRetire.addEventListener('click', () => {
    seance.pop();
    ecrire(CLE_SEANCE, seance);
    remplirSeance();
  });
  bSVide.addEventListener('click', () => {
    seance = [];
    intervalles = [];
    ecrire(CLE_SEANCE, seance);
    remplirSeance();
    dSeance.replaceChildren();
    bSCsv.disabled = true;
  });
  bSCalc.addEventListener('click', calculerSeance);
  bSCsv.addEventListener('click', () => {
    const s = site(false);
    if (s && intervalles.length) telecharger('seance_imo.csv', '\ufeff' + M.texteImo(s, intervalles, codesSeance, champs.observateur!.value.trim()), 'text/csv');
  });
  bR.addEventListener('click', estimerR);
  const obs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => dessiner()) : null;
  obs?.observe(toile);
  calendrier();
  reliefDuLieu();
  return { el, titre: tr('td_calc_meteores') + ' — Coupole Web', detruire: () => {
    obs?.disconnect();
    if (reliefCharge) reliefCharge.annule = true;
  }, focus: champs.p };
}

/** Nuit de midi à midi (on montre la nuit et une heure de part et d'autre) : hauteurs des radiants (traits), de la
 * Lune (tirets), taux attendu de la première pluie (aire, axe de droite), crépuscule en gris — comme Coupole. */
export function dessinerNuit(p: CanvasRenderingContext2D, w: number, hh: number, N: M.Nuit | null, locale: boolean): void {
  const s = getComputedStyle(document.documentElement);
  const texte = s.getPropertyValue('--texte').trim() || '#e6e9ed';
  p.clearRect(0, 0, w, hh);
  if (!N) return;
  p.font = '12px system-ui, sans-serif';
  const n = N.soleil.length;
  const nuit = N.soleil.map((x, i) => (x < 0 ? i : -1)).filter((i) => i >= 0);
  const i0 = nuit.length ? Math.max(nuit[0]! - 12, 0) : 0;
  const i1 = nuit.length ? Math.min(nuit[nuit.length - 1]! + 12, n - 1) : n - 1;
  const g = 34;
  const d = 36;
  const haut = 18;
  const bas = w < 520 ? 56 : 40;                        // téléphone : légende sur deux lignes
  const R = { x: g, y: haut, w: Math.max(w - g - d, 50), h: Math.max(hh - haut - bas, 50) };
  const X = (i: number): number => R.x + ((i - i0) / Math.max(i1 - i0, 1)) * R.w;
  const Y = (h: number): number => R.y + R.h - (Math.max(Math.min(h, 90), 0) / 90) * R.h;
  p.fillStyle = texte;
  p.globalAlpha = 0.14;
  let debut = -1;
  for (let i = i0; i <= i1; i++) {
    const clair = N.soleil[i]! >= M.SOLEIL_MAX && i < i1;
    if (clair && debut < 0) debut = i;
    else if (!clair && debut >= 0) {
      p.fillRect(X(debut), R.y, X(i) - X(debut), R.h);
      debut = -1;
    }
  }
  p.globalAlpha = 1;
  p.strokeStyle = texte;
  p.lineWidth = 1;
  p.globalAlpha = 0.35;
  p.setLineDash([2, 3]);
  p.textAlign = 'right';
  p.textBaseline = 'middle';
  for (const h of [20, 30, 60, 90]) {
    p.beginPath();
    p.moveTo(R.x, Y(h));
    p.lineTo(R.x + R.w, Y(h));
    p.stroke();
  }
  p.globalAlpha = 1;
  p.setLineDash([]);
  for (const h of [20, 30, 60, 90]) p.fillText(h + '°', R.x - 4, Y(h));
  p.strokeRect(R.x, R.y, R.w, R.h);
  // heures paires
  p.textAlign = 'center';
  p.textBaseline = 'top';
  const heureDe = (t: Date): number => (locale ? t.getHours() : t.getUTCHours());
  const t0 = M.instant(N, i0).getTime();
  const t1 = M.instant(N, i1).getTime();
  for (let t = Math.ceil(t0 / 3_600_000) * 3_600_000; t <= t1; t += 3_600_000) {
    const x = new Date(t);
    if (!locale && heureDe(x) % 2) continue;
    if (locale && (x.getMinutes() !== 0 || heureDe(x) % 2)) continue;
    const xx = X(i0 + (t - t0) / 1000 / N.pas_s);
    p.beginPath();
    p.moveTo(xx, R.y + R.h);
    p.lineTo(xx, R.y + R.h + 4);
    p.stroke();
    p.fillText(String(heureDe(x)).padStart(2, '0') + 'h', xx, R.y + R.h + 5);
  }
  // taux de la première pluie
  if (N.pluies.length) {
    const e = N.pluies[0]!;
    const tm = Math.max(...e.taux.slice(i0, i1 + 1), 1);
    const k = 10 ** Math.floor(Math.log10(tm));
    const ech = [1, 2, 5, 10].map((m) => m * k).find((x) => x >= tm)!;
    p.fillStyle = COULEURS[0]!;
    p.globalAlpha = 0.25;
    p.beginPath();
    p.moveTo(X(i0), R.y + R.h);
    for (let i = i0; i <= i1; i++) p.lineTo(X(i), R.y + R.h - ((e.utile[i] ? e.taux[i]! : 0) / ech) * R.h);
    p.lineTo(X(i1), R.y + R.h);
    p.fill();
    p.globalAlpha = 1;
    p.fillStyle = texte;
    p.textAlign = 'left';
    p.textBaseline = 'middle';
    for (const x of [0, ech / 2, ech]) p.fillText(String(x), R.x + R.w + 4, R.y + R.h - (x / ech) * R.h);
  }
  // relief sous le radiant de la première pluie (aire brune)
  const rel = N.horizon && N.pluies.length ? N.pluies[0]!.relief : null;
  const avecRelief = !!rel && Math.max(...rel.slice(i0, i1 + 1)) > 0;
  if (avecRelief) {
    p.fillStyle = '#6b8f5a';
    p.globalAlpha = 0.45;
    p.beginPath();
    p.moveTo(X(i0), R.y + R.h);
    for (let i = i0; i <= i1; i++) p.lineTo(X(i), Y(rel![i]!));
    p.lineTo(X(i1), R.y + R.h);
    p.fill();
    p.globalAlpha = 1;
  }
  const courbe = (vals: number[], couleur: string, tirets = false): void => {
    p.strokeStyle = couleur;
    p.lineWidth = 2;
    p.setLineDash(tirets ? [6, 4] : []);
    p.beginPath();
    let dedans = false;
    for (let i = i0; i <= i1; i++) {
      if (vals[i]! > 0) {
        if (dedans) p.lineTo(X(i), Y(vals[i]!));
        else p.moveTo(X(i), Y(vals[i]!));
        dedans = true;
      } else dedans = false;
    }
    p.stroke();
    p.setLineDash([]);
  };
  courbe(N.lune, texte, true);
  const legende: [string, string | null][] = [[`${tr('mt_leg_lune')} ${Math.round(100 * N.lune_frac)} %`, null]];
  N.pluies.slice(0, COULEURS.length).forEach((e, k) => {
    courbe(e.h, COULEURS[k]!);
    legende.push([e.code, COULEURS[k]!]);
  });
  if (avecRelief) legende.push([tr('mt_leg_relief'), '#6b8f5a']);
  p.fillStyle = texte;
  p.textAlign = 'left';
  p.textBaseline = 'top';
  p.fillText(tr('mt_axe_h'), R.x, 2);
  p.textAlign = 'right';
  p.fillText(tr('mt_axe_taux'), R.x + R.w + d - 2, 2);
  let x = R.x;
  let y = R.y + R.h + 22;
  p.textAlign = 'left';
  for (const [nom, c] of legende) {
    if (x > R.x && x + 20 + p.measureText(nom).width > w - 2) {
      x = R.x;
      y += 16;
    }
    p.strokeStyle = c ?? texte;
    p.setLineDash(c ? [] : [6, 4]);
    p.beginPath();
    p.moveTo(x, y + 7);
    p.lineTo(x + 16, y + 7);
    p.stroke();
    p.setLineDash([]);
    p.fillStyle = texte;
    p.fillText(nom, x + 20, y);
    x += p.measureText(nom).width + 36;
  }
}
