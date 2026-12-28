#!/usr/bin/env python3
"""Mesure les scènes rendues par verifier.ts. Usage : python3 -I mesures.py dossier-des-rendus [--images]
Ne juge jamais si un son est beau : seulement ce qui se compte."""
import json, os, re, subprocess, sys
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI); RACINE = os.path.dirname(os.path.dirname(ICI))
import numpy as np
from traitement import SR, niveau
R = sys.argv[1]; IMAGES = '--images' in sys.argv; CAP = os.path.join(RACINE, 'docs/captures/sons'); db = lambda v: 20 * np.log10(max(v, 1e-9)); P = {'defauts': []}
scene = lambda n: np.fromfile(os.path.join(R, n + '.f32'), '<f4').astype(np.float64).reshape(-1, 2)
rms = lambda x: np.sqrt((x ** 2).mean() + 1e-20)
def bande(x, a, b): X = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR); return 10 * np.log10(X[(f >= a) & (f < b)].sum() / X.sum() + 1e-15)
def centre(x): X = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR); return (X * f).sum() / X.sum()
def clic(x):
    """Un clic est un à-coup isolé dans l'aigu : rapport entre l'énergie de 0,7 ms et la médiane des 60 ms autour."""
    d = np.diff(x, 2, prepend=[0, 0]) ** 2; W = 32; e = d[:len(d) // W * W].reshape(-1, W).mean(1) + 1e-14; k = 45; v = np.lib.stride_tricks.sliding_window_view(np.pad(e, k, 'reflect'), 2 * k + 1); return 10 * np.log10(e / np.median(v, 1))

# ---- raccords des boucles, sur les fichiers réellement livrés
print('RACCORDS (dans les fichiers Opus et AAC livrés)'); src = open(os.path.join(RACINE, 'apps/client/src/audio/paquets.ts')).read(); mauvais = 0; total = 0
for bloc in re.finditer(r'^  "(\w+)": \{ version.*?sons: \{\n(.*?)^  \} \},', src, re.S | re.M):
    nom = bloc[1]
    for ext in ('ogg', 'm4a'):
        y = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(RACINE, f'apps/client/public/sons/{nom}.{ext}'), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(np.float64)
        for l in re.finditer(r'^    "([\w-]+)": (\[.*\]),$', bloc[2], re.M):
            for i, d in enumerate(json.loads(l[2])):
                if 'b' not in d: continue
                a, b = (int(round(v * SR)) for v in d['b']); z = np.concatenate([y[a:b]] * 2 + [y[a:b][:4800]]); c = clic(z); W = 32; j = (b - a) // W; ici = c[j - 3:j + 4].max(); ailleurs = np.percentile(np.concatenate([c[60:j - 10], c[j + 10:2 * j - 10]]), 99.5); saut = abs(y[b - 1] - y[a]) / (np.abs(np.diff(y[a:b])).max() + 1e-9); total += 1
                if ici > max(ailleurs + 3, 9) or saut > 1.3: mauvais += 1; P['defauts'].append(f'raccord {nom}/{l[1]}/{i}.{ext}'); print(f'  À REVOIR {nom}/{l[1]}/{i}.{ext} : raccord {ici:.1f} dB, ailleurs {ailleurs:.1f} dB, saut {saut:.2f}')
print(f'  {total} raccords mesurés, {mauvais} au-dessus du reste de la boucle')

print('SCÈNES'); noms = sorted(f[:-4] for f in os.listdir(R) if f.endswith('.f32'))
for n in noms:
    x = scene(n); m = x.mean(1); c = np.abs(x).max(); plat = int((np.abs(x) > 0.985).sum())
    print(f'  {n:<30} crête {db(c):6.1f} dBFS  efficace {db(rms(x)):6.1f}  échantillons écrêtés {plat}  continu {abs(x.mean()):.5f}')
    if plat or not np.isfinite(x).all() or c < 0.01: P['defauts'].append('scène ' + n)

print('CONTINUITÉ DES BALAYAGES (760 à 5600 tr/min affichés, 10 s)')
for n in noms:
    if not n.startswith('balayage'): continue
    m = scene(n).mean(1)[SR:11 * SR]; W = 4800; L = np.array([niveau(m[i:i + W]) for i in range(0, len(m) - W, W)]); C = np.array([centre(m[i:i + W]) for i in range(0, len(m) - W, W)]); lis = np.convolve(L, np.ones(5) / 5, 'valid'); k = clic(m); print(f"  {n:<30} niveau {L.min():6.1f} à {L.max():6.1f} dB, plus gros pas lissé {np.abs(np.diff(lis)).max():4.1f} dB par 0,1 s ; centre spectral {C.min():5.0f} à {C.max():5.0f} Hz, plus gros pas ×{np.exp(np.abs(np.diff(np.log(np.convolve(C, np.ones(5) / 5, 'valid')))).max()):.2f} ; plus fort à-coup {k[90:-90].max():.0f} dB")

def existe(n): return n in noms
print('EFFETS')
if existe('cote-chargee'):
    m = scene('cote-chargee').mean(1); a, b = m[3 * SR:5 * SR], m[12 * SR:15 * SR]; e = lambda x: np.abs(x); f = lambda x: np.std([rms(x[i:i + 960]) for i in range(0, len(x) - 960, 960)]) / rms(x)
    print(f'  côte : plat {db(rms(a)):.1f} dB, centre {centre(a):.0f} Hz, battement {f(a):.2f} → en côte {db(rms(b)):.1f} dB, centre {centre(b):.0f} Hz, battement {f(b):.2f}')
if existe('tunnel'):
    m = scene('tunnel').mean(1); g = lambda a, b: m[int(a * SR):int(b * SR)]; print(f'  tunnel : dehors {db(rms(g(2, 3.8))):.1f} dB → dedans {db(rms(g(4.8, 5.9))):.1f} dB ; vitre ouverte {db(rms(g(9.4, 10.8))):.1f} dB, part au-dessus de 2 kHz {bande(g(4.8, 5.9), 2000, 20000):.1f} → {bande(g(9.4, 10.8), 2000, 20000):.1f} dB')
for n in ('klaxon-dehors', 'klaxon-tunnel'):
        if existe(n): m = scene(n).mean(1); print(f'    {n}, par 0,2 s après le relâché :', ' '.join(f'{db(rms(m[int((1.6 + i * 0.2) * SR):int((1.8 + i * 0.2) * SR)])):.0f}' for i in range(8)))
for n, v in (('depassement', 25), ('depassement-camion', 20)):
    if not existe(n): continue
    x = scene(n); m = x.mean(1); W = 16384; tp = 4.0 if v == 25 else 4.5
    def spec(t): s = m[int(t * SR):int((t + 0.6) * SR)]; X = np.abs(np.fft.rfft(s * np.hanning(len(s)), 8 * W)); f = np.fft.rfftfreq(8 * W, 1 / SR); u = np.geomspace(90, 1500, 6000); return np.log(np.interp(u, f, X) + 1e-9), u
    a, u = spec(tp - 0.9); b, _ = spec(tp + 0.4); lis = lambda y: y - np.convolve(np.pad(y, 200, 'edge'), np.ones(401) / 401, 'valid'); a, b = lis(a), lis(b); r = np.log(u[1] / u[0]); best = max(range(0, 520), key=lambda k: (a[k:] * b[:len(b) - k]).mean() if k else (a * b).mean()); th = (343 + v) / (343 - v); d = lambda t: x[int(t * SR):int((t + 0.3) * SR)]
    print(f'  {n} : hauteur approche / éloignement ×{np.exp(best * r):.3f} (théorie ×{th:.3f}) ; {db(rms(d(0.5))):.0f} dB à l’arrivée, {db(rms(d(tp - 0.15))):.0f} dB au passage, {db(rms(d(8))):.0f} dB au loin')
if existe('pluie-caravane'):
    m = scene('pluie-caravane').mean(1); g = lambda a, b: m[int(a * SR):int(b * SR)]; print(f'  pluie : dehors {db(rms(g(2, 3.8))):.1f} dB, centre {centre(g(2, 3.8)):.0f} Hz → caravane {db(rms(g(6.5, 8))):.1f} dB, {centre(g(6.5, 8)):.0f} Hz → isolée {db(rms(g(14, 15.3))):.1f} dB, {centre(g(14, 15.3)):.0f} Hz')
if existe('nuit-au-lac'):
    m = scene('nuit-au-lac').mean(1); X = [bande(m[int(t * SR):int((t + 0.2) * SR)], 25, 160) + 2 * db(rms(m[int(t * SR):int((t + 0.2) * SR)])) / 2 for t in np.arange(9.5, 19, 0.1)]; base = np.median(X[:50]); k = next((i for i, v in enumerate(X) if v > base + 6), None); print(f'  tonnerre : éclair à 9,0 s à 2400 m, grave qui monte à {9.5 + 0.1 * k if k is not None else float("nan"):.1f} s (théorie {9 + 2400 / 343:.1f} s)')
if existe('caravane-freinage'):
    m = scene('caravane-freinage').mean(1); print(f'  freinage : avant {db(rms(m[int(5.5 * SR):int(6.9 * SR)])):.1f} dB, dans la seconde qui suit {db(rms(m[int(7.1 * SR):int(8.1 * SR)])):.1f} dB')
if IMAGES:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    for f, l in (('scenes', ['cote-chargee', 'tunnel', 'depassement', 'depassement-camion', 'pluie-caravane', 'route', 'nuit-au-lac', 'caravane-freinage', 'atelier']), ('moteurs', [n for n in noms if n.startswith('moteur-')])):
        l = [n for n in l if existe(n)]; h = f == 'moteurs'; fig, ax = plt.subplots(-(-len(l) // 2), 2, figsize=(18, 3.1 * -(-len(l) // 2)), squeeze=False); [a.axis('off') for a in ax.flat]
        for a, n in zip(ax.flat, l): a.axis('on'); m = scene(n).mean(1); a.specgram(m + 1e-9 * np.random.randn(len(m)), NFFT=8192 if h else 2048, Fs=SR, noverlap=6144 if h else 1024, cmap='magma', vmin=-150, vmax=-45); a.set_ylim(20, 1200 if h else 12000); (a.set_yscale('symlog', linthresh=500) if not h else None); a.set_title(n, fontsize=10); a.set_ylabel('Hz')
        fig.tight_layout(); fig.savefig(os.path.join(CAP, f'spectres-{f}.png'), dpi=70); plt.close(fig)
    b = [n for n in noms if n.startswith('balayage')]; fig, ax = plt.subplots(-(-len(b) // 2), 2, figsize=(18, 2.6 * -(-len(b) // 2)), squeeze=False)
    for a, n in zip(ax.flat, b): m = scene(n).mean(1); a.specgram(m + 1e-9 * np.random.randn(len(m)), NFFT=8192, Fs=SR, noverlap=6144, cmap='magma', vmin=-150, vmax=-45); a.set_ylim(0, 1000); a.set_title(n, fontsize=9)
    fig.tight_layout(); fig.savefig(os.path.join(CAP, 'spectres-balayages.png'), dpi=60)
if IMAGES:  # extraits à écouter : même mixage que le jeu, simplement remontés ensemble à -1,5 dB de crête
    EX = {'1-cote-chargee-petit-moteur-cinq-remorques': ['cote-chargee'], '2-tunnel-klaxon-vitre-ouverte': ['tunnel'], '3-depassements-voiture-puis-camion': ['depassement', 'depassement-camion'], '4-pluie-et-orage-dans-la-caravane': ['pluie-caravane'], '5-route-rapports-gravier-pont-bande': ['route'], '6-caravane-freinage-brusque': ['caravane-freinage'], '7-nuit-au-lac-et-tonnerre': ['nuit-au-lac'], '8-atelier-outils-attelage-klaxon': ['atelier'], '9-moteurs-bicylindre-essence-diesel': ['moteur-bicylindre', 'moteur-quatre16', 'moteur-diesel21'], '10-moteurs-six-camion-electrique': ['moteur-six30', 'moteur-camion60', 'moteur-electro60']}
    for f, l in EX.items():
        if not all(existe(n) for n in l): continue
        x = np.concatenate([scene(n) for n in l]); F = SR // 5; u = np.linspace(0, 1, F)[:, None]; x[:F] *= u; x[-F:] *= u[::-1]; x *= 10 ** (-1.5 / 20) / np.abs(x).max()
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libopus', '-b:a', '112k', os.path.join(CAP, f + '.ogg')], input=x.astype('<f4').tobytes(), check=True)
print('DÉFAUTS :', P['defauts'] or 'aucun'); sys.exit(1 if P['defauts'] else 0)
