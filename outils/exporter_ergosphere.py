"""Exporte depuis le dépôt Ergosphère (simulateur de relativité, même auteur, licence MIT) ce que reprend la page
« Autour d'un trou noir » de Coupole Web : le nuanceur de tracé de rayons, les scènes de la visite guidée
(calculées par le cœur d'Ergosphère) et le catalogue d'étoiles.

Usage : python3 outils/exporter_ergosphere.py CHEMIN_DU_DEPOT_ERGOSPHERE
        (l'outil du cœur doit être compilé : cargo build --release -p ergosphere-outils)

Écrit (fichiers suivis par git, à régénérer quand Ergosphère change) :
  src/relativite/genere/nuanceur.ts       le nuanceur, transposé de la syntaxe de Godot vers GLSL ES 3.00 (WebGL 2)
  src/donnees/genere/trou_noir.json       table des corps noirs et scènes (repère du vaisseau, disque d'accrétion)
  public/trou-noir/films.bin              mouvement du vaisseau, scène par scène : 19 valeurs par image clé (float32)
  public/trou-noir/vol.wasm               vol piloté : cœur d'Ergosphère en WebAssembly (empreinte dans src/relativite/genere/vol.ts)
  public/trou-noir/etoiles.bin            étoiles du Bright Star Catalogue (x, y, z, flux, température ; float32)

Seules les bibliothèques standard sont nécessaires."""
from __future__ import annotations

import hashlib
import array
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parents[1]


def nuanceur(source: str) -> str:
    """Syntaxe des nuanceurs de Godot → GLSL ES 3.00."""
    s = source.replace('shader_type canvas_item;', '')
    lignes = []
    for ligne in s.split('\n'):
        if ligne.startswith('uniform '):
            # ni indications de filtrage, ni valeurs par défaut en GLSL ES : la page fixe chaque uniforme
            code, _, commentaire = ligne.partition('//')
            code = re.sub(r'\s*:\s*[a-z_, ]+(?=[;=])', '', code)
            code = re.sub(r'\s*=.*;', ';', code)
            ligne = code.rstrip() + ('   //' + commentaire if commentaire else '')
        lignes.append(ligne)
    s = '\n'.join(lignes)
    s = s.replace('void fragment() {', 'void main() {')
    s = re.sub(r'\bUV\b', 'v_uv', s)
    s = s.replace('COLOR = ', 'o_couleur = ')
    # Texture du disque : flottants sur 32 bits, que WebGL 2 ne filtre pas sans extension → interpolation à la main.
    ancien = 'float temp = texture(disque_profil, vec2((u * float(disque_n - 1) + 0.5) / float(disque_n), 0.5)).r;'
    if ancien not in s:
        raise SystemExit('nuanceur : lecture du profil du disque introuvable (le nuanceur a changé)')
    s = s.replace(ancien, 'float up = clamp(u, 0.0, 1.0) * float(disque_n - 1);\n'
                          '\t\t\t\tint iu = min(int(floor(up)), disque_n - 2);\n'
                          '\t\t\t\tfloat temp = mix(texelFetch(disque_profil, ivec2(iu, 0), 0).r, '
                          'texelFetch(disque_profil, ivec2(iu + 1, 0), 0).r, up - float(iu));')
    entete = ('#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n'
              'in vec2 v_uv;\nout vec4 o_couleur;\n')
    return entete + s.lstrip('\n')


def principal() -> None:
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    ergo = Path(sys.argv[1]).resolve()
    glsl = nuanceur((ergo / 'jeu/nuanceurs/espace_temps.gdshader').read_text(encoding='utf-8'))
    cible = ICI / 'src/relativite/genere/nuanceur.ts'
    cible.parent.mkdir(parents=True, exist_ok=True)
    cible.write_text('// Fichier généré par outils/exporter_ergosphere.py : ne pas modifier à la main.\n'
                     '// Nuanceur d’Ergosphère (licence MIT), transposé en GLSL ES 3.00.\n'
                     'export const NUANCEUR = ' + json.dumps(glsl, ensure_ascii=False) + ';\n', encoding='utf-8')
    outil = ergo / 'target/release/ergosphere'
    scenes = json.loads(subprocess.run([str(outil), 'visite'], capture_output=True, check=True, timeout=120).stdout)
    # flottants simple précision : sept chiffres suffisent (textures et uniformes sont sur 32 bits)
    scenes['table_couleur'] = [float(f'{v:.7g}') for v in scenes['table_couleur']]
    scenes['table_inverse'] = [float(f'{v:.6g}') for v in scenes['table_inverse']]
    films = array.array('f')
    for scene in scenes['scenes']:
        scene['disque_profil'] = [float(f'{v:.7g}') for v in scene['disque_profil']]
        film = scene.pop('film')
        assert len(film) == 25 * scene['images']
        films.extend(film)
    if sys.byteorder != 'little':
        films.byteswap()
    (ICI / 'public/trou-noir').mkdir(parents=True, exist_ok=True)
    (ICI / 'public/trou-noir/films.bin').write_bytes(films.tobytes())
    (ICI / 'src/donnees/genere/trou_noir.json').write_text(
        json.dumps(scenes, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    (ICI / 'public/trou-noir').mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ergo / 'jeu/ciel/etoiles.bin', ICI / 'public/trou-noir/etoiles.bin')
    # vol piloté : le cœur d'Ergosphère compilé en WebAssembly (outils/construire_web.sh dans Ergosphère) ;
    # la page ne l'exécute que si son empreinte est celle inscrite ici
    module = (ergo / 'target/wasm32-unknown-unknown/release/ergosphere_web.wasm').read_bytes()
    source = subprocess.run(['git', '-c', 'safe.directory=*', '-C', str(ergo), 'rev-parse', '--short', 'HEAD'],
                            capture_output=True, text=True, check=True, timeout=30).stdout.strip()
    assert re.fullmatch(r'[0-9a-f]{7,40}', source), source
    assert module[:4] == b'\0asm' and len(module) < 400_000, 'module WebAssembly inattendu'
    (ICI / 'public/trou-noir/vol.wasm').write_bytes(module)
    (ICI / 'src/relativite/genere/vol.ts').write_text(
        '// Fichier généré par outils/exporter_ergosphere.py : ne pas modifier à la main.\n'
        '// Empreinte et taille du module de vol (public/trou-noir/vol.wasm, cœur d’Ergosphère, licence MIT).\n'
        f'// Compilé depuis Ergosphère, commit {source} (outils/construire_web.sh).\n'
        f"export const VOL_SHA256 = '{hashlib.sha256(module).hexdigest()}';\n"
        f'export const VOL_OCTETS = {len(module)};\n', encoding='utf-8')
    print('nuanceur :', len(glsl), 'caractères ; scènes :', len(scenes['scenes']))
    print('module de vol :', len(module), 'octets')


if __name__ == '__main__':
    principal()
