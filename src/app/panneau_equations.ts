/**
 * Panneau « Les équations, en direct » de la page « Autour d'un trou noir » : cinq cartes (métrique, quadrivitesse,
 * équation géodésique, grandeurs conservées, courbure), chacune avec sa formule, ses valeurs du moment, ce qu'elle
 * signifie et la séance du cours où elle est établie.  Les valeurs suivent le film de la scène (src/relativite/equations.ts).
 */
import { langue, tr } from '../i18n/i18n';
import { grandeurs, nombre, type Grandeurs } from '../relativite/equations';
import type { Scene } from '../relativite/visite';
import { h } from './dom';

const AXES = ['t', 'x', 'y', 'z'];

const NS_MATHS = 'http://www.w3.org/1998/Math/MathML';
const EXPOSANTS: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '−' };

function m(nom: string, ...enfants: (Element | string)[]): Element {
  const el = document.createElementNS(NS_MATHS, nom);
  el.append(...enfants);
  return el;
}

/** Lit le groupe `{…}` qui commence en `i` (accolades équilibrées) : son contenu et l'indice qui le suit. */
function groupe(car: string[], i: number): [string, number] {
  let niveau = 0;
  for (let k = i; k < car.length; k++) {
    if (car[k] === '{') niveau++;
    else if (car[k] === '}' && --niveau === 0) return [car.slice(i + 1, k).join(''), k + 1];
  }
  return [car.slice(i + 1).join(''), car.length];
}

/** Indice de la parenthèse ou du crochet qui ferme celui ouvert en `i` ; −1 s'il n'est pas refermé. */
function fermeture(car: string[], i: number): number {
  const [ouvre, ferme] = car[i] === '(' ? ['(', ')'] : ['[', ']'];
  let niveau = 0;
  for (let k = i; k < car.length; k++) {
    if (car[k] === ouvre) niveau++;
    else if (car[k] === ferme && --niveau === 0) return k;
  }
  return -1;
}

/** Les atomes MathML d'une formule : lettres en italique, indices et exposants superposés, fractions empilées. */
function atomes(texte: string): Element[] {
  const car = [...texte];
  const out: Element[] = [];
  const attacher = (genre: '_' | '^', script: Element): void => {
    const base = out.pop() ?? m('mrow');
    const autre = genre === '_' ? 'msup' : 'msub';
    if (base.localName === autre && base.children.length === 2) {
      const [b, s] = [base.children[0]!, base.children[1]!];
      out.push(genre === '_' ? m('msubsup', b, script, s) : m('msubsup', b, s, script));
    } else out.push(m(genre === '_' ? 'msub' : 'msup', base, script));
  };
  let i = 0;
  while (i < car.length) {
    const c = car[i]!;
    if (c === ' ' || c === ' ') i++;
    else if (c === '\\' && car.slice(i, i + 6).join('') === '\\frac{') {
      const [haut, j] = groupe(car, i + 5);
      const [bas, k] = groupe(car, j);
      out.push(m('mfrac', m('mrow', ...atomes(haut)), m('mrow', ...atomes(bas))));
      i = k;
    } else if ((c === '_' || c === '^') && car[i + 1] === '{') {
      const [contenu, j] = groupe(car, i + 1);
      attacher(c, m('mrow', ...atomes(contenu)));
      i = j;
    } else if (c in EXPOSANTS) {
      let v = '';
      while (i < car.length && car[i]! in EXPOSANTS) v += EXPOSANTS[car[i++]!];
      attacher('^', m('mn', v));
    } else if (/[0-9½]/.test(c)) {
      let v = '';
      while (i < car.length && (/[0-9½]/.test(car[i]!) || (/[.,]/.test(car[i]!) && /[0-9]/.test(car[i + 1] ?? '')))) v += car[i++];
      out.push(m('mn', v));
    } else if (car.slice(i, i + 3).join('') === 'max') {
      out.push(m('mi', 'max'), m('mo', '⁡'));
      i += 3;
    } else if (/[A-Za-zΑ-Ωα-ω∂]/u.test(c)) {
      const lettre = m('mi', c);
      if (/[Α-Ω]/u.test(c)) lettre.setAttribute('mathvariant', 'normal');     // capitales grecques droites, comme en LaTeX
      out.push(lettre);
      i++;
    } else if ((c === '(' || c === '[') && fermeture(car, i) > 0) {
      // Parenthèses appariées : un groupe, comme \left( … \right) en LaTeX.  Autour d'une fraction elles s'étirent à
      // sa hauteur (et l'exposant qui suit se pose en haut du groupe) ; autour d'une ligne simple elles gardent leur taille.
      const j = fermeture(car, i);
      const dedans = car.slice(i + 1, j).join('');
      const haut = dedans.includes('\\frac');
      const borne = (signe: string): Element => {
        const op = m('mo', signe);
        op.setAttribute('fence', 'true');
        op.setAttribute('stretchy', haut ? 'true' : 'false');
        if (haut) op.setAttribute('symmetric', 'true');
        return op;
      };
      out.push(m('mrow', borne(c), ...atomes(dedans), borne(car[j]!)));
      i = j + 1;
    } else {
      const op = m('mo', c);
      if ('()|'.includes(c)) {
        // parenthèses et barres à leur taille : celles d'une ligne entourent des valeurs écrites hors de la formule
        op.setAttribute('stretchy', 'false');
        if (c === '|') (op.setAttribute('lspace', '0.1em'), op.setAttribute('rspace', '0.1em'));
      }
      out.push(op);
      i++;
    }
  }
  return out;
}

/** Une formule (indices `_{…}`, exposants `^{…}` ou ²³, fractions `\frac{…}{…}`) rendue en MathML. */
export function maths(texte: string): Element {
  const el = m('math', ...atomes(texte));
  el.setAttribute('alttext', texte.replace(/[_^]\{([^{}]*)\}/g, '$1').replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)'));
  return el;
}

/** Dans une phrase, une suite de mots à indices ou exposants est une formule. */
const MOT_MATHS = String.raw`[^\s]*[_^]\{[^}]*\}[^\s]*`;
const SUITE_MATHS = new RegExp(`${MOT_MATHS}(?:\\s+(?:[=+−]\\s+)?${MOT_MATHS})*`, 'gu');

/** Formule seule (classe `eq-formule`) ou phrase contenant des formules (autres classes). */
export function formule(texte: string, classe = 'eq-formule'): HTMLElement {
  const el = h('span', { class: classe });
  if (classe === 'eq-formule') {
    el.append(maths(texte));
    return el;
  }
  let debut = 0;
  for (const trouve of texte.matchAll(SUITE_MATHS)) {
    // la ponctuation finale reste dans la phrase, ainsi qu'une parenthèse fermante sans ouvrante
    let corps = trouve[0].replace(/[.,;:…]+$/u, '');
    const solde = (t: string): number => [...t].reduce((n, c) => n + (c === '(' ? 1 : c === ')' ? -1 : 0), 0);
    while (corps.endsWith(')') && solde(corps) < 0) corps = corps.slice(0, -1).replace(/[.,;:…]+$/u, '');
    if (trouve.index > debut) el.append(texte.slice(debut, trouve.index));
    el.append(maths(corps));
    debut = trouve.index + corps.length;
  }
  if (debut < texte.length) el.append(texte.slice(debut));
  return el;
}

/** Une valeur vivante : on ne réécrit le DOM que si le texte change. */
/** Sous ce seuil, une composante est un arrondi de calcul (nulle par symétrie). */
const ARRONDI = 1e-9;

function valeur(classe = 'eq-valeur', zeroSous = ARRONDI): { el: HTMLElement; ecrire(v: number, signe?: boolean, terne?: boolean): void } {
  const base = h('span');
  const exp = h('sup');
  const el = h('span', { class: classe }, base, exp);
  let courant = '';
  return {
    el,
    ecrire(v, signe = true, terne = false) {
      const n = nombre(v, langue() === 'fr', signe, zeroSous);
      const cle = n.texte + '^' + (n.exposant ?? '') + (terne ? 't' : '');
      if (cle === courant) return;
      courant = cle;
      base.textContent = n.texte;
      exp.textContent = n.exposant ?? '';
      el.classList.toggle('eq-terne', terne);
    },
  };
}

function carte(n: number, seances: string, ...contenu: (Node | string)[]): HTMLElement {
  return h('section', { class: 'eq-carte' },
    h('header', { class: 'eq-entete' }, h('h3', { text: tr(`tn_eq_t${n}`) }), h('span', { class: 'eq-cours', text: tr('tn_eq_cours', { seances }) })),
    ...contenu,
    h('details', { class: 'eq-plus' }, h('summary', { text: tr('tn_eq_plus') }),
      h('p', {}, h('strong', { text: '2 · ' }), formule(tr(`tn_eq_n2_${n}`), 'eq-texte')),
      h('p', {}, h('strong', { text: '3 · ' }), formule(tr(`tn_eq_n3_${n}`), 'eq-texte'))));
}

export interface PanneauEquations {
  el: HTMLElement;
  /** met à jour les valeurs pour l'image en cours ; `moteurs` : quadri-accélération des moteurs en vol piloté */
  maj(scene: Scene, image: readonly number[], moteurs?: readonly number[]): void;
  /** dernières grandeurs affichées (essais) */
  courant(): Grandeurs | null;
}

export function panneauEquations(): PanneauEquations {
  const unites = h('p', { class: 'eq-unites' });
  // 1 · métrique
  const vF = valeur();
  const vG = Array.from({ length: 16 }, () => valeur('eq-valeur eq-case'));
  const table = h('table', { class: 'eq-matrice', 'aria-label': 'g' },
    h('thead', {}, h('tr', {}, h('th', {}), ...AXES.map((a) => h('th', { scope: 'col', text: a })))),
    h('tbody', {}, ...AXES.map((a, i) => h('tr', {}, h('th', { scope: 'row', text: a }), ...[0, 1, 2, 3].map((k) => h('td', {}, vG[4 * i + k]!.el))))));
  const e1 = h('p', { class: 'eq-sens' });
  const ecrire = (el: HTMLElement, texte: string): void => {
    if (el.dataset.texte === texte) return;
    el.dataset.texte = texte;
    el.replaceChildren(...formule(texte, '').childNodes);
  };
  // 2 · quadrivitesse
  const vU = AXES.map(() => valeur());
  const vNorme = valeur();
  const e2 = h('p', { class: 'eq-sens' });
  // 3 · géodésique
  const vC = AXES.map(() => valeur('eq-valeur eq-case'));
  const vM = AXES.map(() => valeur('eq-valeur eq-case eq-moteur'));
  const vT = AXES.map(() => valeur('eq-valeur eq-case eq-total'));
  const e3 = h('p', { class: 'eq-sens' });
  // 4 · grandeurs conservées
  const vE = valeur();
  const vL = valeur();
  const lie = h('span', { class: 'eq-note' });
  // 5 · courbure
  const vRicci = valeur('eq-valeur', 0);       // ici l'arrondi est justement ce qu'on montre
  const vK = valeur();
  const schw = h('span', { class: 'eq-note' });

  const el = h('div', { class: 'eq-panneau' },
    unites,
    carte(1, '9c, 14b',
      h('p', { class: 'eq-ligne' }, formule('ds² = g_{μν} dx^{μ} dx^{ν}'), formule('g_{μν} = η_{μν} + f l_{μ} l_{ν}')),
      h('p', { class: 'eq-ligne' }, formule('f = \\frac{2r³}{r⁴ + a²z²} ='), vF.el, h('span', { class: 'eq-note', text: tr('tn_eq_plat') })),
      h('div', { class: 'eq-defile' }, formule('g_{μν} ='), table),
      e1),
    carte(2, '11a',
      h('p', { class: 'eq-ligne' }, formule('u^{μ} = \\frac{dx^{μ}}{dτ} = ('), ...vU.flatMap((v, k) => (k < 3 ? [v.el, ' ; '] : [v.el])), formule(')')),
      h('p', { class: 'eq-ligne' }, formule('g_{μν} u^{μ} u^{ν} = '), vNorme.el, h('span', { class: 'eq-note', text: tr('tn_eq_toujours') })),
      e2),
    carte(3, '7a, 9a',
      h('p', { class: 'eq-ligne' }, formule('\\frac{d²x^{μ}}{dτ²} = − Γ^{μ}_{αβ} u^{α} u^{β} + a^{μ}')),
      h('div', { class: 'eq-defile' }, h('table', { class: 'eq-matrice eq-geodesique' },
        h('thead', {}, h('tr', {}, h('th', {}), h('th', { scope: 'col' }, tr('tn_eq_courbure') + ' ', maths('−Γuu')),
          h('th', { scope: 'col' }, tr('tn_eq_moteurs') + ' ', maths('a')), h('th', { scope: 'col', text: tr('tn_eq_total') }))),
        h('tbody', {}, ...AXES.map((a, k) => h('tr', {}, h('th', { scope: 'row', text: 'μ = ' + a }), h('td', {}, vC[k]!.el), h('td', {}, vM[k]!.el), h('td', {}, vT[k]!.el)))))),
      e3),
    carte(4, '13b',
      h('p', { class: 'eq-ligne' }, formule('E = − u_{t} = '), vE.el, lie),
      h('p', { class: 'eq-ligne' }, formule('L_{z} = x u_{y} − y u_{x} = '), vL.el),
      h('p', { class: 'eq-sens', text: tr('tn_eq_e4') })),
    carte(5, '9b, 10b, 12b',
      h('p', { class: 'eq-ligne' }, formule('G_{μν} = \\frac{8πG}{c⁴} T_{μν}'), formule(tr('tn_eq_vide'), 'eq-note')),
      h('p', { class: 'eq-ligne' }, formule('max |R_{μν}| = '), vRicci.el, h('span', { class: 'eq-note', text: tr('tn_eq_verifie') })),
      h('p', { class: 'eq-ligne' }, formule('K = R_{μανβ} R^{μανβ} = '), vK.el, schw),
      h('p', { class: 'eq-sens', text: tr('tn_eq_e5') })),
    h('p', { class: 'eq-manuel' }, tr('tn_eq_manuel') + ' ',
      h('a', { href: `https://github.com/ARP273-ROSE/Ergosphere/blob/main/docs/manuel-${langue()}.pdf`, rel: 'noopener', target: '_blank', text: tr('tn_eq_manuel_lien') })));

  let dernier: Grandeurs | null = null;
  let scenePrec: Scene | null = null;
  const court = (v: number): string => {
    const n = nombre(v, langue() === 'fr', false);
    return n.texte + (n.exposant ? '^{' + n.exposant + '}' : '');
  };
  return {
    el,
    courant: () => dernier,
    maj(scene, image, moteurs) {
      const q = grandeurs(scene, image, moteurs);
      dernier = q;
      if (scene !== scenePrec) {
        scenePrec = scene;
        const km = scene.longueur_m / 1000;
        unites.textContent = tr('tn_eq_unites', {
          longueur: km >= 1e5 ? tr('tn_eq_mkm', { v: (km / 1e6).toFixed(2).replace('.', langue() === 'fr' ? ',' : '.') }) : tr('tn_eq_km', { v: km.toFixed(1).replace('.', langue() === 'fr' ? ',' : '.') }),
          temps: scene.temps_s >= 1 ? tr('tn_eq_s', { v: scene.temps_s.toFixed(1).replace('.', langue() === 'fr' ? ',' : '.') }) : tr('tn_eq_ms', { v: (scene.temps_s * 1000).toFixed(3).replace('.', langue() === 'fr' ? ',' : '.') }),
        });
      }
      const pousse = q.moteurs.some((v) => v !== 0);
      ecrire(e3, tr(moteurs ? (pousse ? 'tn_eq_e3_pilote' : 'tn_eq_e3_libre') : scene.moteurs ? 'tn_eq_e3_pousse' : 'tn_eq_e3_libre'));
      vF.ecrire(q.f, false);
      for (let i = 0; i < 16; i++) {
        const plat = i === 0 ? -1 : i % 5 === 0 ? 1 : 0;
        vG[i]!.ecrire(q.g[i]!, true, Math.abs(q.g[i]! - plat) <= 5e-5);      // en couleur : ce qui s'écarte du plat
      }
      ecrire(e1, q.g[0]! < 0 ? tr('tn_eq_e1', { v: court(Math.sqrt(-q.g[0]!)) }) : tr('tn_eq_e1b'));
      for (let k = 0; k < 4; k++) {
        vU[k]!.ecrire(q.u[k]!);
        vC[k]!.ecrire(q.courbure[k]!);
        vM[k]!.ecrire(q.moteurs[k]!, true, q.moteurs[k] === 0);
        vT[k]!.ecrire(q.courbure[k]! + q.moteurs[k]!);
      }
      vNorme.ecrire(q.norme);
      ecrire(e2, tr('tn_eq_e2', { v: court(q.u[0]!) }));
      vE.ecrire(q.energie, false);
      vL.ecrire(q.momentZ);
      lie.textContent = tr(q.energie < 1 - 5e-5 ? 'tn_eq_lie' : 'tn_eq_libre');
      vRicci.ecrire(q.ricciMax, false);
      vK.ecrire(q.kretschmann, false);
      ecrire(schw, scene.rotation === 0 ? tr('tn_eq_schw', { v: court(48 / q.r ** 6) }) : '');
    },
  };
}
