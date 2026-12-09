"""Références des « Aberrations optiques (Seidel) », tirées du noyau sans Qt de Coupole
(coupole/modules/anim/seidel.py).  Le test TypeScript (tests/unit/seidel.test.ts) refait les mêmes calculs avec
src/calc/seidel.ts.

Usage : python3 outils/references_seidel.py CHEMIN_DU_DEPOT_COUPOLE
Écrit tests/references/seidel_reference.json, recopie tests/seidel_sage.json (SageMath)."""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parents[1]
W = [{'w040': 0.5, 'w131': 0.5, 'w222': 0.25, 'w220': 0.25, 'w311': 0.5},
     {'w040': -1.2, 'w131': 0.8, 'w222': -0.6, 'w220': 1.1, 'w311': -1.5},
     {'w040': 2.0, 'w131': -2.0, 'w222': 2.0, 'w220': -2.0, 'w311': 2.0}]
POINTS = [(0.0, 0.0), (1.0, 0.0), (0.3, -0.4), (-0.7, 0.5), (0.0, -1.0), (0.12, 0.93)]


def main(coupole: Path) -> None:
    sys.path.insert(0, str(coupole))
    import numpy as np
    from coupole.modules.anim import seidel as S

    sage = json.loads((coupole / 'tests' / 'seidel_sage.json').read_text(encoding='utf-8'))
    cas = []
    for c in sage['cas']:
        co = dict(zip('acskt', c['co']))
        d = c['d']
        t = S.tache(co, d)
        img = S.psf(co, d) if S.fft_possible(co, d) else None
        e = {'co': co, 'd': d, 'zernike': S.zernike(co, d), 'variance': S.variance(co, d),
             'variance_b': S.variance(co, d, True), 'meilleur': S.meilleur_foyer(co), 'moments': S.moments_tache(co, d),
             'front': [S.front(co, d, x, y) for x, y in POINTS], 'rayons': [list(S.rayon(co, d, x, y)) for x, y in POINTS],
             'tache': {k: t[k] for k in ('largeur_x', 'largeur_y', 'rayon_max', 'grad_max')},
             'ex': [float(v) for v in t['ex'][::37]], 'ey': [float(v) for v in t['ey'][::37]],
             'fft_possible': S.fft_possible(co, d), 'strehl': S.strehl(co, d)}
        if img is not None:
            i, j = np.unravel_index(int(np.argmax(img)), img.shape)
            e['psf'] = {'max': S.strehl_fft(img), 'i': int(i), 'j': int(j), 'somme': float(img.sum()),
                        'echantillons': [float(img[a, b]) for a, b in ((80, 80), (75, 90), (100, 60), (10, 150), (80, 140))],
                        'coupe': [list(v) for v in S.coupe_x(img)[::9]]}
        cas.append(e)
    X, Y, t = S.pupille()
    ref = {
        'pupille': {'somme': float(t.sum()), 'bord': [float(t[66, j]) for j in range(0, 8)]},
        'cas': cas,
        'effectifs': [{'w': w, 'h': h, 'n': n, 'r': S.effectifs(w, h, n)} for w in W for h, n in ((1.0, 8.0), (0.6, 4.0), (0.35, 22.6))],
        'champ': [{'w': w, 'n': n, 'd': d, 'hx': hx, 'hy': hy, 'r': [list(S.rayon_champ(w, n, d, hx, hy, x, y)) for x, y in POINTS]}
                  for w in W[:2] for n, d, hx, hy in ((8.0, 0.0, 0.5, 0.5), (11.0, -0.3, -0.7, 0.1), (5.6, 0.4, 0.0, 0.0))],
        'surfaces': [{'w': w, 'n': n, 'h': h, 'r': S.surfaces_focales(w, n, h), 'dist': S.distorsion(w, n, h)}
                     for w in W for n, h in ((8.0, 1.0), (16.0, 0.4))],
        'illustration': {c: S.illustration(c) for c in S.COMBINAISONS},
        'coma': {c: [S.coma_sec(c, a, n) for a, n in ((10.0, 8.0), (3.0, 4.0), (15.0, 3.0))] for c in S.COMBINAISONS},
        'ld_um': [S.ld_um(n) for n in (4.0, 8.0, 32.0)],
    }
    sortie = ICI / 'tests' / 'references' / 'seidel_reference.json'
    sortie.write_text(json.dumps(ref, ensure_ascii=False) + '\n', encoding='utf-8')
    shutil.copy(coupole / 'tests' / 'seidel_sage.json', ICI / 'tests' / 'references' / 'seidel_sage.json')
    print(sortie.relative_to(ICI), sortie.stat().st_size, 'octets')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]).resolve())
