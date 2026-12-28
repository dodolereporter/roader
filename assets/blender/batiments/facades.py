"""Éléments de façade communs à toutes les maisons : menuiseries en embrasure, volets, balcons, cheminées, petits appareils.
Pivot : bas milieu du percement, y = 0 au nu extérieur du mur, y < 0 vers l'intérieur. Les menuiseries tiennent à 14 cm en retrait."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *

RET = -.15  # plan de la menuiserie


def menuiserie(o, w, h, n=2, trav=(), m='bois_b', bas=0., y=RET, mont=.055, vitre=True, pleins=0.):
    """Dormant, n vantaux avec montants et traverses, petits bois, vitrages."""
    d = .045
    for s in (-1, 1): o.boite((d, .07, h), (s * (w / 2 - d / 2), y, h / 2), m, .004, 1, 0)
    for z in (d / 2, h - d / 2): o.boite((w - 2 * d, .07, d), (0, y, z), m, .004, 1, 0)
    W = (w - 2 * d) / n
    for i in range(n):
        x = -w / 2 + d + W * (i + .5); H0, H1 = d, h - d
        for s in (-1, 1): o.boite((mont, .05, H1 - H0), (x + s * (W / 2 - mont / 2 - .002), y + .022, (H0 + H1) / 2), m, .006, 1, 0)
        o.boite((W - 2 * mont, .05, .085), (x, y + .022, H0 + .0425), m, .006, 1, 0); o.boite((W - 2 * mont, .05, mont), (x, y + .022, H1 - mont / 2), m, .006, 1, 0)
        z0 = H0 + .085
        if pleins: o.boite((W - 2 * mont, .03, pleins - z0), (x, y + .018, (z0 + pleins) / 2), m, .003, 1, 0); o.boite((W - 2 * mont - .12, .02, pleins - z0 - .14), (x, y + .038, (z0 + pleins) / 2), m, .008, 1, 0); o.boite((W - 2 * mont, .05, .07), (x, y + .022, pleins + .03), m, .005, 1, 0); z0 = pleins + .065
        if vitre: o.boite((W - 2 * mont, .008, H1 - mont - z0), (x, y + .015, (z0 + H1 - mont) / 2), 'vitre', 0, 1, 0)
        for t in trav: o.boite((W - 2 * mont, .034, .026), (x, y + .022, z0 + (H1 - mont - z0) * t), m, .004, 1, 0)
    if n == 2 and not pleins: o.boite((.035, .02, h - .16), (0, y + .055, h / 2), m, .005, 1, 0); o.tube([(0, y + .085, h * .45), (0, y + .085, h * .45 + .09)], .008, 'galva', 6)


def rideaux(o, w, h, m='papier'):
    for s in (-1, 1):
        def f(u, v, s=s): u = 1 - u; q = u if s < 0 else 1 - u; return (s * (w / 2 - .04 - q * w * .24 * (1 - .25 * sin(v * 3.1))), RET - .10 + .018 * sin(u * 26), .03 + v * (h - .06))
        o.nappe(f, 12, 3, m)


for _k, _w, _h, _n, _t in (('fen_a', 1.0, 1.35, 2, (.34, .67)), ('fen_b', 1.1, 1.55, 2, (.33, .66)), ('fen_c', 1.2, 1.25, 2, ()), ('fen_p', .7, .9, 1, (.5,)), ('fen_t', .5, .5, 1, ()), ('fen_f', 1.1, 2.15, 2, (.25, .5, .75)), ('fen_l', 1.9, 1.3, 3, ())):
    @decor(_k, 'Fenêtre ' + _k, teinte=('bois_b',), reduit=(.5, .3), mural=1)
    def _(o, w=_w, h=_h, n=_n, t=_t, k=_k):
        menuiserie(o, w, h, n, t); rideaux(o, w, h) if k in ('fen_a', 'fen_b', 'fen_c', 'fen_f', 'fen_l') else None


def ferrure(o, x, y, z, s=1): o.boule(.026, (x, y + .05, z), 'chrome_v', 10, 7)
@decor('porte_bois', 'Porte d’entrée en bois', teinte=('bois_t',), reduit=(.5, .3), mural=1)
def _(o):
    w, h, y = 1.1, 2.2, RET; [o.boite((.07, .09, h), (s * (w / 2 - .035), y, h / 2), 'bois_t', .006, 1, 0) for s in (-1, 1)]; o.boite((w - .14, .09, .07), (0, y, h - .035), 'bois_t', .006, 1, 0); o.boite((.94, .045, 2.10), (0, y, 1.06), 'bois_t', .004, 1, 0)
    for x in (-.22, .22):
        for z, hh in ((.45, .62), (1.12, .50), (1.74, .56)): o.boite((.33, .03, hh), (x, y + .030, z), 'bois_t', .012, 1, 0); o.boite((.24, .03, hh - .09), (x, y + .040, z), 'bois_t', .012, 1, 0)
    o.boite((.94, .03, .16), (0, y + .035, .10), 'zinc', .004, 1, 0); ferrure(o, -.38, y + .02, 1.04); o.boite((.05, .012, .20), (-.38, y + .028, 1.02), 'chrome_v', .004, 1, 0); o.boite((.24, .012, .035), (0, y + .052, 1.42), 'chrome_v', .004, 1, 0)
@decor('porte_vitree', 'Porte vitrée', teinte=('bois_b',), reduit=(.5, .3), mural=1)
def _(o): menuiserie(o, 1.1, 2.2, 1, (.5,), 'bois_b', mont=.10, pleins=.85); ferrure(o, -.41, RET + .04, 1.04)
@decor('porte_motel', 'Porte de chambre', teinte=('bois_t',), reduit=(.5, .3), mural=1)
def _(o):
    w, h, y = 1.0, 2.1, RET; [o.boite((.05, .09, h), (s * (w / 2 - .025), y, h / 2), 'alu_v', .004, 1, 0) for s in (-1, 1)]; o.boite((w - .1, .09, .05), (0, y, h - .025), 'alu_v', .004, 1, 0); o.boite((.90, .045, 2.03), (0, y, 1.03), 'bois_t', .004, 1, 0); ferrure(o, -.36, y + .02, 1.02); o.boite((.16, .012, .16), (0, y + .029, 1.62), 'chrome_v', .004, 1, 0); o.boite((.90, .02, .14), (0, y + .03, .10), 'zinc', .003, 1, 0)
@decor('porte_grange', 'Porte de grange', teinte=('bois_t',), reduit=(.5, .3), mural=1)
def _(o):
    w, h, y = 3.0, 3.2, RET + .04
    for s in (-1, 1):
        for i in range(9): o.boite((w / 18 - .006, .035, h - .04 - (i * 7 % 3) * .008), (s * (w / 36 + i * w / 18), y, h / 2), 'bois_t', .004, 1, 0)
        for z in (.4, 1.6, 2.8): o.boite((w / 2 - .06, .035, .15), (s * w / 4, y + .036, z), 'bois_t', .006, 1, 0)
        o.profil((s * .1, y + .036, .5), (s * (w / 2 - .1), y + .036, 1.5), .035, .13, 'bois_t', 'O'); o.profil((s * .1, y + .036, 1.7), (s * (w / 2 - .1), y + .036, 2.7), .035, .13, 'bois_t', 'O')
        for z in (.4, 2.8): o.boite((.75, .012, .05), (s * (w / 2 - .4), y + .060, z), 'rouille', .003, 1, 0)
    o.boite((.05, .05, .5), (-.06, y + .07, 1.25), 'rouille', .01, 1, 0)
@decor('vitrine', 'Vitrine de café', teinte=('bois_t',), reduit=(.5, .3), mural=1)
def _(o): menuiserie(o, 2.6, 2.3, 3, (.78,), 'bois_t', mont=.06, pleins=.55)
@decor('baie_atelier', 'Verrière d’atelier', teinte=('acier_g',), reduit=(.5, .3), mural=1)
def _(o):
    w, h, y = 2.4, 1.5, RET; [o.boite((.05, .06, h), (-w / 2 + .025 + i * (w - .05) / 6, y, h / 2), 'acier_g', .003, 1, 0) for i in range(7)]; [o.boite((w - .05, .05, .04), (0, y, .02 + i * (h - .04) / 3), 'acier_g', .003, 1, 0) for i in range(4)]; o.boite((w - .06, .008, h - .05), (0, y - .01, h / 2), 'vitre', 0, 1, 0)

@decor('porte_ouverte', 'Porte d’entrée ouverte', teinte=('bois_t',), reduit=(.5, .3), mural=1)
def _(o):
    w, h, y = 1.1, 2.2, RET; [o.boite((.07, .09, h), (s * (w / 2 - .035), y, h / 2), 'bois_t', .006, 1, 0) for s in (-1, 1)]; o.boite((w - .14, .09, .07), (0, y, h - .035), 'bois_t', .006, 1, 0)
    with o.en(T(w / 2 - .08, y - .03, 0), R('Z', 96)):
        o.boite((.94, .045, 2.10), (-.47, 0, 1.06), 'bois_t', .004, 1, 0); [o.boite((.33, .075, hh), (-.47 + x, 0, z), 'bois_t', .012, 1, 0) for x in (-.22, .22) for z, hh in ((.45, .62), (1.12, .50), (1.74, .56))]; [o.boule(.026, (-.86, s * .055, 1.04), 'chrome_v', 10, 7) for s in (-1, 1)]
@decor('porte_int', 'Porte intérieure ouverte', teinte=('bois_b',), reduit=(.5, .3), suspendu=1)
def _(o):  # au milieu d'une cloison de 12 cm, passage de 0,9 m
    [o.boite((.05, .15, 2.12), (s * .425, 0, 1.06), 'bois_b', .006, 1, 0) for s in (-1, 1)]; o.boite((.80, .15, .05), (0, 0, 2.095), 'bois_b', .006, 1, 0)
    with o.en(T(.39, -.05, 0), R('Z', 94)): o.boite((.78, .04, 2.05), (-.39, 0, 1.04), 'bois_b', .004, 1, 0); [o.boite((.56, .055, hh), (-.39, 0, z), 'bois_b', .012, 1, 0) for z, hh in ((.55, .80), (1.52, .90))]; [o.boule(.024, (-.72, s * .05, 1.03), 'chrome_v', 10, 7) for s in (-1, 1)]

# volets : un vantail ouvert contre le mur, pivot en bas au milieu, 2 cm de vide derrière
@decor('volet_plein', 'Volet plein', teinte=('bois_t',), reduit=(.5, .35), mural=1)
def _(o):
    w, h = .50, 1.35; [o.boite((w / 4 - .005, .028, h - .02), (-w / 2 + w / 8 + i * w / 4, .066, h / 2), 'bois_t', .004, 1, 0) for i in range(4)]; [o.boite((w - .04, .028, .09), (0, .094, z), 'bois_t', .005, 1, 0) for z in (.20, h - .20)]; o.profil((-w / 2 + .06, .094, .27), (w / 2 - .06, .094, h - .27), .028, .085, 'bois_t', 'O'); [o.boite((.34, .008, .03), (.05, .112, z), 'acier_n', .002, 1, 0) for z in (.20, h - .20)]
    for z in (.2, h - .2): o.cyl(.012, .12, (w / 2 - .01, .06, z), 'acier_n', 8)
@decor('volet_pers', 'Persienne', teinte=('bois_t',), reduit=(.5, .3), mural=1)
def _(o):
    w, h = .50, 1.35; [o.boite((.055, .034, h - .02), (s * (w / 2 - .0275), .075, h / 2), 'bois_t', .004, 1, 0) for s in (-1, 1)]; [o.boite((w - .11, .034, .07), (0, .075, z), 'bois_t', .004, 1, 0) for z in (.045, h / 2, h - .045)]
    for k in range(2):
        for i in range(11):
            with o.en(T(0, .075, .105 + k * (h / 2 - .005) + i * .0505), R('X', 38)): o.boite((w - .11, .042, .008), (0, 0, 0), 'bois_t', 0, 1, 0)
    o.boite((w - .10, .008, h - .12), (0, .060, h / 2), 'bois_t', 0, 1, 0)                                      # fond : de loin, les lames allégées ne laissent pas voir le mur
    for z in (.2, h - .2): o.cyl(.012, .12, (w / 2 - .01, .06, z), 'acier_n', 8)
@decor('jardiniere', 'Jardinière', reduit=(.5, .2), mural=1)
def _(o):
    g = o.rnd; o.boite((.8, .2, .18), (0, .17, .11), 'terre_cuite', .012); o.boite((.76, .16, .02), (0, .17, .195), 'terre_t', 0); [o.tube([(x, .05, .02), (x, .27, .02), (x, .28, .16)], .008, 'acier_n', 5) for x in (-.3, .3)]


def garde_corps_bois(o, L, y, z0, m='bois_f'):
    for x in (-L / 2 + .05, 0, L / 2 - .05): o.boite((.09, .09, 1.02), (x, y, z0 + .51), m, .006, 1, 0)
    o.boite((L, .10, .06), (0, y, z0 + 1.04), m, .010, 1, 0); o.boite((L - .1, .05, .07), (0, y, z0 + .14), m, .006, 1, 0); n = round(L / .16); [o.boite((.105, .024, .80), (-L / 2 + L * (i + .5) / n, y, z0 + .57), m, .006, 1, 0) for i in range(n)]
@decor('balcon_bois', 'Balcon de bois', teinte=('bois_f',), reduit=(.45, .14), mural=1)
def _(o):
    L, D = 3.6, 1.15; [o.profil((x, -.12, -.12), (x, D, -.12), .10, .16, 'bois_f', 'O') for x in (-L / 2 + .15, -L / 6, L / 6, L / 2 - .15)]; [o.profil((x, .06, -.95), (x, .80, -.18), .09, .10, 'bois_f', 'O') for x in (-L / 2 + .15, L / 2 - .15)]; [o.boite((L, .125, .035), (0, .08 + i * .131, -.02), 'bois_f', .004, 1, 0) for i in range(9)]
    garde_corps_bois(o, L, D - .06, 0)
    for s in (-1, 1): 
        with o.en(T(s * (L / 2 - .05), D / 2 + .02, 0), R('Z', 90)): o.boite((D - .2, .10, .06), (0, 0, 1.04), 'bois_f', .01, 1, 0); o.boite((D - .2, .05, .07), (0, 0, .14), 'bois_f', .006, 1, 0); [o.boite((.105, .024, .80), (-.42 + i * .168, 0, .57), 'bois_f', .006, 1, 0) for i in range(6)]
@decor('balcon_fer', 'Balcon de fer forgé', teinte=('acier_n',), reduit=(.45, .14), mural=1)
def _(o):
    L, D = 2.4, .85; o.boite((L, D + .1, .14), (0, D / 2 - .05, -.08), 'pierre_t', .025); [o.loft([[(x - .07, .04, -.62), (x + .07, .04, -.62), (x + .07, .04, -.15), (x - .07, .04, -.15)], [(x - .07, .30, -.36), (x + .07, .30, -.36), (x + .07, .30, -.15), (x - .07, .30, -.15)], [(x - .07, .62, -.24), (x + .07, .62, -.24), (x + .07, .62, -.15), (x - .07, .62, -.15)]], 'pierre_t', bas=True, haut=True) for x in (-L / 2 + .25, L / 2 - .25)]
    def pan(L_, M_):
        with o.en(M_):
            o.profil((-L_ / 2, 0, 1.0), (L_ / 2, 0, 1.0), .045, .022, 'acier_n', 'O'); o.profil((-L_ / 2, 0, .10), (L_ / 2, 0, .10), .03, .016, 'acier_n', 'O'); o.profil((-L_ / 2, 0, .86), (L_ / 2, 0, .86), .03, .016, 'acier_n', 'O'); n = max(2, round(L_ / .12))
            for i in range(n + 1): o.cyl(.008, .90, (-L_ / 2 + L_ * i / n, 0, .55), 'acier_n', 6)
            for i in range(0, n - 1, 2): o.tube([(-L_ / 2 + L_ * (i + 1) / n + .05 * cos(a * pi / 6), 0, .93 + .05 * sin(a * pi / 6)) for a in range(13)], .005, 'acier_n', 4)
    pan(L - .08, T(0, D - .06, 0)); [pan(D - .1, T(s * (L / 2 - .04), D / 2 - .01, 0) @ R('Z', 90)) for s in (-1, 1)]


for _k, _m in (('brique', 'brique'), ('pierre', 'moellon'), ('enduit', 'enduit_t')):
    @decor('cheminee_' + _k, 'Souche de cheminée ' + _k, reduit=(.5, .3))
    def _(o, m=_m):
        o.boite((.85, .55, 2.4), (0, 0, .2), m, .012); o.boite((.99, .69, .09), (0, 0, 1.36), 'beton', .015); o.boite((.90, .60, .05), (0, 0, -.62), 'zinc', .004)
        for x in (-.2, .2): o.cyl(.12, .38, (x, 0, 1.58), 'terre_cuite', 14, r2=.10)
@decor('lampe_murale', 'Lanterne murale', reduit=(.5, .3), mural=1)
def _(o): o.boite((.10, .03, .18), (0, .015, 0), 'acier_n', .006); o.tube([(0, .02, .04), (0, .12, .12), (0, .20, .06)], .010, 'acier_n', 6); o.cyl(.075, .04, (0, .20, .03), 'acier_n', 12, r2=.03); o.cyl(.055, .14, (0, .20, -.06), 'lueur', 12); o.cyl(.06, .015, (0, .20, -.14), 'acier_n', 12)
@decor('clim', 'Climatiseur', reduit=(.5, .2), mural=1)
def _(o): o.boite((.80, .30, .56), (0, .24, .30), 'peint_x', .02); o.cyl(.23, .02, (-.12, .395, .30), 'noir', 20, 'Y'); [o.cyl(r, .012, (-.12, .41, .30), 'peint_x', 20, 'Y') for r in (.05,)]; [o.boite((.50, .008, .008), (-.12, .412, .10 + i * .045), 'peint_x', 0) for i in range(10)]; [o.profil((x, 0, 0), (x, .42, 0), .04, .04, 'acier_g', 'L', .004) for x in (-.3, .3)]
@decor('antenne', 'Antenne râteau', reduit=(.6, .3))
def _(o): o.cyl(.018, 2.4, (0, 0, .7), 'galva', 8); o.cyl(.012, 1.3, (0, .2, 1.75), 'alu_v', 6, 'Y'); [o.cyl(.006, .75 - i * .06, (0, -.40 + i * .15, 1.75), 'alu_v', 5, 'X') for i in range(9)]
@decor('marche', 'Marche de pierre', reduit=(.7, .5))
def _(o): o.boite((1.7, .34, .17), (0, 0, .085), 'pierre_t', .02)
@decor('store', 'Store banne', teinte=('peint_r',), reduit=(.5, .2), mural=1)
def _(o):
    W, D = 2.9, 1.3; n = 14; o.nappe(lambda u, v: (-W / 2 + W * u, .06 + D * v, .02 - .52 * v - .02 * sin(v * 3.1)), n, 4, lambda u, v: 'peint_r' if int(u * n) % 2 else 'peint_x'); o.nappe(lambda u, v: (-W / 2 + W * (1 - u), .055 + D * v, .012 - .52 * v - .02 * sin(v * 3.1)), n, 4, lambda u, v: 'peint_x'); o.nappe(lambda u, v: (-W / 2 + W * u, .06 + D, -.5 - .2 * v * (1 - .25 * abs(sin(u * n * pi)))), n * 2, 1, lambda u, v: 'peint_r' if int(u * n) % 2 else 'peint_x'); o.cyl(.05, W, (0, .06, .05), 'peint_x', 12, 'X'); [o.tube([(s * (W / 2 - .05), .05, -.75), (s * (W / 2 - .05), D + .05, -.50)], .014, 'acier_g', 6) for s in (-1, 1)]

if __name__ == '__main__': exporte_lot('facades', 'Éléments de façade')
