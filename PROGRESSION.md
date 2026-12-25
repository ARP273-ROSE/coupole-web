# Progression de Coupole Web

Version navigateur des animations d’astronomie de Coupole (module « Animations » de l’application de bureau, d’après
ClassAction, University of Nebraska-Lincoln Astronomy Education, Apache 2.0).

## État courant

- 22/10/2026 : plus de `viewport-fit=cover` — iOS 27 floutait le haut de l'application installée
  (la page passait sous la barre d'état). Ne pas le remettre.

- Socle complet : catalogue, fiche, toile, réglages, adresse partageable, mémoire, thèmes, langues, PWA hors ligne,
  sécurité, tests, CI, déploiement GitHub Pages.
- Animations disponibles : **95** — les 92 de ClassAction, la machine d’Anticythère (0.2.0, adaptée d’Anticythere3D),
  Orion en 3D (0.3.0, propre à Coupole) et Gravité et orbites (0.6.1, d’après PhET), toutes vérifiées contre les références de Coupole (réglages et valeurs
  affichées, FR et EN, références régénérées en entier depuis Coupole 0.5.0), chacune avec son texte « Ce qu’il faut
  voir ».
- 0.3.0 : spectres sur bases physiques, Orion en 3D, fiche au survol générique, couleur vraie des étoiles, règle
  typographique (unités SI, signe moins, délimiteurs extensibles) sur tous les textes affichés.
- 0.6.1 : **95ᵉ animation « Gravité et orbites »**, d'après la simulation PhET « Gravity and Orbits » (University of
  Colorado Boulder ; idée et fonctions seulement, code, dessins et textes propres, licences PhET vérifiées et citées
  dans NOTICE) ; thème Renaissance, module « L'astronomie de la Renaissance ».
- 0.6.0 : recherche bilingue (FR/EN, accents, pluriels, fautes, surlignage), favoris, bibliothèque, collections,
  installation de l'application, « Maintenant » / « En direct », ombres d'éclipse en vraie géométrie + vue 3D.
- 0.5.0 : passe finale (barre de navigation en bas sur téléphone, contraste automatique des figures, états
  introuvable / hors ligne, audit de bout en bout exhaustif, axe-core, garde-fou de confidentialité à empreintes salées).
- 0.4.0 : navigation par les 22 modules de ClassAction (+ 2 bonus), 517 questions, 110 fiches, 14 tables, 109
  schémas, 58 images ; recherche globale FR/EN ; Mes modules ; sauvegarde de tout (IndexedDB, export/import commun
  avec le bureau, réinitialisation tout ou partie) ; Orion en 3D refaite sur le modèle de la Grande Ourse 3D avec M42
  et IC 434 en volume ; intensités des spectres sur grille fine (PCHIP) et contraste pédagogique.
- Lighthouse 13 (0.5.0 ; mobile / bureau) : accueil 99/100, module 97/100, question 97/100, Anticythère 95/100,
  Orion en 3D 96/100 en performances ; accessibilité, bonnes pratiques, référencement 100 partout. Première page
  102,5 Ko compressés (limite 150).

## Méthode de transposition

1. Lire `coupole/modules/anim/animations/<module>.py` dans le dépôt de Coupole.
2. Écrire `src/anim/animations/<module>.ts` (même nom de module, même classe, mêmes clés de réglages et de textes) :
   - réglages par `this.curseur / coche / choix / bouton / saisie` (mêmes bornes, défauts, décimales, unités) ;
   - dessin par le peintre (`src/noyau/peintre.ts`, sémantique de QPainter), `dessin.ts`, `scenes.ts`, `graphe.ts` ;
   - arrondis et modulos de Python par `src/noyau/py.ts` (`pmod`, `pround`, `proundn`, `fixe`…).
3. `npm test` : le test `tests/unit/animations.test.ts` compare réglages et valeurs affichées à ceux de Coupole
   (`tests/references/animations.json`), au caractère près, en français et en anglais, puis dessine l’animation dans
   quatre formats et deux thèmes, souris comprise.
4. Ajouter le texte « Ce qu’il faut voir » (FR, EN) dans `src/i18n/a_voir.ts` ou `a_voir_suite.ts` (un test vérifie
   que les 94 en ont un).

Régénérer les fichiers tirés de Coupole (quand Coupole change) :

```sh
python3 outils/exporter_coupole.py CHEMIN_DE_COUPOLE            # textes, catalogue, données, images d'Orion, références communes
python3 outils/references_calculs.py CHEMIN_DE_COUPOLE          # références des calculs
QT_QPA_PLATFORM=offscreen python3 outils/references_animations.py CHEMIN_DE_COUPOLE   # (PyQt6 requis)
```

## Choix graphiques

À reprendre à l'identique dans l'application de bureau Coupole (le web sert de référence).

### Palette (`PALETTES` dans `src/noyau/dessin.ts`, identique à Coupole)

Thème sombre par défaut ; « auto » suit le système. Les dégradés des astres partent de ces couleurs.

| clé | sombre | clair |
|---|---|---|
| `fond` | `#1B1F26` | `#FBFBF8` |
| `texte` | `#D9DDE2` | `#2E333B` |
| `doux` | `#A3ABB6` | `#646C77` |
| `grille` | `#4A525E` | `#C9CED4` |
| `sphere` | `#2A3240` | `#E6ECF2` |
| `ciel` | `#2C4A6B` | `#BFD7EE` |
| `sol` | `#3E5B3A` | `#A9C79B` |
| `horizon` | `#7FA36F` | `#4E7A3E` |
| `equateur` | `#6FA8DC` | `#2F6FAF` |
| `ecliptique` | `#E8A85C` | `#C2701C` |
| `meridien` | `#C9A0DC` | `#8A4FA6` |
| `soleil` | `#FFD25A` | `#C08400` |
| `lune` | `#D8D8D0` | `#8C8C84` |
| `terre` | `#4F86C6` | `#2F6FAF` |
| `mars` | `#E07050` | `#B8452C` |
| `etoile` | `#FFFFFF` | `#2E333B` |
| `accent1` | `#F2C14E` | `#B07A00` |
| `accent2` | `#7CC4E8` | `#1F7AA6` |
| `accent3` | `#F28C8C` | `#B5403C` |
| `ombre` | `#000000` | `#000000` |
| `nuit` | `#0E1218` | `#5A6270` |
| `arc1` | `#A99BFF` | `#4B3FC9` |
| `arc2` | `#FF8F87` | `#C0392B` |
| `umbra` | `#05070A` | `#1B1F26` |
| `penombre` | `#9AA6B6` | `#5A6270` |

### Corps célestes (`astre()` dans `src/noyau/dessin.ts`)
- Le Soleil, la Lune, la Terre et Mars (clés de couleur `soleil`, `lune`, `terre`, `mars`) sont dessinés en sphères dès
  3,5 px de rayon ; en dessous, disque plein. Les autres couleurs (repères, points) restent des disques plats.
- Volume : dégradé radial dont le foyer est décalé de 0,42 r vers la lumière ; arrêts 0 → couleur éclaircie (122 %,
  132 % si un Soleil éclaire), 0,55 → couleur de base, 1 → couleur assombrie (70 %, 62 % éclairée) : le limbe est assombri.
- Lumière : vers le dernier Soleil dessiné dans le même panneau (oublié à chaque `cadre()` et à chaque image) ; sans
  Soleil, lumière d'en haut à gauche (−0,55 ; −0,83) et pas de terminateur.
- Terminateur : quand le Soleil est connu, voile « nuit » en dégradé linéaire le long de la direction du Soleil
  (transparent jusqu'à 0,47, 62 % à 0,56, 80 % au limbe opposé) : le diamètre perpendiculaire au Soleil sépare jour et nuit.
- Soleil : limbe assombri (centre 118 %, 0,65 → base, bord 78 %) et halo discret (28 % d'opacité → 0) jusqu'à
  r + min(0,9 r ; 26 px).
- Phases de la Lune (`phase_lune`) : terminateur exact (ellipse) inchangé ; la partie éclairée reçoit le même volume
  (foyer côté Soleil).

### Étiquettes sans chevauchement (`texte(..., { fond: true })`, `etiquette()`)
- Toute étiquette à cartouche passe par un placeur commun à l'image : si sa place est prise (autre étiquette, petit
  objet de rayon ≤ 24 px, texte déjà écrit, bord de la toile), elle essaie 24 positions autour de son point d'accroche
  (en haut à droite, en bas à droite, en haut à gauche, en bas à gauche, dessus, dessous, droite, gauche, sur trois
  distances) et prend la première libre, sinon la moins encombrée (coût : recouvrement d'étiquettes × 4, d'objets × 1,
  hors toile × 8, plus 0,02 × déplacement).
- Une étiquette déplacée est reliée à sa place d'origine par un trait de rappel (0,9 px, 55 % d'opacité, couleur de
  l'étiquette). Cartouche : fond du thème à 78 %, coins de 4 px.
- Les textes sans cartouche ne bougent pas mais sont des obstacles ; un texte qui déborde à peine de la toile est ramené
  dedans ; un texte plus large que la toile est réduit (8 px au moins).
- Test : `tests/unit/animations.test.ts` vérifie, pour les 92 animations, quatre formats et trois images, qu'aucune
  boîte d'étiquette n'en recouvre une autre (plus de 15 %) ni ne sort de la toile.

### Titres de panneaux (`cadre()` dans `src/noyau/dessin.ts`)
- Un titre ne dépasse jamais de son panneau (largeur utile = largeur du panneau − 24 px) : en entier sur une ligne s'il
  tient ; sinon sur deux lignes, coupé entre les mots, si le panneau a au moins 150 px de haut ; sinon sa forme courte
  (`titreCourt` : sans les parenthèses, puis sans ce qui suit « : »), sur une ou deux lignes ; sinon coupé par « … ».
  Police du titre : 0,95 × la base, gras ; le contenu du panneau descend d'autant de lignes.
- Le titre complet reste lisible : ajouté au libellé accessible de la toile (`aria-label`), et en infobulle seulement
  au survol d'un titre abrégé (aucune autre infobulle sur la toile). Les titres sont des obstacles pour le placeur.
- Tests : unitaire (92 animations, cinq formats dont 300 × 640, deux langues : chaque titre dans son panneau, aucun
  recouvrement) et Playwright téléphone (trois moteurs, 92 animations, mêmes contrôles sur `data-titres`).

### Trois vues d'un spectre (Kirchhoff)
- Le spectre suit l'ordre le long de la visée : distances d'entrée dans le nuage et dans l'ampoule ; l'ampoule est
  opaque (la visée s'arrête sur elle). Absorption seulement si le gaz est traversé avant l'ampoule ; ampoule devant le
  nuage : continu. Télescope sur un cercle de rayon 5,6 (au lieu de 4,6) : son tube (0,9) reste hors du halo de
  l'ampoule (3,2 + 2,2 × 0,55 = 4,41) ; étiquette à l'extérieur du cercle, repliée au-dessus du télescope si elle
  sortirait du panneau, halo réservé pour le placeur. Valeurs de référence inchangées (180° : absorption ; 318°, visée
  de l'ampoule : continu).

### Formules
- Pages : MathML Core natif (aucune bibliothèque) ; fractions empilées, exposants et indices, radicaux, variables d'une
  lettre en italique, mots (sin, log, TSL) et majuscules grecques droits, petite espace avant une fonction.
  Police STIX Two Math auto-hébergée (sous-ensemble woff2 de 96 Ko, chargé seulement quand une formule s'affiche).
- Les formules des textes de Coupole sont reconnues (liste dans `src/app/texte_riche.ts`, ou `$…$`) ; une valeur qui
  n'est qu'une relation (« 1/S = 1/E − 1/P ») est rendue entière, mais pas un résultat avec unité (« 33 al »).
- Écriture : « a/b » collé lie plus fort que « a b / c d » espacé (tout le produit sur tout le produit) ; R☉, M⊕ :
  le symbole est un indice ; v_r, R_* : indices.
- Toile : même analyseur, même mise en forme (`dessin.formule`), pour les formules dessinées dans les animations.

### Interaction
- Glisser une sphère : le point sous le doigt suit le doigt (vers la droite, la face visible part vers la droite ; vers
  le bas, elle descend), au rythme de 1 radian par rayon de sphère, compensé par 1 / cos(hauteur) en azimut (borné).
- Toucher (0.6.1) : `touch-action: pan-y pinch-zoom` sur la toile ; au pointerdown tactile, `Scene.saisir` appelle
  `presser` : un objet saisi (`saisie_scene()` faux) bloque le défilement (touchstart et touchmove empêchés, écouteurs
  non passifs ; pointerdown arrive avant touchstart) ; une scène à tourner (`_glisse` est une Vue3D, ou
  `scene_tenue` posé par Anticythère et le globe du jour-nuit) est relâchée aussitôt : un doigt fait défiler ; appui
  long de 300 ms sans bouger → saisie (classe `saisie` : contour `accent` 3 px, vibration 8 ms) ; deux doigts → milieu
  des doigts = rotation, écart = zoom autour du point de départ ; plein écran (`document.fullscreenElement`) : un doigt
  manipule tout (`touch-action: none`) ; aide « Deux doigts pour tourner… » une fois (`coupole-web:aide-deux-doigts`,
  bulle 4 s en bas de la scène). Souris et stylet : inchangés. Tests : `tests/e2e/toucher.spec.ts` (décision par
  événements synthétiques Chromium et WebKit, défilement réel par CDP sur Chromium téléphone, deux doigts, appui
  long) ; `maintenant.spec.ts` : le globe au doigt après appui long.
- En-tête opaque sur téléphone (`--fond`) ; `scroll-padding-top` = en-tête + encoche + 12 px.
- Aide : propre à chaque animation (texte « souris » de Coupole s'il existe, sinon selon qu'elle a une sphère à tourner
  et/ou des objets à déplacer), en petit sous la scène et dans la fiche ; jamais d'infobulle sur la toile.
- Panneaux : tout ce qui est dessiné dans un panneau y est découpé (rayons du Soleil des saisons : du bord du panneau
  jusqu'au limbe).

### Cartes et globes
- Côtes : Natural Earth 1:50m (ne_50m_land, domaine public), Douglas-Peucker 0,07°, îles de moins de 0,25 degré carré
  omises, bords artificiels (méridien ±180°, pôle Sud) retirés ; 65 Ko compressés, chargées à la demande.
- Projection équirectangulaire gardée pour le simulateur jour-nuit et les antipodes (terminateur exact, et
  correspondance linéaire entre le doigt et la latitude-longitude).
- Simulateur jour-nuit, réglage « Projection » : équirectangulaire (par défaut), pôle Nord, pôle Sud. Vue polaire :
  azimutale équidistante centrée sur le pôle (ρ proportionnel à la distance au pôle), bord à l'équateur ou 30° au-delà
  (les deux tropiques visibles) ; vu du pôle, l'est tourne dans le sens direct ; méridiens tous les 15° (30° plus
  marqués), parallèles tous les 15° ; équateur plein, tropiques (`accent1`) et cercles polaires (`accent2`) en
  pointillé ; Soleil au zénith marqué s'il est dans le disque ; longitudes 0°, 90° E, 180°, 90° O au bord.
- Par défaut la Terre tourne sous un terminateur fixe (méridien du point subsolaire en bas au Nord, en haut au Sud :
  midi en bas) ; « Terminateur tournant » fixe la carte (Greenwich en bas au Nord, en haut au Sud).
- Nuit et crépuscules (civil, nautique, astronomique, mêmes opacités que la carte plane : 55 %, 25 %, 20 %, 15 %) :
  pour chaque méridien, la latitude exacte où h = 0 (ou −6°, −12°, −18°), bornée au bord ; cela forme une boucle
  autour du pôle, sans artefact au pôle. La nuit est l'intérieur de la boucle si elle contient le pôle (δ☉ < 0 au
  Nord, δ☉ ≥ 0 au Sud), sinon l'anneau entre la boucle et le bord (remplissage pair-impair). Au solstice, la boucle
  est tangente au cercle polaire (test unitaire).
- Les côtes Natural Earth déjà chargées sont reprojetées, coupées quand elles sortent du disque.
- Quatrième projection « globe 3D (vue de l'espace) » : orthographique, Canvas 2D. Orientation = matrice de rotation
  (repère terrestre → vue, lignes est / nord / verticale), réorthonormalisée après chaque glisser. Glisser : rotation
  « boule de commande » autour de l'axe du plan de l'écran perpendiculaire au mouvement, d'angle |d| / r (le point
  sous le doigt suit le doigt, dans tous les sens) ; inertie légère (×0,9 par image, arrêt sous 0,3 px). Double-clic :
  recentrer sur le point subsolaire, nord en haut. Clic droit / appui long : placer l'observateur. Pincer et molette :
  le zoom commun de la scène. Vue de départ : 25° N, 50° à l'ouest du point subsolaire (le terminateur est visible).
- Sans « terminateur tournant », la Terre tourne sous un Soleil fixe dans la vue ; avec, le globe reste fixe.
- Toutes les lignes (graticule 15°/30°, côtes, équateur, tropiques et cercles polaires en pointillé, étiquetés à leur
  point visible le plus à droite) sont coupées au limbe au point exact de traversée (interpolé, ramené sur le cercle).
- Nuit et crépuscules : calottes exactes {p · s < −sin h} ; contour = arc visible du petit cercle + arc de limbe du
  côté de la calotte (ou disque entier, ou disque moins le cercle), remplissage pair-impair.
- Rendu : atmosphère fine (anneau `ciel` 55 % → 0 de 0,98 r à 1,06 r), sphère en dégradé radial centré vers le point
  subsolaire (135 % → base → 60 %), voile nuit progressif vers l'antipode du Soleil (jusqu'à 30 %), axe des pôles en
  option (partie derrière le globe en pointillé, N marqué), point subsolaire, flèche « vers le Soleil » au bord.
- Coût de calcul mesuré par un test : moins de 5 ms par image.
- Garde-fous (bogue « globe devenu un disque bleu vide » en glissant pendant la lecture) : chaque glisser est validé
  (entrées finies, rayon > 0) et le résultat doit être une vraie rotation (finie, orthonormée, déterminant +1),
  sinon il est ignoré ; une orientation invalide est remplacée par celle du départ avant le dessin ; une seule lancée
  d'inertie à la fois ; les vues 3D (`Vue3D.regler`) ignorent un angle non fini ; un réglage n'accepte jamais une valeur
  non finie (rien de tel dans l'adresse ni dans le navigateur). Tests : 1 000 glissers aléatoires en lecture avec
  élan et entrées aberrantes, 60 glissers en lecture dans chacune des 92 animations, et glissers rapides en lecture
  dans Chromium, Firefox et WebKit (globe, sphère, orbites) : image jamais vide.

### Simulateur des ombres d'éclipse (refait en 0.6.0 ; `src/calc/eclipses_geo.ts`, `ombres.ts`)
- Vraie géométrie : Soleil à l'infini (rayons parallèles), axes d'ombre parallèles à Soleil–Terre ; Lune repérée par
  (x le long de l'axe, y nord, z hors du plan), km. Type : `eclipses_geo` (Soleil : ombre de la Lune au plan central
  et au point de surface le plus proche → totale / hybride / annulaire, partielle si seule la pénombre touche ;
  largeur = diamètre de l'ombre à la surface ; Lune : règle de Danjon, rayon de la Terre + 1 %, celle des tables de la
  NASA — Chauvenet 2 % classait à tort la pénombrale du 29/09/2042). Constantes : R☉ 695 700, R⊕ 6 378,137, R☾
  1 737,4 km.
- Vue de côté (62 % de la largeur, ou 58 % de la hauteur si étroit) : kx = 384 400 km / (0,3 × largeur) le long de
  l'axe, ky = R⊕ / rt avec rt = 9–24 px (7,5 % de la hauteur) en travers ; Soleil = bord de disque `soleil` (rayon 0,9 h)
  et rayons horizontaux `soleil` 25 % ; cônes : pénombre `penombre` 20 %, ombre `umbra` 85 %, antombre contour
  `accent1` pointillé + fond 12 % ; Lune hors du plan de la figure (|z| > R⊕) : 45 % d'opacité. Étiquette du type
  d'éclipse en haut à droite (`accent3`). Échelle indiquée dans les valeurs.
- Vue 3D (38 %) : `Vue3D(215, 22)`, rayon de l'orbite min(0,42 l, 0,4 h) ; plan Terre–Soleil `ecliptique` 7 %, axe
  Soleil–Terre `soleil` pointillé + flèche « vers le Soleil », orbite `lune` 1,3 px inclinée de 5,145° (vraie
  inclinaison), ligne des nœuds `meridien` pointillé + « nœud ascendant », Lune et son fil vertical (`accent2` au
  nord, `accent3` au sud). Glisser = tourner (zone rotative), Lune et Terre restent saisissables dans la vue de côté.
- Curseurs : position sur l'orbite (0 = nouvelle lune, 180 = pleine lune), angle Soleil – nœuds (0 / 180 : saison
  d'éclipses) ; la Lune garde sa distance. Rejeu : géométrie DE440 de chaque éclipse au maximum (instant, d, gamma,
  position et vitesse dans le plan fondamental : `donnees/genere/eclipses_geometrie.json`, positions astrométriques
  pour le Soleil, apparentes pour la Lune comme les tables de la NASA), instant ∈ [−1, 1] = ± (R⊕ + pénombre) / v ;
  les trois vues suivent ; le type au maximum est celui de la table (133 / 133, testé). Distances extrêmes de la Lune
  (DE440, 1900–2100) : 356 375,3 km (4/01/1912), 406 711,7 km (9/01/1921).

### Gravité et orbites (0.6.1 ; `src/calc/gravite.ts`, `src/anim/animations/gravite_orbites.ts`)
- Origine : simulation PhET « Gravity and Orbits » (PhET Interactive Simulations, University of Colorado Boulder),
  montrée en cours. Licences vérifiées le 15/10/2026 (phet.colorado.edu/en/licensing) : simulations CC BY-NC 4.0
  depuis le 29/03/2026 (CC BY 4.0 avant), code MIT ou GPL (dépôt actuel non public), « PhET » marque déposée. Rien
  n'est copié (ni code, ni image, ni texte, ni logo) : seules l'idée et la liste des fonctions sont reprises ; crédit
  « D'après la simulation PhET « Gravity and Orbits » (University of Colorado Boulder) » sous le titre, dans la fiche, à
  propos, README et NOTICE.
- Mécanique (jumeau `gravite_meca.py` du bureau, nombres identiques au bit près, cas `tests/references/gravite_cas.json`
  par `outils/cas_gravite.py` de Coupole) : N corps plans, Yoshida d'ordre 4 (coefficients SageMath écrits en
  décimal), pas = 0,01 × min √(r³ / G(m₁ + m₂)), 20 000 pas au plus par appel ; collisions aux rayons réels (le plus
  léger s'écrase, quantité de mouvement gardée) ; périodes = passages par la direction de départ vue du primaire
  (produit vectoriel qui change de signe, produit scalaire > 0, instant interpolé), T = t_n / n ; seules des
  opérations + − × ÷ √ dans le calcul (aucune fonction transcendante : JavaScript et Python arrondissent pareil) ;
  `Math.hypot` évité dans les valeurs (√(x² + y²) explicite).
- Constantes : G CODATA 2018 ; GM☉, GM⊕, R☉, R⊕ nominaux UAI 2015 B3 ; GM☾ DE440 ; R☾, demi-grand axe 384 400 km, année
  et mois sidéraux NASA ; ua UAI 2012 ; ISS 419 725 kg à 415 km. Scénarios Soleil–Terre, Terre–Lune, Terre–ISS : orbites
  circulaires (quantité de mouvement totale nulle). Soleil–Terre–Lune et libre : **état réel du 1/01/2026 0 h TDB**
  (DE440, `outils/verif_anim/etat_initial_gravite.py` de Coupole, python-lab) : chaque orbite est ramenée dans
  l'écliptique par une rotation autour de sa ligne des nœuds (une projection, z oublié, raccourcissait la Lune :
  26,99 j) ; une Lune circulaire de Kepler dans le champ de marée du Soleil donnait 27,05 à 27,81 j selon la phase.
- Vérification SageMath (`outils/verif_anim/gravite_orbites_verif.sage` → `tests/references/gravite_orbites_sage.json`,
  DOP853 tolérance 10⁻¹³, mêmes conditions initiales à 120 bits) : Terre 365,2563 j (S–T), 365,2571 j (S–T–L), Lune
  27,3382 j (S–T–L), 27,2846 j (T–L, Kepler), ISS 92,867 min, comète 670,97 j ; notre intégrateur : écart ≤ 2 × 10⁻⁶.
  Accélération de la Lune par le Soleil / par la Terre : 2,198 (> 1 : trajectoire toujours concave vers le Soleil).
- Vue : L = 0,44 × min(l, h) pour D (1 ua ; 384 400 km ; R⊕ + 415 km ; libre 1,6 ua centrée à 0,9 ua) ; y vers le haut.
  « Modèle » : rayons = fraction de L (Soleil 0,14, Terre 0,055, Lune 0,028 ; T–L : 0,16 et 0,06 ; ISS : Terre réelle
  0,94, station 0,06 ; libre 0,10 / 0,045 / 0,024 / comète 0,03) et écart Terre–Lune × 0,2 ua / 384 400 km = ×78 ;
  « À l'échelle » : vrais rayons (1,5 px au moins, anneau de 7 px 45 % autour d'un astre de moins de 3 px). Passage :
  t ∈ [0, 1] sur 0,9 s par requestAnimationFrame (QTimer 16 ms au bureau), adouci t²(3 − 2t), rayons et écart
  interpolés en logarithme ; plus aucune image une fois arrivé. Les valeurs ne dépendent que de la vue visée.
- Couleurs : astres `soleil` / `terre` / `lune` (sphères), ISS `texte` (module `doux`, ailes `equateur` 85 %), comète
  `accent2` + queue anti-solaire (1,2 px au moins, 45 %, longueur 0,12 L × (1 ua / d)², bornée à 0,5 L) ; traces même
  couleur 1,2 px 55 % (≤ 1 500 points dessinés par corps) ; force `equateur` 2,2 px (échelle propre à chaque corps :
  0,22 L au départ) ; vitesse `horizon` 2,2 px (échelle commune : vitesse du corps de référence = 0,3 L) + poignée
  cercle 6 px ; flèches bornées à 0,9 L ; ruban `accent1` 2 px, bouts 6 px à 35 % ; grille `grille` 0,7 px 55 %, carreau
  ≥ max(36 px, 0,22 L) parmi 0,01…5 ua ou 1-2-5 × 10ⁿ km, écrit en bas à gauche ; temps en haut à droite ; rapports
  d'agrandissement dessous (85 %, `doux`).
- Étiquettes : nom de chaque astre par le placeur commun ; à l'échelle, Terre et Lune confondues (moins de r + 3 px)
  → une seule étiquette « Terre et Lune (un seul point) » ; pas d'étiquette sur un astre qui remplit la vue.
- Panneau « Lune vue du Soleil » (case, scénarios à trois corps) : jamais par-dessus la scène — à droite (40 % de la
  largeur) si la toile est en paysage (l ≥ 1,15 h), sinon dessous (40 % de la hauteur) ; haut : chemins héliocentriques des 60 derniers jours, même échelle en x et y, Soleil en bas
  (Terre `terre` 3 px 50 %, Lune `lune` 1,4 px) ; bas : rapport des courbures κ_Lune / κ_Terre (vitesse et
  accélération relatives au Soleil), ligne 0 `accent3` pointillée, ligne 1 `grille` — toujours entre 0,49 et 1,41.
- Interaction : glisser un astre (ses satellites Lune et ISS suivent, temps suspendu pendant la saisie, mesures
  reprises et traces effacées au relâcher, nouveau « départ ») ; bout de flèche verte (10 px) ; bouts du ruban ; ordre
  de prise : poignées de vitesse, ruban, astres du plus petit au plus grand ; « Retour » : état au dernier départ
  (lecture lancée ou modification), masses des curseurs gardées.
- Mesures (NAS chargé) : image 0,9–1,1 ms Chromium, 1,7–2,5 ms WebKit, 2,1–6,7 ms Firefox (headless) ; test unitaire
  < 5 ms par image (meilleure de 6 séries de 10, tous scénarios, toutes cases, lecture ×10).

### Chaîne proton-proton, cycle CNO (0.6.0)
- Particules légères agrandies à 10 px de rayon au moins (légende : « pas à l'échelle ») : positon = sphère `accent2`
  marquée « + » (gras 115 %), neutrino νₑ = trait `doux` 1,4 px pointillé + flèche, photon γ = onde `soleil` 2,2 px
  (3 périodes sur 4,2 r) + flèche ; étiquettes par `etiquette()` (placeur commun, trait de rappel), taille normale.
- Réaction centrée (centre − 8 px), noyaux s = min(l, h) / 10,5, écartement min(0,36 l, 0,32 h) ; légende 82 % en haut
  à gauche.

### Courbe de rotation de la Voie lactée
- Courbe : modèle de masse de McMillan (2017, arXiv:1608.00971 ; bulbe, disques d'étoiles mince et épais, gaz HI et
  H2, halo NFW), calculé avec galpy (`McMillan17`) dans le plan, de 0,05 à 25 kpc tous les 0,05 kpc, total et par
  composante (bulbe `accent3`, disques `equateur`, halo `arc1`, en tirets ; total `accent1`, 2,6 px), interpolation
  linéaire ; R0 = 8,21 kpc et v0 = 233,1 km/s du modèle (v_c(R0) calculée : 233,2 km/s). Plus de cassure : la courbe
  est lisse et physique. Vérifications SageMath (`outils/voie_lactee_verif.sage`) : vitesse du halo NFW et masse du
  bulbe retrouvées à 1,3 × 10⁻⁴ et 5 × 10⁻⁵ près.
- Mesures avec barres d'erreur : Eilers et al. (2019), table 1 (5,27 à 24,82 kpc, erreurs asymétriques), points
  `texte` ; compilation galkin (Pato & Iocco 2017) recalculée pour R0 = 8,21 kpc, v0 = 233,1 km/s, de 2 à 5,25 kpc par
  intervalles de 0,25 kpc (moyenne pondérée, barre = dispersion), points `accent2`.
- Courbe képlérienne : v = √(G M(<R) / r) pour r ≥ R, M(<R) = masse du modèle dans la sphère de rayon R (galpy,
  tous les 0,5 kpc, interpolée en log) ; elle part donc un peu sous la courbe (le disque n'est pas sphérique).
- Valeurs : masse « dynamique » v²R/G (comme Coupole) et, en plus, masse du modèle dans la sphère de rayon R.
- Galaxie vue du pôle Nord galactique, à l'échelle (disque de 25 kpc, anneaux tous les 5 kpc), Soleil en haut à
  R0 = 8,21 kpc, l = 90° à droite, rotation horaire (flèche au Soleil) ; lueur du disque exponentielle ; barre longue
  de Wegg et al. (2015) : demi-longueur 5,0 kpc, à 30,5° de la ligne Soleil–centre (milieu de 28–33°), extrémité
  proche du côté l > 0, épaisseur schématique (rapport 0,3) ; bras de Reid et al. (2019), table 2 : spirales
  log-périodiques ln(R/R_kink) = −(β − β_kink) tan ψ (ψ< avant le coude, ψ> après), β compté depuis la direction du
  Soleil vers l = 90°, tracées en trait plein sur la plage d'azimut des mesures et prolongées en estompé (entre 2,8 et
  17 kpc) ; largeur de bande = 2 × la largeur 1σ publiée. Norma et bras extérieur `arc2`, Scutum–Centaure `accent2`,
  Sagittaire–Carène `arc1`, Persée `equateur`, bras local `accent1`, bras de 3 kpc `accent3`. Cercle du rayon choisi en
  pointillé `accent3`.
- Coupole 0.4.1 a repris ce modèle : les références de la Voie lactée sont de nouveau celles du bureau (régénérées en
  0.3.0, clés `composantes` et `mesures`, textes `anim_milkywayrotationalvelocity_*`).

### Machine d'Anticythère (`src/calc/anticythere.ts`, `src/anim/animations/anticythere.ts`)
- Données et calculs repris d'Anticythere3D 1.3.1 (même auteur) sans changement : dents, trains (fractions exactes),
  `gear_angles`, tenon-fente (ε = 1,1 mm, r = 9,6 mm), implantation des 15 arbres et 16 étages, éclatement le long des
  arbres (`level_z`, `arbor_span`), cadrans (`dialface.py` : rayons, graduations, inscriptions, glyphes du Saros).
  Ajouts : vitesse exacte de chaque roue (`GEAR_RATES`, testée contre la dérivée de `gear_angles`), calendrier égyptien
  par l'ère de Nabonassar (JD 1 448 638, au lieu du jour de l'année grégorienne d'Anticythere3D), longitude
  géocentrique des planètes par l'épicycle (demi-grands axes) au lieu de la longitude héliocentrique moyenne.
- Date de départ : 12 août 2026, 12 h TU (éclipse totale de Soleil ; case ΗΣ du Saros). Machine calée à J2000.
- Caméra : quaternion [w, x, y, z] → matrice (lignes = axes de vue dans le repère de la machine). Vues : avant
  (identité), arrière (demi-tour autour de y), trois-quarts (Rx 24° · Ry −34°). Glisser : boule de commande d'angle
  |d| / (0,45 × min(l, h)) ; entrées non finies ignorées, résultat renormé et validé (sinon l'orientation de base) ;
  orientation invalide remplacée avant le dessin. Double-clic : vue choisie.
- Projection orthographique ; échelle = emprise projetée du coffret (8 coins) et de la poignée, × 0,95, centrée ;
  figée pendant un glisser de la vue (pas d'effet de pompage).
- Rendu : chaque pièce plane est dessinée dans son plan par `ctx.transform(affine_plan)` ; tri du peintre sur
  z × signe(R₂₂) ; arbres coupés aux plans des roues à moins de 20 mm (+ rayon) ; face cachée d'une roue = couronne de
  3 mm (seul son bord dépasse) ; denture triangulaire si une dent fait ≥ 3 px CSS, sinon cercle primitif ; roues à
  bras évidées (pair-impair). Machine fermée : faces du coffret tournées vers l'observateur seulement (bois
  `#664526` × 0,7–1), façade bronze `#C6A86A`.
- Couleurs des sous-ensembles : celles d'Anticythere3D en thème clair (entrée `#DE6910`, Lune `#0D59C1`, anomalie
  `#8E1700`, métonique `#1D9594`, callippique `#786F4C`, Saros `#841959`, exeligmos `#B66CCD`) ; thème sombre :
  éclaircies de 38 % vers le blanc. Bronze et gravure des cadrans : ceux de `dialface.py` (indépendants du thème).
- Cadrans en cache : image carrée (R = 0,485 × envergure ; avant 251,5 mm, arrière = BACK_DIAL_SPAN), côté 256 à
  2048 px, puissance de 2 selon le zoom réel (dpr et zoom de la scène compris) ; anneau calendaire à part, tourné pour
  que l'aiguille du Soleil montre la date égyptienne ; face arrière dessinée en miroir (vue par-derrière).
- Aiguilles : Soleil `#D9A626` (97,7 mm), Lune `#CCD1DB` (88,8 mm) avec sphère de phase demi-argentée (r 5,5 mm à
  82 mm, limbe éclairé tourné vers l'aiguille du Soleil) ; anneaux du Cosmos (rayons 26–72 mm) et symboles ☾ ☿ ♀ ☉ ♂
  ♃ ♄ placés par le placeur ; dos : aiguilles métonique et du Saros avec curseur sur le sillon, aiguilles des cadrans
  callippique, exeligmos et Jeux.
- Interaction : poignée (rayon de saisie max(16 px, 7 mm)) ; angle par intersection du rayon de vue avec le plan de
  la poignée ; 1 tour de poignée = 48/223 an ; lecture : 1 tour par seconde × vitesse. Survol (souris) ou toucher
  sans glisser (doigt) : roue la plus proche de l'observateur sous le pointeur (bras des roues évidées compris),
  cartouche « nom · dents · rapport » et ligne « Roue » des valeurs.
- Durée d'une image (Chromium, iPhone 15 émulé, NAS chargé, moyenne de 15 à 30 images) : fermée 0,4 ms (×1) et 1,5–2,3 ms
  (processeur ralenti ×4) ; ouverte 0,9–1,2 ms (×1), 3,5–4,8 ms (×4) ; éclatée 3,6–4,9 ms (×4). Première image d'une
  face : ≈ 200 ms (construction du cache, une fois).
- Tests : `anticythere.test.ts` (tests d'Anticythere3D + références SageMath `tests/references/anticythere_sage.json`),
  `anticythere_rendu.test.ts` (1 000 glissers aberrants, toutes vues, survol, manivelle), tests génériques des 93
  animations, Playwright 3 moteurs × 3 formats.

### Spectres sur bases physiques (0.3.0 ; `src/calc/spectres_physiques.ts`, `src/anim/spectre_physique.ts`)
- Moteur « spectres physiques » 1.0.0 copié tel quel (même API, nom pour nom, que `spectres_physiques.py` du bureau) et
  ses données `modele_spectres.json` (1 Mo, 264 Ko compressés, morceau chargé avec ces deux animations seulement) ;
  ses 100 cas de référence (5 classes × 20 types) reproduits à 10⁻⁹ (`tests/unit/spectres_physiques.test.ts`, et
  `tests/test_anim_etoiles_reelles.py` au bureau).
- Bande de spectre : 60 à 720 colonnes (une par pixel CSS), λ de 380 à 720 nm ; couleur de chaque colonne = couleur
  CIE 1931 de λ (`couleur_lambda`) en lumière linéaire × continu de Planck à T_eff (normé à son maximum dans la bande)
  × I/I_continu (raies et bandes des familles cochées) ; les raies sont élargies à 1,2 colonne au moins (résolution
  gaussienne, largeur équivalente conservée) ; cache des deux dernières bandes. Émission : raies colorées sur fond
  noir, opacité = profondeur / profondeur maximale (au moins 12 %), largeur = FWHM (1,6 px au moins).
- Explorateur : courbes des six familles (et bande G du CH en tirets, couleur des molécules) pour la classe choisie,
  par quart de type ; axe du bas en type spectral, axe du haut en température de la classe (40 000 K … 3 000 K, aux
  types où la classe les atteint, sans chevauchement) ; légende dans la marge de droite si le graphe garde 240 px,
  sinon en rangées au-dessus du graphe ; noms des 3, 5 ou 7 raies les plus fortes (largeur équivalente) au-dessus de la
  bande (Hα…Hε, H8, H9, sinon l’espèce), sans chevauchement ; remarques sous la bande (`accent1`, « ⚠ »).
- Cas signalés à l’écran et dans les valeurs : étalonnage borné ou interpolé (drapeaux du modèle), atmosphère
  extrapolée (log g hors grille ATLAS9 ; T_eff < 3 500 K), table `spectres_atmosphere.json` tirée de
  `etalonnage.json` du modèle.
- Parallaxe spectroscopique : T_eff et M_V du nouvel étalonnage quand ils sont publiés (V partout, III pour O et G–M7,
  I pour O) ; sinon M_V de l’ancien étalonnage (celui de l’original) et la valeur « Étalonnage de la magnitude
  absolue : ancien étalonnage… ». Diagramme HR de 2 300 à 48 000 K : courbes des classes paramétrées par le type
  (nouvel étalonnage en trait plein, ancien en pointillé, seulement dans le domaine de l’original), nom de la classe à
  son extrémité froide (placeur), point de l’étoile en couleur vraie ; le doigt choisit le type de la classe dont la
  T_eff est la plus proche.
- Écart avec l’original (et avec les références d’avant 0.3.0) : intensités, températures (G2 V = 5 770 K au lieu de
  5 830 K), magnitudes absolues, raies et couleurs changent ; les références des deux animations sont celles de
  Coupole 0.5.0 (même moteur).

### Orion en 3D (0.3.0 ; `src/calc/orion3d.ts`, `src/anim/animations/orion3d.ts`)
- Données : `orion3d.json` (60 étoiles, figure Stellarium, primitives 3D, textures) préparé hors dépôt (SIMBAD,
  Gaia DR3, Hipparcos 2007, articles ; vérification SageMath), matrice ICRS → galactique calculée par astropy à la
  construction des données (`outils/donnees_etoiles_reelles.py` de Coupole) et revérifiée par SageMath depuis la
  définition du repère galactique (écart 10⁻⁷).
- Repère ICRS centré sur le Soleil (pc). Caméra en perspective autour d’un pivot ; vue du ciel : œil au Soleil, d’où
  la projection gnomonique (nord en haut, est à gauche), demi-champ 18° (Orion), 0,55° (M42), 0,075° (Tête de
  Cheval). Dépliement u (réglage 0–100 %) : chaque point glisse sur sa ligne de visée de la sphère R0 = 400 pc à sa
  distance ; s = lissage(u) fait passer distance et focale (interpolation logarithmique) de la vue du ciel à la vue 3D
  (pivot à 300 pc pour Orion entier, œil à 1 000 pc, 270 pc visibles ; M42 : 16 pc, 6 pc ; Tête de Cheval : 9 pc,
  4,6 pc), lacet automatique 75° (Orion), 55° (M42), 35° (Tête de Cheval) et tangage 20° ; glisser = lacet et tangage
  en plus (Vue3D), double-clic : retour. Changement de cible : transition de 2,2 s (lissée) ; boutons « Vue du ciel »,
  « Vue 3D » : le dépliement va en 2,2 s, la lecture lancée par eux s’arrête seule ; en lecture demandée, la scène
  tourne de 6° par seconde.
- Rendu (de l’arrière vers l’avant) : fond `#04060C` dans les deux thèmes ; boucle de Barnard (arc de 14°, angles de
  position −15° à 195°, sur la coquille de Foley et al. 2023 : milieu de la corde de la ligne de visée, trois passes
  14/6/2 px, rouge Hα) ; bulle de λ Ori (lueur radiale) et son anneau, Orion A et B : tubes (squelettes Zucker et al.
  2021), une polyligne par morceau visible, épaisseur 2 × rayon à la profondeur moyenne (halo × 2,6 à 35 %, cœur), qui
  s’efface quand elle dépasserait 48 px (plongées) ; lueurs de M42 (rose et cœur cyan) et d’IC 434, effacées quand
  l’image de l’objet est montrée ; images posées sur le ciel (plan perpendiculaire à la ligne de visée à la distance de
  l’objet, transformation affine de trois coins, opacité 1 − 0,55 s, au moins 35 %, seulement au-delà de 24 px) ; M42
  de près (dès 40 px et s > 0,05) : cinq anneaux du front en bol z(r) = 0,2 (r/R)² pc et Voile en tirets à 2 pc
  devant ; lignes de visée du Soleil (12 % × s), figure (`#F2C14E` à 55 %), barres d’erreur (trait de 2,4 px ; pour
  une distance d’affichage publiée, tirets vers la mesure brute et petit cercle) ; étoiles de la plus lointaine à la
  plus proche, rayon `rayon_disque(V, 0, 5,5, 1,3, 8)` (× 1,25 dans les plongées), lueur (2,6 r, 22 %) dès 2,2 px,
  couleur vraie (accentuée × 2,5 sur option) ; noms (et distance quand s > 0,5) par le placeur ; Soleil en 3D ;
  échelle (100, 2 ou 1 pc) ; crédits des images en bas à gauche (cartouche) et en lien sous la scène ; légende
  « couleur = température ».
- Durée d’une image (Chromium, iPhone 15 émulé, NAS chargé, moyenne de 15) : ciel 0,8 ms (2,5 ms processeur ralenti
  × 4), 3D 1,1 ms (2,7 ms), M42 en 3D 0,6 ms (1,6 ms), Tête de Cheval 0,4 ms (1,1 ms). Bureau (QPainter hors écran,
  720 × 470, minimum de 8, charge 5–9) : ciel 5,5 ms, 3D 7,4 ms, plongée 1,7 ms.
- Tests : géométrie et fiches identiques au bureau (`tests/references/orion3d_reference.json`, produit par
  `outils/verif_anim/references_etoiles.py` de Coupole), données (|xyz| = d, directions, matrice orthonormée),
  vue du ciel gnomonique, 1 000 glissers aberrants, boutons, couleurs ; Playwright 3 moteurs × 3 formats (ciel, fiche
  au clavier jamais sur l’objet, vue 3D, durée de rendu, plongée vers M42 avec image et crédit).

### Fiche au survol (0.3.0 ; `src/anim/fiches.ts`, `fiche_texte.ts`, `src/app/fiche_flottante.ts`)
- Registre générique : `Animation.survolable(p, fiche, x, y, r, ordre)` dans `dessiner()` (coordonnées ramenées au
  repère de la toile, valeurs non finies ignorées), `objet_sous(pos, marge)`, `objets_ordonnes()` ; la scène s’en
  sert : souris (survol, marge 4 px), toucher sans glisser (marge 14 px ; à côté, la fiche se ferme), clavier (Tab et
  Maj+Tab parcourent les objets du plus brillant au plus faible puis rendent le focus, flèches quand la fiche est
  ouverte au clavier, Échap) ; la fiche suit son objet à chaque image et disparaît avec lui.
- Contenu (`contenu_fiche`, identique au bureau) : titre (nom UAI), désignations (4), lignes libellé / valeur / source
  (type et type spectral, V, M_V, distance pc et al avec incertitude « ± » ou « (−a/+b) », « mesure incertaine »,
  distance affichée, autres mesures (4), T_eff, rayon, luminosité, taille, longueur, diamètre, arc, âge, étoiles
  excitatrices) ; en anglais, le commentaire en français qui suit une référence est retiré ; résumé (nom, type,
  distance, température) lu par la région `aria-live`.
- Boîte : `.fiche-objet` (fond `surface` à 92 %, flou 6 px, bord, ombre, 0,74 rem, 300 px au plus), posée à côté de
  l’objet du côté qui a le plus de place (droite/gauche puis dessous/dessus, chaque côté puis ramené dans la scène),
  jamais sur l’objet quand un côté a la place (`placer_fiche`, identique au bureau, testé sur 300 cas) ; ne capte pas
  la souris ; scène de moins de 560 × 480 px : fiche compacte (type, magnitude, distance, température, taille, âge ;
  sources raccourcies à 44 caractères).
- Fiches chargées à la demande (`fiches.json`, 321 fiches, 47 Ko compressés) ; étoiles réelles (fiche, T_eff, couleur,
  distance) dans `etoiles_reelles.json` (19 Ko), statique.

### Couleur vraie des étoiles (0.3.0 ; `src/calc/couleur_etoile.ts`, `src/anim/etoiles_reelles.ts`)
- Table T → sRGB (1 000 à 50 000 K, 340 lignes, interpolation en log T) : corps noir → CIE 1931 2° → sRGB, composante
  linéaire maximale 1, vérifiée par SageMath (21 étoiles, 0 écart) ; à un niveau près de `couleurs_reference.json`.
  La même fonction pour toutes les étoiles (Orion, Grande Ourse, horloge, lever héliaque, repères, HR, parallaxe).
- Grande Ourse 3D : couleur vraie, contour `grille`, distances des parallaxes adoptées par SIMBAD (barres −/+),
  valeur « Distances : parallaxes adoptées par SIMBAD… » ; horloge et repères : contour `doux` en thème clair ;
  diagramme HR : case « Couleur = température » (cochée par défaut) : disque de 3 px en couleur vraie de la
  température du point, contour de la couleur du groupe ; Soleil et étoile comparés en couleur vraie.

### Règle typographique (0.3.0 ; `src/noyau/typographie.ts`, `src/noyau/typo.ts`)
- Formateur commun aux ressources et aux applis (`typographie.ts` : `unite`, `nombre`, `sci`, `normaliser`,
  `controle` ; cas `typographie_cas.json`) ; règle des animations (`typo.ts` : unités à barre oblique → exposants,
  « - » devant un chiffre → « − », `10^x` → exposant ; cas `typographie_reference.json`), appliquée en filet de
  sécurité à tout texte de la toile (`texte`, `etiquette`) et aux valeurs affichées ; `nombre()` écrit « − ».
- Sources corrigées (bureau et web) : km·s⁻¹, m·s⁻¹, m·s⁻², W·m⁻², g·cm⁻³, ph·s⁻¹, s⁻¹, a·s⁻¹, ″·a⁻¹, °·j⁻¹ (°·d⁻¹),
  « ° par image » ; milliers des textes en espace fine insécable ; indices hors formule récrits (Mₚ sin i, « magnitude
  absolue », « température effective »).
- Formules : délimiteurs MathML `stretchy="true"` (symétriques) ; sur la toile, glyphe des parenthèses agrandi à la
  hauteur du contenu ; racine qui couvre son contenu ; indice d’un mot entier (λ_max, f_obs, a_int) = un identificateur
  droit.
- Tests : tous les textes (valeurs, réglages, aides des 94 animations FR et EN, interface, catalogue, « Ce qu’il faut
  voir », textes dessinés sur la toile) passent `controle` (hors formules ; « CC BY 4.0 » et « License 2.0 » exceptés)
  et la règle des animations ; formules du demandeur (« d = 10^((m − M + 5)/5) », « t ≈ 10¹⁰ × (M/M☉)^(−2,5) »,
  racine de « (1+β)/(1−β) »).


### Modules, questions et ressources (0.4.0 ; `src/app/page_*.ts`, `src/contenu/*`)
- Contenus importés par `outils/importer_contenu.py DOSSIER` dans `public/contenu/` (aucun fichier écrit à la main) :
  `modules.json` (24 modules : ordre, numéros W/G/C/D, ressources), `q/<module>.json` (questions), `q/macros.json`,
  `q/couleurs.json`, `q/images.json` + WebP, `fiches|tables|schemas/<id>.json`, `images/images.json` + WebP,
  `recherche.json`, `titres.json`, `relevant.json` (★), `sources.json` ; moteur des questions recopié tel quel
  (`src/contenu/moteur_questions.ts`) ; références de parité recalculées par le moteur Python de référence
  (`tests/references/questions/banque_empreintes.json`). Quelques tournures sont neutralisées à l'import (dépôt public).
  Ajouter des questions = relancer le script.
- Chargement : la page d'accueil ne lit que `modules.json` (20 Ko compressés) ; pages des modules dans un morceau
  (`pages_modules`, 32 Ko) avec sa feuille `classe.css` ; chaque question, fiche, table, image lue à l'ouverture ;
  service worker : seuls les index sont préchargés, le reste est gardé à la première ouverture.
- Adresses : `#/` accueil, `#/animations` catalogue, `#/m/<module>[/<onglet>]`, `#/m/<module>/q/<id>?p_<menu>=…&g=…`,
  `#/mm/<id>` (module personnel), `#/mes-modules`, `#/progression`, `#/recherche?q=`, `#/r/<fiche|table|image>/<id>`.
- Onglets : motif ARIA (flèches, Début, Fin), panneau rempli à la première ouverture ; bascule « ce module / tous les
  modules » (groupés par module, comme ClassAction).
- Question : menus construits depuis `parametres` (options indisponibles exclues), « Nouveau tirage » (graine) si la
  question tire au hasard ou mélange ; choix en boutons radio (cases si plusieurs bonnes réponses), disposition
  liste / ligne / grille / colonnes ; « Valider » note la tentative (choix, menus, graine), « Montrer la réponse » :
  bonne réponse orange (#FF9900), 7 clignotements de 200 ms puis fixe, éléments `afficher: reponse` et explication ;
  indice (texte et figure) ; statut « Question corrigée » / « Réponse établie pour Coupole » ; volet « Ce qui a
  changé » ; ressources liées ★ (liens de l'original, puis choisis, puis par mots-clés en dernier, sans étoile).
- Figures des questions : `figure_svg.ts` (port de rendu_svg.py des questions) → SVG, jetons de `couleurs.json` selon
  le thème, `**…**` en couleur « valeur », `$…$` en MathML dans un `foreignObject`, cartes et globes avec les côtes
  Natural Earth (chargées seulement si la figure en a), photos avec leur crédit sous la figure.
- Fiches : HTML et MathML préparés (nettoyés par liste blanche, aucun style en ligne), schémas en SVG, encadrés
  « Piège » et « Pour aller plus loin », « Ce qui a changé », sources repliables. Tables : `<table>` à en-têtes de
  ligne et de colonne, nombres alignés à droite, source en infobulle.
- Schémas : `schema_svg.ts` (port de rendu_svg.py des ressources) ; mesure réelle des textes par `measureText` pour la
  marge du titre vertical et le cadre de vue (élargi si un texte en sort) ; contrôle de recouvrement repris
  (tests : 109 schémas × FR/EN, 0 conflit) ; couleurs résolues par thème, redessinées au changement de thème.
- Fenêtres de ressources : panneaux non modaux (role=dialog), barre déplaçable (pointeur ou flèches), redimensionnables
  (`resize`), une par ressource, en cascade ; sous 720 px, en bas de l'écran ; Échap ferme ; elles restent ouvertes
  quand la page change (question + fiche + table côte à côte).
- Aperçu au survol : bulle de 196 × 156 px après 400 ms (fondu 300 ms) : résumé et premier schéma d'une fiche, 4
  lignes d'une table, image réduite ; aussi au focus clavier.
- Recherche : normalisation sans accents, chaque mot préfixe d'un mot du titre (×1,5), des mots-clés (×1,3), du
  résumé (×1), dans les deux langues ; tri par nombre de mots trouvés puis score ; résultats par genre.

### Sauvegarde (0.4.0 ; `src/contenu/sauvegarde.ts`, `src/app/stockage.ts`)
- Format commun `coupole-sauvegarde` version 1 (portage Python identique au bureau, 34 cas de parité) ; migration de
  la version 0 (clés « coupole-web:reglages:<id> », thème, langue) ; une version future n'est jamais écrasée.
- IndexedDB (base `coupole-web`, magasin `etat`), repli localStorage, tout en try/catch ; écriture au plus tard 400 ms
  après un changement (minuteur non relancé), copie de secours synchrone quand la page est cachée ou quittée (la plus
  récente est reprise au chargement).
- Export : JSON stable (clés triées) ; import : fusionner ou remplacer (confirmation, copie téléchargée avant) ;
  réinitialisation : une animation, un module, réglages, réponses, Mes modules, préférences, tout ; « Annuler » 10 s.

### Orion en 3D (0.4.0, refaite)
- Mise en scène de la Grande Ourse 3D : direction d'Orion (α 84°, δ −1°) ramenée par une rotation (est et nord
  gardés) à celle de la Grande Ourse ; Terre à l'origine ; sphère céleste de 450 pc ; étoiles principales (8 de la
  figure + Hatysa + θ¹ Ori C) à leur distance (distance du groupe pour Alnilam, Mintaka, Meissa, Hatysa ; mesures
  brutes en option) ; projections et figure (Stellarium) sur la sphère, épée en trait fin ; figure dans l'espace en
  option ; toute la scène cadrée dans la toile ; vues instantanées « De côté » (172,5°, 12°, défaut) et « De face »
  (352,5°, −55°) ; aucune lecture (ANIMEE = false).
- M42 et IC 434 en volume (`src/calc/nebuleuses_orion.ts`, jumeau Python, référence commune) : 1 038 particules
  pré-calculées (mulberry32), géométrie publiée, agrandies ×12 autour de leur centre avec leurs étoiles excitatrices,
  triées par profondeur, sprites dégradés préparés une fois par couleur, gaz en mélange additif, poussière opaque ;
  estompées en vue de face (sinon elles cachent la figure) ; mention « taille agrandie ×12, position et distance
  exactes ; forme de M42 au-delà de 0,5 pc et profondeur d'IC 434 schématiques ».
- Ciel nocturne (#06080E) dans les deux thèmes ; étiquettes 1,08 × la base, grasses, sur cartouche (placeur commun).
- Gel signalé après le dépliement : non reproduit par mesure (Chromium et WebKit, processeur ralenti ×4 : aucune
  boucle de rendu au repos, une tâche longue de 98 ms au premier affichage d'une photographie en plongée ; bureau :
  6–14 ms par image dans les transitions) ; causes possibles supprimées à la racine (transitions automatiques de
  2,2 s pilotant un curseur à chaque image, photographies décodées et transformées à chaque image) ; garde-fous : test
  « aucune animation ne redessine au repos » sur les 94 animations (Playwright), test d'Orion (pas de tâche > 50 ms
  en tournant, rendu court, aucune image au repos), test unitaire de durée.

### Spectres (0.4.0)
- Intensités des familles calculées tous les 1/8 de type (`intensites_fines.json`, 24 Ko compressés) par la physique du
  modèle (outils/verif_anim/intensites_fines.py de Coupole), étalonnage interpolé par PCHIP (log T_eff, log g) ; aux
  types entiers, écart ≤ 0,01 sur 100 avec la table du modèle ; le moteur interpole la grille fine par PCHIP ;
  courbes tracées tous les 1/8 de type.
- Bande de spectre : « contraste pédagogique » par défaut (raies élargies à 0,8 nm, résidu élevé au cube), dit sous
  la bande et dans les valeurs ; « échelle réaliste » en option ; aussi dans la Parallaxe spectroscopique.

### Interface (0.5.0)
- Téléphone (≤ 640 px) : navigation en barre fixe en bas (icône 22 px + libellé 0,66 rem, élément actif `accent`
  sur `surface-2`), en-tête opaque à 92 % ; au-delà, navigation en haut (libellés masqués sous 1 180 px).
- Grand écran (≥ 1 600 px) : en-tête aligné sur la colonne du contenu ; ≥ 3 000 px : texte 21 px, colonne 2 400 px.
- Pages de lecture (fiche, table, image) : colonne de 80 ch centrée. Figures des questions : 760 px au plus.
- États : carte centrée (icône ronde `accent` sur `surface-2`, titre, texte, actions) pour « Introuvable » et « Hors
  ligne » ; listes vides en cadre pointillé ; chargement = anneau `accent` qui tourne (0,8 s).
- Mouvement : apparition des pages 180 ms (opacité + 4 px) ; tout est coupé sous `prefers-reduced-motion`.
- Figures des questions : un texte sur une surface de contraste < 3:1 prend la couleur `avant` (sombre ou clair) la
  plus contrastée ; texte de la bonne réponse : liseré (`paint-order: stroke`) de la couleur la plus contrastée.

### Recherche, favoris, bibliothèque, installation (0.6.0)
- Recherche : moteur `src/contenu/recherche.ts` (= `recherche.py` du bureau) ; points entiers : même racine 10, début
  8, une faute 7, deux fautes 5 ; × titre 3, mots-clés 2, texte 1 ; phrase = titre +12, contenue +6 ; couverture du
  titre + ⌊6 × trouvés / mots⌋. Résultats groupés par type dans l'ordre du meilleur résultat ; `mark` : fond `accent`
  22 %, texte `texte`, gras 620 ; titre de l'autre langue en italique (« En anglais : … »).
- Favoris : icône étoile (contour ; pleine `accent`, #8a5a00 en thème clair) ; sur les cartes du catalogue et de la
  bibliothèque, bouton rond 40 px en haut à droite sur fond translucide ; accueil : puces « genre + titre » (12 au plus,
  récentes d'abord). Page « Favoris » : puces de type, tri, groupes, collections en bas (bouton discret).
- Bibliothèque : `#/bibliotheque/<onglet>?m=…&f=1`, grilles de cartes 220 px pour animations et images (vignettes
  paresseuses), listes pour questions (W / G / C / D), fiches, tables ; carte d'accueil en pointillé.
- Navigation (6) : Modules, Bibliothèque, Catalogue, Favoris, Progression, À propos.
- Installation : bannière dans la zone des annonces (en bas, au-dessus de la barre de navigation) : icône 40 px, texte,
  « Installer » / « Comment installer », « Plus tard », « Ne plus proposer » ; fiche (dialogue) : étapes numérotées
  avec icônes 40 px (Partager, Sur l'écran d'accueil) ; bouton de l'en-tête (icône téléphone + flèche).
- Date et heure : bloc « Date et heure » en tête du panneau (Maintenant, En direct `aria-pressed` + point qui
  pulse, Ma position), ligne « date · heure locale (UTC±h) · heure TU », note sur l'heure solaire.

### Catalogue
- Ordre des thèmes : Introduction, Coordonnées et mouvements, Lune, Astronomie antique, Renaissance, Système solaire,
  Petits corps, Soleil, Lumière et spectres, Télescopes, Propriétés stellaires, Étoiles doubles et variables,
  Exoplanètes, Milieu interstellaire et formation des étoiles, Voie lactée, Cosmologie.

## Journal

### 2026-10-14 — 0.1.0 : socle et lot 1

- [x] Socle Vite + TypeScript strict, peintre façon QPainter, projection de sphère, réglages à valeur exacte.
- [x] Calculs : `astro`, `hr`, `lumiere`, `deux_corps` transposés ; 4 383 cas de référence de Coupole retrouvés
      (≤ 1e-9 relatif), arrondis et formats de Python compris.
- [x] Interface : catalogue, recherche, filtres, vignettes, fiche, barre de lecture, zoom, partage, mémoire,
      thèmes, langues, à propos ; PWA (manifeste, icônes, service worker) ; CSP stricte et SRI.
- [x] Lot 1 (21) : longlat, sunmotions, eclipticsimulator, lunar_applet, sunsrays, altazimuth, radecdemo,
      celhorcomp, siderealTimeAndHourAngleDemo, seasonsim, obliquity, zodiac, siderealSolarTime, latsim, shadowsim,
      marsorbit, pathtracer, retrograde, kepler, parallaxdiag, stellarmag.

### 2026-10-14 — lots 1 bis, 2 et 3 : 92 / 92

- [x] Lot 1 bis et lot 2 : coordonnées et mouvements, Lune, Renaissance, astronomie antique, propriétés stellaires.
- [x] Lot 3 : lumière et spectres, exoplanètes, étoiles doubles et variables, Système solaire, Soleil, Voie lactée,
      cosmologie, télescopes, temps de regard en arrière.
- [x] Directions des galaxies du ballon (tirage numpy de Coupole) exportées telles quelles dans `lot3.json`.
- [x] « Ce qu’il faut voir » pour les 92 animations (FR, EN).
- [x] Tests de bout en bout sur les 92 animations (bureau) et un échantillon (téléphone, tablette), trois moteurs.

### 2026-10-14 — retours : style, formules, étiquettes, cartes, éclipses

- [x] Corps célestes en sphères ombrées, étiquettes sans chevauchement (et test), formules MathML + STIX Two Math,
      glisser qui suit le doigt, aide propre à chaque animation, côtes Natural Earth à la demande, éclipses rejouées,
      ordre pédagogique des thèmes ; audit visuel des 92 animations sur bureau et téléphone.

### 2026-10-14 — 0.2.0 : titres de panneaux, Kirchhoff, jour-nuit, machine d’Anticythère

- [x] Trois vues d’un spectre : ordre le long de la visée (ampoule opaque), télescope hors du halo ; références
      inchangées.
- [x] Titres de panneaux mis en page dans leur panneau (22 animations débordaient à 300 px de large) ; tests unitaire
      et Playwright téléphone.
- [x] Simulateur jour-nuit : globe 3D par défaut.
- [x] Machine d’Anticythère (93ᵉ) : cœur, rendu, textes FR/EN (exportés de Coupole, seulement les nouvelles clés :
      la réexportation complète des textes changerait d’autres libellés, voir « Reste à faire »), références de
      Coupole (`references_animations.py … antikythera`), « Ce qu’il faut voir », lien croisé, à propos, NOTICE.

### 2026-10-14 — 0.3.0 : spectres physiques, Orion en 3D, fiches au survol, couleur vraie, typographie

- [x] Moteur des spectres physiques (TS) et ses 100 cas de référence ; Explorateur de spectres et Parallaxe
      spectroscopique refaits avec lui ; cas extrapolés et ancien étalonnage signalés.
- [x] Orion en 3D (94ᵉ animation, nouveau thème « Milieu interstellaire et formation des étoiles ») ; images ESO et
      ESA/Hubble chargées à la demande (`public/orion/`), crédits mot pour mot ; NOTICE.
- [x] Fiche au survol générique (souris, doigt, clavier, `aria-live`), branchée sur six animations ; couleur vraie.
- [x] Textes réexportés en entier depuis Coupole 0.5.0, références régénérées en entier (94 animations) : la Voie
      lactée, le jour-nuit et les ombres d’éclipse prennent les clés et les textes du bureau (clés `web_…` retirées) ;
      `anim_phasedemonstrator_glisser` (aide sur la toile) remplacé par l’aide sous la scène du bureau.
- [x] Règle typographique sur toutes les animations ; formateur commun ; délimiteurs extensibles ; tests.
- [x] WebKit : une scène observée avant sa mise en page pouvait rester 1 × 1 (redimension vérifiée jusqu’à la mise en
      page).
- [x] Tests : 827 unitaires ; Playwright 3 moteurs × 3 formats ; 0.3.0.

### 2026-10-14 — 0.4.0 : modules, questions, ressources, sauvegarde ; Orion refaite ; spectres lissés

- [x] Contenus importés (24 modules, 517 questions, 110 fiches, 14 tables, 109 schémas, 58 + 3 images) ; moteur des
      questions et sauvegarde identiques au bureau (empreintes, 34 cas).
- [x] Accueil des modules, page de module à onglets, question, fenêtres de ressources, aperçu, recherche, Mes modules,
      Ma progression, À propos, NOTICE (licences et crédits exacts).
- [x] Orion en 3D sur le modèle de la Grande Ourse 3D, M42 et IC 434 en volume ; notes des fiches traduites.
- [x] Explorateur de spectres : grille fine, PCHIP, contraste pédagogique.
- [x] Tests : unitaires (contenus, typographie de tous les textes, schémas, moteur, sauvegarde), Playwright (modules,
      questions, fenêtres, Mes modules, progression, Orion, repos des 94 animations), 3 moteurs × 3 formats.

### 2026-10-14 — 0.5.0 : passe finale (design, audit complet, accessibilité, confidentialité)

Design (captures avant/après de chaque type de page, 320 px, 390 px, 1440 px, 4K, deux thèmes) :
- [x] Téléphone (≤ 640 px) : barre de navigation en bas, libellés visibles (mesurés sans troncature à 320 px FR/EN) ;
      l'en-tête débordait à 320 px (bouton de thème hors écran).
- [x] Figures des questions : contraste automatique des textes (≥ 3:1 sur la surface dessous, `CONTRASTE_MIN`),
      liseré pour la bonne réponse orange ; test unitaire sur toutes les variantes des 517 questions, deux thèmes,
      réponse montrée ou non. Défaut trouvé : « Échelle » (ovales sombres) illisible en thème clair.
      À reprendre au bureau (`classe/figure_qt.py`) : même règle.
- [x] Fiches, tables, images : colonne de lecture centrée (80 ch), « + » aligné ; figures des questions ≤ 760 px ;
      tableau de progression sans colonne « barre » sur téléphone ; 4K : en-tête aligné sur le contenu, texte 21 px.
- [x] États : « Introuvable » / « Hors ligne » (selon `navigator.onLine`) avec actions, listes vides encadrées,
      indicateur de chargement, apparition des pages 180 ms (mouvement réduit respecté), plus de cadre de focus sur
      `main` après un changement de page.
- [x] Catalogue : titre propre ; singuliers (« 1 table », « 1 résultat ») par une règle générique de `tr` (clé `_1`) ;
      icône « Exporter ou importer » ; marque « accueil » ; À propos à jour.
Fonctionnel (tests `tests/e2e/audit.spec.ts`, Chromium bureau, Firefox tablette, WebKit téléphone) :
- [x] 517 questions : toutes les options de chaque menu, réponse, indice, explication, validation, score dans Ma
      progression ; 94 animations : chaque réglage, toile non vide, adresse partageable rechargée = mêmes valeurs ;
      fiches, tables, images (crédit sous chaque photo) ; sauvegarde export → tout effacer → import = identique ;
      langue changée en cours de route ; hors ligne ; aucune image au repos hors animations.
- [x] Défauts corrigés : adresse partageable infidèle pour 41 animations (le curseur gardait une valeur plus fine que
      le champ ; les préréglages fixent des valeurs plus fines que le champ) → curseur arrondi aux décimales du champ
      (`Reglage.depuisCurseur`), valeur exacte (12 chiffres) dans l'adresse et la mémoire quand elle diffère du champ,
      reprise telle quelle ; réglage changé moins de 0,35 s avant de quitter l'animation perdu ; l'adresse d'une
      animation quittée pouvait écraser celle de la page suivante (minuteur de 0,35 s). Le temps (lecture, boutons
      « +1 jour »…) n'est pas un réglage et ne passe pas dans l'adresse (comme au bureau).
      À reprendre au bureau : arrondi du curseur aux décimales du champ (même règle).
Accessibilité (`tests/e2e/accessibilite.spec.ts`) :
- [x] axe-core (WCAG 2.2 A/AA, contraste) sur 15 types de page × 2 thèmes × 9 projets : 0 violation ; clavier
      (évitement, focus visible sur 40 arrêts, question au clavier, réglages) ; rôles et `aria-live`.
Performances :
- [x] Lighthouse mobile ≥ 95 sur les animations lourdes (Anticythère 86 → 95, Orion 94 → 96) : cadrans d'Anticythère
      construits progressivement (256 px tout de suite, la bonne résolution dans une tâche suivante : longue tâche
      434 → 150 ms au processeur ×4) ; page, textes et code d'une animation ouverte directement chargés en parallèle
      dès le démarrage ; titre affiché tout de suite (squelette de même mise en page).
Sécurité et confidentialité :
- [x] CSP stricte (méta, aucun `unsafe-inline`), SRI, actions épinglées par SHA, `npm audit` : 0 ;
      garde-fou de confidentialité remplacé par le gabarit commun à empreintes salées (`tests/test_confidentialite.py`,
      exécuté en CI) ; NOTICE : crédits des 13 photos des images et des 3 photos des questions présents.
Contenus :
- [x] Banque de questions recopiée après contre-expertise (8 modules) ; empreintes de parité recalculées.

### Retours de l'utilisateur (14/10) — vérifiés un par un pour 0.5.0

Retours sur les animations (`retours_anim_14oct`) :
- [x] Général : planètes, Lune, Soleil, Terre en sphères (dégradé, terminateur, limbe, halo), palette commune.
- [x] 1. Longitude / latitude : la Terre suit le glisser (test `vue.test.ts`, capture).
- [x] 2. Saisons, « Vue de la Terre » : rayons découpés au panneau.
- [x] 3. Cartes : Natural Earth 1:50m, projections (équirectangulaire, polaires, globe 3D).
- [x] 4. Grande Ourse 3D : étiquettes sans chevauchement (placeur + test).
- [x] 5. Ombres d'éclipse : Soleil entier ; 133 éclipses rejouables.
- [x] 6. Audit des 92 animations (puis 94) : unitaire (étiquettes, titres) + balayage de chaque réglage (0.5.0).
- [x] 7. Formules : MathML + STIX Two Math (fractions, exposants, délimiteurs extensibles).
- [x] 8. Aide propre à chaque animation, discrète, sous la scène ; aucune infobulle sur la toile.
- [x] 9. Sphères en 3D.
- [x] 10. Lanceur de marteau et étiquetage anti-collision générique + test.
- [x] 11. Ordre pédagogique des thèmes.
- [x] 12. Spectres : physique (Saha–Boltzmann), raies NIST et bandes, Planck, 5 772 K, légende dans le graphe.
File d'attente :
- [x] 1. Spectres physiques. - [x] 2. Orion en 3D. - [x] 4. Couleur vraie des étoiles. - [x] 5. Fiche au survol.
- [x] 6. Parité ClassAction (questions, fiches, tables, images, modules, Mes modules).
- [x] 7. Jour-nuit : globe 3D par défaut. - [x] 8. Sauvegarde de tout (+ aller-retour vérifié en 0.5.0).
- [ ] 3. Page privée de comparaison avec l'original (Ruffle) : hors de ce dépôt public (page NAS), à proposer.
- [x] Consigne finale « moderne, léger, fonctionnel, tout tester » : cette passe.

### 2026-10-15 — 0.6.0 : recherche bilingue, favoris, bibliothèque, installation, maintenant, ombres d'éclipse
- Recherche bilingue (moteur commun web / bureau, cas `tests/references/recherche_cas.json` produits par
  `outils/cas_recherche.py` de Coupole : unitaires, petit corpus, 97 recherches sur les vrais contenus).
- Favoris (sauvegarde version 2 : `favoris`, cas de parité régénérés, 39), collections (ex-« Mes modules »),
  bibliothèque, installation (règles pures `installation_regles.ts`, tests unitaires et Playwright Chromium / WebKit
  iPhone, iPad, iPad « Mac » / Firefox), manifeste (captures `outils/captures_manifeste.mjs`).
- « Maintenant » / « En direct » / « Ma position » (`src/calc/maintenant.ts` = `maintenant.py`, 165 cas zoneinfo) ;
  glisser toujours actif (pointeurs périmés oubliés au premier doigt d'un nouveau geste, saisie retentée au glisser,
  focus rendu après un réglage au doigt) ; ombres d'éclipse en vraie géométrie + vue 3D ; fusion lisible (νₑ).
- Audit : adresse partageable lue une fois stable (WebKit), première animation avec un délai long.
- Données DE440 : `outils/verif_anim/geometrie_eclipses.py` de Coupole (python-lab, skyfield 1.54, de440s.bsp).

### 2026-10-15 — 0.6.1 : Gravité et orbites (95ᵉ animation, d'après PhET)
- [x] Licences PhET vérifiées en ligne (page « Licensing » et « Historical Software Agreement », rendues par
      Playwright) ; aucun élément repris ; crédit et NOTICE.
- [x] Mécanique `src/calc/gravite.ts` (Yoshida 4, pas adaptatif), état réel DE440 du 1/01/2026, vérification SageMath.
- [x] Animation : 5 scénarios, vues modèle / à l'échelle avec passage doux, forces, vitesses, traces, grille, ruban,
      gravité, masses, glisser, Pas / Retour / Effacer, encart « Lune vue du Soleil », valeurs ; textes FR/EN écrits
      dans Coupole (`textes_gravite.py`) et exportés ; « Ce qu'il faut voir » ; à propos ; module Renaissance
      (`ANIMATIONS_AJOUTEES` de `outils/importer_contenu.py`) ; recherche (cas régénérés, 101 recherches dont
      « gravity and orbits »).
- [x] Retours téléphone : défilement au doigt sur la toile (objets saisis, scènes à deux doigts ou appui long), panneau
      « Lune vue du Soleil » à côté ou dessous, en-tête opaque ; test « aucun panneau n'en recouvre un autre ».
- [x] Tests : `tests/unit/gravite.test.ts` (parité au bit, physique, SageMath, animation, durée), références de Coupole
      régénérées, `tests/e2e/gravite.spec.ts` (3 moteurs × 3 formats) ; 95 animations partout.

## 0.6.2 (19/10/2026) — Calculateurs de TD, hémisphère Sud

- Rubrique « Calculateurs de TD » : route `#/td` (liste) et `#/td/parallaxe` ; lien de navigation (icône `calcul`) ;
  textes exportés de Coupole (`outils/exporter_coupole.py` → `src/i18n/genere/td.{fr,en}.json`, chargés à la
  demande par `chargerTD`).
- `src/calc/coordonnees.ts` (lecteur tolérant, cas communs `tests/references/td_coordonnees_cas.json`),
  `src/calc/td_parallaxe.ts` (WGS84, Vincenty, flèche, calcul exact, incertitudes), `src/calc/lune_meeus.ts` (Meeus /
  ERFA moon98 + nutation), ISS : satellite.js 6.0.1 (MIT ; la 7.x embarque du WASM et des fils de travail que la
  construction refuse), TLE de CelesTrak (CORS ouvert) gardé dans le navigateur.
- Références communes : `tests/references/td_parallaxe_sage.json` (SageMath), `td_parallaxe_reference.json`
  (Coupole/astropy), `parallaxe_reference_skyfield.json` (skyfield + DE440), `temps_sideral_sud_sage.json`.
- Animation « L'atmosphère terrestre » (96ᵉ) : `src/calc/atmosphere.ts`, `src/anim/animations/atmosphere.ts`,
  données `src/donnees/genere/atmosphere_eso.json` (exportées de Coupole), références `tests/references/
  atmosphere_sage.json` et `animations.json` (scénario du bureau).
- Temps sidéral : arc de H par défaut, encadré « Dans l'hémisphère Sud » (texte identique au bureau, test d'égalité).
- Essais : `td_parallaxe.test.ts`, `temps_sideral_sud.test.ts`, `tests/e2e/td.spec.ts`, routes `#/td` et
  `#/td/parallaxe` dans le balayage axe-core. Note : l'essai axe-core de Firefox bureau échoue aussi localement sur
  `main` (bulle `#bulle-apercu`) : préexistant, sans lien avec cette version.

## Reste à faire

- Rien d’obligatoire. Petits recouvrements de textes sans cartouche (graduations, légendes) encore possibles sur
  téléphone dans quelques animations. Pistes : tirages aléatoires identiques à ceux de Python (Mersenne Twister) pour le CCD et le
  télescope (seules les valeurs non affichées en dépendent) ; bouton « Version web » dans Coupole.

## 0.6.3 (19/10/2026) — iPad : zoom au doigt, TLE automatique, repos après transition

- Cause du zoom inerte : `touch-action: pan-y pinch-zoom` sur la toile (0.6.1) → le navigateur prend le pincement,
  WebKit envoie `pointercancel`. Toile en `pan-y` ; `Scene` écoute `gesturestart/change/end` (Safari, échelle du
  système, `preventDefault` contre le zoom de la page) ; le pincement aux pointeurs ne zoome pas en double quand un
  geste Safari est en cours. Schéma du calculateur : `zoomAuxDoigts` (pointeurs, gesture, molette, double-tap).
- TLE : CSP `connect-src 'self' https://celestrak.org` (le 0.6.2 était bloqué par la CSP), TLE automatique au calcul
  (cache à moins de 1,5 j de l'instant ou de moins de 6 h, sinon CelesTrak, sinon cache), délai 8 s, rien à
  l'ouverture ; TLE posé tout seul distingué d'un TLE saisi (`data-pose`).
- Gravité et orbites : transition de vue réglée sur l'horloge (performance.now) ; cause de l'échec intermittent de
  `gravite.spec.ts` sous WebKit : images suspendues > 1,6 s, prises pour un repos, puis la transition reprenait par
  pas plafonnés à 0,25 s. Le test compte aussi les images demandées et pas encore servies (`__attente`).
- Tests : `toucher.spec.ts` (pincement réel par le protocole de Chromium, toile `pan-y` ; Safari `gesturechange` après
  `pointercancel`), `td.spec.ts` (TLE automatique simulé, hors ligne ; zoom du schéma).

## 06/11/2026 — Calculateur de parallaxe : zoom du schéma pour la Lune (non publié, non commité)
- Défaut : pour la Lune, ×1 ne cadrait que la base (l'objet « lointain » restait hors cadre), donc ×1 et ×60 donnaient le même cadre et le curseur de zoom ne faisait rien.
- Correctif : `cadrage()` commun (bureau `coupole/modules/td/gui.py`, web `src/app/page_td.ts`). ×1 = tout l'exercice, Lune comprise ; ×60 = la base ; étendue en progression géométrique et centre qui suit la même fraction. Les visées vont jusqu'à l'objet, étiquettes locales masquées quand la base fait moins de 40 px, « objet à … km → » si l'objet sort du cadre.
- Tests : `test_cadrage_zoom_lune` (bureau), `tests/unit/td_cadrage.test.ts` + e2e td (27/27) côté web.

## 11/11/2026 — Le canon de Newton (97ᵉ animation ; branche `canon-newton`, version 0.7.0, publiée le 11/11)
Jumeau de Coupole (section du même jour dans son PROGRESSION.md : physique, constantes, vérifications SageMath).
- [x] `src/calc/canon.ts` (= `canon_meca.py`, cas communs `tests/references/canon_cas.json` : sans air au bit près ;
  exp/atan2 à 10⁻⁹), `src/anim/animations/canon_newton.ts`, textes exportés de Coupole, « Ce qu'il faut voir »,
  module Renaissance, fiche, schéma et 5 questions réimportés (`outils/importer_contenu.py`).
- [x] Socle : `Reglage.reperes` (repères sous le curseur, couleurs `--repere-accent2/3` contrastées dans les deux
  thèmes, décrits dans `aria-valuetext`) ; `Animation.touche` (clavier sur la toile), `ZOOM_PROPRE` +
  `zoomer_vue` (molette, deux doigts, gestes Safari, + et − passés à l'animation au lieu du zoom de la scène),
  `poignees()` (exposées en `data-poignees` pour les essais) ; un `Bouton` principal du groupe « barre » devient un
  gros bouton de la barre de lecture (« Feu ! ») ; le curseur de vitesse commun peut être masqué ; la liste « Les
  réglages » de la fiche ne répète plus un même libellé (curseurs par astre).
- [x] `tests/unit/canon.test.ts` (8), références de Coupole régénérées (`references_animations.py … newtoncannon`),
  `tests/e2e/canon.spec.ts` (3 moteurs × 3 formats : recherche, module, fiche, question, Feu, Espace, repères,
  flèche à la souris et au doigt, préréglage, défi Dimorphos, molette), trois pages de plus dans le balayage axe-core.
- Captures (bureau 1440 px, iPhone 15, clair et sombre) : hors dépôt (dossier de travail local).
- Publication (tag, Pages) : sur accord seulement.

## 2026-11-11/12 — 0.7.0 puis 0.7.1 publiées sur Pages (canon de Newton)
- 0.7.1 = jumelle de Coupole 0.9.1 : aimant v₁/v₂ (`Reglage.AIMANT = 4`, `aimanter`, dans `depuisCurseur`),
  `limite_apercu` + `conique` renvoyant `([number, number] | null)[]` (dessin en morceaux).
- Vérifié : vitest + Playwright verts, Pages déployé.

### NOTE DE REPRISE (15/11/2026)
- main = a4ae58d (0.7.1), en ligne. Rien en cours. Restes : ceux de Coupole (manuels, éventuelle animation parallaxe/ua).

## 25/11/2026 — 0.8.0 : quatre animations de cours (101 animations ; branche `animations-cours`, fusionnée)
Jumelles de Coupole 0.10.0 (méthode de transposition habituelle ; valeurs identiques au caractère près, FR et EN) :
- `src/calc/diffraction.ts` + `src/anim/animations/resolution.ts` — diffraction et pouvoir de résolution (Télescopes) ;
  image 72 × 72 en `fillRect` aux bords entiers (pas de liseré), même étirement logarithmique qu'au bureau.
- `src/calc/elements_orbitaux.ts` + `elements_orbite.ts` — les éléments d'une orbite (Renaissance) ; côtes chargées à la
  demande (`chargerCotes`), trace au sol par `cotesCarte`.
- `src/calc/hohmann.ts` + `hohmann.ts` — le transfert de Hohmann (Renaissance).
- `src/calc/meteores.ts` + `radiant.ts` — étoiles filantes et radiant (Petits corps) ; générateur de Park et Miller
  (16807 x mod 2³¹ − 1, exact en double) : mêmes étoiles filantes qu'au bureau.
- Textes, catalogue et références régénérés (`exporter_coupole.py`, `references_animations.py`), modules et recherche
  (`importer_contenu.py`, ANIMATIONS_AJOUTEES), « Ce qu'il faut voir » (`a_voir_suite.ts`), comptes 101, NOTICE,
  CHANGELOG, README.
- Vérifié : `npm test` 1 204 réussis ; Playwright `audit.spec.ts` (chromium-bureau) 30/30, dont les 101 animations,
  chaque réglage actionné ; garde-fou de confidentialité 3/3.

### NOTE DE REPRISE (25/11/2026)
- main = 0.8.0 (poussé ; Pages se publie depuis main). Reste : voir la note du même jour dans Coupole.

## 25/11/2026 (suite) — 0.9.0 : quatre animations de cours de plus (105 animations ; branche `animations-cours-2`)
Jumelles de Coupole 0.11.0 (valeurs identiques au caractère près, FR et EN) :
- `src/calc/interferometrie.ts` + `interferometrie.ts` (complexes en couples [re, im]) ;
- `src/calc/occultation.ts` + `occultation.ts` (même élimination de Gauss, même générateur de Park et Miller) ;
- `src/calc/kozai.ts` + `kozai.ts` (RK4 vectoriel sans trigonométrie : mêmes trajectoires) ;
- `src/calc/lagrange.ts` + `lagrange.ts` (bissection, RK4 avec Coriolis, zones interdites mises en cache).
- Textes, catalogue, références (`exporter_coupole.py`, `references_animations.py`), modules et recherche
  (`importer_contenu.py`, ANIMATIONS_AJOUTEES ; cas de Coupole recopiés), « Ce qu'il faut voir », comptes 105,
  NOTICE, CHANGELOG, README, version 0.9.0.

## 25/11/2026 — Planificateur de parallaxe (0.10.0 en préparation, non publiée)
- `src/calc/td_planif.ts` (jumeau de `coupole/modules/td/planif.py`) : ISS par satellite.js, Lune par lune_meeus
  (même algorithme qu'erfa.moon98), Soleil Meeus chap. 25, étoiles BSC5 (`src/donnees/genere/etoiles_v55.json`, exporté
  par `exporter_coupole.py`) précessées IAU 1976 + GAST. `src/app/page_td_planif.ts` (#/td/planif) : tableau, ciel des
  deux lieux, détail, CSV, .ics. TLE : CelesTrak puis ARISS (CSP `connect-src` + live.ariss.org), aussi pour la page
  Parallaxe.
- Tests : `tests/unit/td_planif.test.ts` (créneaux et instants identiques à Coupole, skyfield ≤ 0,15°, Sage) ;
  e2e `td.spec.ts` « Planificateur » (CelesTrak 503 → ARISS, 7 créneaux, agenda, Lune) sur les 9 projets.
- Piège : pas de `style=` en ligne (CSP `style-src 'self'`) → classes `.pl-pt1/.pl-pt2`.
- [ ] Publier avec Coupole 0.12.0 (version, date).

## 25/11/2026 (suite) — animations de cours P6 à P10 (112 animations ; dans l'entrée 0.10.0, non publiée)
Jumelles des sept animations de Coupole 0.12.0 (valeurs identiques au caractère près, FR et EN) : `src/calc/` et
`src/anim/animations/` `diagramme_ae`, `assistance`, `cratere`, `libration`, `precession`, `resonances` (intégration de
`calc/lagrange.ts`), `roche`. Conversions d'angles par `radians`/`degrees` de `noyau/py.ts` et `pmod` pour le modulo
de Python (sinon un ulp d'écart). Textes, catalogue, références, modules, recherche régénérés ; « Ce qu'il faut voir » ;
comptes 112 ; NOTICE, CHANGELOG, README. e2e : `--output` hors du dépôt quand un autre chantier lance Playwright.

## 25/11/2026 (soir) — animations de cours P11 à P13 (115 animations ; dans l'entrée 0.10.0, non publiée)
Jumelles de Coupole 0.12.0 (valeurs identiques au caractère près, FR et EN) : `src/calc/` et `src/anim/animations/`
`seculaire` (précession séculaire, Laplace-Lagrange, MOID), `mutuels` (phénomènes mutuels des satellites galiléens,
découpe de l'ombre par `save`/`setClipPath`/`restore` : sur une toile, `setClipRect` n'agrandit jamais une découpe),
`trainees` (traînées de météoroïdes, `Aleatoire` de `calc/meteores.ts`, `pround` pour le `round` de Python). Textes,
catalogue, références (`exporter_coupole.py`, `references_animations.py`), modules (ANIMATIONS_AJOUTEES : solar,
solarsystemdebris) et recherche régénérés ; « Ce qu'il faut voir » ; comptes 115 ; NOTICE, CHANGELOG, README.
Piège : une méthode `vue` masque `Animation.vue` (vues 3D) → `vue_dessus`.
- P14 : orbites de halo dans `lagrange` (`calc/lagrange.ts` : `Halo` de Richardson, `pas_rk4_3`, `jacobi_etat`, état
  plan ou 3D `EtatQ` ; panneau « vue du grand astre »). P15 : anneaux de Newton dans `interferometry` (choix
  « montage », réglages de l'autre montage masqués par `setVisible`, `couleur_blanche` par `xyz`/`rgb_de_xyz` de
  `calc/lumiere.ts`). Références régénérées.


## 25/11/2026 (soir) — publication
- Version publiée sur demande (« publie ») : Coupole Web 0.10.0, Pages (commit f5c6328). Reste : simulateurs NAAP des cours à venir, inventaire #86.

## 26/11/2026
- Choisir un lieu : zoom au pincement à deux doigts, molette autour du curseur et pas cumulés (0c5d7e9, a37092b), en ligne.

## 27/11/2026 — Pluies de météores (0.11.0, non publiée)
- [x] `src/calc/td_meteores.ts` (jumeau de Coupole `td/meteores.py`), page `#/td/meteores` (`page_td_meteores.ts`,
  onglets Calendrier / Une nuit / Campagne / Réduction) ; données exportées par `outils/exporter_coupole.py`
  (`src/donnees/genere/meteores_imo.json`) ; fonctions de `td_planif.ts` exportées (gast, précession, Soleil…).
- [x] Tests : `tests/unit/td_meteores.test.ts` (11 : Sage + références du bureau : calendriers 2026-2027 à la minute,
  radiants et ZHR toute l'année, trois nuits à 0,02°, campagne), e2e « Pluies de météores » (3 formats).
- [x] Piège : un grand tableau dans un panneau d'onglets débordait sur téléphone (page à 990 px) → `min-width: 0` sur
  les panneaux de `.td-resultats` ; styles d'onglets copiés de classe.css (non chargée hors modules).

## 01/12/2026 — Synthèse d'ouverture (116 animations ; dans l'entrée 0.11.0, non publiée)
- [x] `src/calc/synthese.ts` (FFT radix 2 écrite ici, Park-Miller, mêmes arrondis floor(x + ½)) et
  `src/anim/animations/synthese.ts` : jumeaux de Coupole 0.13.0 (valeurs identiques au caractère près, FR et EN ;
  images par canevas hors écran, absentes des tests unitaires). Textes, catalogue, références (`exporter_coupole.py`,
  `references_animations.py`), modules (ANIMATIONS_AJOUTEES : telescopes) et recherche (cas de Coupole recopiés,
  fiche `telescopes_synthese_ouverture`) ; « Ce qu'il faut voir » ; comptes 116 ; NOTICE, CHANGELOG, README.
- [x] `outils/references_synthese.py` → `tests/references/synthese_reference.json` (9 cas : mesures, grille, lobe,
  pixels du dirty beam et de la dirty image, CLEAN ; modèles ; optique de Fourier) et `synthese_sage.json` ;
  `tests/unit/synthese.test.ts` (17 tests).

## 02/12/2026 — provenance des animations propres à Coupole (fc2aaee)
- [x] Même défaut que le bureau (clé `anim_<id>_adapte` affichée sous le titre) : textes réexportés de Coupole
  (`outils/exporter_coupole.py ../Coupole`), test `tests/unit/provenance.test.ts`. Pages redéployé au push. Non publiée (0.11.0).

## 02/12/2026 — météo des créneaux (dans l'entrée 0.11.0, non publiée)
Demande : une météo adaptée au planificateur du TP de parallaxe (deux observateurs : le créneau ne vaut que si les
deux lieux sont dégagés), et à la nuit des pluies de météores, jumelle de Coupole 0.13.0.
- [x] `src/calc/td_meteo.ts` (jumeau de `coupole/modules/td/meteo.py` : échéances, lecture des réponses, interpolation,
  pastilles, ensemble, statistique ERA5, requêtes regroupées, cache `localStorage` « coupole-meteo:… » 1 h / 30 j,
  colonnes CSV, ligne d'agenda) ; `td_planif.ts` : `completerMeteo()`, CSV et ICS ; vue `src/app/meteo_vue.ts`
  (mêmes textes, exportés de Coupole : clés `wx_*`, `pl_meteo*`, `pl_col_meteo`).
- [x] Pages : case « Météo des deux lieux » (cochée par défaut, mémorisée), colonne « Météo » (pastilles par classes
  `.wx-vert/.wx-orange/.wx-rouge` : la politique de sécurité refuse `style="…"`, trouvé par l'e2e), détail au survol
  et dans le panneau ; la météo arrive après les créneaux (tableau utilisable pendant les requêtes). Pluies de
  météores, onglet « Une nuit » : case « Météo du lieu », une requête pour toutes les heures de la nuit noire.
- [x] CSP (`vite.config.ts`) : `ensemble-api.open-meteo.com` et `archive-api.open-meteo.com` ajoutés ; CORS vérifié
  (les trois API répondent `Access-Control-Allow-Origin: *`).
- [x] Tests : `tests/unit/td_meteo.test.ts` (27 : les 17 cas de référence du bureau sur réponses réelles enregistrées —
  niveaux, pastilles, valeurs, probabilités, colonnes CSV et lignes d'agenda identiques ; échéances, interpolation,
  pastilles, statistique, adresses ; requêtes regroupées ; repli sans réseau ; nuit de météores) ; e2e
  `td.spec.ts` : Open-Meteo simulé (réponses enregistrées), colonne, état, au plus une requête par lieu et par type.
  Références : `python3 ../Coupole/outils/verif_meteo/reference_web.py tests/references`.

## 02/12/2026 — publication 0.11.0
- Version publiée sur demande (« publie ») : 0.11.0 (pluies de météores, synthèse d’ouverture, météo des créneaux), avec Coupole 0.13.0. Test e2e canon WebKit téléphone : délai du défi 200 s (CI lente).

### NOTE DE REPRISE (02/12/2026)
- **En production** : **0.11.0** (Pages déployé), jumelle de Coupole 0.13.0.
- **Météo des créneaux** : `src/calc/td_meteo.ts`, `src/app/meteo_vue.ts` ; requêtes directes vers Open-Meteo (CORS vérifié) ;
  CSP élargie à `ensemble-api` et `archive-api.open-meteo.com` ; pastilles par classes CSS (la CSP bloque les styles en ligne) ;
  statistique ERA5 en stockage local (~350 Ko par lieu, ignorée si quota plein).
- **Vérifié** : vitest 1 395 réussis, tsc OK, mêmes 17 cas de référence que le bureau ; e2e planificateur/météores 54/54.
- **À surveiller** : `canon.spec.ts` en WebKit téléphone est lent en CI (délai du défi porté à 200 s).
- **Prochaines étapes** : comme Coupole ; textes exportés par `python3 outils/exporter_coupole.py ../Coupole`.

## 06/12/2026 — « Autour d'un trou noir » (0.12.0, publiée sur demande)
Demande : porter dans Coupole Web le simulateur Ergosphère ; première étape retenue, la visite guidée.
- [x] `outils/exporter_ergosphere.py ../Ergosphere` : nuanceur Godot → GLSL ES 3.00 (`src/relativite/genere/nuanceur.ts`),
  scènes calculées par le cœur d'Ergosphère (`ergosphere visite` → `src/donnees/genere/trou_noir.json`), étoiles
  (`public/trou-noir/etoiles.bin`). Ni WebAssembly ni changement de la politique de sécurité.
- [x] `src/relativite/visite.ts` (étapes, rotation du repère le long de l'orbite, exposition unique, étoiles en cases) ;
  `src/app/page_trou_noir.ts` (WebGL 2, résolution réglée sur la cadence, repli sans WebGL) ; route `#/trou-noir`,
  carte dans `#/td` ; textes `src/i18n/ui_trou_noir.ts`.
- [x] Tests : `tests/unit/visite_trou_noir.test.ts` (repère orthonormé dans la métrique le long de l'orbite, exposition,
  étoiles) ; `tests/e2e/trou_noir.spec.ts` (9 projets) ; vitest 1 400, axe-core verts.
- [x] Publié le 06/12 (« publie ») : 0.12.0, web seul (pas de version jumelle de Coupole). Pas vu sur un vrai téléphone ni une vraie
  carte graphique (les essais tournent en rendu logiciel). Pas de jumeau dans l'appli de bureau. Suite possible : vol
  libre et instruments.
- 0.12.1 (06/12) : la CI échouait sur `trou_noir.spec.ts` en chromium-tablette (rendu logiciel, délai d'une minute) ;
  la résolution part de 0,35 puis monte, délai du test porté à 180 s.
- 0.13.0 (06/12) — retour de l'utilisateur : « un peu pourri, c'est statique, et ne le mets pas dans les TD ».
  Films de 480 images clés par scène, calculés par `ergosphere visite` (`public/trou-noir/films.bin`, 19 valeurs par
  image) : orbites intégrées, chute dans Sgr A* (nouvelle étape, 10 au total), tour de Cygnus X-1 par observateurs
  immobiles. Regard au doigt ou à la souris (`regarder`). Carte déplacée des TD vers l'accueil.
  Non élucidé : si son téléphone demande « réduire les animations », la page démarre en pause (comme les autres
  animations du site) ; à vérifier avec lui si l'image reste figée.

## 07/12/2026 — Gaia DR4 (non publié)
- Mêmes données que Coupole (bureau), exportées par `outils/exporter_coupole.py` : étoiles réelles d'Orion (23 sur 60 en
  Gaia DR4, parallaxe corrigée du biais `tentative_parallax_bias`), 117 fiches des animations, textes FR/EN ; Trapèze en
  comparaison DR4 399,7 ± 2,7 pc (défaut inchangé : VLBA 388 ± 5 pc).
- `src/anim/fiche_texte.ts` : traductions des nouvelles méthodes (« Gaia DR4 (peu fiable) », « parallaxe brute »,
  « biais de parallaxe »), identiques au bureau. Références `tests/references/{animations,orion3d_reference}.json`
  régénérées ; NOTICE et README (crédits Gaia DR4 et DR3).
- **Vérifié** : vitest 1 407 réussis, build OK ; e2e : fiches des animations à étoiles réelles, Orion en 3D.
- Pas de version publiée.

## 07/12/2026 (suite) — fiche « Parallaxe et distance » et Proxima en Gaia DR4 (non publié)
- Jumeau de Coupole (section du même jour dans son PROGRESSION.md : requête, SageMath). Contenu réimporté
  (`outils/importer_contenu.py`) : seuls `public/contenu/fiches/stellarprops2_parallax.json` et `public/contenu/sources.json`
  changent (DR4 publiée le 2/12/2026 ; référence arXiv:2612.06191). `src/anim/animations/parallaxe.ts` : Proxima
  768,0851 mas (Gaia DR4 corrigée du biais) au lieu de 768,0665 (DR3) ; bulle d'aide réexportée (`exporter_coupole.py`).
  NOTICE : référence DR4 précisée.
- Vérifié : vitest 1 407/1 407, build, Playwright `modules.spec.ts` (chromium-bureau, 6/6).

## 07/12/2026 — « Autour d'un trou noir » : les équations en direct

- Panneau à ouvrir sous l'image : cinq cartes (métrique, quadrivitesse, géodésique, grandeurs conservées, courbure),
  valeurs qui suivent le film, « Aller plus loin » à deux niveaux, lien vers le chapitre 5 du manuel d'Ergosphère.
  Code : `src/relativite/equations.ts`, `src/app/panneau_equations.ts` ; les films portent 25 valeurs par image
  (les termes dérivés de la métrique viennent du cœur d'Ergosphère, `outils/exporter_ergosphere.py`).
- Publié sur demande de l'utilisateur (commits 259f00b et 5228941).
- Formules composées en MathML (fractions empilées, indices et exposants superposés, police STIX Two Math déjà
  embarquée) : commit 40ddb14, **en local, pas encore publié**.
- Non porté : le pilotage (sur le web le vaisseau vole seul) ; le chapitre du manuel reste un PDF en lien.
- Pistes : Riemann composante par composante, Γ un par un, transport parallèle, diagramme de Kruskal.

## 08/12/2026 — « Autour d'un trou noir » : prendre les commandes (en local, pas encore publié)

- Bouton « Prendre les commandes » : le vaisseau est repris à l'image courante du film (position et vitesse), puis
  avancé par le cœur d'Ergosphère compilé en WebAssembly (`public/trou-noir/vol.wasm`, 61 Ko, chargé au premier clic,
  mis en cache hors ligne). Pilotage assisté : flèches du clavier ou manche à quatre boutons tenus enfoncés ; poussée
  ÷10 / ×10, temps plus lent / plus rapide, Recommencer, retour à la visite. Le panneau des équations reçoit la
  quadri-accélération des moteurs.
- Code : `src/relativite/vol.ts` (chargement vérifié, réglages de départ), `src/app/page_trou_noir.ts` (poste de
  pilotage), `outils/exporter_ergosphere.py` (copie le module et inscrit son empreinte et le commit d'origine dans
  `src/relativite/genere/vol.ts`).
- 🔴 Recompiler le module dans Ergosphère (`outils/construire_web.sh`) impose de relancer l'export ici : la page
  refuse un module dont la taille ou l'empreinte SHA-256 ne sont pas celles inscrites.
- Sécurité : empreinte vérifiée avant compilation, aucun import, liste d'exports fermée, numéro de disposition,
  entrées bornées des deux côtés ; CSP `script-src 'self' 'wasm-unsafe-eval'` (vite.config.ts).
- Essais : `tests/unit/vol_trou_noir.test.ts` (8), second essai de `tests/e2e/trou_noir.spec.ts`.
- Non porté d'Ergosphère : pilotage libre (orientation à la main), schémas d'espace-temps, mode voyage, cours par phase.


## 25/12/2026 — « Autour d'un trou noir » : école de pilotage, trajectoire prévue, potentiel effectif (en local, pas publié)

Demande de l'utilisateur : audit du vol piloté, physique vérifiée, équations du cours visibles, modes d'apprentissage
du pilotage (« je galère »), meilleur rendu des effets relativistes.

- **Audit** : la physique du cœur était déjà contrôlée (21 essais contre des formules fermées). Ce qui manquait au
  pilote : savoir où il va (pas de trajectoire prévue), des commandes selon le mouvement (← → poussaient « de côté »,
  sens dépendant de l'orbite), l'équation qui décide du mouvement radial, et un parcours guidé.
- **Cœur d'Ergosphère** : `constantes` (E, L_z, Carter Q ; conservation testée sur une orbite inclinée de Kerr),
  `sens_du_mouvement`, `prevoir`. Module wasm : `prevoir`, `prevu`, valeurs 40–44, disposition 3 (69,5 Ko).
- **Page** : `src/relativite/potentiel.ts` (V₊(r), R(r) de Carter, bornes), `src/relativite/ecole_vol.ts` (8 leçons),
  `src/app/vue_dessus.ts` (tirets de la prévision, `dessinerPotentiel`), repères « cap / arrière » posés sur l'image,
  verdict « moteurs coupés », équation radiale avec formule = mesure. École : toujours Sgr A*, orbite r = 30.
- **Rendu** : Voie lactée diffuse (`public/trou-noir/voie_lactee.webp`, 48 Ko, cube NASA réduit à 672 px par face),
  table couleur → température exportée (`table_inverse`) ; table neutre pour poussières/radio (absentes du web).
  Piège : sans la seconde ligne de la table, le ciel sortait vert.
- **Formules** : parenthèses appariées étirées autour des fractions (`fermeture()` dans `panneau_equations.ts`).
- **Essais** : 1 632 unitaires (dont un vol scripté qui réussit les 8 leçons) ; e2e trou noir sur les 9 projets.
- **Pas fait** : poussée hors du plan de l'orbite ; leçons autour d'un trou en rotation (ergosphère, entraînement) ;
  vue arrière ; l'application de bureau (Godot) n'a pas encore l'école ni la trajectoire prévue ; Firefox sans WebGL 2
  dans les essais (sautés).

## 09/12/2026 — « Les miroirs du JWST » (`jwstmirrors`, 117 animations, non publié)
- Jumelle de l'animation de Coupole : `src/calc/pupille.ts` (FFT radix 2 écrite ici, élaguée), `src/calc/jwst_optique.ts`,
  `src/anim/animations/jwst.ts` ; textes exportés de Coupole, références `animations.json` régénérées pour
  `jwstmirrors`, `outils/references_jwst.py` → `tests/references/jwst_reference.json` + `jwst_sage.json`,
  `tests/unit/jwst.test.ts` (7 tests, dont la mesure : tache ± 32 λ/D ≈ 6 ms, pupille ≈ 6,5 ms sous Node).
- « Ce qu'il faut voir » FR/EN, comptes 117, fiches réimportées, NOTICE, CHANGELOG, README.
- **Reste** : foyers et trains de miroirs, seeing contre diffraction.

## 09/12/2026 — « Seeing contre diffraction » (`seeing`, 118 animations, non publié)
- Jumelle de l'animation de Coupole : `src/calc/turbulence.ts` (écran de Kolmogorov par FFT 512² + 5 × 8
  sous-harmoniques, mêmes tirages Park-Miller que Coupole, Γ de Lanczos, J₀), `src/anim/animations/seeing.ts`
  (exporte `Toile`/`toile_rgb` de `jwst.ts`) ; textes exportés de Coupole, `animations.json` régénérées pour `seeing`,
  `outils/references_seeing.py` → `tests/references/seeing_reference.json` + `seeing_sage.json`,
  `tests/unit/seeing.test.ts` (8 tests ; mesure sous Node : écran réduit ≈ 60 ms une fois par graine, pose courte
  8,2 m ≈ 20 ms, 1 m ≈ 10 ms).
- « Ce qu'il faut voir » FR/EN, comptes 118, fiche `telescopes_resolution` réimportée, NOTICE, CHANGELOG, README.
- Vérifié : vitest 1 446/1 446, tsc, `npm run build`.
- **Reste** : foyers et trains de miroirs (P16).

## 09/12/2026 — « Foyers et trains de miroirs » (`telescopefoci`, 119 animations, non publié)
- Jumelle de l'animation de Coupole : `src/calc/trains_miroirs.ts`, `src/anim/animations/foyers.ts` ; textes exportés
  de Coupole, `animations.json` régénérées pour `telescopefoci`, `outils/references_foyers.py` →
  `tests/references/foyers_reference.json` + `foyers_sage.json`, `tests/unit/foyers.test.ts` (10 tests ; éventails ×3
  et courbes de rotation bien sous 100 ms).
- « Ce qu'il faut voir » FR/EN, comptes 119, fiche `telescopes_telescopes` réimportée, `recherche_cas.json`, NOTICE,
  CHANGELOG, README.

## 09/12/2026 — « Optique adaptative et étoile laser » (`adaptiveoptics`, 120 animations, non publié)
- Jumelle de la nouvelle animation de Coupole : `src/calc/optique_adaptative.ts` (noyau identique au caractère près :
  partie basse de l'écran par FFT élaguée — seules les colonnes kx² ≤ kc² — en cache, échantillonnage bilinéaire,
  plans pondérés, bilan Hardy/Fried/Maréchal), `src/anim/animations/optique_adaptative.ts` (8 panneaux en 2 × 4 ou
  4 × 2), texte « Ce qu'il faut voir » dans `src/i18n/a_voir_suite.ts`, textes et catalogue réexportés
  (`exporter_coupole.py`).
- Tests : `tests/unit/optique_adaptative.test.ts` (11 : noyau contre `optique_adaptative_reference.json` produit par
  `outils/references_optique_adaptative.py` dans le conteneur de Coupole, contre `optique_adaptative_sage.json`,
  comportements, durées) ; `references_animations.py /src adaptiveoptics` ; comptes 120 et « vingt-trois ».
- `importer_contenu.py` : `telescopefoci` (oublié) et `adaptiveoptics` dans le module « Télescopes ».
- Performance : pire opération 91 ms (nouveau filtre + images à 8,2 m / 0,5 µm), 16 ms par pas de temps.

## 09/12/2026 — « Lentilles, chromatisme et rapport f/D » (`lenses`) et « Spectrographe et résolution spectrale » (`spectrograph`), 122 animations, non publié
- Jumelles des nouvelles animations de Coupole : `src/calc/lentilles.ts` (dont une `erf` en double précision, série à
  termes positifs), `src/calc/spectrographe.ts` (Si : série + fraction continue de Lentz), `src/anim/animations/
  lentilles.ts` et `spectrographe.ts` (courbe R(s) en cache), textes « Ce qu'il faut voir » dans
  `src/i18n/a_voir_suite.ts`, textes et catalogue réexportés (`exporter_coupole.py`).
- Tests : `tests/unit/lentilles.test.ts` (6) et `spectrographe.test.ts` (4) contre les références du bureau
  (`outils/references_lentilles.py`, écrit aussi celles du spectrographe) et SageMath ; `references_animations.py /src
  lenses spectrograph` ; comptes 122 et « vingt-cinq ».
- `importer_contenu.py` : `lenses` et `spectrograph` dans le module « Télescopes » ; fiches réimportées.

## 09/12/2026 — « Microlentille gravitationnelle » (`microlensing`) et « Ondes gravitationnelles : le chirp » (`gwchirp`), 124 animations, non publié
- Jumelles des nouvelles animations de Coupole : `src/calc/microlentille.ts` (complexes à la main ; racines par
  Laguerre avec déflation puis Laguerre sur le polynôme entier et 2 pas de Newton, en réels sans objets ; module sans
  `Math.hypot`, lent dans V8 : 43 → 21 ms par courbe), `src/calc/chirp.ts`, `src/anim/animations/microlentille.ts` et
  `chirp.ts`, textes « Ce qu'il faut voir » dans `src/i18n/a_voir_suite.ts`, textes et catalogue réexportés.
- Tests : `tests/unit/microlentille.test.ts` (5, dont durées en temps de calcul) et `chirp.test.ts` (2) contre les
  références du bureau (`outils/references_microlentille.py`) et SageMath ; `references_animations.py /src
  microlensing gwchirp` ; comptes 124 et « vingt-sept ».
- `importer_contenu.py` : `microlensing` (Planètes extrasolaires), `gwchirp` (Évolution stellaire, Étoiles doubles) ;
  fiches réimportées.
- Performance (Node, seul) : courbe complète ≤ 24 ms (grande caustique), OGLE 10 ms, contours 0,2 ms ; images de 17 à
  24 ms (médiane) en Chromium sans accélération.

## 09/12/2026 — « Télescopes X : l'incidence rasante » (`xraymirrors`) et « Simulation numérique : pas de temps et stabilité » (`numericalsim`), 126 animations, non publié
- Jumelles des nouvelles animations de Coupole : `src/calc/rayons_x.ts` (Fresnel en complexes à la main, Wolter tracé
  exactement, jeu de XMM-Newton par la sécante, masque MURA, bruit par le générateur Park-Miller de `pupille.ts`),
  `src/calc/simulation_num.ts` (quatre schémas, advection en boucle simple : 4 000 pas × 400 cases en 6-14 ms),
  `src/anim/animations/rayons_x.ts` et `simulation_num.ts` (légendes empilées, une ligne par courbe, pour tenir sur
  téléphone), textes « Ce qu'il faut voir » dans `src/i18n/a_voir_suite.ts`, textes et catalogue réexportés ;
  `exporter_coupole.py` recopie `henke_au_ir.json` (facteurs de Henke, CXRO) dans `src/donnees/genere/`.
- Tests : `tests/unit/rayons_x.test.ts` (7) et `simulation_num.test.ts` (5) contre les références du bureau
  (`outils/references_rayons_x.py`) et SageMath, durées comprises ; schémas instables comparés à l'échelle de leur
  maximum (un ulp d'écart sur exp() au départ y grandit plus vite que la solution) ; `references_animations.py /src
  xraymirrors numericalsim` ; comptes 126 ; `recherche_cas.json` régénéré.
- `importer_contenu.py` : `xraymirrors` (Télescopes), `numericalsim` (Renaissance) ; fiches réimportées.
- Vitest 1 560 réussis, tsc sans erreur, `npm run build` (morceaux : rayons_x 39 Ko, simulation_num 13 Ko).


## 09/12/2026 — publication 0.14.0
- Publiée sur demande (« publie ») : **Coupole 0.14.0** (tag v0.14.0, Release construite par la CI, « Latest ») et **Coupole Web 0.14.0** (Pages).
- Contenu : dix animations des cours « Ondes et instruments » (séances 6-7) — jwstmirrors, seeing, telescopefoci,
  adaptiveoptics, lenses, spectrograph, microlensing, gwchirp, xraymirrors, numericalsim (126 animations) ; Gaia DR4
  (étoiles réelles d'Orion, fiche « Parallaxe et distance », Proxima).
- Vérifié avant publication : pytest complet 1 995 réussis / 31 sautés (bureau) ; vitest 1 560, tsc, build (web).
- Reste proposé : aberrations de Seidel / anastigmat (partiellement couvert par telescopefoci). Test de durée
  `test_animations_sans_gel_ni_exception` instable sur machine chargée (anciennes animations : aperturesynthesis,
  occultation, spectrum010, resolution, meteoroidtrails).

## 09/12/2026 — « Les aberrations optiques (Seidel) » (`aberrations`), 127 animations, non publié
- Jumelle de la nouvelle animation de Coupole : `src/calc/seidel.ts` (front d'onde, rayons, Zernike, variances,
  meilleur foyer, tache par `intensite_focale` de `pupille.ts`, Strehl au centre de la tache recentrée, champ,
  combinaisons de miroirs) et `src/anim/animations/seidel.ts` (trois montages, comme au bureau) ; « Ce qu'il faut
  voir » FR/EN dans `src/i18n/a_voir_suite.ts` ; textes et catalogue réexportés.
- Tests : `tests/unit/seidel.test.ts` (7) contre les références du bureau (`outils/references_seidel.py`) et SageMath,
  durée comprise (FFT + Strehl + taches < 100 ms) ; `references_animations.py /src aberrations` ; comptes 127 ;
  `recherche_cas.json` régénéré.
- `importer_contenu.py` : `aberrations` (Télescopes) ; fiches réimportées.
- Vitest 1 578 réussis, tsc sans erreur, `npm run build` (morceau seidel 17 Ko).

## 09/12/2026 — Pluies de météores : planificateur d'une nuit d'observation (non publié)
- Jumeau du bureau : `src/calc/td_relief.ts` (profil asynchrone, annulable, gardé dans `localStorage`
  `coupole-relief-v1:<lat>_<lon>`, `rl_err_hors_ligne` sans réseau ni profil), `td_meteores.ts` (crépuscules, Lune
  et relief, `champsNuit`, `tableauHoraire`, `csvHoraire`, LM IMO, `seanceImo`, `texteImo`) ; données
  `src/donnees/genere/lm_imo.json` et textes réexportés depuis Coupole.
- Page : relief, lueurs, lieux gardés, « Où regarder », heure par heure (CSV, page imprimable), LM par comptage,
  onglet « Séance IMO » (repères gardés sur l'appareil). Téléphone : les tableaux larges dilataient la grille (min-width
  auto) et la page débordait de 30 px : `min-width: 0` sur les enfants des panneaux, tableaux défilant dans leur cadre,
  légende du graphique sur deux lignes ; vérifié par e2e (`scrollWidth ≤ innerWidth`).
- Tests : `tests/unit/td_meteores_planif.test.ts` (références SageMath et bureau, réseau simulé, < 100 ms),
  e2e « Planificateur de nuit des météores » (profil en cache puis hors ligne, exports, LM, séance, lieux) sur
  Chromium, Firefox, WebKit × téléphone, tablette, bureau : 18/18 avec l'ancien test météores.

## 09/12/2026 — Synthèse d'ouverture : montage « bricoler » (non publié)
- Jumeau du bureau : `src/calc/bricolage.ts` (grille 256², FFT paresseuse, pinceau hermitien, formes, échange
  module/phase, image chargée par `createImageBitmap`, jamais envoyée) ; `tf_inverse_complexe` dans `synthese.ts` ;
  animation : montage « bricoler », traits au doigt (la scène bloque le défilement pendant le trait), rendu regroupé
  par `requestAnimationFrame` (une FFT par image affichée, ~3 ms pour 256²). Textes réexportés ; « Ce qu'il faut voir ».
- Idée du site « 2D FFT » de monman53 : l'idée seulement, ni code ni image (NOTICE).
- Tests : `tests/unit/bricolage.test.ts` (références `outils/references_bricolage.py` et SageMath, une FFT par
  lecture, durées < 100 ms), `tests/e2e/bricoler.spec.ts` (dessin au doigt sans défilement, page sans débordement sur
  téléphone, Parseval, image réelle ; image chargée sur Chromium).

## 09/12/2026 — 0.15.0 préparée
- Textes du relief communs avec Coupole (`rl_mnt_aide`, `rl_en_cours_tuiles`, `rl_bascule`, `rl_obtenu_tuiles`,
  réexportés) ; clés `web_rl_*` supprimées de `ui_classe.ts`. Commentaires de `td_relief.ts` : écart mesuré à
  Chamonix 0,5° / 2,6°.
- Parité avec le bureau : `tests/references/relief_tuiles_parite.json` (tuile synthétique en entiers, exportée par
  `outils/exporter_coupole.py`) ; écart 6e-10 m (altitudes), 8e-11° (horizon).
- NOTICE : attribution des Terrain Tiles (joerd, mot pour mot) ; CHANGELOG 0.15.0 FR/EN ; package.json 0.15.0 ; README.
- Vitest 1 607/1 607 (un échec transitoire au premier passage, machine chargée, non reproduit en 3 passages), tsc,
  build, e2e td.spec + bricoler.spec 75 réussis / 6 sautés.
- Reste avant le tag : rien ; poussé sur main (déploiement Pages), tag et Release à poser.

## 09/12/2026 — Foyers et trains de miroirs : correctifs du retour iPad et M2 réglable (non publié)
- Jumeau des correctifs de Coupole (même calcul, mêmes textes réexportés) : point « image de l'étoile à θ » là où
  convergent les rayons (`image_etoile`, il était sur l'axe, 349 mm à côté à 10′), cercle « foyer sur l'axe », tirets
  « détecteur » ; réglages sans effet masqués (setVisible) au lieu de grisés ; « foyer Nasmyth » gardé dans son cadre
  (`etiquette_cadre`) ; barres de transmission sur deux rangs quand les noms se chevauchent (iPad) ; `estFormule` :
  « µm » reconnu comme unité.
- Réglages « Écartement de M2 » (± 30 mm) et « Décentrement de M2 » (± 10 mm), défaut 0, Cassegrain et RC : tracé
  exact, détecteur fixe, résidus agrandis × 10ⁿ dans l'éventail, valeur « M2 déplacé » (RC : +1 mm → foyer +70,2 mm ;
  +28,2 mm → foyer Cassegrain du VLT ; décentrement 1 mm → image −7,33 mm, coma 0,79″).
- CSS : `select`, saisies et interrupteurs désactivés enfin visibles (opacité, curseur interdit, libellé atténué) ;
  avant, un choix désactivé paraissait actif.
- Tests : `foyers.test.ts` (+3 : bureau à 1e-9, SageMath, défaut inchangé), références `foyers_reference.json`
  (`references_foyers.py`, cas M2), `foyers_sage.json`, `animations.json` (telescopefoci) ; vitest 1 610, tsc, build.

## 09/12/2026 — réglages sans effet : masqués, ou signalés quand ils restent pertinents (non publié)
- Jumeau du bureau (mêmes règles, textes réexportés, `animations.json` régénéré en entier) : `setEnabled` → `setVisible`
  dans chirp, filtres, explorateur de spectres, interférométrie (taille et Δm selon l'objet), rayons X, microlentille,
  optique adaptative, lentilles, Seidel, simulation numérique, synthèse d'ouverture ; `setEnabled` ne reste que pour le
  verrou du module de distance (libellé « … (verrouillée) ») et les boutons du corps noir.
- `Reglage.setLibelle()` (libellé et `aria-label` mis à jour par la vue) : Seidel « (sans effet à H = 0) », ω « (sans
  effet si e = 0) ».
- Masqués selon une case : lever héliaque, Kepler, courbe de lumière, configurations (voir PROGRESSION de Coupole).
- Vue d'ensemble du Soleil : indication sur la toile (`dessin.indice`) et heure masquée sans étape 3 ou 4 ;
  Anticythère : l'éclatement bascule en vue de trois quarts.
- Tests : `reglages_utiles.test.ts` (2) ; vitest 1 612, tsc, build ; balayage Playwright relancé en local sur les
  19 animations touchées (plus aucun réglage grisé hors verrou).

## 09/12/2026 — audit physique : deux libellés corrigés (jumeau de Coupole 4cb539b)
- `b37314b` : précession « Décalage du point vernal … (négatif : recul) » ; libration sans rotation « l = ν ».
  Textes réexportés, `animations.json` régénéré pour precession et libration, `tests/unit/audit_physique.test.ts`.
- Vitest ciblé (audit_physique + animations : 765) et tsc verts. Détail de l'audit : PROGRESSION de Coupole.

## 10/12/2026 — audit physique : suite donnée aux approximatifs et non sourcés (jumeau de Coupole ba6cabd)
- Mêmes textes réexportés (`exporter_coupole.py`) et mêmes changements de code : `marechal()` (optique adaptative,
  « approximation : σ² > 1 rad² »), `f` passé au texte du chirp (dernière orbite stable), `DIAMETRES_REELS` et
  `exemple_reel()` (cratère : ligne « Cratère réel » quand l'exemple est réglé tel quel), `E_LAPLACE_LAGRANGE`
  (précession séculaire : « ordre de grandeur » au-delà de e = 0,3), angle de phase des phénomènes mutuels jusqu'à 12°.
- Sources citées (détail : PROGRESSION de Coupole) : VLT-SPE-ESO-10000-2723 tab. 3 et § 3.3.6, Gemini Newsletter 29
  p. 12, Hummel et al. 2013, Earth Impact Database, Hildebrand et al. 1991 ; NOTICE complété.
- `animations.json` régénéré pour les 11 animations touchées, `recherche_cas.json` recopié de Coupole ;
  `tests/unit/audit_physique.test.ts` (+11). Vitest 1 625/1 625, tsc.

## 25/12/2026 — page du trou noir : repos entre deux images coûteuses

- Constat : l'intégration dépassait le délai de 180 s sur la tablette Chromium (2 essais sur 503) depuis l'ajout de la
  Voie lactée : sans carte graphique, les images s'enchaînaient sans pause et la page ne répondait plus.
- Correction (`src/app/page_trou_noir.ts`) : une image qui coûte plus d'un dixième de seconde est suivie d'un repos de
  même durée ; le coût est mesuré de la commande à la fin du calcul. Rien ne change sur une machine rapide.
- Mesuré sur deux cœurs, sans carte graphique : 41 s au lieu de 126 s et 42 s au lieu de 138 s pour les deux essais.
- Même contenu porté dans l'application de bureau Ergosphère 0.2.0, publiée ce jour.
