"""Générateur d'arbres par graine : charpente d'écorce et cartes de rameaux, niveaux proche et moyen.

Chaque fonction rend (bois, feuilles) pour le niveau 0 (proche) ou 1 (moyen : tout dans l'atlas de feuillage, un seul matériau).
La charpente est tirée avant les cartes : les deux niveaux ont la même silhouette.
"""
import math
import random
import numpy as np
from gabarits import Tampon, norme, ombrer

V = lambda *a: np.array(a, float)
HAUT = V(0, 1, 0)


def tourner(v, axe, a):
    axe = norme(axe)
    return v * math.cos(a) + np.cross(axe, v) * math.sin(a) + axe * float(axe @ v) * (1 - math.cos(a))


def alea(r):
    return norme((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1)))


def bande(atl, nom):
    c = atl.case(nom)['px']
    return ((c[0] + 4) / atl.t, (c[0] + c[2] - 4) / atl.t)


class Ecorce:
    """Donne le tampon, la bande et l'échelle d'écorce selon le niveau."""

    def __init__(self, niveau, atl, strip, bandes, cle, bois, feuilles):
        self.t = bois if niveau == 0 else feuilles
        self.b = bandes[cle] if niveau == 0 else bande(atl, strip)
        self.m = 1.5 if niveau == 0 else 6.0


def empattement(graine, force):
    r = random.Random(graine)
    ph = [r.uniform(0, 6.28) for _ in range(3)]

    def f(a, k):
        q = max(0, 1 - k / 2.0) * force
        return 1 + q * (.55 + .45 * math.sin(a * 5 + ph[0]) + .3 * math.sin(a * 3 + ph[1]))
    return f


# ------------------------------------------------------------------ épicéa
def epicea(graine, niveau, atl, bandes, H=18, base=1.4, R=3.4, dense=1.0, jeune=False, carte=None, strip='ecorce_bark_brown_02', cle='epicea', port=0):
    """carte : rameau d'une autre essence (mélèze) ; port : relèvement des branches."""
    r = random.Random(graine)
    bois, fe = Tampon(), Tampon()
    e = Ecorce(niveau, atl, strip, bandes, cle, bois, fe)
    pen = V(r.uniform(-.02, .02), 0, r.uniform(-.02, .02))
    R0 = H * .0145 + .02
    tronc = lambda y: V(0, y, 0) + pen * y + V(math.sin(y * .5 + graine), 0, math.cos(y * .43 + graine)) * .04 * min(1, y / 3)
    ys = [-.35, 0, .35, 1.0] + [1.0 + (H - 1.15) * k / 9 for k in range(1, 10)] if niveau == 0 else [-.35, .5, H * .5, H * .97]
    e.t.tube([tronc(y) for y in ys], [R0 * (1.25 if y < .1 else 1) * max(.04, (1 - max(0, y) / H) ** .85) for y in ys], 10 if niveau == 0 else 5, e.b, e.m, (0, .25), 0, aplat=empattement(graine, .35) if niveau == 0 else None)
    centres = []
    s0 = 1.0 if jeune else 1.28
    y, etage = base, 0
    lac = [(r.uniform(0, 6.28), r.uniform(.15, .8) * H, r.uniform(.5, .85)) for _ in range(4)]  # trouées : asymétrie du houppier
    while y < H - .35:
        t = (y - base) / (H - base)
        nb = r.choice((5, 6, 6, 7))
        a0 = r.uniform(0, 6.28)
        for k in range(nb):
            a = a0 + 6.283 * k / nb + r.gauss(0, .16)
            yy = y + r.uniform(-.16, .16)
            prof = (1 - t) ** .86 * (0.62 + .38 * min(1, t * 6 + .2))
            l = R * 1.12 * prof * r.uniform(.66, 1.14) + .16
            for (la, ly, lf) in lac:
                if abs((a - la + 3.14) % 6.28 - 3.14) < .55 and abs(yy - ly) < H * .07:
                    l *= lf
            mort = (not jeune) and t < .10 and r.random() < .45
            pitch = -.30 + port + 1.05 * t ** 1.4 + r.gauss(0, .07)
            d = V(math.cos(a) * math.cos(pitch), math.sin(pitch), math.sin(a) * math.cos(pitch))
            p0 = tronc(yy)
            n = 4
            pts, q, dd = [p0], p0, d
            for i in range(n):  # affaissement puis relevé du bout
                dd = norme(dd + HAUT * ((-.10 if i < 2 else .13) * (1 - t) + r.gauss(0, .03)))
                q = q + dd * l / n
                pts.append(q)
            ph = r.random()
            en = lambda u: pts[min(n - 1, int(u * n))] * (1 - (u * n - min(n - 1, int(u * n)))) + pts[min(n, int(u * n) + 1)] * (u * n - min(n - 1, int(u * n)))
            if l > .9 and niveau == 0:
                e.t.tube(pts[:4], [.010 + .010 * l * (1 - .3 * i) for i in range(4)], 3, e.b, 1.5, (.05, .5), ph)
            tir = [r.random() for _ in range(40)]
            if mort:
                continue
            out = V(math.cos(a), 0, math.sin(a))
            def nor(q, z, y=yy):
                c = tronc(max(0, q[1] - .8))
                o = norme((q - c) * V(1, 0, 1)) if np.linalg.norm((q - c)[[0, 2]]) > .05 else out
                return o * .75 + HAUT * .55 + z * .30
            s = s0 * (.30 + .70 * min(1, l / 2.0) if not jeune else .55 + .3 * min(1, l)) * (1 if niveau == 0 else 1.6)
            f = lambda u: (.12 + .4 * u * l / R, .35 + .65 * min(1, u * l / R + .25))
            nom = carte or ('epicea_a' if tir[0] < .5 else 'epicea_b')
            # bout de branche
            bout = norme(pts[-1] - pts[-2])
            fc = norme(HAUT + out * .1 + alea(r) * .16)
            pied = pts[-1] - bout * min(l, s * .80)
            fe.carte(atl, nom, pied, bout, fc, s, 3 if niveau == 0 else 1, 1, .22, 0, nor, f(1), ph, tir[1] < .5, large=.85)
            centres.append(pts[-1] - bout * s * .3)
            # rameaux latéraux, retombants
            pas = (.33 if niveau == 0 else .85) / dense
            m = int(max(0, l - s * .45) / pas * 1.0)
            for j in range(m):
                u = (.16 + (j + tir[2 + j % 30] * .6) * pas) / l
                if u > .92:
                    break
                sg = 1 if (j + k) % 2 else -1
                an = sg * (.72 + .5 * tir[(5 + j) % 40])
                dr = norme(tourner(bout, HAUT, an) + HAUT * (-.34 - .30 * tir[(9 + j) % 40]) * (1 - .8 * t))
                fc = norme(HAUT + out * .35 + alea(r) * .30)
                sl = s * (.92 - .28 * u) * (.8 + .4 * tir[(14 + j) % 40])
                fe.carte(atl, carte or ('epicea_b' if tir[(20 + j) % 40] < .5 else 'epicea_a'), en(u) - dr * .05, dr, fc, sl, 2 if niveau == 0 else 1, 1, .28, 0, nor, f(u), ph, sg > 0, large=.88)
                centres.append(en(u) + dr * sl * .5)
        y += (.47 if not jeune else .22) * r.uniform(.8, 1.25) * (1 - .30 * t) * (1 if niveau == 0 else 1.0)
        etage += 1
    # chicots morts sous le houppier
    for k in range(int(max(0, base - 1.4) * 7) if niveau == 0 else 0):
        a, yy = k * 2.4 + r.uniform(-.5, .5), r.uniform(1.4, base + .8)
        p0, d = tronc(yy), V(math.cos(a), r.uniform(-.35, .1), math.sin(a))
        l = r.uniform(.3, 1.3)
        e.t.tube([p0, p0 + d * l * .5, p0 + d * l + V(0, -.12 * l, 0)], [.016, .010, .004], 3, e.b, 1.5, (.05, .2), .3)
    # flèche
    for k in range(3 if niveau == 0 else 2):
        a = k * (2.09 if niveau == 0 else 1.57)
        fe.carte(atl, carte or 'epicea_a', tronc(H - 1.0 * min(1, s0)), HAUT, V(math.cos(a), 0, math.sin(a)), .95 * min(1, s0), 2, 1, 0, 0, lambda q, z: z * .4 + HAUT * .4 + (q - tronc(q[1])) * 2, (.3, .5), .5, large=.38)
    ombrer(fe, centres, 1.4, .10, mini=.20)
    return bois, fe


# ------------------------------------------------------------------ feuillus et pins : colonisation de l'espace
def charpente(graine, H, fut, env, n_att, pas=.42, portee=2.4, mort=.75, courbe=.10, monte=.12, R0=.25, incl=.03, noeud0=None):
    """Pousse un squelette vers des points tirés dans l'enveloppe env(r) -> point. Rend noeuds, parents, rayons, enfants."""
    r = random.Random(graine)
    P, par = [V(0, 0, 0)], [-1]
    d = norme(V(r.uniform(-incl, incl), 1, r.uniform(-incl, incl)))
    while P[-1][1] < fut:
        d = norme(d + V(r.gauss(0, courbe * .5), .25, r.gauss(0, courbe * .5)))
        P.append(P[-1] + d * pas)
        par.append(len(P) - 2)
    A = np.array([env(r) for _ in range(n_att)])
    for _ in range(90):
        if not len(A):
            break
        N = np.array(P)
        D = np.linalg.norm(A[:, None] - N[None], axis=2)
        pr = D.argmin(1)
        dm = D[np.arange(len(A)), pr]
        portee_i = portee if _ > 3 else 99
        ok = dm < portee_i
        if not ok.any():
            portee *= 1.3
            continue
        neufs = 0
        for i in np.unique(pr[ok]):
            v = A[(pr == i) & ok] - N[i]
            v = (v / np.linalg.norm(v, axis=1, keepdims=True)).sum(0)
            if par[i] >= 0:
                v = norme(v) + .45 * norme(N[i] - N[par[i]])
            v = norme(norme(v) + V(r.gauss(0, courbe), r.gauss(0, courbe) + monte, r.gauss(0, courbe)))
            q = N[i] + v * pas
            if np.linalg.norm(N - q, axis=1).min() < pas * .45:
                continue
            P.append(q)
            par.append(int(i))
            neufs += 1
        if not neufs:
            break
        N = np.array(P)
        D = np.linalg.norm(A[:, None] - N[None], axis=2).min(1)
        A = A[D > mort]
    n = len(P)
    enf = [[] for _ in range(n)]
    for i in range(1, n):
        enf[par[i]].append(i)
    ray = np.zeros(n)
    aire = np.zeros(n)
    for i in range(n - 1, -1, -1):
        aire[i] = sum(aire[j] for j in enf[i]) if enf[i] else 1.0
    ray = (aire / aire[0]) ** (1 / 2.25) * R0
    ray = np.maximum(ray, .007)
    return np.array(P), par, ray, enf, aire


def chaines(enf, ray):
    """Découpe le squelette en branches continues : on suit toujours l'enfant le plus gros."""
    out, pile = [], [(0, -1)]
    while pile:
        i, p = pile.pop()
        ch = ([p] if p >= 0 else []) + [i]
        while enf[i]:
            es = sorted(enf[i], key=lambda j: -ray[j])
            pile += [(j, i) for j in es[1:]]
            i = es[0]
            ch.append(i)
        out.append(ch)
    return out


def houppier(graine, niveau, atl, bandes, ess, sq, H):
    """Habille un squelette : tubes, puis cartes de rameaux aux extrémités et le long des brindilles."""
    P, par, ray, enf, aire = sq
    r = random.Random(graine * 7 + 1)
    bois, fe = Tampon(), Tampon()
    e = Ecorce(niveau, atl, ess['strip'], bandes, ess['cle'], bois, fe)
    n = len(P)
    haut = P[:, 1].max()
    centre = V(P[aire < 6][:, 0].mean(), P[aire < 6][:, 1].mean(), P[aire < 6][:, 2].mean())
    prof = np.zeros(n)
    for i in range(1, n):
        prof[i] = prof[par[i]] + (0 if ray[i] > ray[0] * .5 else 1)
    pm = prof.max()
    phase = [((math.sin(q[0] * 1.3 + q[2] * 2.1) + 1) / 2) for q in P]
    flex = lambda i: min(1, .02 + .7 * (prof[i] / pm) ** 1.5 + .2 * (P[i][1] / haut) ** 2)
    seuil = min(.013, ray[0] * .10) if niveau == 0 else min(.07, ray[0] * .35)
    for ch in chaines(enf, ray):
        rs = [ray[i] for i in ch]
        if len(ch) > 1 and ch[0] != 0:
            rs[0] = min(rs[0], rs[1] * 1.35)
        k = len(ch)
        while k > 1 and rs[k - 1] < seuil:
            k -= 1
        if k < 2:
            continue
        c, rs = ch[:k], rs[:k]
        # on saute des noeuds selon le niveau
        saut = 1 if niveau == 0 and rs[0] > .10 else 2 if niveau == 0 else 4
        idx = sorted(set(list(range(0, k, saut)) + [k - 1]))
        pts = [P[c[i]] for i in idx]
        rr = [rs[i] for i in idx]
        if ch[0] == 0:
            pts = [pts[0] - V(0, .35, 0), pts[0] + V(0, .02, 0), pts[0] + V(0, .3, 0)] + [p for p in pts[1:]]
            rr = [rr[0] * 1.35, rr[0] * 1.25, rr[0] * 1.05] + rr[1:]
        gros = rr[0] / ray[0]
        cot = (12 if gros > .7 else 8 if gros > .35 else 5 if gros > .12 else 3) if niveau == 0 else (6 if gros > .6 else 3)
        e.t.tube(pts, rr, cot, e.b, e.m, (flex(c[0]), flex(c[-1])), phase[c[len(c) // 2]], tours=2 if cot > 5 else 1, aplat=empattement(graine, ess.get('pied', .3)) if ch[0] == 0 and niveau == 0 else None)
    centres = []
    grand = 1 if niveau == 0 else ess.get('grossi', 1.5)
    porte = [i for i in range(1, n) if aire[i] <= ess['porte'] and P[i][1] > ess.get('ymin', 0)]
    for i in porte:
        bout = not enf[i]
        nb = ess['bouts'] if bout else ess['long']
        k = int(nb) + (r.random() < nb % 1)
        al = [r.random() for _ in range(12)]
        if niveau == 1:
            k = (1 if al[10] < ess.get('part1', .6) else 0) + (1 if bout and al[11] < ess.get('part1b', .4) else 0)
        dn = norme(P[i] - P[par[i]])
        anc = par[par[i]] if par[par[i]] >= 0 else par[i]
        anc = par[anc] if par[anc] >= 0 else anc
        loc = P[anc]
        for j in range(k):
            out = norme(P[i] - centre)
            da = norme(dn * ess['suit'] + out * .45 + alea(r) * ess['desordre'] + HAUT * ess['leve'])
            face = norme(HAUT * ess['couche'] + out * .55 + alea(r) * .75)
            s = ess['taille'] * r.uniform(.78, 1.18) * grand
            def nor(q, z):
                return norme(q - loc) * .55 + norme((q - centre) * V(1, .8, 1)) * .75 + HAUT * .28 + z * .22
            nom = r.choice(ess['cartes'])
            fe.carte(atl, nom, P[i] - da * s * ess.get('recul', .22), da, face, s, 2 if niveau == 0 else 1, 1, ess.get('courbe', .2), 0, nor, (flex(i) * .8, min(1, flex(i) + .35)), phase[i], r.random() < .5)
            centres.append(P[i] + da * s * .35)
    ombrer(fe, centres, ess.get('aop', 1.7), 1.35 * ess.get('ao', .05) * (1 if niveau == 0 else 1 / ess.get('part1', .6)), mini=.18)
    return bois, fe


def enveloppe(graine, base, haut, rayon, lobes, creux=.55, forme=1.0, decal=.55):
    """Enveloppe irrégulière : réunion de gros paquets de feuillage, vide au centre."""
    r = random.Random(graine + 99)
    L = []
    for k in range(lobes):
        t = (k + .5) / lobes
        a = k * 2.399 + r.uniform(-.5, .5)
        pr = math.sin(math.pi * (0.12 + .86 * t) ** forme) ** .7
        d = rayon * decal * pr * r.uniform(.75, 1.2)
        s = rayon * (.42 + .22 * pr) * r.uniform(.8, 1.2)
        L.append((V(math.cos(a) * d, base + s * .5 + (haut - base - s) * t, math.sin(a) * d), V(s, s * r.uniform(.62, .85), s)))

    def tirer(q):
        c, s = L[q.randrange(len(L))]
        v = alea(q) * (creux + (1 - creux) * q.random()) ** .6
        return c + v * s
    return tirer


HETRE = dict(strip='ecorce_sakura_bark', cle='hetre', cartes=['hetre_a', 'hetre_b'], taille=1.22, bouts=3, long=1.0, porte=4, suit=.8, desordre=.5, leve=.02, couche=.55, courbe=.22, ao=.042, pied=.35)
CHENE = dict(strip='ecorce_jolcham_oak_bark_01', cle='chene', cartes=['chene_a', 'chene_b'], taille=1.15, bouts=2.5, long=.8, porte=3, suit=.7, desordre=.6, leve=.12, couche=.6, ao=.045, pied=.4)
PLATANE = dict(strip='ecorce_japanese_sycamore', cle='platane', cartes=['platane_a', 'platane_b'], taille=1.25, bouts=2.5, long=.7, porte=3, suit=.8, desordre=.5, leve=-.10, couche=.6, courbe=.3, ao=.040, pied=.2)


def hetre(g, niveau, atl, b, H=17, R=4.4, fut=3.2, n=620):
    sq = charpente(g, H, fut, enveloppe(g, fut * .85, H, R, 11), n, courbe=.09, monte=.16, R0=H * .0185)
    return houppier(g, niveau, atl, b, HETRE, sq, H)


def chene(g, niveau, atl, b, H=13.5, R=5.4, fut=2.4, n=640):
    sq = charpente(g, H, fut, enveloppe(g, fut * .9, H, R, 12, decal=.62), n, courbe=.20, monte=.03, R0=H * .026, incl=.08)
    return houppier(g, niveau, atl, b, CHENE, sq, H)


def platane(g, niveau, atl, b, H=16, R=5.0, fut=3.4, n=560):
    sq = charpente(g, H, fut, enveloppe(g, fut * .95, H, R, 10, decal=.6), n, pas=.46, courbe=.13, monte=.10, R0=H * .022, incl=.05)
    return houppier(g, niveau, atl, b, PLATANE, sq, H)


def pin(g, niveau, atl, b, H=15, R=3.0, fut=6.5, nb=26, taille=1.15):
    """Pin sylvestre : fût nu un peu tors, branches irrégulières relevées, aiguilles en nuages au bout des rameaux."""
    r = random.Random(g)
    bois, fe = Tampon(), Tampon()
    e = Ecorce(niveau, atl, 'ecorce_pine_bark', b, 'pin', bois, fe)
    ph = [r.uniform(0, 6.28) for _ in range(4)]
    amp = H * .012
    tronc = lambda y: V(amp * (math.sin(y * .42 + ph[0]) - math.sin(ph[0])) + amp * .5 * math.sin(y * 1.1 + ph[1]) * min(1, y), y, amp * (math.sin(y * .37 + ph[2]) - math.sin(ph[2])))
    R0 = H * .0155 + .03
    ys = [-.35, 0, .35] + [H * .97 * k / 12 for k in range(1, 13)] if niveau == 0 else [-.35, H * .3, H * .6, H * .95]
    e.t.tube([tronc(y) for y in ys], [R0 * (1.25 if y < .1 else 1) * max(.10, 1 - max(0, y) / H * .92) for y in ys], 10 if niveau == 0 else 5, e.b, e.m, (0, .25), 0, aplat=empattement(g, .25) if niveau == 0 else None)
    cs = []

    def nuage(q, d, ref, s, f, n, p):
        """Bouquet d'aiguilles : cartes autour de la direction du rameau, normales issues du coeur du nuage."""
        for _ in range(n):
            da = norme(d + alea(r) * .55 + HAUT * .35)
            fc = norme(HAUT * .5 + alea(r))
            sc = s * r.uniform(.8, 1.2)
            fe.carte(atl, r.choice(('pin_a', 'pin_b')), q - da * sc * .42, da, fc, sc, 2 if niveau == 0 else 1, 1, .12, 0, lambda x, z: norme(x - ref) * .9 + HAUT * .35 + z * .25, (f * .7, min(1, f + .3)), p, r.random() < .5)
            cs.append(q + da * sc * .25)

    for k in range(nb):
        t = (k + r.uniform(0, .8)) / nb
        y0 = fut + (H - fut) * .96 * t ** .92
        a = k * 2.39996 + r.uniform(-.5, .5)
        l = R * (.55 + .55 * math.sin(math.pi * min(1, .25 + t * .75))) * (1 - .62 * t ** 2.2) * r.uniform(.55, 1.15)
        pitch = -.12 + 1.0 * t ** 1.6 + r.gauss(0, .13)
        d = V(math.cos(a) * math.cos(pitch), math.sin(pitch), math.sin(a) * math.cos(pitch))
        n = 5
        pts = [tronc(y0)]
        for i in range(n):
            d = norme(d + HAUT * (.10 + r.gauss(0, .10)) + V(r.gauss(0, .13), 0, r.gauss(0, .13)))
            pts.append(pts[-1] + d * l / n)
        f, p = .25 + .3 * t, r.random()
        rb = .018 + .017 * l
        if niveau == 0 or l > 1.4:
            e.t.tube(pts, [rb * (1 - .16 * i) for i in range(n + 1)], 5 if niveau == 0 else 3, e.b, 1.5 if niveau == 0 else 6, (.08, f), p, tours=1)
        coeur = pts[3] - HAUT * .35
        nuage(pts[-1], d, coeur, taille * (1 if niveau == 0 else 1.7), f, 3 if niveau == 0 else 2, p)
        m = max(1, int(l / .42))
        for j in range(m):
            u = 1.4 + 3.4 * (j + r.random() * .7) / m
            i = min(n - 1, int(u))
            q = pts[i] + (pts[i + 1] - pts[i]) * (u - i)
            ds = norme(tourner(norme(pts[i + 1] - pts[i]), HAUT, (1 if j % 2 else -1) * r.uniform(.6, 1.15)) + HAUT * r.uniform(.05, .45))
            ls = l * r.uniform(.20, .40)
            bout = q + ds * ls
            n1, garde = r.choice((2, 3, 3)), r.random() < .55
            if niveau == 0:
                e.t.tube([q, q + ds * ls * .5 - HAUT * .02, bout], [rb * .45, rb * .35, .008], 3, e.b, 1.5, (f * .6, f), p, tours=1)
                nuage(bout, ds, coeur, taille * r.uniform(.8, 1.05), f, n1, p)
            elif garde:
                nuage(bout, ds, coeur, taille * 1.6, f, 1, p)
    nuage(tronc(H * .97), HAUT, tronc(H * .92), taille * (1 if niveau == 0 else 1.5), .5, 4 if niveau == 0 else 2, .5)
    if niveau == 0:  # chicots secs sur le fût
        for k in range(int((fut - 1.5) * 1.6)):
            a, y = k * 2.4 + r.uniform(-.6, .6), r.uniform(fut * .35, fut)
            d = V(math.cos(a), r.uniform(-.1, .35), math.sin(a))
            l = r.uniform(.25, .9)
            e.t.tube([tronc(y), tronc(y) + d * l], [.02, .006], 3, e.b, 1.5, (.02, .1), .2, tours=1)
    ombrer(fe, cs, 1.0, .10 if niveau == 0 else .2, mini=.22)
    return bois, fe


# ------------------------------------------------------------------ cyprès
def cypres(g, niveau, atl, b, H=11, R=.95):
    r = random.Random(g)
    bois, fe = Tampon(), Tampon()
    e = Ecorce(niveau, atl, 'ecorce_chinese_cedar_bark', b, 'cypres', bois, fe)
    ys = [-.3, 0, .5, H * .5, H * .9]
    e.t.tube([V(0, y, 0) for y in ys], [.17, .15, .12, .08, .02], 8 if niveau == 0 else 4, e.b, e.m, (0, .2))
    cs = []
    ondes = [(r.uniform(0, 6.28), r.uniform(.5, 1.6), r.uniform(.05, .13)) for _ in range(4)]
    y = .15
    k = 0
    while y < H - .75:
        t = y / H
        rr = R * (min(1, .55 + t * 3.0)) * (1 - t ** 2.6) ** .75
        nb = max(3, int((9.5 if niveau == 0 else 4.2) * rr / R + 1.2))
        for j in range(nb):
            a = 6.283 * j / nb + k * 1.1 + r.gauss(0, .2)
            bos = 1 + sum(m * math.sin(a * (i + 1) + y * f + p) for i, (p, f, m) in enumerate(ondes))
            o = V(math.cos(a), 0, math.sin(a))
            s = r.uniform(1.15, 1.6) * (1 if niveau == 0 else 1.5) * (1 - .25 * t)
            q = o * rr * bos * r.uniform(.42, .72) + V(0, y + r.uniform(-.15, .15), 0)
            d = norme(HAUT + o * (.20 * (1 - t)) + alea(r) * .10)
            fe.carte(atl, 'cypres', q, d, norme(o + alea(r) * .55), s, 2 if niveau == 0 else 1, 1, -.10, 0, lambda q, z: norme(q * V(1, 0, 1)) * .9 + HAUT * .25 + z * .25, (.1 + .3 * t, .25 + .4 * t), r.random(), r.random() < .5, large=1.15)
            cs.append(q + d * .6 * s)
        y += (.30 if niveau == 0 else .52) * r.uniform(.8, 1.2)
        k += 1
    for j in range(3):
        a = j * 1.05
        fe.carte(atl, 'cypres', V(0, H - 1.25, 0), HAUT, V(math.cos(a), 0, math.sin(a)), 1.2, 2 if niveau == 0 else 1, 1, 0, 0, lambda q, z: z * .5 + HAUT * .3 + q * V(3, 0, 3), (.3, .6), .5)
    ombrer(fe, cs, .8, .07, mini=.34)
    return bois, fe
