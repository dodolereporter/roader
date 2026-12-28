# Contrats entre lots

Sources communes, à ne modifier qu'avec prudence (ajouts compatibles seulement) :
`packages/content`, `packages/protocol`, `packages/world`, `packages/physics`, `apps/client/src/render/api.ts`.

## Repères
- Jeu : x à droite, y en haut, z devant, main gauche. Origine d'un module : au sol, sous le centre. `layoutOf(spec)` donne roues, sièges, porte, attelages.
- Blender : X à droite, **Y devant**, Z en haut. Export glTF binaire (y en haut) : `z_jeu = -z_gltf`, `x_jeu = x_gltf`.
- Le chargeur annule la racine de Babylon et applique cette conversion une seule fois, en corrigeant l'ordre des triangles.

## Modèles (`apps/client/public/models/*.glb`)
Un nœud nommé par pièce, transformations appliquées, pivot à l'endroit utile (charnière, axe de roue, dessous d'un meuble).
Les maillages de carrosserie sont modelés aux cotes par défaut de `defaultSpec(kind)`, dans le repère du module (pivot = origine du module,
sauf portes, capot, volant, roue). Le client les déforme ensuite : longueur, largeur, hauteur, ailes, bombé.
Les gauches/droites sont suffixées `_G` / `_D` (gauche = x négatif).

Matériaux, reconnus par leur nom : `peinture` (livrée), `peinture_toit`, `apprêt`, `noir`, `plastique`, `habitacle`, `habitacle_clair`, `chrome`, `acier`, `alu`, `jante`,
`caoutchouc`, `verre`, `optique`, `feu_rouge`, `feu_orange`, `bois`, `bois_clair`, `velours`, `tissu`, `creme`, `vert`, `orange`, `ocre`, `laiton`, `peau`, `cheveux`, `haut`, `bas`,
`chaussure_G`, `chaussure_D`, `chapeau`, `feuille`, `fleur`, `papier`, `email`, `cadran`, `lampe`.

### vehicules.glb (utilitaire)
`caisse` (flancs arrière, montants, baie de pare-brise, face arrière), `plancher`, `chassis`, `capot`, `aileG`, `aileD`, `porteG`, `porteD` (pivot charnière avant), `toit`,
`face_avant`, `pareChocs`, `pareChocs_arriere`, `elargisseur_AVG|AVD|ARG|ARD`, `phares_rondes`, `phares_carrees`, `phares_escamotables`, `feux_arriere`, `clignotants`,
`retro_G`, `retro_D` (glace séparée `retro_G_glace`), `vitres`, `pare_brise`, `essuie_glaces`, `galerie`, `galerie_charge`, `echelle`, `plaque`,
`tableau_de_bord`, `cadran_vitesse`, `cadran_tours`, `cadran_jauges`, `aiguille` (pivot au centre, pointe vers +Z), `volant` (pivot au moyeu, axe local Y), `retro_central` + `retro_central_glace`,
`siege_av`, `siege_caisse` (la caisse en plastique du début), `banquette_ar`, `levier`, `garniture_porte_G|D`, `radio_bord`, `canard_bord`, `main_G`, `main_D` (mains et manches, pivot au point de prise du volant),
`roue` (pivot au centre, axe X, diamètre 0,72), `roue_rouillee`, `roue_secours`.
### remorques.glb
`fleche` (timon en A, tête d'attelage, roue jockey), `chassis_remorque`, `passage_roue`, `porte_cellule` (pivot charnière côté avant, 0,72 × 1,8 m), `feux_remorque`, `store`, `store_deploye`, `beq_ARG|ARD`,
`plateau_ridelles`, `terrasse_garde_corps`, `terrasse_parasol`, `rampe`, `lanterneau`, `marchepied`, `rideau` (panneau plissé de 1 × 1 m), `cadre_baie` (cadre 1 × 1 m, joint noir), `hublot`, `canoe`.
### Précisions du lot 1 (vehicules.glb, remorques.glb)
Axes donnés dans le repère Blender (X droite, Y devant, Z haut) ; `z_jeu = y_blender`. Aucun nœud ne porte de rotation ni d'échelle : la position du nœud est le pivot, et vaut la pose de repos.
Les valeurs utiles sont aussi dans les `extras` glTF du nœud. Un maillage à plusieurs matériaux devient, dans Babylon, un nœud avec des enfants `<nom>_primitiveN`.
- `volant` : modelé **vertical**, axe de rotation Y (z du jeu). Le client l'incline de `inclinaison` = 0,5 rad (le haut s'éloigne du conducteur), pivot (-0,4136 ; 0,62 ; 1,20).
- `aiguille` : pointe vers +Z, à placer au pivot de `cadran_vitesse` et `cadran_tours` ; angle horaire vu du conducteur, de -120° (0) à +120° (140 km/h ; 6 000 tr/min). `cadran_jauges` : deux petites aiguilles (échelle 0,5) à z +0,008 (essence) et -0,040 (température), de -50° à +50°. Graduations déjà modelées.
- `main_G`, `main_D` : déjà orientées pour le volant incliné ; il suffit de déplacer leur pivot le long de la jante.
- `porteG`, `porteD` contiennent leur vitre ; `garniture_porte_G|D` ont le même pivot que la porte. `vitres` : baies arrière, toit et lunette.
- `siege_av`, `siege_caisse` : un seul exemplaire, pivot au plancher sous l'assise, modelé pour le siège conducteur (à dupliquer au passager).
- `roue`, `roue_rouillee` : face extérieure vers +X (tourner d'un demi-tour à gauche). `passage_roue` : même règle, pivot au centre de roue.
- `fleche` : pivot (0, len/2, 0) ; `feux_remorque` : pivot (0, -len/2, 0) ; `porte_cellule` : pivot à la charnière, au plancher, battant vers -Y, face extérieure +X.
- `cadre_baie`, `rideau`, `hublot` : dans le plan YZ, centrés, face extérieure +X (demi-tour pour le flanc gauche). `store`, `store_deploye` : pivot contre la paroi, au milieu, déploiement vers +X, 2 m de large.
- `tableau_de_bord` : dessus plat à 1,288 m ; `extras.place_canard` et `extras.place_sherlock` = (0,24 ; 0,885 ; 1,288), emplacement libre pour la mascotte. `canard_bord` est déjà posé, pivot dessous.
- `retro_*_glace` : UV de 0 à 1, `extras.normale` et `extras.centre` pour le reflet. `feux_remorque` porte aussi la rotule arrière ; `plateau_ridelles` et `terrasse_garde_corps` ne comprennent pas le plancher.
- `rampe` : pivot à la charnière arrière du plateau, modelée abaissée jusqu'au sol. `lanterneau`, `marchepied`, `terrasse_parasol`, `canoe` : pivot dessous (marchepied : contre la caisse, au sol).

### mobilier.glb
Un nœud par clé de `ITEMS` (pivot dessous, au centre), dimensions exactes de `size`. Pour les objets à `open`, un second nœud `<clé>_ouvert`. `banquette_pieds` à part.
Précisions du lot 2 : la face utile regarde vers l'avant (+z du jeu), le dos est du côté −z, y compris pour les objets muraux. Un nœud peut porter plusieurs matériaux.
`banquette` occupe la hauteur 0,14 à 0,85 m et `banquette_pieds` 0 à 0,14 m, même origine : sans les pieds, masquer `banquette_pieds` et descendre `banquette` de `feet`. `banquette_ouvert` a ses propres appuis, sans `banquette_pieds`.
Le matériau à teinter avec `item.color` est indiqué dans l'extra glTF `teinte` du nœud. Les UV sont en mètres, V suivant les côtes du velours, U suivant le fil du bois.
Teintes : `velours` banquette, chaise ; `tissu` lit, coussin ; `bois_clair` placard, table, tablette ; `email` tasse, bouilloire, quille ; `papier` carte, affiche ; `ocre` demibatterie, canard ; `peinture` piece ; `vert` lampe ; `maille` plaid ; `feuille` plante ; `caoutchouc` pneuneige ; `chrome` phare ; `bois` radio.
Matériaux ajoutés par le lot 2 : `rouille`, `fonte`, `pierre`, `corde`, `terre`, `terre_cuite`, `maille`, `beton`, `carton`, `vitre_maison` (carreau opaque, à rendre émissif la nuit si `House.lit`). À défaut de réglage propre, garder le matériau du GLB. `feuille` et `fleur` sont à deux faces.
### personnages.glb
`tete`, `torse`, `ventre`, `bassin`, `bras_G|D`, `avantbras_G|D`, `mainlibre_G|D`, `cuisse_G|D`, `tibia_G|D`, `pied_G|D` (pivot à l'articulation haute), `barbe`, `moustache`, `sourcil`, `cheveux`, `cravate`, `chapeau_bonnet|aquarium|cone|melon|yeux`, `oeil`.
Précisions du lot 2 : chaque nœud est exporté à sa place dans la pose debout de 1,75 m, regard vers l'avant. Sa translation donne donc l'articulation : cheville 0,09, genou 0,47, hanche 0,84, taille (`torse`) 0,95, cou (`tete`) 1,42, épaule 1,325, coude 1,075, poignet 0,825.
`sourcil` et `oeil` sont livrés une fois, à droite, et se répètent à −x. `tete` a déjà ses yeux ; `oeil` est le globe mobile qui recouvre les yeux fixes de `chapeau_yeux` (à tourner autour de son centre).
`ventre` se met à l'échelle autour de son pivot, de 0,35 (`belly` 0) à 1,1 (`belly` 1) ; la `cravate` se relève alors d'environ 0,35 rad × `belly`. Les chapeaux ont leur pivot au tour de tête et se teintent par `chapeau`.
### decor.glb
`fenetre_volets` (1 × 1,3 m), `porte_maison`, `lampadaire`, `bitte`, `cordage`, `bac_cabine`, `bac_rampe`, `bac_garde_corps`, `banc`, `jardiniere`, `epave_1|2|3`, `transformateur`, `longue_vue`, `panneau_bac`, `borne_km`, `etabli`, `bouee`.
Précisions du lot 2 : pivot au sol et au centre, face vers l'avant. `fenetre_volets`, `porte_maison` et `bouee` s'adossent au plan z = 0 et dépassent vers l'avant ; la baie fait 1 × 1,3 m et les volets ouverts portent la largeur à 1,97 m.
`bac_rampe` : pivot à la charnière, 3,5 m vers l'avant, dessus à y = 0, 6,4 m de large. `bac_garde_corps` : travée de 2 m le long de x. `lampadaire` : lanterne centrée à 3,75 m. `transformateur` : corps de 1,4 × 1,9 × 1,8 m, comme la boîte de collision. `panneau_bac` : l'état s'écrit sur la plaque `cadran` (1,28 × 0,22 m, centre à 1,74 m).

### sherlock/*.glb : la mascotte
Modèles originaux de SherlockOS, créés par l'auteur du projet : **tous droits réservés**, à ne pas modifier ni redistribuer hors du jeu.
`sherlock.glb` (tenue de base) et `sherlock-hiver.glb` (écharpe). Même squelette et mêmes animations. Le client les met à l'échelle de l'objet `sherlock` (20 cm).

Secret : rien ne l'annonce à l'écran, et aucun véhicule n'en a un d'office.
- **Cachettes** (`world/cachettes.ts`) : un canton habité sur trois en garde un, à pied, jamais au départ ; le petit monde des Rives a les siennes. La même cachette sert une fois à chaque joueur. Le serveur vérifie la distance (`examiner`, clé `sherlock:<canton>:<n>`).
- **Objet** : trouvé, il passe en main ou au dépôt (`def: 'sherlock'`, `tenue` facultative). Il se pose, se reprend et se sauvegarde comme un autre objet, mais ne se vend, ne s'échange et ne se teinte pas.
- **Tableau de bord** (`content/sherlock.ts`) : assis à l'avant, on le pose sur la planche ; place enregistrée pour la carrosserie de base, `ents.bord()` donne la vraie. Là, il se penche dans les virages, sursaute au freinage et regarde le conducteur à l'arrêt.
- **Tenues** : à la loupe, petite luge (cachettes des pays froids), valise, lanterne, parapluie. Tous sauf la loupe sont de petits accessoires posés contre lui : son modèle ne change pas. La collection apparaît au carnet après la première découverte (`Player.sherlock`).
- **Klaxon** : trois coups de klaxon à l'arrêt, et il salue.
- **Humeurs**, avec les animations du modèle : `repos` par défaut, `alerte` au freinage brusque, `inquiet` en forte descente, `dort` après deux minutes à l'arrêt, `enquete` près d'une cachette encore pleine, `reussite` quand le bac redémarre, `salut` au klaxon.
- Modèle : 4 unités de haut, squelette de 30 os (32 en hiver), environ 30 000 triangles. À charger à la demande, quatre modèles détaillés au plus, animation coupée au-delà de 6 m et en qualité basse.

## Récolte et carte dévoilée

- **Interrupteur** : `Etat.recolteOuverte`, allumé par `RECOLTE=1`, coupé par défaut ; le client le lit dans `Hello.recolte`. Coupé : rien d'affiché, aucune action acceptée, rien d'écrit dans les sauvegardes, rien d'effacé non plus. Une fois allumé en ligne, un identifiant de `world/gisements.ts` ne change plus de sens : les gisements entamés sont retenus par lui.
- **Règles** : `content/recolte.ts` (matières, gestes, sac, recettes) ; serveur `apps/server/src/recolte.ts`. Actes `recolter`, `vrac`, `transformer` ; messages `gisement` et `carte`.
- **Retour** : règle commune de `content/retours.ts`. L'heure de chaque retour est tirée au moment où le gisement est vidé ; dans une même grappe (200 m), la moitié revient en premier ; jamais à moins de 150 m d'un joueur.
- **Carte** : hors de l'exploré, seuls les villes, les grands axes et les lieux donnés par une étape ou une annonce ont un nom (`lieuConnu`, `ui/suivi.ts`).
- **Carte** : `Fiche.carte`, cases de 1 024 m. À la première connexion, une seule fois (`carteReprise`), se dévoilent les lieux du carnet, le garage, la dernière aire et les véhicules du joueur. Le voile est peint par `ui/voile.ts` ; les grands axes restent au-dessus.
- **Modèles** : `gis_<genre>`, `_entame`, `_vide` au catalogue, `decor: true`, couchés sur la pente par `ents.coucher()`.

## Règles communes serveur / prédiction (`packages/physics/src/regles.ts`, ajout du lot 6)
- `driveOf(cmd, vitesse)` : commande réseau vers `Drive`. Le serveur et le client doivent passer par elle, sinon la prédiction diverge.
- `ferryAt(phase, maintenant)` et `FERRY_MS` : position du bac déduite de l'horloge serveur (`Snap.t`, `Hello.now`).
- `checkPlace(plan, objets, objet, p, lacet, support)` : validité d'une pose dans un module, message en français ou `null`.
- `Snap.ack` = numéro du dernier pas de commande appliqué ; `InputMsg.s` = numéro du premier pas du paquet.
- Lieux visés par le regard (`{ t: 'lieu', what }`) : `bac` (panneau), `carte-garage`, `carte-postale`, `sherlock:…` ou `sherlock-…` (cachette), `epave-1|2|3` (à fouiller), `garage` ou `etabli` (établi), `pont` (boîtier du pont élévateur), `pont-colonne`. Le client envoie `examiner` avec la même clé, `fouiller` avec `spot` = la clé pour les épaves.

## Pont élévateur (`packages/world/src/ponts.ts`, `packages/physics/src/pont.ts`, `apps/server/src/ponts.ts`)
- Un garage déclare un `Pont { id, x, y, z, yaw, libre }` : centre, dessus de dalle, cap de l'axe de passage, hauteur libre au-dessus. Les cotes communes sont dans `PONT` ; garder libre `PONT.hx` × `PONT.hz` autour du centre. `pontProche(point, rayon)` le retrouve.
- `PontPhase { id, de, vers, t0, module }` (`Hello.ponts`, message `pont`) : `pontA(phase, maintenant)` en déduit la hauteur, partout. `module` est porté tant que le plateau n'est pas revenu au sol (`sim.carry`, comme sur le bac).
- `calage`, `surPont`, `courseDe`, `sousPont` : mêmes réponses sur le serveur et le client.
- Actes : `{ k: 'pont', pont, ordre }` au boîtier ; `{ k: 'amener', pont, module }` pousse sur le pont un véhicule garé dans la cour.
- `plan`, `fresque`, `restaurer`, `monter` (pièce) et `reparer` exigent le module sur un pont, ou une remorque atelier à moins de 25 m.
- **Jamais bloqué par un autre** : si le pont est pris par quelqu'un, `Ponts.prisParAutrui` autorise la réparation au sol à moins de 60 m du pont. Un pont laissé en l'air par un absent redescend et le suivant y monte ; un convoi trop long est dételé, le reste attend dans la cour.
- `{ k: 'embarquer', item, module }` : range à bord ce qu'on tient en main, à la première place libre (`placeABord`, `regles.ts`).
- État `ponts` de la table `monde` : module levé et sa pose au sol. Au redémarrage, il y est rendu et le pont repart baissé.

## Monde procédural (exigence du 27/12/2026)
Tout le monde doit être généré. `ROADS`, `HOUSES`, `BOXES`, `FLATS`, `SIGNS`, `LAMPS`, `RAILS` et `FERRY` sont provisoires : ils seront remplacés par des requêtes par région (`packages/world/src/gen/`).
Tout nouveau code qui les lit doit passer par une fonction prenant une zone, charger et libérer par région, et ne jamais supposer une liste mondiale complète ni des coordonnées fixes.

## Monde unique (exigence du 27/12/2026)
Un seul monde pour tous les joueurs : aucune partie privée, aucune seconde copie de la carte.
- Le serveur garde une seule salle logique. Une salle pleine ne doit jamais en faire créer une deuxième : refuser avec un message clair en attendant le découpage en secteurs.
- `invite` place le nouveau venu près de son hôte et les ajoute comme amis, rien de plus.
- `Hello` et les mises à jour doivent se limiter à la zone d'intérêt du joueur, avec ajout et retrait des entités quand il se déplace.
- Les droits (`moi`, `amis`, `tous`) protègent les biens ; ils ne séparent pas les joueurs.

## Rendu réaliste (exigence du 27/12/2026, prioritaire sur les budgets antérieurs)
Le jeu ne doit jamais paraître lowpoly ou cartoon. Comparer chaque capture à `docs/references/`.
- Aucune facette visible sur une silhouette courbe à distance d'usage ; arêtes biseautées, normales correctes.
- Matières PBR à textures détaillées (couleur, normale, rugosité, occlusion), jamais d'aplat uni sur une grande surface ; usure, poussière, coutures, fil du bois, grain du tissu.
- Les anciens plafonds de triangles sont annulés. Ordre de grandeur au plus proche : meuble 5 000 à 30 000, personnage 30 000 à 60 000, véhicule 150 000 à 300 000, avec niveaux de détail pour le lointain et le mobile.
- `personnages.glb` est provisoire et refusé : ne pas y passer de temps, il sera remplacé.
