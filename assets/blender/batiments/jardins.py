"""Tour de parcelle et jardin : clôtures par travée de 2,4 m (axe X, dehors vers +Y), portillons, haies, potagers, abris.
Une travée porte le poteau de son bout gauche ; elle descend de 40 cm sous le sol pour suivre la pente sans jour dessous."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *

L_ = 2.4


def poteau_bois(o, x, h, c=.09, m='bois_t'): o.boite((c, c, h + .45), (x, 0, (h - .45) / 2), m, .008, 1, 0); o.boite((c + .03, c + .03, .025), (x, 0, h + .012), m, .004, 1, 0)

@decor('cloture_lattes', 'Clôture à lattes', teinte=('bois_t',), reduit=(.55, .25))
def _(o):
    poteau_bois(o, -L_ / 2, 1.08); [o.boite((L_, .035, .07), (0, -.035, z), 'bois_t', .004, 1, 0) for z in (.28, .82)]; g = o.rnd
    for i in range(16): x = -L_ / 2 + .10 + i * .149; h = 1.0 + g.uniform(-.015, .015); o.boite((.078, .02, h - .10), (x, -.006, h / 2 + .03), 'bois_t', .003, 1, 0); o.boite((.055, .02, .055), (x, -.006, h - .02), 'bois_t', .012, 1, 0)
@decor('cloture_lisses', 'Clôture à lisses', teinte=('bois_g',), reduit=(.6, .3))
def _(o):
    for x in (-L_ / 2, 0): o.cyl(.065, 1.65, (x, 0, .40), 'bois_g', 10); o.cyl(.066, .01, (x, 0, 1.23), 'bois_g', 10)
    for z in (.45, .95): o.tube([(-L_ / 2 - .08, .055, z + .02), (-.3, .062, z - .015), (.5, .058, z + .012), (L_ / 2 + .06, .055, z)], .045, 'bois_g', 8)
@decor('cloture_grillage', 'Grillage de jardin', teinte=('peint_v',), reduit=(.6, .3))
def _(o):
    o.boite((.05, .05, 1.75), (-L_ / 2, 0, .45), 'peint_v', .004, 1, 0); o.boite((L_, .06, .22), (0, 0, -.03), 'beton', .01, 1, 0)
    for z in (.12, .32, .52, .72, .92, 1.12, 1.27): o.boite((L_, .008, .008), (0, .012, z), 'peint_v', 0, 1, 0)
    for i in range(23): o.boite((.006, .006, 1.18), (-L_ / 2 + .10 + i * .10, .018, .69), 'peint_v', 0, 1, 0)
@decor('muret_moellons', 'Muret de pierre', reduit=(.6, .3))
def _(o):
    o.boite((L_ + .01, .34, 1.15), (0, 0, .175), 'moellon', .02, 1, 0); g = o.rnd; x = -L_ / 2
    while x < L_ / 2 - .1: l = min(g.uniform(.32, .60), L_ / 2 - x); o.boite((l - .012, .40 + g.uniform(-.02, .03), .10 + g.uniform(0, .04)), (x + l / 2, 0, .80), 'moellon', .025, 2, 0); x += l
@decor('muret_enduit', 'Muret et grille basse', teinte=('enduit_t',), reduit=(.6, .3))
def _(o):
    o.boite((L_ + .01, .20, 1.0), (0, 0, .10), 'enduit_t', 0, 1, 0); o.boite((L_ + .01, .28, .07), (0, 0, .635), 'pierre_t', .012, 1, 0); o.boite((.30, .30, 1.65), (-L_ / 2 + .15, 0, .425), 'enduit_t', .008, 1, 0); o.boite((.38, .38, .08), (-L_ / 2 + .15, 0, 1.29), 'pierre_t', .02, 1, 0)
    [o.boite((L_ - .3, .03, .012), (.15, 0, z), 'peint_n', 0, 1, 0) for z in (.76, 1.10)]; [o.cyl(.009, .50, (-L_ / 2 + .42 + i * .131, 0, .92), 'peint_n', 6) for i in range(15)]; [o.cyl(.016, .06, (-L_ / 2 + .42 + i * .131, 0, 1.19), 'peint_n', 6, r2=.001) for i in range(15)]

def haie_(o, h, ep, m0, m1, m2, n):
    g = o.rnd; k = g.random() * 50; nz = lambda p, f: noise.noise(Vector((p[0] * f + k, p[1] * f, p[2] * f + k)))
    def corps(u, v):                                                                                      # v court le long du profil : flanc, dessus arrondi, flanc
        r = .16; e = ep / 2 - .05; H = h - .06; c = H - r; q = pi * r / 2; w = 2 * (e - r); t = v * (2 * c + 2 * q + w); x = -L_ / 2 - .02 + (L_ + .04) * u
        if t < c: y, z = e, t
        elif t < c + q: a = (t - c) / r; y, z = e - r + r * cos(a), c + r * sin(a)
        elif t < c + q + w: y, z = e - r - (t - c - q), H
        elif t < c + 2 * q + w: a = (t - c - q - w) / r; y, z = -(e - r) - r * sin(a), c + r * cos(a)
        else: y, z = -e, 2 * c + 2 * q + w - t
        k_ = 1 + .16 * nz((x, y, z), 2.3) + .10 * nz((x, y, z), 7); return (x, y * k_, (z + .05) * (1 + .05 * nz((x, y, z), 2.1)) - (.35 if v in (0, 1) else 0))
    o.grille(corps, 16, 22, m0)
    for i in range(n):
        u, v = g.random(), g.uniform(.01, .99); p = Vector(corps(u, v)); c = Vector((p.x, 0, h * .45)); d = Vector((0, p.y, max(0, p.z - h * .72) * 1.6)); d = d.normalized() if d.length > .01 else Vector((0, 0, 1)); t = g.uniform(.075, .12); r = Vector((g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(-1, 1))).normalized(); a = d.cross(r).normalized(); b = (d * (g.uniform(.05, .35) if i % 3 else g.uniform(.6, 1.1)) + a.cross(d) * .9).normalized(); p = p + d * g.uniform(.0, .06) - a.cross(d) * t * .9; m = m1 if g.random() < .6 else m2
        o.brut([tuple(p), tuple(p + b * t + a * t * .55), tuple(p + b * t * 2.1), tuple(p + b * t - a * t * .55)], [[0, 1, 2, 3], [3, 2, 1, 0]], m)

@decor('haie_a', 'Haie taillée', teinte=('feuille_m', 'feuille_c'), reduit=(.55, .22))
def _(o): haie_(o, 1.55, .75, 'feuille_s', 'feuille_m', 'feuille_c', 900)
@decor('haie_b', 'Haie basse', teinte=('feuille_m', 'feuille_c'), reduit=(.5, .22))
def _(o): haie_(o, .95, .62, 'feuille_s', 'feuille_m', 'feuille_c', 600)

@decor('portillon_bois', 'Portillon de bois', teinte=('bois_t',), reduit=(.55, .3))
def _(o):
    for x in (-.62, .62): poteau_bois(o, x, 1.22, .11)
    with o.en(T(-.55, .05, 0), R('Z', 62)):
        [o.boite((1.0, .035, .08), (.52, 0, z), 'bois_t', .004, 1, 0) for z in (.25, .82)]; o.profil((.06, -.004, .28), (.98, -.004, .80), .03, .07, 'bois_t', 'O')
        for i in range(7): o.boite((.078, .02, .92 + .05 * sin(pi * i / 6)), (.08 + i * .147, .028, .56), 'bois_t', .003, 1, 0)
        o.boite((.12, .03, .03), (.95, -.03, .70), 'acier_n', .004, 1, 0)
@decor('portail_large', 'Portail à deux battants', teinte=('bois_t',), reduit=(.55, .3))
def _(o):
    for s in (-1, 1):
        o.boite((.36, .36, 1.95), (s * 1.78, 0, .55), 'moellon', .02, 1, 0); o.boite((.46, .46, .10), (s * 1.78, 0, 1.57), 'pierre_t', .03, 2, 0)
        with o.en(T(s * 1.58, .10, 0), R('Z', 278 if s > 0 else -98)):
            [o.boite((1.5, .045, .10), (.77, 0, z), 'bois_t', .005, 1, 0) for z in (.28, 1.0)]; o.profil((.08, -.005, .33), (1.46, -.005, .95), .035, .09, 'bois_t', 'O')
            for i in range(10): o.boite((.135, .022, 1.02 + .16 * i / 9), (.09 + i * .150, .035, .66 + .08 * i / 9), 'bois_t', .003, 1, 0)
@decor('portillon_fer', 'Portillon de fer', teinte=('peint_n',), reduit=(.55, .3))
def _(o):
    for x in (-.72, .72): o.boite((.30, .30, 1.85), (x, 0, .50), 'pierre_t', .012, 1, 0); o.boite((.38, .38, .09), (x, 0, 1.47), 'pierre_t', .02, 1, 0)
    with o.en(T(-.55, .02, 0), R('Z', 66)):
        [o.boite((1.04, .035, .035), (.53, 0, z), 'peint_n', .003, 1, 0) for z in (.14, .55, 1.0)]; [o.cyl(.010, 1.02 + .12 * sin(pi * i / 8), (.05 + i * .12, 0, .62 + .06 * sin(pi * i / 8)), 'peint_n', 6) for i in range(9)]; o.tube([(.02, 0, 1.08), (.28, 0, 1.22), (.53, 0, 1.27), (.78, 0, 1.22), (1.04, 0, 1.08)], .014, 'peint_n', 6)

def terreau(o, w, d, h=.10): o.grille(lambda u, v: (w * (u - .5), d * (v - .5), (h * abs(sin(v * pi * max(1, round(d / .6)))) * min(1, 9 * u, 9 * (1 - u)) + .035 + .02 * noise.noise(Vector((u * 9, v * 9, 1))))), 12, max(8, round(d / .6) * 6), 'terre_t')
def feuilles(o, c, r, h, n, m, l=.05):
    for i in range(n):
        a = 2 * pi * i / n + .3 * (i % 2); d = Vector((cos(a), sin(a), 0)); t = Vector((-sin(a), cos(a), 0)); c0 = Vector(c); k = .6 + .4 * ((i * 5) % 3) / 2; A, B_, C_, D_ = c0 + d * .01, c0 + d * r * .6 * k + Vector((0, 0, h)) + t * l, c0 + d * r * k + Vector((0, 0, h * .55)), c0 + d * r * .6 * k + Vector((0, 0, h)) - t * l; q = [tuple(p) for p in (A, B_, C_, D_)]; o.brut(q, [[0, 3, 2], [0, 2, 1], [2, 3, 0], [1, 2, 0]], m)

@decor('potager_a', 'Carré de potager', reduit=(.5, .25))
def _(o):
    terreau(o, 3.0, 3.6); g = o.rnd
    for k, y in enumerate((-1.5, -.9, -.3, .3, .9, 1.5)):
        if k in (1, 2):
            for i in range(8): o.cyl(.02, .45, (-1.3 + i * .37, y, .28), 'chou', 5, r2=.006); feuilles(o, (-1.3 + i * .37, y, .10), .16, .30, 6, 'feuille_c', .018)
        elif k in (0, 5):
            for i in range(7): feuilles(o, (-1.25 + i * .42 + g.uniform(-.03, .03), y, .08), .20, .13, 9, 'feuille_c' if k else 'chou', .06); o.boule(.07, (-1.25 + i * .42, y, .13), 'feuille_c' if k else 'chou', 7, 5)
        else:
            for i in range(5): x = -1.2 + i * .6; o.cyl(.012, 1.7, (x, y, .75), 'bois_g', 5); [feuilles(o, (x, y, z), .22 - .04 * j, .02, 6, 'feuille_m', .05) for j, z in enumerate((.30, .58, .86, 1.12))]; [o.boule(.035, (x + .09 * cos(j * 2.3), y + .09 * sin(j * 2.3), .42 + j * .17), 'fruit', 6, 5) for j in range(4)]
@decor('potager_b', 'Bacs de culture', teinte=('bois_g',), reduit=(.5, .25))
def _(o):
    for x in (-.85, .85):
        with o.en(T(x, 0, 0)):
            for s in (-1, 1): [o.boite((.04, 2.4, .17), (s * .55, 0, z), 'bois_g', .004, 1, 0) for z in (.05, .23)]; [o.boite((1.06, .04, .17), (0, s * 1.18, z), 'bois_g', .004, 1, 0) for z in (.05, .23)]
            o.boite((1.06, 2.32, .30), (0, 0, .13), 'terre_t', 0, 1, 0)
            for j in range(5):
                for i in range(3): feuilles(o, (-.32 + i * .32, -.95 + j * .47, .28), .17, .14 if x < 0 else .26, 8, ('chou', 'feuille_c', 'feuille_m')[(j + (x > 0)) % 3], .05 if x < 0 else .02)

@decor('abri_jardin', 'Abri de jardin', teinte=('bois_g',), reduit=(.55, .25))
def _(o):
    w, d, h = 2.4, 2.0, 2.0
    for i in range(16): x = -w / 2 + .075 + i * .15; [o.boite((.144, .022, h + .30), (x, s * d / 2, h / 2 - .15), 'bois_g', .003, 1, 0) for s in (-1, 1)]
    for i in range(13): y = -d / 2 + .10 + i * .15; [o.boite((.022, .144, h + .30 + .55 * (1 - abs(y) / (d / 2))), (s * w / 2, y, h / 2 - .15 + .275 * (1 - abs(y) / (d / 2))), 'bois_g', .003, 1, 0) for s in (-1, 1)]
    for s in (-1, 1):
        with o.en(T(0, s * d / 4 * 1.05, h + .30), R('X', -s * 28.8)): o.ondule(w + .3, d / 2 / cos(math.radians(28.8)) + .18, T(0, 0, 0) @ R('X', 90) @ T(0, 0, -(d / 4 / cos(math.radians(28.8)) + .09)), 'tole_t', amp=.012)
    o.boite((.86, .03, 1.82), (-.35, d / 2 + .028, .93), 'bois_n', .004, 1, 0); [o.boite((.80, .02, .10), (-.35, d / 2 + .052, z), 'bois_n', .004, 1, 0) for z in (.35, 1.55)]; o.boite((.05, .04, .14), (0, d / 2 + .06, 1.0), 'rouille', .004, 1, 0); o.boite((.50, .05, .42), (.62, d / 2 + .02, 1.42), 'bois_n', .006, 1, 0); o.boite((.42, .02, .34), (.62, d / 2 + .042, 1.42), 'vitre', 0, 1, 0); o.boite((w, d, .12), (0, 0, .0), 'bois_n', 0, 1, 0)
@decor('serre_jardin', 'Petite serre', teinte=('alu_v',), reduit=(.6, .3))
def _(o):
    w, d, h = 2.0, 2.8, 1.65
    for y in (-1.4, -.7, 0, .7, 1.4): o.tube([(-1, y, -.2), (-1, y, h), (0, y, h + .62), (1, y, h), (1, y, -.2)], .018, 'alu_v', 6)
    for z in (.02, .85, h): [o.boite((.03, d, .03), (s, 0, z), 'alu_v', 0, 1, 0) for s in (-1, 1)]
    o.boite((.03, d, .03), (0, 0, h + .62), 'alu_v', 0, 1, 0); [o.boite((2.1, .12, .34), (0, s * 1.42, -.03), 'brique', .008, 1, 0) for s in (-1, 1)]; [o.boite((.12, 2.72, .34), (s * 1.0, 0, -.03), 'brique', .008, 1, 0) for s in (-1, 1)]; o.boite((1.88, 2.72, .30), (0, 0, -.06), 'terre_t', 0, 1, 0)
    e = .0; [o.boite((.006, 2.78, h - .16), (s * .985, 0, (h + .16) / 2), 'vitre', 0, 1, 0) for s in (-1, 1)]; [o.boite((1.95, .006, h - .16), (0, s * 1.385, (h + .16) / 2), 'vitre', 0, 1, 0) for s in (-1, 1)]
    for s in (-1, 1):
        with o.en(T(s * .5, 0, h + .315), R('Y', s * 31.8)): o.boite((1.15, 2.78, .006), (0, 0, 0), 'vitre', 0, 1, 0)
    for y in (-1.40, 1.40): [o.boite((.025, .025, h), (x, y, h / 2), 'alu_v', 0, 1, 0) for x in (-.4, .4)]
    for x in (-.55, .55):
        for j in range(5): feuilles(o, (x, -1.1 + j * .55, .12), .30, .5, 9, 'feuille_m', .05); feuilles(o, (x, -1.1 + j * .55, .55), .26, .35, 8, 'feuille_c', .05)
@decor('tas_buches', 'Bûcher', reduit=(.5, .22))
def _(o):
    g = o.rnd; [o.boite((.08, .08, 1.5), (x, y, .5), 'bois_n', .005, 1, 0) for x in (-1.05, 1.05) for y in (-.22, .22)]; o.boite((2.4, .75, .03), (0, .02, 1.30), 'tole_t', 0, 1, 0)
    for j in range(8):
        for i in range(14):
            r = g.uniform(.055, .078); o.cyl(r, .48 + g.uniform(-.03, .03), (-.95 + i * .146 + (j % 2) * .06, g.uniform(-.02, .02), .10 + j * .135), 'bois_n' if (i * j) % 3 else 'chene_h', 7, 'Y')
@decor('composteur', 'Composteur', teinte=('bois_g',), reduit=(.55, .25))
def _(o):
    for z in range(5):
        for s in (-1, 1): o.boite((1.0, .03, .13), (0, s * .48, .09 + z * .18), 'bois_g', .004, 1, 0); o.boite((.03, 1.0, .13), (s * .48, 0, .18 + z * .18), 'bois_g', .004, 1, 0)
    o.tas(.46, .62, 'terre_t', (0, 0, .15), 14, 5); [feuilles(o, (.2 * cos(a), .2 * sin(a), .66), .14, .05, 5, 'feuille_c', .04) for a in (0, 2, 4)]
@decor('puits', 'Puits', reduit=(.55, .25))
def _(o):
    o.tour([(.62, -.4), (.62, .80), (.68, .82), (.68, .92), (.44, .93), (.42, .88), (.42, -.3)], 'moellon', 28); o.tour([(.01, .35), (.43, .36)], 'noir', 20)
    for s in (-1, 1): o.boite((.10, .10, 1.4), (s * .56, 0, 1.55), 'bois_n', .008, 1, 0)
    o.cyl(.075, 1.1, (0, 0, 1.75), 'bois_g', 12, 'X'); o.tube([(.70, 0, 1.75), (.78, 0, 1.75), (.78, .20, 1.65), (.92, .20, 1.65)], .014, 'acier_n', 6); o.cyl(.008, .5, (0, .075, 1.48), 'corde', 5); o.cyl(.13, .24, (0, .075, 1.12), 'galva', 14, r2=.16)
    for s in (-1, 1):
        with o.en(T(0, s * .36, 2.35), R('X', -s * 38)): o.boite((1.55, .98, .07), (0, 0, 0), 'tuile', .01, 1, 0)
@decor('boite_lettres_j', 'Boîte aux lettres', teinte=('peint_r',), reduit=(.6, .35))
def _(o): o.boite((.08, .08, 1.5), (0, 0, .35), 'bois_n', .005, 1, 0); o.boite((.34, .22, .28), (0, .03, 1.22), 'peint_r', .02, 2, 0); o.boite((.24, .012, .03), (0, .142, 1.28), 'noir', 0, 1, 0); o.boite((.40, .28, .02), (0, .03, 1.37), 'peint_r', .005, 1, 0)

@decor('dalles_allee', 'Pas japonais', reduit=(.6, .3))
def _(o):
    g = o.rnd
    for i in range(4): o.boite((g.uniform(.62, .80), g.uniform(.44, .50), .30), (g.uniform(-.06, .06), -.9 + i * .6, -.115 + g.uniform(-.004, .006)), 'pierre_t', .03, 2, 0)

if __name__ == '__main__': exporte_lot('jardins', 'Clôtures et jardins')
