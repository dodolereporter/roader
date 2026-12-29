#!/usr/bin/env python3
"""Fabrique les paquets de sons du jeu à partir des clips CC0 récupérés par recuperer.py.

    python3 -I assets/sons/construire.py [dossier des clips] [paquet…]

Écrit apps/client/public/sons/*.ogg et *.m4a, apps/client/src/audio/paquets.ts et assets/sons/registre.json."""
import hashlib, json, os, re, subprocess, sys
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI); RACINE = os.path.dirname(os.path.dirname(ICI))
import numpy as np
from traitement import *
from recettes import PAQUETS, DATE

CLIPS = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/.cache/roader-travail/sons/dl/clips'); SEULS = sys.argv[2:]
SORTIE = os.path.join(RACINE, 'apps/client/public/sons'); TRAVAIL = os.path.join(CLIPS, '..', 'paquets'); os.makedirs(TRAVAIL, exist_ok=True); os.makedirs(SORTIE, exist_ok=True)
SOURCES = json.load(open(os.path.join(ICI, 'sources.json'))); TAMPON = 0.1  # s de boucle répétée de chaque côté : le décodeur et l'interpolation n'y voient aucun bord
np.random.seed(1)

def fabriquer(r):
    """Une recette → (signal, boucle, détails, régime)."""
    o = dict(r.get('o', {})); f = os.path.join(CLIPS, r['src'] + '.wav'); x = lire(f, 0, None, o.get('ff', '')); faits = ['mono 48 kHz']
    if o.get('ff'): faits.append('filtre ' + o['ff'])
    if 'suivi' in o:
        T, h = suivre(x, o['suivi'], H=o.get('H', 10)); a, b = r['de'], r['a']; k = (T >= a - 0.15) & (T <= b + 0.15); q = np.polyfit(T[k] - a, np.log(h[k]), o.get('degre', 3)); y = passe_haut(x, o.get('hp', 25))[int(a * SR):int(b * SR)]; t = np.arange(len(y)) / SR
        cible = o.get('cible') or o['tr'] / 60 * o.get('cyl', 4) / 2; x = redresser(y, t, np.exp(np.polyval(q, t)), cible); faits.append(f"régime redressé à {o['tr']} tr/min depuis une rampe réelle")
    else:
        if 'ev' in o: r['de'] = round(attaques(passe_haut(x, 80), o.get('seuil', -26), o.get('ecart', 0.15))[o['ev']], 3); r['a'] = round(r['de'] + o['long'], 3)
        if r['de'] < 0: r['de'] = round(len(x) / SR + r['de'], 3)
        x = passe_haut(x, o.get('hp', 25))[int(r['de'] * SR):None if r['a'] is None else int(r['a'] * SR)]
    faits.append(f"extrait {r['de']:g}–{'fin' if r['a'] is None else format(r['a'], 'g')} s"); tr = o.get('tr'); note = None
    if o.get('vitesse'): n = int(len(x) / o['vitesse']); x = np.interp(np.arange(n) * o['vitesse'], np.arange(len(x)), x); faits.append(f"vitesse ×{o['vitesse']}"); tr = round(tr * o['vitesse']) if tr else tr
    if o.get('raies'): x = adoucir_raies(x, o['raies']); faits.append('raies tonales adoucies')
    if o.get('comme'): x = assortir(x, [passe_haut(lire(os.path.join(CLIPS, i + '.wav'), a, b), 25) for i, a, b in o['comme']], o.get('comme_force', 0.6)); faits.append('timbre rapproché des boucles voisines')
    if o.get('air'):  # petite phrase : (demi-tons, durée) ; None = silence
        x = np.concatenate([np.zeros(int(d * SR)) if t is None else bords(np.interp(np.arange(int(d * SR)) * 2 ** (t / 12), np.arange(len(x)), x), 0.003, 0.03) for t, d in o['air']]); faits.append('note transposée : ' + ', '.join('silence' if t is None else f'{t:+d}' for t, _ in o['air']) + ' demi-tons')
    if o.get('exact'): return regler(x, r.get('n', -20)), True, faits + ['boucle bord à bord sur deux silences'], tr, None
    if 'attaque' in o:
        k = int(o['attaque'] * SR); y, note = boucle(x[k:], o['duree'], o['fond'], marge=0); q = np.correlate(np.concatenate([y, y])[:SR // 10 + len(y)], x[k:k + SR // 50], 'valid')[:len(y)]; d = int(q.argmax()); y = np.roll(y, -d); F = int(0.03 * SR); u = np.sin(np.linspace(0, np.pi / 2, F)) ** 2
        a = x[:k + F].copy(); a[k:] = a[k:] * (1 - u) + y[:F] * u; x = regler(np.concatenate([a, np.roll(y, -F)]), r['n']); faits.append(f'attaque réelle puis boucle, ressemblance {note:.2f}'); return x, k + F, faits, tr, note
    if 'duree' in o:
        if o.get('plat', True): x = aplanir(x, o.get('tau', 0.4), o.get('force', 0.8)); faits.append('intensité aplanie')
        per = 120 / tr if tr and 'cible' not in o else None; x, note = boucle(x, min(o['duree'], len(x) / SR * 0.86), o.get('fond', 0.06 if tr else 0.5), per); faits.append(f'boucle fondue, ressemblance {note:.2f}')
    else: x = bords(x, o.get('entree', 0.003), o.get('sortie', 0.05)); faits.append('bords fondus')
    x = regler(x, r.get('n', -20)); faits.append(f"niveau {niveau(x):.0f} dB"); return x, 'duree' in o, faits, tr, note

def assembler(nom, P):
    pistes, sons, lignes, t = [np.zeros(int(0.05 * SR))], {}, [], int(0.05 * SR)
    for r in P['sons']:
        x, tourne, faits, tr, note = fabriquer(r); l = sons.setdefault(r['cle'], []); S = SOURCES[r['src']]
        if tourne is not True and tourne:
            k = int(TAMPON * SR); L = x[tourne:]; e = np.concatenate([x, L[:k]]); d = {'d': t, 'f': t + len(x), 'b': [t + tourne, t + len(x)]}
        elif tourne:
            k = int(TAMPON * SR); e = np.concatenate([x[-k:] if len(x) >= k else np.tile(x, k // len(x) + 1)[-k:], x, x[:k]]); d = {'d': t + k, 'f': t + k + len(x), 'b': [t + k, t + k + len(x)]}
        else: e = x; d = {'d': t, 'f': t + len(x)}
        # secondes : quatre décimales ne suffisent pas à tomber sur un échantillon
        d = {c: ([v / SR for v in w] if isinstance(w, list) else w / SR) for c, w in d.items()}
        if 'g' in r: d['g'] = r['g']
        if tr: d['r'] = tr
        lignes.append({'son': f"{nom}/{r['cle']}/{len(l)}", 'fichier': f'{nom}.ogg, {nom}.m4a', 'origine': S['fichier'], 'source': 'FSD50K (Zenodo), clip Freesound', 'archive': 'https://zenodo.org/records/4060432', 'url': S['url'], 'auteur': S['auteur'], 'licence': 'CC0 1.0', 'licenceUrl': S['licence'], 'date': DATE, 'modifications': ' ; '.join(faits), **({'note': r['note']} if 'note' in r else {})})
        l.append(d); pistes += [e, np.zeros(int(0.06 * SR))]; t += len(e) + int(0.06 * SR); print(f"  {nom}/{r['cle']:<16}{r['src']:<9}{len(x) / SR:6.2f} s  crête {np.abs(x).max():.2f}  niveau {niveau(x):6.1f}" + (f'  raccord {note:.2f}' if note is not None else ''))
    y = np.concatenate(pistes).astype('<f4'); f = os.path.join(TRAVAIL, nom); y.tofile(f + '.f32'); ent = ['ffmpeg', '-v', 'error', '-nostdin', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', f + '.f32', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact']; D = P.get('debit', 64)
    subprocess.run(ent + ['-c:a', 'libopus', '-b:a', f'{D}k', '-vbr', 'on', '-application', 'audio', '-compression_level', '10', os.path.join(SORTIE, nom + '.ogg')], check=True); subprocess.run(ent + ['-c:a', 'aac', '-b:a', f"{P.get('aac', D)}k", '-movflags', '+faststart', os.path.join(SORTIE, nom + '.m4a')], check=True)
    o, m = (os.path.getsize(os.path.join(SORTIE, f'{nom}.{e}')) for e in ('ogg', 'm4a')); v = hashlib.sha256(open(os.path.join(SORTIE, nom + '.ogg'), 'rb').read()).hexdigest()[:8]
    print(f'{nom}: {len(lignes)} sons, {len(y) / SR:.1f} s, Opus {o / 1e6:.2f} Mo, AAC {m / 1e6:.2f} Mo, décodé {len(y) * 4 / 1048576:.1f} Mo'); return {'version': v, 'octets': {'ogg': o, 'm4a': m}, 'secondes': len(y) / SR, 'sons': sons}, lignes

def deja():
    """Relit paquets.ts et registre.json : assez pour refaire un seul paquet sans récupérer tous les clips."""
    t = open(os.path.join(RACINE, 'apps/client/src/audio/paquets.ts')).read(); L = json.load(open(os.path.join(ICI, 'registre.json')))['sons']; o = {}
    for m in re.finditer(r"^  \"(\w+)\": \{ version: '(\w+)', octets: (\{.*?\}), secondes: ([\d.]+), sons: \{\n(.*?)^  \} \},$", t, re.M | re.S):
        o[m[1]] = [{'version': m[2], 'octets': json.loads(m[3]), 'secondes': float(m[4]), 'sons': json.loads('{' + m[5].rstrip().rstrip(',') + '}')}, [l for l in L if l['son'].startswith(m[1] + '/')]]
    return o

cache = os.path.join(TRAVAIL, 'etat.json'); E = json.load(open(cache)) if os.path.exists(cache) else {}
if SEULS and not E: E = deja()  # reconstruction partielle : les autres paquets restent tels qu'ils ont été livrés
for nom, P in PAQUETS.items():
    if SEULS and nom not in SEULS: continue
    E[nom] = assembler(nom, P)
E = {k: E[k] for k in PAQUETS if k in E}; json.dump(E, open(cache, 'w'))
json.dump({'regle': 'Un son sans ligne ici n’entre pas dans le jeu. « son » vaut paquet/clé/variante.', 'sons': [l for _, L in E.values() for l in L]}, open(os.path.join(ICI, 'registre.json'), 'w'), ensure_ascii=False, indent=1)
arr = lambda v: [arr(w) for w in v] if isinstance(v, list) else {k: arr(w) for k, w in v.items()} if isinstance(v, dict) else round(v, 6) if isinstance(v, float) else v
with open(os.path.join(RACINE, 'apps/client/src/audio/paquets.ts'), 'w') as f:
    f.write("/** Écrit par assets/sons/construire.py : ne pas modifier à la main. Origine et licence de chaque son : assets/sons/registre.json. */\n/** d, f : début et fin en secondes ; b : points de boucle ; g : gain ; r : régime réel en tr/min. */\nexport interface SonDef { d: number; f: number; b?: [number, number]; g?: number; r?: number }\nexport interface Paquet { version: string; octets: { ogg: number; m4a: number }; secondes: number; sons: Record<string, SonDef[]> }\n")
    f.write('export type PaquetId = ' + ' | '.join(f"'{k}'" for k in E) + ';\nexport const PAQUETS: Record<PaquetId, Paquet> = {\n')
    for k, (p, _) in E.items(): f.write(f"  {json.dumps(k)}: {{ version: '{p['version']}', octets: {json.dumps(p['octets'])}, secondes: {p['secondes']:.3f}, sons: {{\n" + ''.join(f'    {json.dumps(c)}: {json.dumps(arr(l), separators=(", ", ": "))},\n' for c, l in p['sons'].items()) + '  } },\n')
    f.write('};\n')
n = sum(len(L) for _, L in E.values()); print(f"TOTAL {n} sons, Opus {sum(p['octets']['ogg'] for p, _ in E.values()) / 1e6:.2f} Mo, AAC {sum(p['octets']['m4a'] for p, _ in E.values()) / 1e6:.2f} Mo")
