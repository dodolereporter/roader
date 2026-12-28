"""Traitements des sons : lecture et filtres par ffmpeg, mesure du régime, redressement des montées en régime, boucles sans clic, niveaux."""
import subprocess, numpy as np
SR = 48000

def lire(chemin, a=0.0, b=None, filtres=''):
    """Extrait en mono 48 kHz. `filtres` : chaîne ffmpeg appliquée avant la découpe."""
    af = ','.join(f for f in ('aresample=48000:resampler=swr:filter_size=64', filtres) if f)
    r = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', chemin, '-af', af, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(r, '<f4').astype(np.float64); return x[int(a * SR):None if b is None else int(b * SR)].copy()

def passe_haut(x, f):
    """Passe-haut sans déphasage, par transformée de Fourier : retire grondement et composante continue."""
    n = len(x); X = np.fft.rfft(np.concatenate([x, np.zeros(SR // 4)])); w = np.fft.rfftfreq(n + SR // 4, 1 / SR); r = (w / f) ** 4; return np.fft.irfft(X * r / (1 + r), n + SR // 4)[:n]

def suivre(x, bandes, demi=True, n=8192, pas=480, H=10):
    """Suit la fréquence d'allumage dans une bande donnée par des repères (temps, bas, haut). Peigne harmonique, puis chemin le plus probable."""
    T0, L, U = (np.array([b[k] for b in bandes], float) for k in range(3)); fs = np.geomspace(L.min(), U.max(), int(np.log(U.max() / L.min()) / 0.003) + 2); nf = len(fs)
    w = np.hanning(n); Z = 4 * n; y = np.concatenate([np.zeros(n // 2), x, np.zeros(n // 2)]); S = []; T = []; o = np.arange(1, H + 1)[:, None]; p = 1 / o ** 0.4
    for i in range(0, len(y) - n, pas):
        m = np.log(np.abs(np.fft.rfft(y[i:i + n] * w, Z)) + 1e-7); g = lambda c: m[np.clip((c * fs[None] * Z / SR).round().astype(int), 0, len(m) - 1)]; e = 0.27 if demi else 0.5
        s = ((g(o) - (g(o - e) + g(o + e)) / 2) * p).sum(0) / p.sum(); t = i / SR; s[(fs < np.interp(t, T0, L)) | (fs > np.interp(t, T0, U))] = -50; S.append(s); T.append(t)
    S = np.array(S); D = S[0].copy(); B = np.zeros(S.shape, int)
    for t in range(1, len(S)):
        q = np.stack([np.where((np.arange(nf) + d >= 0) & (np.arange(nf) + d < nf), D[np.clip(np.arange(nf) + d, 0, nf - 1)] - 0.04 * abs(d), -1e9) for d in range(-6, 7)]); k = q.argmax(0); B[t] = np.clip(np.arange(nf) + k - 6, 0, nf - 1); D = S[t] + q.max(0)
    k = [int(D.argmax())]
    for t in range(len(S) - 1, 0, -1): k.append(B[t][k[-1]])
    f = fs[np.array(k[::-1])]; c = 9; f = np.convolve(np.pad(f, c // 2, 'edge'), np.hanning(c + 2)[1:-1] / np.hanning(c + 2)[1:-1].sum(), 'valid'); return np.array(T), f

def redresser(x, T, f, cible):
    """Étire localement le temps pour que l'allumage reste à la fréquence `cible` : une rampe réelle devient un régime tenu."""
    t = np.arange(len(x)) / SR; phi = np.cumsum(np.interp(t, T, f)) / SR; tau = np.arange(int(phi[-1] / cible * SR)) / SR; src = np.interp(tau * cible, phi, t) * SR
    k = 4; X = np.fft.rfft(x); y = np.fft.irfft(np.concatenate([X, np.zeros(len(x) * k // 2 + 1 - len(X))]), len(x) * k) * k; return np.interp(src * k, np.arange(len(y)), y)

def boucle(x, duree, fond, periode=None, marge=0.0):
    """Cherche deux points qui se ressemblent, puis fond la fin dans ce qui précède le début. Rend une boucle dont le raccord est continu."""
    F = int(fond * SR); n = len(x); L = int(duree * SR); W = max(F, int(0.05 * SR)); best = (-9, 0, 0); env = np.sqrt(np.convolve(x ** 2, np.ones(W) / W, 'same')) + 1e-9
    a0 = int(marge * SR); debuts = np.linspace(F + a0, max(F + a0, n - L - F - a0 - 1), 24).astype(int)
    for s in np.unique(debuts):
        if s + L > n: continue
        plage = int((periode * 1.7 if periode else 0.12) * SR); lo = max(s + L - plage, s + 2 * F); hi = min(s + L + plage, n - 1); a = x[s - F:s]
        if hi - lo < 10 or lo - F < 0: continue
        z = x[lo - F:hi]; N = len(z) + F; c = np.fft.irfft(np.fft.rfft(z, 2 * N) * np.conj(np.fft.rfft(a, 2 * N)), 2 * N)[:hi - lo]; e = np.cumsum(np.concatenate([[0], z ** 2])); d = np.sqrt((e[F:F + hi - lo] - e[:hi - lo]) * (a ** 2).sum()) + 1e-9; r = c / d
        k = int(r.argmax()); note = r[k] - 0.6 * abs(np.log(env[s] / env[min(lo + k, n - 1)]))
        if note > best[0]: best = (note, s, lo + k, r[k])
    _, s, e, r = best; y = x[s:e].copy(); u = (np.arange(F) + 0.5) / F; q = max(0.0, r)
    # raccord : somme en amplitude quand les deux bords se ressemblent, en puissance sinon
    ga, gb = np.sin(u * np.pi / 2), np.cos(u * np.pi / 2); no = np.sqrt(ga ** 2 + gb ** 2 + 2 * q * ga * gb); y[-F:] = y[-F:] * gb / no + x[s - F:s] * ga / no; return y, r

def aplanir(x, tau=0.4, force=0.8):
    """Rend l'intensité constante le long d'une boucle : une bosse qui revient toutes les deux secondes s'entend tout de suite."""
    W = int(tau * SR); k = np.hanning(W); p = np.convolve(np.pad(x ** 2, W, 'wrap' if len(x) > W else 'reflect'), k / k.sum(), 'same')[W:-W]; e = np.sqrt(p) + 1e-9; return x * (e.mean() / e) ** force

def niveau(x):
    """Niveau perçu approché, en dB : on écoute les 100 ms les plus fortes, grave atténué comme par l'oreille."""
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); y = np.fft.irfft(X * (f ** 2 / (f ** 2 + 120 ** 2)) / np.sqrt(1 + (f / 9000) ** 4), len(x)); W = min(4800, len(y)); p = np.convolve(y ** 2, np.ones(W) / W, 'valid')[::W // 4 or 1]; return 10 * np.log10(np.sort(p)[-max(1, len(p) // 5):].mean() + 1e-12)

def regler(x, cible, crete=0.84, reduction=9):
    """Amène au niveau visé. Les pointes qui dépasseraient sont retenues en douceur (gain lissé sur 6 ms), de `reduction` dB au plus : jamais d'écrêtage."""
    g = min(10 ** ((cible - niveau(x)) / 20), crete * 10 ** (reduction / 20) / (np.abs(x).max() + 1e-9)); y = x * g
    if np.abs(y).max() <= crete: return y
    W = 289; p = np.lib.stride_tricks.sliding_window_view(np.pad(np.abs(y), W - 1, 'wrap'), W).max(1); r = np.minimum(1, crete / (p + 1e-9)); k = np.hanning(W + 2)[1:-1]; r = np.convolve(r, k / k.sum(), 'valid'); return y * r[:len(y)]

def bords(x, entree=0.003, sortie=0.04):
    a, b = int(entree * SR), int(sortie * SR); y = x.copy(); y[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2; y[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2; return y

def attaques(x, seuil=-26, ecart=0.15, avant=0.012):
    """Débuts des événements d'un enregistrement qui en contient plusieurs."""
    W = 480; e = 20 * np.log10(np.sqrt(np.convolve(x ** 2, np.ones(W) / W, 'same')) + 1e-9); s = e.max() + seuil; r = []; dernier = -1e9
    for i in range(0, len(e), 48):
        if e[i] > s:
            if (i - dernier) / SR > ecart: r.append(max(0, i / SR - avant))
            dernier = i
    return r

def tiers(x):
    """Enveloppe spectrale par tiers d'octave, en dB."""
    X = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR); c = 40 * 2 ** (np.arange(28) / 3); return c, np.array([10 * np.log10(X[(f >= a / 2 ** (1 / 6)) & (f < a * 2 ** (1 / 6))].mean() + 1e-20) if ((f >= a / 2 ** (1 / 6)) & (f < a * 2 ** (1 / 6))).any() else -200 for a in c])

def assortir(x, modeles, force=0.6, borne=12):
    """Rapproche le timbre de `x` de celui des modèles : deux enregistrements différents doivent se relayer sans changer de moteur."""
    c, a = tiers(x); m = np.mean([tiers(y)[1] - tiers(y)[1].mean() for y in modeles], 0); g = np.clip((m - (a - a.mean())) * force, -borne, borne); g = np.convolve(np.pad(g, 1, 'edge'), [0.25, 0.5, 0.25], 'valid')
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X * 10 ** (np.interp(np.log2(np.maximum(f, 20)), np.log2(c), g) / 20), len(x))

def adoucir_raies(x, seuil=9, a=800, b=7000):
    """Rabat les raies fixes (pompe, alternateur) qui dépassent de `seuil` dB le fond voisin : en boucle, elles deviennent un sifflet."""
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); h = f[1]; k = max(3, int(4 / h)) | 1; P = np.convolve(np.abs(X) ** 2, np.hanning(k + 2)[1:-1] / np.hanning(k + 2)[1:-1].sum(), 'same'); L = 10 * np.log10(P + 1e-20); w = max(9, int(60 / h)) | 1
    m = np.median(np.lib.stride_tricks.sliding_window_view(np.pad(L, w // 2, 'edge'), w), 1); g = -np.maximum(0, L - m - seuil) * ((f > a) & (f < b)); return np.fft.irfft(X * 10 ** (np.convolve(g, np.ones(k) / k, 'same') / 20), len(x))
