"""Triangles et dimensions des nouvelles essences, sans Blender : python3 compter.py"""
import json, os, sys, types
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.modules['bpy'] = types.ModuleType('bpy')
import numpy as np
import assembler as S
for ess, var, fich, fab, g, kw in S.ARBRES:
    if len(sys.argv) > 1 and ess not in sys.argv[1:]:
        continue
    o = []
    for n in (0, 1):
        b, f = fab(g, n, S.ATL[fich], S.ECO, **kw)
        P = np.concatenate([np.array(t.p) for t in (b, f) if len(t)])
        o.append(f'{len(b)}+{len(f)} h{P[:,1].max():.1f} r{np.quantile(np.hypot(P[:,0],P[:,2]),.98):.1f}')
    print(ess, var, ' | '.join(o))
for ess, var, fab in S.LANDES:
    print(ess, var, [len(fab(n, S.ATL['divers'])[1]) for n in (0, 1)], round(max(p[1] for p in fab(0, S.ATL['divers'])[1].p), 2))
