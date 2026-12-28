"""Recopie les catalogues générés dans le bloc CATALOGUE de packages/content/src/humain.ts. Usage : python3 catalogue_ts.py dossier_sortie"""
import json, re, sys
OUT = sys.argv[1]; TS = __file__.rsplit('/assets/', 1)[0] + '/packages/content/src/humain.ts'
h = json.load(open(OUT + '/habits/catalogue.json')); c = json.load(open(OUT + '/cheveux/catalogue.json')); m = json.load(open(OUT + '/peau/marques.json'))
FIN = {'chauve': .95, 'ras': .85, 'degrade': .9, 'court': .85, 'brosse': .95, 'raie_cote': .8, 'arriere_plaque': .8, 'degarni': -1, 'boucle': .55, 'boucle_long': .15, 'crepu': .7, 'afro': .5, 'ondule': .35, 'long_lisse': .2, 'long_ondule': .15, 'carre': .1, 'queue': .15, 'catogan': .75, 'chignon': .15, 'tresses': .1, 'dreads': .5, 'dreads_courtes': .6, 'crete': .6}
s = lambda x: json.dumps(x, ensure_ascii=False)
CATS = ['haut', 'veste', 'bas', 'combinaison', 'chaussettes', 'chaussures', 'gants', 'lunettes', 'chapeau', 'montre', 'sac']
l = ['// <CATALOGUE>', 'export const PIECES_HUMAIN = {'] + [f"  {k}: {{ nom: {s(v['nom'])}, cat: '{v['cat']}' }}," for k, v in h.items() if v['cat'] in CATS] + ['} as const;', 'export const CHEVEUX_HUMAIN = {'] + [f"  {k}: {{ nom: {s(v['nom'])}, fin: {FIN.get(k, .5)} }}," for k, v in c['cheveux'].items()] + ['} as const;', 'export const PILOSITES_HUMAIN = {'] + [f"  {k}: {{ nom: {s(v['nom'])} }}," for k, v in c['pilosites'].items()] + ['} as const;', 'export const DECALQUES_HUMAIN = {'] + [f"  {k}: {{ nom: {s(v['nom'])}, genre: '{v['genre']}' }}," for k, v in m.items()] + ['} as const;', '// </CATALOGUE>']
t = open(TS).read(); t = re.sub(r'// <CATALOGUE>.*?// </CATALOGUE>', lambda _: '\n'.join(l), t, flags=re.S); open(TS, 'w').write(t); print(len(l), 'lignes')
