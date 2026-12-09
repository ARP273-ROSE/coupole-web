"""Références de « Microlentille gravitationnelle » et de « Ondes gravitationnelles : le chirp », tirées des noyaux sans
Qt de Coupole (coupole/modules/anim/microlentille.py et chirp.py).  Les tests TypeScript (tests/unit/microlentille.test.ts
et chirp.test.ts) refont les mêmes calculs avec src/calc/microlentille.ts et src/calc/chirp.ts.

Usage : python3 outils/references_microlentille.py CHEMIN_DU_DEPOT_COUPOLE
Écrit tests/references/microlentille_reference.json et chirp_reference.json, recopie les JSON de SageMath."""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parents[1]
# courbes : (u0, rho, q, s, alpha) ; q None = lentille seule
CAS_COURBE = [(0.359, 0.282 / 11.03, 7.6e-5, 1.61, 157.90716833805487), (0.0, 0.05, 1e-2, 1.0, 0.0),
              (0.02, 0.05, 1e-2, 1.0, 30.0), (0.1, 0.05, 1e-2, 0.6, 90.0), (0.05, 0.01, 1e-3, 1.2, 20.0),
              (0.15, 0.01, None, 1.2, 60.0), (0.005, 0.05, None, 1.0, 0.0), (0.3, 0.003, 1e-4, 2.0, 200.0)]
# sources finies isolées : (q, s, zeta, rho)
CAS_FINI = [(7.6e-5, 1.61, (-0.95, -0.02), 0.02557), (1e-3, 1.2, (0.37, 0.0), 0.01), (1e-2, 1.0, (0.0, 0.02), 0.03),
            (1e-2, 1.0, (-0.05, 0.0), 0.05), (1.345e-4, 1.284, (-0.51567, 0.00201), 0.013483)]
CAS_CHIRP = [(30.4, 70.6, 410.0, 30.0), (1.1977, 2.74 * 1.008, 40.0, 24.0), (8.7, 20.0, 100.0, 15.0),
             (60.0, 140.0, 2000.0, 10.0)]


def cplx(z):
    return [z.real, z.imag]


def main(coupole: Path) -> None:
    sys.path.insert(0, str(coupole))
    import numpy as np
    from coupole.modules.anim import chirp as C
    from coupole.modules.anim import microlentille as M

    courbes = []
    for u0, rho, q, s, al in CAS_COURBE:
        c = M.courbe(u0, rho, q, s, al)
        courbes.append({'cas': [u0, rho, q, s, al], 'tau': c['tau'].tolist(), 'a': c['a'].tolist(),
                        'ecart': list(M.ecart_planete(c)) if q is not None else None})
    finis = []
    for q, s, z, rho in CAS_FINI:
        bord, Z = M.suivre_bord(np.array([complex(*z)]), rho, q, s)
        finis.append({'cas': [q, s, list(z), rho], 'a': float(M.aire_images(bord, Z, q, s, rho)[0][0] / M.aire_polygone(rho))})
    crit, caus = M.critiques_caustiques(1e-3, 1.2)
    ml = {
        'paczynski': [[u, M.amplification(u)] for u in (1e-4, 0.01, 0.15, 0.3, 0.6, 1.0, 2.5)],
        'images': [[u, list(M.images_ponctuelle(u))] for u in (0.05, 0.5, 1.0, 3.0)],
        'einstein': [[m, dl, ds, M.theta_e_mas(m, dl, ds)] for m, dl, ds in ((0.3, 4.0, 8.0), (0.22, 6.6, 8.5), (10.0, 0.1, 20.0))],
        'double': [{'cas': [q, s, list(z)], 'a': float(M.amplification_double(np.array([complex(*z)]), q, s)[0]),
                    'n': int(M.images_double(np.array([complex(*z)]), q, s)[2].sum())}
                   for q, s, z in ((1e-3, 1.2, (0.3, 0.1)), (7.6e-5, 1.61, (-0.95, 0.02)), (1e-2, 1.0, (0.05, 0.02)),
                                   (1e-4, 2.0, (1.4, -0.6)), (1e-2, 0.7, (-0.4, 0.3)))],
        'caustique': {'xmin': float(caus.real.min()), 'xmax': float(caus.real.max()), 'ymax': float(caus.imag.max()),
                      'n': len(caus)},
        'finis': finis,
        'seule': [[z, rho, float(M.amplification_finie_seule(np.array([z]), rho)[0])] for z, rho in ((0.01, 0.02), (0.0, 0.05), (0.1, 0.03))],
        'courbes': courbes,
        'contours': [len(M.images_source(complex(-0.95, -0.02), 0.02557, 7.6e-5, 1.61)),
                     len(M.images_source(complex(0.1, 0.05), 0.02, None, 1.0))],
    }
    ch = {
        'cas': [{'cas': [mc, mt, d, f0],
                 'tau': C.tau_de_f(f0, mc), 'fdot': C.fdot(f0, mc), 'h': C.amplitude(f0, mc, d), 'a': C.separation_km(f0, mt),
                 'isco': C.f_isco(mt), 'bande': list(C.dans_la_bande(mc, mt)),
                 'etats': [C.etat(mc, mt, d, f0, x) for x in (0.0, 0.3, 0.77, 1.0)],
                 'onde': C.forme_onde(mc, mt, d, f0, 50), 'piste': C.piste(mc, mt, 10.0, 20)} for mc, mt, d, f0 in CAS_CHIRP],
        'mc': [[m1, m2, C.masse_chirp(m1, m2)] for m1, m2 in ((36.0, 29.0), (1.4, 1.4), (100.0, 1.0))],
        'cycles': [[f1, f2, mc, C.cycles(f1, f2, mc)] for f1, f2, mc in ((35.0, 150.0, 30.4), (24.0, 1500.0, 1.1977))],
        'phase': [[t, mc, C.phase(t, mc)] for t, mc in ((0.1, 30.4), (50.0, 1.1977))],
    }
    for nom, ref in (('microlentille', ml), ('chirp', ch)):
        sortie = ICI / 'tests' / 'references' / f'{nom}_reference.json'
        sortie.write_text(json.dumps(ref, ensure_ascii=False) + '\n', encoding='utf-8')
        shutil.copy(coupole / 'tests' / f'{nom}_sage.json', ICI / 'tests' / 'references' / f'{nom}_sage.json')
        print(sortie.relative_to(ICI), sortie.stat().st_size, 'octets')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]).resolve())
