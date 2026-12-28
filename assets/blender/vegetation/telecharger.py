"""Récupère les sources CC0 de Poly Haven (plantes numérisées, écorces) dans un dossier de travail.

    python3 -I telecharger.py [dossier]      (défaut : $VEG_SOURCES ou ./.sources)

Chaque fichier est contrôlé par la somme md5 publiée. Rien n'est exécuté : ce sont des données.
"""
import hashlib
import json
import os
import sys
import urllib.request

ICI = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.environ.get('VEG_SOURCES', os.path.join(ICI, '.sources')))
ENTETE = {'User-Agent': 'Mozilla/5.0'}
# scènes complètes (.blend et textures)
SCENES = ['fir_sapling_medium', 'pine_sapling_small', 'fern_02', 'grass_medium_01', 'grass_medium_02', 'nettle_plant']
# textures seules, prises dans la liste des fichiers inclus de la scène
RAMEAUX = {'tree_small_02': 'leaves', 'shrub_01': 'diff', 'shrub_03': 'diff', 'shrub_04': 'diff'}
ECORCES = ['bark_brown_02', 'pine_bark', 'chinese_cedar_bark', 'sakura_bark', 'jolcham_oak_bark_01', 'japanese_sycamore', 'bark_willow']


def lire(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=ENTETE), timeout=120).read()


def prendre(info, chemin):
    if os.path.exists(chemin) and hashlib.md5(open(chemin, 'rb').read()).hexdigest() == info['md5']:
        return
    data = lire(info['url'])
    if hashlib.md5(data).hexdigest() != info['md5']:
        raise SystemExit('somme md5 fausse : ' + info['url'])
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    open(chemin, 'wb').write(data)
    print(os.path.relpath(chemin, DEST), len(data) // 1000, 'ko', flush=True)


for nom in SCENES + list(RAMEAUX):
    f = json.loads(lire('https://api.polyhaven.com/files/' + nom))
    b = f['blend']['2k']['blend']
    if nom in SCENES:
        prendre(b, os.path.join(DEST, nom, nom + '.blend'))
    for rel, info in b['include'].items():
        if '..' in rel or rel.startswith('/'):
            raise SystemExit('chemin refusé : ' + rel)
        if nom in SCENES or ('_' + RAMEAUX[nom] + '_') in rel:
            prendre(info, os.path.join(DEST, nom, rel))
for nom in ECORCES:
    f = json.loads(lire('https://api.polyhaven.com/files/' + nom))
    for carte, court in (('Diffuse', 'diff'), ('nor_gl', 'nor')):
        prendre(f[carte]['1k']['jpg'], os.path.join(DEST, 'ecorces', f'{nom}_{court}.jpg'))
