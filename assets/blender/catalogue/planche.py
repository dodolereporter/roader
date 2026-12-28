"""Planche d'une famille, rendue depuis le GLB exporté. Lancer : blender -b -P planche.py -- famille [cle ...]
Puis `python3 montage.py famille` assemble les vignettes. ROADER_LOD=1 ou 2 montre un niveau de détail."""
import json
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.abspath(os.path.join(ICI, '../../..')); CAT = os.path.join(RACINE, 'apps/client/public/models/catalogue')
TRAVAIL = os.environ.get('ROADER_TRAVAIL', os.path.expanduser('~/.cache/roader-travail/catalogue')); LOD = os.environ.get('ROADER_LOD', '')
JEU2BL = lambda v: Vector((v[0], v[2], v[1]))


def materiaux(allume=False):
    """Les lumières du catalogue ne brillent que sur les objets allumés."""
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        if m.name.split('.')[0] == 'lointain' and not any(n.type == 'VERTEX_COLOR' for n in m.node_tree.nodes): v = m.node_tree.nodes.new('ShaderNodeVertexColor'); m.node_tree.links.new(v.outputs[0], next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'])
        b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if b and m.name.split('.')[0] in ('lampe', 'tube_froid', 'neon', 'braise', 'optique'): b.inputs['Emission Strength'].default_value = {'lampe': 9, 'tube_froid': 9, 'neon': 5, 'braise': 5, 'optique': 1}[m.name.split('.')[0]] if allume else .12
        if m.name.startswith(('verre', 'eau')): b.inputs['Transmission Weight'].default_value = .0; m.surface_render_method = 'BLENDED'


def pose(o, m, t):
    """Pose d'une partie mobile, t de 0 (repos) à 1. Le nœud est déjà à son pivot."""
    axe = {'X': Vector((1, 0, 0)), 'Y': Vector((0, 1, 0)), 'Z': Vector((0, 0, 1))}[m['axe']]
    o.location = JEU2BL(m['pivot'])
    if 'angle' in m: o.rotation_mode = 'QUATERNION'; from mathutils import Quaternion; o.rotation_quaternion = Quaternion(axe, math.radians(m['angle'] * t))
    else: o.location = JEU2BL(m['pivot']) + axe * m['course'] * t


def moteur(w, h, ech=48):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = ech; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = w, h; s.cycles.max_bounces = 6; s.render.use_persistent_data = True; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
    p = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try:
            p.compute_device_type = t; p.get_devices()
            for d in p.devices: d.use = d.type == t
            s.cycles.device = 'GPU'; return
        except Exception: continue


def simple(nom, coul, rug=.9):
    m = bpy.data.materials.new(nom); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*coul, 1); b.inputs['Roughness'].default_value = rug; return m


def lampe(pos, vers, taille, force, coul):
    l = bpy.data.lights.new('l', 'AREA'); l.size = taille; l.energy = force; l.color = coul; o = bpy.data.objects.new('l', l); o.location = pos; o.rotation_euler = (Vector(vers) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(o); return o


if __name__ == '__main__':
    A = sys.argv[sys.argv.index('--') + 1:]; fam, cles = A[0], A[1:]; F = json.load(open(os.path.join(TRAVAIL, 'fiches', fam + '.json'))); D = os.path.join(TRAVAIL, 'rendus', fam); os.makedirs(D, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.join(CAT, fam + '.glb')); s = bpy.context.scene; moteur(480, 420)
    N = {o.name: o for o in bpy.data.objects}; [setattr(o, 'hide_render', True) for o in N.values()]
    w = bpy.data.worlds.new('m'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .66, .72, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    me = bpy.data.meshes.new('fond'); R = 60; P = [(-R, R, 0), (R, R, 0), (-R, -3, 0), (R, -3, 0)] + [(sx * R, -3 - 2 * math.sin(a), 2 - 2 * math.cos(a)) for a in [math.pi / 2 * i / 8 for i in range(1, 9)] for sx in (-1, 1)] + [(-R, -5, R), (R, -5, R)]
    me.from_pydata(P, [], [(i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1) for i in range(len(P) // 2 - 1)]); me.shade_smooth(); me.materials.append(simple('fond', (.42, .37, .31))); fond = bpy.data.objects.new('fond', me); s.collection.objects.link(fond)
    mm = bpy.data.meshes.new('mur'); mm.from_pydata([(-R, 0, -R), (R, 0, -R), (R, 0, R), (-R, 0, R)], [], [(1, 0, 3, 2)]); mm.materials.append(simple('mur', (.52, .42, .31))); mur = bpy.data.objects.new('mur', mm); s.collection.objects.link(mur)
    lum = [lampe((1, 1, 1), (0, 0, 0), 1, 1, (1, 1, 1)) for _ in range(3)]; cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.lens = 60; s.collection.objects.link(cam); s.camera = cam
    for f in F['objets']:
        k = f['cle']
        if cles and k not in cles: continue
        etats = ['ferme'] + (['ouvert'] if (any(abs(m.get('angle', 0)) < 360 for m in f['mobiles']) or 'open_size' in f) and not LOD else []) + (['allume'] if (f['allume'] or 'light' in f) and not LOD else [])
        etats += ['garni'] if f.get('contenus') and not LOD else []
        suf = '_l' + LOD if LOD else ''
        for e in etats:
            vus = []
            if e in ('ouvert', 'garni') and 'open_size' in f: vus = [N[k + '_ouvert' + suf]]; x, h, d = f['open_size']
            else:
                vus = [N[k + suf]]; x, h, d = f['size']
                for m in f['mobiles'] if LOD != '2' else []: o = N[m['noeud'] + suf]; vus.append(o); pose(o, m, t := 0 if abs(m.get('angle', 0)) >= 360 else (1 if f.get('deplie') else .85) if e in ('ouvert', 'garni') or (e == 'allume' and 'couvercle' in m['noeud']) else 0); q = next((q for q in f['mobiles'] if q['noeud'] == m.get('parent')), None); o.location += Vector((0, q['course'] * t, 0)) if q else Vector()
                if e == 'garni':
                    for c in f['contenus']:
                        o = N[c['noeud']]; o.location = JEU2BL(c['pivot']); vus.append(o); q = next((q for q in f['mobiles'] if q['noeud'] == c.get('parent')), None)
                        if q: pose(o, q, .85)
                if e == 'allume' and k + '__allume' in N: vus.append(N[k + '__allume'])
            for o in N.values(): o.hide_render = o not in vus
            materiaux(e == 'allume'); bpy.context.view_layer.update(); C = [o.matrix_world @ Vector(c) for o in vus for c in o.bound_box]; a = Vector([min(c[i] for c in C) for i in range(3)]); b = Vector([max(c[i] for c in C) for i in range(3)]); c = (a + b) / 2; r = max((b - a).length / 2, .02)
            mural = f.get('wall'); fond.location.z = a.z if not mural else a.z - 50; mur.hide_render = not mural; mur.location.y = -d / 2 - .001; fond.scale = (max(1, r),) * 3; fond.location.y = 0
            v = Vector((.62, 1, .50 if not mural else .25)).normalized() if h > .06 or mural else Vector((.45, 1, 1.1)).normalized(); dist = r / math.sin(math.atan(18 / 60 * 420 / 480)) * (.92 if max(x, d) > h * .75 else 1.03); cam.location = c + v * dist; cam.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler(); cam.data.clip_start = r * .05; cam.data.clip_end = 400
            K = .30 if e == 'allume' else 1; w.node_tree.nodes['Background'].inputs[1].default_value = .55 * (.35 if K < 1 else 1)
            for l, (p, t, fo, co) in zip(lum, (((2.6, 2.4, 3.2), 1.6, 120, (1, .90, .76)), ((-3.2, 1.8, 1.5), 2.4, 42, (.75, .86, 1)), ((-.8, -1.0 if not mural else 2, 3.4), 1.4, 60, (1, .95, .88)))): l.location = c + Vector(p) * r; l.data.size = t * r; l.data.energy = fo * r * r * K; l.data.color = co; l.rotation_euler = (c - l.location).to_track_quat('-Z', 'Y').to_euler()
            s.render.filepath = os.path.join(D, f'{k}-{e}{suf}.png'); bpy.ops.render.render(write_still=True)
