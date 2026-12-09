"""Références de « Seeing contre diffraction », tirées du noyau sans Qt de Coupole (coupole/modules/anim/turbulence.py) :
tirages, écrans de phase (partie FFT, sous-harmoniques, déplacement par le vent), poses courtes en quelques cases,
profils, largeurs à mi-hauteur, pose longue théorique.  Les tests TypeScript (tests/unit/seeing.test.ts) refont les
mêmes calculs avec src/calc/turbulence.ts.

Usage : python3 outils/references_seeing.py CHEMIN_DU_DEPOT_COUPOLE
Écrit tests/references/seeing_reference.json et recopie tests/references/seeing_sage.json (SageMath)."""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parents[1]
CASES = [(0, 0), (0, 5), (3, -7), (10, 10), (-20, 13), (24, 0), (0, 32), (-27, 15)]
POINTS = [(0, 0), (5, 3), (17, 40), (100, 7), (255, 511), (511, 0)]


def main(coupole: Path) -> None:
    sys.path.insert(0, str(coupole))
    import numpy as np
    from coupole.modules.anim import turbulence as T

    def resume(d, r0, lam, graine, vent, temps):
        s = T.Simulation(d, r0, lam, graine, vent)
        I = s.pose_courte(temps)
        dm = s.demi
        phi = s.phase(temps)
        return {'dx': s.dx, 'm': s.m, 'demi': dm, 'pixel_sec': s.pixel_sec, 'somme_t': s.somme_t,
                'tronque': T.champ_tronque(s.r0l, s.dx), 'strehl': float(I.max()),
                'cases': [float(I[dm + y, dm + x]) for x, y in CASES if abs(x) < dm and abs(y) < dm],
                'phase': [float(phi[i % s.m, j % s.m]) for i, j in POINTS],
                'profil': [v for _, v in T.profil_moyen(I)[:25]], 'fwhm': T.fwhm_mesuree(I),
                'diffraction': [v for _, v in T.profil_moyen(s.diffraction())[:12]]}

    e = T.Ecran(3, 0.12, 0.03)
    tout = e.complet()
    cas = {
        'defaut': resume(1.0, 0.12, 0.5, 1, 10.0, 0.0),
        'defaut_t': resume(1.0, 0.12, 0.5, 1, 10.0, 0.0137),
        'petit': resume(0.08, 0.2, 0.7, 2, 5.0, 0.004),
        'vlt': resume(8.2, 0.12, 0.5, 1, 10.0, 0.002),
        'vlt_k': resume(8.2, 0.12, 2.2, 4, 25.0, 0.01),
        'large': resume(4.0, 0.03, 0.4, 5, 0.0, 0.0),
    }
    out = {'cases': CASES, 'points': POINTS, 'cas': cas,
           'normales_7': T.normales(7, 30).tolist(),
           'ecran_3': {'K': e.K, 'haut': [float(e.haut[i, j]) for i, j in POINTS],
                       'complet': [float(tout[i, j]) for i, j in POINTS],
                       'modes': [[m[0], m[1], m[2].real, m[2].imag] for m in e.modes[:6]],
                       'structure': T.structure(tout, [1, 3, 10, 40])},
           'pose_longue': {str(dr): [T.pose_longue(t, dr) for t in (0.0, 0.4, 1.1, 0.3 * dr, 0.7 * dr)]
                           for dr in (0.01, 0.7, 3.0, 25.0, 150.0)},
           'fwhm': {str(dr): T.fwhm_pose_longue(dr) for dr in (0.01, 0.7, 3.0, 25.0, 150.0)},
           'constantes': {'coef_d': T.COEF_D, 'c_spectre': T.C_SPECTRE, 'coef_ftm': T.COEF_FTM},
           'tau0': T.tau0_ms(0.15, 7.0), 'r0_lambda': T.r0_lambda(0.1, 1.65),
           'j0': [float(T.j0(x)) for x in (0.0, 0.5, 3.0, 7.9, 8.0, 12.3, 60.0)],
           'pas': [T.pas_pupille(d, r) for d, r in ((1.0, 0.12), (0.1, 0.12), (8.2, 0.05), (0.3, 0.04))]}
    np.testing.assert_equal(len(out['cas']), 6)
    sortie = ICI / 'tests' / 'references' / 'seeing_reference.json'
    sortie.write_text(json.dumps(out, ensure_ascii=False) + '\n', encoding='utf-8')
    shutil.copyfile(coupole / 'tests' / 'seeing_sage.json', ICI / 'tests' / 'references' / 'seeing_sage.json')
    print(sortie.relative_to(ICI), 'et seeing_sage.json écrits')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]).resolve())
