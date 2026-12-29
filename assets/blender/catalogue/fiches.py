"""Écrit packages/content/src/catalogue.ts depuis les fiches JSON des familles. Lancer : python3 fiches.py (après les familles)."""
import json
import os
import re
import sys
import types

ICI = os.path.dirname(os.path.abspath(__file__)); TRAVAIL = os.environ.get('ROADER_TRAVAIL', os.path.expanduser('~/.cache/roader-travail/catalogue')); SORTIE = os.path.abspath(os.path.join(ICI, '../../../packages/content/src/catalogue.ts'))
FAMILLES = ['cuisine', 'salon', 'deco', 'plantes', 'confort', 'camping', 'atelier', 'loisirs', 'exterieur', 'garage', 'casse', 'equipement', 'bivouac', 'commerce', 'bourg', 'gare', 'municipal', 'hiver', 'mer', 'ferme', 'fete', 'cabine', 'vie', 'depannage', 'service', 'souvenirs', 'sellerie', 'conduite', 'bord', 'recolte', 'epoques', 'horizons', 'origine', 'trouvaille', 'magasin', 'curiosites', 'legendes', 'avertisseurs']
# la table des matières est lue dans base.py sans charger Blender
src = open(os.path.join(ICI, 'base.py')).read(); M = eval(src[src.index('\nM = {') + 5:src.index('\nBOIS = ')])
MOTIF = {'chene': 'bois', 'noyer': 'bois', 'velours': 'velours', 'lin': 'toile', 'laine': 'toile', 'ras': 'toile', 'fleuri': 'toile', 'carreaux': 'toile', 'eponge': 'toile', 'jute': 'toile', 'maille': 'maille', 'tresse': 'vannerie', 'patine': 'patine', 'cuir': 'uni', 'grain': 'uni', 'rouille': 'patine', 'peinture': 'patine', 'pierre': 'pierre', 'ciment': 'pierre', 'vieux': 'bois', 'imprimes': 'imprime', None: 'uni'}
q = lambda s: "'" + str(s).replace('\\', '\\\\').replace("'", "\\'") + "'"
v3 = lambda v: '[' + ', '.join(f'{x:g}' for x in v) + ']'

ENTETE = '''/**
 * Catalogue étendu du mobilier et des objets. Fichier écrit par assets/blender/catalogue/fiches.py : modifier la fiche dans le script Blender
 * de la famille, reconstruire, puis relancer fiches.py. Il n'est pas encore exporté par index.ts.
 * Chaque famille est un GLB autonome, à charger à la demande ; les textures sont des fichiers communs (models/catalogue/textures).
 */
import type { ItemDef, Vec3 } from './index.ts';

export type FamilleCatalogue = %s;
export type Rarete = 'commun' | 'peu commun' | 'rare' | 'épique' | 'légendaire';
export type BiomeCatalogue = 'haute' | 'montagne' | 'bocage' | 'plaine' | 'foret' | 'dunes' | 'canyon' | 'saline' | 'steppe' | 'mediterranee' | 'falaises' | 'plages' | 'delta' | 'volcan' | 'toundra';
/** Partie mobile : nœud du GLB placé à sa charnière. Repère du jeu (x, haut, avant). `angle` en radians, au sens de Babylon ; `course` en mètres. Un angle d'un tour est une rotation continue. */
export interface Mobile { noeud: string; pivot: Vec3; axe: Vec3; angle?: number; course?: number; /** partie coulissante qui l'entraîne */ parent?: string }
export interface CatalogueDef extends ItemDef {
  famille: FamilleCatalogue; style: string; rarete: Rarete; /** biomes où on le trouve ; vide : partout */ biomes: BiomeCatalogue[];
  /** chemin sous models/ ; le nœud porte la clé de l'objet, `_l1` et `_l2` sont ses niveaux de détail */ fichier: string;
  /** triangles aux trois niveaux de détail, parties mobiles comprises */ triangles: Vec3;
  /** matière à remplacer pour changer d'aspect, et matières de MATIERES proposées */ teinte?: string; variantes?: string[];
  mobiles?: Mobile[]; /** garnitures d'exemple d'un rangement, à laisser cachées : le contenu vient de l'inventaire. `parent` : partie mobile qui l'emporte, même pivot */ contenus?: { noeud: string; pivot: Vec3; parent?: string }[]; /** plan, assise et pose ne valent qu'une fois l'objet ouvert */ deplie?: true; /** un nœud `<clé>_ouvert` remplace le corps */ formeOuverte?: true; /** nœud `<clé>__allume` à ne montrer qu'allumé */ flamme?: true;
  /** points de la surface touchés par les paumes, pour porter à deux mains : gauche et droite, repère de l'objet fermé */ prises?: { g: Vec3; d: Vec3 };
  /** boîte [min, max] occupée une fois ouvert, autour du pivot */ etendue?: [Vec3, Vec3];
  /** pièce d'habitacle : poste, point d'accroche dans le repère du modèle, rayon d'un volant. Un volant est couché, la face du conducteur vers +y et le haut vers +z */ monte?: { poste: 'siege' | 'banquette' | 'volant' | 'pommeau' | 'avertisseur' | 'retro' | 'planche'; p: Vec3; rayon?: number };
  /** hauteur du plan de pose si ce n'est pas le sommet */ plan?: number; /** où il se fixe hors d'un module */ pose?: 'toit' | 'galerie' | 'capot' | 'carrosserie';
  /** décor scellé de plus de 90 kg : ni porté, ni vendu, ni rangé dans un module */ fixe?: true; /** gisement du décor : jamais un objet du joueur */ decor?: true; couchage?: true; abri?: true; /** puissance de chauffe, 1 à 3 */ chauffe?: number; /** charge levée en kg */ levage?: number; /** volume utile en litres ou en emplacements */ conteneur?: number; /** watts fournis */ energie?: number;
  anim?: string; son?: string; jeu?: string;
  /** places de rangement mesurées dans le modèle fermé, repère du meuble : dessous de l'objet rangé, au centre de sa place ; `dim` : taille maximale par place ; `parties` : partie mobile qui emporte la place, ou null */ range?: { kg: number; places: Vec3[]; dim: Vec3; parties?: (string | null)[] }; /** porte ou paroi vitrée : le contenu se voit même fermé */ vitre?: true;
  /** places où un magasin pose ses articles, repère du meuble : dessous de l'article, au centre ; cap en radians, taille maximale */ etals?: { p: Vec3; yaw: number; dim: Vec3 }[];
}
/** Matière partagée : couleur, rugosité, métal, motif du rendu, texture (`<texture>_c|_n|_r.jpg`), côté du carreau en mètres, lueur, transparence. */
export interface Matiere { c: string; r: number; m: number; motif: 'uni' | 'bois' | 'velours' | 'toile' | 'maille' | 'vannerie' | 'patine' | 'pierre' | 'imprime'; tex?: string; cote?: number; lueur?: number; alpha?: number; deuxFaces?: true }
'''


def matiere(n):
    c, m, r, *z = M[n]; t = z[0] if z else None; cote = z[1] if len(z) > 1 else 1; o = z[2] if len(z) > 2 else {}
    s = f"{{ c: {q(c)}, r: {r:g}, m: {m:g}, motif: {q(MOTIF[t])}"
    if t and t != 'imprimes': s += f", tex: {q(t)}, cote: {cote:g}"
    if t == 'imprimes': s += ", tex: 'imprimes'"
    return s + (f", lueur: {o['emit']:g}" if 'emit' in o else '') + (f", alpha: {o['alpha']:g}" if 'alpha' in o else '') + (', deuxFaces: true' if o.get('deux') else '') + ' }'


def objet(f):
    A = {'X': (1, 0, 0), 'Y': (0, 0, 1), 'Z': (0, 1, 0)}; vrais = [m for m in f['mobiles'] if abs(m.get('angle', 0)) < 360]
    c = M[f['teinte']][0] if f.get('teinte') else M[next((m for m in f['matieres'] if not m.startswith(('imprime', 'laiton', 'papier'))), 'papier')][0]
    s = f"label: {q(f['label'])}, size: {v3(f['size'])}, mass: {f['mass']:g}, color: {q(c)}, value: {f['value']:g}"
    for k in ('surface', 'seat', 'wall'): s += f", {k}: true" if f.get(k) else ''
    if f.get('light'): s += f", light: {{ color: {q(f['light']['color'])}, power: {f['light']['power']:g} }}"
    if vrais or 'open_size' in f: a, b = f.get('verbe') or ('Ouvrir', 'Fermer'); s += f",\n    open: {{ size: {v3(f.get('open_size') or ([round(f['etendue'][1][i] - f['etendue'][0][i], 3) for i in range(3)] if f.get('deplie') else f['size']))}, verb: {q(a)}, unverb: {q(b)} }}, etendue: [{v3(f['etendue'][0])}, {v3(f['etendue'][1])}]"
    s += f",\n    famille: {q(f['famille'])}, style: {q(f['style'])}, rarete: {q(f['rarete'])}, biomes: [{', '.join(map(q, f['biomes']))}], fichier: {q(f['fichier'])}, triangles: {v3(f['triangles'])}"
    if f.get('teinte'): s += f", teinte: {q(f['teinte'])}, variantes: [{', '.join(map(q, dict.fromkeys([f['teinte']] + (f['variantes'] or []))))}]"
    if f['mobiles']:
        L = []
        for m in f['mobiles']: L.append(f"{{ noeud: {q(m['noeud'])}, pivot: {v3(m['pivot'])}, axe: {v3(A[m['axe']])}, " + (f"angle: {-m['angle'] * 3.14159265 / 180:.4f}" if 'angle' in m else f"course: {m['course']:g}") + (f", parent: {q(m['parent'])}" if 'parent' in m else '') + ' }')
        s += ',\n    mobiles: [' + ', '.join(L) + ']'
    if f.get('contenus'): s += ',\n    contenus: [' + ', '.join(f"{{ noeud: {q(m['noeud'])}, pivot: {v3(m['pivot'])}" + (f", parent: {q(m['parent'])}" if 'parent' in m else '') + ' }' for m in f['contenus']) + ']'
    if f.get('fixe'): f.pop('prises', None)
    if f.get('prises'): s += f", prises: {{ g: {v3(f['prises']['g'])}, d: {v3(f['prises']['d'])} }}"
    for k, n in (('deplie', 'deplie'), ('open_size', 'formeOuverte'), ('allume', 'flamme'), ('fixe', 'fixe'), ('couchage', 'couchage'), ('abri', 'abri'), ('decor', 'decor')): s += f", {n}: true" if f.get(k) else ''
    for k in ('plan', 'chauffe', 'levage', 'conteneur', 'energie'): s += f", {k}: {f[k]:g}" if f.get(k) else ''
    if f.get('monte'): s += f", monte: {{ poste: {q(f['monte'])}, p: {v3(f['accroche'])}" + (f", rayon: {f['rayon']:g}" if f.get('rayon') else '') + ' }'
    for k in ('pose', 'anim', 'son', 'jeu'): s += f", {k}: {q(f[k])}" if f.get(k) else ''
    if f.get('etals'): s += ',\n    etals: [' + ', '.join(f"{{ p: {v3(e['p'])}, yaw: {e['yaw'] * 3.14159265 / 180:.4f}, dim: {v3(e['dim'])} }}" for e in f['etals']) + ']'
    if f.get('range'):
        g = f['range']; s += f",\n    range: {{ kg: {g['kg']}, dim: {v3(g['dim'])}, places: [{', '.join(map(v3, g['places']))}]" + (f", parties: [{', '.join(q(p) if p else 'null' for p in g['parties'])}]" if any(g['parties']) else '') + ' }' + (', vitre: true' if f.get('vitre') else '')
    return f"  {f['cle']}: {{ {s} }},"


if __name__ == '__main__':
    J = [json.load(open(os.path.join(TRAVAIL, 'fiches', f + '.json'))) for f in FAMILLES if os.path.exists(os.path.join(TRAVAIL, 'fiches', f + '.json'))]; O = [f for j in J for f in j['objets']]
    if {f['cle'] for f in O} != {f['cle'] for f in O} or len({f['cle'] for f in O}) != len(O): sys.exit('clés en double')
    for j in J:  # comptes relus dans le GLB livré, l'export pouvant écarter des faces dégénérées
        import struct as st
        b = open(os.path.join(ICI, '../../../apps/client/public/models/catalogue', j['famille'] + '.glb'), 'rb').read(); g = json.loads(b[20:20 + st.unpack('<I', b[12:16])[0]]); N = {n['name']: n for n in g['nodes']}
        tri = lambda n: sum(g['accessors'][p['indices']]['count'] // 3 for p in g['meshes'][N[n]['mesh']]['primitives'])
        for f in j['objets']:
            k = f['cle']; L = [k] + [m['noeud'] for m in f['mobiles']]; f['triangles'] = [sum(map(tri, L)), sum(tri(n + '_l1') for n in L), tri(k + '_l2')]
            for x, n in zip(f['niveaux'], f['triangles']): x['triangles'] = n
            if 'triangles_ouvert' in f: f['triangles_ouvert'] = [tri(k + '_ouvert' + x) for x in ('', '_l1', '_l2')]
    from rangement import mesure, VITRES
    for f in O: f['range'] = mesure(f); f['vitre'] = bool(f['range']) and f['cle'] in VITRES; f['fixe'] = f['mass'] > 90; f['plan'] = f.get('plan') if f.get('deplie') or not f.get('plan') else min(f['plan'], f['size'][1])
    for f in O:
        if f.get('teinte') and f['teinte'] not in f['matieres']: print('TEINTE absente du modèle :', f['cle'], f['teinte'], f['matieres'])
    util = sorted({'lointain'} | {m for f in O for m in f['matieres']} | {v for f in O for v in (f.get('variantes') or [])}); s = ENTETE % ' | '.join(q(j['famille']) for j in J)
    T = json.load(open(os.path.join(ICI, 'imprimes.json'))); px = lambda k: [round(T[k][0] * 2048), round((1 - T[k][3]) * 2048), round((T[k][2] - T[k][0]) * 2048), round((T[k][3] - T[k][1]) * 2048)]
    s += '\n/** Vignettes de la planche imprimée que le jeu réécrit avec les noms du coin : x, y, largeur, hauteur en pixels. */\nexport const IMPRIMES_LOCAUX: Record<\'gare\' | \'departs\', [number, number, number, number]> = { gare: ' + v3(px('ens_gare')) + ', departs: ' + v3(px('departs')) + ' };\n'
    s += '\nexport const MATIERES: Record<string, Matiere> = {\n' + '\n'.join(f"  {m}: {matiere(m)}," for m in util) + '\n};\n\nexport const CATALOGUE = {\n'
    for j in J: s += f"  // {j['titre']}\n" + '\n'.join(objet(f) for f in j['objets']) + '\n'
    s += '} satisfies Record<string, CatalogueDef>;\nexport type CatalogueKey = keyof typeof CATALOGUE;\nexport const catalogueDef = (k: CatalogueKey): CatalogueDef => CATALOGUE[k];\n'
    open(SORTIE, 'w').write(s); print(len(O), 'objets,', len(util), 'matières ->', SORTIE)
    # manifeste et noms d'exposition, lus par le jeu et par ./jouer.sh expo
    AX = {'X': [1, 0, 0], 'Y': [0, 0, 1], 'Z': [0, 1, 0]}; D = os.path.abspath(os.path.join(ICI, '../../../apps/client/public/models/catalogue')); man = {}
    for f in O:
        k = f['cle']; mob = [m['noeud'] for m in f['mobiles']]; r = {'cle': k, 'nom': f['label'], 'famille': f['famille'], 'fichier': os.path.basename(f['fichier']), 'taille': f['size'], 'masse': f['mass'], 'valeur': f['value']}
        r['niveaux'] = [{'noeuds': ([k + '_l2'] if i == 2 else [n + ('_l1' if i else '') for n in [k] + mob]), **f['niveaux'][i]} for i in range(3)]
        r['mobiles'] = [{'noeud': m['noeud'], 'pivot': m['pivot'], 'axe': AX[m['axe']], **({'angle': round(-m['angle'] * 3.14159265 / 180, 4)} if 'angle' in m else {'course': m['course']}), **({'parent': m['parent']} if 'parent' in m else {})} for m in f['mobiles']]
        r['contenus'] = f['contenus']
        if f.get('prises'): r['prises'] = f['prises']
        if 'open_size' in f: r['ouvert'] = {'taille': f['open_size'], 'niveaux': [{'noeuds': [k + '_ouvert' + s], 'triangles': f['triangles_ouvert'][i]} for i, s in enumerate(('', '_l1', '_l2'))]}
        if f['allume']: r['allume'] = k + '__allume'
        man[k] = r
    json.dump({'version': 1, 'repere': 'mètres ; x à droite, y en haut, z vers l’avant de l’objet ; pivot dessous au centre ; angles en radians au sens de Babylon', 'objets': man}, open(os.path.join(D, 'manifeste.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump({f['cle']: f['label'] for f in O}, open(os.path.join(D, 'expo-noms.json'), 'w'), ensure_ascii=False, separators=(', ', ': '))
    import struct
    for j in J:
        tex = j['textures']; mo = sum((2048 if t == 'imprimes_c' else 512) ** 2 * 4 * 4 / 3 for t in tex) / 2 ** 20; print(f"{j['famille']:10} {len(j['objets']):3} objets  {j['total']:7} tri. (3 niveaux)  proches {sum(f['triangles'][0] for f in j['objets']):6}  lointains {sum(f['triangles'][2] for f in j['objets']):5}  {j['octets'] / 2 ** 20:.1f} Mio  textures {len(tex)}, {mo:.0f} Mio de mémoire vidéo")
