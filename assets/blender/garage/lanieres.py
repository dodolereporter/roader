"""Annule dans un GLB les triangles aberrants : très longs, très fins, et qui traversent la voiture en biais."""
import json
import struct
import sys
import numpy as np
T={5123:'<u2',5125:'<u4'}
def purger(f):
    b=bytearray(open(f,'rb').read()); n=struct.unpack('<I',b[12:16])[0]; g=json.loads(b[20:20+n]); O=28+n; tot=0
    for m in g['meshes']:
        for p in m['primitives']:
            a=g['accessors'][p['attributes']['POSITION']]; v=g['bufferViews'][a['bufferView']]; assert a['componentType']==5126 and v.get('byteStride',12)==12
            P=np.frombuffer(b,'<f4',a['count']*3,O+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,3).astype(float)
            a=g['accessors'][p['indices']]; v=g['bufferViews'][a['bufferView']]; o=O+v.get('byteOffset',0)+a.get('byteOffset',0); t=np.dtype(T[a['componentType']])
            I=np.frombuffer(b,t,a['count'],o).reshape(-1,3).copy(); D=np.stack([P[I[:,i]]-P[I[:,(i+1)%3]] for i in range(3)],1); L=np.linalg.norm(D,axis=2); k=L.argmax(1); d=np.abs(D[np.arange(len(I)),k])
            w=np.where((L.max(1)>1.5)&(L.min(1)<0.08)&(d[:,0]>0.5)&(d[:,2]>0.5))[0]
            if len(w): I[w]=I[w][:,:1]; b[o:o+I.nbytes]=I.astype(t).tobytes(); tot+=len(w); print(f.split('/')[-1],g['materials'][p['material']]['name'],len(w))
    if tot: open(f,'wb').write(b)


if __name__ == '__main__':
    for f in sys.argv[1:]:
        purger(f)
