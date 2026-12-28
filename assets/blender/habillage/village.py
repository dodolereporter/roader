"""Village : terrasses, marché, place, petite gare et vide-grenier. Tout vient du catalogue (../catalogue), repris sous la matière du décor, avec les imprimés de planche_village.py."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from socle import *

base.IMP.update(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'village.json'))))
import bourg  # noqa: E402  (catalogue)
import commerce  # noqa: E402
import gare  # noqa: E402
import municipal  # noqa: E402

S, M_, F = dict(solide=True), dict(mural=True), {}
LOTS = {
    'village': ('Rues et places habitées', {
        'gueridon': S, 'chaise_terrasse': S, 'ardoise_menu': S, 'tabouret_bar': S, 'presentoir_pain': S, 'cageot': F, 'etal_marche': dict(solide=True, teinte=('toile', 'rouge')), 'sac_farine': S, 'balance_plateaux': F, 'enseigne_cafe': M_, 'boite_lettres': S, 'colis': F, 'avis_detective': M_, 'affiche_chien': M_,
        'banc_quai': S, 'horloge_quai': M_, 'tableau_departs': M_, 'chariot_bagages': S, 'valises': S, 'enseigne_gare': S, 'lampadaire_quai': S, 'pompe_double': S, 'presentoir_huile': S, 'gonfleur_air': S, 'cabine_telephone': S, 'bac_sable': S, 'point_eau': S, 'table_pingpong': S, 'barbecue_pierre': S, 'bacs_tri': S, 'etendoir': S, 'fontaine_place': S, 'boite_livres': S}),
    'brocante': ('Vide-grenier et camping', {
        'machine_cafe': F, 'caisse_enregistreuse': F, 'casier_tri': S, 'pese_lettres': F, 'pupitre_ecole': S, 'tableau_noir': S, 'boulier': F, 'carte_murale': M_, 'bureau_maitre': S, 'banc_chapelle': S, 'porte_cierges': S, 'lutrin': S, 'cloche_chapelle': S, 'necessaire_enquete': F, 'etui_violon': F, 'casquette_deux_visieres': F, 'objets_trouves': S,
        'borne_electrique': S, 'evier_collectif': S, 'panneau_camping': S, 'tableau_cles': M_}),
    'interieurs': ('Café, épicerie, poste et chapelle', {'comptoir_bar': S, 'vitrine_patisserie': dict(solide=True, sans_vitre=True), 'rayon_epicerie': S, 'guichet_poste': dict(solide=True, sans_vitre=True), 'autel': S, 'benitier': S}),
}
NOMS = {'boite_lettres': 'boite_postale', 'boite_livres': 'livres_place'}  # ces clés désignent déjà d'autres objets de la rue
TRI = {f.cle: sum(len(a) - 2 for a in f.corps.f) + sum(len(a) - 2 for m in f.mobiles for a in m[0].f) + sum(len(a) - 2 for c in f.contenus for a in c[0].f) for f in base.OUT}
for famille, (titre, cles) in LOTS.items():
    if os.environ.get('ROADER_LOT', famille) != famille: continue
    LOT.clear(); manque = [c for c in cles if c not in TRI]; assert not manque, manque
    emprunte({c: {**o, 'reduit': (.20, .045), **({'fin': 2400 / TRI[c]} if TRI[c] > 3000 else {})} for c, o in cles.items()})
    for o in LOT: o.nom = NOMS.get(o.nom, o.nom)
    exporte_lot(famille, titre)
