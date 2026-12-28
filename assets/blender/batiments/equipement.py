"""Équipement d'atelier et de chambre : ce qui remplit le garage et le motel. Mural : dos à y = 0, face vers +Y."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *
from communs import *
H['neon'] = ('#fff1d8', 0, .4, None, 1, 0, 3); outils2.MATS['neon'] = ('#fff1d8', 0, .4, {}); H['email'] = ('#e9e6dc', 0, .22, 'grain', .8, 0); outils2.MATS['email'] = ('#e9e6dc', 0, .22, {})


# --- atelier
@decor('compresseur', 'Compresseur d’atelier', teinte=('peint_r',), reduit=(.4, .12))
def _(o):
    o.cyl(.24, 1.05, (0, 0, .42), 'peint_r', 24, 'X', b=.05); [o.boule(.24, (s * .52, 0, .42), 'peint_r', 20, 10, (.42, 1, 1)) for s in (-1, 1)]; [o.boite((.06, .36, .20), (s * .36, 0, .12), 'acier_n', .008) for s in (-1, 1)]; [o.cyl(.09, .05, (-.36, s * .2, .09), 'gomme', 16, 'Y') for s in (-1, 1)]
    o.boite((.80, .30, .03), (0, 0, .675), 'acier_n', .006); o.cyl(.12, .34, (-.22, 0, .82), 'acier_g', 18, 'X'); [o.cyl(.128, .012, (-.36 + i * .04, 0, .82), 'acier_g', 18, 'X') for i in range(8)]; o.boite((.20, .20, .16), (.20, 0, .77), 'fonte', .02); [o.cyl(.06, .16, (.20, s * .07, .92), 'fonte', 12) for s in (-1, 1)]; [o.cyl(.085, .008, (.20, 0, .86 + i * .028), 'fonte', 14) for i in range(5)]
    o.boite((.56, .05, .36), (0, .19, .85), 'peint_n', .02); o.tube([(.20, -.10, .95), (.42, -.14, .92), (.46, -.12, .64)], .014, 'zinc', 8); o.cyl(.035, .02, (.30, .10, .72), 'papier', 14, 'Y'); o.lisse([(.56, .1, .5), (.70, .2, .2), (.62, .34, .03), (.30, .38, .03), (.1, .34, .03)], .012, 'noir', 8)
@decor('panneau_outils', 'Panneau d’outils', reduit=(.5, .2), mural=1)
def _(o):
    g = o.rnd; o.boite((2.4, .03, 1.1), (0, .035, .55), 'cp', .004); [o.boite((2.44, .045, .05), (0, .035, z), 'bois_f', .006) for z in (0, 1.1)]
    for i in range(9): h = .16 + i * .028; x = -1.08 + i * .105; o.boite((.018, .010, h), (x, .066, .95 - h / 2), 'chrome_v', .003); [o.cyl(.020, .012, (x, .066, .95 - k), 'chrome_v', 10, 'Y') for k in (0, h)]
    for i in range(6): x = .02 + i * .10; o.cyl(.009, .16, (x, .066, .84), 'chrome_v', 8); o.cyl(.018, .10, (x, .066, .95), g.choice(['peint_r', 'peint_j', 'noir']), 10)
    for x, m in ((.75, 'bois_t'), (.90, 'bois_f'), (1.05, 'bois_t')): o.boite((.028, .024, .30), (x, .070, .76), m, .008); o.boite((.13, .04, .045), (x, .075, .93), 'fonte', .008)
    [o.tube([(-1.0 + i * .22, .066, .50), (-.96 + i * .22, .066, .40), (-1.0 + i * .22, .066, .24)], .010, 'peint_r', 6) for i in range(4)]; [o.tube([(-.96 + i * .22, .066, .50), (-1.0 + i * .22, .066, .40), (-.96 + i * .22, .066, .24)], .010, 'peint_r', 6) for i in range(4)]
    [o.cyl(.13 - i * .02, .012, (.05 + i * .01, .062 + i * .010, .34), ('acier_n', 'chrome_v')[i % 2], 20, 'Y') for i in range(2)]; o.boite((.60, .008, .05), (.75, .058, .42), 'chrome_v', .002); o.boite((.13, .03, .10), (1.08, .066, .42), 'chene_h', .012)
@decor('etagere_pieces', 'Rayonnage de pièces', reduit=(.42, .14))
def _(o):
    g = o.rnd; W = 2.2; [o.profil((x, y, 0), (x, y, 2.1), .04, .04, 'peint_b', 'L', .006) for x in (-W / 2, W / 2) for y in (-.24, .24)]; Z = (.12, .62, 1.12, 1.62, 2.06); [o.boite((W, .5, .03), (0, 0, z), 'acier_g', .004) for z in Z]
    for z in Z[:4]:
        x = -W / 2 + .06
        while x < W / 2 - .22:
            l = g.uniform(.18, .38); h = g.uniform(.14, .34); q = g.random(); c = x + l / 2
            if q < .55: o.boite((l - .02, g.uniform(.30, .42), h), (c, 0, z + .016 + h / 2), g.choice(['cp', 'cp', 'peint_x', 'peint_b', 'papier']), .008); o.boite((l * .5, .006, h * .35), (c, .225, z + .016 + h * .55), 'papier', 0)
            elif q < .72: o.cyl(min(.15, l / 2 - .02), .20, (c, 0, z + .117), 'peint_r', 16, 'Z')
            elif q < .86: [o.cyl(.05, .22, (c + s * .055, t * .09, z + .127), g.choice(['peint_j', 'peint_v', 'peint_n']), 10) for s in (-1, 1) for t in (-1, 1)]
            else: o.cyl(min(.16, l / 2), .06, (c, .02, z + .19), 'fonte', 18, 'Y'); o.cyl(.05, .10, (c, .03, z + .19), 'acier_g', 10, 'Y')
            x += l + .03
@decor('rayon_huile', 'Bidons d’huile', reduit=(.45, .16), mural=1)
def _(o):
    g = o.rnd; [o.boite((1.6, .26, .03), (0, .15, z), 'chene_h', .005) for z in (0, .42)]; [o.tube([(s * .7, .02, z - .16), (s * .7, .24, z - .02)], .012, 'acier_n', 6) for s in (-1, 1) for z in (0, .42)]
    for z in (.016, .436):
        for i in range(10): m = ('peint_r', 'peint_j', 'peint_v', 'peint_b')[(i // 3 + (z > .1) * 2) % 4]; o.boite((.12, .17, .25), (-.70 + i * .155, .15, z + .125), m, .018); o.cyl(.02, .03, (-.67 + i * .155, .15, z + .265), 'papier', 8); o.boite((.09, .006, .12), (-.70 + i * .155, .239, z + .12), 'papier', 0)
@decor('neon', 'Tube fluorescent suspendu', reduit=(.6, .4), suspendu=1)
def _(o): o.boite((1.5, .20, .05), (0, 0, .06), 'peint_x', .012); [o.boite((1.5, .012, .06), (0, s * .115, .035), 'peint_x', .004) for s in (-1, 1)]; [o.cyl(.018, 1.38, (0, s * .05, .012), 'neon', 10, 'X') for s in (-1, 1)]; [o.cyl(.005, .5, (s * .6, 0, .33), 'acier_n', 6) for s in (-1, 1)]
@decor('palan', 'Palan sur rail', reduit=(.45, .16), suspendu=1)
def _(o):
    o.profil((-2.4, 0, .12), (2.4, 0, .12), .12, .20, 'peint_j', 'I', .012); [o.boite((.10, .16, .30), (s * 2.3, 0, .34), 'acier_n', .006) for s in (-1, 1)]; [o.cyl(.05, .03, (x, s * .05, .055), 'acier_n', 12, 'Y') for x in (-.10, .10) for s in (-1, 1)]; o.boite((.34, .20, .22), (0, 0, -.16), 'peint_r', .03); o.cyl(.09, .22, (0, 0, -.16), 'acier_n', 16, 'Y')
    [o.tube([(x, 0, -.26), (x, 0, -L)], .010, 'acier_g', 6) for x, L in ((-.05, .92), (.06, .92), (.14, 1.35))]; o.boite((.12, .07, .10), (0, 0, -.96), 'peint_j', .02); o.lisse([(0, 0, -1.0), (0, 0, -1.08), (.055, 0, -1.13), (.0, 0, -1.19), (-.05, 0, -1.13)], .014, 'acier_n', 8)
@decor('cric_rouleur', 'Cric rouleur', teinte=('peint_r',), reduit=(.45, .15))
def _(o): [o.boite((.035, .62, .10), (s * .13, 0, .10), 'peint_r', .012) for s in (-1, 1)]; o.boite((.24, .10, .06), (0, -.26, .10), 'peint_r', .01); [o.cyl(.05, .04, (s * .15, y, .05), 'acier_n', 14, 'X') for s in (-1, 1) for y in (-.27, .28)]; o.profil((0, -.22, .13), (0, .24, .24), .08, .05, 'peint_r', 'O'); o.cyl(.06, .03, (0, .25, .28), 'acier_g', 16); o.tube([(0, -.26, .14), (0, -.62, .92)], .016, 'acier_g', 8); o.cyl(.02, .30, (0, -.62, .92), 'noir', 10, 'X')
@decor('bac_vidange', 'Bac de vidange', reduit=(.5, .2))
def _(o): o.tour([(0, .03), (.24, .03), (.30, .14), (.31, .14), (.25, 0), (0, 0)], 'peint_n', 24); o.cyl(.255, .01, (0, 0, .07), 'noir', 24); o.cyl(.05, .28, (.44, .05, .14), 'peint_j', 14); o.boite((.24, .16, .02), (-.46, .05, .01), 'siege_r', .008)
@decor('moteur_bequille', 'Moteur sur béquille', reduit=(.4, .14))
def _(o):
    [o.profil((s * .30, -.40, .06), (s * .10, .40, .06), .05, .05, 'peint_b', 'O') for s in (-1, 1)]; o.profil((0, .38, .06), (0, .38, .92), .07, .07, 'peint_b', 'O'); [o.cyl(.045, .03, (s * .30, -.42, .045), 'gomme', 12, 'X') for s in (-1, 1)]; o.cyl(.16, .03, (0, .32, .88), 'acier_n', 18, 'Y')
    o.boite((.34, .52, .34), (0, .02, .86), 'fonte', .03); o.boite((.28, .50, .10), (0, .02, 1.07), 'acier_g', .02); o.boite((.22, .48, .07), (0, .02, 1.15), 'peint_r', .02); o.boite((.26, .46, .12), (0, .02, .64), 'peint_n', .03); o.cyl(.11, .03, (0, -.27, .80), 'acier_n', 18, 'Y'); o.cyl(.06, .03, (.10, -.27, 1.00), 'acier_g', 14, 'Y')
    [o.tube([(.15, -.16 + i * .12, 1.0), (.27, -.16 + i * .12, .96), (.27, -.16 + i * .12, .80)], .022, 'rouille', 8) for i in range(4)]; [o.cyl(.012, .08, (-.05, -.16 + i * .12, 1.22), 'papier', 8) for i in range(4)]; o.cyl(.05, .12, (-.22, .1, .78), 'peint_j', 12, 'X')
@decor('coffret_atelier', 'Coffret électrique et câbles', reduit=(.5, .2), mural=1)
def _(o): o.boite((.55, .18, .75), (0, .10, .38), 'peint_g', .015); o.boite((.47, .015, .66), (0, .198, .38), 'peint_g', .008); o.boite((.18, .02, .10), (0, .215, .58), 'noir', .004); [o.cyl(.018, .03, (-.12 + i * .08, .22, .40), ('peint_r', 'peint_v', 'peint_j', 'peint_n')[i], 10, 'Y') for i in range(4)]; [o.tube([(-.18 + i * .12, .05, .74), (-.18 + i * .12, .05, 2.6)], .014, 'zinc', 8) for i in range(3)]; o.lisse([(.2, .1, .02), (.24, .12, -.3), (.5, .10, -.42), (.8, .06, -.1)], .012, 'noir', 8); o.boite((.10, .06, .14), (.8, .05, .0), 'peint_x', .01)
@decor('enrouleur', 'Enrouleur d’air', teinte=('peint_b',), reduit=(.45, .16), mural=1)
def _(o): o.boite((.14, .06, .34), (0, .03, .25), 'acier_n', .006); [o.cyl(.22, .02, (0, .10 + i * .14, .25), 'peint_b', 22, 'Y') for i in (0, 1)]; [o.cyl(.175, .024, (0, .125 + i * .026, .25), 'noir', 20, 'Y', b=.008) for i in range(4)]; o.cyl(.03, .22, (0, .15, .25), 'acier_g', 10, 'Y'); o.lisse([(.17, .17, .2), (.18, .17, -.3), (.14, .17, -.75)], .011, 'noir', 8); o.cyl(.02, .10, (.14, .17, -.80), 'chrome_v', 8)
@decor('pneus_mur', 'Pneus au mur', reduit=(.42, .12), mural=1)
def _(o): [o.profil((-1.15, y, z), (1.15, y, z), .04, .04, 'acier_n', 'O') for y, z in ((.10, 0), (.42, 0), (.10, .85), (.42, .85))]; [o.profil((s * 1.12, .10, z), (s * 1.12, .42, z), .04, .04, 'acier_n', 'O') for s in (-1, 1) for z in (0, .85)]; [o.boite((.05, .05, .95), (s * 1.12, .035, .42), 'acier_n', .004) for s in (-1, 1)]; [o.pneu(T(-.94 + i * .235, .26, z + .29) @ R('Y', 90) @ T(0, 0, -.09), .31, .18, seg=16) for i in range(9) for z in (.02, .87)]
for _k, _w, _h in (('prix', .50, .28), ('reglement', .48, .66), ('tension', .46, .46), ('atelier', .95, .20), ('bureau', .95, .50)):
    @decor('affiche_' + _k, 'Affiche ' + _k, reduit=(.6, .5), mural=1)
    def _(o, k=_k, w=_w, h=_h): o.boite((w + .06, .02, h + .06), (0, .014, h / 2), 'acier_g', .004); o.ecrit(k, w, h, T(0, .028, 0))
@decor('butee', 'Butée de stationnement', reduit=(.7, .5))
def _(o): o.boite((1.7, .16, .13), (0, 0, .055), 'beton_c', .03, 2); [o.boite((.22, .164, .132), (s * .5, 0, .056), 'peint_j', .03, 2) for s in (-1, 1)]
# --- chambre
@decor('lavabo', 'Lavabo et miroir', reduit=(.5, .18), mural=1)
def _(o): o.boite((.52, .40, .14), (0, .23, .80), 'email', .04, 3); o.boite((.40, .28, .02), (0, .25, .875), 'peint_x', .008); o.cyl(.02, .04, (0, .25, .89), 'chrome_v', 10); o.cyl(.075, .70, (0, .16, .37), 'email', 16, r2=.095); o.lisse([(0, .08, .87), (0, .08, 1.0), (0, .20, 1.0), (0, .21, .95)], .012, 'chrome_v', 8); [o.cyl(.022, .04, (s * .10, .09, .895), 'chrome_v', 10) for s in (-1, 1)]; o.boite((.56, .025, .72), (0, .03, 1.55), 'chene_h', .008); o.boite((.48, .008, .64), (0, .056, 1.55), 'opt', 0); o.boite((.44, .12, .018), (0, .08, 1.13), 'chene_h', .004); o.cyl(.03, .10, (.14, .09, 1.19), 'peint_v', 10); o.boite((.34, .05, .06), (0, .07, 2.02), 'lueur', .012)
@decor('wc', 'Toilettes', reduit=(.45, .16))
def _(o): o.boite((.36, .17, .34), (0, -.24, .62), 'email', .03, 2); o.boite((.38, .19, .03), (0, -.24, .805), 'email', .01); o.cyl(.02, .02, (0, -.24, .83), 'chrome_v', 10); o.cyl(.11, .38, (0, .02, .19), 'email', 18, r2=.17); o.boule(.19, (0, .08, .36), 'email', 20, 10, (.98, 1.30, .42)); o.boule(.195, (0, .08, .435), 'chene_h', 20, 8, (.98, 1.30, .10)); o.cyl(.055, .10, (.30, -.10, .72), 'papier', 14, 'X')
@decor('douche', 'Douche et rideau', teinte=('siege_r',), reduit=(.45, .16))
def _(o):
    o.boite((.82, .82, .12), (0, 0, .06), 'email', .03, 2); o.boite((.70, .70, .015), (0, 0, .124), 'peint_x', .006); o.cyl(.03, .012, (0, 0, .137), 'chrome_v', 12); o.tube([(-.22, -.38, .95), (-.22, -.38, 2.05), (-.22, -.18, 2.10)], .012, 'chrome_v', 8); o.cyl(.07, .03, (-.22, -.16, 2.07), 'chrome_v', 16, r2=.03); o.boite((.22, .05, .05), (-.22, -.375, 1.05), 'chrome_v', .01); o.tube([(-.40, .40, 2.0), (.40, .40, 2.0), (.40, -.40, 2.0)], .012, 'chrome_v', 8)
    o.nappe(lambda u, v: (.40 - .58 * u, .40 + .030 * sin(u * 44), .20 + 1.78 * v), 34, 1, 'siege_r'); o.nappe(lambda u, v: (-.18 + .58 * u, .394 + .030 * sin((1 - u) * 44), .20 + 1.78 * v), 34, 1, 'siege_r')
@decor('commode_tele', 'Commode et téléviseur', reduit=(.5, .18))
def _(o): o.boite((1.0, .44, .72), (0, 0, .42), 'chene_h', .012); [o.boite((.92, .016, .20), (0, .226, .20 + i * .23), 'chene_h', .008) for i in range(3)]; [o.boule(.016, (s * .24, .245, .20 + i * .23), 'rouille', 8, 6) for s in (-1, 1) for i in range(3)]; o.boite((.62, .40, .46), (-.08, -.01, 1.03), 'bois_f', .03); o.boite((.40, .02, .34), (-.15, .20, 1.03), 'vitre', .02); [o.cyl(.022, .025, (.155, .205, 1.13 - i * .08), 'chrome_v', 12, 'Y') for i in range(3)]; [o.tube([(-.08, -.05, 1.26), (-.08 + s * .22, -.06, 1.62)], .004, 'chrome_v', 5) for s in (-1, 1)]; o.cyl(.05, .16, (.40, 0, .86), 'terre_cuite', 12, r2=.035)
@decor('radiateur', 'Radiateur de fonte', reduit=(.45, .18), mural=1)
def _(o): [o.boite((.055, .12, .58), (-.36 + i * .08, .12, .38), 'peint_x', .022, 2) for i in range(10)]; o.tube([(-.40, .12, .16), (-.46, .12, .16), (-.46, .12, .0)], .014, 'peint_x', 8); o.cyl(.03, .05, (-.46, .12, .19), 'noir', 10)
@decor('tableau', 'Paysage encadré', teinte=('peint_b',), reduit=(.6, .4), mural=1)
def _(o):
    o.boite((.86, .02, .60), (0, .014, .30), 'papier', .003); [o.boite((.90, .045, .045), (0, .024, z), 'chene_h', .008) for z in (0, .60)]; [o.boite((.045, .045, .60), (s * .43, .024, .30), 'chene_h', .008) for s in (-1, 1)]; o.boite((.74, .004, .24), (0, .036, .40), 'peint_b', 0)
    for k, (m, h, a, d) in enumerate((('peint_g', .30, .10, .050), ('peint_v', .20, .06, .064), ('terre_t', .12, .03, .078))): o.nappe(lambda u, v, h=h, a=a, d=d, k=k: (.37 - .74 * u, d - .012, .06 + v * (h + a * sin(u * (5 + 2 * k) + k * 2.1))), 16, 1, m)
@decor('tapis', 'Tapis', teinte=('siege_r',), reduit=(.7, .5))
def _(o): o.boite((1.5, .95, .016), (0, 0, .012), 'siege_r', .005); [o.boite((1.5, .05, .010), (0, s * .36, .026), 'papier', 0) for s in (-1, 1)]

if __name__ == '__main__': exporte_lot('equipement', 'Atelier et chambres')
