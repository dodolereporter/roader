"""Pièces triées et épaves, tirées des véhicules du projet (assets/blender/garage) : mêmes portes, mêmes capots, mêmes moteurs que ceux que l'on monte."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *

MAN = json.load(open(os.path.join(GARAGE, 'manifeste.json')))['familles']


def debout(o, fich, n, x, y, incl, m, part=.35, sauf=('verre',)):
    """Pose une porte sur sa tranche basse, de chant : face extérieure vers +X, inclinée."""
    p = pivot_garage(fich, n); G = lire_garage(fich)[n]; bb = [G.matrix_world @ Vector(c) for c in G.bound_box]; lo = [min(c[i] for c in bb) for i in range(3)]; hi = [max(c[i] for c in bb) for i in range(3)]
    M_ = T(x, y, .16) @ R('Y', incl) @ T(-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]); emprunte(o, fich, [n], M_, part, plan={'peinture': m}, sauf=sauf)


@decor('rangee_portes', 'Rangée de portes', reduit=(.4, .1))
def _(o):
    g = o.rnd; L = 3.0; C = ['peint_c', 'peint_r', 'peint_b', 'peint_v', 'peint_x', 'peint_j', 'peint_g', 'rouille']
    for y in (-.38, .38): o.boite((L, .09, .10), (0, y, .10), 'bois_g', .008)
    for x in (-L / 2, L / 2): [o.boite((.09, .09, 1.05), (x, y, .52), 'bois_g', .008) for y in (-.38, .38)]; o.boite((.05, .85, .10), (x, 0, 1.0), 'bois_g', .006)
    for y in (-.38, .38): o.boite((L, .05, .09), (0, y - .0, .98), 'bois_g', .006)
    noms = [('mini.n1.glb', 'porteG'), ('mini.n1.glb', 'porteD')]
    for i in range(12): f, n = noms[i % 2]; debout(o, f, n, -L / 2 + .24 + i * .23, g.uniform(-.05, .05), 9 + g.uniform(-2, 2), C[(i * 5 + 1) % 8], .16)
@decor('pile_capots', 'Pile de capots', reduit=(.4, .1))
def _(o):
    g = o.rnd; C = ['peint_c', 'peint_r', 'peint_b', 'peint_v', 'peint_j', 'peint_g']; G = lire_garage('mini.n1.glb')['capot']; bb = [G.matrix_world @ Vector(c) for c in G.bound_box]; c = sum(bb, Vector()) / 8; z = min(p.z for p in bb)
    [o.boite((.10, 1.1, .09), (x, 0, .045), 'bois_g', .006) for x in (-.4, .4)]
    for i in range(7): emprunte(o, 'mini.n1.glb', ['capot'], T(g.uniform(-.06, .06), g.uniform(-.07, .07), .11 + i * .105) @ R('Z', g.choice((0, 180)) + g.uniform(-9, 9)) @ T(-c.x, -c.y, -z), .3, plan={'peinture': C[i % 6]})
@decor('etagere_moteurs', 'Étagère de moteurs', reduit=(.4, .1))
def _(o):
    g = o.rnd; W, D = 2.7, .9
    for x in (-W / 2, 0, W / 2): [o.profil((x, y, 0), (x, y, 1.75), .06, .06, 'peint_b', 'O') for y in (-D / 2, D / 2)]
    for z in (.22, 1.12): [o.profil((-W / 2, y, z), (W / 2, y, z), .05, .09, 'peint_j', 'O') for y in (-D / 2, D / 2)]; o.boite((W, D, .035), (0, 0, z + .06), 'bois_g', .004)
    E = [('moteur_quatre11', 0), ('moteur_quatre16', 1), ('moteur_bicylindre', 0), ('moteur_turbo25', 1), ('moteur_quatre16', 0), ('moteur_diesel21', 1)]
    for i, (n, k) in enumerate(E):
        G = lire_garage(n + '.n1.glb')
        if not G or n not in G: continue
        b = G[n]; bb = [b.matrix_world @ Vector(q) for q in b.bound_box]; c = sum(bb, Vector()) / 8; lo = min(q.z for q in bb); L = max(max(q[j] for q in bb) - min(q[j] for q in bb) for j in (0, 1)); s = min(1, .84 / L)
        emprunte(o, n + '.n1.glb', [n], T(-.9 + (i % 3) * .9, 0, (.30 if i < 3 else 1.20)) @ S(s, s, s) @ R('Z', 90 * k + g.uniform(-6, 6)) @ T(-c.x, -c.y, -lo), .15, plan={'acier': 'acier_n', 'alu': 'alu_v', 'fonte': 'rouille' if i % 2 else 'fonte'})
@decor('cube_ferraille', 'Voitures compressées', reduit=(.45, .12))
def _(o):
    g = o.rnd; C = ['peint_c', 'peint_r', 'peint_b', 'peint_v', 'peint_g', 'rouille', 'acier_n', 'peint_x', 'rouille']
    def cube(M_, w, d, h):
        n = 9; k = g.random() * 90
        for ax in range(3):
            for s in (-1, 1):
                def f(u, v):
                    p = [0, 0, 0]; p[ax] = s; p[(ax + 1) % 3] = (2 * u - 1) * s; p[(ax + 2) % 3] = 2 * v - 1; q = Vector(p); r = noise.noise(q * 1.9 + Vector((k,) * 3)) * .10 + noise.noise(q * 5 + Vector((k,) * 3)) * .07; a = max(abs(x) for x in (p[(ax + 1) % 3], p[(ax + 2) % 3])); e = 1 - r * .9 - .07 * max(0, a - .8) * 5; return (q.x * w / 2 * e, q.y * d / 2 * e, q.z * h / 2 * e + h / 2)
                with o.en(M_): o.nappe(f, n, n, lambda u, v: C[int(abs(noise.noise(Vector((u * 3 + k, v * 3, ax + s * 3)))) * 23) % 9])
    cube(T(-.62, 0, 0), 1.15, .95, .68); cube(T(.60, .05, 0) @ R('Z', 8), 1.1, .9, .72); cube(T(0, 0, .66) @ R('Z', -7), 1.2, .95, .62)


# ------------------------------------------------------------------ épaves
VEH = {k: k + '.n1.glb' for k in ('mini', 'pickup', 'camion', 'sport', 'bus') if os.path.exists(os.path.join(GARAGE, k + '.n1.glb')) and k in MAN}
VEH['utilitaire'] = '../vehicules.glb'
LABEL = {'mini': 'petite citadine', 'pickup': 'pick-up', 'camion': 'camion', 'sport': 'sportive', 'bus': 'minibus', 'utilitaire': 'fourgon'}
CORPS = ('caisse', 'toit', 'aileG', 'aileD', 'face_avant', 'chassis', 'plancher', 'pareChocs', 'pareChocs_arriere', 'hayon', 'feux_arriere', 'cellule', 'cellule_porte_D', 'cellule_porte_G', 'benne', 'ridelle', 'coffre', 'baie_moteur', 'vitres', 'pare_brise', 'elargisseur_AVG', 'elargisseur_AVD', 'elargisseur_ARG', 'elargisseur_ARD', 'phares_rondes', 'porte_arriere', 'porte_laterale')
DEDANS = ('siege_av', 'banquette_ar', 'tableau_de_bord', 'volant')
JOUE = lambda v: (v.x, v.z, v.y)


def roues_de(v):
    """[(x, y, rayon)] des roues, repère Blender : ancrages du manifeste, sinon élargisseurs d'ailes de l'utilitaire."""
    if v in MAN: return [(a['position'][0], a['position'][2], a['rayon']) for n, a in MAN[v]['ancrages'].items() if n.startswith('ancre_roue')]
    o = []
    for n in ('elargisseur_AVG', 'elargisseur_AVD', 'elargisseur_ARG', 'elargisseur_ARD'):
        b = lire_garage(VEH[v])[n]; bb = [b.matrix_world @ Vector(c) for c in b.bound_box]; c = sum(bb, Vector()) / 8; o.append((math.copysign(.80, c.x), c.y, .36))
    return o


def cabosse(v, force, graine):
    """Tôle fatiguée : ondulation légère partout, deux ou trois gros enfoncements."""
    r = random.Random(graine); G = lire_garage(VEH[v])['caisse']; P = [G.matrix_world @ Vector(c) for c in G.bound_box]; W = max(p.x for p in P); L0, L1 = min(p.y for p in P), max(p.y for p in P); k = r.random() * 50
    chocs = [(Vector((s * W, r.uniform(L0, L1), r.uniform(.45, .95))), r.uniform(.30, .55), r.uniform(.05, .13)) for s in (-1, 1, r.choice((-1, 1)))]
    def f(p):
        q = Vector((p.x, p.y, p.z)); n = noise.noise(q * 2.1 + Vector((k,) * 3)) * .022 * force; q += Vector((n, n * .8, n * .5))
        for c, ray, prof in chocs:
            d = (p - c).length
            if d < ray and abs(p.x) > W * .55: t = 1 - d / ray; q.x -= math.copysign(prof * force * t * t * (3 - 2 * t), p.x)
        return q
    return f


def a(v, *noms): G = lire_garage(VEH[v]); return [n for n in noms if n in G]


def part_pour(v, noms, cible):
    G = lire_garage(VEH[v]); n = sum(sum(len(p.vertices) - 2 for p in G[k].data.polygons) for k in a(v, *noms)); return min(1., cible / max(1, n))


for _i, _v in enumerate(VEH):
    @decor(f'epave_{_v}', f'Épave de {LABEL[_v]}', teinte=('caisse_t',), reduit=(.38, .08))
    def _(o, v=_v, i=_i):  # corps nu : ni portes, ni capot, ni moteur, ni roues
        f = cabosse(v, 1, 40 + i); n = a(v, *CORPS); emprunte(o, VEH[v], n, None, part_pour(v, n, 8600), f, sauf=('chrome',) if i % 2 else ()); n = a(v, *DEDANS); emprunte(o, VEH[v], n, None, part_pour(v, n, 2000))
        for x, y, r in roues_de(v): o.cyl(.13, .07, (x * .86, y, r), 'rouille', 14, 'X', .008)
    G = lire_garage(VEH[_v])
    for _p, _ax, _q in (('capot', 'X', 420), ('porteG', 'Y', 760), ('porteD', 'Y', 760)):
        if _p not in G: continue
        _piv = pivot_garage(VEH[_v], _p); _ex = G[_p].get('ouverture', None)
        if _ex is None: _ex = MAN.get(_v, {}).get('pieces', {}).get(_p, {}).get('reglages', {}).get('ouverture', 1.0)
        @decor(f'epave_{_v}_{_p}', f'{_p} de {LABEL[_v]}', teinte=('caisse_t',), reduit=(.4, .12), pivot=[round(c, 4) for c in JOUE(_piv)], ouvre=round(abs(float(_ex)), 3), suspendu=1)
        def _(o, v=_v, p=_p, piv=_piv, q=_q, i=_i):
            n = a(v, p, {'porteG': 'garniture_porte_G', 'porteD': 'garniture_porte_D'}.get(p, '-')); f = cabosse(v, .5, 40 + i); emprunte(o, VEH[v], n, T(*(-piv)), part_pour(v, n, q), f)
    @decor(f'epave_{_v}_roues', f'Roues à plat de {LABEL[_v]}', reduit=(.45, .15))
    def _(o, v=_v):
        g = o.rnd
        for x, y, r in roues_de(v):
            s = 1 if x > 0 else -1; l = r * .56; q = r * .9
            with o.en(T(x + s * .02, y, 0), R('Y', 90 * s), T(0, 0, -l * .5)):
                nv = len(o.v); o.pneu(T(-r * s, 0, 0), r, l, seg=22, jante='rouille' if g.random() < .5 else 'acier_g')
            for k in range(nv, len(o.v)):  # pneu dégonflé : la gomme s'étale au sol
                p = o.v[k]; z = p.z
                if z < r * .28: t = (r * .28 - z) / (r * .28); p.z = max(.0, z * .25 + r * .07); p.x = x + (p.x - x) * (1 + .30 * t)
                o.v[k] = p
    @decor(f'epave_{_v}_cales', f'Cales de {LABEL[_v]}', reduit=(.6, .3))
    def _(o, v=_v):
        g = o.rnd; h = {'mini': .20, 'sport': .20, 'camion': .46}.get(v, .30)
        for x, y, r in roues_de(v):
            z = 0; X = x * .62; Y = y * .80; n = max(1, round(h / .10))
            for k in range(n):
                with o.en(T(X, Y, z + h / n / 2), R('Z', (90 if k % 2 else 0) + g.uniform(-6, 6))): [o.boite((.42, .13, h / n), (0, s * .13, 0), g.choice(['bois_n', 'bois_g']), .006) for s in (-1, 1)]
                z += h / n
    _mot = MAN.get(_v, {}).get('moteur_origine') or {'mini': 'quatre11', 'utilitaire': 'quatre16', 'sport': 'six30', 'camion': 'camion60'}.get(_v, 'quatre16')
    if os.path.exists(os.path.join(GARAGE, f'moteur_{_mot}.n1.glb')):
        _an = MAN.get(_v, {}).get('ancrages', {}).get('ancre_moteur', {}).get('position') or [0, .72, 1.42]
        @decor(f'epave_{_v}_moteur', f'Moteur de {LABEL[_v]}', reduit=(.4, .1), pivot=[round(float(c), 4) for c in _an], suspendu=1, moteur=_mot)
        def _(o, m=_mot): f = f'moteur_{m}.n1.glb'; G = lire_garage(f); k = f'moteur_{m}'; N = sum(len(p.vertices) - 2 for p in G[k].data.polygons); emprunte(o, f, [k], None, 1700 / N, plan={'acier': 'rouille', 'alu': 'alu_v'})
    if _v == 'camion': continue
    @decor(f'epave_{_v}_pile', f'Carcasse de {LABEL[_v]}', teinte=('caisse_t',), reduit=(.32, .07))
    def _(o, v=_v, i=_i):  # rack et piles : complète, un seul objet, sans roues ; posée sur ses longerons
        f0 = cabosse(v, 1.5, 70 + i); n = a(v, *CORPS, 'capot', 'porteG', 'porteD', 'siege_av', 'tableau_de_bord'); zb = [0]
        emprunte(o, VEH[v], n, None, part_pour(v, n, 7200), f0); lo = sorted(p.z for p in o.v)[int(len(o.v) * .004)]; o.v = [Vector((p.x, p.y, max(0, p.z - lo))) for p in o.v]
    @decor(f'epave_{_v}_ecrasee', f'Carcasse écrasée de {LABEL[_v]}', teinte=('caisse_t',), reduit=(.32, .07))
    def _(o, v=_v, i=_i):
        f0 = cabosse(v, 2.2, 90 + i); n = a(v, *CORPS, 'capot', 'porteG', 'porteD'); emprunte(o, VEH[v], n, None, part_pour(v, n, 5200), f0, sauf=('verre',)); lo = sorted(p.z for p in o.v)[int(len(o.v) * .004)]; hi = max(p.z for p in o.v) - lo; zc = hi * .46; k = i * 7.3; P = []
        for p in o.v:
            z = max(0, p.z - lo); t = max(0, z - zc) / (hi - zc); e = noise.noise(Vector((p.x * 1.6 + k, p.y * 1.4, k))) ; w = 1 + .07 * math.sin(min(1, z / zc) * 3.1); zz = z * .80 if z < zc else zc * .80 + (z - zc) * .20
            P.append(Vector((p.x * w + t * .10 * e, p.y + t * .16 * noise.noise(Vector((k, p.y, p.x))), max(0, zz + t * .16 * e + .03 * e * (z > .3)))))
        o.v = P
