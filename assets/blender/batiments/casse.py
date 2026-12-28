"""Éléments fixes de la casse : clôtures, portail, bureau préfabriqué, hangar, racks, grue, presse, conteneur, tas triés."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *
from communs import *

RC = ['#8d8f8a', '#6d7f86', '#8a4b36', '#b0a88f', '#5e7466']


def poteau_ipe(o, x, y, h, bas=-.5, m='acier_n', l=.10): o.profil((x, y, bas), (x, y, h), l, l, m, 'I', .008)


@decor('cloture_tole', 'Clôture de tôle', teinte=('tole_t',), reduit=(.45, .12))
def _(o):
    g = o.rnd; poteau_ipe(o, -1.25, -.07, 2.25)
    for z in (.35, 1.15, 1.95): o.profil((-1.25, -.03, z), (1.25, -.03, z), .04, .05, 'acier_n', 'L', .005)
    for i in range(3): o.ondule(.88, 2.22 + g.uniform(-.09, .09), T(-.835 + i * .835, .012 + (i % 2) * .038, -.12 + g.uniform(-.05, .03)) @ R('Y', g.uniform(-.9, .9)), 'tole_t', froisse=.02, nv=2)
@decor('cloture_tole2', 'Clôture de tôle rapiécée', teinte=('tole_t',), reduit=(.45, .12))
def _(o):
    g = o.rnd; poteau_ipe(o, -1.25, -.07, 2.25)
    for z in (.35, 1.15, 1.95): o.profil((-1.25, -.03, z), (1.25, -.03, z), .04, .05, 'acier_n', 'L', .005)
    for i, (w, h, m) in enumerate(((.88, 2.3, 'tole_t'), (.88, 1.95, 'rouille'), (.88, 2.2, 'tole_g'))): o.ondule(w, h, T(-.835 + i * .835, .012 + (i % 2) * .038, -.12) @ R('Y', g.uniform(-1.5, 1.5)), m, froisse=.035, nv=3)
    o.ondule(1.3, .62, T(.1, .10, .75) @ R('Y', 86), 'peint_b', nv=1, froisse=.02)
@decor('cloture_beton', 'Clôture en plaques de béton', reduit=(.6, .3))
def _(o):
    o.boite((.13, .14, 2.65), (-1.25, 0, .82), 'beton', .012)
    for i in range(4): o.boite((2.38, .045, .50), (0, 0, .13 + i * .512), 'beton', .010); o.boite((2.2, .06, .03), (0, 0, .36 + i * .512 - .06), 'beton', .008) if i == 3 else None
@decor('poteau_cloture', 'Poteau de fin de clôture')
def _(o): poteau_ipe(o, 0, 0, 2.25)
@decor('pilier_portail', 'Pilier de portail', reduit=(.5, .3))
def _(o):
    o.boite((.30, .30, 3.0), (0, 0, 1.0), 'beton', .02); o.boite((.40, .40, .09), (0, 0, 2.54), 'beton', .02)
    for z in (.45, 1.95): o.cyl(.03, .12, (0, .19, z), 'acier_n', 10)
@decor('vantail', 'Vantail de portail', teinte=('peint_v',), reduit=(.45, .15))
def _(o):  # gond en x = 0, le vantail s'étend vers +X sur 3,3 m
    L = 3.3
    for z in (.16, 1.12, 2.08): o.profil((.05, 0, z), (L, 0, z), .05, .06, 'peint_v', 'O')
    for x in (.05, L / 2, L): o.profil((x, 0, .16), (x, 0, 2.08), .05, .06, 'peint_v', 'O')
    o.tube([(.08, 0, .2), (L - .05, 0, 1.08)], .018, 'peint_v', 6)
    for i in range(3): o.ondule(1.06, .92, T(.62 + i * 1.03, .045 + (i % 2) * .012, .18), 'peint_v', trap=True, pas=.17, amp=.014, froisse=.015)
    for i in range(24): o.cyl(.009, .92, (.16 + i * (L - .24) / 23, 0, 1.6), 'peint_v', 6)
    o.boite((.16, .05, .22), (L - .10, .04, 1.12), 'acier_n', .006); o.cyl(.016, .5, (L - .06, .05, .28), 'galva', 8); o.pneu(T(L - .3, -.03, .0) @ T(0, .025, .08) @ R('X', 90), .08, .05, seg=12)
@decor('enseigne_casse', 'Grande enseigne de casse', reduit=(.5, .2))
def _(o):
    for x in (-2.1, 2.1): poteau_ipe(o, x, 0, 5.4, -.8, 'acier_g', .16); o.boite((.6, .6, .5), (x, 0, -.12), 'beton', .03)
    for z in (3.55, 4.4, 5.2): o.profil((-2.4, 0, z), (2.4, 0, z), .05, .08, 'acier_n', 'O')
    o.boite((5.0, .05, 1.62), (0, .07, 4.4), 'peint_c', .008); o.boite((5.0, .05, 1.62), (0, -.07, 4.4), 'peint_c', .008)
    o.ecrit('casse', 4.92, 1.54, T(0, .102, 3.63)); o.ecrit('casse', 4.92, 1.54, T(0, -.102, 3.63) @ R('Z', 180))
    for x in (-1.6, 0, 1.6): o.tube([(x, .1, 5.22), (x, .3, 5.44), (x, .62, 5.40)], .014, 'peint_n', 6); o.cyl(.05, .12, (x, .68, 5.36), 'peint_n', 12, r2=.10); o.cyl(.07, .01, (x, .70, 5.295), 'lueur', 12)
for _c, _l, _w, _h in (('entree', 'Panneau Entrée', 1.0, .5), ('sortie', 'Panneau Sortie', 1.0, .5), ('pas', 'Panneau Roulez au pas', .9, .49), ('reglement', 'Règlement', .8, 1.12)):
    @decor('panneau_' + _c, _l, reduit=(.6, .4))
    def _(o, c=_c, w=_w, h=_h):
        z = 1.55 if h < 1 else 1.0; o.cyl(.03, 2.6, (0, -.045, .9 + (h - .5) * .2), 'galva', 10); o.boite((w + .05, .02, h + .05), (0, 0, z + h / 2), 'acier_g', .004); o.ecrit(c, w, h, T(0, .016, z))
for _k in ('pneus', 'moteurs', 'jantes', 'portes'):
    @decor('ecriteau_' + _k, 'Écriteau ' + _k, reduit=(.6, .4))
    def _(o, k=_k): o.profil((0, -.05, -.3), (0, -.05, 1.75), .04, .04, 'acier_n', 'L', .005); o.boite((.78, .02, .40), (0, 0, 1.5), 'cp', .004); o.ecrit('type_' + k, .74, .36, T(0, .016, 1.32))


@decor('bureau_prefab', 'Bureau préfabriqué', reduit=(.4, .12), pieces=1)
def _(o):
    """Bungalow de chantier 6,0 × 2,5 × 2,6 m sur plots, visitable : porte ouverte à gauche de la façade."""
    W, D, z0, H = 6.0, 2.5, .32, 2.45; y1, y0 = D / 2, -D / 2; e = .07; g = o.rnd
    for x in (-2.7, 0, 2.7):
        for y in (y0 + .2, y1 - .2): o.boite((.34, .34, .62), (x, y, .0), 'beton', .02)
    for y in (y0 + .05, y1 - .05): o.profil((-W / 2, y, z0 - .02), (W / 2, y, z0 - .02), .09, .16, 'peint_b', 'U', .008); o.profil((-W / 2, y, z0 + H + .04), (W / 2, y, z0 + H + .04), .09, .16, 'peint_b', 'O')
    for x in (-W / 2 + .05, W / 2 - .05): o.profil((x, y0, z0 - .02), (x, y1, z0 - .02), .09, .16, 'peint_b', 'O'); o.profil((x, y0, z0 + H + .04), (x, y1, z0 + H + .04), .09, .16, 'peint_b', 'O')
    for x in (-W / 2 + .06, W / 2 - .06):
        for y in (y0 + .06, y1 - .06): o.boite((.13, .13, H + .05), (x, y, z0 + H / 2), 'peint_b', .008)
    o.boite((W - .1, D - .1, .05), (0, 0, z0 + .055), 'cp', 0); o.boite((W - .2, D - .2, .012), (0, 0, z0 + .088), 'lino', 0); o.boite((W - .1, D - .1, .05), (0, 0, z0 + H + .02), 'platre', 0)
    o.ondule(W + .16, D + .16, T(0, 0, z0 + H + .16) @ R('X', 90) @ T(0, 0, -D / 2 - .08), 'tole_g', trap=True, pas=.25, amp=.02)
    def pan(x0, x1, z1, z2, y, s):  # panneau nervuré dehors, lisse dedans
        w = x1 - x0
        if w < .02 or z2 - z1 < .02: return
        o.ondule(w, z2 - z1, T((x0 + x1) / 2, y + s * (e / 2), z1), 'peint_c', trap=True, pas=.2, amp=.008); o.boite((w, .012, z2 - z1), ((x0 + x1) / 2, y - s * (e / 2), (z1 + z2) / 2), 'platre', 0)
    a, b = z0 + .08, z0 + H; X = W / 2 - .12; yf = y1 - .06
    # façade : porte 0,95 m, puis baie de 1,6 m
    px0, px1, fx0, fx1, fz0, fz1 = -2.2, -1.25, -.3, 1.6, z0 + .98, z0 + 2.08
    pan(-X, px0, a, b, yf, 1); pan(px0, px1, a + 2.08, b, yf, 1); pan(px1, fx0, a, b, yf, 1); pan(fx0, fx1, a, fz0, yf, 1); pan(fx0, fx1, fz1, b, yf, 1); pan(fx1, X, a, b, yf, 1); pan(-X, X, a, b, y0 + .06, -1)
    for sx in (-1, 1):
        with o.en(R('Z', 90 * -sx)):
            pan(-D / 2 + .12, -.5, a, b, W / 2 - .06, 1); pan(.5, D / 2 - .12, a, b, W / 2 - .06, 1); pan(-.5, .5, a, z0 + 1.0, W / 2 - .06, 1); pan(-.5, .5, z0 + 1.9, b, W / 2 - .06, 1)
            cadre_fen(o, 0, z0 + 1.0, 1.0, .9, W / 2 - .06)
    cadre_fen(o, (fx0 + fx1) / 2, fz0, fx1 - fx0, fz1 - fz0, yf, 2)
    for x in (px0, px1): o.boite((.05, .11, 2.08), (x, yf, a + 1.04), 'alu_v', .004)
    o.boite((px1 - px0, .11, .05), ((px0 + px1) / 2, yf, a + 2.08), 'alu_v', .004)
    with o.en(T(px0 + .03, yf + .03, a), R('Z', 112)): o.boite((.88, .045, 2.02), (.44, 0, 1.03), 'peint_b', .006); o.boite((.46, .056, .62), (.44, 0, 1.5), 'vitre', .004); o.cyl(.012, .13, (.80, .06, 1.0), 'galva', 8, 'X')
    # marches en caillebotis
    for i, z in enumerate((.13, .27)): o.boite((1.15, .30, .04), ((px0 + px1) / 2, y1 + .55 - i * .30, z), 'galva', .004); [o.boite((.04, .30, z), ((px0 + px1) / 2 + sx * .55, y1 + .55 - i * .30, z / 2), 'acier_n', 0) for sx in (-1, 1)]
    # dedans : comptoir, chaise, casiers, néon, papiers
    o.boite((1.9, .55, .04), (.7, .1, z0 + 1.0), 'cp', .004); o.boite((1.8, .04, .9), (.7, .34, z0 + .54), 'bois_f', .004); [o.boite((.04, .5, .9), (.7 + s * .88, .1, z0 + .54), 'bois_f', .003) for s in (-1, 1)]
    for i in range(3): o.boite((.45, .5, 1.75), (-.55 + i * .47 - 1.5, y0 + .42, z0 + .97), 'peint_g', .006); o.boite((.40, .012, 1.66), (-.55 + i * .47 - 1.5, y0 + .678, z0 + .98), 'peint_v', .003)
    for i in range(9): 
        with o.en(T(.1 + g.uniform(0, 1.4), .1 + g.uniform(-.12, .12), z0 + 1.022 + i * .003), R('Z', g.uniform(-40, 40))): o.boite((.21, .297, .002), (0, 0, 0), 'papier', 0)
    o.boite((.34, .30, .24), (1.35, .12, z0 + 1.15), 'peint_c', .02); o.boite((1.2, .12, .06), (.2, 0, z0 + H - .04), 'peint_x', .006); o.boite((1.1, .05, .02), (.2, 0, z0 + H - .08), 'lueur', .002)
    for i in range(3): o.boite((1.6, .26, .025), (1.9, y0 + .27, z0 + 1.2 + i * .42), 'cp', .003); [o.boite((g.uniform(.12, .22), .2, g.uniform(.14, .3)), (1.25 + k * .27, y0 + .27, z0 + 1.35 + i * .42), g.choice(['peint_r', 'peint_b', 'papier', 'peint_n', 'cp']), .008) for k in range(5)]
    o.boite((.9, .03, .42), (-.72, y1 + .02, z0 + 1.78), 'acier_g', .004); o.ecrit('bureau', .84, .38, T(-.72, y1 + .042, z0 + 1.59))
    o.boite((.7, .36, .5), (2.3, y1 + .22, z0 + 1.9), 'peint_x', .02); o.cyl(.17, .02, (2.2, y1 + .41, z0 + 1.9), 'noir', 16, 'Y')

@decor('hangar_atelier', 'Hangar-atelier ouvert', teinte=('tole_t',), reduit=(.42, .1), pieces=1)
def _(o):
    """Charpente métallique 15 × 9 m, 4,6 m sous poutre, ouverte vers +Y, soubassement de parpaings sur trois côtés."""
    W, D, H, F = 15.0, 9.0, 4.6, 1.35; y0, y1 = -D / 2, D / 2; g = o.rnd
    o.boite((W + .5, D + .8, .5), (0, 0, -.13), 'beton', .02)
    X = [-W / 2 + W * i / 4 for i in range(5)]
    for x in X:
        for y in (y0, y1): o.profil((x, y, .1), (x, y, H), .16, .20, 'acier_n', 'I', .012); o.boite((.32, .32, .03), (x, y, .135), 'acier_n', .003)
        # ferme treillis : entrait, arbalétriers, montants
        o.profil((x, y0, H), (x, y1, H), .08, .08, 'acier_n', 'O'); P = [(y0 + D * i / 8, H + F * (1 - abs(2 * i / 8 - 1))) for i in range(9)]
        for s in (0, 1): o.profil((x, y0 if s else y1, H + .02), (x, 0, H + F), .08, .10, 'acier_n', 'O')
        for i in range(1, 8): o.profil((x, P[i][0], H), (x, P[i][0], P[i][1]), .05, .05, 'acier_n', 'O')
        for i in range(8):
            a, b = (P[i], (P[i + 1][0], H)) if i >= 4 else ((P[i][0], H), P[i + 1]); o.profil((x, *a), (x, *b), .04, .04, 'acier_n', 'O') if math.dist(a, b) > .3 else None
    for s in (-1, 1):
        for i in range(5): t = i / 4 * .96 + .02; y = s * (D / 2) * (1 - t); z = H + .14 + F * t; o.profil((-W / 2 - .25, y, z), (W / 2 + .25, y, z), .06, .10, 'acier_n', 'U', .006)
        L = math.hypot(D / 2 + .45, F * (D / 2 + .45) / (D / 2)); an = math.degrees(math.atan2(F, D / 2))
        with o.en(T(0, 0, H + .235 + F), R('Z', 0 if s < 0 else 180), R('X', -90 + an)):
            for k in range(5): w = (W + .8) / 5; o.ondule(w + .06, L, T(-(W + .8) / 2 + w * (k + .5), .004 * (k % 2), -L), 'tole_t' if k != 3 else 'tole_g', pas=.152, amp=.02, froisse=.02)
    o.boite((W + .8, .34, .02), (0, 0, H + F + .285), 'galva', .004)
    # murs : parpaings jusqu'à 1,6 m puis bardage de tôle
    for (x, y, w, r) in ((0, y0, W, 0), (-W / 2, 0, D, 90), (W / 2, 0, D, -90)):
        with o.en(T(x, y, .12), R('Z', r)):
            sy = 1 if r == 0 else (1 if r == 90 else 1)
            o.boite((w - .2, .18, 1.6), (0, 0, .8), 'beton_c', .008); [o.profil((-w / 2, 0, z), (w / 2, 0, z), .06, .08, 'acier_n', 'U', .006) for z in (1.75, 3.0, 4.3)]
            n = round(w / 1.05)
            for k in range(n): o.ondule(w / n + .05, 2.9 if (k + int(x)) % 4 else 2.86, T(-w / 2 + w / n * (k + .5), -.07 if r == 0 else -.07, 1.58), ('tole_t', 'tole_t', 'tole_g', 'tole_t', 'rouille')[(k * 3 + int(abs(x))) % 5], froisse=.015)
    for sx in (-1, 1):  # pignons
        P = [(y0 + .02, 0), (y1 - .02, 0), (0, F + .05)]
        with o.en(T(sx * (W / 2 + .02), 0, H + .02), R('Z', 90), R('X', 90)): o.plaque([(a, b) for a, b in P], .012, 'tole_g', fil=1)
    # équipement
    zb = .12
    with o.en(T(-W / 2 + .75, -.6, zb), R('Z', -90)): etabli(o, 4.2)
    with o.en(T(1.2, y0 + .62, zb)): etabli(o, 3.2)
    for i, x in enumerate((-4.3, -3.1)): # armoires
        o.boite((1.0, .5, 1.95), (x, y0 + .42, zb + .98), 'peint_b' if i else 'peint_v', .01); [o.boite((.46, .015, 1.8), (x + s * .24, y0 + .678, zb + .98), 'peint_b' if i else 'peint_v', .004) for s in (-1, 1)]; o.cyl(.012, .14, (x + .05, y0 + .70, zb + 1.0), 'galva', 8)
    # fosse et palan
    o.boite((1.1, 4.6, .02), (2.6, .4, zb + .005), 'peint_n', 0); [o.boite((.10, 4.8, .06), (2.6 + s * .60, .4, zb + .02), 'peint_j', .006) for s in (-1, 1)]
    o.profil((-1.2, y0 + .3, H - .18), (-1.2, y1 - .1, H - .18), .12, .2, 'peint_j', 'I', .012); o.boite((.3, .42, .3), (-1.2, .5, H - .46), 'peint_r', .02); o.tube([(-1.2, .5, H - .6), (-1.2, .5, 2.2)], .012, 'galva', 6); o.tube([(-1.2, .5, 2.2), (-1.2, .5, 2.1), (-1.14, .5, 2.02), (-1.2, .5, 1.95), (-1.27, .5, 2.0)], .018, 'peint_j', 6)
    for x in (-3.7, 0, 3.7):
        o.boite((1.5, .14, .07), (x, .4, H - .09), 'peint_x', .008); o.boite((1.4, .06, .02), (x, .4, H - .135), 'lueur', .002)
    for i in range(3): o.pneu(T(6.3, -2.6, zb + i * .20), .33, .20, seg=20)
    for i in range(3): fut(o, 5.6 + (i % 2) * .62, -3.7 + i * .1, zb, ('peint_b', 'peint_r', 'rouille')[i]) if i < 2 else None
    o.boite((3.4, .06, .56), (0, y1 + .16, H - .1), 'peint_c', .006); o.ecrit('atelier', 2.3, .5, T(0, y1 + .20, H - .35))

@decor('rack_travee', 'Travée de rack à épaves', reduit=(.6, .35))
def _(o):  # travée de 2,45 m, 4,2 m de profondeur ; montants à gauche seulement
    for y in (-1.75, 1.75): o.profil((-1.225, y, -.05), (-1.225, y, 5.1), .14, .16, 'peint_b', 'I', .010); o.boite((.34, .34, .03), (-1.225, y, .02), 'acier_n', .003)
    for z in (.95, 1.9, 3.5, 4.9): o.profil((-1.225, -1.75, z), (-1.225, 1.75, z), .06, .08, 'peint_b', 'O')
    o.tube([(-1.225, -1.7, .2), (-1.225, 1.7, 1.85)], .02, 'acier_n', 6); o.tube([(-1.225, 1.7, 2.0), (-1.225, -1.7, 3.45)], .02, 'acier_n', 6)
    for z in (.32, 2.0, 3.68):
        for y in (-1.5, -.75, .75, 1.5): o.profil((-1.225, y, z), (1.225, y, z), .09, .13, 'peint_j', 'I', .009)
@decor('rack_fin', 'Montant final de rack', reduit=(.6, .35))
def _(o):
    for y in (-1.75, 1.75): o.profil((0, y, -.05), (0, y, 5.1), .14, .16, 'peint_b', 'I', .010); o.boite((.34, .34, .03), (0, y, .02), 'acier_n', .003)
    for z in (.95, 1.9, 3.5, 4.9): o.profil((0, -1.75, z), (0, 1.75, z), .06, .08, 'peint_b', 'O')
    o.tube([(0, -1.7, .2), (0, 1.7, 1.85)], .02, 'acier_n', 6)


@decor('grue_grappin', 'Grue de chantier à grappin', reduit=(.4, .1))
def _(o):
    """Pelle de manutention sur chenilles : tourelle, cabine relevée, flèche en deux parties, grappin à cinq griffes. Bras vers +Y."""
    g = o.rnd
    for s in (-1, 1):
        x = s * 1.15; n = 40; P = []; L, h = 3.6, .82
        for i in range(n):
            t = i / n * (2 * (L - h) + pi * h); a = L - h
            if t < a: p = (-a / 2 + t, 0)
            elif t < a + pi * h / 2: q = (t - a) / (h / 2); p = (a / 2 + h / 2 * sin(q), h / 2 - h / 2 * cos(q))
            elif t < 2 * a + pi * h / 2: p = (a / 2 - (t - a - pi * h / 2), h)
            else: q = (t - 2 * a - pi * h / 2) / (h / 2); p = (-a / 2 - h / 2 * sin(q), h / 2 + h / 2 * cos(q))
            P.append(p)
        for i in range(n):
            a, b = P[i], P[(i + 1) % n]; c = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); an = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
            with o.en(T(x, c[0], c[1]), R('X', an)): o.boite((.52, math.dist(a, b) * .92, .05), (0, 0, .02), 'acier_n', .008); o.boite((.52, .03, .05), (0, 0, -.02), 'acier_n', 0)
        for i in range(6): o.cyl(.17, .30, (x, -1.25 + i * .5, .23), 'fonte', 14, 'X', .02)
        for y in (-1.38, 1.38): o.cyl(.33, .28, (x, y, .41), 'fonte', 20, 'X', .02)
        o.boite((.34, 2.9, .34), (x, 0, .44), 'peint_j', .03)
    o.boite((1.9, 1.7, .4), (0, 0, .62), 'peint_j', .05); o.cyl(.72, .22, (0, 0, .92), 'acier_n', 32)
    # tourelle
    o.boite((2.5, 3.5, .22), (0, -.45, 1.14), 'acier_n', .03)
    o.loft([[(x, y, z) for x, y in ((-1.25, -2.2), (1.25, -2.2), (1.25, -.55), (-1.25, -.55))] for z in (1.25, 2.05)] + [[(x, y, 2.32) for x, y in ((-1.13, -2.02), (1.13, -2.02), (1.13, -.68), (-1.13, -.68))]], 'peint_j', haut=True)
    o.loft([[(x, y, z) for x, y in ((-1.2, -2.72), (1.2, -2.72), (1.25, -2.2), (-1.25, -2.2))] for z in (1.2, 2.15)], 'peint_n', bas=True, haut=True)
    for i in range(7): o.boite((.02, .9, .05), (1.262, -1.4, 1.45 + i * .08), 'noir', .004); o.boite((.02, .9, .05), (-1.262, -1.4, 1.45 + i * .08), 'noir', .004)
    o.cyl(.06, .6, (.7, -1.6, 2.55), 'rouille', 12); o.boite((.6, 1.3, .7), (.85, .35, 1.6), 'peint_j', .04)
    # cabine relevée
    x, y, z = -.80, .72, 1.75; o.boite((.9, 1.2, .5), (x, .5, 1.5), 'peint_j', .03); w, d, h = .96, 1.45, 1.55
    for sx in (-1, 1):
        for sy in (-1, 1): o.boite((.07, .07, h), (x + sx * (w / 2 - .035), y + sy * (d / 2 - .035), z + h / 2), 'peint_j', .012)
        o.boite((.03, d - .1, .5), (x + sx * (w / 2 - .02), y, z + .27), 'peint_j', .006); o.boite((.012, d - .13, h - .62), (x + sx * (w / 2 - .03), y, z + .55 + (h - .62) / 2), 'vitre', 0)
    o.boite((w, d, .09), (x, y, z + h), 'peint_j', .03); o.boite((w, d, .08), (x, y, z), 'peint_j', .02); o.boite((w - .13, .012, h - .16), (x, y + d / 2 - .03, z + h / 2), 'vitre', 0); o.boite((w - .13, .012, h - .7), (x, y - d / 2 + .03, z + .95), 'vitre', 0); o.boite((w - .1, .03, .55), (x, y - d / 2 + .03, z + .3), 'peint_j', .006)
    # flèche : pied (0,3 ; .3 ; 1,5), coude, pointe
    def poutre(a, b, h0, h1, l, m='peint_j'):
        a, b = Vector(a), Vector(b); d = (b - a).normalized(); n = Vector((0, -d.z, d.y)); o.loft([[(l / 2 * sx, *(p + n * hh * sn)[1:]) for sx, sn in ((-1, -.5), (1, -.5), (1, .5), (-1, .5))] for p, hh in ((a, h0), (a.lerp(b, .35), max(h0, h1) * 1.15), (b, h1))], m, bas=True, haut=True)
    A, B, C = (.12, .35, 1.55), (.12, 4.0, 6.1), (.12, 7.4, 4.6)
    with o.en(T(.12, 0, 0)):
        A, B, C = (0, .35, 1.55), (0, 4.0, 6.1), (0, 7.4, 4.6); poutre(A, B, .42, .42, .34); poutre(B, C, .40, .26, .28)
        for p, r in ((A, .16), (B, .17), (C, .11)): o.cyl(r, .5, p, 'acier_n', 18, 'X', .01)
        def verin(a, b, r):
            a, b = Vector(a), Vector(b); m_ = a.lerp(b, .58); o.tube([a, m_], r, 'peint_j', 12); o.tube([m_, b], r * .55, 'chrome_v', 10); [o.cyl(r * 1.1, .14, p, 'acier_n', 12, 'X') for p in (a, b)]
        for s in (-1, 1): verin((s * .27, .95, 1.5), (s * .27, 2.35, 3.95), .075)
        verin((0, 2.6, 5.0), (0, 4.9, 6.12), .07)
        for s in (-.10, .10): o.tube([(s, .6, 2.1), (s, 2.0, 4.05), (s, 3.9, 6.42), (s, 4.6, 6.35), (s, 7.1, 5.05), (s, 7.35, 4.5)], .018, 'gomme', 6)
        # grappin suspendu, entrouvert
        gx, gy, gz = 0, 7.4, 3.75; o.cyl(.07, .55, (gx, gy, gz + .45), 'acier_n', 12); o.cyl(.22, .30, (gx, gy, gz + .08), 'peint_j', 20, b=.02); o.cyl(.30, .16, (gx, gy, gz - .16), 'acier_n', 20, b=.02)
        for i in range(5):
            with o.en(T(gx, gy, gz - .2), R('Z', 72 * i + 10)):
                Q = [(.26, 0), (.62, -.22), (.80, -.62), (.70, -1.02), (.40, -1.30)]; W_ = [.16, .26, .28, .20, .03]
                o.loft([[(q[0] + .05, -w / 2, q[1] + .02), (q[0] + .05, w / 2, q[1] + .02), (q[0] - .05, w / 2, q[1] - .02), (q[0] - .05, -w / 2, q[1] - .02)] for q, w in zip(Q, W_)], 'fonte', bas=True, haut=True); o.tube([(.12, 0, .20), (.62, 0, -.12)], .04, 'chrome_v', 8)


@decor('presse', 'Presse à ferraille', reduit=(.45, .12))
def _(o):
    W, D, H = 5.6, 2.3, 1.35; g = o.rnd
    for x in (-2.5, 0, 2.5): o.profil((x, -D / 2 - .1, .1), (x, D / 2 + .1, .1), .2, .22, 'acier_n', 'I', .014)
    o.boite((W, D, .14), (0, 0, .29), 'peint_r', .02)
    for s in (-1, 1):
        o.boite((W, .12, H), (0, s * (D / 2 - .06), .36 + H / 2), 'peint_r', .02)
        for i in range(8): o.profil((-W / 2 + .2 + i * (W - .4) / 7, s * (D / 2 + .05), .3), (-W / 2 + .2 + i * (W - .4) / 7, s * (D / 2 + .05), .36 + H), .10, .10, 'peint_r', 'O')
        o.boite((W + .1, .24, .12), (0, s * (D / 2), .40 + H), 'peint_r', .02)
    o.boite((.14, D - .2, H), (-W / 2 + .1, 0, .36 + H / 2), 'peint_r', .02); o.boite((.3, D - .3, H - .1), (.9, 0, .36 + H / 2), 'acier_n', .02)
    for y in (-.5, .5): o.cyl(.13, 1.5, (1.8, y, 1.05), 'chrome_v', 16, 'X'); o.cyl(.2, .9, (2.35, y, 1.05), 'peint_n', 18, 'X', .02)
    with o.en(T(-.9, -D / 2 + .02, .5 + H), R('X', 62)): o.boite((3.2, 2.1, .16), (0, 1.0, .1), 'peint_r', .02); [o.boite((.14, 2.0, .16), (-1.3 + i * .65, 1.0, .24), 'peint_r', .015) for i in range(5)]
    for x in (-2.1, .3): a, b = Vector((x, -D / 2 - .16, .55)), Vector((x, -D / 2 - .5, 2.6)); o.tube([a, a.lerp(b, .6)], .09, 'peint_n', 12); o.tube([a.lerp(b, .6), b], .05, 'chrome_v', 10); o.profil(b, (x, -D / 2 + .34, 2.85), .1, .1, 'peint_r', 'O')
    # groupe hydraulique et pupitre
    o.boite((1.5, 1.4, 1.5), (3.8, .1, .85), 'peint_g', .04); o.boite((1.3, .03, 1.1), (3.8, .82, .85), 'peint_g', .02); [o.boite((1.1, .03, .05), (3.8, .84, .5 + i * .11), 'noir', .004) for i in range(7)]; o.cyl(.05, .7, (4.2, -.3, 1.9), 'rouille', 12)
    for i in range(4): o.tube([(3.05, -.3 + i * .16, .9 + i * .07), (2.9, -.3 + i * .16, 1.2), (2.7, -.4 + i * .2, 1.05)], .025, 'gomme', 6)
    o.boite((.06, .06, 1.0), (3.2, 1.3, .5), 'acier_n', .004); o.boite((.42, .24, .3), (3.2, 1.3, 1.1), 'peint_j', .02); [o.cyl(.022, .03, (3.07 + i * .09, 1.3, 1.265), m, 10) for i, m in enumerate(('peint_r', 'peint_v', 'peint_n', 'peint_n'))]
    o.nappe(lambda u, v: (2.1 - 4.6 * u, .02 + (D / 2) * 1.0 + .115, .5 + .12 * v), 1, 1, 'ecriteau', 'danger')
    for i in range(16):
        with o.en(T(g.uniform(-2.3, .5), g.uniform(-.7, .7), g.uniform(.5, 1.3)), R('Z', g.uniform(0, 180)), R('X', g.uniform(-60, 60))): o.ondule(g.uniform(.5, 1.1), g.uniform(.4, .9), T(0, 0, -.3), g.choice(['peint_c', 'rouille', 'peint_b', 'tole_g', 'peint_v']), pas=.3, amp=.03, froisse=.25, nv=4)


@decor('conteneur', 'Conteneur de vingt pieds', teinte=('tole_t',), reduit=(.5, .1))
def _(o):
    L, W, H = 6.06, 2.44, 2.59; m = 'tole_t'
    for sx in (-1, 1):
        for sy in (-1, 1): o.boite((.16, .16, H), (sx * (L / 2 - .08), sy * (W / 2 - .08), H / 2), m, .01); [o.boite((.18, .165, .12), (sx * (L / 2 - .088), sy * (W / 2 - .078), z), 'acier_n', .008) for z in (.06, H - .06)]
    for sy in (-1, 1): [o.boite((L - .3, .06, .12), (0, sy * (W / 2 - .04), z), m, .008) for z in (.09, H - .07)]; o.ondule(L - .3, H - .24, T(0, sy * (W / 2 - .06), .14), m, trap=True, pas=.278, amp=.018, froisse=.02)
    o.ondule(W - .3, H - .24, T(-L / 2 + .06, 0, .14) @ R('Z', 90), m, trap=True, pas=.25, amp=.02); [o.boite((.1, W - .3, .12), (sx * (L / 2 - .06), 0, z), m, .008) for sx in (-1, 1) for z in (.09, H - .07)]
    o.boite((L - .2, W - .2, .05), (0, 0, H - .05), m, 0); o.ondule(L - .3, W - .2, T(0, W / 2 - .1, H - .02) @ R('X', 90), m, trap=True, pas=.25, amp=.012); o.boite((L - .2, W - .2, .04), (0, 0, .13), 'bois_n', 0)
    for s in (-1, 1):
        o.boite((.05, W / 2 - .17, H - .28), (L / 2 - .07, s * (W / 4 - .08), H / 2), m, .008); [o.boite((.03, W / 2 - .3, .16), (L / 2 - .035, s * (W / 4 - .08), z), m, .01) for z in (.45, .98, 1.5, 2.05)]
        for k in (.32, .72): y = s * (W / 2 - .17) * k; o.cyl(.017, H - .2, (L / 2 + .012, y, H / 2), 'galva', 8); o.boite((.03, .22, .03), (L / 2 + .03, y - s * .08, 1.12), 'galva', .004); [o.boite((.05, .07, .05), (L / 2 + .005, y, z), 'galva', .004) for z in (.2, .9, 1.7, H - .2)]
@decor('benne', 'Benne de ferraille', teinte=('tole_t',), reduit=(.4, .1))
def _(o):
    g = o.rnd; L, W, H = 5.6, 2.35, 1.5; m = 'tole_t'
    o.boite((L - .6, W - .1, .08), (0, 0, .24), m, .01); [o.profil((-L / 2, y, .1), (L / 2, y, .1), .1, .16, 'acier_n', 'I', .012) for y in (-.5, .5)]; [o.cyl(.09, .2, (x, y, .09), 'acier_n', 12, 'Y') for x in (-L / 2 + .2, L / 2 - .2) for y in (-.75, .75)]
    for s in (-1, 1):
        o.boite((L - .3, .05, H - .2), (0, s * (W / 2 - .03), .28 + (H - .2) / 2), m, .006); o.boite((L, .10, .10), (0, s * W / 2, H + .05), m, .01); [o.profil((-L / 2 + .5 + i * (L - 1) / 6, s * (W / 2 + .03), .26), (-L / 2 + .5 + i * (L - 1) / 6, s * (W / 2 + .03), H), .08, .07, m, 'O') for i in range(7)]
    for s in (-1, 1): o.boite((.05, W, H - .15), (s * (L / 2 - .1), 0, .25 + (H - .15) / 2), m, .006); o.boite((.10, W, .10), (s * (L / 2 - .08), 0, H + .05), m, .01)
    o.tas(1.9, .55, 'rouille', (0, 0, H - .42), 26, 7, .7, (1.32, .55)); debris(o, 46, lambda: (g.uniform(-2.3, 2.3), g.uniform(-.85, .85), H - .12 + g.uniform(0, .38)))



@decor('tas_ferraille', 'Montagne de ferraille', reduit=(.35, .07))
def _(o):
    g = o.rnd; Rr, H = 3.4, 2.3; o.tas(Rr, H, 'rouille', n=34, rang=12, bosse=.7, p=1.3)
    def pos(): a = g.uniform(0, 6.283); q = math.sqrt(g.random()) * .97; return (Rr * q * cos(a), Rr * q * sin(a), H * (1 - q ** 1.3) + g.uniform(-.05, .28))
    debris(o, 190, pos, 1.15)
@decor('tas_ferraille2', 'Tas de tôles', reduit=(.35, .07))
def _(o):
    g = o.rnd; Rr, H = 2.2, 1.3; o.tas(Rr, H, 'rouille', n=28, rang=9, bosse=.7, p=1.3)
    def pos(): a = g.uniform(0, 6.283); q = math.sqrt(g.random()) * .97; return (Rr * q * cos(a), Rr * q * sin(a), H * (1 - q ** 1.3) + g.uniform(-.05, .22))
    debris(o, 90, pos)


@decor('tas_pneus', 'Tas de pneus', reduit=(.42, .10))
def _(o):
    """Tas trié : couronne de pneus à plat, puis pneus de biais posés sur les précédents."""
    g = o.rnd
    for e, (n, r) in enumerate(((13, 1.62), (8, .95), (1, 0.))):
        for i in range(n):
            a = 2 * pi * i / n + e; R_ = g.uniform(.29, .34)
            with o.en(T(r * cos(a) + g.uniform(-.05, .05), r * sin(a) + g.uniform(-.05, .05), g.uniform(0, .02)), R('Z', g.uniform(0, 90))): o.pneu(T(0, 0, 0), R_, .19, seg=18)
    for e, (n, r, z) in enumerate(((12, 1.50, .20), (7, .85, .22), (10, 1.18, .42), (4, .42, .44), (7, .82, .64), (4, .42, .84), (1, .05, 1.02))):
        for i in range(n):
            a = 2 * pi * i / n + e * .7 + g.uniform(-.1, .1); R_ = g.uniform(.29, .34)
            with o.en(T(r * cos(a), r * sin(a), z + g.uniform(-.02, .05)), R('Z', math.degrees(a)), R('Y', g.uniform(6, 26))): o.pneu(Matrix(), R_, .19, seg=18)
@decor('pile_pneus', 'Piles de pneus', reduit=(.42, .10))
def _(o):
    g = o.rnd
    for x, n, R_ in ((-.72, 6, .33), (0, 7, .32), (.72, 5, .34)):
        z = 0
        for i in range(n): l = g.uniform(.17, .20); o.pneu(T(x + g.uniform(-.035, .035), g.uniform(-.035, .035), z) @ R('Z', g.uniform(0, 90)), R_, l, seg=22, jante='acier_g' if g.random() < .15 else None); z += l - .004
@decor('pile_pneus_pl', 'Pneus de camion', reduit=(.42, .10))
def _(o):
    g = o.rnd
    for x, n in ((-.55, 3), (.55, 4)):
        for i in range(n): o.pneu(T(x + g.uniform(-.04, .04), g.uniform(-.04, .04), i * .275), .50, .28, seg=26)
@decor('bac_jantes', 'Caisse de jantes', reduit=(.42, .12))
def _(o):
    g = o.rnd; W, D, H = 1.25, 1.0, .82
    for x in (-W / 2, W / 2):
        for y in (-D / 2, D / 2): o.boite((.05, .05, H + .12), (x, y, H / 2 + .06), 'peint_b', .005)
    for z in (.14, .36, .58, .82):
        for y in (-D / 2, D / 2): o.boite((W, .03, .035), (0, y, z), 'peint_b', .003)
        for x in (-W / 2, W / 2): o.boite((.03, D, .035), (x, 0, z), 'peint_b', .003)
    for i in range(9): [o.cyl(.005, H - .14, (-W / 2 + W * (i + .5) / 9, y, H / 2 + .07), 'galva', 5) for y in (-D / 2, D / 2)]
    o.boite((W, D, .03), (0, 0, .13), 'bois_g', 0)
    for i in range(20):
        c = i // 5
        with o.en(T(g.uniform(-.36, .36), g.uniform(-.26, .26), .17 + c * .17 + g.uniform(0, .05)), R('Z', g.uniform(0, 360)), R('X', g.uniform(-28, 28))): o.jante(Matrix(), g.uniform(.17, .21), .15, g.choice(['acier_g', 'alu_v', 'rouille', 'acier_n', 'peint_j']), 16)
@decor('tas_jantes', 'Tas de jantes', reduit=(.42, .12))
def _(o):
    g = o.rnd
    for z, n, r in ((0, 13, 1.05), (0, 7, .5), (0, 1, 0), (.15, 9, .72), (.16, 4, .28), (.30, 5, .42), (.44, 2, .16)):
        for i in range(n):
            a = 2 * pi * i / n + z * 9 + g.uniform(-.1, .1)
            with o.en(T(r * cos(a), r * sin(a), z + .01), R('Z', math.degrees(a)), R('Y', g.uniform(0, 24) if z else g.uniform(0, 5))): o.jante(Matrix(), g.uniform(.17, .21), .15, g.choice(['acier_g', 'alu_v', 'rouille', 'acier_n', 'acier_g']), 16)
@decor('palette', 'Palette', reduit=(.7, .4))
def _(o):
    for i in range(7): o.boite((.10, .80, .022), (-.55 + i * 1.1 / 6, 0, .133), 'bois_g', .003)
    for y in (-.35, 0, .35): o.boite((1.2, .10, .02), (0, y, .011), 'bois_g', .003); [o.boite((.12, .10, .10), (x, y, .072), 'bois_g', .004) for x in (-.53, 0, .53)]
@decor('futs', 'Fûts d’huile usée', reduit=(.5, .15))
def _(o): [fut(o, x, y, 0, m) for x, y, m in ((-.32, 0, 'peint_b'), (.32, .04, 'rouille'), (0, -.55, 'peint_v'))]
@decor('mat_projecteur', 'Mât à projecteurs', reduit=(.5, .25))
def _(o):
    o.boite((.7, .7, .6), (0, 0, .0), 'beton', .03); o.cyl(.085, 7.6, (0, 0, 4.0), 'galva', 14, r2=.055); o.profil((-.75, 0, 7.75), (.75, 0, 7.75), .06, .06, 'galva', 'O')
    for s in (-1, 1):
        with o.en(T(s * .5, .12, 7.62), R('X', 38)): o.boite((.42, .16, .34), (0, 0, 0), 'peint_n', .02); o.boite((.36, .012, .28), (0, .088, 0), 'lueur', .002)
    for i in range(14): o.boite((.03, .16, .02), (0, .12, 2.2 + i * .35), 'galva', .002)
@decor('auvent_pieces', 'Appentis à pièces', teinte=('tole_t',), reduit=(.5, .15), pieces=1)
def _(o):
    """Abri 6 × 2,6 m, ouvert vers +Y, rayonnages au fond."""
    W, D = 6.0, 2.6
    for x in (-3, 0, 3): o.profil((x, -D / 2, -.4), (x, -D / 2, 2.35), .1, .1, 'bois_n', 'O'); o.profil((x, D / 2, -.4), (x, D / 2, 2.75), .1, .1, 'bois_n', 'O'); o.profil((x, -D / 2 - .1, 2.42), (x, D / 2 + .2, 2.83), .08, .14, 'bois_n', 'O')
    for i in range(4): y = -D / 2 + .1 + i * .8; o.profil((-W / 2 - .15, y, 2.54 + .137 * i * .92), (W / 2 + .15, y, 2.54 + .137 * i * .92), .06, .07, 'bois_n', 'O')
    an = math.degrees(math.atan2(.41, D + .3))
    with o.en(T(0, D / 2 + .3, 2.94), R('X', 90 + an)):
        for k in range(6): o.ondule(1.10, 3.05, T(-2.625 + k * 1.05, .006 * (k % 2), -3.05) @ T(0, 0, 0), 'tole_t' if k % 3 else 'rouille', pas=.12, amp=.018, froisse=.02)
    for i in range(5): o.planche_((-W / 2, -D / 2 - .07, .25 + i * .46), (W / 2, -D / 2 - .07, .25 + i * .46), .43, .025, 'bois_g')
    for sx in (-1, 1): [o.planche_((sx * (W / 2 + .07), -D / 2, .25 + i * .46), (sx * (W / 2 + .07), D / 2 * .6, .25 + i * .46), .43, .025, 'bois_g') for i in range(4)]


from pieces_casse import *   # éléments qui empruntent aux véhicules

if __name__ == '__main__': exporte_lot('casse', 'Casse automobile')
