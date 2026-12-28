"""Convertit les pièces de garde_robe.py : liaison au corps, poids, peau masquée, niveaux de détail, textures.
Usage : python3 habits.py dossier_sortie [id ...]"""
import glob, json, os, re, sys
import numpy as np
from PIL import Image, ImageFilter
import couture, mh, outils, paquet, retouches
from garde_robe import PIECES

OUT = sys.argv[1]; SEUL = set(sys.argv[2:])
R = np.load(__import__('os').environ.get('CORPS_REF', 'corps_ref.npz')); REF, W = R['ref'], R['W']
BT = []
for i, f in enumerate(mh.base()[2]):
    if mh.base()[4][i] == 'body': BT += [(f[0], f[1], f[2]), (f[0], f[2], f[3])]
BT = np.array(BT); BN = outils.normales(REF, BT); V1 = [set() for _ in range(mh.NCORPS)]
for a, b, c in BT: V1[a] |= {b, c}; V1[b] |= {a, c}; V1[c] |= {a, b}


def composantes(n, faces):
    p = list(range(n))
    def r(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    for q in faces:
        for x in q[1:]: p[r(x)] = r(q[0])
    lab = [r(q[0]) for q in faces]; u, k = np.unique(lab, return_counts=True); o = u[np.argsort(-k, kind='stable')]
    rang = {l: i for i, l in enumerate(o)}
    return np.array([rang[l] for l in lab])


def couverture(pos, tri, loin):
    """Sommets du corps recouverts : un rayon le long de la normale rencontre l'habit ; bord retiré d'un anneau."""
    A, B, C = pos[tri[:, 0]], pos[tri[:, 1]], pos[tri[:, 2]]; e1, e2 = B - A, C - A
    lo, hi = pos.min(0) - loin, pos.max(0) + loin; cand = np.where(((REF[:mh.NCORPS] > lo) & (REF[:mh.NCORPS] < hi)).all(1))[0]
    cen = (A + B + C) / 3; ray = np.sqrt(((np.stack([A, B, C]) - cen) ** 2).sum(2).max(0)); vu = np.zeros(mh.NCORPS, bool)
    for s in range(0, len(cand), 256):
        i = cand[s:s + 256]; d = BN[i]; o = REF[i] - d * .12
        m = o.mean(0); g = np.sqrt(((o - m) ** 2).sum(1).max()); T = np.where(np.sqrt(((cen - m) ** 2).sum(1)) < g + ray + loin + .2)[0]
        if not len(T): continue
        P = np.cross(d[:, None], e2[None, T]); det = (P * e1[None, T]).sum(2); q = np.where(abs(det) < 1e-12, 1e-12, det)
        t = o[:, None] - A[None, T]; u = (t * P).sum(2) / q; Q = np.cross(t, np.broadcast_to(e1[None, T], t.shape)); v = (d[:, None] * Q).sum(2) / q; k = (e2[None, T] * Q).sum(2) / q
        vu[i] = ((u >= -1e-3) & (v >= -1e-3) & (u + v <= 1.001) & (k > 0) & (k < loin + .12)).any(1)
    er = vu.copy()
    for i in np.where(vu)[0]:
        if not all(vu[j] for j in V1[i]): er[i] = False
    return vu, er


def jambes(vu, er, bas, d, haut=0):
    """Sous un pantalon ou une jupe, toute la jambe est couverte jusque près de l'ourlet : une étoffe ample ou une foulée ne laisse plus percer la peau ni la chaussette."""
    if d.get('ferme') or d['id'] == 'bottes_fourrees': j = REF[:mh.NCORPS, 1] < haut - (.08 if d['id'] == 'bottes_fourrees' else .55); return vu | j, er | j
    if d['cat'] not in ('bas', 'combinaison'): return vu, er
    y, x = REF[:mh.NCORPS, 1], np.abs(REF[:mh.NCORPS, 0]); j = (y < (.4 if d.get('jupe') else -.5)) & (y > bas + (1.2 if d.get('jupe') else .4)) & (x < 2.6) & (W[:mh.NCORPS][:, [i for i, o in enumerate(R['os']) if 'leg' in str(o)]].sum(1) > .5)
    return vu | j, er | j


def proche(p):
    r = np.zeros(len(p), int); B = REF[:mh.NCORPS]; b2 = (B * B).sum(1)
    for s in range(0, len(p), 512): q = p[s:s + 512]; r[s:s + 512] = np.argmin(b2[None] - 2 * q @ B.T, 1)
    return r


def amas(p, tri, cible):
    """Réduction grossière, vue de loin seulement : les sommets d'une même case de grille sont confondus."""
    pas = .12
    while True:
        c = np.unique(np.floor(p / pas).astype(int), axis=0, return_inverse=True)[1].ravel(); n = c.max() + 1; m = np.stack([np.bincount(c, p[:, k], n) for k in range(3)], 1) / np.bincount(c, minlength=n)[:, None]
        o = np.lexsort((((p - m[c]) ** 2).sum(1), c)); rep = np.zeros(n, int); rep[c[o][::-1]] = o[::-1]; t = rep[c[tri]]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
        u = np.unique(np.sort(t, 1), axis=0, return_index=True)[1]; t = t[np.sort(u)]
        if len(t) <= cible: return t
        pas *= 1.15


def lire_mhmat(d):
    r = {}
    for f in sorted(glob.glob(d + '/*.mhmat')):
        for l in open(f, encoding='utf-8', errors='replace'):
            t = l.split(None, 1)
            if len(t) == 2 and t[0].endswith('Texture'):
                p = os.path.normpath(os.path.join(d, t[1].strip()))
                if os.path.exists(p): r.setdefault(t[0], p)
    return r


def flou(a, r): return np.asarray(Image.fromarray(a.astype(np.float32), 'F').filter(ImageFilter.BoxBlur(r)) if 0 else _flou(a, r))
def _flou(a, r):
    for ax in (0, 1):
        c = np.cumsum(np.pad(a, [(r + 1, r) if k == ax else (0, 0) for k in (0, 1)], 'edge'), ax)
        a = (np.take(c, range(2 * r + 1, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - 2 * r - 1), ax)) / (2 * r + 1)
    return a


def dominante(rgb, uvs):
    """Couleur la plus présente sur les zones réellement utilisées par les UV."""
    h, w, _ = rgb.shape; p = rgb[np.clip(((1 - uvs[:, 1] % 1) * h).astype(int), 0, h - 1), np.clip((uvs[:, 0] % 1 * w).astype(int), 0, w - 1)].astype(float)
    k = (p // 32).astype(int); c = k[:, 0] * 64 + k[:, 1] * 8 + k[:, 2]; u, n = np.unique(c, return_counts=True)
    m = np.isin(c, u[np.argsort(-n)[:3]]); return np.median(p[m], 0), p


def traiter(d):
    src = os.path.join(mh.SOURCES, d['src']); mc = sorted(glob.glob(src + '/*.mhclo'))[0]; m = mh.lire_mhclo(mc)
    v0, vt, F, FT, _ = mh.lire_obj(os.path.join(src, m['meta'].get('obj_file', os.path.basename(mc)[:-6] + '.obj')))
    assert len(v0) == len(m['v']), (len(v0), len(m['v']))
    composantes_d = composantes(len(v0), F) if d.get('gonfle') else None
    if d['c'] is not None: k = composantes(len(v0), F); g = [i for i in range(len(F)) if k[i] in d['c']]; F = [F[i] for i in g]; FT = [FT[i] for i in g]
    if not len(vt): vt = np.zeros((1, 2)); FT = [[0] * len(f) for f in F]
    if d.get('plis'): _, i0, iv = np.unique(np.round(vt, 4), axis=0, return_index=True, return_inverse=True); vt = vt[i0]; iv = iv.ravel(); FT = [[int(iv[x]) for x in f] for f in FT]   # coutures écrites en double
    if d.get('epais'):
        p_ = mh.ajuster(m, REF); t_ = np.array([[f[0], f[i], f[i + 1]] for f in F for i in range(1, len(f) - 1)]); n_ = outils.normales(p_, t_); k_ = composantes(len(v0), F); g_ = [np.unique([x for i, f in enumerate(F) if k_[i] == c for x in f]) for c in range(max(k_) + 1)]; gr = np.concatenate([q for q in g_ if np.ptp(p_[q], 0).max() > 1.2])
        for q in g_:   # un bouton suit l'étoffe qui le porte, il ne gonfle pas
            if np.ptp(p_[q], 0).max() <= 1.2: n_[q] = n_[gr[np.argmin(((p_[gr] - p_[q].mean(0)) ** 2).sum(1))]]
        m['d'] = m['d'] + n_ * d['epais'] * (1 - .9 * np.clip((np.abs(p_[:, 0]) - 1.1) / .5, 0, 1) * np.clip((p_[:, 1] - 4) / .6, 0, 1) * np.clip((3 - np.abs(p_[:, 0])) / .7, 0, 1))[:, None] * np.where((np.abs(p_[:, 0]) > 1.9) & (p_[:, 1] > 1.2), .3, 1)[:, None]   # l'épaule ne s'élargit pas
    if d.get('mince'):   # cuisses trop bouffantes : l'étoffe revient vers la jambe, sans rien changer à la taille ni à l'ourlet
        p_ = mh.ajuster(m, REF); y = p_[:, 1]; k = d['mince'] * np.clip((.6 - y) / 1.2, 0, 1) * np.clip((y + 6.6) / 1.5, 0, 1); b_ = REF[proche(p_)] ; e_ = p_ - b_; l_ = np.linalg.norm(e_, axis=1); m['d'] = m['d'] - e_ * (k * np.clip((l_ - .12) / np.maximum(l_, 1e-6), 0, 1))[:, None]
    if d.get('couture'): p_ = mh.ajuster(m, REF); t_ = np.array([[f[0], f[i], f[i + 1]] for f in F for i in range(1, len(f) - 1)]); F, FT, vt, nb = couture.coudre(d['couture'], m, p_, F, FT, vt, outils.normales(p_, t_), t_, REF); v0 = np.zeros((nb, 3))
    carte, uv, tri = outils.par_uv(F, FT, vt)
    pos = mh.ajuster(m, REF)
    if d.get('ourlets') or d.get('baisse'):   # col, poignets et bas de jambe : le bord ouvert est lissé le long de lui-même ; couvre-chef enfoncé
        D = np.zeros_like(pos); D[:, 1] -= d.get('baisse', 0)
        if d.get('ourlets'):
            f = carte[tri]; e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); q, n = np.unique(np.sort(e, 1), axis=0, return_counts=True); b = q[n == 1]; b = np.concatenate([b, b[:, ::-1]]); g = np.bincount(b[:, 0], minlength=len(pos)); bord = g > 0; r = pos.copy()
            for _ in range(d['ourlets']): r[bord] += (np.stack([np.bincount(b[:, 0], r[b[:, 1], i], len(pos)) for i in range(3)], 1)[bord] / g[bord, None] - r[bord]) * .5
            dep = r - pos; e2 = np.concatenate([q, q[:, ::-1]]); g2 = np.maximum(np.bincount(e2[:, 0], minlength=len(pos)), 1)
            for _ in range(3): dep = np.where(bord[:, None], r - pos, np.stack([np.bincount(e2[:, 0], dep[e2[:, 1], i], len(pos)) for i in range(3)], 1) / g2[:, None])
            D += dep
        m['d'] = m['d'] + D; pos = pos + D
    if d.get('gonfle') or d.get('lisse'):   # ceinture posée par-dessus l'étoffe ; épaules trop anguleuses adoucies
        n = outils.normales(pos, carte[tri]); D = np.zeros_like(pos)
        for c, e in d.get('gonfle', {}).items(): q = np.unique([x for i, f in enumerate(F) if composantes_d[i] == c for x in f]); D[q] += n[q] * e
        if d.get('lisse'):
            y0, x0, tours = d['lisse']; k = np.clip((pos[:, 1] - y0) / .5, 0, 1) * np.clip((np.abs(pos[:, 0]) - x0) / .3, 0, 1); f = carte[tri]; e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); g = np.maximum(np.bincount(e[:, 0], minlength=len(pos)), 1); r = pos.copy()
            for _ in range(tours): r += (np.stack([np.bincount(e[:, 0], r[e[:, 1], i], len(pos)) for i in range(3)], 1) / g[:, None] - r) * k[:, None]
            D += r - pos
        m['d'] = m['d'] + D; pos = pos + D
    # poids : mélange des sommets porteurs, avec lissage pour les étoffes
    w = (W[m['v']] * np.clip(m['w'], 0, None)[:, :, None]).sum(1); w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
    for o_, genre, nu, nv in m.get('nappes', []):   # l'étoffe flottante répartit le mouvement au lieu de se casser entre bras et buste
        s_ = np.s_[o_:o_ + nu * nv]; g_ = w[s_].reshape(nu, nv, -1)
        for _ in range(30 if genre == 'cape' else 12): q_ = np.pad(g_, ((1, 1), (1, 1), (0, 0)), 'edge'); q_ = (q_[:-2, 1:-1] + q_[2:, 1:-1] + q_[1:-1, :-2] + q_[1:-1, 2:]) / 4; q_[:, 0] = g_[:, 0]; g_ = q_
        if genre == 'pan':
            os_ = list(R['os']); p_ = pos[s_].reshape(nu, nv, 3); b = np.clip((.75 - p_[..., 1]) / 1.7, 0, 1); b = b * b * (3 - 2 * b); gx = np.clip(p_[..., 0] / 1.1 * .5 + .5, 0, 1); n_ = np.zeros_like(g_); n_[..., os_.index('upperleg01.L')] = b * gx; n_[..., os_.index('upperleg01.R')] = b * (1 - gx); n_[..., os_.index('root')] = 1 - n_.sum(-1); k = np.clip((1.2 - p_[..., 1]) / 1.2, 0, 1)[..., None]; g_ = g_ * (1 - k) + n_ * k
        w[s_] = g_.reshape(nu * nv, -1)
    if d.get('jupe'):
        os_ = list(R['os']); ty = pos[:, 1]; b = np.clip((1.2 - ty) / 3.5, 0, 1)   # la jupe suit moitié moins chaque jambe, l'entrejambe s'équilibre
        gx = np.clip(pos[:, 0] / 1.1 * .5 + .5, 0, 1); n = np.zeros_like(w); r = os_.index('root')
        n[:, os_.index('upperleg01.L')] = b * gx * .85; n[:, os_.index('upperleg01.R')] = b * (1 - gx) * .85; n[:, r] = 1 - n.sum(1); w = n
    u, inv = np.unique(carte, return_inverse=True)      # sommets réellement utilisés
    # au plus 4 influences
    jo = np.argsort(-w[u], 1)[:, :4]; jw = np.take_along_axis(w[u], jo, 1); jw /= jw.sum(1, keepdims=True); jq = np.round(jw * 255).astype(int); jq[:, 0] += 255 - jq.sum(1)
    # niveaux de détail ; chaussures : gauche d'abord
    if d.get('plis'):   # boutons, glissières : finement modelés à l'origine, invisibles à cette taille
        cf = composantes(len(v0), carte[tri].tolist() if 0 else [list(x) for x in carte[tri]]); garde = []
        for k in range(cf.max() + 1):
            g = tri[cf == k]; e_ = np.ptp(pos[carte[g]].reshape(-1, 3), 0).max(); garde.append(outils.simplifier(pos[carte] * .1, uv, g, [60 / len(g)], .5)[0] if e_ < .45 and len(g) > 80 else g)
        plein, tri = tri, np.concatenate(garde)
    nt = len(tri); cible0 = d.get('max', 9000)
    lods = [tri]
    if nt > cible0: lods = [outils.simplifier(pos[carte] * .1, uv, tri, [cible0 / nt], .03 if d.get('plis') else .01)[0]]
    lods += outils.simplifier(pos[carte] * .1, uv, lods[0], [.4, .1], .03)
    if len(lods[2]) > max(700, .16 * len(lods[0])): lods[2] = amas(pos[carte], lods[1], 800)   # coutures trop nombreuses pour l'algorithme fin
    e = {'chaussures': 1, 'chaussettes': 1, 'gants': 1}.get(d['cat']); ng = [0, 0, 0]
    if e:
        for k in range(3): g = pos[carte[lods[k]]][:, :, 0].mean(1) > 0; ng[k] = int(g.sum()); lods[k] = np.concatenate([lods[k][g], lods[k][~g]])
    vu, er = (np.zeros(mh.NCORPS, bool),) * 2
    if d['cat'] not in ('corps', 'dents', 'cils', 'sourcils', 'lunettes'): vu, er = couverture(pos, carte[lods[0]], .55 if d.get('jupe') else .7 if d['cat'] == 'veste' else .45)
    if d['cat'] == 'chapeau': vu[:] = er[:] = False
    vu, er = jambes(vu, er, pos[u][:, 1].min(), d, pos[u][:, 1].max())
    if any(q[1] == 'pan' for q in m.get('nappes', [])):   # sous les basques, la cuisse et son pantalon ne sont pas dessinés
        y = REF[:mh.NCORPS, 1]; j = (y < .6) & (y > pos[u][:, 1].min() + 1.0) & (np.abs(REF[:mh.NCORPS, 0]) < 2.1) & (W[:mh.NCORPS][:, [i for i, o in enumerate(R['os']) if 'leg' in str(o) or str(o) in ('root', 'spine05')]].sum(1) > .5); vu, er = vu | j, er | j
    # textures
    meta = {'id': d['id'], 'nom': d['nom'], 'cat': d['cat'], 'couche': d['couche'], 'trame': d['trame'], 'rug': d['rug'], 'ech': [[m['ech'][k][0], m['ech'][k][1], m['ech'][k][2]] if k in m['ech'] else None for k in 'xyz'], 'ng': ng}
    A3 = np.linalg.norm(np.cross(pos[carte[tri[:, 1]]] - pos[carte[tri[:, 0]]], pos[carte[tri[:, 2]]] - pos[carte[tri[:, 0]]]), axis=1).sum() * .01
    a, b, c = uv[tri[:, 0]], uv[tri[:, 1]], uv[tri[:, 2]]; A2 = np.abs((b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])).sum()
    meta['mpuv'] = float(np.sqrt(A3 / max(A2, 1e-6)))      # mètres par unité d'UV : échelle de la trame
    coul = np.full((len(carte), 3), 200, np.uint8)
    if not d.get('sanstex'):
        t = lire_mhmat(src); t.update({'diffuseTexture': os.path.join(src, d['texture'])} if 'texture' in d else {}); f = t.get('diffuseTexture') or sorted(glob.glob(src + '/*.png'))[0]
        im = Image.open(f); T = d.get('tex', 1024 if d['cat'] in ('haut', 'veste', 'bas', 'combinaison') else 512); rgba = im.convert('RGBA').resize((T, T), Image.LANCZOS); arr = np.array(rgba, np.float32)
        for x0, y0, x1, y1 in d.get('efface', []):   # logos retirés : fondu entre les bords du rectangle (coordonnées sur 1024)
            k = T / 1024; x0, y0, x1, y1 = (int(q * k) for q in (x0, y0, x1, y1)); f = np.linspace(0, 1, x1 - x0)[None, :, None]; arr[y0:y1, x0:x1] = arr[y0:y1, x0 - 1:x0] * (1 - f) + arr[y0:y1, x1:x1 + 1] * f
        ao = t.get('aomapTexture')
        rgb = arr[..., :3]
        if ao: rgb = rgb * (.55 + .45 * np.asarray(Image.open(ao).convert('L').resize((T, T), Image.LANCZOS)).astype(np.float32)[..., None] / 255)
        if 'peint' in d: rgb = np.asarray(getattr(retouches, d['peint'])(rgb.copy()), np.float32)
        if d.get('plis'): rgb = np.clip(rgb * retouches.plis(pos, plein, uv, carte, T, d['plis']), 0, 255)
        dom, p = dominante(rgb, uv[carte.argsort()] if 0 else uv); meta['dom'] = [round(float(x) / 255, 3) for x in dom]
        chroma = lambda q: q / np.maximum(q.sum(-1, keepdims=True), 40); meta['uni'] = round(float((np.abs(chroma(p) - chroma(dom)).sum(1) < .14).mean()), 2)
        meta['alpha'] = bool(d.get('alpha'))
        fin = np.dstack([rgb, arr[..., 3]]).clip(0, 255).astype(np.uint8)
        if d.get('alpha'): Image.fromarray(fin, 'RGBA').save(f"{OUT}/habits/{d['id']}_c.webp", quality=88, method=6, exact=True)
        else: Image.fromarray(fin[..., :3]).save(f"{OUT}/habits/{d['id']}_c.webp", quality=82, method=6)
        if not d.get('poil') and not d.get('alpha') and d['cat'] not in ('corps', 'dents'):
            nm = t.get('normalmapTexture') or next((x for x in glob.glob(src + '/*') if re.search(r'(nrm|norm|normals?|_nor|NORMAL)(_opengl)?\.(png|jpg)$', x, re.I)), None)
            if nm and not d.get('sansrelief'): n = np.asarray(Image.open(nm).convert('RGB').resize((T, T), Image.LANCZOS)).astype(np.float32); n[..., 2] = 255
            else:   # plis peints dans la couleur -> relief
                L = rgb.mean(2) / max(rgb.mean(), 1); L = _flou(L, 2); gx = np.roll(L, -1, 1) - np.roll(L, 1, 1); gy = np.roll(L, -1, 0) - np.roll(L, 1, 0)
                n = np.stack([127.5 - np.clip(gx * 5, -.8, .8) * 127, 127.5 + np.clip(gy * 5, -.8, .8) * 127, np.full_like(L, 255)], 2)
            Image.fromarray(n.clip(0, 255).astype(np.uint8)).save(f"{OUT}/habits/{d['id']}_n.webp", quality=86, method=6); meta['nor'] = True
        pt = np.asarray(Image.fromarray(fin[..., :3]).resize((64, 64), Image.BOX)); coul = pt[np.clip(((1 - uv[:, 1] % 1) * 64).astype(int), 0, 63), np.clip((uv[:, 0] % 1 * 64).astype(int), 0, 63)]
    X = np.array([-1, 1, 1])
    paquet.ecrire(f"{OUT}/habits/{d['id']}.bin", meta, {'pv': proche(pos[u]).astype(np.uint16), 'bv': m['v'][u].astype(np.uint16), 'bw': m['w'][u].astype(np.float32), 'bd': (m['d'][u] * X).astype(np.float32), 'carte': inv.astype(np.uint16), 'uv': uv, 'coul': coul.astype(np.uint8),
        'jo': jo.astype(np.uint8), 'jw': jq.astype(np.uint8), 'cache': np.packbits(er, bitorder='little'), 'couvre': np.packbits(vu, bitorder='little'), **{f'tri{k}': l[:, [0, 1, 2]].astype(np.uint16) for k, l in enumerate(lods)}})
    meta['tris'] = [len(l) for l in lods]; meta['cachees'] = int(er.sum()); return meta


if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    pk = {}
    for f in glob.glob(mh.SOURCES + '/*/x/packs/*.json'):
        for k, x in json.load(open(f)).items(): pk[k] = (os.path.basename(f)[:-5], x)
    l = [d for d in PIECES if not SEUL or d['id'] in SEUL]; cat = {}
    fc = OUT + '/habits/catalogue.json'
    if os.path.exists(fc): cat = {k: v for k, v in json.load(open(fc)).items() if SEUL or v['src']['paquet'] == 'roader'}
    with ProcessPoolExecutor(2) as ex:
        for d, r in zip(l, ex.map(traiter, l)):
            q, x = pk.get(os.path.basename(d['src']), ('mpfb', {})); r['src'] = {'paquet': q, 'piece': os.path.basename(d['src']), 'auteur': x.get('author') or 'MakeHuman Team', 'licence': x.get('license') or 'CC0', 'url': x.get('source', '')}
            cat[d['id']] = r; print(d['id'], r['tris'], 'cachés', r['cachees'], 'uni', r.get('uni'), r.get('dom'), r['src']['licence'])
    json.dump(cat, open(fc, 'w'), ensure_ascii=False, separators=(',', ':'))
