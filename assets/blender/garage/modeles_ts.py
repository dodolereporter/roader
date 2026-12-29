"""Tire du manifeste la table des modèles jouables : packages/content/src/modeles.ts. Usage : python3 modeles_ts.py [sortie]"""
import json, sys, os
ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.join(ICI, '../../..')
M = json.load(open(os.path.join(RACINE, 'apps/client/public/models/garage/manifeste.json')))['familles']
# lampe : milieu du globe du plafonnier et sa puissance ; masse à vide, prix, roue d'origine, ceinture (bas des vitres) et cabine [arrière, avant] pour la collision
AUTOS = {
    'mini':   dict(nom='Citadine', masse=640, prix=140, roue='roue_mini', enj='enjoliveur_mini', base='#b9482f', toit='#ece3cd', moteur='quatre11', ceinture=0.88, cabine=[-1.5, 0.55], lampe=dict(p=[0, 1.342, -0.1], force=0.6)),
    'pickup': dict(nom='Pick-up', masse=1180, prix=240, roue='roue_route', enj='enjoliveur_route', base='#6f8f86', toit='#e8dcc0', moteur='diesel21', ceinture=1.08, cabine=[-0.55, 0.85], lampe=dict(p=[0, 1.64, 0.02], force=0.6)),
    'camion': dict(nom='Camion', masse=2900, prix=520, roue='roue_camion', enj=None, base='#7a2f22', toit='#d9cdb0', moteur='camion60', ceinture=1.55, cabine=[-2.9, 1.2], lampe=dict(p=[0, 2.425, 0.45], force=0.6)),
    'sport':  dict(nom='Sportive', masse=930, prix=460, roue='roue_sport', enj=None, base='#8c1f1b', toit='#8c1f1b', moteur='six30', ceinture=0.8, cabine=[-1.4, 0.5], lampe=dict(p=[0, 1.19, -0.3], force=0.16)),
    'bus':    dict(nom='Minibus', masse=1240, prix=300, roue='roue_route', enj='enjoliveur_route', base='#5f8f7a', toit='#efe6cf', moteur='quatre16', ceinture=1.05, cabine=[-2.1, 1.0], lampe=dict(p=[0, 1.965, 0.1], force=1.2)),
}
REMORQUES = {
    'goutte':        dict(nom='Goutte d’eau', masse=330, prix=130, plancher=0.6, ferme=True, lampe=dict(p=[0, 1.545, 0.55], force=0.6)),
    'serre':         dict(nom='Serre roulante', masse=520, prix=160, plancher=0.56, ferme=True),
    'sauna':         dict(nom='Sauna', masse=640, prix=190, plancher=0.56, ferme=True),
    'chambre':       dict(nom='Chambre d’amis', masse=560, prix=180, plancher=0.56, ferme=True),
    'porte_voiture': dict(nom='Porte-voiture', masse=430, prix=120, plancher=0.56, ferme=False),
    'scene':         dict(nom='Scène', masse=620, prix=170, plancher=0.7, ferme=False),
    'bateau':        dict(nom='Bateau sur remorque', masse=480, prix=210, plancher=0.6, ferme=False),
    'citerne':       dict(nom='Citerne', masse=540, prix=150, plancher=0.6, ferme=False),
}
def plafond(fichier, x, y, z):
    """Première surface au-dessus d'un point : le pavillon vu de la tête."""
    import struct, numpy as np
    b = open(os.path.join(RACINE, 'apps/client/public/models/garage', fichier + '.glb'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); o = 28 + n; T = {5126: ('<f4', 4), 5123: ('<u2', 2), 5125: ('<u4', 4)}; mieux = 99.0
    def lire(a):
        A = j['accessors'][a]; v = j['bufferViews'][A['bufferView']]; t, w = T[A['componentType']]; c = {'SCALAR': 1, 'VEC3': 3}[A['type']]
        assert v.get('byteStride') in (None, w * c); return np.frombuffer(b, t, A['count'] * c, o + v.get('byteOffset', 0) + A.get('byteOffset', 0)).reshape(-1, c)
    for q in j['nodes']:
        if 'mesh' not in q or q['name'] in ('galerie', 'commandes', 'aiguille'): continue
        for p in j['meshes'][q['mesh']]['primitives']:
            V = lire(p['attributes']['POSITION']) + np.array(q.get('translation', [0, 0, 0])); t = V[lire(p['indices'])[:, 0].reshape(-1, 3)]; X, Z = t[:, :, 0] - x, t[:, :, 2] + z
            d = [X[:, i] * Z[:, (i + 1) % 3] - X[:, (i + 1) % 3] * Z[:, i] for i in range(3)]; S = d[0] + d[1] + d[2]; ok = (np.abs(S) > 1e-9) & (((d[0] >= 0) & (d[1] >= 0) & (d[2] >= 0)) | ((d[0] <= 0) & (d[1] <= 0) & (d[2] <= 0)))
            if ok.any():
                Y = (d[1][ok] * t[ok][:, 0, 1] + d[2][ok] * t[ok][:, 1, 1] + d[0][ok] * t[ok][:, 2, 1]) / S[ok]; Y = Y[Y > y + 0.05]
                if len(Y): mieux = min(mieux, float(Y.min()))
    return round(mieux, 3)
r = lambda v: [round(x, 3) for x in v]
def table():
    out = {}
    for k, d in AUTOS.items():
        f = M[k]; a = f['ancrages']; p = lambda n: r(a['ancre_' + n]['position']); P = [q for n, q in f['pieces'].items() if n != 'aiguille']
        z = [min(q['min'][2] for q in P), max(q['max'][2] for q in P)]; y = max(q['max'][1] for n, q in f['pieces'].items() if n not in ('galerie',) and n != 'aiguille')
        roues = [dict(p=p('roue_' + n), max=a['ancre_roue_' + n]['rayon_max']) for n in ('AVG', 'AVD', 'ARG', 'ARD')]
        places = [p('siege_conducteur'), p('siege_passager')] + [p('siege_arriere_' + c) for c in 'GD' if 'ancre_siege_arriere_' + c in a]
        out[k] = dict(auto=True, nom=d['nom'], fichier=k, len=round(z[1] - z[0], 2), wid=round(f['largeur'], 2), hei=round(f['hauteur'], 2), centre=round((z[0] + z[1]) / 2, 3), masse=d['masse'], prix=d['prix'], base=d['base'], toit=d['toit'], moteur=d['moteur'], roue=d['roue'], enjoliveur=d['enj'], rayon=a['ancre_roue_AVG']['rayon'], rayonMax=a['ancre_roue_AVG']['rayon_max'],
            roues=[q['p'] for q in roues], plancher=places[0][1], lampe=d['lampe'], places=places, plafonds=[plafond(k, q[0], p('oeil')[1] if i < 2 else q[1] + 0.75, (p('oeil')[2] if i < 2 else q[2] + 0.06) - 0.1) for i, q in enumerate(places)], rayonVolant=f['pieces']['volant']['reglages']['rayon'], pareBrise=(lambda q: dict(haut=[q['max'][1], q['min'][2]], bas=[q['min'][1], q['max'][2]], demi=q['max'][0]))(f['pieces']['pare_brise']), oeil=p('oeil'), volant=p('volant'), inclinaison=a['ancre_volant'].get('inclinaison', 0.5), arriere=p('attelage_arriere'), avant=None, moteurEn=p('moteur'), ceinture=d['ceinture'], cabine=d['cabine'], ferme=False)
    for k, d in REMORQUES.items():
        f = M['remorque_' + k]; a = f['ancrages']; R = sorted(n for n in a if n.startswith('ancre_roue_'))
        y = max(q['max'][1] for n, q in f['pieces'].items() if n != 'fleche')
        out[k] = dict(auto=False, nom=d['nom'], fichier='remorque_' + k, len=round(f['longueur'], 2), wid=round(f['largeur'], 2), hei=round(f['hauteur'], 2), centre=0, masse=d['masse'], prix=d['prix'], base='#6f9aa0' if k == 'goutte' else '#5c7a6b', toit='#ece3cd', moteur=None, roue='roue_route', enjoliveur='enjoliveur_route', rayon=a[R[0]]['rayon'], rayonMax=a[R[0]]['rayon_max'],
            roues=[r(a[n]['position']) for n in R], plancher=d['plancher'], lampe=d.get('lampe'), places=[], plafonds=[], rayonVolant=0, pareBrise=None, oeil=None, volant=None, inclinaison=0, arriere=r(a['ancre_attelage_arriere']['position']), avant=r(a['ancre_attelage']['position']), moteurEn=None, ceinture=0, cabine=None, ferme=d['ferme'])
    return out
if __name__ == '__main__':
    t = table(); s = '// Fichier produit par assets/blender/garage/modeles_ts.py à partir du manifeste : ne pas retoucher à la main.\n'
    s += "import type { Vec3 } from './index.ts';\n/** Modèle entier du garage : ses cotes sont celles du dessin, on ne l'étire pas. Repère du jeu, origine au sol. */\nexport interface Modele {\n  auto: boolean; nom: string; fichier: string; len: number; wid: number; hei: number; /** milieu de la carrosserie le long de z */ centre: number; masse: number; prix: number; base: string; toit: string; moteur: string | null;\n  roue: string; enjoliveur: string | null; rayon: number; rayonMax: number; roues: Vec3[]; plancher: number; /** globe du plafonnier et sa puissance */ lampe: { p: Vec3; force: number } | null; places: Vec3[]; /** pavillon au-dessus de chaque tête */ plafonds: number[]; rayonVolant: number; /** haut et bas du pare-brise en [y, z], et sa demi-largeur */ pareBrise: { haut: [number, number]; bas: [number, number]; demi: number } | null; oeil: Vec3 | null; volant: Vec3 | null; inclinaison: number; arriere: Vec3; avant: Vec3 | null; moteurEn: Vec3 | null; ceinture: number; cabine: [number, number] | null; /** caisse fermée */ ferme: boolean;\n}\n"
    s += 'export const MODELES = {\n' + ''.join('  %s: %s,\n' % (k, json.dumps(v, ensure_ascii=False)) for k, v in t.items()) + '} as const satisfies Record<string, unknown>;\nexport type CleModele = keyof typeof MODELES;\nexport const modeleDe = (k: CleModele): Modele => MODELES[k] as unknown as Modele;\n'
    open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, 'packages/content/src/modeles.ts'), 'w').write(s)
