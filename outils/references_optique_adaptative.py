"""Références de « Optique adaptative et étoile laser », tirées du noyau sans Qt de Coupole
(coupole/modules/anim/optique_adaptative.py) : partie basse filtrée de l'écran, échantillonnage, fronts d'onde (cible,
étoile guide, miroir, résidu), pentes du Shack-Hartmann, images sans et avec correction, bilan du modèle, recouvrement
des empreintes.  Les tests TypeScript (tests/unit/optique_adaptative.test.ts) refont les mêmes calculs avec
src/calc/optique_adaptative.ts.

Usage : python3 outils/references_optique_adaptative.py CHEMIN_DU_DEPOT_COUPOLE
Écrit tests/references/optique_adaptative_reference.json et recopie tests/references/optique_adaptative_sage.json."""
from __future__ import annotations

import json
import math
import shutil
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parents[1]
POINTS = [(0, 0), (5, 3), (17, 40), (64, 64), (100, 7), (129, 129)]
CASES = [(0, 0), (0, 3), (2, -5), (7, 7), (-12, 9)]
CAS = {
    'defaut': (8.2, 0.12, 2.2, 20, 1000.0, 10.0, 0.0, 3000.0, 'naturelle', True, 1, 0.0),
    'loin': (8.2, 0.12, 1.65, 32, 500.0, 15.0, 25.0, 5000.0, 'naturelle', True, 2, 0.0031),
    'visible': (4.0, 0.08, 0.5, 12, 2000.0, 0.0, 0.0, 3000.0, 'naturelle', True, 1, 0.0),
    'laser_tt': (8.2, 0.12, 2.2, 20, 1000.0, 10.0, 20.0, 8000.0, 'laser', True, 3, 0.002),
    'laser_seul': (1.5, 0.2, 1.25, 8, 300.0, 22.0, 40.0, 12000.0, 'laser', False, 1, 0.0107),
}


def main(coupole: Path) -> None:
    sys.path.insert(0, str(coupole))
    from coupole.modules.anim import optique_adaptative as O, turbulence as T

    def resume(d, r0, lam, n, f, v, th, h, g, tt, gr, temps):
        s = O.Systeme(d, r0, lam, n, f, v, th, h, g, tt, gr)
        I0, I1 = s.image_sans(temps), s.image_avec(temps)
        dm = s.demi
        val = lambda a: [float(a[i % s.m, j % s.m]) for i, j in POINTS]
        return {'dx': s.dx, 'm': s.m, 'demi': dm, 'kc': s.kc, 'kc2': s.kc2, 'somme_t': s.somme_t,
                'pixel_sec': s.pixel_sec, 'alpha': s.alpha, 'decal': s.decal, 'actionneurs': s.actionneurs(),
                'phase': val(s.phase(temps)), 'mesure': val(s.mesure(temps)), 'correction': val(s.correction(temps)),
                'residu': val(s.residu(temps)),
                'var_turb': O.variance(s.phase(temps), s.t), 'var_res': O.variance(s.residu(temps), s.t),
                'strehl_sans': float(I0.max()), 'strehl_avec': float(I1.max()),
                'cases_avec': [float(I1[dm + y, dm + x]) for x, y in CASES],
                'decalage': s.decalage_sec(I1), 'pentes': [list(p) for p in s.pentes(temps)[:12]],
                'n_pentes': len(s.pentes(temps)), 'modele': s.modele(), 'recouvrement': s.recouvrement()}

    e = T.Ecran(1, 0.12, 0.05)
    Hb = O.base_basse(1, 1600)
    xs = [-3.7, 0.0, 0.013, 12.5, 30.02]
    ys = [-1.1, 0.4, 7.77]
    out = {'points': POINTS, 'cases': CASES, 'cas_args': CAS,
           'cas': {k: resume(*a) for k, a in CAS.items()},
           'base_basse': [float(Hb[i, j]) for i, j in ((0, 0), (3, 500), (250, 17), (511, 511), (128, 300))],
           'echantillon': O.echantillon(e, Hb, xs, ys).tolist(), 'xs': xs, 'ys': ys,
           'constantes': {'a_filtre': O.A_FILTRE, 'a_hardy': O.A_HARDY, 'h_sodium': O.H_SODIUM},
           'pas': [O.pas_oa(d, r) for d, r in ((8.2, 0.71), (8.2, 0.12), (1.0, 0.12), (0.5, 0.05))],
           'recouvrement': [O.recouvrement(*a) for a in ((4.1, 4.1, 0.2), (4.1, 3.0, 2.0), (1.0, 2.0, 0.5),
                                                         (1.0, 1.0, 2.5), (2.0, 1.0, 0.5))],
           'theta0': [O.theta0_sec(0.71, 3000.0), O.theta0_sec(0.12, 10000.0)],
           'strehl_lambda': O.strehl_lambda(0.3, 1.65, [0.5, 1.0, 2.2]),
           'modeles': [O.modele(8.2, 0.71, 20, 1000.0, 10.0, 5.0, 3000.0, 'naturelle'),
                       O.modele(1.0, 0.2, 6, 100.0, 0.0, 0.0, 3000.0, 'laser')]}
    def propre(x):                                  # l'infini (τ₀ sans vent) n'existe pas en JSON : null
        if isinstance(x, dict):
            return {k: propre(v) for k, v in x.items()}
        if isinstance(x, (list, tuple)):
            return [propre(v) for v in x]
        return None if isinstance(x, float) and math.isinf(x) else x
    out = propre(out)
    sortie = ICI / 'tests' / 'references' / 'optique_adaptative_reference.json'
    sortie.write_text(json.dumps(out, allow_nan=False, ensure_ascii=False) + '\n', encoding='utf-8')
    shutil.copyfile(coupole / 'tests' / 'optique_adaptative_sage.json',
                    ICI / 'tests' / 'references' / 'optique_adaptative_sage.json')
    print(sortie.relative_to(ICI), 'et optique_adaptative_sage.json écrits')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]).resolve())
