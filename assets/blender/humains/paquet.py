"""Petit format binaire commun : « HUM1 », en-tête JSON, tableaux alignés, le tout compressé en gzip."""
import gzip, json, struct
import numpy as np

T = {'float32': 'f4', 'uint32': 'u4', 'uint16': 'u2', 'int16': 'i2', 'uint8': 'u1', 'int8': 'i1'}


def ecrire(chemin, meta, tableaux):
    corps, desc = b'', {}
    for n, a in tableaux.items():
        a = np.ascontiguousarray(a); corps += b'\0' * (-len(corps) % 4)
        desc[n] = [T[a.dtype.name], len(corps), int(a.size)]; corps += a.tobytes()
    e = json.dumps({**meta, 'tableaux': desc}, ensure_ascii=False, separators=(',', ':')).encode()
    e += b' ' * (-len(e) % 4)
    with open(chemin, 'wb') as fh: fh.write(gzip.compress(b'HUM1' + struct.pack('<I', len(e)) + e + corps, 9, mtime=0))


def lire(chemin):
    b = gzip.decompress(open(chemin, 'rb').read()); n = struct.unpack('<I', b[4:8])[0]; m = json.loads(b[8:8 + n]); o = 8 + n
    inv = {v: k for k, v in T.items()}
    return m, {k: np.frombuffer(b, inv[t], c, o + d) for k, (t, d, c) in m['tableaux'].items()}
