"""Équipement des lieux : station, garage, motel, pension, café, embarcadère, poste électrique, ferme."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *
from communs import *


def enseigne(cle, label, rects, w, h, haut, m='peint_c'):
    @decor(cle, label, reduit=(.5, .25))
    def _(o):
        for x in (-w / 2 + .25, w / 2 - .25): o.profil((x, 0, -.7), (x, 0, haut + h), .12, .12, 'acier_g', 'O'); o.boite((.45, .45, .4), (x, 0, -.12), 'beton', .02)
        o.boite((w, .16, h), (0, 0, haut + h / 2), m, .02); [o.boite((w + .06, .20, .06), (0, 0, haut + z), 'acier_n', .008) for z in (0, h)]; z = haut + h - .06
        for r, hr, lr in rects: z -= hr; [o.ecrit(r, lr, hr - .06, T(0, s * .088, z + .03) @ R('Z', 0 if s > 0 else 180)) for s in (-1, 1)]
        o.tube([(-w / 2 + .3, .1, haut + h + .02), (-w / 2 + .3, .45, haut + h + .22)], .014, 'acier_n', 6); o.tube([(w / 2 - .3, .1, haut + h + .02), (w / 2 - .3, .45, haut + h + .22)], .014, 'acier_n', 6); [o.boite((.22, .12, .06), (s * (w / 2 - .3), .47, haut + h + .21), 'lueur', .01) for s in (-1, 1)]
enseigne('enseigne_station', 'Mât de station', (('station', .9, 2.3), ('prix', 1.35, 1.9)), 2.6, 2.4, 3.2)
enseigne('enseigne_motel', 'Enseigne de motel', (('motel', 1.25, 3.4), ('libre', .55, 2.0)), 3.8, 1.95, 3.4, 'peint_v')
enseigne('enseigne_garage', 'Enseigne de garage', (('garage', 1.1, 4.4), ('mecanique', .5, 3.2)), 4.8, 1.7, 3.2)
enseigne('enseigne_bac', 'Panneau de l’embarcadère', (('bac', .95, 2.6),), 2.9, 1.08, 1.7, 'peint_b')
enseigne('enseigne_vente', 'Vente à la ferme', (('vente', .62, 1.2),), 1.4, .75, .9, 'cp')
for _k, _r, _w, _h in (('garage', 'garage', 4.6, .95), ('mecanique', 'mecanique', 2.6, .5), ('pension', 'pension', 3.0, .62), ('cafe', 'cafe', 2.6, .62), ('relais', 'relais', 3.0, .62), ('danger', 'danger', .42, .42)):
    @decor('bandeau_' + _k, 'Bandeau ' + _k, reduit=(.6, .4), mural=1)
    def _(o, r=_r, w=_w, h=_h): o.boite((w + .12, .05, h + .12), (0, .085, h / 2), 'bois_f' if r != 'danger' else 'acier_g', .012); o.ecrit(r, w, h, T(0, .118, 0)); [o.cyl(.012, .06, (s * w * .42, .03, h / 2), 'acier_n', 8, 'Y') for s in (-1, 1)]
for _i in range(1, 13):
    @decor(f'numero_{_i}', f'Numéro {_i}', reduit=(.6, .5), mural=1)
    def _(o, i=_i): o.boite((.20, .03, .20), (0, .066, .10), 'peint_n', .004); o.ecrit(f'n{i}', .18, .18, T(0, .084, .01))


@decor('pompe', 'Pompe à essence', teinte=('peint_r',), reduit=(.45, .12))
def _(o):
    o.boite((.78, .50, .10), (0, 0, .05), 'beton', .01); o.boite((.66, .42, 1.12), (0, 0, .66), 'peint_r', .035, 2); o.boite((.70, .46, .42), (0, 0, 1.43), 'peint_c', .05, 2); [o.boite((.54, .012, .28), (0, s * .234, 1.44), 'noir', .004) for s in (-1, 1)]; [o.boite((.16, .008, .07), (-.16 + i * .17, s * .243, 1.44), 'papier', 0) for i in range(3) for s in (-1, 1)]; o.boite((.62, .38, .05), (0, 0, 1.665), 'chrome_v', .012)
    for s in (-1, 1): o.boite((.05, .16, .22), (s * .355, .02, 1.05), 'noir', .01); o.tube([(s * .37, .02, 1.14), (s * .40, .06, 1.02), (s * .39, .14, .96)], .017, 'chrome_v', 8); o.lisse([(s * .37, .0, .98), (s * .50, .02, .55), (s * .46, .10, .22), (s * .40, .06, .55), (s * .34, -.05, .82)], .014, 'gomme', 8)
@decor('ilot_pompes', 'Îlot de distribution', reduit=(.6, .3))
def _(o): o.boite((4.6, 1.1, .30), (0, 0, .02), 'beton', .05, 3); [o.cyl(.06, .95, (s * 2.15, y, .60), 'peint_j', 12, b=.02) for s in (-1, 1) for y in (-.38, .38)]; o.boite((.35, .35, .75), (0, 0, .54), 'peint_x', .02); o.boite((.30, .02, .3), (0, .18, .65), 'noir', .004)
@decor('auvent_station', 'Auvent de station', teinte=('peint_r',), reduit=(.5, .15), pieces=1)
def _(o):
    W, D, H = 9.0, 6.4, 4.7
    for x in (-3.0, 3.0): o.boite((.30, .30, H), (x, 0, H / 2), 'peint_x', .02); o.boite((.50, .50, .30), (x, 0, .10), 'beton', .03); o.boite((.34, D - 1.2, .22), (x, 0, H - .02), 'acier_g', .01)
    o.boite((W, D, .10), (0, 0, H + .14), 'peint_x', .01); o.boite((W - .3, D - .3, .10), (0, 0, H + .50), 'zinc', .01)
    for s in (-1, 1): o.boite((W + .1, .08, .62), (0, s * D / 2, H + .36), 'peint_c', .012); o.boite((W + .12, .02, .16), (0, s * (D / 2 + .06), H + .22), 'peint_r', .004); o.boite((.08, D + .1, .62), (s * W / 2, 0, H + .36), 'peint_c', .012); o.boite((.02, D + .12, .16), (s * (W / 2 + .06), 0, H + .22), 'peint_r', .004); o.ecrit('station', 2.4, .5, T(0, s * (D / 2 + .075), H + .30) @ R('Z', 0 if s > 0 else 180))
    [o.boite((1.4, .28, .05), (x, y, H + .07), 'lueur', .008) for x in (-2.6, 0, 2.6) for y in (-1.7, 1.7)]


@decor('escalier_droit', 'Escalier intérieur', reduit=(.6, .3), pieces=1)
def _(o):  # monte vers +Y : 17 marches, 2,95 m, départ y = 0, arrivée y = 4,25 ; ajusté à la hauteur d'étage par l'échelle verticale
    n, H, G = 17, 2.95, .25; h = H / n
    for i in range(n): o.boite((.98, G + .03, .036), (0, i * G + G / 2, (i + 1) * h - .018), 'chene_h', .006); o.boite((.96, .02, h - .03), (0, i * G + .012, i * h + h / 2 - .015), 'bois_b', 0)
    for s in (-1, 1): o.profil((s * .50, -.05, .02), (s * .50, n * G, H - .04), .04, .28, 'chene_h', 'O'); o.boite((.08, .08, 1.08), (s * .50, .04, .54), 'chene_h', .01); o.boite((.08, .08, 1.05), (s * .50, n * G - .02, H + .42), 'chene_h', .01); o.profil((s * .50, .04, 1.02), (s * .50, n * G - .02, H + .92), .06, .05, 'chene_h', 'O'); [o.boite((.03, .03, .86), (s * .50, i * G + G / 2, (i + 1) * h + .43), 'bois_b', .004) for i in range(n)]
@decor('garde_palier', 'Garde-corps de palier', reduit=(.6, .3))
def _(o): o.boite((1.0, .06, .05), (0, 0, 1.0), 'chene_h', .012); o.boite((1.0, .05, .05), (0, 0, .10), 'chene_h', .006); [o.boite((.03, .03, .88), (-.44 + i * .125, 0, .55), 'bois_b', .004) for i in range(8)]
@decor('lit', 'Lit de chambre', teinte=('siege_r',), reduit=(.5, .15))
def _(o): o.boite((1.44, .06, 1.02), (0, -1.0, .51), 'chene_h', .02, 2); o.boite((1.44, .05, .50), (0, 1.0, .25), 'chene_h', .02, 2); [o.boite((.04, 1.95, .18), (s * .70, 0, .28), 'chene_h', .008) for s in (-1, 1)]; o.coussin((1.36, 1.92, .22), (0, 0, .44), 'papier', .06, .02); o.coussin((1.46, 1.35, .10), (0, .30, .555), 'siege_r', .05, .02); [o.coussin((.58, .38, .14), (s * .34, -.72, .60), 'papier', .06, .04) for s in (-1, 1)]
@decor('chevet', 'Chevet et lampe', reduit=(.5, .2))
def _(o): o.boite((.42, .36, .50), (0, 0, .27), 'chene_h', .01); o.boite((.36, .015, .17), (0, .185, .38), 'chene_h', .006); o.cyl(.05, .16, (0, 0, .60), 'terre_cuite', 14, r2=.03); o.cyl(.12, .16, (0, 0, .76), 'lueur', 18, r2=.08)
@decor('armoire', 'Armoire', reduit=(.5, .2))
def _(o): o.boite((1.15, .55, 2.0), (0, 0, 1.0), 'chene_h', .012); [o.boite((.53, .02, 1.75), (s * .28, .285, 1.02), 'chene_h', .012) for s in (-1, 1)]; [o.boite((.38, .02, .70), (s * .28, .300, z), 'chene_h', .012) for s in (-1, 1) for z in (.62, 1.46)]; o.boite((1.25, .62, .07), (0, .01, 2.02), 'chene_h', .02); [o.boule(.018, (s * .06, .315, 1.02), 'rouille', 8, 6) for s in (-1, 1)]
@decor('comptoir', 'Comptoir', reduit=(.5, .15))
def _(o):
    g = o.rnd; o.boite((3.2, .62, .05), (0, 0, 1.06), 'chene_h', .015); o.boite((3.1, .05, 1.0), (0, .22, .52), 'bois_f', .006); [o.boite((.70, .02, .72), (-1.15 + i * .77, .255, .55), 'bois_f', .02) for i in range(4)]; [o.boite((.05, .5, 1.0), (s * 1.53, 0, .52), 'bois_f', .006) for s in (-1, 1)]; o.boite((3.0, .45, .03), (0, -.02, .55), 'cp', .004); o.tube([(-1.5, .34, .20), (1.5, .34, .20)], .02, 'rouille', 10)
    o.boite((.62, .46, .42), (.85, -.02, 1.30), 'chrome_v', .03); [o.cyl(.03, .07, (.70 + i * .3, .24, 1.22), 'noir', 10) for i in range(2)]; o.boite((.34, .34, .22), (-.9, 0, 1.2), 'peint_n', .02); [o.cyl(.035, .06, (-.2 + i * .09, -.05, 1.115), 'papier', 12) for i in range(5)]
@decor('poteau_galerie', 'Poteau de galerie', reduit=(.6, .4))
def _(o): o.boite((.13, .13, 2.75), (0, 0, 1.32), 'bois_b', .01); o.boite((.24, .24, .16), (0, 0, .03), 'pierre_t', .015); [o.profil((s * .05, 0, 2.05), (s * .5, 0, 2.55), .06, .07, 'bois_b', 'O') for s in (-1, 1)]
@decor('table_cafe', 'Table et chaises', reduit=(.5, .15))
def _(o):
    o.cyl(.36, .035, (0, 0, .74), 'chene_h', 28, b=.006); o.cyl(.03, .70, (0, 0, .37), 'fonte', 12); o.cyl(.22, .03, (0, 0, .02), 'fonte', 20, r2=.10)
    for a in (0, 180):
        with o.en(R('Z', a), T(0, -.68, 0)): o.cyl(.19, .03, (0, 0, .46), 'chene_h', 20, b=.008); [o.tube([(s * .13, t * .13, .45), (s * .17, t * .17, 0)], .012, 'bois_f', 6) for s in (-1, 1) for t in (-1, 1)]; o.lisse([(-.17, -.14, .45), (-.18, -.20, .80), (0, -.23, .90), (.18, -.20, .80), (.17, -.14, .45)], .013, 'bois_f', 8)
@decor('etagere_bar', 'Étagère à bouteilles', reduit=(.5, .15))
def _(o):
    g = o.rnd; o.boite((2.6, .03, 2.1), (0, -.13, 1.05), 'bois_f', .004); [o.boite((2.6, .28, .03), (0, 0, z), 'chene_h', .004) for z in (.05, .85, 1.25, 1.62, 1.98)]
    for z in (.865, 1.265, 1.635): [(lambda x, r, h, m: (o.cyl(r, h, (x, g.uniform(-.04, .06), z + h / 2), m, 10), o.cyl(r * .4, .07, (x, 0, z + h + .03), m, 8)))(-1.2 + i * .105, g.uniform(.026, .036), g.uniform(.15, .22), g.choice(['peint_v', 'feu_o', 'papier', 'terre_cuite', 'peint_n', 'opt'])) for i in range(23)]
@decor('etabli_garage', 'Établi de garage', reduit=(.45, .12))
def _(o): etabli(o, 3.6)
@decor('servante', 'Servante d’outils', teinte=('peint_r',), reduit=(.5, .2))
def _(o): o.boite((.72, .46, .74), (0, 0, .50), 'peint_r', .015); [o.boite((.66, .016, .10), (0, .238, .22 + i * .13), 'peint_r', .006) for i in range(5)]; [o.boite((.50, .02, .015), (0, .252, .25 + i * .13), 'chrome_v', .003) for i in range(5)]; o.boite((.74, .48, .03), (0, 0, .89), 'noir', .008); [o.cyl(.06, .04, (s * .28, t * .16, .06), 'gomme', 12, 'X') for s in (-1, 1) for t in (-1, 1)]


# --- eau
@decor('ponton', 'Travée de ponton', reduit=(.5, .2))
def _(o):  # 3 m de long (Y), 2,2 m de large, platelage à z = 0
    [o.profil((x, -1.5, -.12), (x, 1.5, -.12), .10, .18, 'bois_n', 'O') for x in (-.95, 0, .95)]; [o.boite((2.2, .135, .04), (0, -1.43 + i * .1505, -.02), 'bois_g', .005) for i in range(20)]; [o.cyl(.11, 4.6, (s * 1.12, -1.2, -1.7), 'bois_n', 14, r2=.10) for s in (-1, 1)]; o.boite((2.5, .10, .18), (0, -1.2, -.30), 'bois_n', .008); [o.cyl(.115, .03, (s * 1.12, -1.2, .61), 'galva', 14) for s in (-1, 1)]
@decor('bitte', 'Bitte d’amarrage', reduit=(.6, .3))
def _(o): o.tourne((0, 0, 0), 1, [(.20, 0), (.20, .03), (.10, .06), (.085, .24), (.15, .30), (.15, .36), (.06, .40), (0, .40)], 'fonte', 20)
@decor('barriere', 'Barrière levante', reduit=(.5, .2))
def _(o): o.boite((.32, .28, 1.05), (0, 0, .52), 'peint_j', .03); o.boite((.38, .34, .05), (0, 0, 1.07), 'peint_n', .01); [o.boite((.60, .04, .10), (.45 + i * .62, .20, .92), 'peint_r' if i % 2 else 'peint_x', .006) for i in range(8)]; o.boite((.7, .10, .24), (-.45, .20, .92), 'fonte', .02); o.boite((.10, .10, .86), (5.2, .20, .43), 'acier_g', .006)

# --- poste électrique
@decor('transformateur', 'Transformateur', reduit=(.45, .12))
def _(o):
    o.boite((3.4, 2.6, .5), (0, 0, .0), 'beton', .03); o.boite((2.2, 1.3, 1.7), (0, 0, 1.12), 'peint_g', .04); o.boite((2.3, 1.4, .08), (0, 0, 2.0), 'peint_g', .02)
    for s in (-1, 1): [o.boite((.035, .42, 1.35), (-.95 + i * .135, s * .90, 1.15), 'peint_g', .006) for i in range(15)]; [o.tube([(-1.0, s * .9, z), (1.0, s * .9, z)], .05, 'peint_g', 10) for z in (.55, 1.75)]
    o.cyl(.26, 1.7, (0, -.35, 2.62), 'peint_g', 20, 'X', .02); [o.boite((.06, .3, .4), (s * .6, -.35, 2.25), 'peint_g', .006) for s in (-1, 1)]
    for i in range(3):
        x = -.7 + i * .7; [o.cyl(.11 if k % 2 else .075, .05, (x, .30, 2.07 + k * .05), 'terre_cuite', 14) for k in range(13)]; o.cyl(.02, .2, (x, .30, 2.80), 'chrome_v', 8)
    o.boite((.5, .3, .8), (1.3, .2, 1.0), 'peint_g', .02); o.ecrit('danger', .36, .36, T(-.6, .66, 1.2))
@decor('portique', 'Portique électrique', reduit=(.45, .15))
def _(o):
    H, W = 7.2, 6.0
    def treillis(a, b, n, l=.36):
        a, b = Vector(a), Vector(b); d = b - a; q = d.to_track_quat('X', 'Z').to_matrix().to_4x4(); L = d.length
        with o.en(T(*a), q):
            C = [(s * l / 2, t * l / 2) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; [o.profil((0, y, z), (L, y, z), .05, .05, 'galva', 'L', .006) for y, z in C]
            for i in range(n):
                x0, x1 = L * i / n, L * (i + 1) / n
                for k in range(4): p, r = C[k], C[(k + 1) % 4]; o.tube([(x0, *(p if i % 2 else r)), (x1, *(r if i % 2 else p))], .012, 'galva', 4)
    for s in (-1, 1): treillis((s * W / 2, 0, -.2), (s * W / 2, 0, H), 14); o.boite((.8, .8, .5), (s * W / 2, 0, -.05), 'beton', .03)
    treillis((-W / 2, 0, H - .2), (W / 2, 0, H - .2), 12)
    for i in range(3): x = -2 + i * 2; [o.cyl(.12 if k % 2 else .06, .045, (x, 0, H - .5 - k * .045), 'terre_cuite', 12) for k in range(20)]; o.cyl(.015, .12, (x, 0, H - 1.42), 'chrome_v', 6)
@decor('armoire_electrique', 'Armoire électrique', teinte=('peint_g',), reduit=(.5, .2))
def _(o): o.boite((1.2, .5, .12), (0, 0, .06), 'beton', .01); o.boite((1.1, .42, 1.5), (0, 0, .87), 'peint_g', .015); [o.boite((.52, .02, 1.4), (s * .27, .22, .87), 'peint_g', .006) for s in (-1, 1)]; o.boite((1.2, .52, .05), (0, 0, 1.64), 'peint_g', .012); [o.boite((.3, .012, .012), (s * .27, .235, 1.40 + i * .03), 'noir', 0) for s in (-1, 1) for i in range(4)]; o.ecrit('danger', .22, .22, T(-.27, .236, .95))
@decor('cloture_grille', 'Clôture grillagée', reduit=(.6, .25))
def _(o):
    o.cyl(.03, 2.7, (-1.25, 0, .85), 'galva', 10); [o.cyl(.004, 2.5, (0, 0, z), 'galva', 4, 'X') for z in [.06 + i * .10 for i in range(20)]]; [o.cyl(.004, 1.95, (-1.2 + i * .10, 0, 1.03), 'galva', 4) for i in range(25)]; [o.cyl(.012, 2.5, (0, 0, z), 'galva', 6, 'X') for z in (.06, 1.0, 2.0)]; [o.tube([(-1.25, 0, 2.15), (-1.25, .22, 2.40)], .018, 'galva', 6)]; [o.cyl(.005, 2.5, (0, .06 + i * .07, 2.22 + i * .08), 'galva', 4, 'X') for i in range(3)]
@decor('portail_grille', 'Portillon grillagé', reduit=(.6, .25))
def _(o):
    for s in (-1, 1): o.boite((.09, .09, 2.8), (s * 1.75, 0, .9), 'galva', .006); L = 1.7; [o.profil((s * .02, 0, z), (s * 1.68, 0, z), .04, .04, 'galva', 'O') for z in (.12, 1.1, 2.05)]; [o.profil((s * x, 0, .12), (s * x, 0, 2.05), .04, .04, 'galva', 'O') for x in (.04, 1.66)]; [o.cyl(.004, 1.9, (s * (.12 + i * .1), 0, 1.08), 'galva', 4) for i in range(16)]; [o.cyl(.004, 1.6, (s * .85, 0, .2 + i * .1), 'galva', 4, 'X') for i in range(19)]
    o.boite((.36, .02, .36), (.85, .05, 1.35), 'acier_g', .004); o.ecrit('danger', .32, .32, T(.85, .064, 1.19))

# --- ferme
@decor('silo', 'Silo à grain', reduit=(.45, .12))
def _(o):
    rr, H = 1.7, 6.2; n = 48
    for k in range(7): o.tour([(rr, .9 + k * .88), (rr + .02, .95 + k * .88), (rr, 1.0 + k * .88), (rr, 1.76 + k * .88)], 'tole_g', n)
    o.tour([(rr + .06, .9 + 6.14), (rr + .06, 7.10), (.35, 8.0), (.35, 8.12), (0, 8.18)], 'tole_g', n); o.tour([(.28, .55), (.30, .60), (rr, .92)], 'tole_g', n)
    for i in range(6): a = i * pi / 3; o.profil((rr * cos(a), rr * sin(a), -.2), (rr * cos(a), rr * sin(a), 1.3), .12, .12, 'galva', 'I', .01); o.profil((rr * cos(a), rr * sin(a), .2), (rr * cos(a + pi / 3), rr * sin(a + pi / 3), .85), .05, .05, 'galva', 'L', .006)
    [o.boite((.03, .03, 6.6), (s * .2, rr + .16, 3.8), 'galva', 0) for s in (-1, 1)]; [o.cyl(.011, .4, (0, rr + .16, .7 + i * .3), 'galva', 6, 'X') for i in range(22)]; o.boite((3.9, 3.9, .3), (0, 0, -.06), 'beton', .03)
@decor('botte_ronde', 'Bottes de foin', teinte=('corde',), reduit=(.5, .2))
def _(o):
    g = o.rnd
    for x, z, y in ((-.72, .62, 0), (.72, .62, .1), (0, 1.80, .05)):
        with o.en(T(x, y, z), R('Y', g.uniform(0, 90))): o.nappe(lambda u, v: ((.62 + .025 * noise.noise(Vector((cos(u * 6.283) * 5, sin(u * 6.283) * 5, v * 6 + x)))) * cos(-u * 6.283), 1.25 * (v - .5), (.62 + .025 * noise.noise(Vector((cos(u * 6.283) * 5, sin(u * 6.283) * 5, v * 6 + x)))) * sin(-u * 6.283)), 28, 8, 'corde'); [o.nappe(lambda u, v, s=s: (.62 * v * cos(u * 6.283 * -s), s * (.625 - .02 * v), .62 * v * sin(u * 6.283 * -s)), 28, 5, 'corde') for s in (-1, 1)]
@decor('abreuvoir', 'Abreuvoir de pierre', reduit=(.6, .3))
def _(o): L, W, H = 2.2, .85, .62; [o.boite((L, .12, H), (0, s * (W / 2 - .06), H / 2), 'pierre_t', .025) for s in (-1, 1)]; [o.boite((.14, W - .24, H), (s * (L / 2 - .07), 0, H / 2), 'pierre_t', .02) for s in (-1, 1)]; o.boite((L - .2, W - .2, .1), (0, 0, .06), 'pierre_t', 0); o.boite((L - .27, W - .23, .01), (0, 0, H - .10), 'vitre_s', 0); o.boite((.3, .3, 1.25), (-L / 2 - .05, 0, .62), 'pierre_t', .03); o.tube([(-L / 2 + .05, 0, 1.0), (-L / 2 + .28, 0, 1.0), (-L / 2 + .33, 0, .92)], .022, 'galva', 8)
@decor('barriere_bois', 'Clôture de bois', reduit=(.6, .3))
def _(o): o.cyl(.065, 1.75, (-1.25, 0, .45), 'bois_g', 10); [o.planche_((-1.28, .07, z), (1.28, .07, z), .13, .03, 'bois_g') for z in (.42, .80, 1.18)]
@decor('mur_soutenement', 'Mur de soutènement', reduit=(.6, .4))
def _(o): o.boite((2.0, .45, 2.0), (0, 0, -1.0), 'moellon', .02); o.boite((2.0, .55, .10), (0, 0, .05), 'beton', .02)

if __name__ == '__main__': exporte_lot('lieux', 'Équipement des lieux')
