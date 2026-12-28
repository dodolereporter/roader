"""Remet à jour les matières des GLB livrés d'après la table M de base.py, sans rien reconstruire. Lancer : blender -b -P rematiere.py"""
import glob
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base
from base import json, struct

for f in sorted(glob.glob(os.path.join(base.DOSSIER, '*.glb'))):
    b = open(f, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]; j = json.loads(b[20:20 + n])
    for k in ('images', 'textures', 'samplers'): j.pop(k, None)
    s = json.dumps(j, ensure_ascii=False, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4)
    with open(f, 'wb') as o: o.write(struct.pack('<4sII', b'glTF', 2, 20 + len(s) + len(b) - 20 - n) + struct.pack('<I4s', len(s), b'JSON') + s + b[20 + n:])
    print(os.path.basename(f), len(base._habille(f)), 'textures')
