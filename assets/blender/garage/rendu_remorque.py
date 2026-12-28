"""Rendus de contrôle des remorques. Usage : blender -b -P rendu_remorque.py -- <dossier> <clé> [vues]
Vues : avant, arriere, ouvert (portes, hayons et vantaux déployés), dedans (caméra réglée par remorque)."""
import json
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Matrix, Vector as V
import studio
from studio import charger, copie, camera, GARAGE


def tourne(o, axe, a):
    """Fait pivoter une pièce autour de son origine."""
    c = o.matrix_world.translation.copy()
    o.matrix_world = Matrix.Translation(c) @ Matrix.Rotation(a, 4, axe) @ Matrix.Translation(-c) @ o.matrix_world


E = os.environ
F = json.load(open(os.path.join(GARAGE, 'manifeste.json'), encoding='utf-8'))['familles']
DEDANS = {'chambre': ((0.62, -1.95, 2.42), (-0.25, 1.6, 1.27), 72), 'sauna': ((0.30, -1.10, 2.05), (-0.10, 1.4, 1.25), 78), 'serre': ((0.05, -2.9, 2.2), (0, 1.0, 1.15), 50),
          'scene': ((3.9, -0.9, 1.9), (-0.2, 0.1, 1.55), 52), 'goutte': ((0.75, -2.9, 1.55), (0, -0.9, 0.95), 38), 'bateau': ((-1.35, -3.3, 2.05), (0, -0.4, 0.95), 48),
          'citerne': ((-0.9, -3.4, 1.25), (0, -1.8, 0.95), 42), 'porte_voiture': ((-1.5, 3.4, 1.7), (0, 1.4, 0.75), 48)}
TEINTES = {'porte_voiture': '#a8432c', 'serre': '#e6e2d3', 'sauna': '#2f3a3a', 'scene': '#7a2437', 'goutte': '#6fa39b', 'bateau': '#e9e2cf', 'citerne': '#2f6f7c', 'chambre': '#38423f'}
dest, cle, *vues = sys.argv[sys.argv.index('--') + 1:]
etat = float(E.get('ETAT', 0.9))
f = F['remorque_' + cle]
for vue in vues or ['avant', 'arriere', 'dedans']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    P = charger(f'remorque_{cle}.glb')
    bpy.context.view_layer.update()
    W = charger('roues.glb')
    for o in W.values():
        o.hide_render = True
    for k, o in list(P.items()):
        if k.startswith('ancre_roue'):
            a = o.matrix_world.translation
            M = Matrix.Translation(a) @ (Matrix.Rotation(math.pi, 4, 'Z') if a.x < 0 else Matrix.Identity(4))
            for n in ('roue_route', 'enjoliveur_route')[:2 if etat > 0.6 else 1]:
                copie(W[n], M)
    if vue in ('ouvert', 'dedans'):
        for k, o in P.items():
            if 'ouverture' in o.keys() and not (vue == 'dedans' and cle in ('chambre', 'sauna')):
                tourne(o, o.get('axe', 'Z'), o['ouverture'] * 0.95)
            if o.get('coulisse'):
                o.location.y += o['course'] * 0.8
    studio.habiller(etat, {'peinture': E.get('TEINTE', TEINTES[cle]), 'peinture_toit': E.get('TOIT', '#ece5d2'), 'velours': '#8a4a2b', 'tissu': '#7f9384'})
    L, H = f['hors_tout'], f['hauteur']
    y0 = 0.45
    n = os.path.join(dest, f'remorque-{cle}-{vue}{E.get("SUITE", "")}.png')
    d = max(L * 1.35, H * 2.3)
    studio.decor(soleil=3.0, azimut=-130 if vue != 'dedans' else -150, force=0.95 if vue != 'dedans' else 1.5)
    if vue == 'avant':
        camera((d * 0.72, d * 0.78 + y0, H * 0.95), (0, y0, H * 0.45), 30, n, ech=40)
    elif vue in ('arriere', 'ouvert'):
        camera((d * 0.70, -d * 0.80, H * 0.98), (0, y0 * 0.4, H * 0.45), 30, n, ech=40)
    else:
        a, b, o = DEDANS[cle]
        if cle in ('chambre', 'sauna'):
            studio.lampe((0, 0, min(1.9, f['hauteur'] - 0.45)), (0, 0.3, 0.6), 60, 0.6)
        camera(a, b, o, n, ech=56, expo=0.3)
