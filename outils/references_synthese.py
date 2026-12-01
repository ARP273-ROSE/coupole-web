"""Références de la synthèse d'ouverture, tirées du noyau sans Qt de Coupole (coupole/modules/anim/synthese.py) :
mesures (u, v), couverture de la grille, lobe principal, dirty beam et dirty image en quelques pixels, CLEAN, optique
de Fourier, pour plusieurs réseaux et réglages.  Les tests TypeScript (tests/unit/synthese.test.ts) refont les mêmes
calculs avec src/calc/synthese.ts.

Usage : python3 outils/references_synthese.py CHEMIN_DU_DEPOT_COUPOLE
Écrit tests/references/synthese_reference.json et recopie tests/references/synthese_sage.json (SageMath)."""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parents[1]
PIXELS = [(0, 0), (0, 5), (3, -7), (10, 10), (-20, 13), (40, -33), (12, -12), (-63, 1)]
CAS = [
    # réseau, lat, dec, h0, h1, λ (mm), champ (″), pondération, R, modèle, lobe primaire, D (m), itérations CLEAN
    ('deux', 45.0, 45.0, 0.0, 0.0, 100.0, 100.0, 'naturelle', 0.0, 'point', False, 25.0, 0),
    ('trois', 45.0, 45.0, -4.0, 4.0, 100.0, 100.0, 'naturelle', 0.0, 'point', False, 25.0, 50),
    ('ligne', 52.9, 60.0, -6.0, 6.0, 210.0, 600.0, 'uniforme', 0.0, 'couple', False, 25.0, 0),
    ('anneau', -30.0, -50.0, -3.0, 2.5, 7.0, 40.0, 'robuste', 0.5, 'disque', True, 12.0, 100),
    ('aleatoire', 19.8, 10.0, -2.0, 2.0, 1.3, 20.0, 'robuste', -1.2, 'gaussienne', False, 6.0, 0),
    ('y_d', 34.1, 45.0, -4.0, 4.0, 60.0, 100.0, 'naturelle', 0.0, 'radiogalaxie', True, 25.0, 200),
    ('y_c', 34.1, 20.0, -6.0, 6.0, 30.0, 100.0, 'uniforme', 0.0, 'nebuleuse', False, 25.0, 0),
    ('y_a', 34.1, 45.0, -1.0, 1.0, 60.0, 100.0, 'naturelle', 0.0, 'radiogalaxie', False, 25.0, 0),
    ('trois', 45.0, -80.0, -6.0, 6.0, 100.0, 100.0, 'naturelle', 0.0, 'point', False, 25.0, 0),
]


def main(coupole: Path) -> None:
    sys.path.insert(0, str(coupole))
    from coupole.modules.anim import synthese as S
    n = S.N_GRILLE
    c = n // 2
    out = {'reseaux': {k: S.reseau(k) for k in S.RESEAUX}, 'instants': S.instants(-4.0, 4.0), 'cas': [],
           'modeles': {}, 'fourier': []}
    for cas in CAS:
        res, lat, dec, h0, h1, lam, champ, pond, rob, mod, prim, dia, nit = cas
        ant = S.reseau(res)
        U, V, M, ts = S.echantillons(ant, lat, dec, h0, h1, lam)
        C, hors = S.couverture(U, V, M, champ)
        W = S.poids(C, pond, rob)
        B = S.faisceau(W)
        _, borne, second, fwhm = S.lobe_principal(B)
        img = S.modele(mod)
        vu = img * S.lobe_primaire(n, champ, dia, lam) if prim else img
        D = S.image_sale(W, S.tf(vu))
        bmin, bmax = S.longueurs(ant)
        rmax = (bmax * 1000.0 / lam) / S.pas_uv(champ)
        e = {'cas': list(cas), 'u0': [float(x) for x in U[:, 0]], 'v0': [float(x) for x in V[:, 0]],
             'n_mesures': int(M.sum()), 'hors': hors, 'somme_c': float(C.sum()), 'cases': int((C > 0).sum()),
             'somme_w': float(W.sum()), 'couvert': S.fraction_couverte(C, rmax), 'borne': borne, 'second': second,
             'fwhm': fwhm, 'B': [float(B[c + y, c + x]) for y, x in PIXELS], 'D': [float(D[c + y, c + x]) for y, x in PIXELS],
             'D_somme': float(D.sum())}
        if nit:
            comp, R, k = S.clean(D, B, 0.1, nit)
            e['clean'] = {'k': k, 'flux': float(comp.sum()), 'residu_max': float(abs(R).max())}
        out['cas'].append(e)
    for mod in S.MODELES:
        img = S.modele(mod)
        out['modeles'][mod] = {'somme': float(img.sum()), 'max': float(img.max()),
                               'pixels': [float(img[c + y, c + x]) for y, x in PIXELS]}
    for mod, mode, r in (('nebuleuse', 'centre', 8), ('nebuleuse', 'exterieur', 8), ('radiogalaxie', 'centre', 20),
                         ('disque', 'tout', 5), ('point', 'centre', 30)):
        V = S.tf(S.modele(mod))
        m = S.masque_fourier(n, mode, r)
        rec = S.reconstruire(V, m)
        out['fourier'].append({'modele': mod, 'mode': mode, 'rayon': r, 'energie': S.energie_gardee(V, m),
                               'pixels': [float(rec[c + y, c + x]) for y, x in PIXELS]})
    dest = ICI / 'tests' / 'references'
    (dest / 'synthese_reference.json').write_text(json.dumps(out, ensure_ascii=False) + '\n', encoding='utf-8')
    shutil.copy2(coupole / 'tests' / 'synthese_sage.json', dest / 'synthese_sage.json')
    print(len(out['cas']), 'cas,', len(out['fourier']), 'cas d’optique de Fourier')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(2)
    main(Path(sys.argv[1]).resolve())
