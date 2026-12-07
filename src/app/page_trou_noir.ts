/**
 * Page « Autour d'un trou noir » (#/trou-noir) : visite guidée en neuf étapes, image calculée par WebGL 2.
 * Le nuanceur, les scènes et les étoiles viennent d'Ergosphère (outils/exporter_ergosphere.py) ; la logique est dans
 * src/relativite/visite.ts.  Propre à Coupole Web : l'appli de bureau n'a pas d'équivalent.
 */
import { tr } from '../i18n/i18n';
import { NUANCEUR } from '../relativite/genere/nuanceur';
import * as V from '../relativite/visite';
import { h, icone } from './dom';
import type { Page } from './page_apropos';
import { panneauEquations } from './panneau_equations';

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

  return {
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
    },
    liberer() {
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
  const equations = panneauEquations();
  const tiroir = h('details', { class: 'tn-equations' }, h('summary', { text: tr('tn_eq_ouvrir') }), h('p', { class: 'eq-intro', text: tr('tn_eq_intro') }), equations.el);
  const etat = h('p', { class: 'chargement', role: 'status', text: tr('web_chargement') });
  const el = h('div', { class: 'page page-trou-noir' },
    h('nav', { class: 'fil', 'aria-label': tr('web_retour') }, h('a', { href: '#/' }, icone('retour'), tr('web_nav_modules'))),
    h('h1', { text: tr('tn_titre') }), h('p', { class: 'chapo', text: tr('tn_intro') }),
    etat, canevas, h('p', { class: 'tn-source', text: tr('tn_geste') }), legende,
    h('div', { class: 'tn-commandes' }, bPrec, bPause, bSuiv, compteur),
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
  let echelle = 0.35;                  // part de la résolution de l'écran réellement calculée : on part bas, on affine
  let duree = 1 / IMAGES_PAR_S_VISEES;
  let compte = 0;
  let majEquations = 0;              // instant (ms) de la dernière mise à jour des valeurs du panneau

  const afficher = (): void => {
    const texte = tr(V.ETAPES[etape]!.cle);
    legende.textContent = texte;
    canevas.setAttribute('aria-label', tr('tn_image', { texte }));
    compteur.textContent = tr('tn_etape', { i: etape + 1, total: V.ETAPES.length });
    bPrec.disabled = etape === 0;
    bSuiv.disabled = etape === V.ETAPES.length - 1;
    bPause.textContent = tr(pause ? 'tn_reprendre' : 'tn_pause');
  };
  const aller = (n: number): void => {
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

  const boucle = (t: number): void => {
    if (detruit) return;
    image = requestAnimationFrame(boucle);
    if (!rendu || !donnees) return;
    const brut = dernier ? (t - dernier) / 1000 : 0;
    const dt = Math.min(brut, 0.1);
    dernier = t;
    if (!pause) {
      temps += dt;
      reste -= dt;
      if (reste <= 0) aller(etape + 1);
    }
    // La résolution calculée suit la cadence : un téléphone garde une image fluide, moins fine.  Très en dessous de
    // la cadence visée, on réduit d'un coup (le coût est proportionnel au nombre de pixels) ; sinon par petites touches.
    const cible = 1 / IMAGES_PAR_S_VISEES;
    if (brut > 0) duree += 0.3 * (Math.min(brut, 2) - duree);
    if (++compte % 5 === 0) {
      if (duree > 2 * cible && echelle > ECHELLE_MIN) echelle = Math.max(echelle * Math.max(0.4, Math.sqrt(cible / duree)), ECHELLE_MIN);
      else if (compte % 20 === 0 && duree > 1.15 * cible && echelle > ECHELLE_MIN) echelle = Math.max(echelle * 0.88, ECHELLE_MIN);
      else if (compte % 10 === 0 && duree < 0.75 * cible && echelle < 1) echelle = Math.min(echelle * (duree < 0.6 * cible ? 1.25 : 1.08), 1);
    }
    const rapport = Math.min(window.devicePixelRatio || 1, 2) * echelle;
    const l = Math.max(160, Math.round(canevas.clientWidth * rapport));
    const hh = Math.max(90, Math.round(canevas.clientHeight * rapport));
    if (canevas.width !== l || canevas.height !== hh) {
      canevas.width = l;
      canevas.height = hh;
    }
    const e = V.ETAPES[etape]!;
    const scene = donnees.scenes[e.scene]!;
    const film = V.DUREE_FILM_S[e.scene]!;
    // un film qui boucle tourne sans fin ; la chute s'arrête un instant sur sa dernière image, puis reprend
    const p = scene.boucle ? temps / film : Math.min((temps % (film + V.ARRET_FIN_S)) / film, 1);
    const cam = V.cameraFilm(scene, p);
    rendu.dessiner(V.regarder(cam, lacet, tangage), scene, V.reglages(donnees, e), l, hh);
    // les valeurs des équations suivent le film, quatre fois par seconde (lisible, et sans peser sur l'image)
    if (tiroir.open && t - majEquations > 250) {
      majEquations = t;
      equations.maj(scene, cam);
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
      tiroir.remove();           // sans image, pas de film qui avance : les valeurs resteraient vides
    }
  })();

  return {
    el,
    titre: tr('tn_titre') + ' — Coupole Web',
    detruire() {
      detruit = true;
      cancelAnimationFrame(image);
      rendu?.liberer();
    },
  };
}
