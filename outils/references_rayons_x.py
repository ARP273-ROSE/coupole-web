"""Références de « Télescopes X : l'incidence rasante » et de « Simulation numérique : pas de temps et stabilité »,
tirées des noyaux sans Qt de Coupole (coupole/modules/anim/rayons_x.py et simulation_num.py).  Les tests TypeScript
(tests/unit/rayons_x.test.ts et simulation_num.test.ts) refont les mêmes calculs avec src/calc/rayons_x.ts et
src/calc/simulation_num.ts.

Usage : python3 outils/references_rayons_x.py CHEMIN_DU_DEPOT_COUPOLE
Écrit tests/references/rayons_x_reference.json et simulation_num_reference.json, recopie les JSON de SageMath."""
from __future__ import annotations

import json
import math
import shutil
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parents[1]
ENERGIES = (30.0, 100.0, 284.0, 1000.0, 1486.7, 2000.0, 2206.0, 6400.0, 8047.8, 11918.0, 12000.0, 29000.0)
ANGLES_ARCMIN = (0.5, 2.0, 10.0, 30.0, 60.0, 180.0, 600.0)


def main(coupole: Path) -> None:
    sys.path.insert(0, str(coupole))
    from coupole.modules.anim import rayons_x as X
    from coupole.modules.anim import simulation_num as S

    xr = {
        'indices': [[rev, e, *X.facteurs(rev, e), *X.indice(rev, e), X.angle_critique(rev, e)]
                    for rev in X.ORDRE_REVETEMENTS for e in ENERGIES],
        'reflectivites': [[rev, e, a, X.reflectivite(rev, e, a * X.ARCMIN)]
                          for rev in X.ORDRE_REVETEMENTS for e in (277.0, 1000.0, 6400.0, 10000.0) for a in ANGLES_ARCMIN],
        'energies': X.energies(7),
        'coquilles': {tel: [{k: v for k, v in c.items()} for c in X.coquilles(tel)] for tel in X.ORDRE_TELESCOPES},
        'jeu_xmm': X.jeu_xmm(),
        'anneaux': {tel: X.anneaux(tel) for tel in X.ORDRE_TELESCOPES},
        'surfaces': [[tel, rev, e, X.surface_efficace(tel, rev, e)] for tel in X.ORDRE_TELESCOPES
                     for rev in X.ORDRE_REVETEMENTS for e in (100.0, 250.0, 1500.0, 5000.0, 9000.0, 12000.0)],
        'geometriques': {tel: X.surface_geometrique(tel) for tel in X.ORDRE_TELESCOPES},
        'courbe_xmm': X.courbe_surface('xmm', 'au', 120),
        'cones': X.cones_sortie('chandra'),
        'traces': [[tel, i, f, X.tracer(X.coquilles(tel)[i], X.coquilles(tel)[i]['r0']
                                         + f * (X.coquilles(tel)[i]['r_entree'] - X.coquilles(tel)[i]['r0']))]
                   for tel, i in (('xmm', 0), ('xmm', 30), ('xmm', 57), ('chandra', 0), ('chandra', 3))
                   for f in (0.1, 0.5, 0.9)],
        'profils': [[X.r_paraboloide(X.coquilles('xmm')[10], z), X.r_hyperboloide(X.coquilles('xmm')[10], z - 300.0)]
                    for z in (7500.0, 7650.0, 7800.0)],
        'masque': {
            'M': X.motif_mura(), 'G': X.decodage(X.motif_mura()), 'resolution': X.resolution_arcmin(),
            'scenes': [[cle, dec, coups, X.scene(cle, dec, coups)] for cle in X.ORDRE_SCENES
                       for dec, coups in ((0, 100.0), (-26, 1.0), (26, 10000.0), (19, 37.0), (-20, 500.0))],
            'mesures': [],
        },
    }
    for cle, dec, coups in (('deux', 0, 100.0), ('trois', -20, 500.0), ('une', 26, 1.0), ('trois', 13, 10000.0)):
        src = X.scene(cle, dec, coups)
        fond = 0.5 * coups
        att = X.ombre(src, fond)
        d = X.bruiter(att, 80 + 7 * int(round(coups)) + dec)
        xr['masque']['mesures'].append({'cas': [cle, dec, coups], 'attendu': att, 'bruite': d,
                                        'correlation': X.correler(d), 'reconstruit': X.reconstruire(d)})

    cas = []
    for sy in S.SYSTEMES:
        for sch in S.SCHEMAS:
            for e, n, per in ((0.0, 40, 3.0), (0.5, 40, 3.0), (0.9, 200, 2.0), (0.3, 3, 10.0), (0.7, 500, 1.0)):
                if sy == 'oscillateur' and e > 0.0:
                    e = 0.0
                tr_ = S.integrer(sy, sch, e, n, per)
                de = S.derive_energie(sy, tr_)
                cas.append({'cas': [sy, sch, e, n, per], 'n': len(tr_), 'fin': list(tr_[-1]), 'milieu': list(tr_[len(tr_) // 2]),
                            'derive': de[-1], 'erreur': S.erreur_une_periode(sy, sch, e, n)
                            if math.isfinite(S.erreur_une_periode(sy, sch, e, n)) else None})
    adv = []
    for sch in S.SCHEMAS_ADV:
        for prof in S.PROFILS:
            for n, c in ((100, 0.8), (37, 1.0), (200, 0.35), (60, 1.2)):
                a = S.Advection(sch, prof, n, c)
                a.avancer_jusqua(S.pas_pour(n, c, 1.0))
                adv.append({'cas': [sch, prof, n, c], 'k': a.k, 'explose': a.explose, 'u': a.u.tolist(),
                            'erreur': a.erreur() if a.explose is None else None, 'masse': a.masse(), 'masse0': a.masse0,
                            'maximum': a.maximum(), 't': a.t})
    sn = {
        'exact': [[sy, e, t, list(S.exact(sy, e, t))] for sy in S.SYSTEMES for e in (0.0, 0.5, 0.9) for t in (0.0, 1.0, 4.0, 20.0)],
        'energie': [[sy, e, S.energie(sy, S.depart(sy, e))] for sy in S.SYSTEMES for e in (0.0, 0.5, 0.9)],
        'cas': cas,
        'rayons': [[sch, h, S.rayon_spectral(sch, h)] for sch in S.SCHEMAS for h in (0.1, 1.0, 1.99, 2.0, 2.01, 2.8, 2.9, 5.0)],
        'amplification': [[sch, c, th, S.amplification(sch, c, th)] for sch in S.SCHEMAS_ADV for c in (0.3, 1.0, 1.4)
                          for th in (0.0, 0.7, math.pi / 2, 3.0)],
        'amplification_max': [[sch, c, S.amplification_max(sch, c)] for sch in S.SCHEMAS_ADV for c in (0.1, 0.8, 1.0, 1.05, 1.5)],
        'pas_pour': [[n, c, S.pas_pour(n, c, 1.0)] for n, c in ((100, 0.8), (20, 0.1), (400, 1.5), (37, 0.33))],
        'advection': adv,
        'profils': [[cle, x, float(S.profil(cle, __import__('numpy').array([x]))[0])] for cle in S.PROFILS
                    for x in (-0.1, 0.0, 0.2, 0.25, 0.3, 0.4, 0.95, 1.3)],
    }
    for nom, ref in (('rayons_x', xr), ('simulation_num', sn)):
        sortie = ICI / 'tests' / 'references' / f'{nom}_reference.json'
        sortie.write_text(json.dumps(ref, ensure_ascii=False) + '\n', encoding='utf-8')
        shutil.copy(coupole / 'tests' / f'{nom}_sage.json', ICI / 'tests' / 'references' / f'{nom}_sage.json')
        print(sortie.relative_to(ICI), sortie.stat().st_size, 'octets')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]).resolve())
