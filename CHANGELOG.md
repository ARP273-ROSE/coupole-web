# Journal des modifications — Changelog

*Français, puis [English](#english).*

## Non publié

- **Autour d’un trou noir : on apprend à piloter.** *École de pilotage* en huit leçons (ne rien faire, freiner pour
  descendre, arrondir l’orbite, monter, rester sur place, dernière orbite stable, s’échapper, franchir l’horizon) :
  un but vérifié sur le vol, le geste à faire, et « pourquoi ça marche ». Les flèches ← → ne poussent plus « de côté »
  mais **freinent** et **accélèrent** dans le sens du mouvement, quel que soit le sens de l’orbite.
- **Trajectoire prévue** : la chute libre à venir est tracée en tirets sur la vue de dessus, avec son verdict (orbite
  entre deux rayons, horizon ou surface dans tant de temps de bord, fuite). Repères « cap » et « arrière » sur l’image.
- **L’équation du mouvement radial, vérifiée en direct** : potentiel effectif V(r) dessiné avec le niveau d’énergie E
  et les points de rebroussement ; la formule du cours (Schwarzschild) ou de Carter (Kerr, avec L_z et Q) est évaluée et
  comparée au (dr/dτ)² de la trajectoire intégrée.
- **Voie lactée** déformée par le trou noir (carte NASA sans étoiles, décalée comme un corps noir), en plus des étoiles.
- Formules : les parenthèses s’étirent autour des fractions, comme `\left( \right)` en LaTeX.

## 0.15.0 — 2026-12-09 — Planificateur de nuit des météores, aberrations optiques (127 animations), optique de Fourier à bricoler

- **Les aberrations optiques (Seidel)** (Télescopes), 127 animations, jumelle de la nouvelle animation `aberrations`
  de Coupole (mêmes valeurs ; cours « Ondes et instruments », séance 6, transparents II.38-II.45) : sphérique, coma,
  astigmatisme, courbure de champ et distorsion (W₀₄₀ ρ⁴ … W₃₁₁ H³ ρ cos θ) en λ, avec leurs lois en ouverture et en
  champ ; image d'un point (front d'onde, tache de diffraction par FFT, rayons), rapport de Strehl selon la
  défocalisation et meilleur foyer ; grille vue à travers l'instrument, surfaces focales ; ce que corrigent le
  Cassegrain, le Ritchey-Chrétien et l'anastigmat à trois miroirs du JWST.
- **Pluies de météores : le planificateur d'une nuit d'observation**, jumeau de Coupole (`td_relief.ts`,
  `td_meteores.ts`). Relief de l'horizon du lieu : le radiant ne compte qu'au-dessus de lui, la Lune se lève et se
  couche derrière lui ; profil lu en quelques secondes (environ 2 s) dans les « Terrain Tiles » publiques d'AWS
  (Mapzen/Tilezen, format Terrarium, une dizaine de tuiles quatre à la fois, décodage vérifié à l'octet près dans
  Chromium, WebKit et Firefox), repli sur le MNT Copernicus 90 m d'Open-Meteo (environ 2 min), source affichée,
  annulable, gardé dans le navigateur et resservi hors ligne, ou hauteurs saisies à la main. À Chamonix, les tuiles
  s'écartent de 0,5° en moyenne de l'horizon d'Open-Meteo, 2,6° au plus. Crépuscules civil, nautique et
  astronomique ; « Où regarder » bloc par bloc (champ fixe en α, δ et en az/h, à 30-40° du radiant, sans viser les
  lueurs données) ; tableau heure par heure (champs de magnitude limite de l'IMO) en CSV et en page imprimable ;
  magnitude limite par comptage d'étoiles (tables de l'IMO) ; onglet « Séance IMO » (repères gardés sur l'appareil,
  intervalles, ZHR, CSV pour le formulaire) ; lieux gardés. Dates de la nuit et de la campagne au calendrier (un clic
  dans le champ l'ouvre). Sur téléphone, les grands tableaux défilent dans leur cadre. Attribution des Terrain Tiles
  dans `NOTICE` ; `elevation-tiles-prod.s3.amazonaws.com` ajouté à la politique de sécurité (connect-src).
- **Synthèse d'ouverture : troisième montage « bricoler »**, jumeau de Coupole (`src/calc/bricolage.ts`) : on dessine
  au doigt ou à la souris dans l'image ou dans le module de sa transformée de Fourier, l'autre panneau se refait en
  direct (symétrie hermitienne gardée : l'image reste réelle) ; phase ; formes toutes faites (fente, double fente,
  réseau, disque, anneau, hexagones du JWST, sinusoïde…) ; image PNG ou JPEG chargée (elle reste sur l'appareil) ;
  échange module/phase avec une image B. Idée du site « 2D FFT » de monman53, cité en cours. Au doigt, la page ne
  défile pas pendant le dessin ; moins de 100 ms par opération.
- **Autour d’un trou noir, vol piloté : on comprend où l’on va.** Vue de dessus de la trajectoire à côté des
  commandes (horizon, orbite de la lumière, dernière orbite stable, ergosphère, échelle) ; deux horloges, à bord et
  au loin, avec leur rapport ; énergie E : orbite liée ou trajectoire de fuite ; propulsion dépensée. Poussée de
  départ dix fois plus douce. Deux aides : **Se mettre en orbite ici** et **Rester sur place** (impossible sous
  l’horizon ou dans l’ergosphère). Les textes de la page ne sont plus chargés sur l’accueil (première page 134 Ko).
- **Autour d’un trou noir sur une machine lente** : la page attend que la carte graphique ait fini une image avant
  d’en commander une autre et règle la finesse sur les images réellement finies (sans carte graphique, le navigateur
  se figeait).
- Essais : `tests/unit/td_relief_tuiles.test.ts` (géométrie, décodage, relief plan exact, repli, annulation, parité
  avec Coupole sur une tuile synthétique : `tests/references/relief_tuiles_parite.json`),
  `tests/unit/td_meteores_planif.test.ts` (références SageMath et Skyfield), `tests/unit/bricolage.test.ts` ;
  `tests/e2e/td.spec.ts` (parcours complet du planificateur, hors ligne compris) et `tests/e2e/bricoler.spec.ts`
  (dessin au doigt, page sans débordement sur téléphone) ; titres de panneaux à compteur tolérés sur téléphone.

## 0.14.0 — 2026-12-09 — Dix animations des cours d’optique et d’instruments (126 animations), Gaia DR4

- **Télescopes X : l'incidence rasante** (Télescopes) et **Simulation numérique : pas de temps et stabilité**
  (Renaissance), 126 animations, jumelles des nouvelles animations `xraymirrors` et `numericalsim` de Coupole (mêmes
  valeurs ; cours « Ondes et instruments », séance 7). Rayons X : indice de l'or et de l'iridium (facteurs de Henke,
  CXRO), réflectivité de Fresnel, angle critique θc ≈ √(2δ) ; optique de Wolter de XMM-Newton et de Chandra, surface
  efficace selon l'énergie face aux valeurs publiées ; masque codé d'IBIS. Simulation : Euler, Euler symplectique,
  saute-mouton et RK4 sur une orbite ou un oscillateur (dérive de l'énergie, erreur selon le pas, stabilité) ;
  advection sur une grille et condition de Courant ; coût en N⁴.
- **Microlentille gravitationnelle** (Planètes extrasolaires) et **Ondes gravitationnelles : le chirp** (Évolution
  stellaire, Étoiles doubles), 124 animations, jumelles des nouvelles animations `microlensing` et `gwchirp` de
  Coupole (mêmes valeurs ; cours « Ondes et instruments », séance 7). Lentille ponctuelle : deux images, anneau
  d'Einstein, courbe de Paczyński selon u₀ et tE, θE selon les distances ; planète compagne (lentille double de Witt et
  Mao, source de taille finie), préréglage OGLE-2005-BLG-390 (Beaulieu et al. 2006). Chirp : masse de chirp, f(t) à
  l'ordre quadrupolaire, temps restant, forme de l'onde, GW150914 et GW170817 face à la bande de LIGO et Virgo, orbite
  à l'échelle.
- Tests : `tests/unit/microlentille.test.ts` et `chirp.test.ts` (noyaux identiques à ceux de Coupole et à SageMath,
  durées), `outils/references_microlentille.py` → `tests/references/{microlentille,chirp}_reference.json` +
  `*_sage.json`. Fiches liées (chasse aux planètes, matière noire, pulsars, Schwarzschild) ; modules complétés.
- **Lentilles, chromatisme et rapport f/D** et **Spectrographe et résolution spectrale** (Télescopes, 122
  animations), jumelles des nouvelles animations `lenses` et `spectrograph` de Coupole (mêmes valeurs au caractère
  près ; cours « Ondes et instruments », transparents II.37-II.69). Lentille simple N-BK7 ou F2 (Sellmeier, SCHOTT)
  ou doublet achromatique, foyers raie par raie, spectre secondaire ; échantillonnage 206 265 p/f face au seeing et à
  λ/D, objet étendu en (D/f)², étoile en D². Spectrographe à réseau aux angles vrais, R = m N et limite de la fente,
  profil fente ⊗ sinc², deux raies proches résolues ou non (sodium, mercure, Hα et [N II], [O II], NIST), R selon la
  fente, intégrale de champ.
- Tests : `tests/unit/lentilles.test.ts` et `spectrographe.test.ts` (noyaux identiques à ceux de Coupole et à
  SageMath, durées), `outils/references_lentilles.py` → `tests/references/{lentilles,spectrographe}_reference.json` +
  `*_sage.json`. Fiches `telescopes_aberration_chromatic`, `telescopes_light_gathering_power` et `light_slide2` liées ;
  module « Télescopes » complété.
- **Optique adaptative et étoile laser** (Télescopes, 120 animations), jumelle de la nouvelle animation
  `adaptiveoptics` de Coupole (mêmes valeurs au caractère près ; cours « Ondes et instruments », transparents
  III.20-III.36). Écran de Kolmogorov de `seeing`, analyseur de Shack-Hartmann, miroir déformable à n × n actionneurs,
  front d'onde corrigé ; image sans et avec optique adaptative (Strehl) selon les actionneurs, la fréquence de la
  boucle et λ ; bilan classique (fitting, retard, anisoplanétisme, Maréchal) comparé à la simulation ; étoile laser
  sodium : effet de cône et tip-tilt.
- Tests : `tests/unit/optique_adaptative.test.ts` (noyau identique à celui de Coupole et à SageMath, durées),
  `outils/references_optique_adaptative.py` → `tests/references/optique_adaptative_reference.json` +
  `optique_adaptative_sage.json`. La fiche `telescopes_resolution` et le module « Télescopes » listent l'animation
  (le module oubliait aussi `telescopefoci`).
- **Foyers et trains de miroirs** (Télescopes, 119 animations), jumelle de la nouvelle animation `telescopefoci` de
  Coupole (mêmes valeurs au caractère près ; cours « Ondes et instruments », thèmes II.36-II.43). Un télescope du VLT
  à l'échelle et ses foyers primaire, Cassegrain, Nasmyth et coudé (VLT Reports 58 et 61), focales recalculées
  comparées à celles de l'ESO, transmission Rⁿ selon le nombre de miroirs et le revêtement ; Newton, Cassegrain et
  Ritchey-Chrétien comparés par tracé exact de rayons (éventail, meilleur plan, coma) ; rotation de champ d'une
  monture alt-azimutale aux foyers Cassegrain, Nasmyth et coudé (VLT Report 63).
- Tests : `tests/unit/foyers.test.ts` (noyau identique à celui de Coupole et à SageMath, durées),
  `outils/references_foyers.py` → `tests/references/foyers_reference.json` + `foyers_sage.json`.
- **Seeing contre diffraction** (Télescopes, 118 animations), jumelle de la nouvelle animation `seeing` de Coupole
  (mêmes valeurs au caractère près ; cours « Ondes et instruments », transparents II.43-II.49). Un écran de phase de
  Kolmogorov (FFT de 512 × 512 écrite ici et 5 × 8 sous-harmoniques, méthode de McGlamery 1976 et Lane et al. 1992)
  passe devant le télescope, poussé par le vent : pose courte (tache d'Airy qui danse si D < r₀, tavelures si
  D > r₀), pose longue qui les accumule, profils simulé et théorique et tache d'Airy ; λ/D contre λ/r₀, seeing
  0,98 λ/r₀, Strehl instantané, nombre de tavelures, temps de cohérence.
- Tests : `tests/unit/seeing.test.ts` (références du bureau `seeing_reference.json`, produites par
  `outils/references_seeing.py`, et SageMath `seeing_sage.json` : constante du spectre, fonction de structure de
  l'écran contre 6,88 (r/r₀)^(5/3), 0,976 λ/r₀, limite d'Airy ; mesure de durée).

- **Les miroirs du JWST** (Télescopes, 117 animations), jumelle de la nouvelle animation `jwstmirrors` de Coupole
  (mêmes valeurs au caractère près ; cours « Ondes et instruments », transparents III.9-III.10). Trajet de la lumière
  à l'échelle (primaire segmenté → secondaire → tertiaire → miroir de pointage fin → instruments, prescription de
  McElwain et al. 2023), un clic sur un miroir donne son rôle. Pupille à bricoler : 18 segments à retirer
  (double-clic) ou à dérégler en piston et tip-tilt, erreurs au hasard, secondaire et bras à retirer, décaler,
  tourner ; tache image par FFT élaguée 512 × 512 écrite ici (6 ms), aigrettes, rapport de Strehl, Maréchal,
  comparaison avec la même pupille en phase, un disque de même surface ou Hubble.
- Tests : `tests/unit/jwst.test.ts` (références du bureau `jwst_reference.json`, produites par
  `outils/references_jwst.py`, et SageMath `jwst_sage.json` : Airy, anneau, figure exacte des 18 hexagones, Strehl en
  piston, chaîne paraxiale, largeur des bras).

- **Autour d'un trou noir : prenez les commandes.** À toute étape de la visite, le bouton « Prendre les commandes »
  vous rend le vaisseau là où il se trouve : les flèches du clavier, ou quatre boutons à tenir enfoncés sur
  téléphone, poussent vers l'astre, à l'opposé ou de côté ; sans poussée le vaisseau est en chute libre. Poussée et
  rythme du temps réglables, « Recommencer », retour à la visite. Le panneau des équations suit : la colonne des
  moteurs réagit à chaque poussée. Le mouvement est calculé par le cœur d'Ergosphère lui-même, compilé en
  WebAssembly (61 Ko, chargé à la première prise des commandes, disponible hors ligne).
  Sécurité : le module n'est exécuté que si son empreinte SHA-256 est celle inscrite à la construction, il n'importe
  rien de la page et n'échange avec elle que des nombres bornés ; la politique de sécurité du contenu gagne
  `'wasm-unsafe-eval'` (compilation WebAssembly seulement : toujours ni `eval`, ni script en ligne).
- **Autour d'un trou noir : les équations, en direct.** Sous l'image, un panneau à ouvrir montre cinq cartes
  (métrique g_μν, quadrivitesse, équation géodésique, grandeurs conservées, courbure et équation d'Einstein) : la
  formule, ses valeurs à l'endroit où se trouve le vaisseau, ce qu'elle signifie, deux niveaux pour aller plus loin
  et la séance du cours de relativité générale où elle est établie. Les nombres suivent le film ; les termes qui
  demandent de dériver la métrique (Γ, Kretschmann, Ricci) sont calculés par le cœur d'Ergosphère et exportés image
  par image.
  Les formules sont composées comme dans un livre (fractions empilées, indices et exposants superposés).
- **Gaia DR4** (publiée par l'ESA le 2 décembre 2026) dans les étoiles réelles d'Orion en 3D et des fiches au survol
  (requêtes du 7 décembre 2026, réponses brutes gardées dans `outils/gaia_dr4/brut/` de Coupole). Parallaxe corrigée du
  biais publié avec DR4 (`parallax − tentative_parallax_bias`, Lindegren et al. 2026), pour les seules solutions
  principales (RUWE < 1,4, astrométrie non marquée peu fiable) ; correspondance des sources DR3 → DR4 de l'archive.
  23 des 60 étoiles du jeu d'Orion passent en Gaia DR4, dont 17 qui étaient en Hipparcos 2007 (Tabit : 8,03 pc au
  lieu de 8,07 ; Meissa : 357 pc au lieu de 337) ; 117 fiches des animations aussi (Merak : 24,2 pc au lieu de 25,9) ;
  rayons et luminosités FLAME de DR4.
- **Trapèze** : 388 ± 5 pc (VLBA) reste la distance affichée ; la fiche montre en comparaison la moyenne Gaia DR4 de
  θ¹ Ori A, C et D, 399,7 ± 2,7 pc (au lieu de la moyenne Gaia DR3, 402 ± 4 pc) ; θ¹ Ori B, dont la solution DR4 n'a
  pas de biais publié, est écartée. Vérifié par SageMath.
- Écarts DR3 → DR4 calculés par SageMath (dépôt Coupole, `outils/gaia_dr4/comparaison_dr3_dr4.txt`) : 171 sources appariées, incertitude de parallaxe divisée par 2,8 en
  médiane, 25 écarts de parallaxe supérieurs à 3σ, surtout des binaires (Wolf 424 A et B, 70 Oph A) et des étoiles
  dont la source DR4 appariée n'est plus la même (ρ Ori, θ² Ori A).
- Crédit : Gaia Collaboration 2016 (la mission) et Gaia Collaboration 2026, « Gaia Data Release 4: content and
  properties » ; phrase de l'ESA et du DPAC dans `NOTICE`.
- Mêmes données que Coupole (bureau).
- **Parallaxe de Proxima du Centaure** (animation « parallaxe ») : Gaia DR4 corrigée du biais publié, 768,0851 mas
  (1,301939 pc), au lieu de Gaia DR3 (768,0665 mas) ; requête et calcul SageMath dans `outils/gaia_dr4/` de Coupole.
  Les valeurs affichées (trois chiffres : 0,768″, 1,30 pc, 4,25 al) ne changent pas.
- **Fiche « Parallaxe et distance »** : Gaia DR4 publiée le 2 décembre 2026 (66 mois, environ 2,8 milliards de
  sources, données d'époque) au lieu de « annoncée » ; référence « Gaia Data Release 4. Content and Properties »
  (Gaia Collaboration, Brown et al., arXiv:2612.06191, acceptée dans A&A).

## 0.13.0 — 2026-12-06 — Autour d’un trou noir : ça bouge

- Le vaisseau se déplace vraiment dans chaque scène : orbites, **chute dans Sagittarius A\*** à travers l’horizon
  jusqu’au centre (nouvelle étape), tour du disque de Cygnus X-1 vu de plus ou moins haut. Le mouvement de chaque
  scène est un film de 480 images clés calculées par le cœur d’Ergosphère (géodésique intégrée, ou observateurs
  immobiles).
- **Tourner le regard** : glisser le doigt ou la souris sur l’image ; toucher deux fois pour recentrer.
- La page quitte les Calculateurs de TD : elle s’ouvre depuis une carte de l’accueil.

## 0.12.1 — 2026-12-06

- Autour d’un trou noir : l’image démarre à résolution réduite puis s’affine, au lieu de démarrer fine et de saccader
  sur un appareil lent.

## 0.12.0 — 2026-12-06 — Autour d’un trou noir

- **Autour d’un trou noir** (`#/trou-noir`, carte dans les Calculateurs de TD) : visite guidée en neuf étapes
  commentées, sans rien piloter — ombre de Sagittarius A*, mirage gravitationnel des étoiles, disque d’accrétion de
  Cygnus X-1 (à sa température calculée, puis montré à 9 000 K, puis retiré), étoile à neutrons. Chaque image est
  calculée à l’instant par WebGL 2 : un rayon de lumière par pixel, remonté dans la métrique de Kerr. Le nuanceur,
  les scènes (repère du vaisseau, profil de température de Novikov-Thorne) et les étoiles (Bright Star Catalogue)
  sont repris d’Ergosphère par `outils/exporter_ergosphere.py`. La résolution calculée suit la cadence de l’appareil ;
  sans WebGL 2, les textes restent lisibles. Propre à Coupole Web : pas d’équivalent dans l’appli de bureau.

## 0.11.0 — 2026-12-02 — Pluies de météores, synthèse d’ouverture, météo des créneaux

Jumeau du calculateur de Coupole 0.13.0 (mêmes données, mêmes nuits ; références communes
`tests/references/td_meteores_reference.json` et `td_meteores_sage.json`) :

- **Pluies de météores** (Calculateurs de TD, `#/td/meteores`), pour le TP « Observation des météores » du cours 3.2
  d'astrodynamique. **Calendrier** : les 39 pluies de la liste de travail de l'IMO (calendrier 2027, J. Rendtel éd.),
  dates recalculées pour l'année choisie depuis la longitude solaire du maximum, radiant qui suit la dérive du
  tableau 6, hauteur de culmination au lieu choisi, Lune au maximum. **Une nuit** : hauteur du Soleil, de la Lune et
  de chaque radiant heure par heure, taux attendu n = ZHR · F · sin h / r^(6,5 − LM) avec le profil d'activité de
  Jenniskens (1994), temps utile selon la fiche IMO (Soleil sous −12°, radiant à 20° au moins, Lune couchée ou à moins
  de 5 jours de la nouvelle lune), champ à viser (60° de haut, 30° du radiant, à l'opposé de la Lune). **Campagne** :
  les meilleures nuits jusqu'au 31 août (date du rapport), agenda .ics et CSV. **Réduction** : ZHR = N · r^(6,5 − LM) /
  (F · t_eff · sin h) avec la hauteur du radiant calculée, incertitude ZHR/√N, indice de population r tiré des
  magnitudes notées.
- Vérifié par SageMath (`outils/verif_meteores/meteores_verif_sage.py` de Coupole) : exemple du cours (N ≈ 10 et 23), tableau 1 de la fiche IMO, longitude solaire
  contre les instants de maximum publiés par l'IMO (à 0,02° près), hauteur du radiant, profils. Le calendrier IMO 2027
  donne pour les η-Aquarides « 6 mai, 09 h UT », l'heure de 2026 : λ = 45,5° tombe vers 15 h en 2027.
- **Météo des créneaux** (Planificateur de parallaxe), jumelle de Coupole 0.13.0 (mêmes seuils, mêmes résultats sur
  des réponses réelles enregistrées : `tests/references/td_meteo_reference.json`) : pour chaque créneau et chaque lieu,
  à l'heure du créneau, nuages total, bas, moyens et hauts, probabilité de précipitation, humidité et point de rosée
  (buée), vent ; pastille par lieu et, pour le créneau, la pire des deux. Prévision Open-Meteo (« best_match ») de J0
  à J2, « tendance » de J3 à J7, puis probabilité de ciel dégagé d'après les 51 scénarios de l'ensemble ECMWF IFS
  (≈ 15 jours), puis une **statistique** de dix ans de réanalyse ERA5 (pas une prévision). Colonne « Météo », détail,
  colonnes CSV, ligne datée dans l'agenda. Requêtes directes depuis le navigateur (Open-Meteo autorise CORS ;
  politique de sécurité : `ensemble-api` et `archive-api.open-meteo.com` ajoutés), trois au plus par lieu, gardées
  une heure (trente jours pour la statistique) ; sans réseau, « météo indisponible » et les créneaux restent.
  Données Open-Meteo.com (CC BY 4.0).
- **Pluies de météores** : l'onglet « Une nuit » montre aussi la météo du lieu à chaque heure de la nuit noire.
- **Choisir un lieu** : la carte se zoome et se dézoome au pincement à deux doigts (téléphone, tablette), autour du
  milieu des doigts ; auparavant seuls les boutons + et − et la molette marchaient.
- **Molette** : zoom autour du point visé par la souris ; sur un pavé tactile, petits défilements cumulés (un niveau
  par cran) au lieu de sauter plusieurs niveaux d'un geste ; pincement du pavé tactile pris en compte.

### Synthèse d'ouverture (116 animations)

- **Synthèse d'ouverture (interférométrie radio)** (Télescopes), jumelle de la 116ᵉ animation de Coupole 0.13.0
  (mêmes valeurs au caractère près), d'après les simulateurs de synthèse d'ouverture montrés en cours de
  radioastronomie (dont APSYNSIM, I. Martí-Vidal, GPL v3 ; code propre, FFT écrite ici). Six panneaux : le réseau
  (antennes à glisser, double-clic pour en ajouter ou en retirer), le plan (u, v) en kλ (lancez la lecture : la Terre
  tourne et chaque point s'étire en arc d'ellipse), le dirty beam, le ciel (modèles synthétiques : point, couple,
  disque, gaussienne, radiogalaxie façon Cygnus A, nébuleuse), la dirty image et l'image restaurée par CLEAN ;
  réseaux à 2 et 3 antennes (ceux du cours), ligne, anneau, hasard, Y façon VLA (D, C, B, A) ; pondérations
  naturelle, uniforme et robuste ; lobe primaire. Second montage : **l'optique de Fourier** (garder le centre ou
  l'extérieur du plan, franges d'un point cliqué).
- **Fiche « La synthèse d'ouverture »** (module Télescopes) : texte de cours à trois niveaux, nombres vérifiés par
  SageMath.
- Tests : `tests/unit/synthese.test.ts` (références du bureau `synthese_reference.json`, produites par
  `outils/references_synthese.py`, et SageMath `synthese_sage.json`).
- **Correctif** : la provenance affichée sous le titre des 18 animations propres à Coupole tirées des
  cours (diffraction, Hohmann, interférométrie…) était une clé brute (`anim_…_adapte`) ; textes réexportés de Coupole, test `tests/unit/provenance.test.ts`.

## 0.10.0 — 2026-11-25 — Planificateur de parallaxe

Jumeau du planificateur de Coupole 0.12.0 (mêmes créneaux, mêmes notes ; références communes
`tests/references/td_planif_reference.json`, contrôlées par skyfield) :

- **Planificateur de parallaxe** (Calculateurs de TD, `#/td/planif`) : pour deux lieux, les passages de l'ISS et les
  soirées de Lune visibles des deux à la fois, classés ; erreur de la formule du sujet, précision d'horloge,
  magnitude de l'ISS, étoiles voisines, étoile de repère et Δφ pour la Lune ; ciel des deux lieux ; export CSV et
  agenda .ics. Étoiles : Yale Bright Star Catalogue (V ≤ 5,5), précessées à la date.
- **Choisir un lieu sur une carte ou par son adresse** (Parallaxe et Planificateur) : carte OpenStreetMap cliquable
  (glisser, molette, boutons), adresse cherchée par Nominatim, altitude du terrain par Open-Meteo ; rien n'est envoyé
  avant un clic ; politique de sécurité : tuiles OSM, nominatim.openstreetmap.org et api.open-meteo.com permis.
- **Tendance sur 90 jours** (ISS) : heures à ± une marge tirée de la dérive mesurée des TLE (≈ 3,8 s par jour d'âge),
  classement par date ; les soirs de passage restent justes des semaines.
- TLE de l'ISS : ARISS quand CelesTrak ne répond pas (aussi pour « Parallaxe (TP du cours) ») ; politique de
  sécurité : `connect-src` ouvre `live.ariss.org`.

### Animations de cours (115 animations)

Dix animations propres à Coupole, jumelles de celles de Coupole 0.12.0 (mêmes valeurs au caractère près, calculs
vérifiés par SageMath) :

- **Le diagramme a–e** (Petits corps) : géocroiseurs Atira, Aten, Apollo, Amor, lacunes de Kirkwood, 27 petits corps
  réels (SBDB), clic dans le diagramme, orbite vue de dessus, paramètre de Tisserand.
- **L'assistance gravitationnelle** (Renaissance) : hyperbole du survol, v = V + v∞, gain selon le côté du passage,
  orbites autour du Soleil avant et après.
- **Le cratère d'impact** (Petits corps) : lois d'échelle de Collins, Melosh et Marcus (2005), coupe animée ; 1,5 km à
  20 km·s⁻¹ → 22,4 km.
- **Rotation synchrone et libration** (Cycles de la Lune) : la Lune vue de la Terre, l = ν − M, b, part de la surface
  vue (58 %).
- **La précession des équinoxes** (Coordonnées et mouvements) : pôle en 25 772 ans, Thuban, Polaris, Véga ; point
  vernal dans le zodiaque (Verseau en 2598).
- **Résonances et chaos** (Renaissance) : Hilda, troyen, Kirkwood ; deux jumeaux qui divergent (chaos).
- **La limite de Roche** (Renaissance) : satellite disloqué en anneau sous 2,44 R ∛(ρₚ/ρₛ).
- **Précession séculaire d'une orbite** (Petits corps) : théorie de Laplace-Lagrange, nœuds d'un géocroiseur qui
  passent sur l'orbite terrestre quatre fois par tour de ω, distance minimale entre les orbites (MOID) ; Apollo, Icare,
  Phaéton, Adonis, Toutatis.
- **Phénomènes mutuels des satellites galiléens** (Système solaire) : occultations et éclipses (ombre et pénombre),
  système vu du nord, courbe de lumière de la paire, latitude B limite.
- **Traînées de météoroïdes** (Petits corps) : grains lâchés à chaque passage d'une comète, étirés le long de
  l'orbite ; diagramme (Δt, Δr) au nœud, activité année par année (Léonides, Perséides, comète fictive).
- **Points de Lagrange : orbites de halo** autour de L1 et L2 en trois dimensions (Richardson, 3ᵉ ordre), vues du
  grand astre ; le corps lâché dessus la suit un tour puis s'en écarte (instabilité).
- **Interférences : anneaux de Newton** (second montage) : anneaux sombres à √(kλR/n), réflexion ou transmission,
  indice de la lame, lumière blanche.

## 0.9.0 — 2026-11-25 — Quatre animations de cours de plus

Quatre animations propres à Coupole (105 en tout), jumelles de Coupole 0.11.0 (mêmes valeurs au caractère près,
calculs vérifiés par SageMath) :

- **Interférences et interférométrie** (Télescopes) : franges λ / B dans la tache d'Airy d'une ouverture, visibilité
  d'une étoile, d'un disque (premier zéro à 1,22 λ / θ) et d'un couple ; des fentes d'Young au VLTI et à CHARA.
- **Occultation d'une étoile par un astéroïde** (Petits corps) : l'ombre balaie les observateurs, courbes de lumière,
  cordes et ellipse ajustée ; vitesse de l'ombre, échelle de Fresnel, étoile géante cachée en partie.
- **Le mécanisme de Kozai-Lidov** (Renaissance) : échange e–i à C = √(1 − e²) cos i constant, inclinaison critique
  39,23°, eₘₐₓ = √(1 − 5/3 cos² i₀) ; orbite en 3D, e(t), i(t), portrait de phase.
- **Les points de Lagrange** (Renaissance) : repère tournant, L1 à L5, zones interdites, têtards et fers à cheval,
  rayon de Hill ; Soleil-Terre, Terre-Lune, Soleil-Jupiter, Pluton-Charon.
- Modules et recherche régénérés ; comptes 105.

## 0.8.0 — 2026-11-25 — Quatre animations de cours

Quatre animations propres à Coupole (101 en tout), jumelles de Coupole 0.10.0 (mêmes valeurs au caractère près,
calculs vérifiés par SageMath) :

- **Diffraction et pouvoir de résolution** (Télescopes) : image simulée de deux étoiles, coupe d'intensité, tache
  d'Airy (1,22 λ / D), critère de Rayleigh, obstruction centrale, écart d'éclat, turbulence ; de l'œil à l'ELT.
- **Les éléments d'une orbite** (Renaissance) : a, e, i, Ω, ω et le temps en 3D, trace au sol, orbite dans son
  plan ; station spatiale, héliosynchrone, GPS, Molniya, géostationnaire.
- **Le transfert de Hohmann** (Renaissance) : Δv, durée, angle de phase, fenêtres de tir ; de l'orbite basse à
  Jupiter.
- **Étoiles filantes et radiant** (Petits corps) : ciel vu de dessous, traînées prolongées jusqu'au radiant, taux
  horaire au fil de la nuit (calendrier IMO).

## 0.7.1 — 2026-11-12

- **Canon de Newton, trajectoire prévue** : une ellipse qui sort du cadre (par exemple 10,06 km·s⁻¹ au ras du sol)
  gardait l'aller mais perdait le retour ; le cadrage montre maintenant l'ellipse entière, refermée sur le canon (au-delà
  de 30 fois le rayon du tir, tout près de v₂, la partie lointaine est coupée et le retour reste tracé).

## 0.7.0 — 2026-11-11 — Le canon de Newton

- **Aimant v₁ / v₂** : posé près d'un repère (glissière ou flèche), le curseur de vitesse prend la valeur exacte de
  v₁ ou v₂. Avant, il tombait un peu en dessous : le boulet s'écrasait au ras du sol ou finissait par revenir.
- Idée reprise du simulateur de Science Étonnante (cité dans NOTICE), refaite sans rien en copier.

- **Le canon de Newton** (97ᵉ animation, thème et module « Renaissance ») : l'expérience de pensée de Newton. Un canon
  au sommet d'une montagne tire de plus en plus vite : le boulet retombe de plus en plus loin, fait le tour de l'astre,
  puis s'échappe. Terre, Lune, Mars, Cérès ou l'astéroïde Dimorphos (où quelques centimètres par seconde suffisent).
  - **En un geste** : gros bouton « Feu ! » (et touche Espace), pause, « Recommencer », temps ×1 à ×1 000 ; on tire le
    bout de la flèche verte pour régler à la fois l'angle et la vitesse (aimantée à l'horizontale), curseurs et champs
    synchronisés, flèches du clavier.
  - **Repères** : vitesses de satellisation v₁ = √(GM/r) et de libération v₂ = √(2GM/r) à l'altitude du canon,
    marquées sous le curseur de vitesse et en cercles autour du canon ; trajectoire prévue en pointillés pendant le
    réglage ; type de trajectoire, excentricité, périapside et apoapside, période (3ᵉ loi de Kepler), énergie.
  - **Cadrage automatique** qui suit le boulet (molette pour zoomer, glisser pour déplacer la vue zoomée,
    « Recadrer » ou double-clic pour revenir) ; tirs précédents gardés en couleurs, avec leur légende.
  - **Préréglages en un clic** (tombe au pied, tour au ras du sol, orbite de l'ISS, ellipse, juste libéré, hyperbole,
    rentrée atmosphérique) et **défis** vérifiés automatiquement (orbite circulaire, libération au plus juste,
    orbite au-dessus de l'air, antipodes, satellite de Dimorphos).
  - **Atmosphère réelle** en option (Terre : modèle exponentiel par tranches de 0 à 1 000 km, CIRA-72 ; Mars) : boulet,
    capsule ou satellite freinés ; une orbite basse se dégrade jusqu'à la rentrée.
  - Calcul par le moteur de « Gravité et orbites » (Yoshida d'ordre 4) ; constantes UAI 2015, DE440, Dawn (Cérès),
    DART (Dimorphos) ; valeurs vérifiées sous SageMath ; mêmes valeurs que Coupole Web au caractère près.
- **Fiche « Le canon de Newton »** (définition, formules et ordres de grandeur, piège, « pour aller plus loin ») et
  **5 questions** nouvelles dans le module Renaissance (G24 à G28), écrites pour Coupole.
- Animations : un curseur peut porter des repères (v₁, v₂) ; une animation peut répondre au clavier et gérer son
  propre zoom (molette, deux doigts) ; un geste principal (« Feu ! ») a son gros bouton dans la barre de lecture.

## 0.6.4 — 2026-11-06

- **Calculateurs de TD, Parallaxe, schéma de la Lune** : à ×1, le schéma montre tout l'exercice, la Terre et la Lune
  à la même échelle, avec les deux visées qui se rejoignent sur la Lune ; le curseur de zoom resserre jusqu'à la base
  (h₁, h₂, R, horizons). Avant, pour la Lune, le cadre ne contenait que la base et le zoom ne changeait rien.

### Déjà en ligne avant la 0.6.4

- **Mise à jour en un seul clic** : une seule annonce « nouvelle version » à la fois, remplacée si une version plus
  récente arrive entre-temps ; le bouton installe la toute dernière version publiée (avant, l'ancienne annonce
  restait et activait une version déjà remplacée : il fallait recliquer).
- **iOS 27** : plus de flou en haut de l'application installée (la page ne passe plus sous la barre d'état).
- **Barre de navigation dans un ordre logique** : Modules, Animations (l'ancien « Catalogue »), Bibliothèque,
  Calculateurs de TD, Favoris, Progression, À propos. La Bibliothèque perd son onglet « Animations », qui répétait la
  page Animations ; l'ancienne adresse `#/bibliotheque/animations` y mène.
- **L'atmosphère terrestre, vue Réfraction** : le Soleil à l'échelle suit le curseur de hauteur.
- **L'atmosphère terrestre** : seuls les réglages utiles à la vue choisie sont affichés ; la vue Extinction trace aussi
  l'épaisseur optique le long de la visée (τ × X), qui suit la hauteur.
- **Accessibilité** (axe-core 4.14) : le nom du logo reprend son texte visible ; la bulle d'aperçu d'une image ou d'un
  schéma porte le titre de la ressource pour les lecteurs d'écran.
- **satellite.js 7.1** : seule la partie JavaScript (SGP4) est importée, sans le module WASM que Vite ne sait pas
  empaqueter ; positions de l'ISS identiques au bit près à la version 6.

## 0.6.3 — 2026-10-19

Corrections pour l'iPad et l'iPhone (PWA installée comprise).

- **Le zoom marche de nouveau au doigt.** Depuis 0.6.1, la toile laissait le pincement au navigateur
  (`touch-action: pan-y pinch-zoom`) ; WebKit annulait alors les pointeurs et ni la scène ni la page ne zoomaient.
  La toile est en `pan-y` (un doigt fait défiler la page, deux doigts zooment la scène) et, sur Safari, l'échelle du
  pincement mesurée par le système (`gesturechange`) commande le zoom, même si les pointeurs ont été annulés en cours
  de geste ; le pincement du pavé tactile de Safari sur Mac zoome aussi.
- **Calculateur de parallaxe : le schéma se zoome** au pincement, à la molette (ou pincement du pavé tactile) ;
  double-tap pour revenir à ×1. Le curseur *Zoom* suit.
- **TLE de l'ISS récupéré tout seul** au calcul, pour l'instant donné, sans clic : celui gardé dans le navigateur s'il
  est proche de l'instant, sinon celui du jour chez CelesTrak ; hors ligne, celui gardé. La politique de sécurité de
  la page bloquait l'appel à CelesTrak : elle l'autorise désormais (CelesTrak seulement). Rien n'est demandé à
  l'ouverture de la page. CelesTrak, source libre sans compte, ne publie que les éléments du jour : pour un passage
  ancien, l'avertissement dit que l'historique exige un compte Space-Track (gratuit) et qu'on peut coller le TLE de
  la date. La Lune est calculée dans la page (rien à télécharger, hors ligne).
- **Plus aucune image au repos après un passage de vue** (Gravité et orbites) : la transition « Modèle ↔ À
  l'échelle » est réglée sur l'horloge et non sur le nombre d'images ; si Safari suspend les images, la suivante la
  termine au lieu de la prolonger (batterie, chauffe). Même principe pour l'élan du globe (Jour et nuit), désormais
  identique à 60 et 120 Hz.

## 0.6.2 — 2026-10-19

Nouvelle rubrique **« Calculateurs de TD »** (lien *Calculateurs de TD* dans la navigation, adresse `#/td`) : des
calculateurs qui suivent pas à pas la démarche des TD et TP du cours, avec vos nombres, puis montrent le calcul exact.
Mêmes textes, mêmes formules et mêmes références que l'appli de bureau Coupole 0.8.0.

- **Parallaxe (TP du cours)** (`#/td/parallaxe`), d'après le sujet officiel (ISS, Lune) : élévations h₁ et h₂
  relevées dans Stellarium, 2α = h₁ − h₂ (ou 180° − h₁ − h₂ si l'objet est entre les lieux), distance R à la surface
  (comme Google Earth) et en corde (comme EarthLocation d'astropy, WGS84 exact), D = R / 2α ; puis le calcul exact
  (les deux horizons font l'angle θ ; triangulation avec ou sans azimuts), la **flèche** de la corde et sa profondeur
  sous chaque horizon, les incertitudes (élévations, lieux, heure).
- **Positions écrites de n'importe quelle façon** (décimal avec point ou virgule, signé ou N/S/E/O/W,
  degrés-minutes-secondes avec ° ′ ″ ' " ou espaces, ordre libre si les lettres le disent) ; inversion latitude /
  longitude corrigée ou signalée ; erreurs dites (minutes ≥ 60…). Le même lecteur que l'appli de bureau, avec la même
  batterie de cas.
- **Éphémérides** si l'heure est donnée (bouton *Maintenant*) : Lune par l'algorithme de Meeus (tables d'ERFA
  moon98, nutation ; quelques secondes d'arc), élévations prédites ; ISS par le TLE de CelesTrak (*Récupérer le TLE*,
  gardé dans le navigateur, âge affiché, avertissement au-delà de 3 jours) et SGP4 (satellite.js, licence MIT, chargé
  seulement par ce calculateur).
- **Dessin de tout l'exercice** : coupe de la Terre, corde, verticales, horizons, visées, h₁, h₂, 2α, θ, D, loupe sur
  la flèche, zoom de l'exercice entier à la seule base ; pas-à-pas numéroté ; *Exemple* (données fictives) ; *Exporter
  le détail* (CSV pour la feuille « Calculs » du partage).
- **Vérifié** : corde, surface, flèche, profondeurs et calcul exact contre SageMath (corde à 1 mm) et contre Coupole
  (astropy) ; Lune contre skyfield + DE440 (0,02° en élévation).

**Nouvelle animation « L'atmosphère terrestre : absorption, épaisseur traversée, réfraction »** (96ᵉ, propre à
Coupole, thème *Télescopes* : l'atmosphère est le premier instrument que traverse la lumière, elle décide où et comment
on observe). Quatre vues : **épaisseur traversée** (coupe de la Terre et de l'atmosphère, couches, échelle de hauteur
8 km, trajet qui s'allonge vers l'horizon ; masse d'air par sec z, Kasten & Young 1989, Pickering 2002 et coquille
sphérique : ≈ 38 à l'horizon) ; **extinction et rougissement** (Rayleigh ∝ λ⁻⁴, aérosols d'Ångström, ozone ;
Δm = k X en U B V R I ; couleur du Soleil transmis selon sa hauteur) ; **fenêtres atmosphériques** (transmission de
0,3 à 30 µm d'après le modèle de ciel de l'ESO — SkyCalc, Paranal —, bandes J H K L M N Q et absorptions H₂O, CO₂,
O₃ ; schéma des domaines γ, X, UV, infrarouge lointain, submillimétrique, radio, ionosphère ; pourquoi des télescopes
en altitude et dans l'espace) ; **réfraction** (rayon dans des couches d'indice décroissant, exagération possible,
hauteur apparente et vraie — Bennett, Sæmundsson, ≈ 34′ à l'horizon —, Soleil aplati à l'échelle, lever avancé et
coucher retardé selon la latitude, dispersion par l'indice de Ciddor, pression et température). Formules vérifiées
par SageMath, sources dans NOTICE ; mêmes formules et mêmes valeurs que l’appli de bureau ; lien avec le défi parallaxe et le calculateur de TD.

**Démonstrateur du temps sidéral et de l'angle horaire** : l'arc de l'angle horaire est affiché par défaut (un choix
déjà mémorisé est gardé) ; la fiche « Ce qu'il faut voir » porte un encadré **« Dans l'hémisphère Sud »**
(H = TSL − α inchangé, culmination vers le nord, défilement de droite à gauche face au nord, σ Octantis, étoiles
circumpolaires si δ < −(90° − |φ|)), texte identique à l'appli de bureau, affirmations vérifiées par SageMath.

## 0.6.1 — 2026-10-15

Nouvelle animation **« Gravité et orbites »** (95ᵉ), d’après la simulation PhET « Gravity and Orbits » du projet PhET
Interactive Simulations de l’University of Colorado Boulder : idée et fonctions reprises, code, dessins et textes
propres à Coupole (aucune partie de PhET n’est copiée).

- **Scénarios** : Soleil et Terre ; Soleil, Terre et Lune ; Terre et Lune ; Terre et station spatiale (ISS) ; libre
  (Soleil, Terre, Lune et une comète d’aphélie 2,4 ua). Le Soleil, la Terre et la Lune ensemble partent de leurs
  positions et vitesses **réelles du 1ᵉʳ janvier 2026** (éphéméride DE440, chaque orbite ramenée dans l’écliptique
  autour de sa ligne des nœuds) : une Lune lancée sur un cercle de Kepler prendrait, dans le champ de marée du Soleil,
  une orbite de période 27,05 à 27,81 j selon la phase de départ.
- **Deux vues** : « Modèle » (astres agrandis, distance Terre–Lune agrandie 78 fois, rapports écrits sur la toile) et
  « À l’échelle » (tailles et distances vraies : vus du Soleil, la Terre et la Lune ne font qu’un point, entouré d’un
  anneau discret), avec un passage en douceur de l’une à l’autre (rayons et écart interpolés en logarithme) ; aucune
  image de plus une fois arrivé.
- **Mécanique** : N corps, schéma symplectique de **Yoshida d’ordre 4** (Verlet de vitesse composé), pas adaptatif
  (1 % du temps dynamique de la paire la plus serrée) ; constantes officielles (G CODATA 2018, GM☉ et GM⊕ nominaux UAI
  2015, GM☾ DE440, rayons UAI 2015 et NASA, ua UAI 2012, ISS NASA) ; collisions (le plus léger s’écrase, quantité de
  mouvement gardée). Périodes mesurées (passages par la direction de départ, instant interpolé) : Terre 365,26 j
  (vraie 365,256 j), Lune 27,34 j (vraie 27,322 j), ISS 92,9 min, comète 671,0 j ; énergie et moment cinétique
  conservés à 10⁻¹⁴ près. Vérifié par une intégration indépendante sous SageMath (DOP853, tolérance 10⁻¹³) : mêmes
  périodes à 2 × 10⁻⁶ près.
- **Réglages** : flèches de force de gravité (bleues) et de vitesse (vertes), trajectoires, grille avec la taille du
  carreau, ruban de mesure (vraie distance), gravité coupable (chaque corps file tout droit), masses du Soleil, de la
  Terre et de la Lune (0,5 à 2), « Lune vue du Soleil » ; boutons Pas, Retour (positions et vitesses du dernier
  départ), Effacer les trajectoires ; temps en jours terrestres.
- **Souris et doigt** : glisser un astre (ses satellites le suivent ; le temps est suspendu pendant la saisie), tirer
  le bout d’une flèche verte pour changer la vitesse, glisser les bouts du ruban ; toujours actif, sans focus préalable.
- **Lune vue du Soleil** : encart en vraie géométrie (60 derniers jours : la Lune suit la Terre sans jamais faire de
  boucle) et courbe du rapport des courbures Lune / Terre, toujours positif (0,49 à 1,41) : la trajectoire de la Lune
  est toujours tournée vers le Soleil, qui la tire 2,2 fois plus fort que la Terre.
- **Valeurs** : distances (ua et millions de km, ou km), vitesses relatives (km·s⁻¹), périodes mesurées comparées aux
  vraies (ou à Kepler pour l’ISS et la comète), énergie totale et sa variation, moment cinétique, ruban, courbure.
- Thème « Renaissance » et module « L’astronomie de la Renaissance » ; la recherche « gravity and orbits » ou
  « gravité et orbites » la donne en premier ; « Ce qu’il faut voir » ; à propos, NOTICE. Une image : 0,9 à 2,5 ms
  (Chromium, Firefox, WebKit, bureau et tablette).
- **Toucher (toutes les animations)** : la page défile de nouveau quand le doigt part de la toile
  (`touch-action: pan-y pinch-zoom`) ; un doigt posé sur un objet à manipuler (astre, poignée, flèche, curseur
  dessiné) le saisit et la page ne défile pas ; une scène à tourner (sphère, globe, Orion, Anticythère) se tourne à
  deux doigts (pincer : zoom) ou après un appui long de 300 ms qui la saisit (contour accentué) ; en plein écran, un
  doigt manipule tout ; aide « Deux doigts pour tourner, un doigt pour défiler » une seule fois ; souris et stylet
  inchangés.
- **En-tête** : opaque sur téléphone (un titre qui passe dessous ne transparaît plus) ; `scroll-padding-top` compte
  l'encoche.
- Le panneau « Lune vue du Soleil » est **à côté** de la scène (paysage) **ou dessous** (portrait), jamais par-dessus
  le mouvement ; test commun : aucun panneau d'animation n'en recouvre un autre, toutes cases cochées, six formats.
- Tests : mécanique au bit près comme le bureau (cas communs), périodes à 0,5 % des vraies, conservation sur dix ans à
  vitesse ×10, chute libre, mouvement rectiligne sans gravité, accord avec SageMath ; animation (glisser, flèche,
  ruban, vues, valeurs, durée d’une image < 5 ms) ; Playwright 3 moteurs × 3 formats (recherche, module, glisser à la
  souris et au doigt, lecture, période, vue à l’échelle, repos).

## 0.6.0 — 2026-10-15

Recherche bilingue, favoris, bibliothèque, installation de l’application ; « Maintenant » et « En direct » ; ombres
d’éclipse en vraie géométrie.

- **Recherche bilingue** : quelle que soit la langue de l’interface, une recherche en anglais ou en français trouve le
  contenu (modules, animations, questions, fiches, tables, images), affiché dans la langue de l’interface (« seasons »
  → « Simulateur des saisons » ; « Kepler’s third law » → « Troisième loi de Kepler », « Les lois de Kepler »). Index
  commun FR + EN (titres, mots-clés, textes, titres d’origine de ClassAction) ; insensible aux accents, à la casse, aux
  pluriels simples et aux petites fautes (distance d’édition 1 ou 2 selon la longueur) ; classement titre > mots-clés >
  texte ; mots trouvés surlignés ; titre de l’autre langue quand c’est lui qui correspond ; résultats groupés par type.
  Même moteur, ligne pour ligne, que Coupole (bureau), avec des cas de référence communs (dont les 8 premiers
  résultats de 97 recherches sur les vrais contenus). Le catalogue des animations s’en sert aussi.
- **Favoris** : une étoile sur tout atelier (module, animation, question, fiche, table, image) dans les listes, les
  fenêtres et les pages ; section « Mes favoris » sur l’accueil, page « Favoris » (groupés par type, filtre, tri),
  filtre « favoris seulement » dans le catalogue, la bibliothèque et la recherche ; bascule accessible au clavier
  (aria-pressed). Enregistrés dans la sauvegarde commune, **format version 2** (une version 1 se lit telle quelle ;
  export / import web ⇄ bureau ; réinitialisation partielle « tous les favoris »).
- **« Mes modules » devient « Collections »**, au second plan : un bouton discret « Organiser en collections… » dans
  « Mes favoris » ; la navigation propose « Favoris ». Les modules personnels existants sont repris tels quels.
- **Bibliothèque** : la présentation d’origine de ClassAction ; onglets Questions, Animations, Fiches, Tables, Images
  montrant tout le contenu du type, rangé par module dans l’ordre d’origine, avec vignettes (animations dessinées par
  elles-mêmes, photos et schémas), aperçu au survol, filtres par module et « favoris seulement » ; une carte de
  l’accueil y mène (« Tout le contenu, comme dans ClassAction »).
- **Installer l’application** : proposée discrètement après un premier usage (2ᵉ visite ou 30 s), jamais si elle est
  déjà installée ; Chrome, Edge, Opera, Samsung Internet : invite du navigateur captée et déclenchée par « Installer »
  (bannière et bouton de l’en-tête) ; iPhone et iPad (y compris l’iPad qui se présente comme un Mac) : fiche illustrée
  « Partager → Sur l’écran d’accueil » ; Safari 17+ sur Mac : « Fichier → Ajouter au Dock » ; Firefox Android : menu ⋮ ;
  Firefox sur ordinateur : expliqué ; « Plus tard » (30 jours) et « Ne plus proposer » ; page « Installer
  l’application » dans « À propos ». Manifeste complété (captures larges et étroites, raccourcis) pour la boîte
  d’installation riche de Chrome.
- **« Maintenant » et « En direct »** dans les 19 animations qui dépendent de la date ou de l’heure : instant de
  l’appareil (temps universel absolu), affiché dans son fuseau (« 09:20 heure de Paris (UTC+2) · 07:20 TU ») ; aucune
  erreur de fuseau ni d’heure d’été (heure solaire au méridien du fuseau, ou à la longitude de « Ma position »,
  géolocalisation demandée seulement par le bouton) ; « En direct » met l’heure à jour sans rendu continu et s’arrête
  dès qu’on touche la date. Testé en fuseaux émulés (changement d’heure du 25 octobre 2026, Auckland +13, St. John’s
  −2:30, Katmandou +5:45, jour de l’an).
- **Simulateur des ombres d’éclipse** : le type d’éclipse est calculé en vraie géométrie (tailles réelles, distance de
  la Lune telle que placée) : en approchant la Lune, aucune → partielle → annulaire → totale ; largeur de la bande,
  distance comparée au périgée et à l’apogée extrêmes (DE440, 1900–2100) ; cônes d’ombre, d’antombre et de pénombre
  de la Lune dessinés ; vue 3D de l’orbite inclinée de 5,1°, de la ligne des nœuds et du décalage de la Lune ; les
  éclipses rejouées replacent la Lune dans toutes les vues avec leur géométrie réelle (JPL DE440 : distance, gamma,
  trajectoire) ; les 133 éclipses de la table retrouvent leur type.
- **Chaîne proton-proton, cycle CNO** : neutrino écrit νₑ (lettre grecque), particules légères reconnaissables et
  agrandies (positon marqué « + », neutrino en flèche pointillée, photon γ en flèche ondulée), étiquettes à taille
  normale placées sans chevauchement, légende des symboles, réaction centrée et agrandie.
- **Glisser toujours actif** sur les toiles (globe du simulateur jour-nuit compris) : un pointeur resté en mémoire
  (geste avalé par le système, doigt jamais relâché) ne bloque plus la rotation ; après un réglage fait au doigt, le
  réglage rend le focus pour que le toucher suivant sur la toile ne serve pas qu’à le fermer (iPad).
- Correctifs : une sauvegarde faite dans la même seconde que la précédente n’était pas reprise au rechargement (copie
  de secours ignorée à égalité de date) ; le bouton « Maintenant » de l’horloge de la Grande Ourse prenait l’heure
  d’été pour l’heure solaire ; ouvrir une animation juste après le catalogue pouvait laisser le catalogue affiché (sa
  réécriture d’adresse différée écrasait celle de l’animation) ; l’adresse partagée du simulateur d’ombres (éclipse
  rejouée, position sur l’orbite) ne replaçait pas la Lune ; audit : adresse partageable lue avant sa réécriture
  (WebKit).

## 0.5.0 — 2026-10-14

Passe finale : design, audit complet, accessibilité, confidentialité.

- **Téléphone : barre de navigation en bas** (Modules, Catalogue, Mes modules, Progression, À propos), libellés
  visibles, à portée du pouce ; plus aucun débordement de l’en-tête à 320 px. Très grands écrans : l’en-tête s’aligne
  sur la colonne du contenu, texte un peu plus grand en 4K.
- **Fiches, tables et images** dans une colonne de lecture centrée, en-tête aligné sur le contenu ; figures des
  questions limitées en largeur sur grand écran ; tableau « Ma progression » allégé sur téléphone.
- **Figures des questions lisibles dans les deux thèmes** : un texte posé sur une surface sombre (ou claire) prend
  automatiquement la couleur de texte la plus contrastée (au moins 3:1, vérifié pour toutes les variantes des 517
  questions, thèmes sombre et clair, réponse montrée ou non) ; la bonne réponse orange reçoit un liseré quand le fond
  est trop proche (ex. « Échelle » en thème clair, illisible jusque-là).
- **États soignés** : page « Introuvable » ou « Hors ligne » (selon la connexion) avec retour à l’accueil, au lieu
  d’un simple message ; listes vides encadrées ; indicateur de chargement ; apparition sobre des pages (désactivée si
  le mouvement est réduit) ; plus de cadre de focus parasite autour de la page après un changement de page.
- **Catalogue** : titre propre (« Animations interactives ») ; accueil : « 1 table », « 1 image » au singulier (et
  « 1 résultat », « 1 réglage », « 1 élément »).
- **Adresses partageables fidèles** (défauts trouvés par le nouveau balayage : 41 animations sur 94 ne redonnaient pas
  exactement les mêmes valeurs) : un curseur prend la valeur affichée dans son champ (plus de valeur cachée plus fine
  que l’affichage ; une flèche du clavier avance toujours d’au moins une unité du champ), une valeur fixée plus finement par un préréglage (période de Mercure, système d’exoplanète) passe
  telle quelle dans l’adresse et la mémoire ; l’adresse d’une animation quittée n’écrase plus celle de la page
  suivante ; un réglage changé juste avant de quitter la page est gardé (il était perdu dans les 0,35 s).
- **Ouverture plus rapide d’une animation** : page, textes et code chargés en parallèle, titre affiché tout de suite ;
  cadrans de la machine d’Anticythère construits progressivement (plus de longue tâche à l’ouverture). Lighthouse
  mobile : Anticythère 86 → 95, Orion en 3D 94 → 96 ; accueil 99, module et question 97 ; bureau 100.
- Icône « Exporter ou importer » cohérente ; lien de la marque nommé « accueil » ; « À propos » présente les modules.
- **Contenus** : corrections de la banque de questions recopiées (8 modules : Renaissance, propriétés stellaires,
  évolution, galaxies, Soleil, exoplanètes, planètes géantes, petits corps).
- **Audit** : nouveaux tests de bout en bout — les 517 questions (toutes les options de chaque menu, réponse, indice,
  explication, validation, score enregistré), chaque réglage des 94 animations et l’adresse partageable, toutes les
  fiches, tables et images, sauvegarde export → réinitialisation → import identique, langue changée en cours de route,
  hors ligne, aucun rendu au repos ; **axe-core** (WCAG 2.2 AA, contraste compris) sur chaque type de page dans les
  deux thèmes et navigation au clavier, sur Chromium, Firefox et WebKit.
- **Confidentialité** : garde-fou à empreintes salées commun aux dépôts publics (exécuté en intégration continue).

## 0.4.0 — 2026-10-14

- **Navigation par modules** (comme ClassAction) : l’accueil présente les **22 modules** (et deux modules bonus),
  « Mes modules », la reprise de la dernière question et les animations par thème. Une page de module a des onglets
  **Questions** (Échauffement, Générales, Défis, Discussion, numérotées W1, G1…, avec leur état ✓ ✗ •), **Animations**,
  **Fiches**, **Tables**, **Images** (ce module ou tous les modules) ; fil d’Ariane partout.
- **517 questions** d’instruction par les pairs, d’après ClassAction (Apache 2.0), traduites et réécrites en données :
  menus « Adapter la question » (variantes), nouveau tirage, figures vectorielles, choix A–H, **Valider** (tentative
  enregistrée), **Montrer la réponse** (la bonne réponse clignote en orange puis reste orange), indice, explication,
  éléments de réponse des questions de discussion, « Ce qui a changé par rapport à l’original », ressources liées
  **★**, question précédente / suivante (W → G → C → D, en boucle), plein écran ; clavier A–H, Entrée, R, I, N, F,
  ← →. Moteur des questions identique au bureau (empreintes de 8 000 instances).
- **110 fiches, 14 tables, 109 schémas** écrits pour Coupole (valeurs recalculées et sourcées) : fiches en HTML et
  MathML, schémas dessinés en SVG par un moteur qui lit leur description (mesure réelle des textes pour les marges,
  contrôle de non-chevauchement), tables accessibles, photos libres avec **crédit et licence** sous chaque image.
  Fenêtres de ressources flottantes (plusieurs à la fois, déplaçables, redimensionnables, Échap), **aperçu au survol**.
- **Recherche globale FR/EN** : questions, animations, fiches, tables, images.
- **Mes modules** : créer, copier (y compris un module de ClassAction), renommer, supprimer (avec annulation),
  ajouter ou retirer n’importe quelle question ou ressource (bouton +), réordonner (flèches ou glisser).
- **Sauvegarde de tout** dans le navigateur (IndexedDB, repli localStorage) : réglages de chaque animation, réponses,
  scores et tentatives, progression par module, Mes modules, préférences ; format commun versionné avec migration,
  **export / import JSON** lisible aussi par Coupole (bureau), **réinitialisation tout ou partie** (une animation, un
  module, les réglages, les réponses, Mes modules, les préférences, tout) avec confirmation, copie téléchargée avant
  l’effacement et « Annuler » ; page **Ma progression**.
- **Orion en 3D refaite sur le modèle de la Grande Ourse 3D** : les étoiles principales (Bételgeuse, Bellatrix,
  Meissa, la Ceinture, Saiph, Rigel, l’épée) à leur distance, la Terre, les lignes de visée, la figure sur la sphère
  céleste ; boutons « De face » et « De côté » ; **M42 et IC 434 / Tête de Cheval en volume** (cloque de M42 creusée
  dans OMC-1, Trapèze, Voile, Barre ; front d’IC 434, pilier de la Tête de Cheval, bord d’Orion B, NGC 2023, σ Ori),
  taille agrandie ×12 et signalée, position exacte ; plus de dépliement ni de photographies ; étiquettes plus grandes,
  sur cartouche contrasté ; scène fixe (aucun rendu au repos), test de performance ; notes des fiches traduites en
  anglais (âges d’Orion A, B, λ Ori, boucle de Barnard…).
- **Explorateur de spectres** : intensités des familles calculées tous les 1/8 de type (physique du modèle,
  étalonnage interpolé de façon monotone et lisse, PCHIP), plus de paliers ni de cassures (He I, He II) ; **contraste
  pédagogique** des raies (par défaut, dit à l’écran) ou **échelle réaliste** ; même réglage dans la Parallaxe
  spectroscopique.
- Première page : 100 Ko compressés ; contenus chargés à la demande et gardés hors ligne à la première ouverture.

## 0.3.0 — 2026-10-14

- **Orion en 3D** (nouveau thème « Milieu interstellaire et formation des étoiles », entre Exoplanètes et Voie
  lactée) : la constellation telle qu’on la voit, puis dépliée progressivement en trois dimensions, chaque étoile à
  sa distance mesurée (de Tabit, 8 pc, à la Ceinture, vers 380–400 pc) avec sa barre d’erreur ; nuages moléculaires
  Orion A et B (squelettes 3D de Zucker et al. 2021, épine de Großschedl et al. 2018), anneau de λ Orionis, boucle de
  Barnard sur la coquille d’Orion (Foley et al. 2023), nébuleuse d’Orion en « blister » (front d’ionisation en bol,
  Voile, Trapèze : Wen & O’Dell 1995, O’Dell et al. 2009) et Tête de Cheval ; plongée vers M42 et la Tête de Cheval
  avec les images de l’ESO et de l’ESA/Hubble posées sur le ciel à leur place exacte (CC BY 4.0, crédit affiché sur la
  scène et en lien sous la scène, images chargées à la demande). Distances publiées par défaut pour Alnilam, Mintaka,
  Meissa et Hatysa (mesure propre peu fiable), option « distances mesurées brutes » ; Trapèze à 388 ± 5 pc (VLBA),
  Gaia DR3 (402 pc) et Menten et al. 2007 (414 pc) dans la fiche ; option « couleurs accentuées » (désactivée par
  défaut). Tout est à l’échelle, sauf la taille des étoiles.
- **Fiche au survol, générique** : survoler (souris), toucher (doigt) ou atteindre au clavier (Tab, flèches, Échap)
  une étoile ou une nébuleuse ouvre une petite fiche, jamais posée sur l’objet, lue par les lecteurs d’écran (région
  « aria-live ») : noms et désignations, type, magnitudes, distance (pc et al, incertitude, mesure peu fiable,
  autres mesures), température, rayon et luminosité publiés ; la source de chaque valeur. Branchée sur Orion en 3D, la
  Grande Ourse 3D, l’horloge de la Grande Ourse, le lever héliaque, la comparaison des repères et le diagramme HR
  (321 fiches, SIMBAD, Gaia DR3, Hipparcos 2007, articles).
- **Couleur vraie des étoiles** (corps noir à T_eff → CIE 1931 → sRGB, vérifiée par SageMath) dans ces animations ;
  diagramme HR : case « couleur = température » ; Grande Ourse 3D : distances mises à jour (parallaxes adoptées par
  SIMBAD : Merak 84,5 al au lieu de 79,4, Alkaid 103,9 au lieu de 100,7…).
- **Spectres sur bases physiques** (Explorateur de spectres, Parallaxe spectroscopique) : intensités des familles de
  raies calculées par Saha–Boltzmann sur des atmosphères ATLAS9, courbes lisses par classe (V, III, I) avec le type
  spectral en bas et la température en haut, 133 raies NIST (les plus fortes nommées), bandes TiO et CH dégradées
  vers le rouge, continu de Planck coloré (CIE 1931) ; G2 V = 5 770 K (Mamajek 2022) ; la classe change le spectre.
  Cas extrapolés (atmosphère hors grille, étalonnage borné ou interpolé) et magnitude absolue de l’ancien étalonnage
  signalés à l’écran ; légende qui passe au-dessus du graphe quand la place manque.
- **Règle typographique partout** : unités SI à exposants (km·s⁻¹, m·s⁻², W·m⁻², g·cm⁻³), signe moins « − », espaces
  fines des milliers, puissances de dix en exposant, formules à délimiteurs extensibles, indices de mots en romain
  (λ_max, a_int) ; formateur commun au bureau et aux ressources ; test sur tous les textes affichés.
- **Textes réexportés en entier depuis Coupole** et références régénérées : la Voie lactée, le simulateur jour-nuit
  (deux lignes « au pôle Nord / Sud ») et le simulateur des ombres reprennent les clés et les textes du bureau.
- **Mesures** : voir PROGRESSION.md.

## 0.2.0 — 2026-10-14

- **La machine d’Anticythère en 3D** (thème « Astronomie antique ») : une 93ᵉ animation, qui s’ajoute aux 92
  d’après ClassAction, adaptée d’[Anticythere3D](https://github.com/ARP273-ROSE/Anticythere3D), du même auteur.
  Mêmes nombres de dents (Freeth et al. 2006, 2008), mêmes rapports exacts, même implantation des arbres, mêmes
  cadrans gravés en grec, mêmes tests ; rapports clés revérifiés sous SageMath (métonique 235/19, Saros 223 lunaisons,
  callippique 1/76, exeligmos 235/12711, Lune sidérale 254/19). Manivelle saisie au doigt ou à la souris, lecture
  animée ; date, calendrier égyptien, zodiaque, phase de la Lune sur la sphère demi-argentée, planètes du Cosmos
  (Freeth et al. 2021), spirales métonique et du Saros avec leur aiguille et les glyphes d’éclipses ; machine fermée
  ou ouverte, étages éclatés, face avant, face arrière ou trois-quarts ; survol ou toucher d’une roue : nom, dents,
  rapport, fonction ; lien vers l’application complète. Canvas 2D sans WebGL : projection orthographique, caméra par
  quaternion avec garde-fous, algorithme du peintre, cadrans en cache selon le zoom (0,4 à 1,2 ms par image sur
  téléphone émulé). Valeurs identiques à l’application de bureau au caractère près.
- **Titres de panneaux** : ils ne débordent plus sur le panneau voisin (Phases de Vénus chez Copernic et chez
  Ptolémée, et 20 autres animations, sur téléphone ou fenêtre étroite) : deux lignes, forme courte ou « … », titre
  complet dans le libellé accessible et en infobulle ; tests unitaire et Playwright (téléphone, trois moteurs).
- **Trois vues d’un spectre** : l’ampoule opaque devant le nuage donne un spectre continu (et non des raies
  d’absorption) ; l’ordre le long de la visée décide ; télescope et étiquette hors du halo de l’ampoule.
- **Simulateur jour-nuit** : s’ouvre sur le globe 3D (un choix mémorisé est gardé).

## 0.1.0 — 2026-10-14

Première version de Coupole Web, la version navigateur des animations d’astronomie de Coupole.

- Les 92 animations de ClassAction, chacune avec sa fiche et son texte « Ce qu’il faut voir ».
- Rendu : astres en sphères ombrées (terminateur, limbe assombri, halo du Soleil), étiquettes placées sans
  chevauchement, formules typographiées (MathML, police STIX Two Math), côtes Natural Earth 1:50m ; le glisser suit le
  doigt ; aide propre à chaque animation ; éclipses de la table rejouables dans le simulateur des ombres ; vues polaires (pôle Nord, pôle Sud)
  et globe 3D qu’on fait tourner dans tous les sens dans le simulateur jour-nuit, terminateur et crépuscules exacts ;
  courbe de rotation de la Voie lactée d'après le modèle de McMillan (2017) avec les mesures d'Eilers et al. (2019) et
  la compilation galkin, Galaxie vue de face avec barre et bras de Reid et al. (2019).
- Socle : Vite, TypeScript strict, Canvas 2D sans cadriciel ; transposition fidèle du module « Animations » de
  Coupole (même peintre que QPainter, mêmes projections de sphère, mêmes réglages à valeur exacte).
- Calculs transposés du Python de Coupole et vérifiés contre ses valeurs (plus de 4 000 cas, 10⁻⁹ relatif) ; chaque
  animation affiche les mêmes valeurs que l’application de bureau, au caractère près, en français et en anglais.
- Interface : catalogue par thème avec recherche sans accents, vignettes dessinées par les animations, fiche de chaque
  animation (description, ce qu’il faut voir, réglages), adresse partageable par animation et par réglages, mémoire
  des réglages ; thème sombre doux, clair ou automatique ; français et anglais.
- Toile : écrans haute densité, rendu seulement quand ça bouge, pause quand l’onglet est caché ; souris, doigt et
  stylet (glisser, pincer-zoomer, molette, appui long), clavier ; mouvement réduit respecté.
- Application web progressive : manifeste, icônes, service worker (hors ligne complet, mise à jour proposée).
- Sécurité : site statique, aucune requête vers un autre site, aucun traceur, politique de sécurité du contenu
  stricte, empreintes d’intégrité, dépendances minimales, Dependabot, actions épinglées par empreinte.
- Tests : Vitest (calculs, animations, confidentialité du dépôt), Playwright (Chromium, Firefox, WebKit ; téléphone,
  tablette, bureau), budget de poids.

---

## English

## Unreleased

- **Around a black hole: learning to fly.** An eight-lesson *flight school* (hands off, brake to go down, round the
  orbit off, climb, hover, last stable orbit, escape, cross the horizon): a goal checked on the flight, what to do, and
  “why it works”. The ← → arrows no longer thrust “sideways”: they **brake** and **speed up** along the motion, whichever
  way the orbit goes.
- **Path ahead**: the coming free fall is drawn as dashes in the top view, with its verdict (orbit between two radii,
  horizon or surface in so much on-board time, escape). “Heading” and “behind” marks on the picture.
- **The radial equation of motion, checked live**: effective potential V(r) drawn with the energy level E and the
  turning points; the course formula (Schwarzschild) or Carter’s (Kerr, with L_z and Q) is evaluated and compared with
  the (dr/dτ)² of the integrated path.
- **Milky Way** lensed by the black hole (starless NASA map, shifted as a black body), on top of the stars.
- Formulas: parentheses stretch around fractions, like LaTeX’s `\left( \right)`.

## 0.15.0 — 2026-12-09 — Meteor night planner, optical aberrations (127 animations), Fourier optics to tinker with

- **Optical Aberrations (Seidel)** (Telescopes), 127 animations, twin of Coupole’s new `aberrations` animation (same
  values; “Waves and instruments” course, session 6, slides II.38-II.45): spherical, coma, astigmatism, field curvature
  and distortion (W₀₄₀ ρ⁴ … W₃₁₁ H³ ρ cos θ) in λ, with their laws in aperture and field; image of a point (wavefront,
  diffraction spot by FFT, rays), Strehl ratio versus defocus and best focus; grid seen through the instrument, focal
  surfaces; what the Cassegrain, the Ritchey-Chrétien and JWST’s three-mirror anastigmat correct.
- **Meteor showers: the observing-night planner**, twin of Coupole (`td_relief.ts`, `td_meteores.ts`). Terrain horizon
  of the place: the radiant only counts above it, the Moon rises and sets behind it; profile read in a few seconds
  (about 2 s) from the public AWS Terrain Tiles (Mapzen/Tilezen, Terrarium format, about ten tiles four at a time,
  decoding checked byte for byte in Chromium, WebKit and Firefox), falling back to Open-Meteo's Copernicus 90 m DEM
  (about 2 min), source shown, cancellable, kept in the browser and served again offline, or heights typed in. At
  Chamonix the tiles differ from Open-Meteo's horizon by 0.5° on average, 2.6° at most. Civil, nautical and
  astronomical twilights; “Where to look” block by block (field fixed in α, δ and in az/alt, 30-40° from the radiant,
  away from given light domes); hour-by-hour table (IMO limiting-magnitude fields) as CSV and printable page; limiting
  magnitude by star count (IMO tables); “IMO session” tab (marks kept on the device, intervals, ZHR, CSV for the form);
  saved places. Dates of the night and of the campaign picked from a calendar (a click in the field opens it). On
  phones, large tables scroll inside their frame. Terrain Tiles attribution in `NOTICE`;
  `elevation-tiles-prod.s3.amazonaws.com` added to the security policy (connect-src).
- **Aperture synthesis: third “tinker” set-up**, twin of Coupole (`src/calc/bricolage.ts`): draw with a finger or the
  mouse in the image or in the modulus of its Fourier transform, the other panel is rebuilt live (Hermitian symmetry
  kept: the image stays real); phase; ready-made shapes (slit, double slit, grating, disc, ring, JWST hexagons,
  sinusoid…); loaded PNG or JPEG image (it stays on the device); modulus/phase swap with an image B. Idea of the “2D
  FFT” site by monman53, cited in class. With a finger, the page does not scroll while drawing; under 100 ms per
  operation.
- **Around a black hole, piloted flight: you can see where you are going.** Top view of the trajectory beside the
  controls (horizon, photon orbit, last stable orbit, ergosphere, scale); two clocks, on board and far away, with their
  ratio; energy E: bound orbit or escape path; propulsion spent. Starting thrust ten times gentler. Two aids: **Go into
  orbit here** and **Hover here** (impossible below the horizon or in the ergosphere). The page's texts are no longer
  loaded on the home page (first page 134 KB).
- **Around a black hole on a slow machine**: the page waits for the graphics card to finish a frame before ordering the
  next and sets the resolution from frames actually finished (without a graphics card, the browser froze).
- Tests: `tests/unit/td_relief_tuiles.test.ts` (geometry, decoding, exact flat terrain, fallback, cancellation, parity
  with Coupole on a synthetic tile: `tests/references/relief_tuiles_parite.json`),
  `tests/unit/td_meteores_planif.test.ts` (SageMath and Skyfield references), `tests/unit/bricolage.test.ts`;
  `tests/e2e/td.spec.ts` (full planner run, offline included) and `tests/e2e/bricoler.spec.ts` (finger drawing, no
  page overflow on phones); panel titles with a counter accepted on phones.

## 0.14.0 — 2026-12-09 — Ten animations from the optics and instruments lectures (126 animations), Gaia DR4

- **X-ray Telescopes: Grazing Incidence** (Telescopes) and **Numerical Simulation: Time Step and Stability**
  (Renaissance), 126 animations, twins of Coupole's new `xraymirrors` and `numericalsim` animations (same values;
  “Waves and instruments” course, session 7). X-rays: index of gold and iridium (Henke factors, CXRO), Fresnel
  reflectivity, critical angle θc ≈ √(2δ); Wolter optics of XMM-Newton and Chandra, effective area versus energy
  against the published values; IBIS coded mask. Simulation: Euler, symplectic Euler, leapfrog and RK4 on an orbit or
  an oscillator (energy drift, error versus step, stability); advection on a grid and the Courant condition; N⁴ cost.
- **Gravitational Microlensing** (Extrasolar Planets) and **Gravitational Waves: the Chirp** (Stellar Evolution,
  Binary Stars), 124 animations, twins of Coupole's new `microlensing` and `gwchirp` animations (same values; “Waves
  and instruments” course, session 7). Point lens: two images, Einstein ring, Paczyński curve versus u₀ and tE, θE
  versus distances; companion planet (Witt and Mao binary lens, finite source), OGLE-2005-BLG-390 preset (Beaulieu et
  al. 2006). Chirp: chirp mass, quadrupole-order f(t), time left, waveform, GW150914 and GW170817 against the LIGO and
  Virgo band, orbit to scale.
- Tests: `tests/unit/microlentille.test.ts` and `chirp.test.ts` (kernels identical to Coupole's and to SageMath,
  timings), `outils/references_microlentille.py` → `tests/references/{microlentille,chirp}_reference.json` +
  `*_sage.json`. Linked outlines (planet hunting, dark matter, pulsars, Schwarzschild); modules completed.
- **Lenses, Chromatism and Focal Ratio** and **Spectrograph and Spectral Resolution** (Telescopes, 122 animations),
  twins of Coupole's new `lenses` and `spectrograph` animations (same values to the character; “Waves and
  instruments” course, slides II.37-II.69). Single N-BK7 or F2 lens (Sellmeier, SCHOTT) or achromatic doublet, foci
  line by line, secondary spectrum; sampling 206,265 p/f against seeing and λ/D, extended object as (D/f)², star as
  D². Grating spectrograph at true angles, R = m N and the slit limit, slit ⊗ sinc² profile, two close lines resolved
  or not (sodium, mercury, Hα and [N II], [O II], NIST), R versus slit, integral field.
- Tests: `tests/unit/lentilles.test.ts` and `spectrographe.test.ts` (kernels identical to Coupole's and to SageMath,
  timings), `outils/references_lentilles.py` → `tests/references/{lentilles,spectrographe}_reference.json` +
  `*_sage.json`. Outlines `telescopes_aberration_chromatic`, `telescopes_light_gathering_power` and `light_slide2`
  linked; “Telescopes” module completed.
- **Adaptive Optics and Laser Guide Star** (Telescopes, 120 animations), twin of Coupole's new `adaptiveoptics`
  animation (same values to the character; “Waves and instruments” course, slides III.20-III.36). Kolmogorov screen of
  `seeing`, Shack-Hartmann sensor, deformable mirror with n × n actuators, corrected wavefront; image without and with
  adaptive optics (Strehl) depending on the actuators, the loop frequency and λ; classical budget (fitting, delay,
  anisoplanatism, Maréchal) compared with the simulation; sodium laser star: cone effect and tip-tilt.
- Tests: `tests/unit/optique_adaptative.test.ts` (kernel identical to Coupole's and to SageMath, timings),
  `outils/references_optique_adaptative.py` → `tests/references/optique_adaptative_reference.json` +
  `optique_adaptative_sage.json`. The `telescopes_resolution` outline and the “Telescopes” module list the animation
  (the module was also missing `telescopefoci`).
- **Telescope Foci and Mirror Trains** (Telescopes, 119 animations), twin of Coupole's new `telescopefoci` animation
  (same values to the character; “Waves and instruments” course, themes II.36-II.43). A VLT unit telescope to scale
  and its prime, Cassegrain, Nasmyth and coudé foci (VLT Reports 58 and 61), recomputed focal lengths compared with
  ESO's, transmission Rⁿ by number of mirrors and coating; Newtonian, Cassegrain and Ritchey-Chrétien compared by
  exact ray tracing (ray fan, best plane, coma); field rotation of an alt-azimuth mount at the Cassegrain, Nasmyth and
  coudé foci (VLT Report 63).
- Tests: `tests/unit/foyers.test.ts` (kernel identical to Coupole's and to SageMath, timings),
  `outils/references_foyers.py` → `tests/references/foyers_reference.json` + `foyers_sage.json`.
- **Seeing versus Diffraction** (Telescopes, 118 animations), twin of Coupole's new `seeing` animation (same values
  to the character; “Waves and instruments” course, slides II.43-II.49). A Kolmogorov phase screen (512 × 512 FFT
  written here and 5 × 8 subharmonics, the method of McGlamery 1976 and Lane et al. 1992) is blown across the
  telescope: short exposure (an Airy spot that dances when D < r₀, speckles when D > r₀), a long exposure that adds
  them up, simulated and theoretical profiles and the Airy spot; λ/D versus λ/r₀, seeing 0.98 λ/r₀, instantaneous
  Strehl ratio, number of speckles, coherence time.

- **JWST's Mirrors** (Telescopes, 117 animations), twin of Coupole's new `jwstmirrors` animation (same values to the
  character; “Waves and instruments” course, slides III.9-III.10). To-scale light path (segmented primary →
  secondary → tertiary → fine steering mirror → instruments, prescription of McElwain et al. 2023), a click on a
  mirror gives its role. A pupil to tinker with: 18 segments to remove (double-click) or misalign in piston and
  tip-tilt, random errors, secondary and struts to remove, shift, rotate; image by a pruned 512 × 512 FFT written
  here (6 ms), diffraction spikes, Strehl ratio, Maréchal, comparison with the same pupil phased, a filled disc of the
  same area or Hubble.

- **Around a black hole: take the controls.** At any step of the tour, the “Take the controls” button hands you
  the ship where it is: the keyboard arrows, or four hold-down buttons on a phone, thrust towards the body, away
  from it or sideways; without thrust the ship is in free fall. Adjustable thrust and time rate, “Restart”, back to
  the tour. The equations panel follows: the engines column responds to every thrust. The motion is computed by the
  Ergosphère core itself, compiled to WebAssembly (61 kB, loaded when the controls are first taken, available
  offline). Security: the module only runs if its SHA-256 digest is the one recorded at build time, it imports
  nothing from the page and only exchanges bounded numbers with it; the content security policy gains
  `'wasm-unsafe-eval'` (WebAssembly compilation only: still no `eval`, no inline script).
- **Around a black hole: the equations, live.** Below the picture, a panel to open shows five cards (metric g_μν,
  four-velocity, geodesic equation, conserved quantities, curvature and Einstein's equation): the formula, its
  values where the ship is, what it means, two levels to go further and the general relativity course session
  where it is established. The numbers follow the film; the terms that require differentiating the metric
  (Γ, Kretschmann, Ricci) are computed by the Ergosphère core and exported frame by frame.
  Formulas are typeset as in a textbook (stacked fractions, stacked subscripts and superscripts).
- **Gaia DR4** (released by ESA on 2 December 2026) for the real stars of Orion in 3D and of the hover data sheets
  (queries of 7 December 2026, raw answers kept in `outils/gaia_dr4/brut/` of Coupole). Parallax corrected for the
  bias published with DR4 (`parallax − tentative_parallax_bias`, Lindegren et al. 2026), for main solutions only
  (RUWE < 1.4, astrometry not flagged as unreliable); DR3 → DR4 source match from the archive. 23 of the 60 stars of
  the Orion data set move to Gaia DR4, 17 of them from Hipparcos 2007 (Tabit: 8.03 pc instead of 8.07; Meissa: 357 pc
  instead of 337); 117 data sheets of the animations too (Merak: 24.2 pc instead of 25.9); DR4 FLAME radii and
  luminosities.
- **Trapezium**: 388 ± 5 pc (VLBA) remains the displayed distance; the sheet shows for comparison the Gaia DR4 mean of
  θ¹ Ori A, C and D, 399.7 ± 2.7 pc (instead of the Gaia DR3 mean, 402 ± 4 pc); θ¹ Ori B, whose DR4 solution has no
  published bias, is left out. Checked by SageMath.
- DR3 → DR4 differences computed by SageMath (Coupole repository, `outils/gaia_dr4/comparaison_dr3_dr4.txt`): 171 matched sources, parallax uncertainty divided by 2.8
  (median), 25 parallax differences above 3σ, mostly binaries (Wolf 424 A and B, 70 Oph A) and stars whose matched DR4
  source is no longer the same (ρ Ori, θ² Ori A).
- Credit: Gaia Collaboration 2016 (the mission) and Gaia Collaboration 2026, “Gaia Data Release 4: content and
  properties”; ESA/DPAC acknowledgement in `NOTICE`.
- Same data as Coupole (desktop).
- **Parallax of Proxima Centauri** (“parallax” animation): Gaia DR4 corrected for the published bias, 768.0851 mas
  (1.301939 pc), instead of Gaia DR3 (768.0665 mas); query and SageMath computation in Coupole's `outils/gaia_dr4/`.
  The displayed values (three digits: 0.768″, 1.30 pc, 4.25 ly) do not change.
- **“Parallax and distance” sheet**: Gaia DR4 released on 2 December 2026 (66 months, about 2.8 billion sources, epoch
  data) instead of “announced”; reference “Gaia Data Release 4. Content and Properties” (Gaia Collaboration, Brown et
  al., arXiv:2612.06191, accepted in A&A).

## 0.13.0 — 2026-12-06 — Around a black hole: it moves

- The ship now really moves in every scene: orbits, a **fall into Sagittarius A\*** through the horizon down to the
  centre (new step), and a flight around the disc of Cygnus X-1 from higher and lower. Each scene's motion is a film
  of 480 key frames computed by Ergosphère's core (integrated geodesic, or hovering observers).
- **Look around**: drag a finger or the mouse across the picture; double-tap to recentre.
- The page leaves the Course calculators: it opens from a card on the home page.

## 0.12.1 — 2026-12-06

- Around a black hole: the picture starts at reduced resolution and then sharpens, instead of starting sharp and
  stuttering on a slow device.

## 0.12.0 — 2026-12-06 — Around a black hole

- **Around a black hole** (`#/trou-noir`, card in the Course calculators): a guided tour in nine captioned steps with
  nothing to fly — the shadow of Sagittarius A*, gravitational lensing of the stars, the accretion disc of Cygnus X-1
  (at its computed temperature, then shown at 9,000 K, then removed), a neutron star. Every picture is computed on
  the spot with WebGL 2: one light ray per pixel, traced back through the Kerr metric. The shader, the scenes (ship
  frame, Novikov-Thorne temperature profile) and the stars (Bright Star Catalogue) are taken from Ergosphère by
  `outils/exporter_ergosphere.py`. The computed resolution follows the device's frame rate; without WebGL 2 the
  captions remain readable. Specific to Coupole Web: no counterpart in the desktop application.

## 0.11.0 — in preparation — Meteor showers, aperture synthesis

Twin of Coupole 0.13.0's calculator (same data, same nights; shared references):

- **Meteor showers** (Course calculators, `#/td/meteores`), for the “Meteor observation” practical of course 3.2 of
  astrodynamics. **Calendar**: the 39 showers of the IMO working list (2027 calendar, J. Rendtel ed.), dates recomputed
  for the chosen year from the solar longitude of the maximum, radiant following the drift of table 6, culmination
  altitude at the chosen place, Moon at the maximum. **One night**: altitude of the Sun, the Moon and each radiant hour
  by hour, expected rate n = ZHR · F · sin h / r^(6.5 − LM) with Jenniskens' (1994) activity profile, useful time per
  the IMO sheet (Sun below −12°, radiant at least 20° high, Moon set or within 5 days of New Moon), field to aim at
  (60° high, 30° from the radiant, away from the Moon). **Campaign**: the best nights until 31 August (report
  deadline), .ics calendar and CSV. **Reduction**: ZHR = N · r^(6.5 − LM) / (F · t_eff · sin h) with the computed
  radiant altitude, uncertainty ZHR/√N, population index r from the recorded magnitudes.
- Checked with SageMath (Coupole's `outils/verif_meteores/meteores_verif_sage.py`): the course example (N ≈ 10 and 23), table 1 of the IMO sheet, solar longitude
  against the times of maximum published by the IMO (within 0.02°), radiant altitude, profiles. The IMO 2027 calendar
  gives “May 6, 09h UT” for the η-Aquariids, the 2026 time: λ = 45.5° falls around 15h in 2027.
- **Weather for the slots** (Parallax planner), twin of Coupole 0.13.0 (same thresholds, same results on recorded
  real answers: `tests/references/td_meteo_reference.json`): for each slot and each place, at the slot time, total,
  low, mid and high clouds, precipitation probability, humidity and dew point (dew), wind; a dot per place and, for
  the slot, the worse of the two. Open-Meteo forecast (“best_match”) from D0 to D2, “trend” from D3 to D7, then
  clear-sky probability from the 51 scenarios of the ECMWF IFS ensemble (≈ 15 days), then ten-year **statistics**
  from the ERA5 reanalysis (not a forecast). “Weather” column, details, CSV columns, dated calendar line. Requests
  straight from the browser (Open-Meteo allows CORS; security policy: `ensemble-api` and `archive-api.open-meteo.com`
  added), at most three per place, kept for an hour (thirty days for the statistics); offline, “weather unavailable”
  and the slots stay. Data by Open-Meteo.com (CC BY 4.0).
- **Meteor showers**: the “One night” tab also shows the weather at the place for each hour of full darkness.
- **Choose a place**: the map now zooms in and out with a two-finger pinch (phone, tablet), around the fingers'
  midpoint; before, only the + and − buttons and the mouse wheel worked.
- **Mouse wheel**: zooms around the point under the cursor; on a touchpad, small scrolls add up (one level per notch)
  instead of jumping several levels in one gesture; touchpad pinch handled.

#### Aperture synthesis (116 animations)

- **Aperture synthesis (radio interferometry)** (Telescopes), twin of Coupole 0.13.0's 116th animation (same values
  to the character), after the aperture synthesis simulators shown in radio astronomy lectures (including APSYNSIM,
  I. Martí-Vidal, GPL v3; own code, FFT written here). Six panels: the array (drag antennas, double-click to add or
  remove one), the (u, v) plane in kλ (press play: the Earth turns and each point stretches into an arc of an
  ellipse), the dirty beam, the sky (synthetic models: point, pair, disc, Gaussian, Cygnus A-like radio galaxy,
  nebula), the dirty image and the image restored by CLEAN; arrays of 2 and 3 antennas (those of the lecture), line,
  ring, random, VLA-like Y (D, C, B, A); natural, uniform and robust weighting; primary beam. Second set-up: **Fourier
  optics** (keep the centre or the outside of the plane, fringes of a clicked point).
- **Outline "Aperture synthesis"** (Telescopes module): a three-level course text, numbers checked with SageMath.

### 0.10.0 — 2026-11-25 — Parallax planner

Twin of Coupole 0.12.0's planner (same slots, same scores; shared references checked against skyfield): **parallax
planner** (Course calculators, `#/td/planif`) — for two places, the ISS passes and Moon evenings visible from both at
once, ranked, with the practical's formula error, clock accuracy, reference star, both places' skies, CSV export and
.ics calendar, a map/address place picker (OpenStreetMap, Nominatim, Open-Meteo elevation), and a 90-day ISS outlook (times within ± a margin from the measured TLE drift). ISS TLE from ARISS when
CelesTrak does not answer.

#### Course animations (115 animations)

Ten animations of Coupole's own, twins of Coupole 0.12.0's (same values to the character, computations checked with
SageMath): **the a–e diagram** (near-Earth groups, Kirkwood gaps, 27 real small bodies, Tisserand), **gravity assist**
(flyby hyperbola, v = V + v∞, orbits before and after), **impact craters** (Collins, Melosh and Marcus 2005 scaling
laws), **synchronous rotation and libration** (the Moon seen from the Earth, 58% of its surface), **precession of the
equinoxes** (pole stars, vernal point in the zodiac), **resonances and chaos** (Hildas, Trojans, diverging twins),
**the Roche limit** (satellite breaking up into a ring), **secular precession of an orbit** (Laplace-Lagrange theory,
nodes of a near-Earth asteroid crossing the Earth's orbit, MOID), **mutual events of the Galilean satellites**
(occultations and eclipses, light curve) and **meteoroid trails** (grains released at each passage of a comet,
(Δt, Δr) diagram at the node, activity year by year). Also **halo orbits** around L1 and L2 in the Lagrange points animation
(Richardson, 3rd order, seen from the large body) and **Newton's rings** as a second set-up of the interference
animation (dark rings at √(kλR/n), reflection or transmission, white light).

### 0.9.0 — 2026-11-25 — Four more course animations

Four animations of Coupole's own (105 in all), twins of Coupole 0.11.0 (same values to the character, computations
checked with SageMath): **interference and interferometry** (Telescopes), **occultation of a star by an asteroid**
(Small bodies), **the Kozai-Lidov mechanism** and **the Lagrange points** (Renaissance). Modules and search
regenerated; counts 105.

### 0.8.0 — 2026-11-25 — Four course animations

Four animations of Coupole's own (101 in all), twins of Coupole 0.10.0 (same values to the character, calculations
checked with SageMath):

- **Diffraction and resolving power** (Telescopes): simulated image of two stars, intensity cut, Airy spot
  (1.22 λ / D), Rayleigh criterion, central obstruction, brightness difference, turbulence; from the eye to the ELT.
- **The elements of an orbit** (Renaissance): a, e, i, Ω, ω and time in 3D, ground track, the orbit in its own
  plane; space station, Sun-synchronous, GPS, Molniya, geostationary.
- **The Hohmann transfer** (Renaissance): Δv, trip time, phase angle, launch windows; from low orbit to Jupiter.
- **Meteors and their radiant** (Small bodies): sky seen from below, trails extended back to the radiant, hourly
  rate through the night (IMO calendar).

### 0.7.1 — 2026-11-12

- **Newton's cannon, predicted path**: an ellipse leaving the frame (e.g. 10.06 km·s⁻¹ near the ground) kept the way
  out but lost the way back; the view now shows the whole ellipse, closed on the cannon (beyond 30 times the launch
  radius, very close to v₂, the far part is cut and the way back is still drawn).

### 0.7.0 — 2026-11-11 — Newton's cannon

- **v₁ / v₂ magnet**: dropped near a mark (slider or arrow), the speed slider takes the exact value of v₁ or v₂.
  Before, it landed slightly below: the ball crashed near the ground or eventually came back.
- Idea taken from the Science Étonnante simulator (credited in NOTICE), remade without copying anything.

- **Newton's cannon** (97th animation, Renaissance theme and module): Newton's thought experiment. A cannon on top of a
  mountain fires faster and faster: the ball lands farther and farther away, goes round the body, then escapes. Earth,
  Moon, Mars, Ceres or the asteroid Dimorphos (where a few centimetres per second are enough).
  - **One gesture**: big "Fire!" button (and Space key), pause, "Restart", time ×1 to ×1,000; drag the tip of the green
    arrow to set both angle and speed (snaps to horizontal), synchronised sliders and fields, arrow keys.
  - **Marks**: orbital speed v₁ = √(GM/r) and escape speed v₂ = √(2GM/r) at the cannon's altitude, marked under the
    speed slider and as circles around the cannon; predicted path as a dotted line while setting up; path type,
    eccentricity, periapsis and apoapsis, period (Kepler's 3rd law), energy.
  - **Automatic framing** that follows the ball (wheel to zoom, drag to pan the zoomed view, "Reframe" or double-click
    to go back); previous shots kept in colour, with their legend.
  - **One-click presets** (falls nearby, round trip at ground level, ISS orbit, ellipse, just escaping, hyperbola,
    atmospheric re-entry) and automatically checked **challenges** (circular orbit, just enough to escape, orbit above
    the air, antipodes, satellite of Dimorphos).
  - Optional **real atmosphere** (Earth: layered exponential model from 0 to 1,000 km, CIRA-72; Mars): ball, capsule
    or satellite slowed down; a low orbit decays until re-entry.
  - Computed by the "Gravity and Orbits" engine (4th-order Yoshida); IAU 2015, DE440, Dawn (Ceres), DART (Dimorphos)
    constants; values checked with SageMath; same values as Coupole (desktop), character for character.
- **"Newton's cannon" outline** (definition, formulas and orders of magnitude, pitfall, "going further") and **5 new
  questions** in the Renaissance module (G24 to G28), written for Coupole.
- Animations: a slider can carry marks (v₁, v₂); an animation can respond to the keyboard and handle its own zoom
  (wheel, two fingers); a main gesture ("Fire!") gets its big button in the playback bar.

### 0.6.4 — 2026-11-06

- **Course calculators, Parallax, Moon diagram**: at ×1 the diagram shows the whole exercise, the Earth and the Moon
  at the same scale, with both lines of sight meeting at the Moon; the zoom slider narrows down to the baseline
  (h₁, h₂, R, horizons). Before, for the Moon, the frame held only the baseline and the zoom changed nothing.

#### Already live before 0.6.4

- **One-click update**: a single “new version” notice at a time, replaced if a newer version arrives meanwhile;
  the button installs the very latest published version (before, the old notice stayed and activated an already
  superseded version: you had to click again).
- **iOS 27**: no more blur at the top of the installed app (the page no longer runs under the status bar).
- **Navigation bar in a logical order**: Modules, Animations (formerly “Catalogue”), Library, Course calculators,
  Favourites, Progress, About. The Library loses its “Animations” tab, which repeated the Animations page; the old
  address `#/bibliotheque/animations` leads there.
- **Earth's atmosphere, Refraction view**: the to-scale Sun follows the altitude slider.
- **Earth's atmosphere**: only the settings that matter for the chosen view are shown; the Extinction view also plots
  the optical depth along the line of sight (τ × X), which follows the altitude.
- **Accessibility** (axe-core 4.14): the logo's name includes its visible text; the preview bubble of an image or a
  diagram carries the resource title for screen readers.
- **satellite.js 7.1**: only the JavaScript part (SGP4) is imported, without the WASM module Vite cannot bundle; ISS
  positions identical to the bit with version 6.

### 0.6.3 — 2026-10-19

Fixes for iPad and iPhone (installed PWA included).

- **Finger zoom works again.** Since 0.6.1 the canvas left pinching to the browser (`touch-action: pan-y
  pinch-zoom`); WebKit then cancelled the pointers and neither the scene nor the page zoomed. The canvas is now
  `pan-y` (one finger scrolls the page, two fingers zoom the scene) and, on Safari, the pinch scale measured by the
  system (`gesturechange`) drives the zoom, even when pointers were cancelled mid-gesture; Safari trackpad pinch on
  Mac zooms too.
- **Parallax calculator: the diagram zooms** with a pinch or the wheel (or trackpad pinch); double-tap returns to ×1.
  The *Zoom* slider follows.
- **ISS TLE fetched automatically** when calculating, for the given instant, without a click: the one kept in the
  browser if close to the instant, otherwise today's from CelesTrak; offline, the kept one. The page's security policy
  blocked the CelesTrak call: it now allows it (CelesTrak only). Nothing is requested when the page opens. CelesTrak, a
  free source with no account, only publishes current elements: for an old pass, the warning says that history
  requires a Space-Track account (free) and that the TLE of that date can be pasted. The Moon is computed in the page
  (nothing to download, offline).
- **No more frames at rest after a view change** (Gravity and orbits): the “Model ↔ To scale” transition follows the
  clock, not the frame count; if Safari suspends frames, the next one ends it instead of prolonging it (battery,
  heat). Same for the globe's momentum (Day and night), now identical at 60 and 120 Hz.

### 0.6.2 — 2026-10-19

New **“Course calculators”** section (*Course calculators* link in the navigation, `#/td` address): calculators that
follow the course exercises and practicals step by step, with your numbers, then show the exact calculation. Same
texts, formulas and references as the Coupole 0.8.0 desktop app.

- **Parallax (course practical)** (`#/td/parallaxe`), after the official practical (ISS, Moon): elevations h₁ and
  h₂ read in Stellarium, 2α = h₁ − h₂ (or 180° − h₁ − h₂ if the object is between the places), distance R at the
  surface (like Google Earth) and as a chord (like astropy's EarthLocation, exact WGS84), D = R / 2α; then the exact
  calculation (the two horizons make the angle θ; triangulation with or without azimuths), the chord's **sagitta** and
  its dip below each horizon, uncertainties (elevations, places, time).
- **Positions written in any way** (decimal with point or comma, signed or N/S/E/O/W, degrees-minutes-seconds with
  ° ′ ″ ' " or spaces, free order if the letters say so); latitude/longitude swap corrected or reported; errors stated
  (minutes ≥ 60…). The same reader as the desktop app, with the same battery of cases.
- **Ephemerides** if the time is given (*Now* button): Moon by Meeus's algorithm (ERFA moon98 tables, nutation; a
  few arcseconds), predicted elevations; ISS by the CelesTrak TLE (*Get the TLE*, kept in the browser, age shown,
  warning beyond 3 days) and SGP4 (satellite.js, MIT licence, loaded only by this calculator).
- **Drawing of the whole exercise**: Earth cross-section, chord, verticals, horizons, lines of sight, h₁, h₂, 2α, θ,
  D, magnifier on the sagitta, zoom from the whole exercise to the baseline alone; numbered steps; *Example*
  (fictitious data); *Export the details* (CSV for the “Calculs” sheet of the share).
- **Checked**: chord, surface, sagitta, dips and exact calculation against SageMath (chord within 1 mm) and Coupole
  (astropy); Moon against skyfield + DE440 (0.02° in elevation).

**New animation “Earth's atmosphere: absorption, thickness crossed, refraction”** (96th, Coupole's own, *Telescopes*
theme: the atmosphere is the first instrument light goes through; it decides where and how we observe). Four views:
**thickness crossed** (cross-section of the Earth and atmosphere, layers, 8 km scale height, path growing toward the
horizon; airmass by sec z, Kasten & Young 1989, Pickering 2002 and spherical shell: ≈ 38 at the horizon);
**extinction and reddening** (Rayleigh ∝ λ⁻⁴, Ångström aerosols, ozone; Δm = k X in U B V R I; colour of the
transmitted Sun versus its altitude); **atmospheric windows** (transmission from 0.3 to 30 µm after the ESO sky model —
SkyCalc, Paranal —, J H K L M N Q bands and H₂O, CO₂, O₃ absorptions; sketch of the γ, X, UV, far-infrared,
submillimetre, radio and ionosphere domains; why telescopes go to altitude and to space); **refraction** (ray through
layers of decreasing index, optional exaggeration, apparent and true altitude — Bennett, Sæmundsson, ≈ 34′ at the
horizon —, flattened Sun to scale, earlier rising and later setting versus latitude, dispersion from Ciddor's index,
pressure and temperature). Formulas checked with SageMath, sources in NOTICE; same formulas and values as the desktop app; link with the parallax challenge and
the course calculator.

**Sidereal Time and Hour Angle Demonstrator**: the hour angle arc is shown by default (a remembered choice is kept);
the “What to look for” card has an **“In the southern hemisphere”** box (H = LST − α unchanged, culmination toward the
north, sky moving right to left facing north, σ Octantis, circumpolar stars if δ < −(90° − |φ|)), same text as the
desktop app, statements checked by SageMath.

### 0.6.1 — 2026-10-15

New animation **“Gravity and Orbits”** (the 95th), after the PhET simulation “Gravity and Orbits” of the PhET
Interactive Simulations project at the University of Colorado Boulder: idea and features taken up, code, drawings and
texts are Coupole’s own (no part of PhET is copied).

- **Scenarios**: Sun and Earth; Sun, Earth and Moon; Earth and Moon; Earth and space station (ISS); free (Sun, Earth,
  Moon and a comet with a 2.4 au aphelion). The Sun, the Earth and the Moon together start from their **real positions
  and velocities on 1 January 2026** (DE440 ephemeris, each orbit brought into the ecliptic about its line of nodes): a
  Moon launched on a Keplerian circle would, in the Sun’s tidal field, take an orbit with a period of 27.05 to 27.81 d
  depending on the starting phase.
- **Two views**: “Model” (bodies enlarged, Earth–Moon distance enlarged 78 times, ratios written on the canvas) and “To
  scale” (true sizes and distances: seen from the Sun, the Earth and the Moon are a single dot, circled by a faint
  ring), with a smooth transition between them (radii and gap interpolated on a log scale); no further frame once
  there.
- **Mechanics**: N bodies, **4th-order Yoshida** symplectic scheme (composed velocity Verlet), adaptive step (1 % of the
  dynamical time of the tightest pair); official constants (G CODATA 2018, nominal GM☉ and GM⊕ IAU 2015, GM☾ DE440,
  radii IAU 2015 and NASA, au IAU 2012, ISS NASA); collisions (the lighter body crashes, momentum kept). Measured
  periods (passages through the starting direction, interpolated instant): Earth 365.26 d (true 365.256 d), Moon
  27.34 d (true 27.322 d), ISS 92.9 min, comet 671.0 d; energy and angular momentum conserved to 10⁻¹⁴. Checked by an
  independent SageMath integration (DOP853, tolerance 10⁻¹³): same periods to 2 × 10⁻⁶.
- **Settings**: gravity force (blue) and velocity (green) arrows, paths, grid with the square size, measuring tape
  (real distance), gravity on/off (each body moves off in a straight line), masses of the Sun, the Earth and the Moon
  (0.5 to 2), “Moon seen from the Sun”; Step, Rewind (positions and velocities of the last start), Clear paths buttons;
  time in Earth days.
- **Mouse and finger**: drag a body (its satellites follow; time is paused while holding it), pull the tip of a green
  arrow to change the velocity, drag the ends of the tape; always active, no prior focus needed.
- **Moon seen from the Sun**: true-geometry inset (last 60 days: the Moon follows the Earth and never loops) and the
  Moon / Earth curvature ratio curve, always positive (0.49 to 1.41): the Moon’s path always curves towards the Sun,
  which pulls it 2.2 times harder than the Earth does.
- **Values**: distances (au and million km, or km), relative speeds (km·s⁻¹), measured periods compared with the true
  ones (or with Kepler for the ISS and the comet), total energy and its change, angular momentum, tape, curvature.
- “Renaissance” theme and “Renaissance Astronomy” module; searching “gravity and orbits” or “gravité et orbites” gives
  it first; “What to see”; about page, NOTICE. One frame: 0.9 to 2.5 ms (Chromium, Firefox, WebKit, desktop and tablet).
- **Touch (all animations)**: the page scrolls again when the finger starts on the canvas (`touch-action: pan-y
  pinch-zoom`); a finger placed on an object to manipulate (body, handle, arrow, drawn slider) grabs it and the page
  does not scroll; a scene to turn (sphere, globe, Orion, Antikythera) turns with two fingers (pinch: zoom) or after a
  300 ms long press that grabs it (highlighted outline); in full screen, one finger handles everything; a “Two fingers
  to turn, one finger to scroll” hint is shown once; mouse and pen unchanged.
- **Header**: opaque on phones (a title passing under it no longer shows through); `scroll-padding-top` includes the
  notch.
- The “Moon seen from the Sun” panel is **beside** the scene (landscape) **or below it** (portrait), never over the
  motion; shared test: no animation panel overlaps another, all boxes ticked, six formats.
- Tests: mechanics bit-identical to the desktop (shared cases), periods within 0.5 % of the true ones, conservation over
  ten years at ×10 speed, free fall, straight-line motion without gravity, agreement with SageMath; animation (drag,
  arrow, tape, views, values, frame time < 5 ms); Playwright 3 engines × 3 formats (search, module, mouse and finger
  drag, playback, period, to-scale view, idle).

### 0.6.0 — 2026-10-15

Bilingual search, favourites, library, app installation; “Now” and “Live”; eclipse shadows in true geometry.

- **Bilingual search**: whatever the interface language, a search in English or in French finds the content (modules,
  animations, questions, outlines, tables, images), shown in the interface language (“saisons” → “Seasons Simulator”).
  Shared FR + EN index (titles, keywords, texts, original ClassAction titles); insensitive to accents, case, simple
  plurals and small typos (edit distance 1 or 2 depending on length); ranking title > keywords > text; matches
  highlighted; the other language’s title when that is what matches; results grouped by type. Same engine, line for
  line, as Coupole (desktop), with shared reference cases.
- **Favourites**: a star on every item (module, animation, question, outline, table, image) in lists, windows and
  pages; “My favourites” on the home page, a Favourites page (grouped by type, filter, sort), “favourites only” filter
  in the catalogue, library and search; keyboard-accessible toggle (aria-pressed). Saved in the shared backup, **format
  version 2** (version 1 read as is; web ⇄ desktop export/import; partial reset “all favourites”).
- **“My modules” becomes “Collections”**, in the background: an “Organise into collections…” button in “My
  favourites”; the navigation offers “Favourites”. Existing personal modules are kept as they are.
- **Library**: ClassAction’s original presentation; Questions, Animations, Outlines, Tables, Images tabs showing all
  the content of the type, grouped by module in the original order, with thumbnails, hover preview, module and
  “favourites only” filters; a home-page card leads to it.
- **Install the app**: offered discreetly after a first use (2nd visit or 30 s), never when already installed; Chrome,
  Edge, Opera, Samsung Internet: browser prompt captured and triggered by “Install” (banner and header button); iPhone
  and iPad (including iPad presenting itself as a Mac): illustrated “Share → Add to Home Screen” sheet; Safari 17+ on
  Mac: “File → Add to Dock”; Firefox Android: ⋮ menu; Firefox desktop: explained; “Later” (30 days) and “Don’t ask
  again”; “Install the app” section in About. Manifest completed (wide and narrow screenshots, shortcuts).
- **“Now” and “Live”** in the 19 date- or time-dependent animations: the device’s instant (absolute universal time),
  shown in its time zone; no time zone or daylight-saving error; “Live” updates the time without continuous rendering
  and stops as soon as the date is touched; “My location” only on request. Tested with emulated time zones.
- **Eclipse Shadow Simulator**: eclipse type computed in true geometry (real sizes, Moon’s distance as placed): none →
  partial → annular → total as the Moon comes closer; path width; distance compared with the extreme perigee and
  apogee (DE440, 1900–2100); the Moon’s umbra, antumbra and penumbra cones drawn; 3D view of the 5.1°-tilted orbit,
  line of nodes and Moon offset; replayed eclipses place the Moon in all views with their real geometry (JPL DE440);
  the 133 table eclipses get their type back.
- **Proton-proton chain, CNO cycle**: neutrino written νₑ (Greek letter), recognisable enlarged light particles,
  normal-size labels placed without overlap, symbol legend, centred and enlarged reaction.
- **Dragging always works** on the canvases (day-night globe included), even after a lost pointer or a setting changed
  by touch (iPad).
- Fixes: a save made in the same second as the previous one was not restored on reload; the Big Dipper clock’s “Now”
  took daylight-saving time for solar time; opening an animation right after the catalogue could leave the catalogue
  on screen (its delayed address rewrite overwrote the animation’s); the Shadow Simulator’s shared address (replayed
  eclipse, orbit position) did not place the Moon; audit: shareable address read before being rewritten (WebKit).

### 0.5.0 — 2026-10-14

Final pass: design, full audit, accessibility, privacy.

- **Phone: bottom navigation bar** (Modules, Catalogue, My modules, Progress, About) with visible labels, within thumb
  reach; the header no longer overflows at 320 px. Very large screens: the header lines up with the content column,
  slightly larger text in 4K.
- **Outlines, tables and images** in a centred reading column with the header aligned on the content; question
  figures capped in width on large screens; lighter “My progress” table on phones.
- **Question figures readable in both themes**: text placed on a dark (or light) surface automatically takes the most
  contrasting text colour (at least 3:1, checked for every variant of the 517 questions, dark and light themes, answer
  shown or not); the orange correct answer gets an outline when the background is too close (e.g. “Scale” in the light
  theme, unreadable until now).
- **Polished states**: “Not found” or “Offline” page (depending on the connection) with a way back home instead of a
  bare message; framed empty lists; loading indicator; subtle page entrance (off when reduced motion is requested); no
  more stray focus frame around the page after navigating.
- **Catalogue**: its own title (“Interactive animations”); home: “1 table”, “1 image” in the singular (and “1 result”,
  “1 setting”, “1 item”).
- **Faithful shareable addresses** (defects found by the new sweep: 41 of the 94 animations did not give back exactly
  the same values): a slider takes the value shown in its field (no hidden value finer than the display; an arrow key
  always moves by at least one unit of the field), a value set
  more finely by a preset (Mercury’s period, an exoplanet system) goes as is into the address and the memory; the
  address of an animation being left no longer overwrites the next page’s; a setting changed just before leaving the
  page is kept (it was lost within 0.35 s).
- **Faster opening of an animation**: page, texts and code loaded in parallel, title shown at once; Antikythera dials
  built progressively (no long task on opening). Lighthouse mobile: Antikythera 86 → 95, Orion in 3D 94 → 96; home 99,
  module and question 97; desktop 100.
- Consistent “Export or import” icon; brand link named “home”; “About” presents the modules.
- **Content**: question bank corrections copied in (8 modules: Renaissance, stellar properties, evolution, galaxies,
  Sun, exoplanets, giant planets, small bodies).
- **Audit**: new end-to-end tests — all 517 questions (every option of every menu, answer, hint, explanation,
  validation, saved score), every setting of the 94 animations and the shareable address, every outline, table and
  image, backup export → reset → import identical, language switched midway, offline, no rendering at rest;
  **axe-core** (WCAG 2.2 AA, contrast included) on every page type in both themes and keyboard navigation, on
  Chromium, Firefox and WebKit.
- **Privacy**: salted-hash safeguard shared by the public repositories (run in continuous integration).

### 0.4.0 — 2026-10-14

- **Module navigation** (as in ClassAction): the home page shows the **22 modules** (and two bonus modules), “My
  modules”, resuming the last question, and animations by topic. A module page has **Questions** (Warm-up, General,
  Challenge, Discussion, numbered W1, G1…, with their state ✓ ✗ •), **Animations**, **Outlines**, **Tables**,
  **Images** tabs (this module or all modules); breadcrumb everywhere.
- **517 peer-instruction questions**, after ClassAction (Apache 2.0), translated and rewritten as data: “Adapt
  question” menus (variants), new draw, vector figures, choices A–H, **Check** (attempt recorded), **Show answer**
  (the right answer flashes orange, then stays orange), hint, explanation, answer elements for discussion questions,
  “What changed from the original”, related resources **★**, previous / next question (W → G → C → D, looping), full
  screen; keys A–H, Enter, R, I, N, F, ← →. Question engine identical to the desktop (fingerprints of 8,000 instances).
- **110 outlines, 14 tables, 109 diagrams** written for Coupole (recomputed, sourced values): outlines in HTML and
  MathML, diagrams drawn in SVG by an engine that reads their description (real text measurement for margins,
  overlap check), accessible tables, free photos with **credit and licence** under each image. Floating resource
  windows (several at once, movable, resizable, Escape), **hover preview**.
- **Global FR/EN search**: questions, animations, outlines, tables, images.
- **My modules**: create, copy (including a ClassAction module), rename, delete (with undo), add or remove any
  question or resource (+ button), reorder (arrows or drag).
- **Everything saved** in the browser (IndexedDB, localStorage fallback): each animation’s settings, answers, scores
  and attempts, progress per module, My modules, preferences; common versioned format with migration, **JSON export /
  import** also read by Coupole (desktop), **reset all or part** (one animation, one module, settings, answers, My
  modules, preferences, everything) with confirmation, a copy downloaded before erasing and “Undo”; **My progress**
  page.
- **Orion in 3D remade after the Big Dipper 3D**: the main stars (Betelgeuse, Bellatrix, Meissa, the Belt, Saiph,
  Rigel, the sword) at their distances, the Earth, lines of sight, the figure on the celestial sphere; “Face-on” and
  “From the side” buttons; **M42 and IC 434 / Horsehead in volume** (M42 blister hollowed into OMC-1, Trapezium, Veil,
  Bar; IC 434 front, Horsehead pillar, edge of Orion B, NGC 2023, σ Ori), size enlarged ×12 and said so, exact
  position; no more unfolding or photographs; larger labels on contrasted boxes; still scene (no rendering at rest),
  performance test; data sheet notes translated into English (ages of Orion A, B, λ Ori, Barnard’s Loop…).
- **Spectrum Explorer**: family intensities computed every 1/8 of a type (the model’s physics, calibration
  interpolated monotonically and smoothly, PCHIP), no more plateaus or kinks (He I, He II); **teaching contrast** of
  the lines (default, stated on screen) or **realistic scale**; same setting in the Spectroscopic Parallax.
- First page: 100 KB compressed; contents loaded on demand and kept offline once opened.

### 0.3.0 — 2026-10-14

- **Orion in 3D** (new topic “Interstellar Medium and Star Formation”, between Extrasolar Planets and Milky Way): the
  constellation as we see it, then gradually unfolded in three dimensions, every star at its measured distance (from
  Tabit, 8 pc, to the Belt, around 380–400 pc) with its error bar; Orion A and B molecular clouds (3D skeletons of
  Zucker et al. 2021, spine of Großschedl et al. 2018), λ Orionis ring, Barnard’s Loop on the Orion shell (Foley et
  al. 2023), the Orion Nebula as a “blister” (bowl-shaped ionisation front, Veil, Trapezium: Wen & O’Dell 1995,
  O’Dell et al. 2009) and the Horsehead; dive towards M42 and the Horsehead with ESO and ESA/Hubble images laid on the
  sky at their exact place (CC BY 4.0, credit shown on the scene and as a link below it, images loaded on demand).
  Published distances by default for Alnilam, Mintaka, Meissa and Hatysa (unreliable own measurement), “raw measured
  distances” option; Trapezium at 388 ± 5 pc (VLBA), Gaia DR3 (402 pc) and Menten et al. 2007 (414 pc) in the data
  sheet; “enhanced colours” option (off by default). Everything is to scale except the size of the stars.
- **Generic hover data sheet**: hovering (mouse), touching (finger) or reaching with the keyboard (Tab, arrows,
  Escape) a star or a nebula opens a small sheet, never laid over the object, read by screen readers (“aria-live”
  region): names and designations, type, magnitudes, distance (pc and ly, uncertainty, unreliable measurement, other
  measurements), temperature, published radius and luminosity; the source of each value. Wired to Orion in 3D, Big
  Dipper 3D, the Big Dipper clock, heliacal rising, coordinate systems comparison and the HR diagram (321 sheets,
  SIMBAD, Gaia DR3, Hipparcos 2007, papers).
- **True star colours** (black body at T_eff → CIE 1931 → sRGB, checked with SageMath) in these animations; HR
  diagram: “colour = temperature” box; Big Dipper 3D: updated distances (SIMBAD adopted parallaxes: Merak 84.5 ly
  instead of 79.4, Alkaid 103.9 instead of 100.7…).
- **Physically based spectra** (Spectrum Explorer, Spectroscopic Parallax): line-family strengths computed with
  Saha–Boltzmann on ATLAS9 atmospheres, smooth curves per class (V, III, I) with the spectral type at the bottom and the
  temperature at the top, 133 NIST lines (the strongest named), TiO and CH bands degraded to the red, coloured Planck
  continuum (CIE 1931); G2 V = 5,770 K (Mamajek 2022); the class changes the spectrum. Extrapolated cases (atmosphere
  outside the grid, clamped or interpolated calibration) and the former absolute-magnitude calibration flagged on
  screen; legend moved above the graph when space is short.
- **Typography rule everywhere**: SI units with exponents (km·s⁻¹, m·s⁻², W·m⁻², g·cm⁻³), “−” minus sign, thin
  thousands spaces, powers of ten as superscripts, formulas with stretchy delimiters, word subscripts upright (λ_max,
  a_int); formatter shared with the desktop application and the resources; test on every displayed text.
- **Texts fully re-exported from Coupole** and references regenerated: the Milky Way, the day-night simulator (two
  “at the North / South Pole” lines) and the eclipse shadows simulator use the desktop keys and texts.
- **Measurements**: see PROGRESSION.md.

### 0.2.0 — 2026-10-14

- **The Antikythera Mechanism in 3D** (“Ancient astronomy” topic): a 93rd animation, added to the 92 after
  ClassAction, adapted from [Anticythere3D](https://github.com/ARP273-ROSE/Anticythere3D), by the same author. Same
  tooth counts (Freeth et al. 2006, 2008), same exact ratios, same arbor layout, same dials engraved in Greek, same
  tests; key ratios checked again with SageMath (Metonic 235/19, Saros 223 lunations, Callippic 1/76, exeligmos
  235/12711, sidereal Moon 254/19). Crank grabbed with a finger or the mouse, animated playback; date, Egyptian
  calendar, zodiac, Moon phase on the half-silvered ball, Cosmos planets (Freeth et al. 2021), Metonic and Saros
  spirals with their pointer and eclipse glyphs; closed or open machine, exploded levels, front, back or
  three-quarter view; hovering or tapping a gear: name, teeth, ratio, function; link to the full application.
  Canvas 2D without WebGL: orthographic projection, quaternion camera with safeguards, painter’s algorithm, dials
  cached according to the zoom (0.4 to 1.2 ms per frame on an emulated phone). Values identical to the desktop
  application, character for character.
- **Panel titles** no longer spill onto the neighbouring panel (Phases of Venus, Copernican and Ptolemaic, and 20
  other animations, on a phone or a narrow window): two lines, short form or “…”, full title in the accessible label
  and in a tooltip; unit and Playwright tests (phone, three engines).
- **Three views of a spectrum**: the opaque bulb in front of the cloud gives a continuous spectrum (not absorption
  lines); the order along the line of sight decides; telescope and label out of the bulb’s halo.
- **Day-night simulator**: opens on the 3D globe (a remembered choice is kept).

### 0.1.0 — 2026-10-14

First version of Coupole Web, the browser version of Coupole’s astronomy animations.

- All 92 ClassAction animations, each with its page and its « What to look for » text.
- Rendering: celestial bodies as shaded spheres (terminator, limb darkening, Sun halo), labels placed without overlap,
  typeset formulas (MathML, STIX Two Math font), Natural Earth 1:50m coastlines; dragging follows the finger;
  per-animation help; eclipses of the table can be replayed in the shadow simulator; polar views (North Pole, South Pole)
  and a 3D globe that turns in any direction in the daylight simulator, with exact terminator and twilights;
  Milky Way rotation curve from the McMillan (2017) model with the Eilers et al. (2019) measurements and the galkin
  compilation, face-on Galaxy with bar and arms from Reid et al. (2019).
- Foundation: Vite, strict TypeScript, Canvas 2D without framework; faithful transposition of Coupole’s
  « Animations » module (a QPainter-like painter, the same sphere projections, the same exact-value settings).
- Computations transposed from Coupole’s Python and checked against its values (more than 4,000 cases, 10⁻⁹
  relative); each animation displays the same values as the desktop application, character for character, in French
  and English.
- Interface: catalogue by topic with accent-insensitive search, thumbnails drawn by the animations, a page per
  animation (description, what to look for, settings), shareable address per animation and settings, remembered
  settings; soft dark, light or automatic theme; French and English.
- Canvas: high-density screens, drawn only when something moves, paused when the tab is hidden; mouse, finger and
  pen (drag, pinch-zoom, wheel, long press), keyboard; reduced motion honoured.
- Progressive web app: manifest, icons, service worker (fully offline, update offered).
- Security: static site, no request to any other site, no tracker, strict content security policy, subresource
  integrity, minimal dependencies, Dependabot, actions pinned by hash.
- Tests: Vitest (computations, animations, repository privacy), Playwright (Chromium, Firefox, WebKit; phone, tablet,
  desktop), weight budget.
