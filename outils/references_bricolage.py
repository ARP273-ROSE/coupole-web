"""Références de l'optique de Fourier « à bricoler » (troisième montage de la synthèse d'ouverture), tirées du noyau
sans Qt de Coupole (coupole/modules/anim/bricolage.py) : formes toutes faites, empreintes du pinceau, traits dans
l'image et dans le spectre (symétrie hermitienne), échange module/phase, image chargée.  Le test TypeScript
(tests/unit/bricolage.test.ts) refait les mêmes calculs avec src/calc/bricolage.ts.

Usage : python3 outils/references_bricolage.py CHEMIN_DU_DEPOT_COUPOLE
Écrit tests/references/bricolage_reference.json, recopie tests/bricolage_sage.json (SageMath)."""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parents[1]
PARAMS = [(10.0, 40.0, 0.0), (30.0, 24.0, 30.0), (7.5, 13.0, 77.0), (60.0, 64.0, 90.0)]
PIXELS = [(0, 0), (0, 5), (3, -7), (10, 10), (-20, 13), (40, -33), (12, -12), (-63, 1), (100, -100), (-128, 127)]
FREQ = [(0, 0), (1, 0), (0, 3), (6, 2), (-13, 25), (32, 0), (40, -40), (-128, 0), (64, 64)]
TRAITS = [
    ('image', [(30.0, 40.0), (60.0, 45.0), (80.0, 90.5)], 3.0, False),
    ('spectre', [(150.0, 140.0), (170.0, 150.0)], 2.0, False),
    ('spectre', [(0.0, 0.0), (3.0, 128.0)], 1.0, False),
    ('spectre', [(128.0, 128.0), (131.0, 129.0)], 1.5, True),
    ('image', [(128.0, 128.0)], 0.0, False),
    ('image', [(200.0, 10.0), (250.0, 20.0)], 5.0, True),
]


def main(coupole: Path) -> None:
    sys.path.insert(0, str(coupole))
    import numpy as np
    from coupole.modules.anim import bricolage as B
    n = B.N_BRICOLE
    c = n // 2

    def pixels(a):
        return [float(a[c + y, c + x]) for y, x in PIXELS]

    def spectre(V):
        return [[float(V[(c + v) % n, (c + u) % n].real), float(V[(c + v) % n, (c + u) % n].imag)] for u, v in FREQ]

    formes = []
    for cle in B.FORMES:
        for a, p, t in PARAMS:
            img = B.forme(cle, n, a, p, t)
            formes.append({'cle': cle, 'a': a, 'p': p, 'angle': t, 'somme': float(img.sum()),
                           'somme2': float((img * img).sum()), 'pixels': pixels(img), 'spectre': spectre(B.tf(img)),
                           'attendu': list(B.attendu(cle, n, a, p) or [])})
    b = B.Bricolage()
    b.poser(B.forme('nebuleuse', n))
    traits = []
    for cible, pts, rayon, gomme in TRAITS:
        valeur = 0.0 if gomme else b.valeur_pinceau(cible)
        cases = int(B.cases_pinceau(n, pts, rayon).sum())
        b.trait(cible, pts, rayon, valeur)
        I = b.image()
        V = b.spectre()
        traits.append({'cible': cible, 'points': pts, 'rayon': rayon, 'gomme': gomme, 'valeur': valeur, 'cases': cases,
                       'pixels': pixels(I), 'spectre': spectre(V), 'somme2': float((I * I).sum()),
                       'imag_petite': bool(b.imag_max < 1e-12)})
    A_ = B.forme('radiogalaxie', n)
    B_ = B.forme('jwst', n, 60.0)
    ab, ba = B.echange(B.tf(A_), B.tf(B_))
    rng = np.random.default_rng(7)
    rgba = rng.integers(0, 256, size=(4, 4, 4)).astype(int)
    ref = {
        'n': n,
        'formes': formes,
        'tampons': B.tampons([(10.0, 10.0), (13.0, 14.0), (13.2, 14.1), (40.0, 14.0)], 3.0),
        'traits': traits,
        'echange': {'ab': pixels(ab), 'ba': pixels(ba), 'ab_b': B.correlation(ab, B_), 'ab_a': B.correlation(ab, A_),
                    'ba_a': B.correlation(ba, A_), 'ba_b': B.correlation(ba, B_)},
        'gris': {'rgba': rgba.ravel().tolist(), 'image': B.niveaux_de_gris(rgba.ravel(), 4).ravel().tolist()},
        'place': [[w, h, list(B.place_image(w, h, n))] for w, h in ((2, 1), (300, 600), (1920, 1080), (256, 256),
                                                                     (17, 3), (1, 1))],
    }
    sortie = ICI / 'tests' / 'references' / 'bricolage_reference.json'
    sortie.write_text(json.dumps(ref, ensure_ascii=False) + '\n', encoding='utf-8')
    shutil.copy(coupole / 'tests' / 'bricolage_sage.json', ICI / 'tests' / 'references' / 'bricolage_sage.json')
    print(sortie.relative_to(ICI), sortie.stat().st_size, 'octets')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]).resolve())
