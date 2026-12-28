"""Lecture des données MakeHuman / MPFB (CC0) : maillage de base, cibles, squelette, habits (.mhclo).
Uniquement de la lecture de texte et du calcul numpy ; aucun code venant des archives n'est exécuté."""
import gzip, json, os, re, functools
import numpy as np

SOURCES = os.environ.get('HUMAINS_SOURCES', '/home/dorian/.cache/roader-travail/humains/dl')
DATA = os.path.join(SOURCES, 'mpfb/x/mpfb2-master/src/mpfb/data')
SYS = os.path.join(SOURCES, 'makehuman_system_assets/x')
NCORPS = 13380            # sommets du corps ; au-delà, géométrie d'aide
ECH = 0.1                 # décimètres -> mètres


def lire_obj(chemin):
    """Renvoie v, vt, faces [(iv...)], faces uv, groupe de chaque face."""
    v, vt, f, ft, g = [], [], [], [], []
    grp = ''
    with open(chemin, encoding='utf-8', errors='replace') as fh:
        for l in fh:
            t = l.split()
            if not t: continue
            if t[0] == 'v': v.append([float(x) for x in t[1:4]])
            elif t[0] == 'vt': vt.append([float(x) for x in t[1:3]])
            elif t[0] in ('g', 'o'): grp = t[1] if len(t) > 1 else ''
            elif t[0] == 'f':
                c = [p.split('/') for p in t[1:]]
                f.append([int(p[0]) - 1 for p in c]); ft.append([int(p[1]) - 1 if len(p) > 1 and p[1] else -1 for p in c]); g.append(grp)
    return np.array(v, np.float64), np.array(vt, np.float64), f, ft, g


@functools.lru_cache(None)
def base():
    return lire_obj(os.path.join(DATA, '3dobjs/base.obj'))


def lire_cible(chemin):
    """Cible -> (indices, deltas) en décimètres."""
    op = gzip.open if chemin.endswith('.gz') else open
    i, d = [], []
    with op(chemin, 'rt', encoding='utf-8', errors='replace') as fh:
        for l in fh:
            if l.startswith('#') or not l.strip(): continue
            t = l.split(); i.append(int(t[0])); d.append([float(x) for x in t[1:4]])
    return np.array(i, np.int32), np.array(d, np.float64).reshape(-1, 3)


def cible(nom):
    i, d = lire_cible(os.path.join(DATA, 'targets', nom + '.target.gz'))
    r = np.zeros((len(base()[0]), 3)); r[i] = d
    return r


def groupes():
    b = json.load(open(os.path.join(DATA, 'mesh_metadata/basemesh_vertex_groups.json')))
    r = {}
    for k, s in b.items():
        a = []
        for x in s: a += list(range(x[0], x[1] + 1)) if isinstance(x, list) else [x]
        r[k] = np.array(a)
    return r


def lire_mhclo(chemin):
    """Habit MakeHuman : pour chaque sommet, 3 sommets du corps, 3 poids, un décalage ; échelles et sommets cachés."""
    r = {'v': [], 'w': [], 'd': [], 'suppr': [], 'ech': {}, 'meta': {}, 'entete': []}
    mode = ''
    for l in open(chemin, encoding='utf-8', errors='replace'):
        s = l.strip()
        if not s: continue
        if s.startswith('#'): r['entete'].append(s[1:].strip()); continue
        t = s.split()
        if t[0] == 'verts': mode = 'v'; continue
        if t[0] == 'delete_verts': mode = 'x'; continue
        if t[0] in ('x_scale', 'y_scale', 'z_scale'): r['ech'][t[0][0]] = (int(t[1]), int(t[2]), float(t[3])); continue
        if mode == 'v' and re.match(r'^-?\d', t[0]):
            if len(t) == 1: i = int(t[0]); r['v'].append([i, i, i]); r['w'].append([1, 0, 0]); r['d'].append([0, 0, 0])
            else:
                r['v'].append([int(x) for x in t[:3]]); r['w'].append([float(x) for x in t[3:6]]); r['d'].append([float(x) for x in t[6:9]] if len(t) >= 9 else [0, 0, 0])
        elif mode == 'x' and re.match(r'^\d|^-$', t[0]):
            k = 0
            while k < len(t):
                if k + 2 < len(t) and t[k + 1] == '-': r['suppr'] += list(range(int(t[k]), int(t[k + 2]) + 1)); k += 3
                else: r['suppr'].append(int(t[k])); k += 1
        else: r['meta'][t[0]] = ' '.join(t[1:])
    r['v'] = np.array(r['v'], np.int32).reshape(-1, 3); r['w'] = np.array(r['w'], np.float64).reshape(-1, 3); r['d'] = np.array(r['d'], np.float64).reshape(-1, 3)
    return r


def ajuster(m, corps):
    """Position des sommets d'un habit sur un corps donné (décimètres)."""
    e = np.ones(3)
    for a, k in enumerate('xyz'):
        if k in m['ech']: i, j, d = m['ech'][k]; e[a] = abs(corps[i, a] - corps[j, a]) / d
    return (corps[m['v']] * m['w'][:, :, None]).sum(1) + m['d'] * e


MACROS = {}


def corps_macro(genre=0.5, age='young', muscle=0.5, poids=0.5, origine=(0, 1, 0)):
    """Corps adulte de référence (mélange des cibles macro)."""
    v = base()[0].copy()
    def ajoute(n, k):
        nonlocal v
        if k > 1e-6: v = v + k * cible('macrodetails/' + n)
    ages = [(age, 1.0)]
    for g, kg in (('female', 1 - genre), ('male', genre)):
        for a, ka in ages:
            for o, ko in zip(('african', 'caucasian', 'asian'), origine): ajoute(f'{o}-{g}-{a}', kg * ka * ko)
            for m, km in (('minmuscle', max(0, 1 - 2 * muscle)), ('averagemuscle', 1 - abs(2 * muscle - 1)), ('maxmuscle', max(0, 2 * muscle - 1))):
                for w, kw in (('minweight', max(0, 1 - 2 * poids)), ('averageweight', 1 - abs(2 * poids - 1)), ('maxweight', max(0, 2 * poids - 1))):
                    ajoute(f'universal-{g}-{a}-{m}-{w}', kg * ka * km * kw)
    return v
