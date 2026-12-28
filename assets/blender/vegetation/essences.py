"""Essences du sud, des rives et des landes : acacia, olivier, bouleau, peuplier, saule, fruitier, pin parasol, palmier, bois mort, cactus, buissons.

Mêmes règles que arbres.py : chaque fonction rend (bois, feuilles) au niveau 0 (proche) ou 1 (moyen, tout dans un seul atlas), charpente tirée d'abord.
Un buisson ou un cactus n'a qu'un tampon : bois est vide.
"""
import math
import random
import numpy as np
import arbres as A
from arbres import HAUT, V, Ecorce, alea, bande, charpente, empattement, enveloppe, houppier, tourner
from gabarits import Tampon, norme, ombrer

D = dict
ACACIA = D(strip='ecorce_saule', cle='saule', cartes=['acacia'], taille=1.12, bouts=3.4, long=1.6, porte=4, suit=.75, desordre=.45, leve=.10, couche=1.5, courbe=.10, ao=.050, pied=.35, part1=.62, part1b=.45)
OLIVIER = D(strip='ecorce_saule', cle='saule', cartes=['olivier'], taille=.80, bouts=2.6, long=1.0, porte=4, suit=.7, desordre=.7, leve=.22, couche=.4, courbe=.15, ao=.035, pied=1.1)
BOULEAU = D(strip='ecorce_bouleau', cle='bouleau', cartes=['bouleau'], taille=1.05, bouts=3.6, long=1.9, porte=5, suit=.55, desordre=.45, leve=-.42, couche=.45, courbe=.42, ao=.036, pied=.25)
PEUPLIER = D(strip='ecorce_saule', cle='saule', cartes=['peuplier'], taille=1.12, bouts=4.0, long=2.4, porte=6, suit=.7, desordre=.35, leve=.85, couche=.15, courbe=.05, ao=.036, pied=.35)
TREMBLE = D(PEUPLIER, leve=.05, couche=.5, desordre=.55, courbe=.2)
SAULE = D(strip='ecorce_saule', cle='saule', cartes=['saule'], taille=1.25, bouts=2.8, long=1.5, porte=6, suit=.12, desordre=.20, leve=-1.5, couche=0, courbe=.05, ao=.034, pied=.6, recul=.02, grossi=1.35)
FRUITIER = D(strip='ecorce_rude', cle='chene', cartes=['fruitier'], taille=.86, bouts=3.4, long=1.6, porte=4, suit=.7, desordre=.6, leve=.18, couche=.5, courbe=.15, ao=.045, pied=.3)
PARASOL = D(strip='ecorce_pine_bark', cle='pin', cartes=['pin_a', 'pin_b'], taille=.98, bouts=4.0, long=2.0, porte=5, suit=.55, desordre=.40, leve=.75, couche=.25, courbe=.08, ao=.036, pied=.22)


def plateau(graine, base, haut, rayon, lobes, creux=.4, bombe=.35):
    """Enveloppe en parasol : galettes de feuillage posées sur un dôme aplati."""
    r = random.Random(graine + 77)
    L = []
    for k in range(lobes):
        a, d = k * 2.399 + r.uniform(-.4, .4), rayon * .80 * math.sqrt((k + .5) / lobes)
        s = rayon * r.uniform(.26, .40)
        y = base + (haut - base) * (1 - bombe * (d / rayon) ** 2) - (haut - base) * .35 * r.random() * (k % 3 == 1)
        L.append((V(math.cos(a) * d, y - .22 * (haut - base), math.sin(a) * d), V(s, (haut - base) * .24 * r.uniform(.8, 1.2), s)))

    def tirer(q):
        c, s = L[q.randrange(len(L))]
        return c + alea(q) * (creux + (1 - creux) * q.random()) ** .6 * s
    return tirer


def acacia(g, niveau, atl, b, H=6.4, R=4.0, fut=1.5, n=430, base=.68):
    sq = charpente(g, H, fut, plateau(g, H * base, H, R, 11), n, pas=.34, courbe=.20, monte=.05, R0=H * .028, incl=.16, mort=.62)
    return houppier(g, niveau, atl, b, ACACIA, sq, H)


def olivier(g, niveau, atl, b, H=5, R=2.5, fut=.95, n=330):
    sq = charpente(g, H, fut, enveloppe(g, fut * .95, H, R, 9, decal=.62), n, pas=.26, courbe=.32, monte=.05, R0=.27, incl=.22, mort=.46)
    return houppier(g, niveau, atl, b, OLIVIER, sq, H)


def bouleau(g, niveau, atl, b, H=13, R=2.7, fut=2.8, n=430):
    sq = charpente(g, H, fut, enveloppe(g, fut * .85, H, R, 11, forme=1.25, decal=.5), n, pas=.40, courbe=.10, monte=.24, R0=H * .0145, incl=.05, mort=.7)
    return houppier(g, niveau, atl, b, BOULEAU, sq, H)


def peuplier(g, niveau, atl, b, H=21, R=1.7, fut=1.6, n=520, large=False):
    if large:
        sq = charpente(g, H, fut, enveloppe(g, fut * .9, H, R, 11), n, pas=.46, courbe=.10, monte=.15, R0=H * .0175)
        return houppier(g, niveau, atl, b, TREMBLE, sq, H)
    r = random.Random(g + 5)
    ondes = [(r.uniform(0, 6.28), r.uniform(.3, .9), r.uniform(.06, .16)) for _ in range(4)]

    def env(q):
        t = q.random() ** .85
        a = q.uniform(0, 6.28)
        p = R * math.sin(math.pi * min(1, .10 + .88 * t ** .75)) ** .6 * (1 + sum(m * math.sin(a * (i + 1) + t * H * f + o) for i, (o, f, m) in enumerate(ondes)))
        return V(math.cos(a) * p * q.uniform(.55, 1), fut + (H - fut) * t, math.sin(a) * p * q.uniform(.55, 1))
    sq = charpente(g, H, fut, env, n, pas=.46, courbe=.06, monte=.75, R0=H * .0175, incl=.015, mort=.8)
    return houppier(g, niveau, atl, b, PEUPLIER, sq, H)


def saule(g, niveau, atl, b, H=10, R=4.6, fut=2.3, n=300):
    sq = charpente(g, H, fut, enveloppe(g, H * .48, H * .97, R, 11, decal=.62), n, pas=.42, courbe=.16, monte=.12, R0=H * .032, incl=.12, mort=.85)
    bois, fe = houppier(g, niveau, atl, b, SAULE, sq, H)
    P, ray, q = sq[0], sq[2], random.Random(g + 9)                                   # coiffe : rameaux couchés sur les branches hautes, avant de retomber
    haut = [i for i in range(len(P)) if P[i][1] > H * .62 and ray[i] < H * .010]
    for i in sorted(q.sample(haut, min(len(haut), 110))):
        o, tw, sz, fl = norme(V(P[i][0], .01, P[i][2]) + alea(q) * V(.9, 0, .9)), q.random(), q.uniform(.75, 1.15), q.random() < .5
        if niveau == 1 and i % 3:
            continue
        d = norme(o + HAUT * .30)
        fe.carte(atl, 'saule', P[i] - d * .12, d, norme(np.cross(np.cross(d, HAUT), d) + tourner(o, HAUT, 1.57) * (tw - .5)), sz * (1 if niveau == 0 else 1.5), 4 if niveau == 0 else 2, 1, 1.5, 0, lambda x, z: norme(norme(x - V(0, H * .55, 0)) + HAUT * .6) + z * .25, (.10, .7), tw, fl)
    return bois, fe


def fruitier(g, niveau, atl, b, H=4.5, R=2.0, fut=1.15, n=230):
    sq = charpente(g, H, fut, enveloppe(g, fut * .98, H, R, 8, decal=.6), n, pas=.28, courbe=.22, monte=.05, R0=H * .026, incl=.10, mort=.5)
    return houppier(g, niveau, atl, b, FRUITIER, sq, H)


def parasol(g, niveau, atl, b, H=13, R=4.9, fut=7.2, n=420, base=.70):
    sq = charpente(g, H, fut, plateau(g, H * base, H, R, 13, bombe=.55), n, pas=.44, courbe=.10, monte=.10, R0=H * .0185, incl=.09, mort=.72)
    return houppier(g, niveau, atl, b, PARASOL, sq, H)


def mort(g, niveau, atl, b, H=8, R=2.4, fut=2.6, n=80, rompu=1.0, ram=.55):
    """Arbre sec : charpente nue, branches cassées net, brindilles à quelques bouts. rompu < 1 : cime brisée."""
    P, par, ray, enf, aire = charpente(g, H, fut, enveloppe(g, fut * .8, H, R, 7, decal=.6), n, pas=.36, courbe=.20, monte=.10, R0=H * .024, incl=.10, mort=.55)
    r = random.Random(g * 3 + 1)
    bois, fe = Tampon(), Tampon()
    e = Ecorce(niveau, atl, 'ecorce_mort', b, 'mort', bois, fe)
    tenu = {0}                                                                       # une branche ne tient que si celle qui la porte n'est pas cassée avant elle
    for ch in sorted(A.chaines(enf, ray), key=lambda c: (c[0] != 0, c[0])):
        rs = [max(ray[i], .016) for i in ch]
        if len(ch) < 3 or ch[0] not in tenu:
            continue
        if ch[0] != 0:
            rs[0] = min(rs[0], rs[1] * 1.35)
        k = max(3, int(len(ch) * (r.uniform(.55, 1) if ch[0] else rompu)))
        c, rs = ch[:k], rs[:k]
        tenu.update(c[:-1])
        idx = sorted(set(list(range(0, k, 1 if niveau == 0 else 3)) + [k - 1]))
        pts, rr = [P[c[i]] for i in idx], [rs[i] for i in idx]
        if ch[0] == 0:
            pts, rr = [pts[0] - V(0, .35, 0), pts[0] + V(0, .02, 0), pts[0] + V(0, .3, 0)] + pts[1:], [rr[0] * 1.45, rr[0] * 1.3, rr[0] * 1.06] + rr[1:]
        cot = (12 if ch[0] == 0 else 7 if rr[0] > .05 else 4) if niveau == 0 else (6 if ch[0] == 0 else 3)
        dd = norme(pts[-1] - pts[-2])
        if niveau == 0:                                                              # bout éclaté : une dernière bague resserrée, oblique
            pts.append(pts[-1] + dd * rr[-1] * 1.8 + alea(random.Random(ch[-1])) * rr[-1] * .5)
            rr.append(rr[-1] * .12)
        e.t.tube(pts, rr, cot, e.b, e.m if niveau == 0 else 4, (0, .10), .4, tours=2 if cot > 5 else 1, aplat=empattement(g, .7) if ch[0] == 0 and niveau == 0 else None)
        q, tir = r.random(), random.Random(g * 1000 + ch[-1])
        if ch[0] != 0 and q < ram:
            for j in range(2 if niveau == 0 else 1):
                fe.carte(atl, 'brindilles', P[c[-1]] - dd * .05, norme(dd + alea(tir) * .30 + HAUT * .1), norme(alea(tir) + HAUT * .3), tir.uniform(1.0, 1.6), 2 if niveau == 0 else 1, 1, .1, 0, lambda x, z: norme(x - V(0, H * .5, 0)) + z * .3, (.10, .35), .4, tir.random() < .5)
    return bois, fe


def palmier(g, niveau, atl, b, H=10, n=40, L=3.3, incl=.10, jupe=9, r0=.21):
    r = random.Random(g)
    bois, fe = Tampon(), Tampon()
    e = Ecorce(niveau, atl, 'ecorce_palmier', b, 'palmier', bois, fe)
    Y = H - L * .52                                                                  # attache des palmes
    a0, c1 = r.uniform(0, 6.28), r.uniform(-.5, .5)
    ax = V(math.cos(a0), 0, math.sin(a0))
    tronc = lambda y: V(0, y, 0) + ax * (incl * Y * (math.sin(min(1, y / Y) * 1.5) if y > 0 else 0)) + tourner(ax, HAUT, 1.57) * c1 * .25 * math.sin(max(0, y) / Y * 3.14)
    m = 17 if niveau == 0 else 4
    ys = [-.35, 0, .3] + [.3 + (Y - .3) * k / m for k in range(1, m + 1)]
    ep = lambda y: r0 * (1.45 if y < .1 else 1.18 if y < .5 else 1 + .10 * math.sin(y * 1.7 + g)) * (1 + .22 * max(0, (y - Y * .86) / (Y * .14)))
    e.t.tube([tronc(y) for y in ys], [ep(y) for y in ys], 12 if niveau == 0 else 6, e.b, 1.1 if niveau == 0 else 4.4, (0, .22), .5, tours=2)
    c = tronc(Y)
    cs = []
    ec = atl.case('palme')['m'][1]
    tot = n + jupe
    for k in range(tot):
        sec = k >= n
        t = k / n if not sec else 1                                                  # 0 au coeur, dressée ; 1 en bas, retombante
        a = k * 2.39996 + r.uniform(-.18, .18)
        pitch = (1.42 - 1.75 * t ** .85) if not sec else r.uniform(-1.35, -.95)
        o = V(math.cos(a), 0, math.sin(a))
        d = norme(o * math.cos(pitch) + HAUT * math.sin(pitch))
        l = L * (.80 + .25 * math.sin(math.pi * min(1, .2 + t))) * r.uniform(.88, 1.06) * (.72 if sec else 1)
        q3, q4, q5 = r.random(), r.random(), r.random()
        if niveau == 1 and k % 2:
            continue
        s = l / ec
        fc = norme(np.cross(np.cross(d, HAUT), d) + tourner(o, HAUT, 1.57) * (q3 - .5) * .7) if abs(d[1]) < .99 else o * -1
        arc = (.30 + .36 * t) * (.8 + .4 * q4) if not sec else .10
        p0 = c + o * r0 * .8 + HAUT * (.30 * (1 - t) - (.25 if sec else 0))
        nor = lambda x, z, o=o: norme(x - c + HAUT * .5) * .5 + HAUT * .55 + z * .35
        fe.carte(atl, 'palme_seche' if sec else 'palme', p0 - d * .08, d, fc, s, (7 if not sec else 3) if niveau == 0 else 3, 2 if niveau == 0 and not sec else 1, arc, .30 if niveau == 0 and not sec else 0, nor, (.10, .75), q5, q4 < .5, large=1.0 if niveau == 0 else 1.35)
        cs.append(p0 + d * l * .4)
    ombrer(fe, cs, 1.3, .045 if niveau == 0 else .09, mini=.30)
    return bois, fe


def cactus(g, niveau, atl, H=2.4, bras=2, r0=.17, cotes=10):
    """Cierge à côtes : section en étoile, une côte par largeur de bande ; bras coudés."""
    r = random.Random(g)
    t = Tampon()
    bd = bande(atl, 'ecorce_cactus')
    cotes = cotes if niveau == 0 else 5

    def cierge(pts, ray):
        pts = [np.asarray(p, float) for p in pts]
        nb, d0 = len(pts), norme(pts[1] - pts[0])
        u = norme(np.cross(d0, (.31, .12, .94)))
        v, deb, S = 0.0, len(t.p), 2 * cotes if niveau == 0 else cotes
        for k in range(nb):
            d = norme(pts[min(k + 1, nb - 1)] - pts[max(k - 1, 0)])
            u = norme(u - d * float(u @ d))
            w = np.cross(d, u)
            if k:
                v += float(np.linalg.norm(pts[k] - pts[k - 1])) / 1.15
            for j in range(S + 1):
                a = 2 * math.pi * j / S
                nr = u * math.cos(a) + w * math.sin(a)
                crete = j % 2 == 0 if niveau == 0 else True
                x = (.5 if crete else (0 if (j // 2) % 2 else 1)) if niveau == 0 else j % 2
                q = pts[k] + nr * ray[k] * (1 if crete else .74)
                t.pt(q, norme(nr + HAUT * (.9 if k >= nb - 2 else .1)), (bd[0] + (bd[1] - bd[0]) * x, -v), (0, .5, .95 if crete else .55))
        for k in range(nb - 1):
            for j in range(S):
                a = deb + k * (S + 1) + j
                bb = a + S + 1
                t.tri(a, a + 1, bb + 1, a, bb + 1, bb)

    def dome(base, d, l, ray):
        """Fût droit fermé en dôme."""
        n = max(2, int(l / .32)) if niveau == 0 else 1
        pts, rs = [base + d * l * k / n for k in range(n + 1)], [ray * (.86 + .14 * min(1, k / 1.5)) for k in range(n + 1)]
        for q in ((.45, .86), (.80, .56), (.97, .16)) if niveau == 0 else ((.7, .6), (.97, .10)):
            pts.append(base + d * (l + ray * 1.25 * q[0]))
            rs.append(ray * q[1])
        return pts, rs
    pen = norme(V(r.uniform(-.05, .05), 1, r.uniform(-.05, .05)))
    p, q = dome(V(0, -.12, 0), pen, H - r0 * 1.2 + .12, r0)
    cierge(p, q)
    a = r.uniform(0, 6.28)
    for k in range(bras):
        a += r.uniform(1.8, 3.4)
        o, y, ra = V(math.cos(a), 0, math.sin(a)), H * r.uniform(.30, .52), r0 * r.uniform(.66, .80)
        l = H * r.uniform(.22, .42)
        c = V(0, y, 0) + o * r0 * .55
        cou = [c, c + o * (ra * 1.5) + HAUT * .02, c + o * (ra * 2.5) + HAUT * ra * .55, c + o * (ra * 2.9) + HAUT * ra * 1.5]
        p, q = dome(cou[-1] + HAUT * .02, HAUT, l, ra)
        cierge(cou[:-1] + p, [ra * .72, ra * .82, ra * .86] + q)
    return Tampon(), t


def oponce(g, niveau, atl, H=1.5, n=17):
    """Figuier de Barbarie : raquettes épaisses emboîtées."""
    r = random.Random(g)
    t = Tampon()
    bd = bande(atl, 'ecorce_cactus')

    def raquette(p, d, f, h, l):
        d = norme(d)
        x = norme(np.cross(d, f))
        z = np.cross(x, d)
        N, deb = (10 if niveau == 0 else 6), len(t.p)
        for s in (1, -1):
            for j in range(N):
                a = 2 * math.pi * j / N
                yy, xx = .5 - .5 * math.cos(a), math.sin(a) * (.78 + .22 * (.5 - .5 * math.cos(a)))
                t.pt(p + d * h * yy + x * l * .5 * xx, norme(z * s * .55 + d * (yy - .5) + x * xx), (bd[0] + (bd[1] - bd[0]) * (.5 + .46 * xx), -yy * h / .9), (0, .5, .72 + .25 * yy))
            t.pt(p + d * h * .52 + z * s * l * .13, z * s, (bd[0] + (bd[1] - bd[0]) * .5, -.52 * h / .9), (0, .5, 1))
            for j in range(N):
                i, k, c = deb + j, deb + (j + 1) % N, deb + N
                t.tri(*((i, k, c) if s > 0 else (k, i, c)))
            deb = len(t.p)
        return p + d * h * .95, d, x, z, h, l
    pile = [raquette(V(r.uniform(-.25, .25), -.05, r.uniform(-.25, .25)), HAUT + alea(r) * .35, norme(alea(r) * V(1, 0, 1)), H * .30, H * .20) for _ in range(3)]
    for _ in range(n * 3):
        if len(pile) >= n:
            break
        q = pile[r.randrange(max(0, len(pile) - 9), len(pile))]
        _, d, x, z, h, l = q
        a = r.uniform(-1.1, 1.1)
        o = q[0] - d * h * .95
        p = o + d * h * (.5 + .45 * math.cos(a)) + x * l * .5 * math.sin(a)
        if p[1] > H * .80:
            continue
        pile.append(raquette(p, norme(d * math.cos(a) + x * math.sin(a) + HAUT * .5 + z * r.uniform(-.5, .5)), norme(z + alea(r) * .8), h * r.uniform(.80, 1.0), l * r.uniform(.82, 1.0)))
    return Tampon(), t


def buisson(g, niveau, atl, cases, H, R, n, ech, dresse=.5, creux=.80, saut=3):
    """Buisson à plusieurs rameaux ; mêmes tirages aux deux niveaux."""
    r = random.Random(g)
    t, cs = Tampon(), []
    bos = [(r.uniform(0, 6.28), r.uniform(.10, .24)) for _ in range(3)]
    for i in range(n):
        q = [r.random() for _ in range(12)]
        if niveau == 1 and i % saut:            # `saut` 2 : silhouette fine gardée au niveau moyen
            continue
        el = math.asin(1 - (i + .5) / n * .98)
        a = i * 2.39996 + q[0] * .7
        k = 1 + sum(m * math.sin(a * (j + 1) + p) for j, (p, m) in enumerate(bos))
        o = V(math.cos(a) * math.cos(el), math.sin(el), math.sin(a) * math.cos(el))
        s = ech * (.75 + .5 * q[1]) * ((1.45 if saut > 2 else 1.18) if niveau else 1)
        d = norme(o + HAUT * dresse + V(q[3] - .5, q[4] - .5, q[5] - .5) * .9)
        h = atl.case(cases[0])['m'][1] * s
        pied = o * V(R * k, H - h * .30, R * k) * (creux + .25 * q[2]) - d * h * .55
        pied[1] = max(-.05, pied[1])
        fc = norme(o * .7 + V(q[6] - .5, q[7] - .5, q[8] - .5) * 1.5 + HAUT * .3)
        nor = lambda p, z, o=o: norme(p * V(1, .6, 1) + V(0, .15, 0)) * .8 + o * .3 + HAUT * .35 + z * .2
        t.carte(atl, cases[int(q[11] * len(cases))], pied, d, fc, s, 2 - niveau, 1, .15, 0, nor, (.10, .55), q[9], q[10] < .5)
        cs.append(pied + d * h * .4)
    ombrer(t, cs, .55, .25 if niveau else .10, mini=.34)
    return Tampon(), t


def roseliere(g, niveau, atl, H=2.2, n=9, R=.55):
    r = random.Random(g)
    t = Tampon()
    ec = H / atl.case('roseau')['m'][1]
    for i in range(n):
        a, q = i * 2.39996 + r.uniform(-.3, .3), [r.random() for _ in range(6)]
        if niveau == 1 and i % 3:
            continue
        p = V(math.cos(a), 0, math.sin(a)) * R * math.sqrt((i + .3) / n) + V(0, -.04, 0)
        f = norme(V(math.cos(a * 1.7 + q[0]), 0, math.sin(a * 1.7 + q[0])))
        t.carte(atl, 'roseau', p, norme(HAUT + p * .16 + V(q[1] - .5, 0, q[2] - .5) * .16), f, ec * (.78 + .24 * q[3]), 3 if niveau == 0 else 1, 1, .10, 0, lambda x, z: HAUT * .75 + norme(x * V(1, 0, 1) + V(0, .2, 0)) * .6 + z * .2, (0, .85), q[4], q[5] < .5, large=1.0 if niveau == 0 else 1.7)
    t.c = [(c[0], c[1], .50 + .50 * min(1, max(0, p[1]) / (.35 * H))) for c, p in zip(t.c, t.p)]
    return Tampon(), t


def vigne(g, niveau, atl, H=1.3, L=.95, n=26):
    """Pied de vigne palissé : cep tordu, piquet, deux bras le long du rang (axe x), pampres dressés."""
    r = random.Random(g)
    t = Tampon()
    bd, bs = bande(atl, 'ecorce_saule'), bande(atl, 'ecorce_mort')
    cep = [V(0, -.1, 0), V(.03, .18, .02), V(-.03, .38, -.02), V(.01, .58, 0)]
    t.tube(cep, [.050, .036, .030, .034], 6 if niveau == 0 else 3, bd, .6, (0, 0), .5)
    if niveau == 0:
        for s in (-1, 1):
            t.tube([cep[-1], V(s * .2, .66, .01), V(s * L * .85, .70, 0)], [.026, .018, .010], 4, bd, .6, (0, .05), .5, tours=1)
        t.tube([V(.09, -.1, .03), V(.09, H * .92, .03)], [.026, .024], 5, bs, .8, (0, 0), .5, tours=1)
    cs = []
    for i in range(n):
        q = [r.random() for _ in range(9)]
        if niveau == 1 and i % 3:
            continue
        x = (i + .5) / n * 2 - 1
        s = .62 * (.8 + .4 * q[0]) * (1.45 if niveau else 1)
        p = V(x * L, .52 + .28 * q[1], (q[2] - .5) * .16)
        d = norme(HAUT * (1 if i % 4 else -.15) + V((q[3] - .5) * .9, 0, (q[4] - .5) * 1.5))
        f = norme(V((q[5] - .5) * 1.1, .25, 1 if i % 2 else -1))
        t.carte(atl, 'vigne', p, d, f, s, 2 - niveau, 1, .22, 0, lambda x, z: norme(V(x[0] * .25, (x[1] - .7) * .8, x[2] * 3)) * .8 + HAUT * .4 + z * .3, (.05, .6), q[6], q[7] < .5)
        cs.append(p + d * s * .4)
    ombrer(t, cs, .40, .12 if niveau == 0 else .3, mini=.36)
    return Tampon(), t
