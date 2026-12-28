"""Socle du catalogue de meubles : matières partagées, formes, niveaux de détail, états et export.

Conventions de mobilier.glb : X à droite, Y devant (face utile), Z en haut, mètres, pivot dessous au centre. UV en mètres, V le long des côtes
du velours, U dans le fil du bois ; les imprimés (`imprime*`) ont leurs UV dans la planche textures/imprimes_c.jpg.
Nœuds exportés pour l'objet `cle` :
  cle                 corps au repos (fermé, replié, éteint)
  cle__partie         partie mobile : le nœud est à sa charnière, extras `axe`, `angle` (degrés) ou `course` (mètres)
  cle_ouvert          forme dépliée complète, seulement quand la matière change de forme (toile, matelas)
  cle__allume         ce qui n'apparaît qu'allumé (flammes)
  *_l1                niveau moyen, un par nœud (25 % des triangles au plus)
  cle_l2, cle_ouvert_l2, cle__allume_l2   niveau lointain : un seul nœud, parties mobiles comprises et au repos, 5 % et 300 triangles au plus,
                      une seule matière `lointain` et ses teintes par sommet (COLOR_0)
"""
import json
import os
import struct
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(ICI)); sys.path.insert(0, ICI)
import outils2
from outils2 import *

DOSSIER = os.path.join(SORTIE, 'catalogue')
FICHES_DIR = os.environ.get('ROADER_FICHES', os.path.expanduser('~/.cache/roader-travail/catalogue/fiches'))
IMP = json.load(open(os.path.join(ICI, 'imprimes.json')))

# ------------------------------------------------------------------ matières
# nom : (couleur, métal, rugosité, texture, côté du carreau en mètres, options)
M = {
    # bois
    'bois': ('#84573a', 0, .55, 'noyer', .9), 'bois_clair': ('#d8ad78', 0, .5, 'chene', 1.1), 'noyer': ('#6b432b', 0, .45, 'noyer', .8), 'vieux_bois': ('#a58562', 0, .85, 'vieux', .9), 'bois_peint': ('#e6dcc4', 0, .55, 'patine', .7),
    # tissus et cuirs
    'velours': ('#b04a20', 0, .92, 'velours', 1.25), 'tissu': ('#e0d2b6', 0, .95, 'lin', .27), 'toile': ('#53634a', 0, .9, 'lin', .20), 'laine': ('#8d8778', 0, .95, 'laine', .27), 'maille': ('#e8dcc4', 0, .97, 'maille', .13), 'jute': ('#b0915f', 0, .95, 'jute', .24),
    'cuir': ('#7c4a2a', 0, .55, 'cuir', .4), 'cuir_blanc': ('#efe8d6', 0, .5, 'cuir', .4), 'skai': ('#a63a2a', 0, .42, 'cuir', .4), 'fleuri': ('#b9793a', 0, .85, 'fleuri', .32), 'carreaux': ('#b8463a', 0, .9, 'carreaux', .16), 'tweed': ('#a08a62', 0, .95, 'carreaux', .07), 'eponge': ('#dfe5e0', 0, .97, 'eponge', .3), 'ras': ('#2f5d50', 0, .9, 'ras', .28), 'rideau': ('#cf9a35', 0, .92, 'lin', .27),
    'rotin': ('#c79a5c', 0, .75, 'tresse', .10), 'paille': ('#d9bd7c', 0, .85, 'tresse', .16), 'peluche': ('#b5302a', 0, .97, 'eponge', .12), 'flocage': ('#8a5a34', 0, .98, 'ras', .06), 'flocage_noir': ('#4a2f1e', 0, .98, 'ras', .06), 'peau_tambour': ('#e9e0cb', 0, .5), 'foin': ('#d2b26a', 0, .95, 'vieux', .22), 'ble': ('#c99a4c', 0, .85, 'ciment', .12), 'oeuf': ('#eadbc2', 0, .5), 'oeuf_roux': ('#c98f68', 0, .5), 'ail': ('#efe8dc', 0, .5, 'lin', .4), 'laine_blanche': ('#e9e4d6', 0, .97, 'eponge', .2), 'fleuri_rouge': ('#7a2a26', 0, .8, 'fleuri', .3), 'peau': ('#cf9471', 0, .6, 'grain', .2), 'creme_tissu': ('#ece3cf', 0, .95, 'lin', .27), 'velours_vert': ('#24584c', 0, .92, 'lin', .27), 'orange_tissu': ('#c4532a', 0, .92, 'lin', .27), 'corde': ('#b99a68', 0, .95, 'jute', .10),
    # métaux : un peu ternis, sinon ils virent au noir devant une forêt sombre
    'chrome': ('#d8dadb', .9, .14), 'acier': ('#8b8f92', .55, .44, 'patine', .6), 'inox': ('#c6c8c8', .8, .26, 'patine', .8), 'alu': ('#c3c6c8', .7, .32, 'patine', .7), 'laiton': ('#d0aa62', .8, .27, 'patine', .35), 'cuivre': ('#c5744a', .8, .27, 'patine', .35), 'fonte': ('#33312f', .5, .62, 'grain', .3), 'rouille': ('#a4562c', 0, .95, 'rouille', .9),
    # peintures : une teinte par nom, même texture d'usure
    'vert': ('#1f5a4c', 0, .45, 'peinture', .9), 'creme': ('#e9ddc2', 0, .5, 'peinture', .9), 'orange': ('#d9552b', 0, .5, 'peinture', .9), 'ocre': ('#dc9d2a', 0, .5, 'peinture', .9), 'rouge': ('#a8322a', 0, .42, 'peinture', .9), 'bleu': ('#2f6079', 0, .48, 'peinture', .9), 'blanc': ('#ecebe4', 0, .4, 'peinture', .9), 'rose': ('#e58fa0', 0, .45, 'peinture', .9), 'olive': ('#5d6142', 0, .6, 'peinture', .9), 'noir': ('#1b1c1e', 0, .55, 'patine', .6), 'peinture': ('#1f5a4c', 0, .4, 'peinture', .9),
    # vinyle et plastique souple : ni éclats ni rouille
    'vinyl_rouge': ('#b8342a', 0, .3, 'patine', .6), 'vinyl_blanc': ('#eeece4', 0, .3, 'patine', .6), 'vinyl_ocre': ('#e3a92c', 0, .3, 'patine', .6), 'vinyl_orange': ('#dd5a2c', 0, .3, 'patine', .6), 'vinyl_bleu': ('#2f6a8c', 0, .3, 'patine', .6), 'vinyl_vert': ('#2f6b52', 0, .3, 'patine', .6), 'vinyl_rose': ('#e58fa0', 0, .3, 'patine', .6),
    # sièges d'origine des véhicules : teintes de leurs propres modèles
    'plastique_rouge': ('#c23b3b', 0, .5, 'grain', .25), 'toile_olive': ('#5d6142', 0, .95, 'lin', .27),
    'email': ('#efe9da', 0, .16), 'plastique': ('#34373a', 0, .55, 'grain', .25), 'caoutchouc': ('#1b1c1d', 0, .88, 'grain', .2), 'mousse': ('#d8b45a', 0, .95, 'grain', .2),
    # divers
    'verre': ('#dcecec', 0, .05, None, 1, {'alpha': .18}), 'verre_teinte': ('#5d8a5a', 0, .06, None, 1, {'alpha': .45}), 'verre_fume': ('#3b403e', 0, .06, None, 1, {'alpha': .55}), 'miroir': ('#e8eded', 1, .03), 'optique': ('#f6f0dc', 0, .12, None, 1, {'emit': .25}), 'eau': ('#5d8482', 0, .05),
    'papier': ('#efe4c8', 0, .9), 'carton': ('#a98255', 0, .95), 'cadran': ('#1a1c1e', 0, .35), 'ceramique': ('#e7e0cf', 0, .25, 'patine', .5), 'terre_cuite': ('#c97049', 0, .85, 'ciment', .5), 'terre': ('#4a3527', 0, 1, 'grain', .12), 'ecorce': ('#7a7061', 0, 1, 'vieux', .45), 'mousse_verte': ('#5f6d33', 0, 1, 'grain', .10), 'pierre': ('#c2b69e', 0, .92, 'pierre', .9), 'liege': ('#b58a58', 0, .95, 'grain', .10), 'cire': ('#efe2c0', 0, .4), 'savon': ('#d9c58c', 0, .5),
    'feuille': ('#42713a', 0, .5, 'grain', .10, {'deux': True}), 'feuille_claire': ('#7fa055', 0, .55, 'grain', .10, {'deux': True}), 'fleur': ('#8a66a8', 0, .7, None, 1, {'deux': True}), 'fleur_blanche': ('#efe8d2', 0, .75, None, 1, {'deux': True}), 'fleur_jaune': ('#e2b03a', 0, .75, None, 1, {'deux': True}),
    'neige': ('#f2f6f8', 0, .8, 'grain', .5), 'os': ('#e2d6b8', 0, .55, 'grain', .2),
    'pain': ('#c08a4e', 0, .8, 'grain', .10), 'fruit': ('#cc5a28', 0, .45, 'grain', .05),
    # lumières : émissif seulement quand l'objet est allumé
    'lampe_orange': ('#ff8a1e', 0, .4, None, 1, {'emit': 1.7}), 'lampe': ('#ffc777', 0, .4, None, 1, {'emit': 2.2}), 'tube_froid': ('#e4eeff', 0, .35, None, 1, {'emit': 2.2}), 'flamme': ('#ff9a2a', 0, .5, None, 1, {'emit': 1.4, 'deux': True}), 'flamme_coeur': ('#ffd070', 0, .5, None, 1, {'emit': 1.8, 'deux': True}), 'flamme_pointe': ('#d94a12', 0, .5, None, 1, {'emit': 1.0, 'deux': True}), 'abat_jour': ('#e0a060', 0, .95, None, 1, {'emit': .8}), 'braise': ('#ff5a1e', 0, .9, 'grain', .06, {'emit': 2.0}), 'ecran': ('#ffffff', 0, .2, 'imprimes', 0, {'emit': .9}), 'braise_froide': ('#3a322c', 0, .95, 'grain', .06), 'cellule': ('#14233f', .4, .18), 'neon': ('#ff6a4a', 0, .3, None, 1, {'emit': 3.}), 'gaz': ('#5a8cff', 0, .5, None, 1, {'emit': 4, 'deux': True}), 'feu_rouge': ('#b3211b', 0, .25), 'feu_orange': ('#e8821e', 0, .25),
    # verres colorés et cristaux ; `_lueur` : le même verre, éclairé par derrière
    'vitrail_rouge': ('#a8231c', 0, .16, None, 1, {'emit': .10}), 'vitrail_ambre': ('#d9952c', 0, .16, None, 1, {'emit': .10}), 'vitrail_vert': ('#38764a', 0, .16, None, 1, {'emit': .10}), 'vitrail_bleu': ('#2a5c92', 0, .16, None, 1, {'emit': .10}),
    'vitrail_rouge_lueur': ('#d63a24', 0, .3, None, 1, {'emit': 1.3}), 'vitrail_ambre_lueur': ('#ffb84a', 0, .3, None, 1, {'emit': 1.5}), 'vitrail_vert_lueur': ('#5fa866', 0, .3, None, 1, {'emit': 1.2}), 'vitrail_bleu_lueur': ('#4a86c8', 0, .3, None, 1, {'emit': 1.2}),
    'cristal': ('#6f4a9c', 0, .12), 'cristal_sombre': ('#3a2560', 0, .24), 'agate': ('#77828c', 0, .3), 'agate_pale': ('#d9d3c6', 0, .3), 'verre_prisme': ('#cfe6dc', 0, .05, None, 1, {'alpha': .30}), 'cristal_clair': ('#d3cce4', 0, .14), 'givre': ('#dbe8ee', 0, .38, None, 1, {'emit': .06}),
    # niveau lointain : une seule matière, teintes dans COLOR_0
    'lointain': ('#ffffff', 0, .75),
    # imprimés : UV dans la planche commune
    'imprime': ('#ffffff', 0, .85, 'imprimes', 0), 'imprime_tissu': ('#ffffff', 0, .97, 'imprimes', 0), 'imprime_email': ('#ffffff', 0, .3, 'imprimes', 0),
}
BOIS = {'bois', 'bois_clair', 'noyer', 'vieux_bois'}
for _n, _d in M.items():
    _o = _d[5] if len(_d) > 5 else {}; outils2.MATS[_n] = (_d[0], _d[1], _d[2], {k: v for k, v in _o.items() if k != 'tex'})


def matiere_gltf(nom, tex):
    """Description glTF complète d'une matière ; `tex(nom)` rend l'indice de la texture."""
    coul, metal, rug, *r = M[nom]; t = r[0] if r else None; cote = r[1] if len(r) > 1 else 1; o = r[2] if len(r) > 2 else {}; c = lin(coul)
    m = {'name': nom, 'pbrMetallicRoughness': {'baseColorFactor': [round(v, 4) for v in c[:3]] + [o.get('alpha', 1)], 'metallicFactor': metal, 'roughnessFactor': rug}}; P = m['pbrMetallicRoughness']
    if o.get('deux'): m['doubleSided'] = True
    if 'alpha' in o: m['alphaMode'] = 'BLEND'
    if t == 'imprimes': P['baseColorTexture'] = {'index': tex('imprimes_c')}
    elif t:
        def i(s): return {'index': tex(t + s), 'extensions': {'KHR_texture_transform': {'scale': [round(1 / cote, 4)] * 2}}}
        if t != 'grain' or metal < 1: P['baseColorTexture'] = i('_c')
        m['normalTexture'] = dict(i('_n'), **({'scale': 1.8} if t == 'velours' else {})); P['metallicRoughnessTexture'] = i('_r'); P['roughnessFactor'] = min(1, round(rug * 1.35, 3)) if t in ('patine', 'grain') else rug
        if t not in ('patine', 'grain'): P['roughnessFactor'] = min(1, round(rug * 1.2, 3)); P['metallicFactor'] = 0
    if 'emit' in o:
        m['emissiveFactor'] = [round(v, 4) for v in c[:3]]; m['extensions'] = {'KHR_materials_emissive_strength': {'emissiveStrength': o['emit']}}
        if t == 'imprimes': m['emissiveTexture'] = {'index': tex('imprimes_c')}
    return m


# ------------------------------------------------------------------ petites formes
def courbe(pts, n=6, ferme=False):
    """Courbe lisse passant par les points (Catmull-Rom)."""
    P = [Vector(p) for p in pts]; k = len(P); out = []; g = (lambda i: P[i % k]) if ferme else (lambda i: P[0] * 2 - P[1] if i < 0 else P[-1] * 2 - P[-2] if i >= k else P[i])
    for i in range(k if ferme else k - 1):
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for j in range(n): t = j / n; out.append(b * 1 + (c - a) * (t / 2) + (a * 2 - b * 5 + c * 4 - d) * (t * t / 2) + (b * 3 - a - c * 3 + d) * (t ** 3 / 2))
    if not ferme: out.append(P[-1])
    return out


def cercle(r, c=(0, 0, 0), n=20, plan='xy', r2=None): return [tuple(a + b for a, b in zip(c, q)) for q in [{'xy': (r * cos(t), (r2 or r) * sin(t), 0), 'xz': (r * cos(t), 0, (r2 or r) * sin(t)), 'yz': (0, r * cos(t), (r2 or r) * sin(t))}[plan] for t in (2 * pi * i / n for i in range(n))]]


def anneau(w, d, r, z, c=(0, 0), n=5): return [(x + c[0], y + c[1], z) for x, y in arrondi(w, d, r, n)]


XZ = Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # plan (x, y) d'une plaque -> façade vue de +Y, épaisseur vers +Y
YZ = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))   # plan (x, y) -> (Y, Z), épaisseur vers +X


def ret(n):
    """Imprimé tourné d'un demi-tour : sur un objet posé à plat, le haut de l'image va vers l'arrière et se lit depuis la face utile (+Y)."""
    u0, v0, u1, v1 = IMP[n]; return (u1, v1, u0, v0)


class Objet(Piece):
    """Piece enrichie : formes de mobilier, imprimés, et tissu."""

    def __init__(self, nom, teinte=None, **extras):
        super().__init__(nom, teinte, **extras); self.rnd = random.Random(sum(map(ord, nom)))

    # -- surfaces imprimées
    def nappe(self, f, nu, nv, m, rect=None, ep=0, dos=None):
        """Nappe f(u, v) ; `rect` : nom d'un imprimé (UV dans la planche), sinon UV en mètres selon l'abscisse curviligne."""
        P = [[Vector(f(i / nu, j / nv)) for i in range(nu + 1)] for j in range(nv + 1)]
        if rect: u0, v0, u1, v1 = IMP[rect] if isinstance(rect, str) else rect; uv = lambda i, j: (u0 + (u1 - u0) * i / nu, v0 + (v1 - v0) * j / nv)
        else:
            jm, im = nv // 2, nu // 2; su = [0]; sv = [0]
            for i in range(nu): su.append(su[-1] + (P[jm][i + 1] - P[jm][i]).length)
            for j in range(nv): sv.append(sv[-1] + (P[j + 1][im] - P[j][im]).length)
            uv = lambda i, j: (su[i], sv[j])
        ix = lambda i, j: j * (nu + 1) + i; V = [p for l in P for p in l]; F, U, ms = [], [], []
        for j in range(nv):
            for i in range(nu): F.append([ix(i, j), ix(i + 1, j), ix(i + 1, j + 1), ix(i, j + 1)]); U.append([uv(i, j), uv(i + 1, j), uv(i + 1, j + 1), uv(i, j + 1)]); ms.append(m((i + .5) / nu, (j + .5) / nv) if callable(m) else m)
        if ep:
            N = [Vector() for _ in V]
            for q in F:
                n = (V[q[2]] - V[q[0]]).cross(V[q[3]] - V[q[1]]); n = n.normalized() if n.length > 0 else n
                for k in q: N[k] += n
            o = len(V); V += [p - n.normalized() * ep if n.length > 0 else p for p, n in zip(V, N)]; d = dos or (ms[0] if not str(ms[0]).startswith('imprime') else 'papier')
            F2 = [[k + o for k in q[::-1]] for q in F]; F += F2; U += [q[::-1] for q in U[:]]; ms += [d if dos or str(x).startswith('imprime') else x for x in ms]
            b = [ix(i, 0) for i in range(nu)] + [ix(nu, j) for j in range(nv)] + [ix(i, nv) for i in range(nu, 0, -1)] + [ix(0, j) for j in range(nv, 0, -1)]
            for i in range(len(b)): a, c = b[i], b[(i + 1) % len(b)]; F.append([a, a + o, c + o, c]); U.append([(0, 0), (0, ep), (.01, ep), (.01, 0)]); ms.append(d)
        self.brut(V, F, ms, U)

    def image(self, w, h, c, rect, m='imprime', ep=0): self.nappe(lambda u, v: (c[0] + w * (.5 - u), c[1], c[2] + h * (v - .5)), 1, 1, m, rect, ep)
    def image_sol(self, w, d, c, rect, m='imprime', ep=0): self.nappe(lambda u, v: (c[0] + w * (u - .5), c[1] + d * (v - .5), c[2]), 1, 1, m, rect, ep)

    def disque(self, r, c, rect, m='imprime', seg=32, axe='Y'):
        u0, v0, u1, v1 = IMP[rect]; f = lambda a: (c[0] - r * cos(a), c[1], c[2] + r * sin(a)) if axe == 'Y' else (c[0] + r * cos(a), c[1] + r * sin(a), c[2])
        self.brut([f(2 * pi * i / seg) for i in range(seg)], [list(range(seg)) if axe != 'Y' else list(range(seg))], m, [[(u0 + (u1 - u0) * (.5 + .5 * cos(2 * pi * i / seg)), v0 + (v1 - v0) * (.5 + .5 * sin(2 * pi * i / seg))) for i in range(seg)]])

    # -- volumes
    def lisse(self, pts, r, m='acier', seg=8, n=5, ferme=False):
        """Tube courbe lissé."""
        self.tube(courbe(pts, n, ferme), r, m, seg, ferme)

    def dalle(self, w, d, ep, c, m='bois_clair', r=.03, b=.003, n=5, fil=0, tranche=None):
        """Plateau à coins ronds, dessous en c."""
        with self.en(T(*c)): self.plaque(arrondi(w, d, r, n), ep, m, b, 2, fil, tranche)

    def facade(self, w, h, ep, c, m='bois_clair', r=.012, b=.003, fil=0, n=4):
        """Panneau vertical à coins ronds, centré en c, face avant vers +Y."""
        with self.en(T(c[0], c[1] - ep / 2, c[2]), XZ): self.plaque(arrondi(w, h, r, n), ep, m, b, 2, 1 if fil == 2 else 0)

    def flanc(self, poly, ep, x, m='bois_clair', b=.003, fil=1):
        """Contour (y, z) extrudé vers +X à partir de x."""
        with self.en(T(x, 0, 0), YZ): self.plaque(poly, ep, m, b, 1, fil)

    def vis(self, pts, m='laiton', r=.005, axe='Y', ep=.003):
        for c in pts: self.cyl(r, ep, c, m, 8, axe, b=ep * .3)

    def poignee(self, c, l=.12, m='laiton', r=.0055, sail=.028, axe='X'):
        """Poignée en étrier, à la façon de la cuisine de référence."""
        with self.en(T(*c), Matrix() if axe == 'X' else R('Y', 90)):
            self.lisse([(-l / 2, 0, 0), (-l / 2 + .002, sail * .6, 0), (-l / 2 + .016, sail, 0), (0, sail * 1.04, 0), (l / 2 - .016, sail, 0), (l / 2 - .002, sail * .6, 0), (l / 2, 0, 0)], r, m, 8, 3)
            for k in (-1, 1): self.cyl(r * 2.1, .004, (k * l / 2, .002, 0), m, 12, 'Y', b=.001)

    def bouton(self, c, r=.014, m='laiton', axe='Y', l=.02):
        with self.en(T(*c), {'Y': R('X', -90), 'X': R('Y', 90), 'Z': Matrix()}[axe]): self.tour([(0, 0), (r * .45, 0), (r * .45, l * .5), (r, l * .65), (r, l * .9), (r * .8, l), (0, l)], m, 14)

    def tourne(self, c, r, prof, m, seg=24):
        with self.en(T(*c)): self.tour([(a * r, b) for a, b in prof], m, seg)

    def oreiller(self, w, d, h, c=(0, 0, 0), m='tissu', n=14, rect=None, dos=None, passepoil=None, plis=1., rot=None):
        """Coussin gonflé : coins pincés, bords creusés, plis rayonnants. Dessus vers +Z ; `rect` imprime le dessus."""
        r = self.rnd; ph = [r.random() * 6 for _ in range(4)]
        def pt(u, v, s):
            x, y = 2 * u - 1, 2 * v - 1; X, Y = sin(x * pi / 2) * .3 + x * .7, sin(y * pi / 2) * .3 + y * .7
            g = max(0, (1 - abs(X) ** 2.6) * (1 - abs(Y) ** 2.6)) ** .55; bx, by = 1 - .075 * (1 - Y * Y) * abs(X) ** 3, 1 - .075 * (1 - X * X) * abs(Y) ** 3
            coin = abs(X * Y); pli = plis * .045 * h * sin(10 * math.atan2(Y, X) + ph[0]) * min(1, g * 1.6) * (abs(X) ** 2 + abs(Y) ** 2) + plis * .03 * h * sin(X * 5 + ph[1]) * sin(Y * 4 + ph[2]) * g
            return (X * w / 2 * bx, Y * d / 2 * by, s * (h / 2 * g + pli * (g > .05)) + .04 * h * coin)
        with self.en(T(*c), rot or Matrix()):
            self.nappe(lambda u, v: pt(u, v, 1), n, n, m, rect); self.nappe(lambda u, v: pt(1 - u, v, -1), max(6, n // 2 * 2), max(6, n // 2 * 2), dos or (m if not str(m).startswith('imprime') else 'tissu'))
            if passepoil:
                k = [(i / 8, 0) for i in range(8)] + [(1, i / 8) for i in range(8)] + [(1 - i / 8, 1) for i in range(8)] + [(0, 1 - i / 8) for i in range(8)]
                self.tube([pt(a, b, 0) for a, b in k], .0035, passepoil, 5, ferme=True)

    def matelas(self, w, d, h, c, m='velours', r=.04, bombe=.02, passepoil=True, n=(8, 6), capiton=None):
        """Coussin d'assise épais, passepoil dessus et dessous."""
        self.coussin((w, d, h), c, m, r, bombe, n, m if passepoil is True else passepoil or None)

    def drape(self, f, nu, nv, m, ep=.006, **k): self.nappe(f, nu, nv, m, None, ep, **k)

    def couture(self, pts, m='creme', r=.0013, pas=.014):
        P = [Vector(q) for q in pts]
        for a, b in zip(P, P[1:]):
            k = max(1, round((b - a).length / pas))
            for i in range(k): self.tube([a.lerp(b, (i + .22) / k), a.lerp(b, (i + .78) / k)], r, m, 3, bouts=False)

    def feuille(self, base, dirv, L, W, m='feuille', forme='coeur', courbe_=.35, haut=(0, 0, 1), nu=4, nv=6, creux=.18):
        """Limbe galbé avec nervure en creux. forme : coeur, ovale, lance, rond, fente."""
        d = Vector(dirv).normalized(); h = Vector(haut); s = d.cross(h); s = s.normalized() if s.length > 1e-4 else Vector((1, 0, 0)); n = s.cross(d).normalized(); b = Vector(base)
        prof = {'coeur': lambda v: (max(0, 1 - ((v - .28) / .72) ** 2) ** .75 if v > .28 else (1 - ((.28 - v) / .34) ** 2) ** .5), 'ovale': lambda v: max(0, sin(pi * (v * .94 + .03))) ** .75, 'lance': lambda v: max(0, sin(pi * v ** .7)) ** 1.1, 'rond': lambda v: max(0, 1 - (2 * v - 1) ** 2) ** .5, 'fente': lambda v: max(0, sin(pi * v ** .75)) ** .7 * (1 - .28 * (abs(sin(v * 17)) < .35))}[forme]
        def f(u, v):
            x = 2 * u - 1; w = W / 2 * prof(v); recul = -.16 * L * abs(x) ** 1.5 * (forme == 'coeur') * (v < .3) * (1 - v / .3)
            return b + d * (v * L + recul) * (1 - .12 * v * courbe_) + s * (x * w) + n * (creux * abs(x) ** 1.4 * w - courbe_ * L * v * v * .5)
        self.nappe(f, nu, nv, m)

    def cube_us(self, dim, c, m, b=.004): self.boite(dim, c, m, b, 2)

    def loft(self, anneaux, m, bas=False, haut=False, large=False):
        """Peau tendue entre des anneaux de même nombre de points, décrits en sens direct vus de dessus, de l'extérieur bas vers l'intérieur. `large` : texture calée sur l'anneau le plus grand, pour un volume qui part d'un cœur étroit."""
        n = len(anneaux[0]); V = [Vector(p) for a in anneaux for p in a]; F, U, ms = [], [], []; L = [0]
        ref = max(anneaux, key=lambda a: sum((Vector(a[(k + 1) % n]) - Vector(a[k])).length for k in range(n))) if large else anneaux[0]
        for k in range(n): L.append(L[-1] + (Vector(ref[(k + 1) % n]) - Vector(ref[k])).length)
        h = 0
        for i in range(len(anneaux) - 1):
            d = (Vector(anneaux[i + 1][0]) - Vector(anneaux[i][0])).length
            for k in range(n): q = (k + 1) % n; F.append([i * n + k, i * n + q, (i + 1) * n + q, (i + 1) * n + k]); U.append([(L[k], h), (L[k + 1], h), (L[k + 1], h + d), (L[k], h + d)]); ms.append(m if isinstance(m, str) else m[i])
            h += d
        a = (len(anneaux) - 1) * n
        if bas: F.append(list(range(n))[::-1]); U.append([(V[k].x, V[k].y) for k in range(n)][::-1]); ms.append(m if isinstance(m, str) else m[0])
        if haut: F.append([a + k for k in range(n)]); U.append([(V[a + k].x, V[a + k].y) for k in range(n)]); ms.append(m if isinstance(m, str) else m[-1])
        self.brut(V, F, ms, U)

    def ressort(self, r, h, tours, ep, c, m='acier', n=12): self.tube([(c[0] + r * cos(2 * pi * i / n), c[1] + r * sin(2 * pi * i / n), c[2] + h * i / (n * tours)) for i in range(int(n * tours) + 1)], ep, m, 5)

    def chaine(self, a, b, m='acier', l=.018, r=.0022, fleche=0):
        a, b = Vector(a), Vector(b); n = max(2, int((b - a).length / (l * .72)))
        for i in range(n):
            t = (i + .5) / n; p = a.lerp(b, t) - Vector((0, 0, fleche * 4 * t * (1 - t))); q = (b - a + Vector((0, 0, -fleche * 4 * (1 - 2 * t)))).to_track_quat('X', 'Z').to_matrix().to_4x4()
            with self.en(T(*p), q, R('X', 90 * (i % 2))): self.tube([(l * .5 * cos(w) * (1), l * .3 * sin(w), 0) for w in (2 * pi * j / 8 for j in range(8))], r, m, 4, ferme=True)

    # -- sortie
    def objet(self, pos=(0, 0, 0)):
        me = bpy.data.meshes.new(self.nom); me.from_pydata([tuple(v) for v in self.v], [], self.f)
        for n in self.mats: me.materials.append(mat(n))
        me.polygons.foreach_set('material_index', self.mi); uv = me.uv_layers.new(name='UVMap'); bois = {i for i, n in enumerate(self.mats) if n in BOIS}
        uv.data.foreach_set('uv', [c for f, i in zip(self.uv, self.mi) for p in f for c in (p[::-1] if i in bois else p)])
        me.validate(); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(48)); ob = bpy.data.objects.new(self.nom, me); ob.location = pos; bpy.context.scene.collection.objects.link(ob)
        if self.teinte: ob['teinte'] = self.teinte
        for k, v in self.extras.items(): ob[k] = v
        return ob


# ------------------------------------------------------------------ fiches et états
class Fiche:
    """Un objet du catalogue : corps, parties mobiles, états et fiche de jeu."""

    def __init__(self, cle, label, taille, masse, valeur, style='route', rarete='commun', biomes=(), teinte=None, variantes=None, **f):
        self.cle, self.taille = cle, taille; self.corps = Objet(cle, teinte); self.mobiles, self.formes, self.lum, self.contenus, self.loin = [], [], None, [], None; self.accroche = None; self.prises = None  # (gauche, droite) sur des poignées ; sinon mesurées
        self.f = dict(label=label, size=list(taille), mass=masse, value=valeur, style=style, rarete=rarete, biomes=list(biomes), teinte=teinte, variantes=variantes, **f)

    def mobile(self, nom, pivot, axe, angle=None, course=None, parent=None):
        """Partie mobile, dessinée dans le repère de l'objet fermé. axe : 'X', 'Y', 'Z' (Blender). angle en degrés, ou course en mètres ; parent : partie coulissante qui l'entraîne."""
        p = Objet(f'{self.cle}__{nom}', self.corps.teinte, **({'parent': f'{self.cle}__{parent}'} if parent else {})); self.mobiles.append((p, pivot, axe, angle, course)); return p

    def monte(self, poste, point=None, rayon=None):
        """Pièce d'habitacle : poste où le véhicule la monte, et point d'accroche dans le repère du dessin (dessous, au milieu, par défaut)."""
        self.accroche = Vector(point) if point else None; self.f['monte'] = poste
        if rayon: self.f['rayon'] = rayon

    def ouvert(self, taille):
        p = Objet(self.cle + '_ouvert', self.corps.teinte); self.formes.append((p, taille)); return p

    def contenu(self, nom, parent=None):
        """Garniture d'un rangement, dans un nœud à part que le jeu laisse caché : le vrai contenu vient de l'inventaire. parent : partie mobile qui l'emporte."""
        p = Objet(f'{self.cle}__contenu_{nom}'); self.contenus.append((p, parent)); return p

    def inverse(self):
        """Échange repos et ouvert : l'objet est dessiné déplié, mais il est rangé au repos."""
        if self.formes: q, t = self.formes[0]; self.corps.nom, q.nom = q.nom, self.corps.nom; self.formes[0] = (self.corps, self.taille); self.corps, self.taille = q, t
        for i, (q, piv, axe, ang, cou) in enumerate(self.mobiles):
            K = T(*piv) @ R(axe, ang) @ T(*[-v for v in piv]) if ang is not None else T(0, cou, 0); q.v = [K @ Vector(v) for v in q.v]; self.mobiles[i] = (q, piv, axe, -ang if ang is not None else None, -cou if cou is not None else None)

    def allume(self): self.lum = Objet(self.cle + '__allume'); return self.lum

    def lointain(self):
        """Niveau lointain dessiné à la main, quand la réduction automatique perd la silhouette ou les couleurs."""
        self.loin = Objet(self.cle + '_l2'); return self.loin


OUT = []


def fiche(*a, **k):
    """Décorateur : @fiche('cle', 'Nom', (x, haut, prof), masse, valeur, ...) def _(p, o): ... ; p est le corps, o la fiche."""
    def deco(fn):
        o = Fiche(*a, **k); fn(o.corps, o); o.f.pop('inverse', 0) and o.inverse(); OUT.append(o); return fn
    return deco


def _calage(o):
    """Cale corps et parties fermées sur les cotes de la fiche, d'un seul mouvement."""
    pieces = [o.corps] + [m[0] for m in o.mobiles]; A = [q.bornes() for q in pieces]; a, b = np.min([x[0] for x in A], 0), np.max([x[1] for x in A], 0)
    x, h, d = o.taille; dim = [x, d, h]; k = [dim[i] / (b[i] - a[i]) for i in range(3)]
    for i in range(3):
        if abs(k[i] - 1) > .03:  # la forme prime : la fiche prend la cote réelle, au demi-centimètre
            r = b[i] - a[i]; v = max(.005, round(r / .005) * .005) if r > .05 else round(r, 3); print(f'COTE {o.cle} {"xyz"[i]} : {dim[i]:.3f} -> {v:.3f}'); dim[i] = v; k[i] = v / r
    o.taille = (dim[0], dim[2], dim[1]); o.f['size'] = [round(v, 4) for v in o.taille]
    c = [0, 0, 0] if o.cle.startswith('gis_') else [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2]]  # un gisement garde son origine d'un état à l'autre, au niveau du sol
    g = lambda v: Vector(((v[0] - c[0]) * k[0], (v[1] - c[1]) * k[1], (v[2] - c[2]) * k[2]))
    for q in pieces + ([o.lum] if o.lum else []) + ([o.loin] if o.loin else []) + [c for c, _ in o.contenus]: q.v = [g(v) for v in q.v]
    o.mobiles = [(q, g(piv), axe, ang, cou) for q, piv, axe, ang, cou in o.mobiles]
    if o.prises: o.prises = tuple(g(v) for v in o.prises)
    if o.accroche is not None: o.accroche = g(o.accroche)
    if o.f.get('rayon'): o.f['rayon'] = round(o.f['rayon'] * k[0], 4)
    if o.f.get('plan'): o.f['plan'] = round((o.f['plan'] - c[2]) * k[2], 4)
    for i, (q, t) in enumerate(o.formes):
        a, b = q.bornes(); r = [b[j] - a[j] for j in range(3)]; t = [r[j] if abs(r[j] / w - 1) > .03 else w for j, w in enumerate((t[0], t[2], t[1]))]; t = [max(.002, round(w / .005) * .005) if w > .05 else round(w, 3) for w in t]; q.ajuste(t, tol=.1); o.formes[i] = (q, (t[0], t[2], t[1]))


LIMITE, LIMITE_GROS, GROS = 6000, 10000, 1.5  # triangles proches ; une pièce d'au moins 1,5 m a droit au second plafond
SOUPLES = {'geode': 2600, 'pile_pneus': 2600, 'roue_secours': 2000, 'ventilateur': 2200, 'rideaux': 2600, 'etendoir': 2600, 'transat': 2200, 'aromates': 2400}  # étoffes à deux faces : moins de points, et l'envers traverse l'endroit
LEGERS = {}  # plafond propre à une pièce qui en remplace une autre : jamais plus lourde que celle d'origine
MOYEN = 1400  # plancher du niveau moyen : en dessous, un meuble simple perdrait ses arêtes
GARDE = ('imprime', 'vitrail', 'lampe', 'tube_froid', 'neon', 'braise', 'flamme', 'gaz', 'ecran', 'optique', 'feu_')


def _tri(ob):
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); return sum(len(p.vertices) - 2 for p in e.data.polygons)


def _ilots(bm):
    """Morceaux d'un maillage : [(sommets, grande diagonale, cote moyenne)]."""
    bm.verts.ensure_lookup_table(); vu = set(); S = []
    for v in bm.verts:
        if v.index in vu: continue
        pile, ilot = [v], []; vu.add(v.index)
        while pile:
            w = pile.pop(); ilot.append(w)
            for e in w.link_edges:
                z = e.other_vert(w)
                if z.index not in vu: vu.add(z.index); pile.append(z)
        lo = [min(w.co[i] for w in ilot) for i in range(3)]; hi = [max(w.co[i] for w in ilot) for i in range(3)]; S.append((ilot, math.dist(lo, hi), sorted(hi[i] - lo[i] for i in range(3))[1]))
    return S


def _cuit(ob, me):
    """Fige un objet et ses modificateurs dans un nouveau maillage."""
    d = bpy.context.evaluated_depsgraph_get(); m = bpy.data.meshes.new_from_object(ob.evaluated_get(d), depsgraph=d); m.name = me; return m


def _garde(me):
    """Points à ne pas fusionner : plaques isolées (images, étiquettes) et bords communs à deux matières."""
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.index_update(); G = {v.index for il in ([v for v in x[0]] for x in _ilots(bm)) if len(il) <= 4 for v in il}
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.link_faces[0].material_index != e.link_faces[1].material_index: G |= {v.index for v in e.verts}
    T = sum(f.calc_area() for f in bm.faces)
    for f in bm.faces:
        if f.calc_area() > .003 * T: G |= {v.index for v in f.verts}  # les grands panneaux d'abord
    bm.free(); return sorted(G)


def _vif(bm):
    """Ramène les chanfreins des pièces à grandes faces planes à des arêtes vives : la réduction y creuserait des trous."""
    L = []
    for il, _, _ in _ilots(bm):
        P = [v.co for v in il]; d = min(.012, .3 * min(max(p[i] for p in P) - min(p[i] for p in P) for i in range(3)))
        F = {f for v in il for f in v.link_faces}; o = P[0]; vol = sum(f.calc_area() * f.normal.dot(f.calc_center_median() - o) for f in F) / 3; d = min(d, .7 * abs(vol) / (sum(f.calc_area() for f in F) or 1))  # une toile à deux faces garde son épaisseur
        if d < .0008 or len(il) <= 8: continue
        A = {}
        for f in F: k = tuple(round(c, 1) + 0. for c in f.normal); A[k] = A.get(k, 0) + f.calc_area()
        if sum(sorted(A.values())[-6:]) > .8 * sum(A.values()): L.append((il, d))
    for il, d in L: bmesh.ops.remove_doubles(bm, verts=[v for v in il if v.is_valid], dist=d)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges)


def _reduit(src, nom, cible, mini):
    """Niveau de détail : retire les menus morceaux, puis fusionne les arêtes jusqu'à tenir le plafond."""
    for tour in range(14):
        me = src.copy(); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); (_vif(bm) if nom.endswith('_l1') else None); bm.verts.index_update(); I = _ilots(bm); tot = len(bm.verts); jeter = [v for il, dg, moy in I if dg < mini or moy < mini * .12 for v in il]
        if len(jeter) < tot * (.9 if tour < 4 else .999): bmesh.ops.delete(bm, geom=jeter, context='VERTS')
        else: g = max(I, key=lambda x: x[1] * x[2])[0]; bmesh.ops.delete(bm, geom=[v for il, _, _ in I if il is not g for v in il], context='VERTS')
        bm.to_mesh(me); bm.free(); q = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(q); n = sum(len(p.vertices) - 2 for p in me.polygons)
        if n > cible:
            # une image ou une rayure perdrait un coin : les plaques de quatre points et les limites entre matières passent en dernier
            m = q.modifiers.new('reduit', 'DECIMATE'); m.ratio = cible / n * .985; m.use_collapse_triangulate = True; G = _garde(me)
            if G and len(G) < cible * .6: q.vertex_groups.new(name='garde').add(G, 1, 'REPLACE'); m.vertex_group = 'garde'; m.invert_vertex_group = True; m.vertex_group_factor = 1000
        if n <= cible or _tri(q) <= cible: return q
        if tour < 13: bpy.data.objects.remove(q); mini *= 1.35
    print('PLAFOND non tenu', nom, _tri(q), '>', cible); return q


_TEX = {}
def _pixels(nom):
    if nom not in _TEX:
        im = bpy.data.images.load(os.path.join(DOSSIER, 'textures', nom + '.jpg')); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., :3]; _TEX[nom] = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); bpy.data.images.remove(im)
    return _TEX[nom]


def _colore(me):
    """Cuit la couleur moyenne de chaque matière (et l'image des imprimés) dans COLOR_0, puis ne garde que la matière lointaine."""
    noms = [m.name.split('.')[0] for m in me.materials]; nl = len(me.loops); C = np.ones((nl, 4), np.float32); uv = np.empty(nl * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    base = []
    for n in noms:
        t = M[n][3] if len(M[n]) > 3 else None; c = np.array(lin(M[n][0])[:3]) * (.35 if n == 'miroir' else 1 - .3 * M[n][1]); base.append(c if not t or t == 'imprimes' else c * _pixels(t + '_c').mean((0, 1)))
    for p in me.polygons:
        n = noms[p.material_index]; L = list(p.loop_indices); c = base[p.material_index]
        if len(M[n]) > 3 and M[n][3] == 'imprimes':
            im = _pixels('imprimes_c'); h, w = im.shape[:2]; m = uv[L].mean(0); P = [m] + [m + (uv[l] - m) * k for l in L for k in (.4, .8)]; c = np.mean([im[min(h - 1, max(0, int(b * h))), min(w - 1, max(0, int(a * w)))] for a, b in P], 0)
        C[L, :3] = c
    a = me.color_attributes.new(name='Color', type='FLOAT_COLOR', domain='CORNER'); a.data.foreach_set('color', C.ravel()); me.color_attributes.active_color = a; me.color_attributes.render_color_index = 0
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    me.polygons.foreach_set('material_index', [0] * len(me.polygons)); me.materials.clear(); me.materials.append(mat('lointain'))


def _allege(me, teinte):
    """Niveau moyen : une matière qui couvre moins de 0,4 % de la surface prend la matière restante la plus proche en couleur."""
    noms = [m.name.split('.')[0] for m in me.materials]; S = [0.] * len(noms)
    for p in me.polygons: S[p.material_index] += p.area
    T = sum(S) or 1; tient = [i for i, n in enumerate(noms) if S[i] > T * .004 or n == teinte or n.startswith(GARDE)] or [int(np.argmax(S))]; R_ = []
    for i, n in enumerate(noms): R_.append(i if i in tient else min(tient, key=lambda j: math.dist(lin(M[n][0])[:3], lin(M[noms[j]][0])[:3]) + (9 if noms[j].startswith(GARDE) else 0)))
    for p in me.polygons: p.material_index = R_[p.material_index]
    return me


def _lointain(me, nom, cible, mini):
    """Niveau lointain : les morceaux en forme de caisse, de barre ou de cylindre deviennent de vrais solides simples, les planches jointives n'en font qu'un, le reste est fondu dans le budget qui reste."""
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); cl = bm.loops.layers.float_color.get('Color'); B, ote = [], []; L = _ilots(bm); T_ = math.dist(*[[f(v.co[i] for v in bm.verts) for i in range(3)] for f in (min, max)])
    for il, dg, moy in L:
        F = {f for v in il for f in v.link_faces}; lo = [min(v.co[i] for v in il) for i in range(3)]; hi = [max(v.co[i] for v in il) for i in range(3)]; d = [hi[i] - lo[i] for i in range(3)]; vol = 0
        for f in F:
            a = f.verts[0].co
            for k in range(1, len(f.verts) - 1): vol += a.dot(f.verts[k].co.cross(f.verts[k + 1].co)) / 6
        if min(d) <= 1e-4: continue
        g = abs(vol) / (d[0] * d[1] * d[2]); u = sorted(d); rond = None
        if .64 < g < .81:
            for i in range(3):
                j, k = (i + 1) % 3, (i + 2) % 3; R_ = (d[j] + d[k]) / 4
                if abs(d[j] - d[k]) < .06 * d[j] and all(math.hypot(v.co[j] - (lo[j] + hi[j]) / 2, v.co[k] - (lo[k] + hi[k]) / 2) < R_ * 1.06 for v in il): rond = i; break
        if g > .86 or rond is not None or u[1] < .05 * T_ and u[2] > 3 * u[1] or u[0] < .1 * u[1] and g > .7:
            aire = sum(f.calc_area() for f in F) or 1; c = [sum(sum(l[cl][i] for l in f.loops) / len(f.loops) * f.calc_area() for f in F) / aire for i in range(3)]; B.append((dg, lo, hi, c, rond)); ote += il
    vol = lambda lo, hi: (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]); i = 0; B.sort(key=lambda b: -b[0]); B = B[:240]
    while i < len(B):  # planches jointives : une seule caisse
        for j in range(len(B)):
            a, b = B[i], B[j]
            if i == j or a[4] is not None or b[4] is not None or math.dist(a[3], b[3]) > .07: continue
            lo = [min(x) for x in zip(a[1], b[1])]; hi = [max(x) for x in zip(a[2], b[2])]
            if vol(lo, hi) <= 1.12 * (vol(*a[1:3]) + vol(*b[1:3])): B[i] = (math.dist(lo, hi), lo, hi, a[3], None); del B[j]; i = -1; break
        i += 1
    cout = lambda b: 12 if b[4] is None else 28 if b[0] > .3 * T_ else 20; prix = lambda: sum(map(cout, B))
    if B:
        reste = len(bm.verts) - len(ote); part = cible if not reste else int(cible * max(.35, min(.8, sum(b[0] for b in B) / (sum(b[0] for b in B) + math.sqrt(reste) * mini)))); B.sort(key=lambda b: -b[0]); B = [b for b in B if b[0] >= mini] or B[:1]
        while len(B) > 1 and prix() > part: B.pop()
        bmesh.ops.delete(bm, geom=ote, context='VERTS')
    m2 = bpy.data.meshes.new(nom + ' reste'); bm.to_mesh(m2); bm.free(); q = None
    if len(m2.polygons) and cible - prix() >= 4:
        m2.materials.append(mat('lointain')); q = _reduit(m2, nom + ' tmp', cible - prix(), mini); r = _cuit(q, nom + ' r'); bpy.data.objects.remove(q)
        if r.color_attributes: r.color_attributes.active_color = r.color_attributes[0]
    else: r = None
    while r and len(B) > 1 and sum(len(p.vertices) - 2 for p in r.polygons) + prix() > cible: B.pop()
    bm = bmesh.new()
    if r: bm.from_mesh(r)
    cl = bm.loops.layers.float_color.get('Color') or bm.loops.layers.float_color.new('Color')
    for b in B:
        lo, hi, c, i = b[1:]
        if i is not None:
            j, k = (i + 1) % 3, (i + 2) % 3; n = 8 if cout(b) == 28 else 6; A = []
            for h in (lo[i], hi[i]):
                for q in range(n):
                    a = 2 * math.pi * (q + .5) / n; p = [0, 0, 0]; p[i] = h; p[j] = (lo[j] + hi[j]) / 2 + (hi[j] - lo[j]) / 2 * math.cos(a); p[k] = (lo[k] + hi[k]) / 2 + (hi[k] - lo[k]) / 2 * math.sin(a); A.append(bm.verts.new(p))
            for f in [A[:n][::-1], A[n:]] + [[A[q], A[(q + 1) % n], A[n + (q + 1) % n], A[n + q]] for q in range(n)]:
                g = bm.faces.new(f); g.smooth = False
                for l in g.loops: l[cl] = (*c, 1)
            continue
        V = [bm.verts.new([(lo, hi)[(i >> k) & 1][k] for k in range(3)]) for i in range(8)]
        for f in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)):
            g = bm.faces.new([V[i] for i in f]); g.smooth = False
            for l in g.loops: l[cl] = (*c, 1)
    out = bpy.data.meshes.new(nom); bm.to_mesh(out); bm.free(); out.materials.append(mat('lointain')); out.polygons.foreach_set('material_index', [0] * len(out.polygons)); a = out.color_attributes['Color']; out.color_attributes.active_color = a; out.color_attributes.render_color_index = 0
    x = bpy.data.objects.new(nom, out); bpy.context.scene.collection.objects.link(x); return x


def _joint(L, nom):
    """Un seul maillage au repos pour le niveau lointain."""
    bm = bmesh.new(); mats = []
    for ob, piv in L:
        k = [mats.index(m) if m in mats else (mats.append(m), len(mats) - 1)[1] for m in ob.data.materials]; me = ob.data.copy(); me.transform(Matrix.Translation(piv))
        for p in me.polygons: p.material_index = k[p.material_index]
        bm.from_mesh(me)
    me = bpy.data.meshes.new(nom); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    return me


def _endroit(o):
    """Remet à l'endroit les faces retournées : le jeu ne dessine pas l'envers. Un morceau fermé suit son volume, un morceau ouvert le côté d'où on le voit."""
    from mathutils.bvhtree import BVHTree
    g = math.pi * (3 - math.sqrt(5)); D = [Vector((math.sqrt(1 - z * z) * math.cos(g * i), math.sqrt(1 - z * z) * math.sin(g * i), z)) for i, z in ((i, 1 - (2 * i + 1) / 26) for i in range(26)) if z > -.45]; n = double = 0
    for G in [[o.corps] + [m[0] for m in o.mobiles]] + [[q] for q, _ in o.formes] + [[q] for q, _ in o.contenus] + ([[o.lum]] if o.lum else []) + ([[o.loin]] if o.loin else []):
        V_, F_ = [], []
        for q in G: k = len(V_); V_ += [Vector(v) for v in q.v]; F_ += [[k + i for i in f] for f in q.f]
        if not F_: continue
        T_ = BVHTree.FromPolygons(V_, F_); diag = max((v - V_[0]).length for v in V_) or 1
        for q in G:
            pere = list(range(len(q.v)))
            def r(i):
                while pere[i] != i: pere[i] = pere[pere[i]]; i = pere[i]
                return i
            for f in q.f:
                for i in f[1:]: pere[r(i)] = r(f[0])
            I = {}; soude = {}; id_ = lambda i: soude.setdefault((r(i), *(round(c / 1e-5) for c in q.v[i])), i)
            for j, f in enumerate(q.f): I.setdefault(r(f[0]), []).append(j)
            for L in [[j for j in L if not (len(M[q.mats[q.mi[j]]]) > 5 and M[q.mats[q.mi[j]]][5].get('deux'))] for L in I.values()]:
                # un sens commun, de voisine en voisine ; chaque nappe d'un seul tenant est ensuite jugée à part
                E = {}; V2 = {j: [] for j in L}; S = {}; U = []
                for j in L:
                    f = [id_(i) for i in q.f[j]]
                    for a, b in zip(f, f[1:] + f[:1]):
                        if a != b: E.setdefault((min(a, b), max(a, b)), []).append((j, a < b))
                for e in E.values():
                    if len(e) == 2 and e[0][0] != e[1][0]: x = e[0][1] == e[1][1]; V2[e[0][0]].append((e[1][0], x)); V2[e[1][0]].append((e[0][0], x))
                for j0 in L:
                    if j0 in S: continue
                    S[j0] = False; pile = [j0]; U.append(u := [j0])
                    while pile:
                        j = pile.pop()
                        for k, x in V2[j]:
                            if k not in S: S[k] = S[j] != x; pile.append(k); u.append(k)
                ferme = all(len(e) == 2 for e in E.values())
                for u in U:
                    if 2 * sum(S[j] for j in u) > len(u):
                        for j in u: S[j] = not S[j]
                    Q = {}
                    for j in u:
                        P = [Vector(q.v[i]) for i in q.f[j]]; Q[j] = (sum((P[k].cross(P[(k + 1) % len(P)]) for k in range(len(P))), Vector()) / 2 * (-1 if S[j] else 1), sum(P, Vector()) / len(P))
                    c = Q[u[0]][1]; vol = sum((m - c).dot(v) for v, m in Q.values()) / 3; dos = []
                    if ferme and abs(vol) > 1e-12: envers = vol < 0
                    else:
                        T2 = {}
                        for j in u:
                            v, m = Q[j]; A = v.length; T2[j] = [0, 0]
                            if A < 1e-10: continue
                            for d in D:
                                c = d.dot(v) / A
                                if abs(c) > .15 and T_.ray_cast(m + d * diag * 1e-3, d)[0] is None: T2[j][c < 0] += abs(c) * A
                        a, b = (sum(t[k] for t in T2.values()) for k in (0, 1)); envers = b > a * 1.05
                        if min(a, b) > .06 * max(a, b): dos = [j for j in u if T2[j][not envers] > 0]
                    for j in u:
                        if S[j] != envers: n += 1; q.f[j] = list(q.f[j])[::-1]; q.uv[j] = list(q.uv[j])[::-1]
                    if dos:  # vu des deux côtés : une doublure juste derrière
                        K = {}; NV = {}
                        for j in dos:
                            v = Q[j][0].normalized() * (-1 if envers else 1)
                            for i in q.f[j]: NV[i] = NV.get(i, Vector()) + v
                        for i, v in NV.items(): K[i] = len(q.v); q.v.append(Vector(q.v[i]) - (v.normalized() if v.length > 1e-6 else v) * max(.00025, min(.0015, diag * .0012)))
                        for j in dos: q.f.append([K[i] for i in q.f[j]][::-1]); q.uv.append(list(q.uv[j])[::-1]); q.mi.append(q.mi[j])
                        double += len(dos)
    if n: print('RETOURNE', o.cle, n, 'faces')
    if double: print('DOUBLE', o.cle, double, 'faces')


def _prises(o):
    """Où poser les deux paumes : sur la matière même, à l'endroit où l'objet offre deux flancs qui se font face. None s'il ne se porte pas à deux mains."""
    from mathutils.bvhtree import BVHTree
    if o.f.get('fixe') or max(o.taille) < .22: return None
    V_, F_ = [], []
    for q in [o.corps] + [m[0] for m in o.mobiles]: k = len(V_); V_ += [Vector(v) for v in q.v]; F_ += [[k + i for i in f] for f in q.f]
    T_ = BVHTree.FromPolygons(V_, F_); lo, hi = (Vector([f(v[i] for v in V_) for i in range(3)]) for f in (min, max)); D = hi - lo; mil = (lo + hi) / 2; best = None
    for axe in (0, 1):
        b = 1 - axe
        for i in range(13):
            z = lo.z + D.z * (.14 + .06 * i)
            for j in range(9):
                t = lo[b] + D[b] * (.18 + .08 * j); H = []
                for s in (1, -1):
                    # trois rayons serrés : une paume a besoin d'un peu de surface, pas d'un fil
                    n = Vector((0, 0, 0)); L = []
                    for dz in (-.018, 0, .018):
                        a = Vector((0, 0, z + dz)); a[axe] = mil[axe] + s * (D[axe] / 2 + .05); a[b] = t; d = Vector((0, 0, 0)); d[axe] = -s; h = T_.ray_cast(a, d)
                        if h[0] is not None: L.append((h[0], abs(h[1][axe])))
                    if not L: break
                    c = min(L, key=lambda h: abs(h[0].z - z)); H.append((c[0], c[1], len(L)))
                if len(H) < 2: continue
                g, d = H[0][0], H[1][0]; e = g[axe] - d[axe]
                if e < .03: continue
                note = 1.1 * abs((z - lo.z) / D.z - .45) + 1.2 * abs((t - mil[b]) / max(D[b], .01)) + .5 * (2 - H[0][1] - H[1][1]) + .25 * (6 - H[0][2] - H[1][2]) / 2 + 1.5 * abs(g[axe] + d[axe] - 2 * mil[axe]) / max(D[axe], .05) + 2.5 * max(0, e - .62) + 1.5 * max(0, .16 - e) + (.35 if axe else 0)
                if best is None or note < best[0]: best = (note, g.copy(), d.copy())
    return best and best[1:]


def _ecart(T0, T1, ce, r):
    """Part de la silhouette proche que le niveau lointain perd, ajoute ou montre à l'envers."""
    g = math.pi * (3 - math.sqrt(5)); vu = faux = 0
    for i in range(12):
        z = 1 - (2 * i + 1) / 16; d = Vector((math.sqrt(1 - z * z) * math.cos(g * i), math.sqrt(1 - z * z) * math.sin(g * i), z)); u = d.orthogonal().normalized(); w = d.cross(u)
        for a in range(24):
            for b in range(24):
                p = ce + d * r * 2 + u * ((a + .5) / 12 - 1) * r + w * ((b + .5) / 12 - 1) * r; h, k = T0.ray_cast(p, -d), T1.ray_cast(p, -d); vu += h[0] is not None
                if h[0] is not None and (k[0] is None or k[1].dot(d) < 0): faux += 1
                elif h[0] is None and k[0] is not None: faux += .6
    return faux / max(1, vu)


def _fondu(me, nom, cible, diag):
    """Autre niveau lointain : une seule peau fermée autour de l'objet, teintée au plus proche."""
    q = bpy.data.objects.new(nom + ' peau', me.copy()); bpy.context.scene.collection.objects.link(q); m = q.modifiers.new('epaisseur', 'SOLIDIFY'); m.thickness = diag / 60; m.offset = 0
    m = q.modifiers.new('peau', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = diag / 90; n = _tri(q)
    if not n: bpy.data.objects.remove(q); return None
    m = q.modifiers.new('reduit', 'DECIMATE'); m.ratio = cible / n * .97; m.use_collapse_triangulate = True; out = _cuit(q, nom); bpy.data.objects.remove(q)
    from mathutils.bvhtree import BVHTree
    T_ = BVHTree.FromPolygons([v.co for v in me.vertices], [list(p.vertices) for p in me.polygons]); C = me.color_attributes['Color'].data
    while out.color_attributes: out.color_attributes.remove(out.color_attributes[0])
    out.materials.clear(); out.materials.append(mat('lointain')); out.polygons.foreach_set('material_index', [0] * len(out.polygons)); a = out.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER'); out.color_attributes.active_color = a; out.color_attributes.render_color_index = 0
    for p in out.polygons:
        S = []
        for w in (p.center, *((p.center + out.vertices[i].co) / 2 for i in p.vertices)): j = T_.find_nearest(w)[2]; S.append(C[me.polygons[j].loop_start].color[:3])
        c = [sum(x[k] for x in S) / len(S) for k in range(3)]
        for l in p.loop_indices: a.data[l].color = (*c, 1)
    out.polygons.foreach_set('use_smooth', [False] * len(out.polygons)); x = bpy.data.objects.new(nom, out); bpy.context.scene.collection.objects.link(x); return x


def _meilleur(me, nom, cible, diag):
    """Garde, parmi trois façons de simplifier, celle qui ressemble le plus à l'objet proche."""
    from mathutils.bvhtree import BVHTree
    B = lambda m: BVHTree.FromPolygons([v.co for v in m.vertices], [list(p.vertices) for p in m.polygons]); T0 = B(me); P = [v.co for v in me.vertices]; lo, hi = (Vector([f(v[i] for v in P) for i in range(3)]) for f in (min, max)); ce, r = (lo + hi) / 2, (hi - lo).length / 2
    x = _lointain(me, nom, cible, diag * .05); e = e0 = _ecart(T0, B(x.data), ce, r)
    for f in (lambda: _lointain(me, nom + ' b', cible, diag * .02), lambda: _fondu(me, nom + ' c', cible, diag)):
        if e < .08: break
        y = f()
        if not y: continue
        k = _ecart(T0, B(y.data), ce, r)
        if k < e - .02 and _tri(y) <= cible * 1.02: bpy.data.objects.remove(x); x, e = y, k
        else: bpy.data.objects.remove(y)
    if e0 >= .08: print(f'LOINTAIN {nom} {e0:.0%} -> {e:.0%}')
    x.name = nom; x.data.name = nom; return x


def tasse(o):
    import controle; controle.tasse(o)


def construit(famille, titre_):
    """Crée les objets Blender, leurs niveaux de détail, le GLB et la fiche JSON de la famille."""
    F, tot = [], 0; os.makedirs(DOSSIER, exist_ok=True); os.makedirs(FICHES_DIR, exist_ok=True)
    for o in OUT:
        _calage(o); famille != 'plantes' and (tasse(o), _calage(o)); _endroit(o); pr = o.prises or _prises(o); f = dict(o.f, cle=o.cle, famille=o.f.get('chez') or famille, fichier=f'catalogue/{famille}.glb'); L = [(o.corps, (0, 0, 0), None)]
        for q, piv, axe, ang, cou in o.mobiles:
            q.v = [v - piv for v in q.v]; e = {'axe': axe, **({'angle': ang} if ang is not None else {'course': cou}), 'corps': o.cle, **q.extras}; q.extras.update(e); L.append((q, piv, e))
        L += [(q, (0, 0, 0), None) for q, _ in o.formes] + ([(o.lum, (0, 0, 0), None)] if o.lum else [])
        if pr and not o.f.get('fixe'): f['prises'] = {k: [round(v[0], 4), round(v[2], 4), round(v[1], 4)] for k, v in zip('gd', pr)}
        if o.f.get('monte'): f['accroche'] = [round(v, 4) for v in ((o.accroche[0], o.accroche[2], o.accroche[1]) if o.accroche is not None else (0, 0, 0))]
        f['contenus'] = []
        for q, par in o.contenus:
            piv = next((m[1] for m in o.mobiles if m[0].nom == f'{o.cle}__{par}'), Vector((0, 0, 0))); assert not par or any(m[0].nom == f'{o.cle}__{par}' for m in o.mobiles), par; q.v = [v - piv for v in q.v]; q.extras.update({'contenu': True, 'corps': o.cle, **({'parent': f'{o.cle}__{par}'} if par else {})}); L.append((q, piv, None))
            f['contenus'].append(dict(noeud=q.nom, pivot=[round(piv[0], 4), round(piv[2], 4), round(piv[1], 4)], **({'parent': f'{o.cle}__{par}'} if par else {})))
        f['triangles'] = [0, 0, 0]; f['mobiles'] = []; f['niveaux'] = []; OB = [(q, piv, e, q.objet(piv)) for q, piv, e in L]; genre = lambda q: 'forme' if q.nom == o.cle + '_ouvert' else 'contenu' if '__contenu_' in q.nom else 'allume' if q.nom.endswith('__allume') else 'corps'
        T_ = {g: sum(_tri(x[3]) for x in OB if genre(x[0]) == g) for g in ('corps', 'forme', 'contenu', 'allume')}; dim = {'corps': o.taille, 'forme': o.formes[0][1] if o.formes else o.taille}; NM = [set(), set(), set()]
        for g in ('corps', 'forme', 'contenu', 'allume'):
            G = [x for x in OB if genre(x[0]) == g]
            if not G: continue
            tl = dim.get(g, o.taille); diag = math.sqrt(sum(v * v for v in tl)); cap = min(T_[g], {'contenu': 6000, 'allume': 3000}.get(g, LIMITE_GROS if max(tl) >= GROS else LIMITE)); n0 = 0
            for q, piv, e, ob in G:
                n = _tri(ob); plein = ob.data
                if T_[g] > cap:
                    m = ob.modifiers.new('plafond', 'DECIMATE'); m.ratio = cap / T_[g] * .985; m.use_collapse_triangulate = True; ob.modifiers.move(len(ob.modifiers) - 1, 0)
                n1 = _tri(ob); n0 += n1; tot += n1; c = max(24, int(min(LEGERS.get(o.cle, 1e9), max(cap * .245, min(cap, SOUPLES.get(o.cle, MOYEN)))) * n / T_[g])); x = _reduit(plein, q.nom + '_l1', c, diag * .018); x.data = _allege(_cuit(x, q.nom + '_l1'), o.f.get('teinte')); x.modifiers.clear(); x.location = piv
                w = x.modifiers.new('normales', 'WEIGHTED_NORMAL'); w.keep_sharp = True; n2 = _tri(x); tot += n2; q._l1 = n2
                if g == 'corps': f['triangles'][0] += n1; f['triangles'][1] += n2; NM[0] |= {q.mats[i] for i in {p.material_index for p in ob.data.polygons}}; NM[1] |= {x.data.materials[i].name.split('.')[0] for i in {p.material_index for p in x.data.polygons}}
            if T_[g] > cap: print('ALLEGE', o.cle, g, T_[g], '->', n0)
            if g == 'contenu': continue
            nom = {'corps': o.cle, 'forme': o.cle + '_ouvert', 'allume': o.cle + '__allume'}[g] + '_l2'; main = g == 'corps' and o.loin
            if main: x = o.loin.objet(); _colore(x.data)
            else: me = _joint([(ob, piv) for _, piv, _, ob in G], nom); (_colore(me) if g != 'allume' else None); c = max(96, min(300, int(n0 * .05))); x = _meilleur(me, nom, c, diag) if g != 'allume' else _reduit(me, nom, c, diag * .05)
            w = x.modifiers.new('normales', 'WEIGHTED_NORMAL'); w.keep_sharp = True; n3 = _tri(x); tot += n3
            if g == 'corps': f['triangles'][2] = n3; NM[2] = {'lointain'}
            if g == 'forme': f['triangles_ouvert'] = [n0, G[0][0]._l1, n3]
        f['niveaux'] = [{'triangles': f['triangles'][i], 'matieres': sorted(NM[i])} for i in range(3)]
        for q, piv, e in L:
            if e: f['mobiles'].append(dict(noeud=q.nom, pivot=[round(piv[0], 4), round(piv[2], 4), round(piv[1], 4)], **{k: v for k, v in e.items() if k != 'corps'}))
        # encombrement une fois ouvert, dans le repère du jeu (x, hauteur, avant)
        lo, hi = o.corps.bornes(); lo, hi = np.array(lo), np.array(hi)
        for q, piv, axe, ang, cou in o.mobiles:
            if ang and abs(ang) >= 360: continue
            par = next((m for m in o.mobiles if m[0].nom == q.extras.get('parent')), None); K = T(*piv) @ (R(axe, ang) if ang is not None else T(0, cou, 0)) if axe != 'X' or ang is not None else T(*piv)
            if par: K = T(0, par[4], 0) @ K
            P = np.array([tuple(K @ v) for v in q.v]); lo, hi = np.minimum(lo, P.min(0)), np.maximum(hi, P.max(0))
        if o.formes: a, c = o.formes[0][0].bornes(); lo, hi = np.array(a), np.array(c)
        f['etendue'] = [[round(float(v[i]), 3) for i in (0, 2, 1)] for v in (lo, hi)]
        if o.formes: f['open_size'] = list(o.formes[0][1])
        f['allume'] = bool(o.lum); f['matieres'] = sorted({m for q, _, _ in L for m in q.mats}); F.append(f)
    ch = os.path.join(DOSSIER, famille + '.glb')
    bpy.ops.export_scene.gltf(filepath=ch, export_format='GLB', export_yup=True, export_apply=True, export_extras=True, export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False, export_texcoords=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    im = _habille(ch); json.dump(dict(famille=famille, titre=titre_, total=tot, textures=im, octets=os.path.getsize(ch), objets=F), open(os.path.join(FICHES_DIR, famille + '.json'), 'w'), ensure_ascii=False, indent=1)
    print('ECRIT', famille, len(F), 'objets,', tot, 'triangles,', os.path.getsize(ch) // 1024, 'Kio, triangles proches :', ' '.join(f'{f["cle"]}={f["triangles"][0]}' for f in F))


def _habille(ch):
    """Remplace les matières exportées par les matières partagées, textures en fichiers communs à toutes les familles."""
    b = open(ch, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bin_ = b[20 + n + 8:]; T_, I_ = [], []
    def tex(nom):
        if nom not in I_: I_.append(nom); T_.append({'sampler': 0, 'source': len(I_) - 1})
        return I_.index(nom)
    assert not j.get('images'), 'image embarquée inattendue'
    j['materials'] = [matiere_gltf(m['name'], tex) for m in j['materials']]
    if I_: j['textures'] = T_; j['images'] = [{'uri': f'textures/{i}.jpg', 'name': i} for i in I_]; j['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]
    j['extensionsUsed'] = sorted(set(j.get('extensionsUsed', [])) | {'KHR_texture_transform', 'KHR_materials_emissive_strength'}); s = json.dumps(j, ensure_ascii=False, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4)
    with open(ch, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(s) + 8 + len(bin_)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_)
    return I_


vide()
