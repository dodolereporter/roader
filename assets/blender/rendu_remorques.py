"""Vues de contrôle des remorques, avec une cellule de fortune à la place des flancs que génère le client."""
import math
import bpy
from mathutils import Matrix, Vector as V


def rendre(vue, charger, copie, decor, camera):
    R = charger('remorques.glb')
    demi = Matrix.Rotation(math.pi, 4, 'Z')
    T = Matrix.Translation
    decor(False)
    if vue == 'caravane':
        P = charger('vehicules.glb')
        for o in list(R.values()) + list(P.values()):
            o.hide_render = True
        for n in ('fleche', 'chassis_remorque', 'porte_cellule', 'feux_remorque', 'store_deploye', 'beq_ARG', 'beq_ARD', 'lanterneau', 'marchepied'):
            R[n].hide_render = False
        for s in (-1, 1):
            q = Matrix.Identity(4) if s > 0 else demi
            copie(R['passage_roue'], T((s * 0.91, -0.12, 0.30)) @ q)
            copie(P['roue'], T((s * 0.91, -0.12, 0.30)) @ q @ Matrix.Scale(0.30 / 0.36, 4))
        # flanc droit plat, percé de la baie et de la porte
        from commun import Piece, rect
        p = Piece('flanc')
        from commun import repere
        ch = [(-1.95, 0.52), (-1.56, 0.52), (-1.56, 2.32), (-0.84, 2.32), (-0.84, 0.52), (-0.50, 0.52), (-0.42, 0.62), (-0.35, 0.69), (0.11, 0.69), (0.18, 0.62), (0.26, 0.52), (1.80, 0.52), (1.95, 0.8), (1.95, 2.2), (1.75, 2.5), (-1.75, 2.5), (-1.95, 2.3)]
        p.plaque(ch, [rect(0.15, 1.35, 1.25, 1.95)], ep=0.05, mat='creme', M=repere((1.05, 0, 0), (0, 1, 0), (0, 0, 1)))
        p.boite((0, 0, 2.48), (2.0, 3.5, 0.03), 'creme', 0)
        p.boite((0, 0, 0.51), (2.0, 3.8, 0.02), 'bois_clair', 0)
        p.boite((-1.03, 0, 1.5), (0.04, 3.7, 1.96), 'bois_clair', 0)
        p.boite((0, -1.93, 1.5), (2.0, 0.04, 1.96), 'creme', 0)
        p.finir()
        copie(R['cadre_baie'], T((1.05, 0.70, 1.65)) @ Matrix.Diagonal((1, 1.1, 0.6, 1)))
        for y in (0.33, 1.07):
            copie(R['rideau'], T((0.95, y, 1.65)) @ Matrix.Diagonal((1, 0.36, 0.72, 1)))
        camera((5.2, 4.6, 1.9), (0.3, 0.1, 1.15), 34, vue)
        camera((4.0, -5.0, 1.9), (0.2, -0.3, 1.10), 34, vue + '_ar')
        return
    for o in R.values():
        o.hide_render = True
    pose = lambda n, x, y, z=0.0, M=Matrix.Identity(4): copie(R[n], T((x, y, z)) @ M)
    if vue == 'planche_remorques':
        z0 = lambda n: R[n].location.copy()
        q = pose('plateau_ridelles', -3.2, 0.0); pose('rampe', -3.2, 0, 0.60, Matrix.Identity(4)).location = V((-3.2, -1.90, 0.60))
        c = copie(R['chassis_remorque'], T((-3.2, 0, 0.0)))
        copie(R['fleche'], T((-3.2, 1.90, 0)))
        copie(R['canoe'], T((-3.2, 0.0, 0.60)))
        pose('terrasse_garde_corps', 0.6, 0.0); copie(R['terrasse_parasol'], T((0.8, 0.5, 0.6)))
        copie(R['cadre_baie'], T((3.0, 0.9, 1.0))); copie(R['rideau'], T((2.9, 0.9, 1.0))); copie(R['hublot'], T((3.0, 0.0, 1.0)))
        copie(R['store'], T((3.0, 0.2, 2.0))); copie(R['lanterneau'], T((3.2, -1.2, 0.6))); copie(R['marchepied'], T((3.0, -2.2, 0.0)))
        camera((9.0, -7.5, 4.6), (-0.2, -0.2, 0.75), 32, vue)
        camera((-9.0, 7.0, 3.6), (-0.6, 0, 0.75), 32, vue + '_2')
