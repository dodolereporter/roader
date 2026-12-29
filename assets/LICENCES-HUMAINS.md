# Humains : sources et licences

Fichier écrit par `assets/blender/humains/licences.py`. Chaque licence a été lue dans la source (page du paquet, fichier du paquet ou en-tête du fichier).

## Base

| Élément | Auteur | Licence | Source |
|---|---|---|---|
| Maillage du corps, cibles de morphologie, unités d'expression, squelette, poids | Équipe MakeHuman | CC0 1.0 | https://github.com/makehumancommunity/mpfb2 (LICENSE.ASSETS.md) |
| Textures de peau de départ, paquets skins01 et skins02 (versions « with genitals » écartées, zones intimes effacées, sous-vêtement peint) | Contributeurs MakeHuman | CC0 1.0 | https://static.makehumancommunity.org/assets/assetpacks.html |
| Animations : Universal Animation Library, édition Standard, reportées sur notre squelette | Quaternius | CC0 1.0 | https://quaternius.com/packs/universalanimationlibrary.html |
| Marche, trot, recul, pas de côté et attente debout : jeu de données 100STYLE, style « Neutral », foulées moyennées, bouclées et reportées sur notre squelette (`captures.py`) | Ian Mason, Sebastian Starke, Taku Komura | CC BY 4.0 (attribution obligatoire) | https://zenodo.org/records/8127870, doi 10.1145/3522618 |
| Footing et course : Open Motion Project, prises « Male2 C3 Run » et « Male1 C03 Run », foulées moyennées, rendues symétriques, bouclées et reportées sur notre squelette (`captures.py`) | ACCAD, The Ohio State University | CC BY 3.0 (attribution obligatoire) | https://accad.osu.edu/research/motion-lab/mocap-system-and-data |
| Gestes, conduite, montée et descente, pieds posés, nage, sommeil : calculés par notre code (`gestes.ts`, `nage.ts`, `anim.ts`, `pieds.ts`), sans données externes | ROADER | création du projet | - |
| Simplification des maillages (outil de fabrication, non distribué) | meshoptimizer, Arseny Kapoulkine | MIT | https://github.com/zeux/meshoptimizer |

Le code de MPFB (GPLv3) n'est ni repris ni distribué : seules ses données CC0 le sont. Cheveux, barbes, atlas de mèches, tatouages, cicatrices, trames de tissu, palmes, bob grenouille, long bonnet, chapeau melon, chapeau de paille, casquette gavroche, lunettes à monture fine et de soleil, aquarium, cône, montre et sacs sont des créations originales de ROADER. Le col, les revers et les boutons du caban, la ceinture du pilote et les poignets rapportés sont cousus par nous (`couture.py`).

## Pièces à créditer (CC-BY)

Ces pièces ont été modifiées : textures réduites, relief calculé, triangles réduits, teinte réglable. Textes : https://creativecommons.org/licenses/by/4.0/ et https://creativecommons.org/licenses/by/3.0/. **L'attribution est obligatoire : reprendre ce tableau dans l'écran des crédits du jeu.**

| Pièce | Titre d'origine | Auteur | Licence | Source |
|---|---|---|---|---|
| `col_roule` | mindfront_knitted_sweater_02 | Mindfront | CC-BY 4.0 | http://www.makehumancommunity.org/node/661 |
| `pull_gris` | mindfront_knitted_sweater_01 | Mindfront | CC-BY 4.0 | http://www.makehumancommunity.org/node/660 |
| `debardeur` | mindfront_tank_top_01 | Mindfront | CC-BY 4.0 | http://www.makehumancommunity.org/node/341 |
| `tunique` | elvs_male_boho_top1 | Elvaerwyn | CC-BY (version non précisée par l’auteur) | http://www.makehumancommunity.org/node/1808 |
| `chemise_cravate` | elvs_male_shirt_tie_tucked1 | Elvaerwyn | CC-BY (version non précisée par l’auteur) | http://www.makehumancommunity.org/node/1799 |
| `blouse_lacee` | punkduck_lace_up_blouse | punkduck | CC-BY 4.0 | http://www.makehumancommunity.org/node/1775 |
| `sweat_capuche` | elvs_hooded_sweat_jacket1 | Elvaerwyn | CC-BY (version non précisée par l’auteur) | http://www.makehumancommunity.org/node/1450 |
| `gilet_brode` | mindfront_lusekofta | Mindfront | CC-BY 4.0 | http://www.makehumancommunity.org/node/1527 |
| `peignoir` | mindfront_cardigan_long_open_front | Mindfront | CC-BY 4.0 | http://www.makehumancommunity.org/node/1528 |
| `jean_use` | mindfront_male_trousers_1 | Mindfront | CC-BY 4.0 | http://www.makehumancommunity.org/node/746 |
| `jean_droit` | punkduck_male_classic_jeans | punkduck | CC-BY 4.0 | http://www.makehumancommunity.org/node/1655 |
| `pantalon_cuir` | mindfront_male_trousers_2 | Mindfront | CC-BY 4.0 | http://www.makehumancommunity.org/node/1497 |
| `pattes_elephant` | elvs_gored_elephant_pants | Elvaerwyn | CC-BY (version non précisée par l’auteur) | http://www.makehumancommunity.org/node/2577 |
| `pantalon_volants` | elvs_disco_pants_double_ruffles | Elvaerwyn | CC-BY (version non précisée par l’auteur) | http://www.makehumancommunity.org/node/2578 |
| `short_chaine` | elvs_male_trouser_short_1 | Elvaerwyn | CC-BY (version non précisée par l’auteur) | http://www.makehumancommunity.org/node/1801 |
| `short_bain` | mindfront_male_swimming_trunks_02 | Mindfront | CC-BY 4.0 | http://www.makehumancommunity.org/node/340 |
| `bermuda` | mindfront_male_swimming_trunks_01 | Mindfront | CC-BY 4.0 | http://www.makehumancommunity.org/node/329 |
| `short_jean` | punkduck_female_short_jeans | punkduck | CC-BY 4.0 | http://www.makehumancommunity.org/node/392 |
| `jupe_pois` | punkduck_retro_polka_dot_skirt | punkduck | CC-BY 3.0 | http://www.makehumancommunity.org/node/780 |
| `jupe_evasee` | elvs_gored_midi_skirt | Elvaerwyn | CC-BY (version non précisée par l’auteur) | http://www.makehumancommunity.org/node/2576 |
| `baskets_toile` | punkduck_comfortable_sneakers | punkduck | CC-BY 3.0 | http://www.makehumancommunity.org/node/438 |
| `tennis` | punkduck_tennis_shoes | punkduck | CC-BY 3.0 | http://www.makehumancommunity.org/node/748 |
| `bottes_motard` | mindfront_shoes_biker_boots_male | Mindfront | CC-BY 4.0 | http://www.makehumancommunity.org/node/624 |
| `bottes_fourrees` | punkduck_winter_boots | punkduck | CC-BY 3.0 | http://www.makehumancommunity.org/node/444 |
| `bottines` | punkduck_medieval_boots | punkduck | CC-BY 4.0 | http://www.makehumancommunity.org/node/1381 |
| `chaussons_lutin` | elvs_basic_felt_elf_shoes | Elvaerwyn | CC-BY (version non précisée par l’auteur) | http://www.makehumancommunity.org/node/1279 |
| `tongs` | elvs_male_flip_flop_sandals1 | Elvaerwyn | CC-BY (version non précisée par l’auteur) | http://www.makehumancommunity.org/node/1453 |
| `casquette_plate` | elvs_male_flat_cap1 | Elvaerwyn | CC-BY 4.0 | http://www.makehumancommunity.org/node/1814 |
| `haut_de_forme` | elvs_tophat1 | Elvaerwyn | CC-BY (version non précisée par l’auteur) | http://www.makehumancommunity.org/node/1360 |
| `toque` | elvs_unisex_chef_hat_1 | Elvaerwyn | CC-BY (version non précisée par l’auteur) | http://www.makehumancommunity.org/node/2967 |
| `bonnet` | mindfront_knitted_hat_01 | Mindfront | CC-BY 4.0 | http://www.makehumancommunity.org/node/745 |
| `bonnet_peruvien` | mindfront_sherpa_hat | Mindfront | CC-BY 4.0 | http://www.makehumancommunity.org/node/3172 |
| `casquette_toile` | mindfront_patrol_cap | Mindfront | CC-BY 4.0 | http://www.makehumancommunity.org/node/841 |
| `chapeau_peche` | mindfront_fishing_hat_01 | Mindfront | CC-BY 4.0 | http://www.makehumancommunity.org/node/337 |
| `bonnet_bain` | punkduck_swim_cap | punkduck | CC-BY 3.0 | http://www.makehumancommunity.org/node/663 |
| `combinaison_mecano` | elvs_male_coveralls_1 | Elvaerwyn | CC-BY (version non précisée par l’auteur) | http://www.makehumancommunity.org/node/2698 |
| `combinaison_pilote` | elvs_racing_fire_suit_male1 | Elvaerwyn | CC-BY (version non précisée par l’auteur) | http://www.makehumancommunity.org/node/2866 |
| `veste_visible` | elvs_emt_uniform_jacket_male | Elvaerwyn | CC-BY 4.0 | http://www.makehumancommunity.org/node/1953 |
| `pantalon_visible` | elvs_emt_uniform_pants_male | Elvaerwyn | CC-BY 4.0 | http://www.makehumancommunity.org/node/1954 |
| `chemise_brousse` | elvs_male_shirt_untucked_bd1 | Elvaerwyn | CC-BY (version non précisée par l’auteur) | http://www.makehumancommunity.org/node/1800 |
| `bottes_cavalier` | punkduck_riding_boots | punkduck | CC-BY 4.0 | http://www.makehumancommunity.org/node/1566 |
| `bottes_caoutchouc` | punkduck_riding_boots | punkduck | CC-BY 4.0 | http://www.makehumancommunity.org/node/1566 |
| `richelieus` | mindfront_shoes_oxford_male | Mindfront | CC-BY 4.0 | http://www.makehumancommunity.org/node/620 |
| `chapeau_brousse` | elvs_male_trilby_hat | Elvaerwyn | CC-BY (version non précisée par l’auteur) | http://www.makehumancommunity.org/node/1413 |

## Pièces CC0

| Pièce | Titre d'origine | Auteur | Licence | Source |
|---|---|---|---|---|
| `tshirt` | male_casualsuit06 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `tshirt_salopette` | male_worksuit01 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `tshirt_cintre` | female_casualsuit02 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `manches_longues` | male_casualsuit02 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `chemise_rayee` | male_casualsuit03 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `chemise_cintree` | female_elegantsuit01 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `polo` | namuhekam_male_polo_shirt | namuhekam | CC0 | http://www.makehumancommunity.org/node/2909 |
| `pull_marin` | toigo_fisherman_sweater | MargaretToigo | CC0 | http://www.makehumancommunity.org/node/1187 |
| `parka` | male_casualsuit05 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `veston` | male_elegantsuit01 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `jean` | male_casualsuit04 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `pantalon_laine` | toigo_wool_pants | MargaretToigo | CC0 | http://www.makehumancommunity.org/node/1194 |
| `pantalon_ville` | male_elegantsuit01 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `sarouel` | toigo_harem_pants | MargaretToigo | CC0 | http://www.makehumancommunity.org/node/1728 |
| `jupe_longue` | toigo_long_full_skirt | MargaretToigo | CC0 | http://www.makehumancommunity.org/node/1727 |
| `jupe_etages` | toigo_tiered_skirt | MargaretToigo | CC0 | http://www.makehumancommunity.org/node/1641 |
| `salopette` | male_worksuit01 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `bleu_travail` | male_casualsuit01 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `chaussettes` | joepal_crude_low_socks | Joel Palmius | CC0 | http://www.makehumancommunity.org/node/32 |
| `chaussettes_hautes` | joepal_crude_high_socks | Joel Palmius | CC0 | http://www.makehumancommunity.org/node/25 |
| `jambieres` | toigo_leg_warmer_socks | MargaretToigo | CC0 | http://www.makehumancommunity.org/node/1092 |
| `derbies` | shoes01 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `baskets_marche` | shoes02 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `souliers_noirs` | shoes04 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `gants` | toigo_gloves_short | MargaretToigo | CC0 | http://www.makehumancommunity.org/node/1852 |
| `gants_longs` | toigo_gloves_medium | MargaretToigo | CC0 | http://www.makehumancommunity.org/node/1851 |
| `lunettes_epaisses` | spamrakuen_tbm_glasses_frames_01 | spamrakuen | CC0 | http://www.makehumancommunity.org/node/3330 |
| `lunettes_anguleuses` | spamrakuen_sagerfrogs_glasses_01 | spamrakuen | CC0 | http://www.makehumancommunity.org/node/3331 |
| `lunettes_rondes` | toigo_round_glasses_leopard | MargaretToigo | CC0 | http://www.makehumancommunity.org/node/1070 |
| `feutre` | fedora01 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `yeux` | high-poly | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `cornee` | high-poly | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `langue` | tongue01 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `dents0` | teeth_base | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `dents1` | teeth_shape01 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `dents2` | teeth_shape02 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `dents3` | teeth_shape03 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `dents4` | teeth_shape04 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `dents5` | teeth_shape05 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `cils1` | eyelashes01 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `cils2` | eyelashes02 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `cils3` | eyelashes03 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `cils4` | eyelashes04 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `sourcils1` | eyebrow001 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `sourcils2` | eyebrow002 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `sourcils3` | eyebrow003 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `sourcils4` | eyebrow004 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `sourcils5` | eyebrow005 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `sourcils6` | eyebrow006 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `sourcils7` | eyebrow007 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `sourcils8` | eyebrow008 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `sourcils9` | eyebrow009 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `sourcils10` | eyebrow010 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `sourcils11` | eyebrow011 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `sourcils12` | eyebrow012 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `cire` | male_casualsuit05 | makehuman_system | CC0 | http://www.makehumancommunity.org |
| `caban` | toigo_male_double-breasted_suit | MargaretToigo | CC0 | http://www.makehumancommunity.org/node/1740 |
| `bottines_daim` | toigo_ankle_boots_male | MargaretToigo | CC0 | http://www.makehumancommunity.org/node/1743 |
| `veste_cavalier` | toigo_male_suit_3 | MargaretToigo | CC0 | http://www.makehumancommunity.org/node/1733 |

Combinaisons de mécanicien et de pilote, chemise saharienne, chapeau de brousse : œuvres d’Elvaerwyn. L’en-tête de chaque fichier et la page de son paquet (`suits03`, `shirts02`, `hats03` sous https://static.makehumancommunity.org/assets/assetpacks/) portent toutes deux « CC-BY » sans numéro de version, lues le 28 décembre 2026. Les fiches individuelles `node/…` répondaient 404 ce jour-là. Modèles modifiés par ROADER : écussons effacés, couleurs refaites, bords et ceinture recousus.

## Mouvements à deux

| Ressource | Auteur | Licence | Source |
| --- | --- | --- | --- |
| Danser à deux, version composée (`danse.py`) | ROADER, mouvement composé par nous, sans capture | création du projet | - |
| Poignée de main, tape dans la main, accolade (`gestes_a_deux.py`) | ROADER, mouvements composés par nous, sans capture | création du projet | - |
| Danser à deux, version captée, convertie et mise en boucle pour nos personnages (`danse_capt_a.bin`, `danse_capt_b.bin`), prises 60_05 et 61_05 | The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. | propre à Carnegie Mellon (usage libre dans un jeu, revente des données interdite) | http://mocap.cs.cmu.edu/ |

Notice de Carnegie Mellon, lue le 28 décembre 2026 dans l'archive du web (http://web.archive.org/web/20260103161944/http://mocap.cs.cmu.edu/, capture du 3 janvier 2026) : le site d'origine ne répondait pas ce jour-là, ni le 29 décembre 2026 (délai dépassé, avec et sans https).

> This data is free for use in research projects. You may include this data in commercially-sold products, but you may not resell this data directly, even in converted form. If you publish results obtained using this data, we would appreciate it if you would send the citation to your published paper to jkh+mocap@cs.cmu.edu, and also would add this text to your acknowledgments section: The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

Foire aux questions du même site (capture du 5 février 2026) : « The motion capture data may be copied, modified, or redistributed without permission. »

Revente de ces données interdite, même converties. Le dépôt est public : les deux fichiers y figurent seulement comme éléments du jeu, déjà reportés sur nos personnages. Les captures brutes n'y sont pas et ne doivent pas y être ajoutées.

## Écarté

- Melon et chapeau de paille d'origine, ballerines, chapeau de mage, mitaines, trois paires de lunettes, casquette gavroche, vieux pull, bottes de pluie : la page du paquet et l'en-tête du fichier ou de la géométrie ne disent pas la même licence, ou la page d'origine n'a pas pu être lue.
- `shoes06` (baskets bleues) : annoncé CC0, mais photo d'une chaussure de marque avec son logo.
- Chaussures à trois bandes, chaussures d'un film connu, casquette politique, peaux non couvertes : marque, personnage ou contenu inadapté.
- Coiffures des paquets hair01 et hair02 : style anime ou en blocs, incompatible avec le rendu réaliste.
- Logos MakeHuman effacés des textures des T-shirts.
