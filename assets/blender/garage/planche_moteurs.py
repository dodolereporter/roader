"""Planche des huit moteurs. Usage : blender -b -P planche_moteurs.py -- <image> [clé]"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import math
import bpy
from mathutils import Matrix, Vector as V
import studio
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
rang = [['bicylindre', 'quatre11', 'quatre16', 'electro60'], ['diesel21', 'turbo25', 'six30', 'camion60']]
if len(a) > 1:
    rang = [a[1:]]
HAUT = 1.32
for j, l in enumerate(rang):
    for i, k in enumerate(l):
        W = studio.charger(f'moteur_{k}.glb')
        for n, o in W.items():
            if o.type == 'MESH':
                M = Matrix.Translation((i * 1.12 + (0.0 if j else 0), 0, 0.32 + (0 if j else 1.10))) @ Matrix.Rotation(math.radians(155 if len(a) > 1 and 'G' in os.environ else 215), 4, 'Z')
                o.matrix_world = M @ o.matrix_world
        bpy.context.view_layer.update()
        # posé sur deux tasseaux
        z = min((o.matrix_world @ V(c)).z for o in W.values() if o.type == 'MESH' and 'ventilateur' not in o.name for c in o.bound_box)
        for o in W.values():
            if o.type == 'MESH':
                o.location.z += (0.06 if j else HAUT + 0.06) - z
        for s in (-1, 1):
            bpy.ops.mesh.primitive_cube_add(size=1, location=(i * 1.12 + s * 0.14, 0, (0.03 if j else HAUT + 0.03)))
            t = bpy.context.object
            t.scale = (0.07, 0.62, 0.06)
            t.rotation_euler = (0, 0, math.radians(35))
            t.data.materials.append(studio.bpy.data.materials.get('bois_clair') or bpy.data.materials.new('bois_clair'))
studio.habiller(float(os.environ.get('ETAT', 0.85)))
studio.decor(azimut=-35, haut=50, force=1.1)
n = len(rang[0])
x = (n - 1) * 1.12 / 2
if len(rang) > 1:
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 0, HAUT - 0.02))
    bpy.context.object.scale = (4.7, 0.95, 0.04)
    m = bpy.data.materials.new('etagere')
    m.use_nodes = True
    next(q for q in m.node_tree.nodes if q.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (0.10, 0.09, 0.08, 1)
    bpy.context.object.data.materials.append(m)
    studio.lampe((x, -3, 1.0), (x, 0, 0.5), 60, 2.5)
    studio.camera((x, -8.5, 1.65), (x, 0, 1.10), 17.5, a[0], 1800, 1000, 64, 0.3)
else:
    studio.camera((x, -3.4, 1.35), (x, 0, 0.40), 20 if n == 1 else 24, a[0], 700 * n, 700, 48, 0.3)
