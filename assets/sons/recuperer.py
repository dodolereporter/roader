#!/usr/bin/env python3
"""Récupère les seuls clips utiles de FSD50K (Zenodo, 4060432) par lectures partielles de l'archive découpée, sans télécharger ses 24 Go.

    python3 -I assets/sons/recuperer.py [dossier des clips]

Une requête toutes les 10 s, comme le demande le robots.txt de Zenodo. Seuls les clips CC0 passent. Écrit aussi assets/sons/sources.json."""
import json, os, struct, subprocess, sys, time, zipfile, zlib
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
from recettes import PAQUETS
BASE = 'https://zenodo.org/api/records/4060432/files/FSD50K.%s/content'; TAILLE = {'dev_audio.zip': 2306663327, 'eval_audio.zip': 3037675767}; PARTIE = 3221225472; PARTIES = {'d': ('dev', 5), 'e': ('eval', 1)}
CLIPS = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/.cache/roader-travail/sons/dl/clips'); META = os.path.join(CLIPS, '..', 'metadata'); os.makedirs(CLIPS, exist_ok=True); os.makedirs(META, exist_ok=True); dernier = [0.0]

def plage(f, a, b):
    for _ in range(5):
        time.sleep(max(0, 10 - (time.time() - dernier[0]))); dernier[0] = time.time()
        p = subprocess.run(['curl', '-sL', '--fail', '-A', 'curl', '-r', f'{a}-{b}', '--max-time', '300', BASE % f], capture_output=True)
        if p.returncode == 0 and len(p.stdout) == b - a + 1: return p.stdout
        time.sleep(20)
    sys.exit(f'Échec du téléchargement de {f}')

def index(s):
    c = os.path.join(CLIPS, '..', f'index_{s}.json')
    if os.path.exists(c): return json.load(open(c))
    z = f'{s}_audio.zip'; t = TAILLE[z]; q = plage(z, t - 65536, t - 1); i = q.rfind(b'PK\5\6'); taille, debut = struct.unpack('<II', q[i + 12:i + 20]); d = plage(z, debut, debut + taille - 1); o = {}; j = 0
    while d[j:j + 4] == b'PK\1\2':
        m, _, _, _, cs, us, nl, xl, cl, dk = struct.unpack('<HHHIIIHHHH', d[j + 10:j + 36]); o[os.path.basename(d[j + 46:j + 46 + nl].decode())[:-4]] = [m, cs, us, nl, dk, struct.unpack('<I', d[j + 42:j + 46])[0]]; j += 46 + nl + xl + cl
    json.dump(o, open(c, 'w')); return o

def clip(ident):
    """`ident` : d123 (jeu dev) ou e123 (jeu eval), 123 étant le numéro Freesound. Le nom du fichier vient de nous, jamais de l'archive."""
    s, fin = PARTIES[ident[0]]; m, cs, us, nl, dk, lo = index(s)[ident[1:]]; nom = lambda k: f'{s}_audio.zip' if k == fin else f'{s}_audio.z{k + 1:02d}'; long = lambda k: TAILLE[nom(k)] if k == fin else PARTIE
    bout = lo + 30 + nl + cs + 200; b = plage(nom(dk), lo, min(bout, long(dk)) - 1)
    if bout > long(dk) and dk < fin: b += plage(nom(dk + 1), 0, bout - long(dk) - 1)
    assert b[:4] == b'PK\3\4'; a, x = struct.unpack('<HH', b[26:30]); c = b[30 + a + x:30 + a + x + cs]; w = c if m == 0 else zlib.decompress(c, -15); assert len(w) == us and w[:4] == b'RIFF'
    open(os.path.join(CLIPS, ident + '.wav'), 'wb').write(w)

meta = os.path.join(META, 'metadata.zip')
if not os.path.exists(meta): subprocess.run(['curl', '-sL', '--fail', '-A', 'curl', '-o', meta, BASE % 'metadata.zip'], check=True)
with zipfile.ZipFile(meta) as z: infos = {s: json.loads(z.read(f'FSD50K.metadata/{s}_clips_info_FSD50K.json')) for s in ('dev', 'eval')}
voulus = {r['src'] for k, P in PAQUETS.items() if not sys.argv[2:] or k in sys.argv[2:] for r in P['sons']}; S = {}
for r in sorted({r['src'] for P in PAQUETS.values() for r in P['sons']}):
    m = infos[PARTIES[r[0]][0]][r[1:]]
    if 'publicdomain/zero' not in m['license']: sys.exit(f"{r} n'est pas CC0 : {m['license']}")
    S[r] = {'fichier': m['title'], 'auteur': m['uploader'], 'licence': m['license'], 'url': f'https://freesound.org/s/{r[1:]}/', 'archive': f'FSD50K.{PARTIES[r[0]][0]}_audio/{r[1:]}.wav'}
    if r in voulus and not os.path.exists(os.path.join(CLIPS, r + '.wav')): print('récupère', r, m['title'], flush=True); clip(r)
json.dump(S, open(os.path.join(ICI, 'sources.json'), 'w'), ensure_ascii=False, indent=1); print(len(S), 'clips sources, tous CC0')
