"""Caravane meublée avec le catalogue, au cadrage de docs/references/interieur-caravane.png. Lancer : blender -b -P scene.py [-- brouillon]
La coque, la vue et la porte ne sont qu'un décor de rendu ; tout le reste vient des GLB livrés, à l'échelle 1."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from mathutils import Matrix, Vector
import json
from planche import CAT, JEU2BL, RACINE, TRAVAIL, lampe, moteur, pose, simple
OUVERTS = {'table_rabattable', 'rideaux', 'chaise_pliante'}  # déployés ; tout le reste est au repos

bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; BROUILLON = 'brouillon' in sys.argv; moteur(836 if BROUILLON else 1672, 470 if BROUILLON else 941, 48 if BROUILLON else 160)
X, Y, H = .99, 2.25, 1.98
N = {}


def charge(chemin, veut):
    avant = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=chemin)
    for o in set(bpy.data.objects) - avant:
        if o.name in veut or o.name[:-7] in OUVERTS & veut and o.name.endswith('_ouvert') or any(o.name.startswith(v + '__') and '__contenu_' not in o.name and '_l1' not in o.name and '_l2' not in o.name for v in veut): N[o.name] = o; o.hide_render = True
        else: bpy.data.objects.remove(o)
    bpy.ops.outliner.orphans_purge(do_recursive=True)


FI = {f['cle']: f for n in os.listdir(os.path.join(TRAVAIL, 'fiches')) for f in json.load(open(os.path.join(TRAVAIL, 'fiches', n))).get('objets', [])}
POSE = {  # clé : [(position, lacet en degrés, inclinaison autour de X local)]
    'cuisine': {'cuisine_evier': [((-X + .2875, .21, 0), -90)], 'cuisine_plaque': [((-X + .2875, .81, 0), -90)], 'cuisine_frigo': [((-X + .275, 1.335, 0), -90)], 'placard_haut': [((-X + .15, .52, 1.42), -90), ((-X + .15, 1.32, 1.42), -90)], 'lampe_placard': [((-X + .17, .52, 1.375), -90), ((-X + .17, 1.26, 1.375), -90)], 'barre_tasses': [((-X + .065, .62, 1.10), -90)], 'torchon': [], 'bocaux': [((-X + .10, 1.10, .905), -90)]},
    'salon': {'banquette_angle': [((-X + .32, Y - .32, 0), 180 + 90), ((X - .32, Y - .32, 0), 180)], 'banquette_droite': [((0, Y - .3225, 0), 180)], 'table_rabattable': [((X - FI['table_rabattable']['size'][2] / 2, 1.17, .738 - FI['table_rabattable']['plan']), 90)]},
    'deco': {'rideaux': [((.20, Y - .055, .93), 180)], 'plaid_jete': [((-.17, Y - .525, .02), 180)], 'coussin_sommets': [((-.56, Y - .42, .50), 200, -62)], 'coussin_uni': [((-.20, Y - .30, .49), 172, -62)], 'guirlande': [((0, Y - .07, 1.70), 180)], 'livres': [((-.82, Y - .11, .90), 180)], 'photos': [((-X + .006, 1.22, 1.12), -90)], 'affiche_bac': [((-.72, Y - .008, 1.14), 180)], 'herbier': [((X - .011, .95, 1.38), 90)], 'carte_depliee': [((X - .31, 1.22, .752), 96)], 'appareil_photo': [((-.475, Y - .13, .90), 195)], 'porte_cles': [((X - .026, .95, 1.10), 90)], 'ecusson': [((X - .004, .95, .88), 90)]},
    'plantes': {'pothos': [((-X + .19, 1.93, 1.16), -60)], 'bouquet': [((-X + .16, 1.42, .86), 20)]},
    'camping': {'chaise_pliante': [((2.15, 1.75, -.35), 150)], 'tapis_exterieur': [((2.3, 1.7, -.35), 80)], 'lanterne_tempete': [((2.75, 2.75, -.35), 0)]},
}
for fam, P in POSE.items():
    f = os.path.join(CAT, fam + '.glb')
    if os.path.exists(f): charge(f, set(P))
charge(os.path.join(RACINE, 'apps/client/public/models/mobilier.glb'), {'bouilloire', 'canard', 'tasse'})
POSE['mobilier'] = {'bouilloire': [((-X + .30, .93, .893), -60)], 'canard': [((-.585, Y - .10, .90), 170)], 'tasse': [((X - .47, .90, .754), 200)]}
def instance(k, pos, lacet, incl=0):
    ouv = k in OUVERTS; forme = ouv and k + '_ouvert' in N; mob = {m['noeud']: m for m in FI.get(k, {}).get('mobiles', [])}
    for n, o in N.items():
        if n == k + '_ouvert' if forme else n == k or n.startswith(k + '__'):
            if n.endswith('__allume') and k != 'cuisine_plaque': continue
            c = o.copy(); c.hide_render = False; S.collection.objects.link(c)
            if ouv and n in mob: pose(c, mob[n], 1); L = Matrix.Translation(c.location) @ c.rotation_quaternion.to_matrix().to_4x4()
            else: L = Matrix.Translation(o.location)
            c.matrix_world = Matrix.Translation(pos) @ Matrix.Rotation(math.radians(lacet), 4, 'Z') @ Matrix.Rotation(math.radians(incl), 4, 'X') @ L
    if k not in N: print('ABSENT', k)
for P in POSE.values():
    for k, L in P.items():
        for a in L: instance(k, *a)

# matières : lampes allumées, mobilier d'origine habillé sobrement
for m in bpy.data.materials:
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.use_nodes else None
    if not b: continue
    if m.name.split('.')[0] in ('lampe', 'neon'): b.inputs['Emission Color'].default_value = (1, .72, .40, 1); b.inputs['Emission Strength'].default_value = 7
    if m.name.startswith(('verre', 'eau')): b.inputs['Transmission Weight'].default_value = 0


def mail(nom, V, F, mat, lisse=False, uv=None):
    me = bpy.data.meshes.new(nom); me.from_pydata([tuple(v) for v in V], [], F); me.materials.append(mat)
    if uv: l = me.uv_layers.new(); [setattr(l.data[i], 'uv', uv[me.loops[i].vertex_index]) for i in range(len(me.loops))]
    if lisse: me.shade_smooth()
    o = bpy.data.objects.new(nom, me); S.collection.objects.link(o); return o
def bloc(a, b, mat, r=.004):
    V = [(x, y, z) for x in (a[0], b[0]) for y in (a[1], b[1]) for z in (a[2], b[2])]; o = mail('bloc', V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat); m = o.modifiers.new('b', 'BEVEL'); m.width = r; m.segments = 2; return o
def textu(nom, coul, tex, cote, rug=.6):
    m = simple(nom, coul, rug); t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(os.path.join(CAT, 'textures', tex + '_c.jpg'), check_existing=True); i.projection = 'BOX'; i.projection_blend = .2; c = t.nodes.new('ShaderNodeTexCoord'); k = t.nodes.new('ShaderNodeMapping'); k.inputs['Scale'].default_value = (1 / cote,) * 3; g = t.nodes.new('ShaderNodeMix'); g.data_type = 'RGBA'; g.blend_type = 'MULTIPLY'; g.inputs['Factor'].default_value = 1; g.inputs['B'].default_value = (*coul, 1)
    t.links.new(c.outputs['Object'], k.inputs['Vector']); t.links.new(k.outputs['Vector'], i.inputs['Vector']); t.links.new(i.outputs['Color'], g.inputs['A']); t.links.new(g.outputs['Result'], b.inputs['Base Color']); return m
mur = simple('mur', (.60, .47, .32), .65); plaf = simple('plafond', (.70, .55, .38), .6); sol = textu('sol', (.55, .38, .24), 'noyer', .9, .45); alu = simple('alu', (.55, .55, .55), .32); next(n for n in alu.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Metallic'].default_value = 1; noir = simple('joint', (.02, .02, .02), .5)
y0 = -1.6; bloc((-X - .03, y0, 0), (-X, Y, H), mur); bloc((-X, y0, -.03), (X, Y + .03, 0), sol); bloc((-X, y0 - .03, 0), (X, y0, H), mur)
fx0, fx1, fz0, fz1 = -.36, .76, 1.00, 1.60
for a, b in (((-X, Y, 0), (X, Y + .03, fz0)), ((-X, Y, fz1), (X, Y + .03, H)), ((-X, Y, fz0), (fx0, Y + .03, fz1)), ((fx1, Y, fz0), (X, Y + .03, fz1))): bloc(a, b, mur, 0)
def cadre(cx, cz, w, h, r, y, e, mat, plan='xz'):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = e; c.bevel_resolution = 4; s = c.splines.new('POLY'); P = []
    for sx, sz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)): P += [(cx + sx * (w / 2 - r) + r * math.cos(math.radians(a0 + 15 * i)), cz + sz * (h / 2 - r) + r * math.sin(math.radians(a0 + 15 * i))) for i in range(7)]
    s.points.add(len(P) - 1); s.use_cyclic_u = True
    for p, (u, v) in zip(s.points, P): p.co = (u, y, v, 1) if plan == 'xz' else (y, u, v, 1)
    c.materials.append(mat); o = bpy.data.objects.new('c', c); S.collection.objects.link(o)
cadre((fx0 + fx1) / 2, (fz0 + fz1) / 2, fx1 - fx0, fz1 - fz0, .07, Y - .004, .014, noir); cadre((fx0 + fx1) / 2, (fz0 + fz1) / 2, fx1 - fx0 + .035, fz1 - fz0 + .035, .085, Y - .002, .006, alu)
dy0, dy1, dz = -.10, .80, 1.86; bloc((X, dy1, 0), (X + .03, Y, H), mur); bloc((X, y0, 0), (X + .03, dy0, H), mur); bloc((X, dy0, dz), (X + .03, dy1, H), mur, 0); cadre((dy0 + dy1) / 2, dz / 2, dy1 - dy0, dz, .10, X + .015, .020, alu, 'yz')
n = 16; mail('voute', [(x, y, H - .20 * abs(x / X) ** 5) for y in (y0, Y) for x in np.linspace(-X, X, n + 1)], [(i, i + 1, i + n + 2, i + n + 1) for i in range(n)], plaf, True); [cadre(0, 0, .001, .001, .0005, 0, .0001, alu) for _ in ()]
bloc((-X, 1.11, .82), (-X + .56, 1.56, .86), textu('plan', (.95, .85, .7), 'chene', .7)); bloc((-X, Y - .22, .865), (-.38, Y, .90), textu('tablette', (.95, .85, .7), 'chene', .7)); bloc((-X, 1.73, 1.655), (-X + .28, Y, 1.675), textu('tablette2', (.95, .85, .7), 'chene', .7))

# vue peinte : ciel du soir, crêtes et lac, faite ici, sans photo
h, w = 512, 1400; v = np.linspace(1, 0, h)[:, None]; u = np.linspace(0, 1, w)[None]; ciel = [np.interp(v[:, 0], [.35, .48, .62, .85, 1], c)[:, None] * np.ones((1, w)) for c in ([1.0, .95, .75, .36, .22], [.52, .45, .42, .34, .26], [.26, .36, .50, .56, .48])]; img = np.stack(ciel, 2); g = np.random.default_rng(4)
def crete(base, amp, gr):
    y = np.zeros(w); x = np.linspace(0, 1, w)
    for o in range(1, 9): k = 2 ** o; y += np.interp(x * k, np.arange(k + 2), g.random(k + 2) - .5) / k ** .95 * gr
    return base + amp(x) + y
def bruit(a, b):
    q = np.kron(g.random((h // a + 1, w // b + 1)), np.ones((a, b)))[:h, :w]
    for ax, n in ((0, a), (1, b)): q = sum(np.roll(q, i, ax) for i in range(n)) / n
    return q
for base, amp, gr, c in ((.47, lambda x: .05 * np.sin(5 * x + 1), .22, (.33, .28, .44)), (.42, lambda x: .10 * np.exp(-((x - .3) / .2) ** 2), .20, (.20, .19, .33)), (.36, lambda x: .42 * np.clip(x - .42, 0, 1) ** .8, .30, (.085, .10, .16))):
    m = (v < crete(base, amp, gr)[None]) & (v > .33); img[m] = (np.array(c) * (1 + .25 * (bruit(3, 5) - .5)[..., None]))[m]
eau = v[:, 0] <= .33; img[eau] = (img[::-1][np.clip((h - 1 - (np.arange(h) - np.argmax(eau)) - np.argmax(eau)).astype(int), 0, h - 1)][eau] * .0 + np.stack([np.interp(v[eau, 0], [0, .33], c)[:, None] * np.ones((1, w)) for c in ([.10, .52], [.17, .36], [.26, .42])], 2)) * (1 + .22 * (bruit(2, 60)[eau] - .5))[..., None]
for _ in range(70): i, j = int(h * (1 - g.uniform(.335, .43))), int(w * g.uniform(.55, .95)); img[i - 1:i + 1, j - 1:j + 1] = (2.6, 1.6, .7); jj = int(h * .67); img[jj:jj + g.integers(10, 60), j - 1:j + 1] += (.28, .16, .05)
im = bpy.data.images.new('vue', w, h, float_buffer=True); px = np.ones((h, w, 4), np.float32); px[..., :3] = np.clip(img[::-1], 0, 4) ** 1.6; im.pixels.foreach_set(px.ravel()); m = bpy.data.materials.new('vue'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); i = t.nodes.new('ShaderNodeTexImage'); i.image = im; o = t.nodes.new('ShaderNodeOutputMaterial'); e.inputs['Strength'].default_value = 1.0; t.links.new(i.outputs['Color'], e.inputs['Color']); t.links.new(e.outputs['Emission'], o.inputs['Surface'])
mail('vue', [(-4, 9, -.35), (4.6, 9, -.35), (4.6, 9, 3.6), (-4, 9, 3.6)], [(0, 1, 2, 3)], m, uv=[(0, 0), (1, 0), (1, 1), (0, 1)]); mail('vue2', [(4.6, 9, .9), (13, -6, .9), (13, -6, 5.5), (4.6, 9, 5.5)], [(0, 1, 2, 3)], m, uv=[(.80, .36), (.99, .36), (.99, 1), (.80, 1)]); mail('herbe', [(1.05, -3, -.352), (7, -3, -.352), (4, 8.9, -.352), (1.05, 8.9, -.352), (13.2, -6, 1.3), (4.4, 9.1, 1.3)], [(0, 1, 2, 3), (1, 4, 5, 2)], simple('herbe', (.055, .075, .03), 1))
W = bpy.data.worlds.new('m'); S.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.30, .30, .46, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .55
for y in (.52, 1.26): lampe((-X + .17, y, 1.365), (-X + .20, y, 0), .13, 5.5, (1, .66, .34))
lampe((.1, .3, 1.88), (0, 1.9, .6), .5, 13, (1, .76, .50)); lampe((.2, 1.6, 1.90), (.1, 1.6, 0), .7, 7, (1, .72, .44)); lampe((3.2, 1.5, 2.6), (1.8, 2.2, 0), 1.2, 60, (.75, .72, 1))
c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(c); S.camera = c; c.location = (.02, -.60, 1.34); c.rotation_euler = (Vector((.12, 2.3, .95)) - c.location).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = 22; c.data.clip_start = .03
S.render.image_settings.file_format = 'JPEG'; S.render.image_settings.quality = 92; S.render.filepath = os.path.join(os.path.expanduser('~/.cache/roader-travail/catalogue/rendus'), 'scene.jpg') if BROUILLON else os.path.join(RACINE, 'docs/captures/catalogue/caravane-meublee.jpg'); bpy.ops.render.render(write_still=True)
