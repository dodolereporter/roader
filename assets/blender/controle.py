"""Contrôle automatique des GLB livrés : noms de nœuds, dimensions, pivots, matériaux, poids.

Usage : python3 assets/blender/controle.py [fichier.glb ...]      (Python seul, sans Blender)
Lit les listes de docs/CONTRATS.md et, pour le mobilier, les tailles de packages/content. Code de sortie 1 en cas d'erreur.
Repère des mesures : celui du jeu (x à droite, y en haut, z devant), soit z = -z_gltf.
"""
import json
import math
import os
import re
import struct
import sys

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
MODELES = os.path.join(RACINE, 'apps', 'client', 'public', 'models')
CONTRATS = open(os.path.join(RACINE, 'docs', 'CONTRATS.md'), encoding='utf-8').read()
CATALOGUE = open(os.path.join(RACINE, 'packages', 'content', 'src', 'index.ts'), encoding='utf-8').read()
FICHIERS = ('vehicules.glb', 'remorques.glb', 'mobilier.glb', 'personnages.glb', 'decor.glb')
MAX_MO = 6.0
MAX_TRIANGLES = {'vehicules.glb': 120_000}

# pièce : (min, max, tolérance) attendus dans le repère du jeu, None = libre
X, Y, Z = 0, 1, 2
PIVOTS = {
    'vehicules.glb': {
        'porteG': (-0.862, 0.5, 0.866), 'porteD': (0.862, 0.5, 0.866), 'garniture_porte_G': (-0.862, 0.5, 0.866), 'garniture_porte_D': (0.862, 0.5, 0.866),
        'volant': (-0.4136, 1.20, 0.62), 'siege_av': (-0.4136, 0.5, 0.17), 'siege_caisse': (-0.4136, 0.5, 0.17),
        'roue': (0, 0, 0), 'roue_rouillee': (0, 0, 0), 'aiguille': (0, 0, 0), 'caisse': (0, 0, 0), 'chassis': (0, 0, 0), 'toit': (0, 0, 0),
    },
    'remorques.glb': {
        'fleche': (0, 0, 1.95), 'feux_remorque': (0, 0, -1.95), 'porte_cellule': (1.05, 0.52, -0.84), 'rampe': (0, 0.60, -1.90),
        'rideau': (0, 0, 0), 'cadre_baie': (0, 0, 0), 'hublot': (0, 0, 0), 'passage_roue': (0, 0, 0), 'canoe': (0, 0, 0),
    },
}
# étendue attendue (largeur x, hauteur y, longueur z), tolérance en mètres
TAILLES = {
    'vehicules.glb': {'roue': ((None, 0.72, 0.72), 0.02), 'roue_rouillee': ((None, 0.72, 0.72), 0.025), 'volant': ((0.41, 0.41, None), 0.02), 'capot': ((1.19, None, 1.00), 0.03)},
    'remorques.glb': {'porte_cellule': ((None, 1.80, 0.72), 0.03), 'rideau': ((None, 1.0, 1.0), 0.03), 'canoe': ((0.80, None, 3.40), 0.05),
                      'plateau_ridelles': ((1.95, None, 3.80), 0.05), 'terrasse_garde_corps': ((None, None, 3.80), 0.03)},
}
CARROSSERIE = ('caisse', 'capot', 'aileG', 'aileD', 'porteG', 'porteD', 'toit', 'face_avant', 'pareChocs', 'pareChocs_arriere')


def developper(jeton):
    """`main_G|D` -> main_G, main_D ; `epave_1|2|3` ; `elargisseur_AVG|AVD|ARG|ARD`."""
    t = jeton.split('|')
    if len(t) == 1:
        return t
    base = t[0][:t[0].rfind('_') + 1]
    return [t[0]] + [base + s for s in t[1:]]


def liste(fichier):
    """Noms attendus, lus dans la section du contrat."""
    # les lignes « Précisions du lot... » commentent la liste : leurs mots entre accents graves ne sont pas des nœuds
    m = re.search(r'### ' + re.escape(fichier) + r'[^\n]*\n(.*?)(?=\nPrécisions|\n###|\n## |\Z)', CONTRATS, re.S)
    noms = []
    for j in re.findall(r'`([^`]+)`', m.group(1) if m else ''):
        if re.fullmatch(r'[A-Za-z_0-9|]+', j):
            noms += developper(j)
    if fichier == 'mobilier.glb':
        # `sherlock` a ses propres fichiers
        noms = ['banquette_pieds'] + [k for k in objets() if k != 'sherlock']
        noms += [k + '_ouvert' for k, v in objets().items() if v[1]]
    if fichier == 'vehicules.glb':
        noms.append('retro_D_glace')      # symétrique, sous-entendu dans le contrat
    return list(dict.fromkeys(noms))


def objets():
    """Clés, tailles et état ouvert de ITEMS."""
    bloc = CATALOGUE[CATALOGUE.index('export const ITEMS'):CATALOGUE.index('} satisfies Record<string, ItemDef>')]
    out = {}
    for m in re.finditer(r'^  (\w+): \{(.*?)(?=^  \w+: \{|\Z)', bloc, re.S | re.M):
        t = re.search(r'size: \[([^\]]+)\]', m.group(2))
        o = re.search(r'open: \{ size: \[([^\]]+)\]', m.group(2))
        f = lambda g: tuple(float(x) for x in g.group(1).split(',')) if g else None
        out[m.group(1)] = (f(t), f(o))
    return out


def materiaux():
    m = re.search(r'Matériaux, reconnus par leur nom :(.*?)\n\n', CONTRATS, re.S)
    ajouts = re.findall(r'^Matériaux ajoutés[^:]*:([^.]*)', CONTRATS, re.M)
    return set(re.findall(r'`([^`]+)`', m.group(1) + ' '.join(ajouts)))


def lire(chemin):
    d = open(chemin, 'rb').read()
    if d[:4] != b'glTF' or struct.unpack('<I', d[8:12])[0] != len(d):
        raise ValueError('ce fichier n’est pas un GLB complet')
    n = struct.unpack('<I', d[12:16])[0]
    return json.loads(d[20:20 + n]), d[20 + n + 8:], len(d)


def controler(fichier):
    err, avis = [], []
    J, B, octets = lire(os.path.join(MODELES, fichier))
    noms, connus = {}, materiaux()
    total = 0
    for i, n in enumerate(J['nodes']):
        nom = n.get('name', '')
        if 'mesh' not in n:
            continue
        if re.search(r'\.\d+$', nom):
            err.append(f'{nom} : suffixe numérique, nom en double')
        for cle, neutre in (('rotation', [0, 0, 0, 1]), ('scale', [1, 1, 1])):
            if cle in n and any(abs(a - b) > 1e-4 for a, b in zip(n[cle], neutre)):
                err.append(f'{nom} : {cle} non appliquée')
        t = n.get('translation', [0, 0, 0])
        mini, maxi, tri = [1e9] * 3, [-1e9] * 3, 0
        for p in J['meshes'][n['mesh']]['primitives']:
            a = J['accessors'][p['attributes']['POSITION']]
            if 'NORMAL' not in p['attributes']:
                err.append(f'{nom} : normales absentes')
            if 'TEXCOORD_0' not in p['attributes']:
                avis.append(f'{nom} : UV absentes')
            tri += J['accessors'][p['indices']]['count'] // 3 if 'indices' in p else a['count'] // 3
            m = J['materials'][p['material']]['name'] if 'material' in p else None
            if m not in connus:
                err.append(f'{nom} : matériau « {m} » hors contrat')
            lo, hi = a['min'], a['max']
            if not all(math.isfinite(v) for v in lo + hi):
                err.append(f'{nom} : coordonnées invalides')
            lo, hi = [lo[0], lo[1], -hi[2]], [hi[0], hi[1], -lo[2]]
            mini, maxi = [min(a, b) for a, b in zip(mini, lo)], [max(a, b) for a, b in zip(maxi, hi)]
        total += tri
        noms[nom] = {'pivot': (t[0], t[1], -t[2]), 'min': mini, 'max': maxi, 'tri': tri}
    # noms
    attendus = liste(fichier)
    manque = [n for n in attendus if n not in noms]
    if not attendus:
        err.append('aucun nom trouvé dans docs/CONTRATS.md')
    if manque:
        err.append('nœuds manquants : ' + ', '.join(manque))
    plus = [n for n in noms if n not in attendus]
    if plus:
        avis.append('nœuds hors liste : ' + ', '.join(plus))
    # pivots et tailles
    for n, p in PIVOTS.get(fichier, {}).items():
        if n in noms and math.dist(noms[n]['pivot'], p) > 0.005:
            err.append(f"{n} : pivot {tuple(round(v, 3) for v in noms[n]['pivot'])} au lieu de {p}")
    for n, (taille, tol) in TAILLES.get(fichier, {}).items():
        if n in noms:
            for k, v in enumerate(taille):
                d = noms[n]['max'][k] - noms[n]['min'][k]
                if v is not None and abs(d - v) > tol:
                    err.append(f"{n} : {'xyz'[k]} mesure {d:.3f} m au lieu de {v:.2f}")
    if fichier == 'vehicules.glb':
        vehicule(noms, err)
    if fichier == 'mobilier.glb':
        for k, (s, o) in objets().items():
            for nom, t in ((k, s), (k + '_ouvert', o)):
                if t and nom in noms:
                    q = noms[nom]
                    d = [q['max'][i] - q['min'][i] for i in range(3)]
                    if any(d[i] > t[i] + 0.012 for i in range(3)) or any(d[i] < t[i] * 0.80 - 0.01 for i in range(3)):
                        err.append(f"{nom} : {' x '.join(f'{v:.3f}' for v in d)} au lieu de {t}")
                    if abs(q['min'][1]) > 0.012 and k not in ('carte', 'affiche', 'tablette'):
                        avis.append(f"{nom} : dessous à {q['min'][1]:.3f} m du pivot")
    mo = octets / 1e6
    if mo > MAX_MO:
        err.append(f'{mo:.2f} Mo, plafond {MAX_MO}')
    if total > MAX_TRIANGLES.get(fichier, 1e9):
        err.append(f'{total} triangles, plafond {MAX_TRIANGLES[fichier]}')
    print(f"{'ÉCHEC ' if err else 'OK    '}{fichier} : {len(noms)} nœuds sur {len(attendus)} attendus, {total} triangles, {mo:.2f} Mo")
    for e in err:
        print('  erreur :', e)
    for a in avis:
        print('  avis   :', a)
    return not err


def vehicule(noms, err):
    """Gabarit hors tout, sièges et champ de vision du conducteur."""
    monde = lambda n, c, k: noms[n][c][k] + noms[n]['pivot'][k]
    p = [n for n in CARROSSERIE if n in noms]
    if len(p) < len(CARROSSERIE):
        return
    g = [max(monde(n, 'max', k) for n in p) - min(monde(n, 'min', k) for n in p) for k in range(3)]
    larg = max(monde(n, 'max', X) for n in ('caisse', 'aileD')) - min(monde(n, 'min', X) for n in ('caisse', 'aileG'))
    haut = monde('toit', 'max', Y)
    for nom, v, cible, tol in (('longueur', g[Z], 4.30, 0.02), ('largeur', larg, 1.76, 0.035), ('hauteur', haut, 2.08, 0.015)):
        if abs(v - cible) > tol:
            err.append(f'carrosserie : {nom} {v:.3f} m au lieu de {cible}')
    # assise à 0,82 m, œil à 1,54 m : rien ne doit approcher à moins de 12 cm
    if abs(monde('siege_av', 'min', Y) - 0.5) > 0.02:
        err.append('siege_av : ne repose pas sur le plancher')
    oeil = (-0.4136, 1.54, 0.17)
    if monde('tableau_de_bord', 'max', Y) > oeil[1] - 0.18:
        err.append('tableau_de_bord : trop haut, la route est masquée')
    if monde('pare_brise', 'max', Y) < oeil[1] + 0.2 or monde('pare_brise', 'min', Y) > oeil[1] - 0.25:
        err.append('pare_brise : ouverture trop petite devant l’œil')
    if monde('volant', 'min', Z) < oeil[2] + 0.2:
        err.append('volant : trop près du conducteur')


if __name__ == '__main__':
    demandes = [os.path.basename(a) for a in sys.argv[1:]] or [f for f in FICHIERS if os.path.exists(os.path.join(MODELES, f))]
    ok = True
    for f in demandes:
        try:
            ok &= controler(f)
        except (OSError, ValueError, KeyError) as e:
            print(f'ÉCHEC {f} : {e!r}')
            ok = False
    absents = [f for f in FICHIERS if not os.path.exists(os.path.join(MODELES, f))]
    if absents:
        print('Pas encore livrés :', ', '.join(absents))
    sys.exit(0 if ok else 1)
