"""Greffe des pièces refaites dans un modèle déjà livré : les autres pièces, les ancrages et les pivots y restent identiques à l'octet.

Usage : python3 greffe.py <dossier d'origine> <dossier refait> <dossier de sortie> modèle:pièce,pièce [modèle:pièce...]
"""
import json
import os
import struct
import sys


def lire(f):
    b = open(f, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    return json.loads(b[20:20 + n]), b[20 + n + 8:20 + n + 8 + struct.unpack('<I', b[20 + n:24 + n])[0]]


def poids_video(j):
    """Mémoire vidéo de la géométrie, en octets : attributs et indices tels qu'envoyés."""
    t = {5126: 4, 5125: 4, 5123: 2, 5121: 1, 5122: 2, 5120: 1}
    k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
    return sum(a['count'] * t[a['componentType']] * k[a['type']] for a in j['accessors'])


def greffer(origine, refait, noms, sortie, bouge=()):
    """bouge : pièces dont le pivot change exprès ; les autres doivent garder le leur."""
    J, B = lire(origine)
    K, D = lire(refait)
    mats = {m['name']: i for i, m in enumerate(J['materials'])}
    neufs = {q['name']: q for q in K['nodes']}
    sources = [(v, B) for v in J['bufferViews']]
    for q in J['nodes']:
        if q.get('name') not in noms:
            continue
        r = neufs[q['name']]
        if q['name'] in bouge:
            q['translation'] = r['translation']
            if 'mesh' not in q:            # une ancre : seule sa place change
                continue
        assert {k: v for k, v in q.items() if k != 'mesh'} == {k: v for k, v in r.items() if k != 'mesh'}, 'pivot ou réglage différent : ' + q['name']
        M = json.loads(json.dumps(K['meshes'][r['mesh']]))
        for p in M['primitives']:
            p['material'] = mats[K['materials'][p['material']]['name']]

            def prendre(a):
                A = dict(K['accessors'][a])
                sources.append((dict(K['bufferViews'][A['bufferView']]), D))
                A['bufferView'] = len(sources) - 1
                J['accessors'].append(A)
                return len(J['accessors']) - 1
            p['indices'] = prendre(p['indices'])
            p['attributes'] = {k: prendre(a) for k, a in p['attributes'].items()}
        J['meshes'][q['mesh']] = M
    ecrire(J, sources, sortie)


def ecrire(J, sources, sortie):
    """Écrit le modèle ; sources : pour chaque vue, sa fiche et le tampon où la lire."""
    # ne garde que ce qui sert, dans l'ordre
    acc, vues, tampon, na, nv = {}, {}, bytearray(), [], []

    def garder(a):
        if a not in acc:
            A = dict(J['accessors'][a])
            v = A['bufferView']
            if v not in vues:
                V, S = sources[v]
                V = dict(V)
                assert not V.get('extensions') and not A.get('sparse'), 'tampon compressé non prévu'
                o = V.get('byteOffset', 0)
                while len(tampon) % 4:
                    tampon.append(0)
                V['byteOffset'], V['buffer'] = len(tampon), 0
                tampon.extend(S[o:o + V['byteLength']])
                vues[v] = len(nv)
                nv.append(V)
            A['bufferView'] = vues[v]
            acc[a] = len(na)
            na.append(A)
        return acc[a]
    for m in J['meshes']:
        for p in m['primitives']:
            p['attributes'] = {k: garder(a) for k, a in p['attributes'].items()}
            p['indices'] = garder(p['indices'])
    while len(tampon) % 4:
        tampon.append(0)
    J['accessors'], J['bufferViews'], J['buffers'] = na, nv, [{'byteLength': len(tampon)}]
    t = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode()
    t += b' ' * (-len(t) % 4)
    with open(sortie, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(tampon)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(tampon), b'BIN\0') + tampon)


NETTES = ('creme', 'orange', 'cadran')      # fonds, chiffres, graduations et repères des cadrans
nettes = lambda n: NETTES + ('noir',) if n == 'cadran_vitesse' else NETTES      # le compteur kilométrique a aussi un chiffre noir


def rendre_net(plein, leger, sortie):
    """Rend au modèle allégé les inscriptions exactes du tableau de bord : simplifiées, « 100 » s'y lisait « 00 »."""
    J, B = lire(leger)
    K, D = lire(plein)
    mats = {m['name']: i for i, m in enumerate(J['materials'])}
    entiers = {q['name']: q for q in K['nodes']}
    sources = [(v, B) for v in J['bufferViews']]

    def prendre(a):
        A = dict(K['accessors'][a])
        sources.append((dict(K['bufferViews'][A['bufferView']]), D))
        A['bufferView'] = len(sources) - 1
        J['accessors'].append(A)
        return len(J['accessors']) - 1
    for q in J['nodes']:
        n = q.get('name', '')
        if 'mesh' not in q or not (n.startswith('cadran_') or n == 'tableau_de_bord'):
            continue
        r = entiers[n]
        assert q.get('translation') == r.get('translation') and q.get('rotation') == r.get('rotation'), 'pivot différent : ' + n
        M = J['meshes'][q['mesh']]
        M['primitives'] = [x for x in M['primitives'] if J['materials'][x['material']]['name'] not in nettes(n)]
        for x in K['meshes'][r['mesh']]['primitives']:
            m = K['materials'][x['material']]
            if m['name'] not in nettes(n):
                continue
            if m['name'] not in mats:
                assert 'Texture' not in json.dumps(m), 'matière à image non prévue : ' + m['name']
                mats[m['name']] = len(J['materials'])
                J['materials'].append(m)
            M['primitives'].append({**x, 'material': mats[m['name']], 'indices': prendre(x['indices']), 'attributes': {k: prendre(a) for k, a in x['attributes'].items()}})
    ecrire(J, sources, sortie)


def compter(f):
    """Triangles par pièce, d'après le fichier."""
    J, _ = lire(f)
    return {q['name']: sum(J['accessors'][x['indices']]['count'] // 3 for x in J['meshes'][q['mesh']]['primitives']) for q in J['nodes'] if 'mesh' in q}


if __name__ == '__main__':
    o, r, s = sys.argv[1:4]
    os.makedirs(s, exist_ok=True)
    texte = open(os.path.join(o, 'manifeste.json'), encoding='utf-8').read()
    F, N = json.loads(texte), json.load(open(os.path.join(r, 'manifeste.json'), encoding='utf-8'))
    for x in sys.argv[4:]:
        m, noms = x.split(':')
        bouge = [n[1:] for n in noms.split(',') if n[0] == '!']      # !pièce : son pivot change exprès
        noms = [n.lstrip('!') for n in noms.split(',')]
        for niveau in ('.glb', '.n1.glb', '.n2.glb'):
            J, _ = lire(os.path.join(o, m + niveau))
            greffer(os.path.join(o, m + niveau), os.path.join(r, m + niveau), [n for n in noms if any(q.get('name') == n for q in J['nodes'])], os.path.join(s, m + niveau), bouge)
        for n in noms:
            k = 'ancrages' if n.startswith('ancre_') else 'pieces'
            F['familles'][m][k][n] = N['familles'][m][k][n]
        rendre_net(os.path.join(s, m + '.glb'), os.path.join(s, m + '.n1.glb'), os.path.join(s, m + '.n1.glb'))
        for i, f in enumerate(F['familles'][m]['fichiers']):
            c = compter(os.path.join(s, f['nom']))
            for n, k in c.items():
                F['familles'][m]['pieces'][n]['triangles'][i] = k
            J, _ = lire(os.path.join(s, f['nom']))
            f.update(triangles=sum(c.values()), octets=os.path.getsize(os.path.join(s, f['nom'])), octets_video=poids_video(J))
    indent = 1 if texte.startswith('{\n "') else 2 if texte.startswith('{\n  "') else None
    json.dump(F, open(os.path.join(s, 'manifeste.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=indent, separators=None if indent else (',', ':'))
