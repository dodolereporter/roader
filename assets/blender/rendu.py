"""Rendus de contrôle à partir des GLB exportés (et non de la scène source).

Usage : blender -b -P assets/blender/rendu.py -- <dossier de sortie> <vue> [<vue>...]
Vues : trois_quarts, arriere, profil, conduite, conduite_large, passager, fatigue, capot, remorque_<nom>, planche_remorques, caravane
"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Matrix, Vector as V
from commun import SORTIE, lineaire

ARGS = sys.argv[sys.argv.index('--') + 1:]
DEST, VUES = ARGS[0], ARGS[1:]
os.makedirs(DEST, exist_ok=True)
CACHE_VEHICULE = ('phares_carrees', 'phares_escamotables', 'siege_caisse', 'roue_rouillee', 'aiguille', 'main_G', 'main_D')


def charger(fichier):
    avant = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SORTIE, fichier))
    return {o.name.split('.')[0]: o for o in set(bpy.data.objects) - avant if o.type == 'MESH'}


def copie(o, M=None, mats=None):
    q = o.copy()
    bpy.context.scene.collection.objects.link(q)
    q.hide_render = False
    if M is not None:
        q.rotation_mode = 'QUATERNION'
        q.matrix_world = M
    if mats:
        q.data = o.data.copy()
        for i, m in enumerate(q.data.materials):
            for k, c in mats.items():
                if m.name.split('.')[0] == k:
                    n = m.copy()
                    b = next(x for x in n.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
                    for l in list(b.inputs['Base Color'].links):
                        n.node_tree.links.remove(l)
                    b.inputs['Base Color'].default_value = (*lineaire(c), 1)
                    q.data.materials[i] = n
    return q


def livree():
    """Imite les bandes de la livrée par défaut, que le client peint lui-même."""
    m = bpy.data.materials.get('peinture')
    if not m:
        return
    nt = m.node_tree
    b = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED')
    base = tuple(b.inputs['Base Color'].default_value)
    geo, sep = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(geo.outputs['Position'], sep.inputs[0])
    r = nt.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.interpolation = 'CONSTANT'
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0, base
    e[1].position, e[1].color = 0.935 / 2, (*lineaire('#e0a030'), 1)
    for p, c in ((0.985, (*lineaire('#d9552b'), 1)), (1.045, base)):
        q = e.new(p / 2)
        q.color = c
    d = nt.nodes.new('ShaderNodeMath')
    d.operation, d.inputs[1].default_value = 'DIVIDE', 2
    nt.links.new(sep.outputs[2], d.inputs[0])
    nt.links.new(d.outputs[0], r.inputs[0])
    nt.links.new(r.outputs[0], b.inputs['Base Color'])


def decor(interieur):
    sc = bpy.context.scene
    w = bpy.data.worlds.new('ciel')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = next(x for x in nt.nodes if x.type == 'BACKGROUND')
    tc, sep, ramp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs[2], ramp.inputs[0])
    e = ramp.color_ramp.elements
    e[0].color, e[1].color = (0.75, 0.62, 0.45, 1), (0.22, 0.40, 0.75, 1)
    e[1].position = 0.6
    nt.links.new(ramp.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = 2.2 if interieur else 1.0
    s = bpy.data.lights.new('soleil', 'SUN')
    s.energy, s.color, s.angle = 4.5, (1, 0.83, 0.62), 0.02
    o = bpy.data.objects.new('soleil', s)
    o.rotation_euler = (math.radians(52), 0, math.radians(-125 if not interieur else 150))
    sc.collection.objects.link(o)
    bpy.ops.mesh.primitive_plane_add(size=80)
    m = bpy.data.materials.new('sol')
    m.use_nodes = True
    b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (0.20, 0.18, 0.15, 1)
    b.inputs['Roughness'].default_value = 0.8
    bpy.context.object.data.materials.append(m)


def montrer_envers():
    """Peint en rouge vif toute face vue par derrière : révèle les normales retournées. Actif si ROADER_ENVERS=1."""
    for m in bpy.data.materials:
        if not m.node_tree or m.name.split('.')[0] in ('sol', 'verre'):
            continue
        nt = m.node_tree
        out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
        g, x, gris, e = (nt.nodes.new(t) for t in ('ShaderNodeNewGeometry', 'ShaderNodeMixShader', 'ShaderNodeBsdfDiffuse', 'ShaderNodeEmission'))
        e.inputs[0].default_value, e.inputs[1].default_value = (1, 0, 0, 1), 3
        nt.links.new(g.outputs['Backfacing'], x.inputs[0])
        nt.links.new(gris.outputs[0], x.inputs[1])
        nt.links.new(e.outputs[0], x.inputs[2])
        nt.links.new(x.outputs[0], out.inputs[0])


def camera(pos, cible, fov, nom, l=1280, h=720, ech=40):
    sc = bpy.context.scene
    if os.environ.get('ROADER_ENVERS'):
        montrer_envers()
        nom, ech = 'envers_' + nom, 8
    c = bpy.data.cameras.new('cam')
    c.sensor_fit, c.angle, c.clip_start = 'VERTICAL', math.radians(fov), 0.02
    o = bpy.data.objects.new('cam', c)
    o.location = pos
    o.rotation_euler = (V(cible) - V(pos)).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(o)
    sc.camera = o
    sc.render.engine = 'CYCLES'
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.device = ech, True, 'CPU'
    sc.cycles.max_bounces = 6
    sc.render.resolution_x, sc.render.resolution_y = l, h
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in [i.identifier for i in sc.view_settings.bl_rna.properties['look'].enum_items] else 'None'
    sc.view_settings.exposure = 0.3
    sc.render.filepath = os.path.join(DEST, nom + '.png')
    bpy.ops.render.render(write_still=True)


def monter(P, fatigue=False, conduite=False):
    for n, o in P.items():
        o.hide_render = n in CACHE_VEHICULE
    P['roue'].hide_render = P['roue_rouillee'].hide_render = True
    demi = Matrix.Rotation(math.pi, 4, 'Z')
    for i, (x, y) in enumerate(((-0.782, 1.37), (0.782, 1.37), (-0.782, -1.081), (0.782, -1.081))):
        r = P['roue_rouillee' if fatigue and i in (0, 3) else 'roue']
        copie(r, Matrix.Translation((x, y, 0.36)) @ (demi if x < 0 else Matrix.Identity(4)))
    v = P['volant']
    v.rotation_mode = 'QUATERNION'
    v.matrix_world = Matrix.Translation(v.location) @ Matrix.Rotation(-v.get('inclinaison', 0.5), 4, 'X')
    for n, a in (('cadran_vitesse', -120 + 240 * 64 / 140), ('cadran_tours', -120 + 240 * 2.2 / 6)):
        copie(P['aiguille'], Matrix.Translation(P[n].location) @ Matrix.Rotation(math.radians(a), 4, 'Y') @ Matrix.Diagonal((1, 1, 1.0 if n == 'cadran_vitesse' else 0.76, 1)))
    for dz, a in ((0.008, 25), (-0.040, -10)):
        copie(P['aiguille'], Matrix.Translation(P['cadran_jauges'].location + V((0, 0, dz))) @ Matrix.Rotation(math.radians(a), 4, 'Y') @ Matrix.Scale(0.5, 4))
    if conduite:
        P['main_G'].hide_render = P['main_D'].hide_render = False
    p = copie(P['siege_av'])
    p.location.x *= -1
    if fatigue:
        P['siege_av'].hide_render = True
        P['siege_caisse'].hide_render = False
        for n, c in (('aileD', '#8c8f8c'), ('porteG', '#8fb8ad')):
            P[n].hide_render = True
            copie(P[n], mats={'peinture': c})
        for n in ('galerie', 'galerie_charge', 'echelle', 'roue_secours'):
            P[n].hide_render = True


OEIL = (-0.4136, 0.17, 1.54)
for vue in VUES:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    inter = vue in ('pieds', 'conduite', 'conduite_large', 'passager', 'mains')
    if vue.startswith('remorque') or vue in ('planche_remorques', 'caravane'):
        import rendu_remorques
        rendu_remorques.rendre(vue, charger, copie, decor, camera)
        continue
    P = charger('vehicules.glb')
    monter(P, vue == 'fatigue', inter)
    livree()
    decor(inter)
    if vue == 'trois_quarts':
        camera((-4.6, 5.6, 1.75), (0, 0.15, 1.02), 32, vue)
    elif vue == 'fatigue':
        camera((-4.6, 5.6, 1.75), (0, 0.15, 1.02), 32, vue)
    elif vue == 'fatigue_D':
        camera((4.6, 5.6, 1.75), (0, 0.15, 1.02), 32, vue)
    elif vue == 'arriere':
        camera((4.4, -5.6, 2.0), (0, -0.15, 1.02), 32, vue)
    elif vue == 'profil':
        camera((-9.5, 0, 1.2), (0, 0, 1.1), 17, vue)
    elif vue == 'face':
        camera((0.0, 9.5, 1.2), (0, 0, 1.1), 17, vue)
    elif vue == 'conduite':
        camera(OEIL, (-0.4136 + 0.10, 1.17, 1.54 - 0.20), 60, vue, 1440, 810)
    elif vue == 'conduite_large':
        camera((-0.30, -0.35, 1.62), (-0.05, 1.17, 1.25), 70, vue)
    elif vue == 'mains':
        camera((-0.4136, 0.17, 1.54), (-0.4136, 0.65, 1.20), 38, vue, 1280, 800)
    elif vue == 'variantes':
        for n in ('phares_rondes', 'siege_av', 'volant', 'porteG', 'garniture_porte_G', 'retro_G', 'retro_G_glace', 'galerie_charge'):
            P[n].hide_render = True
        P['phares_escamotables'].hide_render = P['siege_caisse'].hide_render = False
        for n in ('porteG', 'garniture_porte_G'):
            copie(P[n], Matrix.Translation(P[n].location) @ Matrix.Rotation(-1.15, 4, 'Z'))
        P['capot'].hide_render = True
        copie(P['capot'], Matrix.Translation(P['capot'].location) @ Matrix.Rotation(1.0, 4, 'X'))
        camera((-3.2, 3.6, 1.9), (-0.1, 0.75, 0.95), 34, vue)
    elif vue == 'gouttiere':
        camera((1.9, -3.4, 2.05), (0.72, -1.95, 1.78), 14, vue)
    elif vue == 'pieds':
        camera((-0.45, 0.10, 1.25), (-0.72, 0.85, 0.85), 60, vue)
    elif vue == 'passager':
        camera((0.2, 0.62, 1.55), (-0.2, -0.9, 1.0), 70, vue)
