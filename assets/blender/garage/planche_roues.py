"""Planche des roues : neuves devant, rouillées derrière. Usage : blender -b -P planche_roues.py -- <image>"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import math
import bpy
from mathutils import Matrix, Vector as V
import studio
bpy.ops.wm.read_factory_settings(use_empty=True)
N = ('mini', 'route', 'crampons', 'neige', 'sport', 'camion')
for etat, y, z in ((0.12, 0.0, 0.0), (1.0, 0.0, 0.0)):
    W = studio.charger('roues.glb')
    x = 0
    for m in bpy.data.materials:
        if '@' not in m.name and m.name.split('.')[0] in studio.MATERIAUX:
            m.name = m.name.split('.')[0] + '@' + str(etat)
            studio.matiere(m, m.name.split('@')[0], etat, None, {k: studio.bpy.data.images.load(os.path.join(studio.GARAGE, 'textures', f), check_existing=True) for k, f in (('m', 'masques.png'), ('n', 'relief_nor.png'))})
    for n, o in W.items():
        o.hide_render = True
    for n in N:
        r = W['roue_' + n]['rayon']
        x += r + 0.05
        M = Matrix.Translation((x, 0 if etat == 1 else 0.0, r + (0 if etat == 1 else 1.05))) @ Matrix.Rotation(-math.pi / 2 - 0.42, 4, 'Z')
        studio.copie(W['roue_' + n], M)
        if etat == 1 and 'enjoliveur_' + n in W:
            studio.copie(W['enjoliveur_' + n], M)
        x += r + 0.05
studio.decor(azimut=-35, haut=42)
bpy.ops.mesh.primitive_cube_add(size=1, location=(x / 2, 0.1, 1.03))
bpy.context.object.scale = (x * 1.05, 0.5, 0.04)
studio.camera((x / 2, -7.5, 1.35), (x / 2, 0, 0.98), 17.5, sys.argv[-1], 1500, 760, 48, 0.2)
