"""Références des miroirs du JWST (et des pupilles), tirées du noyau sans Qt de Coupole
(coupole/modules/anim/pupille.py et jwst_optique.py) : pupilles modifiées (segments retirés, pistons, tip-tilt,
secondaire décalé et tourné), tache image en quelques cases, Strehl, Maréchal, surfaces ; Hubble, disque de même
surface ; chaîne paraxiale et rayons.  Les tests TypeScript (tests/unit/jwst.test.ts) refont les mêmes calculs avec
src/calc/pupille.ts et src/calc/jwst_optique.ts.

Usage : python3 outils/references_jwst.py CHEMIN_DU_DEPOT_COUPOLE
Écrit tests/references/jwst_reference.json et recopie tests/references/jwst_sage.json (SageMath)."""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parents[1]
CASES = [(0, 0), (0, 5), (3, -7), (10, 10), (-20, 13), (24, 0), (0, 32), (-27, 15), (31, -31), (-32, -32)]


def main(coupole: Path) -> None:
    sys.path.insert(0, str(coupole))
    from coupole.modules.anim import jwst_optique as J, pupille as P

    def resume(p, lam, demi=40):
        I = P.psf(p, lam, demi)
        return {'aire': p.aire, 'sigma': p.sigma_ddm(), 'strehl': P.strehl(I), 'axe': P.strehl_axe(p, lam),
                'marechal': P.marechal(p, lam), 'cases': [float(I[demi + y, demi + x]) for x, y in CASES],
                'profil': [v for _, v in P.moyenne_azimutale(I)[:20]],
                'coupe30': [v for _, v in P.coupe(I, 30.0)[:20]]}

    pi, ti, tl = P.erreurs_hasard(3, 50.0)
    cas = {
        'defaut_2um': resume(P.jwst(), 2.0),
        'sans_secondaire_1um': resume(P.jwst(secondaire=False), 1.1),
        'hasard_3_50_1um': resume(P.jwst(piston=pi, tip=ti, tilt=tl), 1.0),
        'retires_tournes': resume(P.jwst(presents=[k % 5 != 2 for k in range(18)], decal=(0.3, -0.45), rotation=37.0,
                                         largeur=0.21), 4.4),
        'tip_seul': resume(P.jwst(tip=[2500.0 if k == 7 else 0.0 for k in range(18)],
                                  tilt=[-900.0 if k == 7 else 0.0 for k in range(18)]), 2.0),
        'hubble': resume(P.hubble(), 0.6),
        'disque_meme_aire': resume(P.disque_meme_aire(P.jwst()), 2.0),
    }
    c = J.chaine()
    out = {'cases': CASES, 'cas': cas, 'hasard_3_50': [pi, ti, tl], 'chaine': c,
           'rayons': {str(h): J.rayon(h) for h in (3.2, -1.6, 0.9)},
           'profils': {k: J.profil(k, 7) for k in ('primaire', 'secondaire', 'tertiaire', 'fsm')},
           'aire_cachee_0125': P.aire_cachee_par_bras(0.125),
           'segment_sous': [P.segment_sous(x, y) for x, y in ((0.0, 0.0), (0.0, 1.3), (2.3, 0.1), (-1.1, -2.0),
                                                                   (3.0, 3.0), (0.0, 0.667))],
           'pixel_mas': P.pixel_mas(1.0), 'ld_mas': P.lambda_sur_d_mas(1.0, 6.5)}
    sortie = ICI / 'tests' / 'references' / 'jwst_reference.json'
    sortie.write_text(json.dumps(out, ensure_ascii=False) + '\n', encoding='utf-8')
    shutil.copyfile(coupole / 'tests' / 'jwst_sage.json', ICI / 'tests' / 'references' / 'jwst_sage.json')
    print(sortie.relative_to(ICI), 'et jwst_sage.json écrits')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]).resolve())
