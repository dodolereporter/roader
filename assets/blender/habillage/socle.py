"""Socle du décor extérieur (habillage) : matières en couches, usure, occlusion par sommet, niveaux de détail et GLB compact.

Réutilise les formes du catalogue (../catalogue). Repère Blender : X à droite, Y devant (face utile, dos contre le mur), Z en haut, pivot au sol
et au centre ; un objet mural a son dos en y = 0. Contrairement au catalogue, un objet = un seul maillage et UNE matière : la couche de texture,
la rugosité, le métal et le genre d'usure sont portés par les sommets. Un objet coûte donc un appel de dessin, quel que soit le nombre d'exemplaires.
Nœuds : <cle>_l0, _l1, _l2. Attributs : POSITION (16 bits), NORMAL (8 bits), TEXCOORD_0 (en carreaux de texture),
  COLOR_0  teinte (racine carrée du linéaire)
  _MATIERE couche, rugosité, métal, lueur
  _USURE   occlusion, genre (0 rien, 1 métal peint ou nu -> rouille, 2 bois -> gris et mousse, 3 pierre -> mousse, 4 toile -> délavé), part teintée, souplesse au vent
"""
import json
import os
import struct
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(ICI), 'catalogue')); sys.path.insert(0, ICI)
import base
base.construit = lambda *a: None  # les familles du catalogue s'importent alors sans s'exporter
from formes import *
from mathutils.bvhtree import BVHTree

DOSSIER_H = os.path.join(SORTIE, 'habillage')
TRAVAIL = os.environ.get('ROADER_TRAVAIL', os.path.expanduser('~/.cache/roader-travail/habillage'))
FICHES_TS = os.path.join(RACINE, 'packages', 'world', 'src', 'habillage.fiches.json')
COUCHES = ['grain', 'patine', 'rouille', 'chene', 'jute', 'lin', 'noyer', 'enduit', 'moellons', 'tuiles', 'planches', 'tresse', 'roche', 'affiches', 'cordage', 'filet', 'village']
_AFF = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'affiches.json'); AFF = json.load(open(_AFF)) if os.path.exists(_AFF) else {}

# nom : (teinte, métal, rugosité, couche, carreau en mètres, genre d'usure)
H = {
    'fonte_r': ('#4a4340', .55, .75, 'rouille', .55, 1), 'fonte_v': ('#22352e', .3, .55, 'patine', .5, 1), 'fonte_n': ('#26282a', .4, .55, 'patine', .5, 1), 'fer': ('#6d6f70', .85, .5, 'patine', .5, 1), 'zinc': ('#9aa0a2', .75, .45, 'patine', .6, 1), 'rouille': ('#8a5a40', .25, .9, 'rouille', .6, 0),
    'peint_r': ('#a33327', 0, .5, 'patine', .7, 1), 'peint_b': ('#2f5d78', 0, .5, 'patine', .7, 1), 'peint_v': ('#2d5f50', 0, .55, 'patine', .7, 1), 'peint_j': ('#d6a32c', 0, .5, 'patine', .7, 1), 'peint_c': ('#e4d9c0', 0, .5, 'patine', .7, 1), 'peint_o': ('#d2622c', 0, .5, 'patine', .7, 1), 'peint_g': ('#8e9490', 0, .55, 'patine', .7, 1), 'peint_x': ('#c9c4b8', 0, .5, 'patine', .7, 1),
    'planche': ('#8d7a62', 0, .95, 'planches', 1.1, 2), 'planche_n': ('#5e4a38', 0, .95, 'planches', 1.1, 2), 'chene_h': ('#a07b52', 0, .8, 'chene', .8, 2), 'bois_v': ('#3f6a58', 0, .7, 'chene', .7, 2), 'bois_b': ('#47707f', 0, .7, 'chene', .7, 2), 'bois_r': ('#93402f', 0, .7, 'chene', .7, 2), 'bois_c': ('#dcd2bb', 0, .7, 'chene', .7, 2), 'bois_t': ('#c7bda9', 0, .7, 'chene', .7, 2), 'pieu': ('#574a3d', 0, .95, 'noyer', .5, 2), 'ecorce': ('#6a5846', 0, 1, 'roche', .35, 0), 'buche': ('#c9a673', 0, .9, 'chene', .4, 2),
    'pierre_t': ('#b3a68e', 0, .95, 'enduit', 1.4, 3), 'pierre_g': ('#8d887c', 0, .95, 'enduit', 1.2, 3), 'beton': ('#9b978d', 0, .95, 'enduit', 1.6, 3), 'moellon': ('#9c8f79', 0, 1, 'moellons', 1.5, 3), 'roche': ('#8f8574', 0, 1, 'roche', 1.1, 3), 'brique': ('#a5603f', 0, .95, 'enduit', .8, 3),
    'corde_c': ('#b79a6a', 0, .97, 'cordage', .12, 4), 'corde_b': ('#3f6f8c', 0, .9, 'cordage', .08, 4), 'corde_v': ('#3d7a63', 0, .9, 'cordage', .06, 4), 'filet': ('#3c7a74', 0, .95, 'filet', .45, 4), 'filet_o': ('#a9643a', 0, .95, 'filet', .45, 4), 'liege_f': ('#c98a4e', 0, .9, 'grain', .1, 4),
    'toile_v': ('#48614f', 0, .92, 'lin', .22, 4), 'toile_c': ('#d9cfb6', 0, .92, 'lin', .22, 4), 'toile_b': ('#3f647c', 0, .92, 'lin', .22, 4), 'toile_r': ('#ab4a38', 0, .92, 'lin', .22, 4), 'toile_x': ('#d5cdbd', 0, .92, 'lin', .22, 4), 'toile_g': ('#77786f', 0, .92, 'lin', .22, 4), 'osier': ('#b58e55', 0, .85, 'tresse', .14, 0),
    'gomme': ('#232324', 0, .9, 'grain', .25, 4), 'plast_b': ('#3c6f9a', 0, .55, 'grain', .3, 4), 'plast_o': ('#dd5c22', 0, .5, 'grain', .3, 4), 'plast_c': ('#d9d6ca', 0, .5, 'grain', .3, 4), 'plast_n': ('#27292b', 0, .6, 'grain', .25, 4), 'plast_j': ('#d9a521', 0, .5, 'grain', .3, 4),
    'vitre': ('#1c2527', .1, .08, None, 1, 0), 'bouteille': ('#27452c', 0, .1, None, 1, 0), 'eau_h': ('#22332f', 0, .05, None, 1, 0), 'lueur': ('#ffd9a0', 0, .4, None, 1, 0, 1), 'aluh': ('#b9bcbc', .8, .4, 'patine', .6, 1), 'cendre': ('#4a4744', 0, 1, 'grain', .1, 0), 'charbon': ('#1b1918', 0, 1, 'roche', .3, 0), 'terreau': ('#453427', 0, 1, 'roche', .5, 0), 'neige_h': ('#e6ecf2', 0, .8, 'enduit', 1.5, 0), 'sable_h': ('#cfb083', 0, 1, 'enduit', 1.5, 0), 'os': ('#d9ceb4', 0, .8, 'enduit', .3, 3), 'paille_h': ('#bf9d59', 0, 1, 'jute', .3, 4),
    'verdure': ('#4d6b30', 0, .65, 'grain', .10, 0), 'verdure_c': ('#7b9445', 0, .65, 'grain', .10, 0), 'rose_f': ('#d2688f', 0, .8, None, 1, 0), 'rouge_f': ('#c23a35', 0, .8, None, 1, 0), 'blanc_f': ('#e9e3d3', 0, .8, None, 1, 0), 'violet_f': ('#8f6bb0', 0, .8, None, 1, 0), 'cactus_h': ('#5f7a4a', 0, .7, 'grain', .2, 0), 'seche_h': ('#9c7f4e', 0, .95, 'grain', .1, 0),
    'imprime': ('#ffffff', 0, .85, 'village', 0, 4), 'imprime_tissu': ('#ffffff', 0, .97, 'village', 0, 4), 'imprime_email': ('#ffffff', 0, .3, 'village', 0, 1), 'verre': ('#1c2527', .1, .08, None, 1, 0), 'verre_teinte': ('#1c2527', .1, .1, None, 1, 0), 'eau': ('#22332f', 0, .05, None, 1, 0),
    'affiche': ('#ffffff', 0, .9, 'affiches', 0, 4), 'affiche_e': ('#ffffff', 0, .35, 'affiches', 0, 1),
    # salles : peintures, papiers, étoffes ; propres, donc sans genre d'usure
    'email_t': ('#3d6f86', 0, .18, None, 1, 0), 'email_c': ('#ece5d3', 0, .18, None, 1, 0), 'joint_c': ('#c9c0ac', 0, .9, 'enduit', .8, 0), 'papier_t': ('#8a9a78', 0, .9, 'grain', .5, 0), 'papier_c': ('#e6dcc2', 0, .9, 'grain', .5, 0), 'papier_o': ('#b08f4e', .2, .6, 'grain', .5, 0),
    'email_l': ('#fff0d2', 0, .3, None, 1, 0, .35), 'opaline_l': ('#ffe6bd', 0, .25, None, 1, 0, .75), 'ambre_l': ('#f0a040', 0, .3, None, 1, 0, .6), 'marbre_h': ('#d9d3c8', 0, .22, 'enduit', 1.8, 0), 'glace_h': ('#a9b3b2', .92, .10, None, 1, 0), 'dorure': ('#b98d3c', .75, .38, 'patine', .5, 0),
    'verre_a': ('#8a4f1e', 0, .1, None, 1, 0), 'verre_r': ('#6e1c1c', 0, .1, None, 1, 0), 'verre_b': ('#c9c69a', 0, .1, None, 1, 0), 'verre_v': ('#b9c4c0', .1, .08, None, 1, 0), 'argent': ('#c4c2bb', .85, .28, 'patine', .5, 0), 'moleskine': ('#7d2a24', 0, .42, 'grain', .3, 0),
    'nappe_t': ('#b03a30', 0, .92, 'lin', .22, 0), 'nappe_c': ('#eee6d3', 0, .92, 'lin', .22, 0), 'nappe_m': ('#d3a596', 0, .92, 'lin', .22, 0), 'voile_t': ('#e9e2d0', 0, .95, 'lin', .22, 0), 'voile_c': ('#e4dac2', 0, .95, 'lin', .22, 0), 'rideau_t': ('#7c3230', 0, .95, 'lin', .22, 0), 'laine_t': ('#7a2f2a', 0, .97, 'jute', .3, 0), 'laine_c': ('#d8c79e', 0, .97, 'jute', .3, 0), 'laine_o': ('#c08a3c', 0, .97, 'jute', .3, 0),
    'fruit_r': ('#a8322a', 0, .5, None, 1, 0), 'fruit_j': ('#d8a63a', 0, .5, None, 1, 0), 'fruit_v': ('#7f9440', 0, .5, None, 1, 0), 'confit_r': ('#8e2230', 0, .15, None, 1, 0), 'confit_o': ('#c9742a', 0, .15, None, 1, 0), 'confit_v': ('#5f7134', 0, .15, None, 1, 0), 'confit_n': ('#4a2c1e', 0, .15, None, 1, 0),
    'jambon': ('#8c4a32', 0, .6, 'grain', .2, 0), 'saucisson': ('#7a4038', 0, .7, 'grain', .1, 0), 'fond_b': ('#2f4668', 0, .8, 'grain', .4, 0), 'fond_r': ('#7a2a26', 0, .8, 'grain', .4, 0), 'peau_c': ('#d9b594', 0, .7, None, 1, 0), 'ivoire': ('#e8dfc8', 0, .35, None, 1, 0),
}
_tex = {'noyer': 'noyer', 'chene': 'chene', 'patine': 'patine', 'rouille': 'rouille', 'grain': 'grain', 'jute': 'jute', 'lin': 'lin', 'tresse': 'tresse', 'laine': 'lin', 'maille': 'jute', 'velours': 'lin', 'ras': 'lin', 'cuir': 'grain', 'eponge': 'grain', 'fleuri': 'lin', 'carreaux': 'lin'}
for _n, _d in base.M.items():  # matières du catalogue, pour les objets empruntés
    if _n in H: continue
    _t = _d[3] if len(_d) > 3 else None; _c = _tex.get(_t); _u = 1 if _c in ('patine', 'rouille') or _d[1] > .4 else 2 if _c in ('chene', 'noyer') else 4 if _c in ('lin', 'jute', 'grain') else 0
    H[_n] = (_d[0], min(_d[1], .9), _d[2], _c, _d[4] if len(_d) > 4 and _d[4] else 1, _u, 1 if _n in ('lampe', 'neon') else 0)
for _n, _d in H.items(): outils2.MATS.setdefault(_n, (_d[0], _d[1], _d[2], {}))
base.BOIS |= {'planche', 'planche_n', 'chene_h', 'bois_v', 'bois_b', 'bois_r', 'bois_c', 'bois_t', 'buche'}
base.IMP.update(AFF)

LOT = []


class Decor(Objet):
    """Objet du décor. `sol` : posé au sol (occlusion de contact) ; `mur` : adossé à y = 0."""

    def __init__(self, cle, label, teinte=(), **f):
        super().__init__(cle); self.info, self.t = dict(label=label, **f), set(teinte)

    # -- raccourcis du décor
    def planche_(self, a, b, l, e, m='planche', jeu=.004):
        """Planche de a à b (axes des bouts), largeur l, épaisseur e, légèrement irrégulière."""
        a, b = Vector(a), Vector(b); d = b - a; q = d.to_track_quat('X', 'Z').to_matrix().to_4x4(); r = self.rnd
        with self.en(T(*((a + b) / 2)), q, R('X', r.uniform(-1.2, 1.2))): self.boite((d.length + r.uniform(-jeu, jeu), l * r.uniform(.965, 1), e), (0, r.uniform(-jeu, jeu) * .4, 0), m, min(.005, e * .2), 1, 0)

    def poteau(self, c, h, r, m='pieu', seg=14, tete=True, penche=(0, 0)):
        x, y, z = c; g = self.rnd; n = 6
        P = [(x + penche[0] * t + g.uniform(-1, 1) * r * .06, y + penche[1] * t + g.uniform(-1, 1) * r * .06, z + h * t) for t in (i / n for i in range(n + 1))]
        self.tube(P, [r * (1.06 - .1 * i / n) * g.uniform(.97, 1.03) for i in range(n + 1)], m, seg)
        if tete: self.tourne((P[-1][0], P[-1][1], P[-1][2] - .004), r * .95, [(0, 0), (1, 0), (.93, r * .18), (.55, r * .28), (0, r * .3)], m, seg)

    def caillou(self, r, c, m='roche', ech=(1, 1, 1), seg=10, k=None):
        o = self.rnd.random() * 90 if k is None else k
        self.boule(r, c, m, seg, max(5, seg * 2 // 3), ech, lambda v: v * (.80 + .42 * noise.noise(v * 1.3 + Vector((o, o, o)))) if True else v)

    def glene(self, c, r0, r1, tours, ep, m='corde_c', etages=1, seg=7, lache=.0):
        """Cordage lové à plat, plusieurs étages, tours légèrement irréguliers."""
        g = self.rnd; P = []; n = 26; ph = g.random() * 6
        for e in range(etages):
            rs = [r1 + (r0 - r1) * t for t in np.linspace(0, 1, tours * n)] if e % 2 == 0 else [r0 + (r1 - r0) * t for t in np.linspace(0, 1, tours * n)]
            for i, q in enumerate(rs): a = 2 * pi * i / n; k = q * (1 + lache * sin(a * 2.3 + ph + e) + lache * .6 * sin(a * .37 + e * 2)); P.append((c[0] + k * cos(a), c[1] + k * sin(a), c[2] + ep * (1 + 1.7 * e) + ep * .25 * sin(a * 1.7 + e)))
        a = Vector(P[0]); d = (Vector(P[0]) - Vector(P[3])).normalized(); P = [a + d * .30 + Vector((0, 0, ep - a.z)), a + d * .16 + Vector((0, 0, (ep - a.z) * .8))] + P
        self.tube(P, ep, m, seg)

    def tas(self, r, h, m, c=(0, 0, 0), n=26, rang=9, bosse=.35, ech=(1, 1), p=1.6):
        """Tas mou posé au sol : dôme bosselé, bord mince."""
        o = self.rnd.random() * 50
        def f(u, v):
            a = 2 * pi * u; q = 1 - v; b = noise.noise(Vector((cos(a) * 1.4 * q + o, sin(a) * 1.4 * q, o))) + .5 * noise.noise(Vector((cos(a) * 3.6 * q, sin(a) * 3.6 * q + o, o)))
            R_ = r * q * (1 + .22 * noise.noise(Vector((cos(a) * 1.1 + o, sin(a) * 1.1, 3))))
            return (c[0] + R_ * cos(a) * ech[0], c[1] + R_ * sin(a) * ech[1], c[2] + max(-.01, h * ((1 - q ** p) * (1 + bosse * b)) - .01))
        self.nappe(f, n, rang, m)

    def soudure(self, c, r=.02, m='fer', seg=6): self.cyl(r, r * .7, c, m, seg)

    def bouteille_(self, M_, m='bouteille', h=.29, r=.036):
        with self.en(M_): self.tour([(0, 0), (r * .92, 0), (r, .006), (r, h * .58), (r * .8, h * .68), (r * .38, h * .78), (r * .36, h * .95), (r * .44, h * .955), (r * .44, h), (0, h)], m, 12)

    def pneu(self, M_, r=.33, l=.19, m='gomme', jante=None):
        """Pneu couché (axe Z), sculptures en relief, posé à z = 0."""
        ri = r * .60
        with self.en(M_):
            self.tour([(ri, .03), (r * .72, .006), (r * .90, .0), (r * .975, .022), (r, .045), (r, l - .045), (r * .975, l - .022), (r * .90, l), (r * .72, l - .006), (ri, l - .03), (ri + .012, l * .72), (r * .80, l * .60), (r * .80, l * .4), (ri + .012, l * .28), (ri, .03)], m, 36)
            for i in range(36):
                a = 2 * pi * i / 36
                with self.en(R('Z', math.degrees(a)), T(r - .001, 0, l * (.32 if i % 2 else .68)), R('X', 24 if i % 2 else -24)): self.boite((.016, .034, l * .40), (0, 0, 0), m, 0)
            if jante: self.tour([(ri + .008, .035), (ri - .02, .05), (ri - .035, l * .45), (ri * .55, l * .52), (ri * .40, l * .66), (ri * .22, l * .66), (ri * .20, l * .5)], jante, 28)


def decor(cle, label, **k):
    def deco(fn):
        if os.environ.get('ROADER_SEUL') and cle not in os.environ['ROADER_SEUL'].split(','): return fn
        o = Decor(cle, label, **k); fn(o); LOT.append(o); return fn
    return deco


def emprunte(cles):
    """Objets du catalogue repris tels quels, parties mobiles comprises, sous la matière du décor. cles : {cle: options de Decor}."""
    for f in base.OUT:
        if f.cle not in cles or (os.environ.get('ROADER_SEUL') and f.cle not in os.environ['ROADER_SEUL'].split(',')): continue
        o = Decor(f.cle, f.f['label'], emprunt=True, **cles[f.cle])
        if cles[f.cle].get('allume') and getattr(f, 'lum', None): q = f.lum; b = len(o.v); o.v += q.v; o.f += [[b + j for j in g] for g in q.f]; o.uv += q.uv; o.mi += [o._mi('lueur')] * len(q.f)  # lampe restée allumée
        for q in [f.corps] + [m[0] for m in f.mobiles] + [c[0] for c in f.contenus]:  # garnitures comprises : ici le décor ne passe pas par l'inventaire
            b = len(o.v); sv = cles[f.cle].get('sans_vitre'); K = [i for i, m in enumerate(q.mi) if not (sv and str(q.mats[m]).startswith('verre'))]  # une vitre opaque cacherait ce qu'elle protège
            o.v += q.v; o.f += [[b + j for j in q.f[i]] for i in K]; o.uv += [q.uv[i] for i in K]; o.mi += [o._mi(q.mats[q.mi[i]]) for i in K]
        lo, hi = o.bornes(); c = Vector(((lo[0] + hi[0]) / 2, lo[1] if cles[f.cle].get('mural') else (lo[1] + hi[1]) / 2, lo[2])); o.v = [Vector(v) - c for v in o.v]; LOT.append(o)


# ------------------------------------------------------------------ cuisson et export
def _directions(n):
    out = []
    for i in range(n): u = (i + .5) / n; r = math.sqrt(u); a = i * 2.399963; out.append((r * cos(a), r * sin(a), math.sqrt(1 - u)))
    return out


def _cuit(ob, o, ndir, arbre, portee):
    """Sommets uniques et leurs attributs, occlusion comprise."""
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); me.calc_loop_triangles(); nl = len(me.loops)
    P = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); vi = np.zeros(nl, np.int32); me.loops.foreach_get('vertex_index', vi)
    N = np.zeros(nl * 3, np.float32); me.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3); U = np.zeros(nl * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', U); U = U.reshape(-1, 2)
    T_ = np.zeros(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', T_); mi = np.zeros(nl, np.int32)
    for p in me.polygons: mi[p.loop_start:p.loop_start + p.loop_total] = p.material_index
    noms = [m.name.split('.')[0] for m in me.materials]; A = np.zeros((nl, 12), np.uint8)
    for k, n in enumerate(noms):
        d = H[n]; s = mi == k; c = np.sqrt(np.array(lin(d[0])[:3])) * 255; A[s, 0:3] = np.round(c); A[s, 3] = 255; cote = d[4] or 1
        A[s, 4:8] = (COUCHES.index(d[3]) if d[3] else 255, round(d[2] * 255), round(d[1] * 255), (d[6] if len(d) > 6 else 0)); A[s, 9] = d[5]; A[s, 10] = 255 if n in o.t else 0
        if d[3] in ('affiches', 'village'): U[s, 1] = 1 - U[s, 1]
        else: U[s] /= cote
    X = P[vi]; clef = np.concatenate([np.round(X * 5000).astype(np.int32), np.round(N * 60).astype(np.int32), np.round(U * 1024).astype(np.int32), A[:, :12].astype(np.int32)], 1)
    _, prem, inv = np.unique(clef, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    X, N, U, A = X[prem], N[prem], U[prem], A[prem]; D = _directions(ndir); ao = np.ones(len(X)); vu = {}
    sol = not o.info.get('mural') and not o.info.get('suspendu'); mur = o.info.get('mural')
    for i in range(len(X)):
        k = (round(X[i][0] * 500), round(X[i][1] * 500), round(X[i][2] * 500), round(N[i][0] * 4), round(N[i][1] * 4), round(N[i][2] * 4))
        if k in vu: ao[i] = vu[k]; continue
        n = Vector(N[i]); n = n.normalized() if n.length > 0 else Vector((0, 0, 1)); q = n.to_track_quat('Z', 'Y'); p = Vector(X[i]) + n * .0025; s = 0
        for d in D:
            w = q @ Vector(d); t = arbre.ray_cast(p, w, portee)[3]; t = portee if t is None else t
            if sol and w.z < -1e-3: t = min(t, max(0, p.z) / -w.z)
            if mur and w.y < -1e-3: t = min(t, max(0, p.y) / -w.y)
            s += min(1, t / portee) ** .6
        ao[i] = vu[k] = s / ndir
    A[:, 8] = np.clip(np.round((ao * .94 + .06) ** 1.15 * 255), 0, 255)
    if o.info.get('souple'): z = X[:, 2]; A[:, 11] = np.clip(o.info['souple'](X) * 255, 0, 255)
    e.to_mesh_clear(); return X, N, U, A, inv[T_].astype(np.uint32)


class _Glb:
    def __init__(self): self.b, self.v, self.a, self.m, self.n, self.pal = bytearray(), [], [], [], [], {}

    def vue(self, d, pas=None, cible=34962):
        while len(self.b) % 4: self.b += b'\0'
        self.v.append({'buffer': 0, 'byteOffset': len(self.b), 'byteLength': len(d), 'target': cible, **({'byteStride': pas} if pas else {})}); self.b += d; return len(self.v) - 1

    def acc(self, d, ct, typ, n, pas=None, norm=False, cible=34962, **k): self.a.append({'bufferView': self.vue(d, pas, cible), 'componentType': ct, 'count': n, 'type': typ, **({'normalized': True} if norm else {}), **k}); return len(self.a) - 1

    def maille(self, nom, X, N, U, A, I):
        # glTF : x, z, -y ; positions en 16 bits, échelle portée par le nœud
        # 16 octets par sommet : la matière est un rang de palette logé dans le 4e mot de la position, l'occlusion dans le 4e octet de la normale
        n = len(X); G = np.stack([X[:, 0], X[:, 2], -X[:, 1]], 1); M = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1); k = float(np.abs(G).max()) or 1; q = np.zeros((n, 4), np.int16); q[:, :3] = np.round(G / k * 32767); w = np.zeros((n, 4), np.uint8); w[:, :3] = np.round(M * 127).astype(np.int8).view(np.uint8); w[:, 3] = A[:, 8]
        P = np.concatenate([A[:, :3], A[:, 4:8], A[:, 9:11]], 1); cles, rang = np.unique(P, axis=0, return_inverse=True); loc = np.array([self.pal.setdefault(tuple(int(v) for v in c), len(self.pal)) for c in cles], np.int16); q[:, 3] = loc[rang.reshape(-1)]
        ku = float(np.abs(U).max()) or 1; t = np.round(U / ku * 32767).astype(np.int16); vp, vn = self.vue(q.tobytes(), 8), self.vue(w.tobytes(), 4)
        def acc(v, ct, typ, o=0, norm=False, **e): self.a.append({'bufferView': v, 'byteOffset': o, 'componentType': ct, 'count': n, 'type': typ, **({'normalized': True} if norm else {}), **e}); return len(self.a) - 1
        pr = {'attributes': {'POSITION': acc(vp, 5122, 'VEC3', 0, True, min=[int(v) for v in q[:, :3].min(0)], max=[int(v) for v in q[:, :3].max(0)]), '_PALETTE': acc(vp, 5123, 'SCALAR', 6), 'NORMAL': acc(vn, 5120, 'VEC3', 0, True), '_OCCLUSION': acc(vn, 5121, 'SCALAR', 3), 'TEXCOORD_0': self.acc(t.tobytes(), 5122, 'VEC2', n, 4, True)},
              'indices': self.acc((I.astype(np.uint16) if n < 65536 else I).tobytes(), 5123 if n < 65536 else 5125, 'SCALAR', len(I), cible=34963), 'material': 0}
        self.m.append({'name': nom, 'primitives': [pr]}); self.n.append({'name': nom, 'mesh': len(self.m) - 1, 'scale': [k] * 3, 'extras': {'uv': ku}})

    def ecrit(self, ch):
        while len(self.b) % 4: self.b += b'\0'
        j = {'asset': {'version': '2.0', 'generator': 'ROADER habillage'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': list(range(len(self.n)))}], 'extras': {'palette': [list(c) for c in self.pal]}, 'nodes': self.n, 'meshes': self.m, 'materials': [{'name': 'habillage', 'pbrMetallicRoughness': {'metallicFactor': 0}}], 'accessors': self.a, 'bufferViews': self.v, 'buffers': [{'byteLength': len(self.b)}]}
        s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4)
        with open(ch, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(self.b)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(self.b), b'BIN\0') + self.b)


def exporte_lot(famille, titre):
    """GLB de la famille, puis fusion de ses fiches dans le manifeste du client et dans celui du moteur de placement."""
    os.makedirs(DOSSIER_H, exist_ok=True); g = _Glb(); F = {}
    for o in LOT:
        lo, hi = o.bornes(); dim = [float(hi[i] - lo[i]) for i in range(3)]; diag = math.dist(lo, hi); ob = o.objet(); r1, r2 = o.info.get('reduit', (.34, .08)); tri = []; ob.data.set_sharp_from_angle(angle=math.radians(40))
        bv = BVHTree.FromObject(ob, bpy.context.evaluated_depsgraph_get()); n0 = base._tri(ob); fige = base._cuit(ob, o.nom + '_fige'); fin = o.info.get('fin'); obs = [base._reduit(fige, o.nom + '_l0', int(n0 * fin), diag * .002) if fin else ob, *(base._reduit(fige, o.nom + q, max(24, int(n0 * r)), diag * d) for q, r, d in (('_l1', r1, .012), ('_l2', r2, .05)))]
        for k, x in enumerate(obs):
            w = x.modifiers.new('normales', 'WEIGHTED_NORMAL'); w.keep_sharp = True; d = _cuit(x, o, (28, 16, 12)[k], bv, max(.12, min(.9, diag * .45))); g.maille(f'{o.nom}_l{k}', *d); tri.append(len(d[4]) // 3)
        f = {k: v for k, v in o.info.items() if k not in ('souple', 'reduit', 'fin', 'sans_vitre', 'allume')}; F[o.nom] = dict(famille=famille, boite=[[round(float(v), 3) for v in (lo[0], lo[2], lo[1])], [round(float(v), 3) for v in (hi[0], hi[2], hi[1])]], triangles=tri, **f)
        for x in {*obs, ob}: bpy.data.objects.remove(x)
        print(f'  {o.nom:20s} {dim[0]:.2f} x {dim[1]:.2f} x {dim[2]:.2f}  {tri}', flush=True)
    if os.environ.get('ROADER_SEUL'): g.ecrit(os.path.join(TRAVAIL, famille + '-essai.glb')); return
    ch = os.path.join(DOSSIER_H, famille + '.glb'); g.ecrit(ch); mf = os.path.join(DOSSIER_H, 'manifeste.json'); M = json.load(open(mf)) if os.path.exists(mf) else {'version': 1, 'couches': COUCHES, 'familles': {}, 'objets': {}}
    M['couches'] = COUCHES; M['familles'][famille] = {'titre': titre, 'fichier': famille + '.glb', 'octets': os.path.getsize(ch), 'objets': len(F)}; M['objets'] = {k: v for k, v in M['objets'].items() if v['famille'] != famille} | F; json.dump(M, open(mf, 'w'), ensure_ascii=False, separators=(',', ':'))
    # le moteur de placement n'a besoin que des encombrements
    json.dump({k: {'b': [*v['boite'][0], *v['boite'][1]], 'f': v['famille'], **({'c': 1} if v.get('solide') else {}), **({'m': 1} if v.get('mural') else {})} for k, v in sorted(M['objets'].items())}, open(FICHES_TS, 'w'), ensure_ascii=False, separators=(',', ':'))
    print('ECRIT', famille, len(F), 'objets', os.path.getsize(ch) // 1024, 'Kio')


vide()
