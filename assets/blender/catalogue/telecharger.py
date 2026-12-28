"""Récupère les textures CC0 de Poly Haven dans un dossier de travail hors du projet. Lancer : python3 -I telecharger.py DOSSIER"""
import json
import os
import subprocess
import sys

SOURCES = ['oak_veneer_01', 'walnut_veneer_02', 'ribbed_corduroy', 'rough_linen', 'poly_wool_herringbone', 'brown_leather',
           'floral_jacquard', 'gingham_check', 'terry_cloth', 'velour_velvet', 'rusty_metal_02', 'hessian_230']


def curl(url, *plus): return subprocess.run(['curl', '-sS', '-m', '60', '-A', 'asset-fetcher/1.0', *plus, url], capture_output=True, check=True).stdout


if __name__ == '__main__':
    d = sys.argv[1]; os.makedirs(d, exist_ok=True)
    for a in SOURCES:
        fiche = json.loads(curl('https://api.polyhaven.com/files/' + a))
        for cle, suf in (('Diffuse', 'diff'), ('nor_gl', 'nor'), ('Rough', 'rug')):
            u = fiche[cle]['1k']['jpg']['url']; f = os.path.join(d, f'{a}_{suf}.jpg')
            if not u.startswith('https://dl.polyhaven.org/'): raise SystemExit('Adresse inattendue : ' + u)
            if not os.path.exists(f): curl(u, '-o', f)
