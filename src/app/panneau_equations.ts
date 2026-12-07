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

/** Formule avec indices `_{…}` et exposants `^{…}`, rendue en <sub> et <sup>. */
export function formule(texte: string, classe = 'eq-formule'): HTMLElement {
  const el = h('span', { class: classe });
  const motif = /([_^])\{([^}]*)\}/g;
  let debut = 0;
  for (let m = motif.exec(texte); m; m = motif.exec(texte)) {
    if (m.index > debut) el.append(texte.slice(debut, m.index));
    el.append(h(m[1] === '_' ? 'sub' : 'sup', { text: m[2]! }));
    debut = m.index + m[0].length;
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
  /** met à jour les valeurs pour l'image du film en cours */
  maj(scene: Scene, image: readonly number[]): void;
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
      h('p', { class: 'eq-ligne' }, formule('f = 2r³ / (r⁴ + a²z²) = '), vF.el, h('span', { class: 'eq-note', text: tr('tn_eq_plat') })),
      h('div', { class: 'eq-defile' }, h('span', { class: 'eq-formule' }, formule('g_{μν} =')), table),
      e1),
    carte(2, '11a',
      h('p', { class: 'eq-ligne' }, formule('u^{μ} = dx^{μ}/dτ = ('), ...vU.flatMap((v, k) => (k < 3 ? [v.el, ' ; '] : [v.el])), ')'),
      h('p', { class: 'eq-ligne' }, formule('g_{μν} u^{μ} u^{ν} = '), vNorme.el, h('span', { class: 'eq-note', text: tr('tn_eq_toujours') })),
      e2),
    carte(3, '7a, 9a',
      h('p', { class: 'eq-ligne' }, formule('d²x^{μ}/dτ² = − Γ^{μ}_{αβ} u^{α} u^{β} + a^{μ}')),
      h('div', { class: 'eq-defile' }, h('table', { class: 'eq-matrice eq-geodesique' },
        h('thead', {}, h('tr', {}, h('th', {}), h('th', { scope: 'col' }, tr('tn_eq_courbure') + ' ', formule('−Γuu', 'eq-texte')),
          h('th', { scope: 'col' }, tr('tn_eq_moteurs') + ' ', formule('a', 'eq-texte')), h('th', { scope: 'col', text: tr('tn_eq_total') }))),
        h('tbody', {}, ...AXES.map((a, k) => h('tr', {}, h('th', { scope: 'row', text: 'μ = ' + a }), h('td', {}, vC[k]!.el), h('td', {}, vM[k]!.el), h('td', {}, vT[k]!.el)))))),
      e3),
    carte(4, '13b',
      h('p', { class: 'eq-ligne' }, formule('E = − u_{t} = '), vE.el, lie),
      h('p', { class: 'eq-ligne' }, formule('L_{z} = x u_{y} − y u_{x} = '), vL.el),
      h('p', { class: 'eq-sens', text: tr('tn_eq_e4') })),
    carte(5, '9b, 10b, 12b',
      h('p', { class: 'eq-ligne' }, formule('G_{μν} = (8πG/c⁴) T_{μν}'), formule(tr('tn_eq_vide'), 'eq-note')),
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
    maj(scene, image) {
      const q = grandeurs(scene, image);
      dernier = q;
      if (scene !== scenePrec) {
        scenePrec = scene;
        const km = scene.longueur_m / 1000;
        unites.textContent = tr('tn_eq_unites', {
          longueur: km >= 1e5 ? tr('tn_eq_mkm', { v: (km / 1e6).toFixed(2).replace('.', langue() === 'fr' ? ',' : '.') }) : tr('tn_eq_km', { v: km.toFixed(1).replace('.', langue() === 'fr' ? ',' : '.') }),
          temps: scene.temps_s >= 1 ? tr('tn_eq_s', { v: scene.temps_s.toFixed(1).replace('.', langue() === 'fr' ? ',' : '.') }) : tr('tn_eq_ms', { v: (scene.temps_s * 1000).toFixed(3).replace('.', langue() === 'fr' ? ',' : '.') }),
        });
        e3.textContent = tr(scene.moteurs ? 'tn_eq_e3_pousse' : 'tn_eq_e3_libre');
      }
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
