"""Éclairage, matières et caméra des rendus de contrôle du garage. Rien ici ne part dans les GLB.

Les matières reprennent les noms du contrat. L'état (0 : épave, 1 : restauré) pilote rouille, écaille et poussière à partir
des masques partagés et du second jeu d'UV des pièces (u : arête exposée, v : salissure), comme doit le faire le client.
"""
import math
import os
import bpy
from mathutils import Matrix, Vector as V
from base import commun, GARAGE, MATERIAUX
from commun import lineaire

CIEL = os.path.join(bpy.utils.resource_path('LOCAL'), 'datafiles', 'studiolights', 'world')
TEINTES = {}


def noeud(nt, t, **e):
    n = nt.nodes.new('ShaderNode' + t)
    for k, x in e.items():
        setattr(n, k, x)
    return n


def habiller(etat=1.0, teintes=None, suffixe=''):
    """Refait tous les matériaux de la scène dont le nom est connu."""
    tx = {k: bpy.data.images.load(os.path.join(GARAGE, 'textures', f), check_existing=True) for k, f in (('m', 'masques.png'), ('n', 'relief_nor.png')) if os.path.exists(os.path.join(GARAGE, 'textures', f))}
    if 'n' in tx:
        tx['n'].colorspace_settings.name = 'Non-Color'
        tx['m'].colorspace_settings.name = 'Non-Color'
    for m in list(bpy.data.materials):
        nom = m.name.split('.')[0].split('@')[0]
        if nom in MATERIAUX:
            matiere(m, nom, etat, (teintes or {}).get(nom), tx)


def matiere(m, nom, etat, teinte, tx):
    hexa, metal, rug, alpha, emi = MATERIAUX[nom]
    hexa = teinte or hexa
    w = 1 - etat
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out, b = noeud(nt, 'OutputMaterial'), noeud(nt, 'BsdfPrincipled')
    nt.links.new(b.outputs[0], out.inputs[0])
    c = (*lineaire(hexa), 1)
    L = nt.links.new
    b.inputs['Base Color'].default_value = c
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rug
    if nom == 'verre':
        g, t, x = noeud(nt, 'BsdfGlossy'), noeud(nt, 'BsdfTransparent'), noeud(nt, 'MixShader')
        g.inputs['Roughness'].default_value = 0.02
        t.inputs[0].default_value = (0.80, 0.87, 0.85, 1)
        # Schlick symétrique : le noeud Fresnel réfléchirait tout, vu de l'intérieur
        f, pw, ad = noeud(nt, 'LayerWeight'), noeud(nt, 'Math', operation='POWER'), noeud(nt, 'Math', operation='MULTIPLY_ADD')
        f.inputs[0].default_value = 0.5
        pw.inputs[1].default_value = 5
        ad.inputs[1].default_value, ad.inputs[2].default_value = 0.90, 0.055
        L(f.outputs['Facing'], pw.inputs[0])
        L(pw.outputs[0], ad.inputs[0])
        L(ad.outputs[0], x.inputs[0])
        L(t.outputs[0], x.inputs[1])
        L(g.outputs[0], x.inputs[2])
        L(x.outputs[0], out.inputs[0])
        return
    if nom in ('optique', 'feu_rouge', 'feu_orange', 'recul'):
        b.inputs['Coat Weight'].default_value = 1
        b.inputs['Coat Roughness'].default_value = 0.03
        b.inputs['Emission Color'].default_value = c
        b.inputs['Emission Strength'].default_value = 0.02 if nom == 'optique' else 0.12
        if nom == 'optique':           # parabole argentée derrière le verre strié
            b.inputs['Base Color'].default_value = (0.80, 0.83, 0.85, 1)
            b.inputs['Metallic'].default_value = 0.8
            b.inputs['Roughness'].default_value = 0.16
        return
    if nom == 'peinture' or nom == 'peinture_toit':
        b.inputs['Coat Weight'].default_value = 0.7 * etat + 0.1
        b.inputs['Coat Roughness'].default_value = 0.06 + 0.4 * w
    if nom in ('velours', 'tissu'):
        b.inputs['Sheen Weight'].default_value = 0.5
    if nom == 'cadran' or not tx:
        return
    # masques triplanaires partagés
    co = noeud(nt, 'TexCoord')
    rust = nom in ('peinture', 'peinture_toit', 'chrome', 'acier', 'fonte', 'jante', 'apprêt')
    ech = noeud(nt, 'Mapping')
    ech.inputs['Scale'].default_value = (0.9, 0.9, 0.9)
    L(co.outputs['Object'], ech.inputs[0])
    im = noeud(nt, 'TexImage', image=tx['m'], projection='BOX', projection_blend=0.3)
    L(ech.outputs[0], im.inputs[0])
    s = noeud(nt, 'SeparateColor')
    L(im.outputs[0], s.inputs[0])
    ech2 = noeud(nt, 'Mapping')
    ech2.inputs['Scale'].default_value = (4.3, 4.3, 4.3)
    L(co.outputs['Object'], ech2.inputs[0])
    im2 = noeud(nt, 'TexImage', image=tx['m'], projection='BOX', projection_blend=0.3)
    L(ech2.outputs[0], im2.inputs[0])
    s2 = noeud(nt, 'SeparateColor')
    L(im2.outputs[0], s2.inputs[0])
    uv = noeud(nt, 'UVMap', uv_map='masques')
    su = noeud(nt, 'SeparateXYZ')
    L(uv.outputs[0], su.inputs[0])

    def calc(op, a, bb, clamp=False):
        n = noeud(nt, 'Math', operation=op, use_clamp=clamp)
        for i, x in enumerate((a, bb)):
            if x is None:
                continue
            if isinstance(x, (int, float)):
                n.inputs[i].default_value = x
            else:
                L(x, n.inputs[i])
        return n.outputs[0]

    def mel(f, a, bb):
        n = noeud(nt, 'Mix', data_type='RGBA')
        L(f, n.inputs[0])
        for i, x in ((6, a), (7, bb)):
            if isinstance(x, tuple):
                n.inputs[i].default_value = x
            else:
                L(x, n.inputs[i])
        return n.outputs[2]
    col = c
    n0 = calc('MULTIPLY_ADD', s2.outputs[0], 0.05 + 0.2 * w)
    n0.node.inputs[2].default_value = 0.975 - 0.1 * w
    v = noeud(nt, 'HueSaturation')
    v.inputs['Color'].default_value = c
    L(n0, v.inputs['Value'])
    col = v.outputs[0]
    ro = calc('MULTIPLY_ADD', s2.outputs[1], (0.18 if metal < 0.5 else 0.25) * (0.3 + 0.7 * w))
    ro.node.inputs[2].default_value = rug - 0.05 * (0.3 + w)
    if rust and w > 0.02:
        # écaille : la peinture part d'abord aux arêtes et dans le bas ; apprêt dessous, puis rouille au coeur
        bas = calc('ADD', calc('MULTIPLY', su.outputs[0], 0.26), calc('MULTIPLY', su.outputs[1], 0.20))
        val = calc('ADD', calc('ADD', calc('MULTIPLY', s.outputs[2], 0.75), calc('MULTIPLY', s2.outputs[2], 0.25)), bas)
        seuil = 1.12 - 0.50 * w ** 0.8
        rouille = calc('MULTIPLY', calc('SUBTRACT', val, seuil), 28, True)
        appret = calc('MULTIPLY', calc('SUBTRACT', val, seuil - 0.035), 40, True)
        fane = calc('MULTIPLY', s.outputs[0], 0.55 * w, True)
        g = 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2]
        if metal < 0.5:
            col = mel(fane, col, (g * 1.1 + c[0] * 0.25 + 0.02, g * 1.1 + c[1] * 0.25 + 0.02, g * 1.1 + c[2] * 0.25 + 0.02, 1))
            col = mel(calc('MULTIPLY', appret, 0.8), col, (0.16, 0.10, 0.07, 1))
        r1 = mel(s2.outputs[0], (0.045, 0.016, 0.008, 1), (0.26, 0.095, 0.03, 1))
        col = mel(rouille, col, r1)
        ro = calc('ADD', calc('MULTIPLY', calc('SUBTRACT', 0.92, ro), calc('MAXIMUM', rouille, calc('MULTIPLY', fane, 0.6))), ro)
        if metal > 0.5:
            L(calc('MULTIPLY', calc('SUBTRACT', 1.0, rouille), metal), b.inputs['Metallic'])
        L(calc('MULTIPLY', calc('SUBTRACT', 1.0, rouille), b.inputs['Coat Weight'].default_value), b.inputs['Coat Weight'])
    # poussière
    p = calc('MULTIPLY', calc('MULTIPLY', su.outputs[1], calc('ADD', s.outputs[1], 0.25)), 0.06 + 0.9 * w, True)
    col = mel(p, col, (0.20, 0.155, 0.105, 1))
    ro = calc('ADD', calc('MULTIPLY', calc('SUBTRACT', 0.95, ro), p), ro, True)
    L(col, b.inputs['Base Color'])
    L(ro, b.inputs['Roughness'])
    if nom in ('caoutchouc', 'noir', 'habitacle', 'fonte', 'velours', 'tissu', 'alu', 'rouille', 'apprêt') and 'n' in tx:
        e3 = noeud(nt, 'Mapping')
        k = {'habitacle': 9, 'noir': 9, 'velours': 12, 'tissu': 14}.get(nom, 5)
        e3.inputs['Scale'].default_value = (k, k, k)
        L(co.outputs['Object'], e3.inputs[0])
        i3 = noeud(nt, 'TexImage', image=tx['m'], projection='BOX', projection_blend=0.3)
        L(e3.outputs[0], i3.inputs[0])
        s3 = noeud(nt, 'SeparateColor')
        L(i3.outputs[0], s3.inputs[0])
        bu = noeud(nt, 'Bump')
        bu.inputs['Strength'].default_value = {'fonte': 0.5, 'rouille': 0.6, 'alu': 0.25}.get(nom, 0.22)
        bu.inputs['Distance'].default_value = 0.0012
        L(s3.outputs[1], bu.inputs['Height'])
        L(bu.outputs[0], b.inputs['Normal'])


def decor(ciel='courtyard.exr', force=0.9, soleil=3.2, azimut=-130, haut=48, sol=(0.16, 0.155, 0.15), fond=None, z=0.0):
    sc = bpy.context.scene
    w = bpy.data.worlds.new('ciel')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = next(x for x in nt.nodes if x.type == 'BACKGROUND')
    im = noeud(nt, 'TexEnvironment')
    im.image = bpy.data.images.load(os.path.join(CIEL, ciel))
    nt.links.new(im.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = force
    s = bpy.data.lights.new('soleil', 'SUN')
    s.energy, s.color, s.angle = soleil, (1, 0.88, 0.72), 0.03
    o = bpy.data.objects.new('soleil', s)
    o.rotation_euler = (math.radians(90 - haut), 0, math.radians(azimut))
    sc.collection.objects.link(o)
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, z))
    m = bpy.data.materials.new('sol')
    m.use_nodes = True
    b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    n = noeud(m.node_tree, 'TexNoise')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = 90, 8
    r = noeud(m.node_tree, 'ValToRGB')
    r.color_ramp.elements[0].color = (*[x * 0.55 for x in sol], 1)
    r.color_ramp.elements[1].color = (*[x * 1.4 for x in sol], 1)
    m.node_tree.links.new(n.outputs[0], r.inputs[0])
    m.node_tree.links.new(r.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.85
    bpy.context.object.data.materials.append(m)


def lampe(pos, cible, force, taille=0.6, couleur=(1, 0.95, 0.88)):
    l = bpy.data.lights.new('l', 'AREA')
    l.energy, l.size, l.color = force, taille, couleur
    o = bpy.data.objects.new('l', l)
    o.location = pos
    o.rotation_euler = (V(cible) - V(pos)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)


def camera(pos, cible, fov, fichier, l=1280, h=720, ech=48, expo=0.0):
    sc = bpy.context.scene
    c = bpy.data.cameras.new('cam')
    c.sensor_fit, c.angle, c.clip_start = 'VERTICAL', math.radians(fov), 0.02
    o = bpy.data.objects.new('cam', c)
    o.location = pos
    o.rotation_euler = (V(cible) - V(pos)).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(o)
    sc.camera = o
    sc.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'OPTIX'
    p.get_devices()
    for d in p.devices:
        d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces, sc.cycles.transparent_max_bounces = ech, True, 6, 16
    sc.render.resolution_x, sc.render.resolution_y = l, h
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = expo
    os.makedirs(os.path.dirname(fichier), exist_ok=True)
    sc.render.filepath = fichier
    bpy.ops.render.render(write_still=True)


def charger(fichier, prefixe=''):
    avant = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(GARAGE, fichier))
    out = {}
    for o in set(bpy.data.objects) - avant:
        n = o.name.split('.')[0]
        o.rotation_mode = 'QUATERNION'
        for u in o.data.uv_layers if o.type == 'MESH' else ():
            if u.name == 'UVMap.001':
                u.name = 'masques'
        out[n] = o
    return out


def copie(o, M=None, teintes=None):
    q = o.copy()
    bpy.context.scene.collection.objects.link(q)
    q.hide_render = False
    if M is not None:
        q.rotation_mode = 'QUATERNION'
        q.matrix_world = M
    if teintes:
        q.data = o.data.copy()
        for i, m in enumerate(q.data.materials):
            k = m.name.split('.')[0].split('@')[0]
            if k in teintes:
                n = bpy.data.materials.new(k + '@' + teintes[k])
                q.data.materials[i] = n
    return q
