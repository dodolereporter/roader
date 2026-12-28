"""Fonctions partagées des scripts de modélisation de ROADER.

Repère Blender : X à droite, Y devant, Z en haut, mètres. Voir docs/CONTRATS.md.
Une `Piece` accumule des volumes élémentaires (plaques percées, tubes, tours, lofts...) puis
`finir()` en fait un objet : un nœud nommé, pivot choisi, normales lissées par angle, UV en mètres.
"""
import math
import os
import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SORTIE = os.path.join(RACINE, 'apps', 'client', 'public', 'models')
V = Vector
PI = math.pi

# nom : (couleur, métal, rugosité, opacité, émission)
MATERIAUX = {
    'peinture': ('#1f5a4c', 0.0, 0.38, 1, 0), 'peinture_toit': ('#e8dcc0', 0.0, 0.42, 1, 0),
    'apprêt': ('#8a5340', 0.0, 0.9, 1, 0), 'noir': ('#17181a', 0.0, 0.62, 1, 0),
    'plastique': ('#c23b3b', 0.0, 0.5, 1, 0), 'habitacle': ('#2a6656', 0.0, 0.55, 1, 0),
    'habitacle_clair': ('#ddd0b2', 0.0, 0.7, 1, 0), 'chrome': ('#d9dcdc', 1.0, 0.16, 1, 0),
    'acier': ('#6d7072', 0.85, 0.5, 1, 0), 'alu': ('#b9bdbf', 0.9, 0.36, 1, 0),
    'jante': ('#d29a2e', 0.1, 0.42, 1, 0), 'caoutchouc': ('#1c1c1d', 0.0, 0.88, 1, 0),
    'verre': ('#9fb8b4', 0.0, 0.05, 0.2, 0), 'optique': ('#ffe6b0', 0.0, 0.12, 1, 0.25),
    'feu_rouge': ('#b3160f', 0.0, 0.2, 1, 0.1), 'feu_orange': ('#f08a12', 0.0, 0.2, 1, 0.15),
    'bois': ('#7a4f2d', 0.0, 0.6, 1, 0), 'bois_clair': ('#c99a62', 0.0, 0.55, 1, 0),
    'velours': ('#b9511c', 0.0, 0.92, 1, 0), 'tissu': ('#5c6040', 0.0, 0.95, 1, 0),
    'creme': ('#ecdfc0', 0.0, 0.55, 1, 0), 'vert': ('#17463d', 0.0, 0.85, 1, 0),
    'orange': ('#d9552b', 0.0, 0.55, 1, 0), 'ocre': ('#dc9d2a', 0.0, 0.7, 1, 0),
    'laiton': ('#b8904a', 1.0, 0.32, 1, 0), 'peau': ('#d09470', 0.0, 0.58, 1, 0),
    'cheveux': ('#3a2a1e', 0.0, 0.7, 1, 0), 'haut': ('#c4562f', 0.0, 0.9, 1, 0),
    'bas': ('#33415c', 0.0, 0.9, 1, 0), 'chaussure_G': ('#f2f2ee', 0.0, 0.7, 1, 0),
    'chaussure_D': ('#f2f2ee', 0.0, 0.7, 1, 0), 'chapeau': ('#6f8f3a', 0.0, 0.9, 1, 0),
    'feuille': ('#4d8a4b', 0.0, 0.7, 1, 0), 'fleur': ('#d56aa0', 0.0, 0.7, 1, 0),
    'papier': ('#efe4c8', 0.0, 0.9, 1, 0), 'email': ('#f1efe6', 0.0, 0.2, 1, 0),
    'cadran': ('#121416', 0.0, 0.5, 1, 0), 'lampe': ('#ffc46b', 0.0, 0.4, 1, 3.0),
}


def lineaire(hexa):
    c = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def materiau(nom):
    m = bpy.data.materials.get(nom)
    if m:
        return m
    hexa, metal, rug, alpha, emi = MATERIAUX[nom]
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    rvb = lineaire(hexa)
    b.inputs['Base Color'].default_value = (*rvb, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rug
    b.inputs['Alpha'].default_value = alpha
    if emi:
        b.inputs['Emission Color'].default_value = (*rvb, 1)
        b.inputs['Emission Strength'].default_value = emi
    if alpha < 1:
        m.surface_render_method = 'BLENDED'
    # Faces arrière visibles seulement pour les surfaces fines ou transparentes.
    m.use_backface_culling = nom not in ('verre', 'tissu', 'papier', 'feuille', 'fleur', 'velours')
    return m


# ------------------------------------------------------------------ outils 2D et chemins
def lerp(a, b, t):
    return a + (b - a) * t


def borne(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def interp(table, x):
    """Interpolation linéaire dans une table [(x, y), ...] triée."""
    if x <= table[0][0]:
        return table[0][1]
    for (x0, y0), (x1, y1) in zip(table, table[1:]):
        if x <= x1:
            return lerp(y0, y1, (x - x0) / (x1 - x0))
    return table[-1][1]


def pas(a, b, d):
    """Valeurs régulières strictement entre a et b."""
    n = max(1, round((b - a) / d))
    return [a + (b - a) * i / n for i in range(1, n)]


def chemin(points, r, n=5, ferme=False):
    """Arrondit les coins d'une ligne brisée 2D ou 3D (congé de longueur r). `r` peut être une liste."""
    P = [V((*p, 0)) if len(p) == 2 else V(p) for p in points]
    deux = len(points[0]) == 2
    out = []
    N = len(P)
    for i, p in enumerate(P):
        ri = r[i] if isinstance(r, (list, tuple)) else r
        if (not ferme and i in (0, N - 1)) or ri <= 0:
            out.append(p)
            continue
        a, b = P[i - 1] - p, P[(i + 1) % N] - p
        if a.length < 1e-6 or b.length < 1e-6 or a.angle(b) > PI - 0.02:
            out.append(p)
            continue
        d = min(ri, a.length * 0.49, b.length * 0.49)
        A, B = p + a.normalized() * d, p + b.normalized() * d
        for k in range(n + 1):
            t = k / n
            out.append(A * (1 - t) ** 2 + p * 2 * t * (1 - t) + B * t * t)
    return [(q.x, q.y) for q in out] if deux else out


def rect(x0, y0, x1, y1, r=0.0, n=4):
    p = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    return chemin(p, r, n, True) if r else p


def cercle(cx, cy, r, n=24, a0=0.0, ry=None):
    return [(cx + r * math.cos(a0 + 2 * PI * i / n), cy + (ry or r) * math.sin(a0 + 2 * PI * i / n)) for i in range(n)]


def arc(cx, cy, r, a0, a1, n):
    return [(cx + r * math.cos(lerp(a0, a1, i / n)), cy + r * math.sin(lerp(a0, a1, i / n))) for i in range(n + 1)]


def aire(p):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) / 2


def repere(o, x, y):
    """Matrice d'origine o, d'axes x et y (z = x ^ y)."""
    x = V(x).normalized()
    z = x.cross(V(y)).normalized()
    y = z.cross(x)
    m = Matrix((x, y, z)).transposed().to_4x4()
    m.translation = V(o)
    return m


def dans_axe(p0, p1):
    """Matrice dont l'axe Z va de p0 vers p1."""
    d = V(p1) - V(p0)
    m = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    m.translation = V(p0)
    return m


# Plans de pose courants : u et v dans le plan, w vers l'observateur.
def face_conducteur(o):
    """u à droite, v en haut, w vers le conducteur (-Y)."""
    return repere(o, (1, 0, 0), (0, 0, 1))


def face_avant_(o):
    """u à gauche, v en haut, w vers l'avant (+Y)."""
    return repere(o, (-1, 0, 0), (0, 0, 1))


def face_droite(o):
    """u vers l'avant, v en haut, w vers la droite (+X)."""
    return repere(o, (0, 1, 0), (0, 0, 1))


# ------------------------------------------------------------------ pièce
class Piece:
    toutes = []

    def __init__(self, nom, pivot=(0, 0, 0), extras=None, angle=47):
        self.nom, self.pivot, self.extras, self.angle = nom, V(pivot), extras or {}, angle
        self.bm = bmesh.new()
        self.bm.loops.layers.uv.new('UVMap')
        self.mats = []
        self.M = Matrix.Identity(4)
        self.obj = None
        self.brut = False   # True : ni biseau ni détail, pour ce qui reste caché dessous

    # --- accumulation
    def im(self, nom):
        if nom not in self.mats:
            materiau(nom)
            self.mats.append(nom)
        return self.mats.index(nom)

    def ajouter(self, bm, mat, uv=None, fermer=True, M=None, garder_uv=False):
        """Verse un bmesh temporaire. mat : nom ou fonction(face) -> nom. uv : fonction(co local) -> (u, v)."""
        couche = bm.loops.layers.uv.verify()
        if fermer:
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if uv:
            for f in bm.faces:
                for l in f.loops:
                    l[couche].uv = uv(l.vert.co)
        T = self.M @ M if M is not None else self.M
        bm.transform(T)
        if T.determinant() < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.normal_update()
        for f in bm.faces:
            f.material_index = self.im(mat(f) if callable(mat) else mat)
            f.smooth = True
            if not uv and not garder_uv:
                n = [abs(c) for c in f.normal]
                k = n.index(max(n))
                a, b = ((1, 2), (0, 2), (0, 1))[k]
                for l in f.loops:
                    l[couche].uv = (l.vert.co[a], l.vert.co[b])
        me = bpy.data.meshes.new('tmp')
        bm.to_mesh(me)
        bm.free()
        self.bm.from_mesh(me)
        bpy.data.meshes.remove(me)

    # --- volumes
    def boite(self, c, s, mat, b=0.004, seg=1, M=None):
        """Boîte centrée en c, de taille s, arêtes biseautées de b."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            v.co = V((v.co.x * s[0] + c[0], v.co.y * s[1] + c[1], v.co.z * s[2] + c[2]))
        # un biseau de moins de 3 mm ne se voit pas : on l'économise, sauf demande explicite (seg >= 2)
        if b and not self.brut and (b > 0.003 or seg > 1):
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(b, min(s) * 0.45), segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
        self.ajouter(bm, mat, M=M)

    def plaque(self, poly, trous=(), ep=0.003, mat='peinture', f=None, sens=1, dos=None, b=0.0, seg=1, u=(), v=(), M=None, uv=None):
        """Plaque pleine tirée d'un polygone percé (plan u, v), épaisse de `ep` vers -w.

        f(u, v) -> point 3D courbe la plaque ; l'épaisseur suit la normale (sens = -1 pour l'inverser).
        dos : matériau de la face arrière. u, v : lignes de coupe pour suivre la courbure.
        """
        boucles = [list(poly) if aire(list(poly)) > 0 else list(poly)[::-1]]
        boucles += [list(t)[::-1] if aire(list(t)) > 0 else list(t) for t in trous]
        plat = [p for bo in boucles for p in bo]
        bm = bmesh.new()
        haut = [bm.verts.new((p[0], p[1], 0)) for p in plat]
        bas = [bm.verts.new((p[0], p[1], -ep)) for p in plat]
        marque = bm.faces.layers.int.new('cote')
        for t in tessellate_polygon([[V((*p, 0)) for p in bo] for bo in boucles]):
            A, B, C = (plat[i] for i in t)
            s = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])
            if abs(s) < 1e-12:
                continue
            t = t if s > 0 else t[::-1]
            try:
                bm.faces.new([haut[i] for i in t])
                bm.faces.new([bas[i] for i in t[::-1]])[marque] = 1
            except ValueError:
                pass
        aretes, k = [], 0
        for bo in boucles:
            n = len(bo)
            for i in range(n):
                a, c = k + i, k + (i + 1) % n
                bm.faces.new((haut[a], bas[a], bas[c], haut[c]))
                aretes += [bm.edges.get((haut[a], haut[c])), bm.edges.get((bas[a], bas[c]))]
            k += n
        if b:
            bmesh.ops.bevel(bm, geom=[e for e in aretes if e], offset=min(b, ep * 0.48), segments=seg, profile=0.5, affect='EDGES', clamp_overlap=False)
        for axe, vals in ((0, u), (1, v)):
            for x in vals:
                co, no = V((0, 0, 0)), V((0, 0, 0))
                co[axe], no[axe] = x, 1
                bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), dist=1e-5, plane_co=co, plane_no=no)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
        if uv:
            couche = bm.loops.layers.uv.verify()
            for fa in bm.faces:
                for l in fa.loops:
                    l[couche].uv = uv(l.vert.co)
        if f:
            e = 1e-4
            pos = {}
            for x in bm.verts:
                a, c, w = x.co
                p = V(f(a, c))
                du = V(f(a + e, c)) - V(f(a - e, c))
                dv = V(f(a, c + e)) - V(f(a, c - e))
                pos[x] = p + du.cross(dv).normalized() * w * sens
            for x, p in pos.items():
                x.co = p
            if sens < 0:
                bmesh.ops.reverse_faces(bm, faces=bm.faces)
        couche2 = bm.faces.layers.int['cote']
        self._verser(bm, (lambda fa: dos if fa[couche2] == 1 else mat) if dos else mat, M, bool(uv))

    def aplat(self, poly, mat, M, w=0.0, uv=None):
        """Décor sans épaisseur : une seule face, posée à w au-dessus du plan de M."""
        bm = bmesh.new()
        p = list(poly) if aire(list(poly)) > 0 else list(poly)[::-1]
        bm.faces.new([bm.verts.new((x, y, w)) for x, y in p])
        bm.normal_update()          # sans normale, la triangulation des contours concaves est fausse
        bmesh.ops.triangulate(bm, faces=bm.faces)
        self.ajouter(bm, mat, fermer=False, M=M, uv=uv)

    def _verser(self, bm, mat, M, uv_faites):
        self.ajouter(bm, mat, fermer=False, M=M, garder_uv=uv_faites)

    def loft(self, anneaux, mat, bouts=(True, True), ferme=True, fermer=True, M=None, uv=None):
        """Relie des anneaux de même nombre de points."""
        bm = bmesh.new()
        R = [[bm.verts.new(p) for p in a] for a in anneaux]
        n = len(R[0])
        for A, B in zip(R, R[1:]):
            for i in range(n if ferme else n - 1):
                j = (i + 1) % n
                bm.faces.new((A[i], A[j], B[j], B[i]))
        if ferme and bouts[0]:
            bm.faces.new(R[0][::-1])
        if ferme and bouts[1]:
            bm.faces.new(R[-1])
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        self.ajouter(bm, mat, fermer=fermer, M=M, uv=uv)

    def tube(self, pts, r, mat, seg=8, ferme=False, bouts=True, ey=1.0, M=None, haut=None):
        """Tube le long d'un chemin. r : rayon ou liste ; ey : aplatissement ; haut : direction de référence."""
        P = [V(p) for p in pts]
        N = len(P)
        R = r if isinstance(r, (list, tuple)) else [r] * N
        tang = []
        for i in range(N):
            a = P[i - 1] if (i or ferme) else P[i]
            c = P[(i + 1) % N] if (i < N - 1 or ferme) else P[i]
            tang.append((c - a).normalized())
        ref = V(haut) if haut else (V((0, 0, 1)) if abs(tang[0].z) < 0.9 else V((1, 0, 0)))
        nx = (ref - tang[0] * ref.dot(tang[0])).normalized()
        an = []
        for i in range(N):
            if haut:
                nx = V(haut)
            nx = (nx - tang[i] * nx.dot(tang[i])).normalized()
            ny = tang[i].cross(nx)
            an.append([P[i] + nx * (math.cos(2 * PI * k / seg) * R[i] * ey) + ny * (math.sin(2 * PI * k / seg) * R[i]) for k in range(seg)])
        if ferme:
            an.append(an[0])
        self.loft(an, mat, bouts=(bouts and not ferme, bouts and not ferme), M=M)

    def tour(self, profil, mat, n=24, M=None, uv=None):
        """Révolution autour de Z d'un profil [(rayon, hauteur)] ; un profil ouvert est fermé sur l'axe si r = 0."""
        an = [[V((r * math.cos(2 * PI * k / n), r * math.sin(2 * PI * k / n), h)) for k in range(n)] for r, h in profil]
        self.loft(an, mat, bouts=(profil[0][0] > 1e-6, profil[-1][0] > 1e-6), M=M, uv=uv)

    def anneau(self, profil, mat, n=32, M=None):
        """Révolution d'un profil fermé : bague, pneu, cerclage."""
        an = [[V((r * math.cos(2 * PI * k / n), r * math.sin(2 * PI * k / n), h)) for r, h in profil] for k in range(n)]
        self.loft(an + [an[0]], mat, bouts=(False, False), M=M)

    def cyl(self, p0, p1, r, mat, n=12, b=0.0, r2=None):
        """Cylindre ou cône de p0 à p1."""
        L = (V(p1) - V(p0)).length
        r2 = r if r2 is None else r2
        b = 0 if self.brut else b
        pr = [(r - b, 0), (r, b), (r2, L - b), (r2 - b, L)] if b else [(r, 0), (r2, L)]
        self.tour(pr, mat, n, M=dans_axe(p0, p1))

    def ellipsoide(self, c, s, mat, nu=14, nv=8, M=None):
        pr = [(max(0, math.sin(PI * i / nv)), -math.cos(PI * i / nv)) for i in range(nv + 1)]
        pr[0], pr[-1] = (0, -1), (0, 1)
        T = Matrix.Translation(V(c)) @ (M or Matrix.Identity(4)) @ Matrix.Diagonal((*s, 1))
        self.tour(pr, mat, nu, M=T)

    def texte(self, txt, M, taille, mat, ep=0.0006, res=2, centre=True):
        cu = bpy.data.curves.new('txt', 'FONT')
        cu.body, cu.size, cu.extrude, cu.resolution_u = txt, taille, ep, res
        cu.align_x, cu.align_y = ('CENTER' if centre else 'LEFT'), 'CENTER'
        o = bpy.data.objects.new('txt', cu)
        bpy.context.scene.collection.objects.link(o)
        dg = bpy.context.evaluated_depsgraph_get()
        me = o.evaluated_get(dg).to_mesh()
        bm = bmesh.new()
        bm.from_mesh(me)
        o.evaluated_get(dg).to_mesh_clear()
        bpy.data.objects.remove(o)
        bpy.data.curves.remove(cu)
        # Le dos d'une inscription ne se voit jamais.
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.5], context='FACES')
        self.ajouter(bm, mat, fermer=False, M=M)

    def vis(self, p, axe, r=0.004, mat='acier', h=0.002, n=6):
        p, axe = V(p), V(axe).normalized()
        self.cyl(p, p + axe * h, r, mat, n, r2=r * 0.85)

    def fusionner(self, obj, mat):
        """Verse un objet Blender existant (résultat de modificateurs) puis le supprime."""
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(obj.evaluated_get(dg))
        bm = bmesh.new()
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        bpy.data.objects.remove(obj)
        self.ajouter(bm, mat, fermer=False)

    # --- sortie
    def finir(self):
        self.bm.normal_update()
        bmesh.ops.triangulate(self.bm, faces=[f for f in self.bm.faces if len(f.verts) > 4])
        for v in self.bm.verts:
            v.co -= self.pivot
        me = bpy.data.meshes.new(self.nom)
        self.bm.to_mesh(me)
        self.bm.free()
        me.validate()
        for m in self.mats:
            me.materials.append(materiau(m))
        me.set_sharp_from_angle(angle=math.radians(self.angle))
        o = bpy.data.objects.new(self.nom, me)
        bpy.context.scene.collection.objects.link(o)
        w = o.modifiers.new('normales', 'WEIGHTED_NORMAL')
        w.keep_sharp, w.weight = True, 50
        o.location = self.pivot
        for k, x in self.extras.items():
            o[k] = x
        self.obj = o
        Piece.toutes.append(self)
        return o


def motif(p, M, l, h, soleil=(0.62, 0.52, 0.30), fond=None, bandes=True, r=0.0):
    """Soleil sur sommets, l'emblème du jeu, en aplats superposés. l x h, centré sur M (u, v, w)."""
    def aplat(poly, mat, w):
        p.aplat(poly, mat, M, w)
    X = lambda t: (t - 0.5) * l
    Y = lambda t: (t - 0.5) * h
    if fond:
        p.plaque(rect(-l / 2, -h / 2, l / 2, h / 2, r), ep=0.002, mat=fond, M=M @ Matrix.Translation((0, 0, 0.0004)))
    base = 0.34 if bandes else 0.06
    sx, sy, sr = soleil
    d = [(max(-l / 2, min(l / 2, x)), max(Y(base), y)) for x, y in cercle(X(sx), Y(sy), sr * h, 32)]
    aplat(d, 'orange', 0.0010)
    aplat([(X(0.30), Y(base)), (X(0.46), Y(0.60)), (X(0.52), Y(0.52)), (X(0.62), Y(0.72)), (X(0.72), Y(0.50)), (X(0.78), Y(0.57)), (X(0.95), Y(base))], 'creme', 0.0016)
    aplat([(X(0.33), Y(base)), (X(0.46), Y(0.54)), (X(0.53), Y(0.42)), (X(0.62), Y(0.64)), (X(0.71), Y(0.42)), (X(0.78), Y(0.50)), (X(0.92), Y(base))], 'vert', 0.0022)
    if bandes:
        for k, m in enumerate(('orange', 'ocre', 'vert')):
            y1 = Y(base - 0.02 - k * 0.10)
            aplat([(X(0.0), y1 - 0.075 * h), (X(1.0), y1 - 0.075 * h), (X(1.0), y1), (X(0.0), y1)], m, 0.0010)


# ------------------------------------------------------------------ scène et export
def vider():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    Piece.toutes.clear()


def triangles(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def exporter(fichier):
    chemin_ = os.path.join(SORTIE, fichier)
    os.makedirs(SORTIE, exist_ok=True)
    objs = [p.obj for p in Piece.toutes]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=chemin_, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_extras=True, export_animations=False, export_skins=False, export_morph=False,
                              export_cameras=False, export_lights=False)
    total = 0
    for o in sorted(objs, key=triangles, reverse=True):
        t = triangles(o)
        total += t
        print(f'  {o.name:26s} {t:6d} triangles')
    print(f'{fichier} : {len(objs)} pièces, {total} triangles, {os.path.getsize(chemin_) / 1e6:.2f} Mo')
