"""Pont élévateur à quatre colonnes : colonnes en tôle pliée, chemins larmés, traverses, rampes, vérin, câbles, boîtier.

Usage : blender -b --python-exit-code 1 -P pont.py    -> apps/client/public/models/garage/pont.glb
Cotes : celles de PONT dans packages/world/src/ponts.ts. Repère : origine sur la dalle, au centre du plateau, pont baissé.
Nœuds : colonnes, boitier (fixes) ; plateau, cric, rampe_avant, rampe_arriere (mobiles, pivot des rampes à la charnière) ;
cable (hauteur 1 m, étiré par le client). Couleur de sommet : rouge = ombre de contact, vert = usure.
Ce modèle n'entre pas dans manifeste.json : ce n'est pas un véhicule, et rien ne s'y démonte.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base
from base import *
from commun import Piece as Simple
from mathutils import noise

LEN, INT, EXT, BAS, RAMPE = 7.0, 0.40, 1.36, 0.09, 0.60
PX, PZ, PC, PH = 1.87, 3.1, 0.12, 2.6
CX, CZ, CY = -2.06, -3.1, 1.30
MIL, LARG = (INT + EXT) / 2, EXT - INT
MATERIAUX.update({'jaune': ('#d9a219', 0, 0.5, 1, 0), 'tole': ('#76787a', 0.8, 0.55, 1, 0), 'cable': ('#7a7a7a', 0.8, 0.5, 1, 0), 'rouge': ('#b3261e', 0, 0.35, 1, 0)})


def neuve(nom, pivot=(0, 0, 0)):
    return Simple(nom, pivot, None, 40)


def couper(bm, axe, a, b, pas_):
    """Coupe régulière, pour que l'usure ait des sommets où se poser."""
    n = max(1, round((b - a) / pas_))
    no = V((0, 0, 0))
    no[axe] = 1
    for i in range(1, n):
        co = V((0, 0, 0))
        co[axe] = a + (b - a) * i / n
        bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=co, plane_no=no, dist=1e-5)


def caisson(p, c, s, mat, pas_=0.06, b=0.004, M=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = V([v.co[i] * s[i] + c[i] for i in range(3)])
    if b:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(b, min(s) * 0.4), segments=2, profile=0.5, affect='EDGES', clamp_overlap=True)
    for i in range(3):
        if s[i] > pas_ * 1.4:
            couper(bm, i, c[i] - s[i] / 2, c[i] + s[i] / 2, pas_)
    p.ajouter(bm, mat, M=M)


def rayures(p, M, l, h, ep=0.007, pas_=0.05, periode=0.16):
    """Bandeau jaune et noir : deux peintures côte à côte sur la même tôle, jamais l'une sur l'autre. w = vers l'observateur."""
    d = periode / 2
    for k in (0, 1):
        bm = bmesh.new()
        f = bm.faces.new([bm.verts.new(q) for q in ((-l / 2, -h / 2, 0), (l / 2, -h / 2, 0), (l / 2, h / 2, 0), (-l / 2, h / 2, 0))])
        n = int((l + h) / d) + 2
        for i in range(-n, n):
            bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=V((i * d, 0, 0)), plane_no=V((1, 1, 0)).normalized(), dist=1e-6)
        couper(bm, 0, -l / 2, l / 2, pas_)
        couper(bm, 1, -h / 2, h / 2, pas_)
        morts = [q for q in bm.faces if (math.floor((q.calc_center_median().x + q.calc_center_median().y) / d) & 1) != k]
        bmesh.ops.delete(bm, geom=morts, context='FACES')
        p.ajouter(bm, 'noir' if k else 'jaune', fermer=False, M=M)
    c = [(-l / 2, -h / 2), (l / 2, -h / 2), (l / 2, h / 2), (-l / 2, h / 2)]
    bm = bmesh.new()
    for i in range(4):
        a, b = c[i], c[(i + 1) % 4]
        bm.faces.new([bm.verts.new(q) for q in ((*a, 0), (*a, -ep), (*b, -ep), (*b, 0))])
    p.ajouter(bm, 'jaune', fermer=False, M=M)


def larmes(p, x0, x1, y0, y1, z, pas_=0.074):
    """Relief antidérapant : larmes de 2 mm, en quinconce."""
    bm = bmesh.new()
    nx, ny = int((x1 - x0) / pas_), int((y1 - y0) / pas_)
    for i in range(nx):
        for j in range(ny):
            cx, cy = x0 + (x1 - x0) * (i + 0.5) / nx, y0 + (y1 - y0) * (j + 0.5) / ny
            a = PI / 4 if (i + j) % 2 else -PI / 4
            u, v = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
            o = V((cx, cy, z))
            q = [bm.verts.new(o + d) for d in (u * -0.024, v * -0.007, u * 0.024, v * 0.007)]
            t = [bm.verts.new(o + u * d + V((0, 0, 0.0024))) for d in (-0.012, 0.012)]
            for f in ((q[0], q[1], t[0]), (q[1], q[2], t[1]), (q[1], t[1], t[0]), (q[2], q[3], t[1]), (q[3], q[0], t[0]), (q[3], t[0], t[1])):
                bm.faces.new(f)
    p.ajouter(bm, 'tole', fermer=False)


def boulon(p, c, r=0.014, haut=0.03):
    x, y, z = c
    p.cyl((x, y, z), (x, y, z + 0.004), r * 1.7, 'acier', 16)
    p.cyl((x, y, z + 0.004), (x, y, z + 0.004 + r), r * 1.1, 'acier', 6, b=0.0015)
    p.cyl((x, y, z + 0.004 + r), (x, y, z + haut), r * 0.55, 'acier', 10, b=0.001)


def colonnes():
    p = neuve('colonnes')
    for sx in (-1, 1):
        for sy in (-1, 1):
            # tôle pliée en C, ouverte vers le plateau : la traverse coulisse dedans
            e, r, L = 0.008, 0.02, 0.048
            hors = chemin([(-PC, -PC + L), (-PC, -PC), (PC, -PC), (PC, PC), (-PC, PC), (-PC, PC - L)], [0, r, r, r, r, 0], 4)
            dans = chemin([(-PC + e, PC - L), (-PC + e, PC - e), (PC - e, PC - e), (PC - e, -PC + e), (-PC + e, -PC + e), (-PC + e, -PC + L)], [0, r - e, r - e, r - e, r - e, 0], 4)

            def fin(Q, d=0.035):
                out = []
                for a, b in zip(Q, Q[1:]):
                    a, b = V(a), V(b)
                    n = max(1, round((b - a).length / d))
                    out += [a + (b - a) * i / n for i in range(n)]
                return out + [V(Q[-1])]
            prof = fin(hors) + fin(dans)
            hs = [0.012 + (PH - 0.024) * i / 60 for i in range(61)]
            T = Matrix.Translation((sx * PX, sy * PZ, 0)) @ Matrix.Diagonal((sx, 1, 1, 1))
            p.loft([[V((q[0], q[1], h)) for q in prof] for h in hs], 'peinture', M=T)
            caisson(p, (sx * (PX + 0.005), sy * PZ, 0.006), (0.33, 0.36, 0.012), 'peinture', 0.06, 0.003)
            for a in (-1, 1):
                for b in (-1, 1):
                    boulon(p, (sx * PX + (0.145 if a * sx > 0 else -0.13) * 1.0 * (1 if a * sx > 0 else 1), sy * PZ + b * 0.152, 0.012))
                p.plaque([(0, 0), (0.05, 0), (0, 0.12)], ep=0.008, mat='peinture', M=repere((sx * PX + 0.02 * a, sy * PZ + a * PC, 0.012), (0, a, 0), (0, 0, 1)))
            caisson(p, (sx * PX, sy * PZ, PH - 0.006), (0.29, 0.29, 0.012), 'peinture', 0.06, 0.003)
            # crémaillère de sécurité au fond de la colonne, et ancrage du câble en tête
            x = sx * (PX + PC - 0.024)
            for d in (-0.03, 0.03):
                p.boite((x, sy * PZ + d, 1.25), (0.012, 0.012, 2.35), 'acier', 0)
            for i in range(23):
                p.boite((x, sy * PZ, 0.14 + i * 0.1), (0.012, 0.05, 0.018), 'acier', 0)
            boulon(p, (sx * (PX - 0.045), sy * PZ, PH), 0.013, 0.05)
            # cornière de protection rayée, sur les deux faces exposées
            for f, l, o in (((sx, 0, 0), 0.20, (sx * (PX + PC + 0.008), sy * PZ, 0.62)), ((0, sy, 0), 0.19, (sx * PX, sy * (PZ + PC + 0.008), 0.62)), ((0, -sy, 0), 0.19, (sx * PX, sy * (PZ - PC - 0.008), 0.62))):
                if sx < 0 and sy < 0 and f[0]:
                    continue      # le boîtier est là
                n = V(f)
                rayures(p, repere(o, V((0, 0, 1)).cross(n), (0, 0, 1)), l, 0.9)
    p.finir()


def plateau():
    p = neuve('plateau')
    for s in (-1, 1):
        caisson(p, (s * MIL, 0, 0.081), (LARG, LEN, 0.018), 'tole', 0.055, 0.003)
        larmes(p, min(s * INT, s * EXT) + 0.03, max(s * INT, s * EXT) - 0.03, -LEN / 2 + 0.03, LEN / 2 - 0.03, BAS)
        for x, w in ((INT + 0.02, 0.04), (EXT - 0.02, 0.04), (MIL - 0.16, 0.025), (MIL + 0.16, 0.025)):
            caisson(p, (s * x, 0, 0.0485), (w, LEN - 0.012, 0.053), 'peinture', 0.08, 0.003)
        for i in range(13):
            p.boite((s * MIL, -LEN / 2 + 0.25 + i * (LEN - 0.5) / 12, 0.052), (LARG - 0.08, 0.03, 0.044), 'peinture', 0)
        # flanc extérieur rayé, entre les traverses
        rayures(p, repere((s * (EXT + 0.007), 0, 0.054), (0, s, 0), (0, 0, 1)), 5.8, 0.05, periode=0.2)
        for e in (-1, 1):
            p.cyl((s * INT + s * 0.03, e * (LEN / 2 + 0.002), 0.076), (s * EXT - s * 0.03, e * (LEN / 2 + 0.002), 0.076), 0.011, 'acier', 14)
        # butées caoutchouc de fin de chemin, sous la charnière
            for x in (INT + 0.12, EXT - 0.12):
                p.cyl((s * x, e * (LEN / 2 - 0.07), 0.024), (s * x, e * (LEN / 2 - 0.07), 0.012), 0.026, 'caoutchouc', 16)
    for e in (-1, 1):
        y = e * PZ
        caisson(p, (0, y, 0.048), (2 * (PX - PC) - 0.03, 0.2, 0.072), 'peinture', 0.05, 0.005)
        rayures(p, repere((0, y, BAS + 0.001), (1, 0, 0), (0, 1, 0)), 2 * INT - 0.04, 0.15, periode=0.2)
        for s in (-1, 1):
            # chariot dans la colonne, patins de nylon, cliquet de sécurité et chape du câble
            caisson(p, (s * (PX - 0.075), y, 0.05), (0.13, 0.115, 0.066), 'peinture', 0.05, 0.004)
            caisson(p, (s * (PX + 0.012), y, 0.18), (0.10, 0.15, 0.32), 'peinture', 0.05, 0.005)
            for h in (0.07, 0.29):
                for d in (-1, 1):
                    p.boite((s * (PX + 0.012), y + d * 0.084, h), (0.07, 0.016, 0.07), 'caoutchouc', 0.004)
            p.cyl((s * (PX - 0.045), y - 0.045, 0.075), (s * (PX - 0.045), y + 0.045, 0.075), 0.022, 'acier', 16, b=0.002)
    # vérin sous le chemin droit, tige sortie, palonnier et câbles vers les quatre colonnes
    z = 0.047
    p.cyl((MIL, -1.9, z), (MIL, 0.1, z), 0.022, 'peinture', 20, b=0.003)
    p.cyl((MIL, 0.1, z), (MIL, 0.14, z), 0.024, 'acier', 20, b=0.002)
    p.cyl((MIL, 0.14, z), (MIL, 1.7, z), 0.012, 'chrome', 16)
    p.boite((MIL, 1.72, z), (0.22, 0.05, 0.036), 'acier', 0.004)
    for i, d in enumerate((-0.09, -0.05, 0.05, 0.09)):
        p.tube([(MIL + d, 1.70, z - 0.012), (MIL + d, (-1 if i % 2 else 1) * (PZ - 0.14), z - 0.012)], 0.005, 'cable', 6)
    p.finir()


def rampes():
    zc = BAS - 0.012
    for nom, e in (('rampe_avant', 1), ('rampe_arriere', -1)):
        o = V((0, e * LEN / 2, zc))
        p = neuve(nom, o)
        a = math.atan2(zc - 0.014, RAMPE)
        L = RAMPE / math.cos(a) - 0.02
        for s in (-1, 1):
            # repère de la tôle : x en largeur, y vers le bas de la pente, z normale au dessus
            M = Matrix.Translation(o) @ Matrix.Rotation(0 if e > 0 else PI, 4, 'Z') @ Matrix.Rotation(-a, 4, 'X') @ Matrix.Translation((s * e * MIL, 0.012, 0))
            caisson(p, (0, L / 2, 0), (LARG - 0.02, L, 0.012), 'tole', 0.055, 0.002, M=M)
            rayures(p, M @ Matrix.Translation((0, L - 0.075, 0.0125)), LARG - 0.05, 0.11, ep=0.0065, periode=0.2)
            for i in range(6):
                p.boite((0, 0.07 + i * 0.065, 0.0085), (LARG - 0.1, 0.012, 0.006), 'tole', 0, M=M)
            for x in (-0.3, 0, 0.3):
                p.boite((x, L * 0.42, -0.013), (0.02, L * 0.7, 0.014), 'peinture', 0, M=M)
        p.finir()


def boitier():
    p = neuve('boitier')
    # u vers l'arrière, v en haut, w vers l'opérateur (-X)
    F = lambda y, z, d=0.0: repere((CX - 0.08 - d, CZ + y, z), (0, -1, 0), (0, 0, 1))
    caisson(p, (CX + 0.004, CZ, CY), (0.152, 0.34, 0.52), 'email', 0.04, 0.012)
    for s in (-1, 1):
        p.boite((CX + 0.075, CZ + s * 0.1, CY), (0.03, 0.05, 0.6), 'acier', 0.003)
    p.plaque(rect(-0.14, -0.225, 0.14, 0.225, 0.012), ep=0.006, mat='noir', M=F(0, CY, 0.006))
    M = F(0, CY, 0.006)
    P = lambda u, v, w=0.0: M @ V((u, v, w))
    for u, v, m in ((-0.065, 0.055, 'vert'), (0.065, 0.055, 'email')):
        p.cyl(P(u, v), P(u, v, 0.012), 0.027, 'chrome', 28, b=0.003)
        p.cyl(P(u, v, 0.012), P(u, v, 0.024), 0.02, m, 28, b=0.003)
    p.cyl(P(0, -0.075), P(0, -0.075, 0.008), 0.045, 'jaune', 32, b=0.002)
    p.cyl(P(0, -0.075, 0.008), P(0, -0.075, 0.026), 0.018, 'acier', 20)
    p.cyl(P(0, -0.075, 0.026), P(0, -0.075, 0.046), 0.033, 'rouge', 32, b=0.008)
    p.cyl(P(-0.09, 0.165), P(-0.09, 0.165, 0.008), 0.014, 'chrome', 20, b=0.002)
    p.cyl(P(-0.09, 0.165, 0.008), P(-0.09, 0.165, 0.018), 0.010, 'lampe', 18, b=0.004)
    for u, t in ((-0.065, 'MONTER'), (0.065, 'BAISSER')):
        p.texte(t, M @ Matrix.Translation((u, 0.103, 0.005)), 0.021, 'email', 0.0008)
    p.texte('ARRÊT', M @ Matrix.Translation((0, -0.14, 0.005)), 0.022, 'email', 0.0008)
    p.texte('4 000 kg', M @ Matrix.Translation((0.035, 0.165, 0.005)), 0.034, 'jaune', 0.0008)
    for a in (-1, 1):
        for b in (-1, 1):
            p.vis(P(a * 0.127, b * 0.212), M.to_3x3() @ V((0, 0, 1)), 0.006, 'acier', 0.003, 10)
    # centrale hydraulique : réservoir, moteur à ailettes, pompe et levier de descente de secours
    caisson(p, (CX + 0.01, CZ, 0.72), (0.14, 0.27, 0.24), 'noir', 0.05, 0.01)
    p.cyl((CX + 0.01, CZ, 0.84), (CX + 0.01, CZ, 0.99), 0.062, 'acier', 32, b=0.006)
    for i in range(20):
        t = 2 * PI * i / 20
        p.boite((0, 0, 0), (0.012, 0.003, 0.12), 'acier', 0, M=Matrix.Translation((CX + 0.01 + math.cos(t) * 0.066, CZ + math.sin(t) * 0.066, 0.915)) @ Matrix.Rotation(t, 4, 'Z'))
    p.cyl((CX + 0.01, CZ, 0.99), (CX + 0.01, CZ, 1.01), 0.05, 'noir', 28, b=0.005)
    p.cyl((CX - 0.03, CZ + 0.1, 0.84), (CX - 0.03, CZ + 0.1, 0.868), 0.02, 'noir', 20, b=0.004)
    p.tube(chemin([(CX - 0.06, CZ - 0.09, 0.79), (CX - 0.1, CZ - 0.09, 0.79), (CX - 0.1, CZ - 0.09, 0.90)], 0.02, 5), 0.006, 'chrome', 10)
    p.ellipsoide((CX - 0.1, CZ - 0.09, 0.905), (0.013, 0.013, 0.013), 'rouge', 16, 10)
    # flexible vers la colonne, et gaine électrique qui file en tête
    p.tube(chemin([(CX + 0.02, CZ + 0.08, 0.62), (CX + 0.02, CZ + 0.08, 0.42), (CX + 0.05, CZ + 0.07, 0.26), (CX + 0.09, CZ + 0.06, 0.24)], 0.07, 7), 0.010, 'caoutchouc', 12)
    p.tube(chemin([(CX + 0.045, CZ - 0.06, CY + 0.25), (CX + 0.045, CZ - 0.06, PH - 0.05), (CX + 0.09, CZ - 0.06, PH + 0.03), (CX + 0.19, CZ, PH + 0.03)], 0.05, 6), 0.011, 'noir', 12)
    for h in (1.75, 2.15):
        p.boite((CX + 0.05, CZ - 0.06, h), (0.04, 0.05, 0.018), 'acier', 0.003)
    p.finir()


def cric():
    """Traverse coulissante entre les chemins : elle soutient la roue jockey d'une remorque levée."""
    p = neuve('cric')
    caisson(p, (0, 0, -0.026), (2 * INT + 0.05, 0.16, 0.04), 'peinture', 0.05, 0.004)
    caisson(p, (0, 0, -0.003), (0.24, 0.24, 0.008), 'tole', 0.05, 0.002)
    for s in (-1, 1):
        p.boite((s * (INT - 0.012), 0, 0.008), (0.012, 0.12, 0.06), 'acier', 0.002)
        p.cyl((s * (INT - 0.03), -0.05, 0.02), (s * (INT - 0.03), 0.05, 0.02), 0.014, 'acier', 16, b=0.002)
    p.finir()


def cable():
    p = neuve('cable')
    an = []
    for k in range(9):
        an.append([V((0.0062 * math.cos(2 * PI * i / 10), 0.0062 * math.sin(2 * PI * i / 10), k / 8)) for i in range(10)])
    p.loft(an, 'cable')
    p.finir()


def user(o):
    """Vert de la couleur de sommet : éclats de peinture sur les arêtes et en bas, passage des pneus poli, rouille en tête."""
    me = o.data
    at = me.color_attributes['occlusion']
    n = len(me.vertices)
    c = np.empty(n * 4, np.float32)
    at.data.foreach_get('color', c)
    c = c.reshape(-1, 4)
    mats = np.zeros(n, int)
    noms = [m.name.split('.')[0] for m in me.materials]
    for f in me.polygons:
        for v in f.vertices:
            mats[v] = f.material_index
    for i, v in enumerate(me.vertices):
        w = o.location + v.co
        m = noms[mats[i]]
        g = 0.5 + 0.5 * noise.fractal(w * 7, 1.0, 2.0, 4)
        f = 0.5 + 0.5 * noise.noise(w * 31)
        if m == 'tole':
            piste = math.exp(-((abs(w.x) - 0.88) / 0.24) ** 2) if o.name != 'cric' else 0.5
            u = piste * (0.35 + 0.65 * g) + (0.25 if w.z > BAS + 0.001 else 0)
        elif m in ('peinture', 'jaune', 'noir', 'email'):
            bas = math.exp(-max(0, w.z) / 0.22) if o.name in ('colonnes', 'boitier') else 0.55
            seuil = {'peinture': 0.80, 'jaune': 0.70, 'noir': 0.72, 'email': 0.86}[m] - 0.17 * bas
            u = borne((g * 0.72 + f * 0.28 - seuil) / 0.07)
            u = max(u, 0.12 * g)
        elif m in ('acier', 'cable'):
            u = borne((g - 0.45) * 1.6)
        else:
            u = 0.25 * g
        c[i] = (c[i][0], borne(u), 0, 1)
    me.color_attributes.remove(at)
    q = me.color_attributes.new('usure', 'FLOAT_COLOR', 'POINT')
    q.data.foreach_set('color', c.ravel())
    me.color_attributes.active_color = q


if __name__ == '__main__':
    vider()
    for f in (colonnes, plateau, rampes, boitier, cric, cable):
        f()
    objs = [p.obj for p in commun.Piece.toutes]
    occlusion(objs, libres=('cric', 'cable'), sol=0.0, n=14)
    for o in objs:
        user(o)
        print(f'{o.name:16s} {triangles(o)}')
    ch = os.path.join(GARAGE, 'pont.glb')
    base._ecrire(ch, objs)
    print('total', sum(triangles(o) for o in objs), os.path.getsize(ch) // 1024, 'ko')
    # deux versions pour le loin : même découpage, mêmes noms, mêmes pivots ; la visserie disparaît d'elle-même
    for i, (ratio, mini) in enumerate(((0.20, 150), (0.035, 36)), 1):
        liste = []
        for o in objs:
            n = o.name
            o.name = n + '#'
            q = base.reduit(o, ratio, mini)
            q.name = n
            liste.append((o, n, q))
        ch = os.path.join(GARAGE, f'pont.n{i}.glb')
        base._ecrire(ch, [q for _, _, q in liste])
        print(f'n{i}', sum(triangles(q) for _, _, q in liste), os.path.getsize(ch) // 1024, 'ko')
        for o, n, q in liste:
            bpy.data.objects.remove(q)
            o.name = n
