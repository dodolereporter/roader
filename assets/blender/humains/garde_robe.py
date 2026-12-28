"""Liste des pièces. Ajouter une pièce = ajouter une ligne puis relancer habits.py.
c : composantes connexes gardées (indices par taille décroissante), None = toutes.
couche : 1 au contact de la peau ... 6 par-dessus tout. trame : tissu de détail. rug : rugosité de base."""
SYS = 'makehuman_system_assets/x/clothes/'
def P(id, nom, cat, src, couche, trame='toile', rug=.85, c=None, **k): return dict(id=id, nom=nom, cat=cat, src=src, couche=couche, trame=trame, rug=rug, c=c, **k)
S1, S2, S3 = 'shirts01/x/clothes/', 'shirts02/x/clothes/', 'shirts03/x/clothes/'
P1, P2, P3 = 'pants01/x/clothes/', 'pants02/x/clothes/', 'pants03/x/clothes/'
J1, J2 = 'skirts01/x/clothes/', 'skirts02/x/clothes/'
C1, C2, C3 = 'shoes01/x/clothes/', 'shoes02/x/clothes/', 'shoes03/x/clothes/'
S4, T1 = 'suits03/x/clothes/', 'suits01/x/clothes/'
H1, H2, H3 = 'hats01/x/clothes/', 'hats02/x/clothes/', 'hats03/x/clothes/'
PIECES = [
  # ---------------------------------------------------------------- hauts
  P('tshirt', 'T-shirt', 'haut', SYS + 'male_casualsuit06', 3, 'jersey', c=[0], efface=[(200, 118, 296, 168), (458, 122, 640, 210), (752, 155, 775, 185)]),
  P('tshirt_salopette', 'T-shirt ample', 'haut', SYS + 'male_worksuit01', 2, 'jersey', c=[1]),
  P('tshirt_cintre', 'T-shirt cintré', 'haut', SYS + 'female_casualsuit02', 3, 'jersey', c=[1], efface=[(725, 155, 895, 320)]),
  P('manches_longues', 'T-shirt à manches longues', 'haut', SYS + 'male_casualsuit02', 3, 'jersey', c=[0], efface=[(505, 105, 640, 242)]),
  P('chemise_rayee', 'Chemise rayée', 'haut', SYS + 'male_casualsuit03', 3, 'toile', c=[0]),
  P('chemise_cintree', 'Chemise cintrée', 'haut', SYS + 'female_elegantsuit01', 3, 'toile', c=[0]),
  P('polo', 'Polo', 'haut', S1 + 'namuhekam_male_polo_shirt', 3, 'jersey'),
  P('pull_marin', 'Pull de pêcheur', 'haut', S1 + 'toigo_fisherman_sweater', 3, 'laine', .95),
  P('col_roule', 'Pull torsadé à col montant', 'haut', S2 + 'mindfront_knitted_sweater_02', 3, 'laine', .95),
  P('pull_gris', 'Pull à côtes', 'haut', S2 + 'mindfront_knitted_sweater_01', 3, 'laine', .95),
  P('debardeur', 'Débardeur', 'haut', S3 + 'mindfront_tank_top_01', 2, 'jersey'),
  P('tunique', 'Tunique brodée', 'haut', S2 + 'elvs_male_boho_top1', 3, 'toile'),
  P('chemise_cravate', 'Chemise et cravate', 'haut', S2 + 'elvs_male_shirt_tie_tucked1', 2, 'toile'),
  P('blouse_lacee', 'Blouse lacée', 'haut', S2 + 'punkduck_lace_up_blouse', 3, 'toile'),
  # ---------------------------------------------------------------- vestes
  P('parka', 'Parka de travail', 'veste', SYS + 'male_casualsuit05', 5, 'toile', .8, c=[0]),
  P('cire', 'Ciré', 'veste', SYS + 'male_casualsuit05', 5, 'nylon', .28, c=[0]),
  P('veston', 'Veston', 'veste', SYS + 'male_elegantsuit01', 5, 'laine', .85, c=[0]),
  P('sweat_capuche', 'Sweat à capuche', 'veste', S2 + 'elvs_hooded_sweat_jacket1', 5, 'jersey', .9),
  P('gilet_brode', 'Gilet scandinave', 'veste', S2 + 'mindfront_lusekofta', 5, 'laine', .95),
  P('peignoir', 'Peignoir', 'veste', S2 + 'mindfront_cardigan_long_open_front', 5, 'eponge', .97),
  # ---------------------------------------------------------------- bas
  P('jean', 'Jean', 'bas', SYS + 'male_casualsuit04', 2, 'denim', c=[0]),
  P('jean_use', 'Pantalon délavé', 'bas', P2 + 'mindfront_male_trousers_1', 2, 'denim'),
  P('jean_droit', 'Jean droit', 'bas', P2 + 'punkduck_male_classic_jeans', 2, 'denim'),
  P('pantalon_cuir', 'Pantalon ciré', 'bas', P2 + 'mindfront_male_trousers_2', 2, 'cuir', .5),
  P('pantalon_laine', 'Pantalon de laine', 'bas', P1 + 'toigo_wool_pants', 2, 'laine', .95),
  P('pantalon_ville', 'Pantalon de ville', 'bas', SYS + 'male_elegantsuit01', 2, 'laine', c=[1]),
  P('sarouel', 'Sarouel à fleurs', 'bas', P1 + 'toigo_harem_pants', 2, 'toile'),
  P('pattes_elephant', "Pantalon pattes d'éléphant", 'bas', P2 + 'elvs_gored_elephant_pants', 2, 'toile'),
  P('pantalon_volants', 'Pantalon disco à volants', 'bas', P2 + 'elvs_disco_pants_double_ruffles', 2, 'toile', .7),
  P('short_chaine', 'Bermuda à ceinture', 'bas', P3 + 'elvs_male_trouser_short_1', 2, 'toile'),
  P('short_bain', 'Short de bain', 'bas', P3 + 'mindfront_male_swimming_trunks_02', 2, 'nylon', .6),
  P('bermuda', 'Bermuda bleu', 'bas', P3 + 'mindfront_male_swimming_trunks_01', 2, 'toile'),
  P('short_jean', 'Short en jean', 'bas', P3 + 'punkduck_female_short_jeans', 2, 'denim'),
  P('jupe_longue', 'Longue jupe à fleurs', 'bas', J1 + 'toigo_long_full_skirt', 2, 'toile', jupe=1),
  P('jupe_pois', 'Jupe à pois', 'bas', J2 + 'punkduck_retro_polka_dot_skirt', 2, 'toile', jupe=1),
  P('jupe_evasee', 'Jupe évasée', 'bas', J2 + 'elvs_gored_midi_skirt', 2, 'toile', jupe=1),
  P('jupe_etages', 'Jupe à étages', 'bas', J1 + 'toigo_tiered_skirt', 2, 'toile', jupe=1),
  # ---------------------------------------------------------------- combinaisons
  P('salopette', 'Salopette de travail', 'combinaison', SYS + 'male_worksuit01', 4, 'denim', c=[0, 2, 3, 4, 5]),
  P('bleu_travail', 'Ensemble en jean', 'combinaison', SYS + 'male_casualsuit01', 4, 'denim'),
  P('combinaison_mecano', 'Combinaison de mécanicien', 'combinaison', S4 + 'elvs_male_coveralls_1', 4, 'toile', .85, peint='mecano', plis=.6, ourlets=30, couture='mecano'),
  P('combinaison_pilote', 'Combinaison de pilote', 'combinaison', S4 + 'elvs_racing_fire_suit_male1', 4, 'toile', .7, peint='pilote', plis=.6, sansrelief=1, c=[0], couture='pilote', ourlets=20, lisse=(5.2, 1.5, 40)),
  P('veste_visible', 'Veste haute visibilité', 'veste', S4 + 'elvs_emt_uniform_jacket_male', 5, 'nylon', .6, peint='visible', plis=.6, max=10000),
  P('caban', 'Caban', 'veste', T1 + 'toigo_male_double-breasted_suit', 5, 'laine', .95, c=[1] + list(range(5, 13)), peint='caban', plis=.1, epais=.09, couture='caban', sansrelief=1),
  P('veste_cavalier', 'Veste de cavalier', 'veste', T1 + 'toigo_male_suit_3', 5, 'laine', .92, c=[0] + list(range(6, 13)) + [14], peint='tweed_brun', plis=.25, epais=.05, couture='cavaliere', sansrelief=1),
  P('pantalon_visible', 'Pantalon de chantier', 'bas', S4 + 'elvs_emt_uniform_pants_male', 2, 'toile', .85, peint='chantier', plis=.6, mince=.55),
  P('chemise_brousse', 'Chemise saharienne', 'haut', S2 + 'elvs_male_shirt_untucked_bd1', 3, 'toile', .9, peint='brousse', plis=.1, epais=.16, couture='chemise'),
  # ---------------------------------------------------------------- pieds
  P('bottines_daim', 'Bottines de daim', 'chaussures', C1 + 'toigo_ankle_boots_male', 2, 'cuir', .92, peint='daim', plis=.4, ferme=1),
  P('bottes_cavalier', 'Bottes de cavalier', 'chaussures', C3 + 'punkduck_riding_boots', 2, 'cuir', .5, peint='cavalier', plis=.4, ferme=1),
  P('bottes_caoutchouc', 'Bottes de caoutchouc', 'chaussures', C3 + 'punkduck_riding_boots', 2, 'caoutchouc', .32, peint='caoutchouc', plis=.25, ferme=1, sansrelief=1),
  P('richelieus', 'Richelieus', 'chaussures', C2 + 'mindfront_shoes_oxford_male', 2, 'cuir', .35, c=[0, 1] + list(range(4, 14)), ferme=1),
  P('chaussettes', 'Chaussettes', 'chaussettes', 'underwear04/x/clothes/joepal_crude_low_socks', 1, 'laine', .95),
  P('chaussettes_hautes', 'Chaussettes hautes', 'chaussettes', 'underwear04/x/clothes/joepal_crude_high_socks', 1, 'laine', .95),
  P('jambieres', 'Jambières en accordéon', 'chaussettes', 'underwear04/x/clothes/toigo_leg_warmer_socks', 1, 'laine', .95),
  P('derbies', 'Derbies en cuir', 'chaussures', SYS + 'shoes01', 2, 'cuir', .45),
  P('baskets_marche', 'Chaussures de marche', 'chaussures', SYS + 'shoes02', 2, 'toile', .7),
  P('souliers_noirs', 'Souliers noirs', 'chaussures', SYS + 'shoes04', 2, 'cuir', .35),
  P('baskets_toile', 'Baskets en toile', 'chaussures', C2 + 'punkduck_comfortable_sneakers', 2, 'toile', .8),
  P('tennis', 'Tennis', 'chaussures', C2 + 'punkduck_tennis_shoes', 2, 'cuir', .6),
  P('bottes_motard', 'Bottes de motard', 'chaussures', C3 + 'mindfront_shoes_biker_boots_male', 2, 'cuir', .45),
  P('bottes_fourrees', 'Bottes fourrées', 'chaussures', C3 + 'punkduck_winter_boots', 2, 'cuir', .85),
  P('bottines', 'Bottines', 'chaussures', C3 + 'punkduck_medieval_boots', 2, 'cuir', .6),
  P('chaussons_lutin', 'Chaussons de lutin', 'chaussures', C2 + 'elvs_basic_felt_elf_shoes', 2, 'laine', .97),
  P('tongs', 'Sandales de plage', 'chaussures', C2 + 'elvs_male_flip_flop_sandals1', 2, 'caoutchouc', .6),
  # ---------------------------------------------------------------- mains
  P('gants', 'Gants', 'gants', 'gloves01/x/clothes/toigo_gloves_short', 2, 'cuir', .6),
  P('gants_longs', 'Longs gants', 'gants', 'gloves01/x/clothes/toigo_gloves_medium', 2, 'cuir', .5),
  # ---------------------------------------------------------------- lunettes
  P('lunettes_epaisses', 'Grosses lunettes', 'lunettes', 'glasses01/x/clothes/spamrakuen_tbm_glasses_frames_01', 6, 'plastique', .3, alpha=1),
  P('lunettes_anguleuses', 'Lunettes anguleuses', 'lunettes', 'glasses01/x/clothes/spamrakuen_sagerfrogs_glasses_01', 6, 'plastique', .3, alpha=1),
  P('lunettes_rondes', 'Lunettes rondes', 'lunettes', 'glasses01/x/clothes/toigo_round_glasses_leopard', 6, 'plastique', .3, alpha=1),
  # ---------------------------------------------------------------- couvre-chefs
  P('feutre', 'Chapeau de feutre', 'chapeau', SYS + 'fedora01', 6, 'laine', .95),
  P('chapeau_brousse', 'Chapeau de brousse', 'chapeau', H3 + 'elvs_male_trilby_hat', 6, 'cuir', .9, baisse=.22),
  P('casquette_plate', 'Casquette plate', 'chapeau', H3 + 'elvs_male_flat_cap1', 6, 'laine', .95),
  P('haut_de_forme', 'Haut-de-forme', 'chapeau', H3 + 'elvs_tophat1', 6, 'laine', .6),
  P('toque', 'Toque de cuisine', 'chapeau', H3 + 'elvs_unisex_chef_hat_1', 6, 'toile'),
  P('bonnet', 'Bonnet en laine', 'chapeau', H3 + 'mindfront_knitted_hat_01', 6, 'laine', .97),
  P('bonnet_peruvien', 'Bonnet péruvien', 'chapeau', H3 + 'mindfront_sherpa_hat', 6, 'laine', .97),
  P('casquette_toile', 'Casquette de toile', 'chapeau', H3 + 'mindfront_patrol_cap', 6, 'toile'),
  P('chapeau_peche', 'Chapeau de pêche', 'chapeau', H3 + 'mindfront_fishing_hat_01', 6, 'toile'),
  P('bonnet_bain', 'Bonnet de bain', 'chapeau', H3 + 'punkduck_swim_cap', 6, 'caoutchouc', .35),
  # ---------------------------------------------------------------- éléments du corps
  P('yeux', 'Yeux', 'corps', 'makehuman_system_assets/x/eyes/high-poly', 0, '', .1, c=[0, 1], texture='../materials/blue_eye.png'),
  P('cornee', 'Cornée', 'corps', 'makehuman_system_assets/x/eyes/high-poly', 0, '', .05, c=[2, 3], sanstex=1),
  P('langue', 'Langue', 'corps', 'makehuman_system_assets/x/tongue/tongue01', 0, '', .3),
  *[P(f'dents{k}', f'Dents {k}', 'dents', 'makehuman_system_assets/x/teeth/' + ('teeth_base' if k == 0 else f'teeth_shape0{k}'), 0, '', .2) for k in range(6)],
  *[P(f'cils{k}', f'Cils {k}', 'cils', f'makehuman_system_assets/x/eyelashes/eyelashes0{k}', 0, '', .6, alpha=1, poil=1) for k in range(1, 5)],
  *[P(f'sourcils{k}', f'Sourcils {k}', 'sourcils', f'makehuman_system_assets/x/eyebrows/eyebrow{k:03d}', 0, '', .7, alpha=1, poil=1) for k in range(1, 13)],
]
