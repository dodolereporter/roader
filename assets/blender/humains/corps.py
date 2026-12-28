"""Construit corps.bin : maillage MakeHuman, squelette réduit, poids, cibles de morphologie et d'expression.
Usage : python3 corps.py dossier_sortie"""
import json, os, sys
import numpy as np
import mh, outils, paquet

OUT = sys.argv[1]
v, vt, F, FT, G = mh.base(); N = len(v); gr = mh.groupes()
corps_f = [i for i in range(len(F)) if G[i] == 'body']
carte, uv, tri = outils.par_uv([F[i] for i in corps_f], [FT[i] for i in corps_f], vt)

# ---------------------------------------------------------------- lissage sous le sous-vêtement intégré
ref = mh.corps_macro(.5)
def zone_sousvetement(p):
    """1 au cœur du sous-vêtement (maillot sans manches et caleçon), 0 ailleurs ; p en décimètres, corps de référence."""
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    s = lambda a, b, t: np.clip((t - a) / (b - a), 0, 1)
    return np.minimum(np.minimum(s(-3.2, -2.6, y), 1 - s(4.6, 5.3, y)), 1 - s(1.7, 2.2, x))
Z = zone_sousvetement(ref) * (np.arange(N) < mh.NCORPS)
vois = [set() for _ in range(N)]
for i in corps_f:
    f = F[i]
    for a, b in zip(f, f[1:] + f[:1]): vois[a].add(b); vois[b].add(a)
K = max(len(s) for s in vois); VI = np.tile(np.arange(N)[:, None], (1, K))
for i, s in enumerate(vois): VI[i, :len(s)] = list(s)
NV = np.maximum([len(s) for s in vois], 1)[:, None]; MS = np.arange(K)[None] < NV
def lisser(a, n=5):
    a = a.copy()
    for _ in range(n):
        m = (a[VI] * MS[:, :, None]).sum(1) / NV
        a += (m - a) * (Z * .8)[:, None]
    return a

base = lisser(v)
def C(*noms):
    r = np.zeros((N, 3))
    for n in noms:
        if n.startswith('fu:'): i, d = mh.lire_cible(f'{mh.SOURCES}/faceunits01/x/targets/faceunits/{n[3:]}.target'); r[i] += d
        else: r += mh.cible(n)
    r[gr['helper-genital']] = 0
    return lisser(r)

cibles, valeurs = [], []
def ajoute(nom, d):
    cibles.append(nom); valeurs.append(d)
M = 'macrodetails/'
for a in ('young', 'old'):
    for g in ('female', 'male'):
        for o in ('african', 'caucasian', 'asian'): ajoute(f'm:{o[:2]}:{g[0]}:{a[0]}', C(f'{M}{o}-{g}-{a}'))
        for m in ('min', 'average', 'max'):
            for w in ('min', 'average', 'max'):
                if m == w == 'average': continue
                ajoute(f'u:{g[0]}:{a[0]}:{m[:2]}:{w[:2]}', C(f'{M}universal-{g}-{a}-{m}muscle-{w}weight'))
for g in ('female', 'male'):
    for h in ('min', 'max'): ajoute(f't:{g[0]}:{h}', C(f'{M}height/{g}-young-averagemuscle-averageweight-{h}height'))
    ajoute(f'p:{g[0]}', C(f'{M}proportions/{g}-young-averagemuscle-averageweight-idealproportions'))

LR = lambda n: (n.replace('*', 'l'), n.replace('*', 'r'))
def paire(nom, plus, moins):
    """Réglage -1..1 : deux cibles, suffixées + et -."""
    if plus: ajoute('r:' + nom + ':+', C(*plus))
    if moins: ajoute('r:' + nom + ':-', C(*moins))
def di(nom, chemin, a='incr', b='decr'):
    f = LR if '*' in chemin else lambda n: (n,)
    paire(nom, f(f'{chemin}-{a}'), f(f'{chemin}-{b}') if b else None)
# --- corps
di('ventre', 'stomach/stomach-pregnant'); di('tonus', 'stomach/stomach-tone'); di('epaules', 'torso/measure-shoulder-dist'); di('carrure', 'torso/torso-vshape')
di('buste', 'torso/measure-bust-circ'); di('torse', 'torso/torso-scale-vert'); di('hanches', 'hip/hip-scale-horiz'); di('fessier', 'buttocks/buttocks-volume')
di('couLarge', 'neck/measure-neck-circ'); di('couLong', 'neck/neck-scale-vert'); di('bras', 'arms/*-upperarm-muscle'); di('avantBras', 'arms/*-lowerarm-muscle')
di('cuisses', 'legs/measure-thigh-circ'); di('mollets', 'legs/measure-calf-circ'); di('mains', 'hands/*-hand-scale'); di('doigts', 'hands/*-hand-fingers-diameter'); di('pieds', 'feet/*-foot-scale')
paire('jambes', ('legs/upperlegs-height-incr', 'legs/lowerlegs-height-incr'), ('legs/upperlegs-height-decr', 'legs/lowerlegs-height-decr'))
# --- visage
for n in ('oval', 'round', 'square', 'triangular'): paire({'oval': 'ovale', 'round': 'rond', 'square': 'carre', 'triangular': 'triangle'}[n], (f'head/head-{n}',), None)
di('teteLarge', 'head/head-scale-horiz'); di('teteHaute', 'head/head-scale-vert'); di('teteProfonde', 'head/head-scale-depth'); di('visageGras', 'head/head-fat'); di('visageAge', 'head/head-age')
di('frontHaut', 'forehead/forehead-scale-vert'); di('frontBombe', 'forehead/forehead-nubian'); di('tempes', 'forehead/forehead-temple')
di('arcadeHaute', 'eyebrows/eyebrows-trans', 'up', 'down'); di('arcadeAngle', 'eyebrows/eyebrows-angle', 'up', 'down'); di('arcadeSaillie', 'eyebrows/eyebrows-trans', 'forward', 'backward')
di('yeuxTaille', 'eyes/*-eye-scale'); di('yeuxEcart', 'eyes/*-eye-trans', 'out', 'in'); di('yeuxHauteur', 'eyes/*-eye-trans', 'up', 'down'); di('yeuxInclinaison', 'eyes/*-eye-corner2', 'up', 'down')
di('yeuxOuverture', 'eyes/*-eye-height2'); di('paupiere', 'eyes/*-eye-eyefold', 'down', 'up'); di('poches', 'eyes/*-eye-bag'); di('epicanthus', 'eyes/*-eye-epicanthus', 'in', 'out'); di('yeuxEnfonces', 'eyes/*-eye-push1', 'in', 'out')
di('nezLong', 'nose/nose-scale-vert'); di('nezLarge', 'nose/nose-scale-horiz'); di('nezSaillant', 'nose/nose-scale-depth'); di('nezBosse', 'nose/nose-hump'); di('nezPointe', 'nose/nose-point', 'up', 'down')
di('nezBout', 'nose/nose-point-width'); di('narines', 'nose/nose-nostrils-width'); di('nezCourbe', 'nose/nose-curve', 'convex', 'concave'); di('nezArete', 'nose/nose-width2'); di('nezVolume', 'nose/nose-volume')
di('pommettes', 'cheek/*-cheek-bones'); di('joues', 'cheek/*-cheek-volume'); di('jouesCreuses', 'cheek/*-cheek-inner', 'decr', 'incr')
di('boucheLarge', 'mouth/mouth-scale-horiz'); di('levreHaut', 'mouth/mouth-upperlip-volume'); di('levreBas', 'mouth/mouth-lowerlip-volume'); di('boucheHauteur', 'mouth/mouth-trans', 'up', 'down')
di('boucheAvancee', 'mouth/mouth-trans', 'forward', 'backward'); di('coinsBouche', 'mouth/mouth-angles', 'up', 'down'); di('arcCupidon', 'mouth/mouth-cupidsbow'); di('sillons', 'mouth/mouth-laugh-lines', 'in', 'out')
di('machoire', 'chin/chin-bones'); di('machoireBasse', 'chin/chin-jaw-drop'); di('mentonLarge', 'chin/chin-width'); di('mentonHaut', 'chin/chin-height'); di('mentonAvance', 'chin/chin-prominent'); di('mentonFossette', 'chin/chin-cleft')
di('prognathe', 'chin/chin-prognathism'); di('doubleMenton', 'neck/neck-double')
di('oreilles', 'ears/*-ear-scale'); di('oreillesDecollees', 'ears/*-ear-wing'); di('lobes', 'ears/*-ear-lobe'); paire('oreillesPointues', LR('ears/*-ear-shape-pointed'), None)
di('asymetrieMachoire', 'asym/asym-jaw-1', 'l', 'r'); di('asymetrieNez', 'asym/asym-nose-1', 'l', 'r'); di('asymetrieBouche', 'asym/asym-mouth-1', 'l', 'r'); di('asymetrieYeux', 'asym/asym-eye-1', 'l', 'r')
nmorph = len(cibles)
# --- expressions (unités faciales CC0 du paquet Faceunits 01) ; mêmes noms que l'usage courant
for n in ('eyeBlinkLeft', 'eyeBlinkRight', 'eyeWideLeft', 'eyeWideRight', 'eyeSquintLeft', 'eyeSquintRight', 'browInnerUp', 'browDownLeft', 'browDownRight', 'browOuterUpLeft', 'browOuterUpRight',
          'cheekPuff', 'cheekSquintLeft', 'cheekSquintRight', 'jawOpen', 'jawLeft', 'jawRight', 'mouthSmileLeft', 'mouthSmileRight', 'mouthFrownLeft', 'mouthFrownRight', 'mouthFunnel', 'mouthPucker', 'mouthStretchLeft', 'mouthStretchRight',
          'mouthRollLower', 'mouthRollUpper', 'mouthUpperUpLeft', 'mouthUpperUpRight', 'mouthLowerDownLeft', 'mouthLowerDownRight', 'mouthPressLeft', 'mouthPressRight', 'noseSneerLeft', 'noseSneerRight', 'mouthLeft', 'mouthRight', 'tongueOut'):
    ajoute('e:' + n, C('fu:' + n))

# compactage creux, pas de 0,03 mm (0.0003 dm)
PAS = 3e-4; idx, val, tab = [], [], []; o = 0
for n, d in zip(cibles, valeurs):
    q = np.round(d / PAS).astype(np.int32); s = np.where(np.abs(q).max(1) > 0)[0]; assert np.abs(q).max() < 32767, n
    tab.append([n, o, len(s)]); o += len(s); idx.append(np.diff(s, prepend=0).astype(np.uint16)); val.append(q[s].astype(np.int16))
print(len(cibles), 'cibles', o, 'deltas')

# ---------------------------------------------------------------- squelette réduit
rig = json.load(open(mh.DATA + '/rigs/standard/rig.default.json')); rig = rig.get('bones', rig)
poids = json.load(open(mh.DATA + '/rigs/standard/weights.default.json'))['weights']
garde = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'head', 'jaw', 'eye.L', 'eye.R']
for s in ('.L', '.R'):
    garde += [b + s for b in ('clavicle', 'shoulder01', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist')]
    for k in range(1, 6): garde += ([f'metacarpal{k-1}{s}'] if k > 1 else []) + [f'finger{k}-{j}{s}' for j in (1, 2, 3)]
    garde += [b + s for b in ('upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot', 'toe2-1')]
def vers(b):
    if b.startswith('toe'): return 'toe2-1' + b[-2:]
    if b.startswith('tongue'): return 'jaw'
    while b not in garde: b = rig[b]['parent']
    return b
def sommets(p):
    if p['strategy'] == 'CUBE': return [int(x) for x in gr[p['cube_name']]]
    return [p['vertex_index']] if p['strategy'] == 'VERTEX' else p['vertex_indices']
os_ = []
for b in garde:
    pa = rig[b]['parent']; pa = vers(pa) if pa else None
    os_.append({'n': b, 'p': garde.index(pa) if pa else -1, 't': sommets(rig[b]['head']), 'q': sommets(rig[b]['tail'])})
W = np.zeros((N, len(garde)), np.float32)
for b, l in poids.items():
    k = garde.index(vers(b))
    for i, w in l: W[i, k] += w
vide = W.sum(1) < 1e-6
print('sans poids', vide.sum(), 'dont corps', vide[:mh.NCORPS].sum())
# les sommets d'aide sans poids prennent ceux du sommet du corps le plus proche
bv = ref[:mh.NCORPS]
for i in np.where(vide)[0]: W[i] = W[np.argmin(((bv - ref[i]) ** 2).sum(1))]
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
jo = np.argsort(-W, 1)[:, :4]; jw = np.take_along_axis(W, jo, 1); jw /= jw.sum(1, keepdims=True); jq = np.round(jw * 255).astype(int); jq[:, 0] += 255 - jq.sum(1)

lods = outils.simplifier(ref[carte] * mh.ECH, uv, tri, [.45, .13], .012)
print('triangles', len(tri), [len(l) for l in lods])
# repère du jeu : x vers la droite du personnage (miroir), ordre des triangles inversé
X = np.array([-1, 1, 1]); inv = lambda t: t[:, [0, 1, 2]].astype(np.uint16)
paquet.ecrire(os.path.join(OUT, 'corps.bin'), {'n': N, 'corps': mh.NCORPS, 'pas': PAS, 'cibles': tab, 'nmorph': nmorph, 'os': os_},
              {'base': (base * X).astype(np.float32), 'ci': np.concatenate(idx), 'cv': np.concatenate(val) * X.astype(np.int16), 'carte': carte.astype(np.uint16), 'uv': uv, 'tri0': inv(tri), 'tri1': inv(lods[0]), 'tri2': inv(lods[1]),
               'jo': jo.astype(np.uint8), 'jw': jq.astype(np.uint8)})
np.savez('/home/dorian/.cache/roader-travail/humains/corps_ref.npz', ref=lisser(ref), W=W, carte=carte, uv=uv, tri=tri, Z=Z, os=np.array(garde))
print(os.path.getsize(os.path.join(OUT, 'corps.bin')) / 1e6, 'Mo')
