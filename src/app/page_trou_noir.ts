/**
 * Page « Autour d'un trou noir » (#/trou-noir) : visite guidée en dix étapes, image calculée par WebGL 2 ; à tout
 * moment on peut prendre les commandes du vaisseau (src/relativite/vol.ts : le cœur d'Ergosphère en WebAssembly).
 * Le nuanceur, les scènes et les étoiles viennent d'Ergosphère (outils/exporter_ergosphere.py) ; la logique est dans
 * src/relativite/visite.ts.  Propre à Coupole Web : l'appli de bureau n'a pas d'équivalent.
 */
import { ajouterBilingue, langue, tr } from '../i18n/i18n';
import { UI_TROU_NOIR } from '../i18n/ui_trou_noir';
import { NUANCEUR } from '../relativite/genere/nuanceur';
import * as V from '../relativite/visite';
import * as P from '../relativite/vol';
import { h, icone } from './dom';
import type { Page } from './page_apropos';
import { panneauEquations } from './panneau_equations';
import { dessinerDessus } from './vue_dessus';

ajouterBilingue(UI_TROU_NOIR);      // les textes de la page arrivent avec elle, pas sur l'accueil

const SOMMETS = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  // (0, 0) en haut à gauche, comme dans le nuanceur d'origine
  v_uv = vec2(0.5 + 0.5 * a_pos.x, 0.5 - 0.5 * a_pos.y);
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;
const PAS_MAX = 180;
const IMAGES_PAR_S_VISEES = 30;
const ECHELLE_MIN = 0.2;

interface Rendu {
  dessiner(camera: number[], scene: V.Scene, r: V.Reglages, largeur: number, hauteur: number): void;
  /** Vrai quand la carte graphique a fini l'image précédente : on n'en empile pas d'autres derrière. */
  pret(): boolean;
  liberer(): void;
}

function texture(gl: WebGL2RenderingContext, unite: number, interne: number, format: number, l: number, hh: number, donnees: Float32Array): WebGLTexture {
  const t = gl.createTexture()!;
  gl.activeTexture(gl.TEXTURE0 + unite);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, interne, l, hh, 0, format, gl.FLOAT, donnees);
  for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
  return t;
}

/** Prépare le programme et les textures ; null si WebGL 2 manque ou si le nuanceur ne compile pas. */
function creerRendu(canevas: HTMLCanvasElement, d: V.Donnees, etoiles: Float32Array): Rendu | null {
  const gl = canevas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const compiler = (type: number, source: string): WebGLShader | null => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error('nuanceur :', gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  };
  const sv = compiler(gl.VERTEX_SHADER, SOMMETS);
  const sf = compiler(gl.FRAGMENT_SHADER, NUANCEUR);
  if (!sv || !sf) return null;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sv);
  gl.attachShader(prog, sf);
  gl.bindAttribLocation(prog, 0, 'a_pos');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error('nuanceur :', gl.getProgramInfoLog(prog));
    return null;
  }
  gl.useProgram(prog);
  const tampon = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);   // un triangle couvre l'écran
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // unité 0 : table des corps noirs (2 lignes ; la seconde ne sert qu'à la photographie du ciel, absente ici)
  const table = new Float32Array(V.TABLE_N * 2 * 4);
  table.set(d.table_couleur);
  const textures = [texture(gl, 0, gl.RGBA32F, gl.RGBA, V.TABLE_N, 2, table),
    texture(gl, 1, gl.RGBA32F, gl.RGBA, 6 * V.CASES_ETOILES, V.CASES_ETOILES, V.textureEtoiles(etoiles))];
  const profils = new Map<V.Scene, WebGLTexture>();
  const vide = new Float32Array(4096);
  for (const s of d.scenes) profils.set(s, texture(gl, 2, gl.R32F, gl.RED, 4096, 1, s.disque_profil.length === 4096 ? new Float32Array(s.disque_profil) : vide));
  textures.push(...profils.values());

  const u = (nom: string): WebGLUniformLocation | null => gl.getUniformLocation(prog, nom);
  // réglages fixes ; les textures inutilisées ici (photographie du ciel, poussières, radio) restent sur l'unité 0
  for (const nom of ['table', 'ciel', 'poussiere', 'table_diffus']) gl.uniform1i(u(nom), 0);
  gl.uniform1i(u('etoiles'), 1);
  gl.uniform1i(u('disque_profil'), 2);
  gl.uniform1i(u('table_n'), V.TABLE_N);
  gl.uniform1i(u('diffus_n'), V.TABLE_N);
  gl.uniform1i(u('etoiles_n'), V.CASES_ETOILES);
  gl.uniform1i(u('disque_n'), 4096);
  gl.uniform1i(u('pas_max'), PAS_MAX);
  gl.uniform1f(u('ciel_face'), 1280);
  gl.uniform1f(u('ciel_marge'), 32);
  gl.uniform1i(u('ciel_diffus'), 0);
  gl.uniform1i(u('vue_arriere'), 0);
  gl.uniform1i(u('croisiere'), 0);
  gl.uniform1f(u('tan_demi_champ'), V.TAN_DEMI_CHAMP);
  gl.uniform1f(u('t_fond'), 2.7255);
  gl.uniform3f(u('voile'), 0, 0, 0);
  gl.uniformMatrix3fv(u('ciel_rot'), false, V.rotationCiel());
  const noms = ['cov_u', 'cov_droite', 'cov_haut', 'cov_avant'];
  // Barrière posée après chaque image.  Sans elle, une carte graphique lente (ou logicielle) laisse s'empiler les
  // images commandées : la cadence mesurée côté page reste bonne, la résolution monte, et le navigateur se fige.
  let barriere: WebGLSync | null = null;

  return {
    pret() {
      if (!barriere) return true;
      if (gl.getSyncParameter(barriere, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost()) return false;
      gl.deleteSync(barriere);
      barriere = null;
      return true;
    },
    dessiner(camera, scene, r, largeur, hauteur) {
      gl.viewport(0, 0, largeur, hauteur);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, profils.get(scene)!);
      gl.uniform3f(u('cam_pos'), camera[0]!, camera[1]!, camera[2]!);
      noms.forEach((nom, k) => gl.uniform4f(u(nom), camera[3 + 4 * k]!, camera[4 + 4 * k]!, camera[5 + 4 * k]!, camera[6 + 4 * k]!));
      gl.uniform1f(u('rot_a'), scene.rotation);
      gl.uniform1f(u('horizon'), scene.horizon);
      gl.uniform1f(u('r_surface'), scene.surface);
      gl.uniform1f(u('t_surface'), scene.temperature_surface);
      gl.uniform1i(u('disque'), r.disque ? 1 : 0);
      gl.uniform1f(u('disque_rin'), scene.disque_interne);
      gl.uniform1f(u('disque_rout'), Math.max(scene.disque_externe, scene.disque_interne + 1));
      gl.uniform1f(u('disque_facteur'), r.disqueFacteur);
      const anglePixel = (2 * V.TAN_DEMI_CHAMP) / hauteur;
      gl.uniform1f(u('angle_pixel'), anglePixel);
      gl.uniform1f(u('aspect'), largeur / hauteur);
      gl.uniform1f(u('log_expo'), r.logCd - d.log_cd_table);
      gl.uniform1f(u('log_ref_diffus'), r.logCd - d.log_cd_table);
      gl.uniform1f(u('expo_ciel'), 2.5e-3 * 10 ** -r.logCd);
      gl.uniform1f(u('expo_etoiles'), V.gainEtoiles(r.logCd, anglePixel));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      barriere = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
    },
    liberer() {
      if (barriere) gl.deleteSync(barriere);
      for (const t of textures) gl.deleteTexture(t);
      gl.deleteBuffer(tampon);
      gl.deleteProgram(prog);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

export function pageTrouNoir(): Page {
  const canevas = h('canvas', { class: 'tn-vue', role: 'img', width: '960', height: '540' });
  const legende = h('p', { class: 'tn-legende', 'aria-live': 'polite' });
  const compteur = h('span', { class: 'tn-compteur' });
  const bPrec = h('button', { type: 'button', class: 'bouton' }, tr('tn_precedent'));
  const bPause = h('button', { type: 'button', class: 'bouton' }, tr('tn_pause'));
  const bSuiv = h('button', { type: 'button', class: 'bouton principal' }, tr('tn_suivant'));
  const bPiloter = h('button', { type: 'button', class: 'bouton tn-piloter' }, tr('tn_piloter'));
  // Manche : quatre boutons à tenir enfoncés (souris, doigt ou clavier), équivalents des flèches du clavier.
  const boutonManche = (touche: string, signe: string, cle: string): HTMLButtonElement =>
    h('button', { type: 'button', class: 'bouton tn-manche-' + cle, 'data-touche': touche, 'aria-label': tr('tn_pilote_' + cle), title: tr('tn_pilote_' + cle) }, signe);
  const manche = h('div', { class: 'tn-manche', role: 'group', 'aria-label': tr('tn_pilote_manche') },
    boutonManche('ArrowUp', '↑', 'vers'), boutonManche('ArrowLeft', '←', 'gauche'), boutonManche('ArrowRight', '→', 'droite'), boutonManche('ArrowDown', '↓', 'oppose'));
  const bPousseeMoins = h('button', { type: 'button', class: 'bouton' }, tr('tn_pilote_poussee_moins'));
  const bPousseePlus = h('button', { type: 'button', class: 'bouton' }, tr('tn_pilote_poussee_plus'));
  const bTempsMoins = h('button', { type: 'button', class: 'bouton' }, tr('tn_pilote_temps_moins'));
  const bTempsPlus = h('button', { type: 'button', class: 'bouton' }, tr('tn_pilote_temps_plus'));
  const bRecommencer = h('button', { type: 'button', class: 'bouton' }, tr('tn_pilote_recommencer'));
  const bOrbite = h('button', { type: 'button', class: 'bouton tn-orbite' }, tr('tn_pilote_orbite'));
  const bSurPlace = h('button', { type: 'button', class: 'bouton tn-sur-place', 'aria-pressed': 'false' }, tr('tn_pilote_sur_place'));
  const etatPilote = h('p', { class: 'tn-pilote-etat' });
  const horloges = h('p', { class: 'tn-pilote-ligne tn-horloges' });
  const trajet = h('p', { class: 'tn-pilote-ligne tn-trajet' });
  const propulsion = h('p', { class: 'tn-pilote-ligne tn-propulsion' });
  const avis = h('p', { class: 'tn-pilote-avis', role: 'status' });
  const dessus = h('canvas', { class: 'tn-dessus', role: 'img', width: '320', height: '320' });
  const poste = h('div', { class: 'tn-pilote', hidden: true },
    h('div', { class: 'tn-pilote-texte' }, etatPilote, horloges, trajet, propulsion, avis,
      h('div', { class: 'tn-pilote-commandes' }, manche,
        h('div', { class: 'tn-pilote-reglages' }, bOrbite, bSurPlace, bPousseeMoins, bPousseePlus, bTempsMoins, bTempsPlus, bRecommencer))),
    dessus);
  const equations = panneauEquations();
  const tiroir = h('details', { class: 'tn-equations' }, h('summary', { text: tr('tn_eq_ouvrir') }), h('p', { class: 'eq-intro', text: tr('tn_eq_intro') }), equations.el);
  const etat = h('p', { class: 'chargement', role: 'status', text: tr('web_chargement') });
  const el = h('div', { class: 'page page-trou-noir' },
    h('nav', { class: 'fil', 'aria-label': tr('web_retour') }, h('a', { href: '#/' }, icone('retour'), tr('web_nav_modules'))),
    h('h1', { text: tr('tn_titre') }), h('p', { class: 'chapo', text: tr('tn_intro') }),
    etat, canevas, poste, h('p', { class: 'tn-source', text: tr('tn_geste') }), legende,
    h('div', { class: 'tn-commandes' }, bPrec, bPause, bSuiv, bPiloter, compteur),
    tiroir,
    h('p', { class: 'tn-source', text: tr('tn_source') }));

  const reduit = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let etape = 0;
  let reste = V.ETAPES[0]!.duree;      // secondes avant l'étape suivante
  let temps = 0;                       // secondes écoulées dans le film de la scène en cours
  let lacet = 0;                       // regard tourné par l'utilisateur (radians)
  let tangage = 0;
  let pause = reduit;                  // mouvement réduit demandé : rien ne bouge ni n'avance seul
  let rendu: Rendu | null = null;
  let donnees: V.Donnees | null = null;
  let image = 0;
  let detruit = false;
  let dernier = 0;
  let dernierDessin = 0;             // instant de la dernière image commandée à la carte graphique
  let echelle = 0.35;                  // part de la résolution de l'écran réellement calculée : on part bas, on affine
  let duree = 1 / IMAGES_PAR_S_VISEES;
  let compte = 0;
  let majEquations = 0;              // instant (ms) de la dernière mise à jour des valeurs du panneau
  // Vol piloté : le module n'est téléchargé qu'à la première prise des commandes.
  let vol: P.Vol | null = null;
  let pilote = false;
  let depart: { scene: V.Scene; image: number[] } | null = null;      // là où l'on a pris les commandes (Recommencer)
  let pousseeG = 1;                  // poussée réglée, en g
  let tenue = false;                 // « Rester sur place » : moteurs réglés pour compenser la gravitation
  let rapidite0 = 0;                 // rapidité au départ (le compteur de propulsion part de zéro)
  let avisJusqua = 0;                // instant (ms) où l'avis s'efface
  const trace = new P.Trace();
  let rythmeBase = 1;                // temps de bord par seconde réelle (GM/c³ par s), hors ralenti près de l'horizon
  let rythmeDepart = 1;
  let sortVol: P.Sort = P.EN_VOL;
  let majPilote = 0;
  let majTexte = 0;
  const touches = new Set<string>();

  const afficher = (): void => {
    const texte = pilote ? tr(sortVol === 1 ? 'tn_pilote_fin_surface' : sortVol === 2 ? 'tn_pilote_fin_singularite' : 'tn_pilote_aide') : tr(V.ETAPES[etape]!.cle);
    poste.hidden = !pilote;
    bPrec.hidden = bSuiv.hidden = compteur.hidden = pilote;
    bPiloter.textContent = tr(pilote ? 'tn_visiter' : 'tn_piloter');
    bPiloter.classList.toggle('principal', pilote);
    legende.textContent = texte;
    canevas.setAttribute('aria-label', tr('tn_image', { texte }));
    compteur.textContent = tr('tn_etape', { i: etape + 1, total: V.ETAPES.length });
    bPrec.disabled = etape === 0;
    bSuiv.disabled = etape === V.ETAPES.length - 1;
    bPause.textContent = tr(pause ? 'tn_reprendre' : 'tn_pause');
  };
  const aller = (n: number): void => {
    quitterPilote();
    const cible = Math.min(Math.max(n, 0), V.ETAPES.length - 1);
    if (V.ETAPES[cible]!.scene !== V.ETAPES[etape]!.scene) {
      temps = 0;
      lacet = 0;
      tangage = 0;
    }
    etape = cible;
    reste = V.ETAPES[etape]!.duree;
    afficher();
  };
  const nombre = (v: number, decimales: number): string =>
    v.toLocaleString(langue(), { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
  /** Une durée en secondes, dans l'unité qui se lit le mieux. */
  const dureeLisible = (s: number): string =>
    s < 1e-3 ? nombre(s * 1e6, 0) + ' µs' : s < 1 ? nombre(s * 1e3, 1) + ' ms' : s < 120 ? nombre(s, 1) + ' s'
      : s < 7200 ? nombre(s / 60, 1) + ' min' : s < 172800 ? nombre(s / 3600, 1) + ' h' : tr('tn_pilote_jours', { v: nombre(s / 86400, 1) });
  const manche_ = (): P.Manche => ({ versAstre: +touches.has('ArrowUp') - +touches.has('ArrowDown'), cote: +touches.has('ArrowRight') - +touches.has('ArrowLeft') });
  const signaler = (cle: string): void => {
    avis.textContent = tr(cle);
    avisJusqua = performance.now() + 6000;
  };
  const gLisible = (g: number): string =>
    g >= 1e5 ? tr('tn_pilote_puissance', { m: nombre(g / 10 ** Math.floor(Math.log10(g)), 1), e: String(Math.floor(Math.log10(g))) }) : nombre(g, g < 1 ? 2 : 0);
  const afficherPilote = (): void => {
    if (!vol || !depart) return;
    const e = vol.etat();
    const scene = depart.scene;
    const m = manche_();
    const t = P.tendance(e.vitesseRadiale);
    const moteur = sortVol !== P.EN_VOL || pause ? 'coupe' : tenue ? 'tenue' : m.versAstre === 0 && m.cote === 0 ? 'coupe' : m.versAstre > 0 ? 'vers' : m.versAstre < 0 ? 'oppose' : 'cote';
    const sousHorizon = scene.surface === 0 && e.r < e.horizon;
    etatPilote.textContent = (tenue && sortVol === P.EN_VOL ? tr('tn_pilote_immobile') : tr('tn_pilote_' + (t < 0 ? 'approche' : t > 0 ? 'eloigne' : 'stable')))
      + ' · ' + tr('tn_pilote_moteur_' + moteur) + (sousHorizon ? ' · ' + tr('tn_pilote_sous_horizon') : '');
    // horloges : la sienne, et celle d'un observateur resté très loin
    const bord = dureeLisible(e.tau * scene.temps_s);
    horloges.textContent = Number.isFinite(e.tLoin) && e.taux > 0
      ? tr('tn_pilote_horloges', { bord, loin: dureeLisible(e.tLoin * scene.temps_s), k: nombre(1 / e.taux, 3) })
      : tr('tn_pilote_horloges_horizon', { bord });
    const km = (e.r * scene.longueur_m) / 1000;
    const distance = km >= 1e5 ? tr('tn_eq_mkm', { v: nombre(km / 1e6, 2) }) : tr('tn_eq_km', { v: nombre(km, 1) });
    trajet.textContent = tr('tn_pilote_trajet', { r: nombre(e.r, 2), distance })
      + ' · ' + tr(sousHorizon ? 'tn_pilote_piege' : e.energie < 1 ? 'tn_pilote_liee' : 'tn_pilote_fuite', { e: nombre(e.energie, 4) });
    const surPlace = P.pousseeSurPlace(e.surPlace, scene);
    propulsion.textContent = tr('tn_pilote_poussee', { g: gLisible(pousseeG) })
      + (Number.isFinite(surPlace) ? ' ' + tr('tn_pilote_poussee_sur_place', { g: gLisible(surPlace) }) : '')
      + ' · ' + tr('tn_pilote_depense', { v: nombre(Math.tanh(e.rapidite - rapidite0), 3) });
    if (avisJusqua && performance.now() > avisJusqua) {
      avis.textContent = '';
      avisJusqua = 0;
    }
    bSurPlace.setAttribute('aria-pressed', String(tenue));
    dessus.setAttribute('aria-label', tr('tn_dessus_titre') + ' : ' + trajet.textContent);
  };
  /** Dessine la vue de dessus à la taille affichée (pixels de l'écran). */
  const dessinerTrajet = (ici: readonly number[]): void => {
    if (!depart) return;
    const rapport = Math.min(window.devicePixelRatio || 1, 2);
    const cote = Math.max(Math.round(dessus.clientWidth * rapport), 160);
    if (dessus.width !== cote || dessus.height !== cote) {
      dessus.width = cote;
      dessus.height = cote;
    }
    const ctx = dessus.getContext('2d');
    if (!ctx) return;
    dessinerDessus(ctx, cote, cote, { scene: depart.scene, trace: trace.points, ici: [ici[0]!, ici[1]!], portee: trace.portee(), police: getComputedStyle(dessus).fontFamily });
  };
  const lancerVol = (): boolean => {
    if (!vol || !depart || !vol.demarrer(depart.scene, depart.image)) return false;
    const e = vol.etat();
    pousseeG = P.pousseeDeDepart(e.surPlace, depart.scene);
    rythmeBase = rythmeDepart = P.rythmeDeDepart(e.r);
    sortVol = P.EN_VOL;
    // une scène d'observateurs immobiles (moteurs allumés) se reprend immobile : sans cela, on tomberait aussitôt
    tenue = depart.scene.moteurs && Number.isFinite(e.surPlace);
    rapidite0 = e.rapidite;
    trace.vider();
    trace.ajouter(e.position[0]!, e.position[1]!, e.r);
    avis.textContent = '';
    avisJusqua = 0;
    touches.clear();
    return true;
  };
  const quitterPilote = (): void => {
    if (!pilote) return;
    pilote = false;
    touches.clear();
    vol?.arreter();
  };
  const indisponible = (erreur: unknown): void => {
    console.error(erreur);
    quitterPilote();
    bPiloter.disabled = true;
    bPiloter.textContent = tr('tn_pilote_indisponible');
  };
  bPiloter.addEventListener('click', () => {
    if (pilote) {
      quitterPilote();
      afficher();
      return;
    }
    if (!rendu || !donnees) return;
    bPiloter.disabled = true;
    void (async () => {
      try {
        vol ??= await P.chargerVol();
        if (detruit || !donnees) return;
        depart = filmCourant(donnees);
        if (!lancerVol()) throw new Error('départ refusé');
        pilote = true;
        pause = false;
        lacet = 0;
        tangage = 0;
        bPiloter.disabled = false;
        afficher();
        afficherPilote();
      } catch (erreur) {
        indisponible(erreur);
      }
    })();
  });
  bRecommencer.addEventListener('click', () => {
    if (pilote && lancerVol()) {
      afficher();
      afficherPilote();
    }
  });
  const regler = (bouton: HTMLButtonElement, action: () => void): void =>
    bouton.addEventListener('click', () => {
      action();
      afficherPilote();
    });
  regler(bOrbite, () => {
    if (!vol || sortVol !== P.EN_VOL) return;
    if (vol.orbite()) {
      tenue = false;
      signaler('tn_pilote_orbite_faite');
    } else signaler(depart && depart.scene.rotation > 0 ? 'tn_pilote_orbite_plan' : 'tn_pilote_orbite_impossible');
  });
  regler(bSurPlace, () => {
    if (!vol || sortVol !== P.EN_VOL) return;
    tenue = !tenue;
    if (tenue && !Number.isFinite(vol.etat().surPlace)) {
      tenue = false;
      signaler('tn_pilote_sur_place_impossible');
    }
  });
  regler(bPousseeMoins, () => (pousseeG = Math.max(pousseeG / 10, 0.01)));
  regler(bPousseePlus, () => (pousseeG = Math.min(pousseeG * 10, 1e14)));
  regler(bTempsMoins, () => (rythmeBase = Math.max(rythmeBase / Math.sqrt(10), rythmeDepart / 1000)));
  regler(bTempsPlus, () => (rythmeBase = Math.min(rythmeBase * Math.sqrt(10), rythmeDepart * 1000)));
  // Flèches du clavier (page entière, seulement en pilotage) et boutons du manche tenus enfoncés.
  const FLECHES = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  const surTouche = (ev: KeyboardEvent): void => {
    if (!pilote || !FLECHES.has(ev.key) || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    const cible = ev.target as Element | null;
    if (cible?.closest('input, textarea, select, [contenteditable]')) return;
    ev.preventDefault();      // les flèches pilotent : elles ne font pas défiler la page
    if (ev.type === 'keydown') touches.add(ev.key);
    else touches.delete(ev.key);
  };
  const lacherTout = (): void => touches.clear();
  document.addEventListener('keydown', surTouche);
  document.addEventListener('keyup', surTouche);
  window.addEventListener('blur', lacherTout);
  for (const b of manche.querySelectorAll('button')) {
    const touche = b.dataset.touche!;
    b.addEventListener('pointerdown', (ev) => {
      try {
        b.setPointerCapture(ev.pointerId);      // le relâchement compte même hors du bouton
      } catch {
        // pointeur déjà relâché : le bouton se relâchera à l'événement suivant
      }
      touches.add(touche);
    });
    for (const fin of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(fin, () => touches.delete(touche));
    b.addEventListener('contextmenu', (ev) => ev.preventDefault());      // appui long au doigt
    b.addEventListener('keydown', (ev) => {
      if (ev.key === ' ' || ev.key === 'Enter') touches.add(touche);
    });
    b.addEventListener('keyup', (ev) => {
      if (ev.key === ' ' || ev.key === 'Enter') touches.delete(touche);
    });
    b.addEventListener('blur', () => touches.delete(touche));
  }
  bPrec.addEventListener('click', () => aller(etape - 1));
  bSuiv.addEventListener('click', () => aller(etape + 1));
  bPause.addEventListener('click', () => {
    pause = !pause;
    afficher();
  });
  afficher();
  tiroir.addEventListener('toggle', () => {
    majEquations = 0;
  });

  // Regard : glisser sur l'image tourne la tête (un demi-champ pour une demi-image), deux touches le recentrent.
  // Le glissement vertical au doigt reste au défilement de la page (touch-action: pan-y).
  let pointeur: { id: number; x: number; y: number; doigt: boolean } | null = null;
  canevas.addEventListener('pointerdown', (ev) => {
    pointeur = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, doigt: ev.pointerType === 'touch' };
    if (!pointeur.doigt) canevas.setPointerCapture(ev.pointerId);
  });
  canevas.addEventListener('pointermove', (ev) => {
    if (!pointeur || ev.pointerId !== pointeur.id) return;
    const parPixel = (2 * Math.atan(V.TAN_DEMI_CHAMP)) / Math.max(canevas.clientHeight, 1);
    lacet -= (ev.clientX - pointeur.x) * parPixel;
    if (!pointeur.doigt) tangage = Math.min(Math.max(tangage + (ev.clientY - pointeur.y) * parPixel, -1.4), 1.4);
    pointeur.x = ev.clientX;
    pointeur.y = ev.clientY;
  });
  const lacher = (ev: PointerEvent): void => {
    if (pointeur && ev.pointerId === pointeur.id) pointeur = null;
  };
  canevas.addEventListener('pointerup', lacher);
  canevas.addEventListener('pointercancel', lacher);
  canevas.addEventListener('dblclick', () => {
    lacet = 0;
    tangage = 0;
  });

  /** La scène de l'étape en cours et l'image du film à l'instant présent. */
  const filmCourant = (d: V.Donnees): { scene: V.Scene; image: number[] } => {
    const e = V.ETAPES[etape]!;
    const scene = d.scenes[e.scene]!;
    const film = V.DUREE_FILM_S[e.scene]!;
    // un film qui boucle tourne sans fin ; la chute s'arrête un instant sur sa dernière image, puis reprend
    const p = scene.boucle ? temps / film : Math.min((temps % (film + V.ARRET_FIN_S)) / film, 1);
    return { scene, image: V.cameraFilm(scene, p) };
  };

  const boucle = (t: number): void => {
    if (detruit) return;
    image = requestAnimationFrame(boucle);
    if (!rendu || !donnees) return;
    const brut = dernier ? (t - dernier) / 1000 : 0;
    const dt = Math.min(brut, 0.1);
    dernier = t;
    if (!pause && !pilote) {
      temps += dt;
      reste -= dt;
      if (reste <= 0) aller(etape + 1);
    }
    // La résolution calculée suit la cadence des images réellement finies par la carte graphique : un téléphone garde
    // une image fluide, moins fine.  Très en dessous de la cadence visée, on réduit d'un coup (le coût est
    // proportionnel au nombre de pixels) ; sinon par petites touches.  Tant que l'image précédente n'est pas finie, on
    // n'en commande pas d'autre (le mouvement, lui, continue).
    const cible = 1 / IMAGES_PAR_S_VISEES;
    const libre = rendu.pret();
    if (libre && dernierDessin) duree += 0.3 * (Math.min((t - dernierDessin) / 1000, 2) - duree);
    if (libre) dernierDessin = t;
    if (libre && ++compte % 5 === 0) {
      if (duree > 2 * cible && echelle > ECHELLE_MIN) echelle = Math.max(echelle * Math.max(0.4, Math.sqrt(cible / duree)), ECHELLE_MIN);
      else if (compte % 20 === 0 && duree > 1.15 * cible && echelle > ECHELLE_MIN) echelle = Math.max(echelle * 0.88, ECHELLE_MIN);
      else if (compte % 10 === 0 && duree < 0.75 * cible && echelle < 1) echelle = Math.min(echelle * (duree < 0.6 * cible ? 1.25 : 1.08), 1);
    }
    const rapport = Math.min(window.devicePixelRatio || 1, 2) * echelle;
    const l = Math.max(160, Math.round(canevas.clientWidth * rapport));
    const hh = Math.max(90, Math.round(canevas.clientHeight * rapport));
    if (libre && (canevas.width !== l || canevas.height !== hh)) {
      canevas.width = l;
      canevas.height = hh;
    }
    let scene: V.Scene;
    let cam: number[];
    let moteurs: number[] | undefined;
    if (pilote && vol && depart) {
      // Vol piloté : le cœur d'Ergosphère avance le vaisseau du temps de bord écoulé, sous la poussée demandée.
      scene = depart.scene;
      try {
        if (!pause && sortVol === P.EN_VOL) {
          const m = manche_();
          const duree = dt * P.rythme(rythmeBase, vol.rayon(), scene);
          if (tenue && (m.versAstre || m.cote)) tenue = false;      // une poussée reprend la main
          if (tenue) {
            const reponse = vol.surPlace(duree);
            if (reponse === P.IMPOSSIBLE) {
              tenue = false;
              signaler('tn_pilote_sur_place_impossible');
            } else sortVol = reponse;
          } else sortVol = vol.avancer(duree, (pousseeG * P.G0) / scene.acceleration_ms2, m);
          if (sortVol !== P.EN_VOL) afficher();
        }
        // les invariants de courbure ne sont calculés qu'à l'instant où le panneau des équations les lit
        const lire = tiroir.open && t - majEquations > 250;
        cam = vol.image(lire);
        if (lire) moteurs = vol.moteurs();
        trace.ajouter(cam[0]!, cam[1]!, Math.hypot(cam[0]!, cam[1]!, cam[2]!));
      } catch (erreur) {
        indisponible(erreur);
        afficher();
        return;
      }
      if (t - majPilote > 100) {
        majPilote = t;
        dessinerTrajet(cam);
        if (t - majTexte > 250) {
          majTexte = t;
          afficherPilote();
        }
      }
    } else ({ scene, image: cam } = filmCourant(donnees));
    if (libre) rendu.dessiner(V.regarder(cam, lacet, tangage), scene, V.reglages(donnees, V.ETAPES[etape]!), canevas.width, canevas.height);
    // les valeurs des équations suivent le mouvement, quatre fois par seconde (lisible, et sans peser sur l'image)
    if (tiroir.open && t - majEquations > 250) {
      majEquations = t;
      equations.maj(scene, cam, moteurs);
    }
  };

  void (async () => {
    try {
      const [json, reponse, repFilms] = await Promise.all([import('../donnees/genere/trou_noir.json'), fetch('trou-noir/etoiles.bin'), fetch('trou-noir/films.bin')]);
      if (!reponse.ok || !repFilms.ok) throw new Error('données : ' + reponse.status + ' ' + repFilms.status);
      const films = new Float32Array(await repFilms.arrayBuffer());
      const etoiles = new Float32Array(await reponse.arrayBuffer());
      if (detruit) return;
      donnees = json.default as unknown as V.Donnees;
      V.rattacherFilms(donnees, films);
      rendu = creerRendu(canevas, donnees, etoiles);
    } catch (erreur) {
      console.error(erreur);
    }
    if (detruit) return;
    if (rendu) {
      etat.remove();
      canevas.dataset.pret = '1';
      image = requestAnimationFrame(boucle);
    } else {
      etat.className = 'tn-sans-webgl';
      etat.textContent = tr('tn_sans_webgl');
      canevas.remove();
      bPause.remove();
      bPiloter.remove();
      tiroir.remove();           // sans image, pas de film qui avance : les valeurs resteraient vides
    }
  })();

  return {
    el,
    titre: tr('tn_titre') + ' — Coupole Web',
    detruire() {
      detruit = true;
      cancelAnimationFrame(image);
      document.removeEventListener('keydown', surTouche);
      document.removeEventListener('keyup', surTouche);
      window.removeEventListener('blur', lacherTout);
      vol?.arreter();
      rendu?.liberer();
    },
  };
}
