"""Rendus de contrôle du garage à partir des GLB exportés.

Usage : blender -b -P rendu.py -- <dossier> <véhicule> <vue> [<vue>...]     options : ETAT=0..1  TEINTE=#rrggbb  MOTEUR=...  ROUE=...
"""
import json
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Matrix, Vector as V
import studio
from studio import charger, copie, camera, GARAGE

E = os.environ
FICHES = json.load(open(os.path.join(GARAGE, 'manifeste.json'), encoding='utf-8'))['familles']


def tourne(o, axe, a, enfants=()):
    """Fait pivoter une pièce autour de son origine, et d'autres pièces avec elle."""
    piv = o.matrix_world.translation.copy()
    M = Matrix.Translation(piv) @ Matrix.Rotation(a, 4, axe) @ Matrix.Translation(-piv)
    for q in (o, *enfants):
        q.matrix_world = M @ q.matrix_world


def monter(nom, etat, teinte, roue=None, moteur=None, capot=None, capot_ouvert=0.0, radiateur=None, portes=0.0, hayon=0.0, galerie=False, niveau='', passagers=True):
    P = charger(nom + niveau + '.glb')
    bpy.context.view_layer.update()
    anc = {k: o.matrix_world.translation.copy() for k, o in P.items() if k.startswith('ancre_')}
    f = FICHES[nom]
    if 'galerie' in P and not galerie:
        P['galerie'].hide_render = True
    # volant, aiguilles
    if 'volant' in P:
        P['volant'].matrix_world = P['volant'].matrix_world @ Matrix.Rotation(-P['volant'].get('inclinaison', 0.5), 4, 'X')
    if 'aiguille' in P:
        P['aiguille'].hide_render = True
        for n, a in (('cadran_vitesse', -120 + 240 * 58 / 140), ('cadran_tours', -120 + 240 * 2.6 / 6)):
            if n in P:
                k = P[n]['rayon'] / 0.064
                copie(P['aiguille'], P[n].matrix_world @ Matrix.Rotation(-P[n].get('inclinaison', 0), 4, 'X') @ Matrix.Rotation(math.radians(a), 4, 'Y') @ Matrix.Diagonal((1, 1, k, 1)))
        if 'cadran_jauges' in P:
            c = P['cadran_jauges']
            for (dx, dz), a in ((c['essence'], 25), (c['temperature'], -10)):
                copie(P['aiguille'], c.matrix_world @ Matrix.Rotation(-c.get('inclinaison', 0), 4, 'X') @ Matrix.Translation((dx, 0, dz)) @ Matrix.Rotation(math.radians(a), 4, 'Y') @ Matrix.Scale(c['echelle_aiguille'], 4))
    if passagers and 'siege_av' in P and 'ancre_siege_passager' in anc:
        copie(P['siege_av'], Matrix.Translation(anc['ancre_siege_passager']))
    # roues trop grandes : la caisse monte, comme la pièce manifeste le demande
    if roue:
        W = charger('roues' + niveau + '.glb')
        for k, o in W.items():
            o.hide_render = True
        W['_copies'] = []
        for k, a in anc.items():
            if k.startswith('ancre_roue'):
                o = W[roue]
                cale = o['entraxe'] != f['ancrages'][k].get('entraxe')
                M = Matrix.Translation(a) @ (Matrix.Rotation(math.pi, 4, 'Z') if a.x < 0 else Matrix.Identity(4))
                if cale:            # entraxe différent : adaptateur entre moyeu et roue
                    W['_copies'].append(copie(W['adaptateur_moyeu'], M))
                    M = Matrix.Translation((math.copysign(0.05, a.x), 0, 0)) @ M
                W['_copies'].append(copie(o, M))
                j = 'enjoliveur_' + roue.split('_')[1]
                if j in W and etat > 0.6:
                    W['_copies'].append(copie(W[j], M))
    # moteur et ses annexes ; capot selon la règle de mecanique.ts : baie du moteur moins baie du châssis
    if moteur:
        me = FICHES['moteur_' + moteur]
        manque = max(0, me['baie'] - f['ancrages']['ancre_moteur'].get('baie', 1))
        trop = max(q['max'][1] for q in me['pieces'].values()) - f['ancrages']['ancre_moteur'].get('volume', [0, 0, 9])[2]
        X = charger('accessoires.glb')
        manque = min(2, max(manque, 0 if trop <= 0 else 1 if trop <= 0.20 else 2))
        if not os.path.exists(os.path.join(GARAGE, nom + '_capots.glb')):
            manque = 0
        rehausse = manque == 2 and 'ancre_moteur_rehausse' in anc
        a = anc['ancre_moteur_rehausse' if rehausse else 'ancre_moteur']
        for o in charger(f'moteur_{moteur}.glb').values():
            o.matrix_world = Matrix.Translation(a) @ o.matrix_world
        rad = 'radiateur_' + (radiateur or ('petit', 'moyen', 'grand')[f['ancrages']['ancre_radiateur'].get('baie', 1) - 1])
        for k, o in X.items():
            o.hide_render = k not in (rad, 'batterie', 'supports_rehausses' if rehausse else '')
        X['supports_rehausses'].matrix_world = Matrix.Translation(a)
        X[rad].matrix_world = Matrix.Translation(anc['ancre_radiateur'])
        X['batterie'].matrix_world = Matrix.Translation(anc['ancre_batterie_deportee' if rehausse else 'ancre_batterie'])
        if manque:
            c = charger(nom + '_capots.glb')
            for k, o in c.items():
                o.hide_render = k != ('capot_bombe', 'capot_decoupe')[manque - 1]
            P['capot'].hide_render = True
            P['capot'] = c[('capot_bombe', 'capot_decoupe')[manque - 1]]
    if capot_ouvert and 'capot' in P:
        tourne(P['capot'], 'X', P['capot'].get('ouverture', 1.0) * capot_ouvert)
        if 'bequille' in P:
            q = P['bequille']
            c = P['capot'].matrix_world.translation
            x, y, z = q['appui_capot']
            q.hide_render = P['capot'].hide_render
            but = c + Matrix.Rotation(P['capot'].get('ouverture', 1.0) * capot_ouvert, 3, 'X') @ (V((x, y, z)) - c)
            o = q.matrix_world.translation
            q.matrix_world = Matrix.Translation(o) @ V(q['repos']).rotation_difference(but - o).to_matrix().to_4x4() @ Matrix.Translation(-o) @ q.matrix_world
    if portes:
        for s in 'GD':
            if 'porte' + s in P:
                e = [P[n] for n in ('garniture_porte_' + s,) if n in P]
                tourne(P['porte' + s], 'Z', P['porte' + s].get('ouverture', 1.1) * portes, e)
                for q, g in (('porte_laterale_' + s, 'garniture_laterale_' + s), ('cellule_porte_' + s, None)):
                    if q in P:
                        tourne(P[q], 'Z', P[q].get('ouverture', 1.1) * portes, [P[g]] if g else [])
    if hayon and 'hayon' in P:
        tourne(P['hayon'], 'X', P['hayon'].get('ouverture', -1.1) * hayon, [o for o in P.values() if o.get('suit') == 'hayon'])
    if roue:
        r = FICHES['roues']['pieces'][roue]['reglages']['rayon']
        r0 = next(x['rayon'] for k, x in f['ancrages'].items() if k.startswith('ancre_roue'))
        rm = next(x['rayon_max'] for k, x in f['ancrages'].items() if k.startswith('ancre_roue'))
        dz = (r - r0) * (1.0 if r <= rm else 1.35)
        roues_ = {o.name for o in W['_copies']}
        for o in bpy.data.objects:
            if o.parent is None and o.name not in roues_ and o.type == 'MESH':
                o.location.z += dz
        for k in anc:
            anc[k] = anc[k] + V((0, 0, dz))
        for o in W['_copies']:
            o.location.z += r - r0
    return P, anc


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    dest, veh, vues = a[0], a[1], a[2:]
    etat, teinte = float(E.get('ETAT', 1)), E.get('TEINTE', '#2f6f7c')
    f = FICHES[veh]
    force = E.get('MOTEUR') is not None  # un moteur étranger se voit aussi du poste de conduite
    if not force:
        E['MOTEUR'] = f.get('moteur_origine', 'quatre11')
    L, H = f['longueur'], f['hauteur']
    for vue in vues:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        o = {'capot_ouvert': 1.0} if vue == 'moteur' else {'portes': 0.9, 'hayon': 0.9, 'capot_ouvert': 1.0} if vue == 'ouvert' else {}
        P, anc = monter(veh, etat, teinte, E.get('ROUE'), E.get('MOTEUR') if force or any(x in vue for x in ('moteur', 'ouvert', 'montage')) else None, galerie='GALERIE' in E, niveau=E.get('NIVEAU', ''), **o)
        studio.habiller(etat, {'peinture': teinte, 'peinture_toit': E.get('TOIT', '#e9e0c9'), 'habitacle': E.get('DEDANS', '#c9bfa2'), 'velours': E.get('SIEGES', '#7c3b26')})
        inter = vue in ('pli', 'ciel', 'fond', 'conduite', 'dedans')
        studio.decor(soleil=3.0, azimut=-130 if not inter else 160, force=0.9 if not inter else 1.6)
        n = os.path.join(dest, f'{veh}-{vue}{E.get("SUITE", "")}.png')
        d = L * 1.62
        ech = int(E.get('ECH', 48))
        if vue == 'avant':
            camera((-d * 0.66, d * 0.80, H * 1.05), (0, L * 0.02, H * 0.44), 27, n, ech=ech)
        elif vue == 'arriere':
            camera((d * 0.66, -d * 0.80, H * 1.12), (0, -L * 0.02, H * 0.44), 27, n, ech=ech)
        elif vue == 'profil':
            camera((-d * 2, 0, H * 0.7), (0, 0, H * 0.48), 15, n, ech=ech)
        elif vue == 'moteur':
            y, z = anc['ancre_moteur'].y, anc['ancre_moteur'].z
            zc = anc['ancre_capot'].z
            studio.lampe((-0.8, y + 1.0, max(z + 1.6, zc + 1.1)), (0, y, z), 35, 1.0)
            camera((-0.95, y + 1.35, max(z + 1.18, zc + 0.80)), (0.02, y - 0.05, max(z + 0.16, zc - 0.38)), 40, n, ech=ech)
        elif vue == 'montage':
            y, z = anc['ancre_moteur'].y, anc['ancre_moteur'].z
            camera((-L * 0.66, y + L * 0.72, H * 1.25), (0, y - L * 0.16, H * 0.56), 30, n, ech=ech)
        elif vue == 'ouvert':
            camera((-d * 0.75, d * 0.62, H * 1.35), (0, 0, H * 0.55), 30, n, ech=ech)
        elif vue == 'conduite':
            q = anc['ancre_oeil']
            camera(q, q + V((0.10, 1.0, {'bus': -0.40, 'camion': -0.36, 'pickup': -0.34}.get(veh, -0.22))), 62, n, 1440, 810, ech=ech, expo=0.4)
        elif vue == 'pli':
            q = anc['ancre_oeil']
            camera(q, q + V((-0.38, 0.80, -0.28)), 50, n, 1440, 810, ech=ech, expo=0.6)
        elif vue == 'ciel':
            q = anc['ancre_oeil']
            camera(q + V((0.18, -0.25, -0.04)), q + V((0.55, 1.0, 0.16)), 80, n, 1440, 810, ech=ech, expo=0.4)
        elif vue == 'fond':
            q = anc['ancre_oeil']
            camera((0, q.y - 0.1, q.z), (0.25, q.y - 2.0, q.z - 0.25), 80, n, 1440, 810, ech=ech, expo=0.4)
        elif vue == 'dedans':
            q = anc['ancre_oeil']
            camera((-q.x * 0.9, q.y + 0.42, q.z + 0.02), (q.x * 0.6, q.y - 0.5, q.z - 0.55), 72, n, ech=ech, expo=0.4)
        elif vue == 'detail':
            camera((-L * 0.42, L * 0.78, H * 0.72), (-0.3, L * 0.42, H * 0.42), 22, n, ech=ech)
