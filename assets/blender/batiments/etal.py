"""Étals et rayonnages peints derrière les vitrines : les vrais objets du catalogue, vus de face et détourés.
Lancer : blender -b -P etal.py -- DOSSIER   puis   python3 -I etal_couche.py DOSSIER TEXTURES"""
import glob, json, math, os, sys
import bpy
from mathutils import Vector

ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.environ.get('ROADER_RACINE', os.path.abspath(os.path.join(ICI, '../../..'))); CAT = os.path.join(RACINE, 'apps/client/public/models/catalogue')
TRAVAIL = os.environ.get('ROADER_TRAVAIL', os.path.expanduser('~/.cache/roader-travail/catalogue')); SORTIE = sys.argv[sys.argv.index('--') + 1]
L = 2.6  # largeur d'une vitrine, en mètres
# (hauteur en mètres, objets de gauche à droite : clé, quart de tour en degrés, avancée)
BANDES = {
    'epicerie': (.62, [('cageot', 6, .05), ('panier_oeufs', 0, .05), ('sac_farine', -8, 0), ('cageot', -5, 0)]),
    'cafe': (.62, [('caisse_enregistreuse', 12, 0), ('theiere_service', 0, .05), ('machine_cafe', -6, 0), ('moulin_cafe', 10, .05), ('bocaux', 4, 0)]),
    'outils': (.62, [('jerrican', 14, 0), ('lanterne_tempete', 0, .05), ('boite_outils', -10, .02), ('thermos', 0, .08), ('casseroles', 6, 0), ('bottes', -14, 0), ('burette', 0, .1)]),
    'rayons': (2.0, [('rayon_epicerie', 0, 0), ('presentoir_pain', 0, 0)]),
}
FICHES = {o['cle']: (os.path.basename(f)[:-5], o) for f in glob.glob(os.path.join(TRAVAIL, 'fiches', '*.json')) for o in json.load(open(f))['objets']}


def lampe(pos, vers, taille, force, coul):
    l = bpy.data.lights.new('l', 'AREA'); l.size = taille; l.energy = force; l.color = coul; o = bpy.data.objects.new('l', l); o.location = pos; o.rotation_euler = (Vector(vers) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(o)


for nom, (H, objets) in BANDES.items():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; garder = []
    libre = (L - sum(FICHES[k][1]['size'][0] for k, _, _ in objets)) / len(objets); assert libre > -.02, (nom, libre); x = libre / 2
    for k, a, av in objets:
        fam, f = FICHES[k]; avant = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(CAT, fam + '.glb')); neufs = [o for o in bpy.data.objects if o not in avant]
        N = {o.name.split('.')[0]: o for o in neufs}; vus = [N[k]]
        for m in f['mobiles']: o = N[m['noeud']]; o.location = (m['pivot'][0], m['pivot'][2], m['pivot'][1]); vus.append(o)
        for c in f['contenus']: o = N[c['noeud']]; o.location = (c['pivot'][0], c['pivot'][2], c['pivot'][1]); vus.append(o)
        g = bpy.data.objects.new('g', None); s.collection.objects.link(g)
        for o in neufs:
            if o in vus: o.parent = g; garder.append(o)
            else: bpy.data.objects.remove(o)
        w = f['size'][0]; g.location = (L / 2 - x - w / 2, av, 0); g.rotation_euler[2] = math.radians(a); x += w + libre; print('POSE', nom, k, round(x, 2))
    for m in bpy.data.materials:
        b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.use_nodes else None
        if b and m.name.startswith(('verre', 'eau')): b.inputs['Transmission Weight'].default_value = 0
        if b and m.name.split('.')[0] in ('lampe', 'tube_froid', 'neon', 'braise'): b.inputs['Emission Strength'].default_value = .1
    w = bpy.data.worlds.new('m'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.9, .95, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75
    lampe((.8, 3.2, 2.6), (0, 0, H / 2), 2.2, 150, (1, .95, .88)); lampe((-1.6, 1.2, 2.8), (0, 0, H / 2), 1.2, 45, (1, .9, .78))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(cam); s.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = L; cam.location = (0, 6, H / 2); cam.rotation_euler = (Vector((0, -1, 0))).to_track_quat('-Z', 'Y').to_euler()
    r = s.render; r.engine = 'CYCLES'; s.cycles.samples = 96; s.cycles.use_denoising = True; r.film_transparent = True; r.resolution_x = 2048; r.resolution_y = round(2048 * H / L); s.view_settings.view_transform = 'Standard'; r.image_settings.color_mode = 'RGBA'
    p = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try:
            p.compute_device_type = t; p.get_devices()
            for d in p.devices: d.use = d.type == t
            s.cycles.device = 'GPU'; break
        except Exception: continue
    r.filepath = os.path.join(SORTIE, nom + '.png'); bpy.ops.render.render(write_still=True)
