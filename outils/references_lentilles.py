"""Références de « Lentilles, chromatisme et rapport f/D » et de « Spectrographe et résolution spectrale », tirées des
noyaux sans Qt de Coupole (coupole/modules/anim/lentilles.py et spectrographe.py).  Les tests TypeScript
(tests/unit/lentilles.test.ts et spectrographe.test.ts) refont les mêmes calculs avec src/calc/lentilles.ts et
src/calc/spectrographe.ts.

Usage : python3 outils/references_lentilles.py CHEMIN_DU_DEPOT_COUPOLE
Écrit tests/references/lentilles_reference.json et spectrographe_reference.json, recopie les JSON de SageMath."""
from __future__ import annotations

import json
import math
import shutil
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parents[1]
CAS_FD = [(250.0, 8.0, 3.76, 2.5, 550.0), (100.0, 1.5, 9.0, 1.2, 400.0), (2000.0, 30.0, 1.0, 0.3, 2200.0),
          (8200.0, 15.0, 15.0, 0.6, 1650.0), (80.0, 5.0, 4.63, 3.0, 650.0)]
CAS_INSTR = [(589.29, 1200, 1, 45.0, 50.0, 50.0, 500.0, 500.0, 8.2), (657.31, 1800, 1, 45.0, 200.0, 5.0, 500.0, 500.0, 8.2),
             (500.0, 300, 1, 45.0, 10.0, 500.0, 300.0, 500.0, 1.93), (372.74, 600, 3, 30.0, 120.0, 20.0, 1500.0, 800.0, 8.2),
             (657.31, 1800, 4, 45.0, 200.0, 5.0, 500.0, 500.0, 8.2)]


def propre(x):
    if isinstance(x, float) and math.isnan(x):
        return None
    if isinstance(x, dict):
        return {k: propre(v) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [propre(v) for v in x]
    return x


def main(coupole: Path) -> None:
    sys.path.insert(0, str(coupole))
    from coupole.modules.anim import lentilles as L
    from coupole.modules.anim import spectrographe as S

    lent = {
        'indices': {v: [L.indice(v, 400.0 + 10.0 * k) for k in range(36)] for v in L.VERRES},
        'abbe': {v: L.abbe(v) for v in L.VERRES}, 'partielle': {v: L.partielle(v) for v in L.VERRES},
        'courbures': {k: list(L.courbures(k, f)) for k in L.LENTILLES for f in (1000.0,)},
        'chromatisme': {k: [L.chromatisme(k, f, d) for f, d in ((1000.0, 100.0), (200.0, 20.0), (3000.0, 300.0))]
                        for k in L.LENTILLES},
        'courbe': {k: L.courbe_decalage(k, 1000.0, 35) for k in L.LENTILLES},
        'erf': [[x, math.erf(x)] for x in (-3.0, -0.5, 1e-5, 0.1, 0.7, 1.3, 2.0, 2.9, 4.1, 5.5, 7.0)],
        'fd': [{'cas': list(c), 'r': L.rapport_fd(*c)} for c in CAS_FD],
        'pixels': L.pixels_etoile(0.39, 2.5, 4),
    }
    xs = [0.0, 0.003, -0.02, 0.05, 0.11]
    spec = {
        'si': [[x, S.si(x)] for x in (0.001, 0.5, 1.9, 2.0, 2.1, 5.0, 17.3, 120.0, -3.3)],
        'profils': [{'a': a, 'd': d, 'v': [S.profil(x, a, d) for x in xs], 'fwhm': S.largeur_profil(a, d)}
                    for a, d in ((0.0, 0.01), (0.05, 0.01), (0.002, 0.03), (0.4, 0.002))],
        'instruments': [{'cas': list(c), 'r': S.instrument(*c)} for c in CAS_INSTR],
        'sources': {s: {'r': S.r_necessaire(s), 'th': S.largeur_thermique(s), 'fen': list(S.fenetre(s, 0.05)),
                        'spectre': S.spectre(s, [S.paire(s)[0] + 0.01 * k for k in range(-5, 6)], 0.03, 0.01),
                        'sep': [S.separation(s, a, d) for a, d in ((0.03, 0.01), (0.4, 0.05), (0.0, 0.2), (1.0, 0.5))]}
                    for s in S.SOURCES_ORDRE},
        'courbe': S.courbe_resolution(589.29, 1200, 1, 45.0, 50.0, 500.0),
    }
    for nom, ref in (('lentilles', lent), ('spectrographe', spec)):
        sortie = ICI / 'tests' / 'references' / f'{nom}_reference.json'
        sortie.write_text(json.dumps(propre(ref), ensure_ascii=False) + '\n', encoding='utf-8')
        shutil.copy(coupole / 'tests' / f'{nom}_sage.json', ICI / 'tests' / 'references' / f'{nom}_sage.json')
        print(sortie.relative_to(ICI), sortie.stat().st_size, 'octets')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]).resolve())
