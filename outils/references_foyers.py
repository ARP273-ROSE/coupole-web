"""Références de « Foyers et trains de miroirs », tirées du noyau sans Qt de Coupole
(coupole/modules/anim/trains_miroirs.py) : chaîne paraxiale, foyers, tracés de rayons, éventails
(M2 à sa place, écarté ou décentré), image de l'étoile, coniques, positions,
vitesses et rotation de champ.  Les tests TypeScript (tests/unit/foyers.test.ts) refont les mêmes calculs avec
src/calc/trains_miroirs.ts.

Usage : python3 outils/references_foyers.py CHEMIN_DU_DEPOT_COUPOLE
Écrit tests/references/foyers_reference.json et recopie tests/references/foyers_sage.json (SageMath)."""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parents[1]
CAS_M2 = [('rc', 10.0, 0.001, 0.0), ('rc', 0.0, 0.0, 0.001), ('cassegrain', 7.5, 0.0282, -0.004), ('rc', 15.0, -0.03, 0.01),
          ('newton', 10.0, 0.0, 0.0), ('rc', 10.0, 0.0, 0.0)]
CAS_ROTATION = [(-24.62, -40.0, 1.0), (-24.62, -24.0, 0.05), (49.31, 20.0, -3.0), (49.31, 85.0, 4.5), (0.0, 10.0, -5.5)]


def main(coupole: Path) -> None:
    sys.path.insert(0, str(coupole))
    from coupole.modules.anim import trains_miroirs as T

    ref = {
        'chaine': [T.chaine(), T.chaine(T.DEPLACEMENT_M2)], 'y_m3': T.y_m3(),
        'foyers': {k: T.foyer(k) for k in T.FOYERS},
        'rayons': {k: [T.rayons_vlt(k, h) for h in (3.8, -1.4, 1.0)] for k in T.FOYERS},
        'centres_coude': T.centres_coude(),
        'rc': list(T.rc_troisieme_ordre()), 'k2_classique': T.k2_cassegrain_classique(),
        'traces': {c: [T.tracer(c, p, th / 60 * 3.141592653589793 / 180) for p in (-3.7, 0.9, 2.5) for th in (0.0, 7.5)]
                   for c in T.COMBINAISONS},
        'eventails': {c: {str(th): T.eventail(c, th) for th in (0.0, 3.3, 15.0)} for c in T.COMBINAISONS},
        'm2': [{'comb': c, 'champ': th, 'ecart': ec, 'decentre': de, 'eventail': T.eventail(c, th, ec, de),
                'image_etoile': list(T.image_etoile(c, th, ec, de)), 'image_paraxiale': T.image_paraxiale(c, th, ec, de),
                'foyer_deplace': T.foyer_deplace(c, ec), 'focale': T.focale(c, ec),
                'traces': [T.tracer(c, p, th / 60 * 3.141592653589793 / 180, ec, de) for p in (-3.1, 1.7)]}
               for c, th, ec, de in CAS_M2],
        'rotation': [{'lat': lat, 'dec': dec, 'h': h,
                      'positions': list(T.positions(lat, dec, h)), 'derivees': list(T.derivees(lat, dec, h)),
                      'taux': {k: T.taux_rotation(k, lat, dec, h) for k in T.FOYERS},
                      'pendant': {k: T.rotation_pendant(k, lat, dec, h, 45.0) for k in T.FOYERS},
                      'courbe': T.courbe_angle('coude', lat, dec, -6.0, 6.0, 48)} for lat, dec, h in CAS_ROTATION],
    }
    sortie = ICI / 'tests' / 'references' / 'foyers_reference.json'
    sortie.write_text(json.dumps(ref, ensure_ascii=False) + '\n', encoding='utf-8')
    shutil.copy(coupole / 'tests' / 'foyers_sage.json', ICI / 'tests' / 'references' / 'foyers_sage.json')
    print(sortie.relative_to(ICI), sortie.stat().st_size, 'octets')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]).resolve())
