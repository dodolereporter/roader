"""Applique habits.jambes aux pièces déjà converties, sans les reconvertir. Usage : python3 corriger_jambes.py dossier_habits dossier_sortie"""
import sys, os
S, O = sys.argv[1:3]; sys.argv = ['x', O, 'rien']
import numpy as np, mh, paquet, habits
from garde_robe import PIECES
for d in PIECES:
    f = f"{S}/{d['id']}.bin"
    if d['cat'] not in ('bas', 'combinaison') and d['id'] != 'bottes_fourrees' or not os.path.exists(f): continue
    m, a = paquet.lire(f)[:2]; v = habits.REF[a['bv'].reshape(-1, 3)]; w = a['bw'].reshape(-1, 3, 1); y = (v * w).sum(1)[:, 1] + a['bd'].reshape(-1, 3)[:, 1]
    n = mh.NCORPS; e = lambda k: np.unpackbits(a[k], bitorder='little')[:n].astype(bool); vu, er = habits.jambes(e('couvre'), e('cache'), y.min(), d, y.max())
    print(d['id'], 'ourlet', round(float(y.min()), 2), 'cachés', e('cache').sum(), '->', er.sum()); a['couvre'], a['cache'] = np.packbits(vu, bitorder='little'), np.packbits(er, bitorder='little'); paquet.ecrire(f"{O}/{d['id']}.bin", m, a)
