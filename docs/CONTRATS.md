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

## Acquis et magasins (demandes de l'utilisateur, 28/12/2026)
Pas encore branché. Public : `packages/content/src/acquis.ts`. Serveur seul : `apps/server/src/acquis-monde.ts`, et les rayons. Essai : `tests/acquis.test.ts`. Argent du jeu seulement.

**Où l'on fait quoi**
| Lieu | Ce qu'on y fait |
|---|---|
| Magasin auto | Acheter pièces, roues, sièges, peintures, autocollants, garnitures et revêtements. L'achat est un vrai objet, posé au comptoir : on le porte, on le charge ; roues et pare-chocs sur un chariot ou dans une remorque. |
| Garage, sur le pont (ou remorque atelier) | Poser ce qu'on apporte ou possède, peindre, changer la forme, réparer. Il ne vend plus rien pour personnaliser. Pont pris par un autre : seulement réparer ou monter une pièce, au sol. |
| Magasin d'habits | Acheter habits et motifs de tissu, et se changer, en cabine. Un habit trouvé se met là aussi. Ailleurs, pas de changement de tenue, sauf à la création du personnage. Une tenue portée reste portée. |

- Aucun personnage non joueur : libre-service, étiquettes de prix sur les objets, comptoir automatique.
- Un doublon se revend au comptoir du magasin de sa sorte (`repriseDe`), ou s'offre à un ami.

**Rien d'affiché avant de l'avoir trouvé**
- Un article qui se trouve seulement n'est jamais vendu ni montré : ni menu, ni établi, ni carnet, ni recherche, ni compteur, ni annonce CB. Pas de case grise, pas de « 12 sur 40 ».
- Un article à vendre se montre avec son prix, dans le magasin où l'on se tient. L'écran ne dit jamais ce que vendent les autres villages.
- `statut(acquis, rayon, cle)` rend `moi`, `acheter` (crédits, matériaux), `pose` (matériaux), ou `null` : ne rien montrer.
- Une entrée avec un prix ou offerte au départ s'écrit dans le fichier public ; à trouver seulement, dans `SEULS` ; quel village vend quoi, côté serveur aussi. `packages/` part dans le navigateur. Limite connue : les tables de modèles (`PIECES_HUMAIN`, etc.) y restent, il en a besoin pour dessiner.

**Règles**
- **Clé** : `famille:clé` (`habit:parka`, `teinte:bleu_lac`, `carrosserie:avant:tube`). Familles : habit, tissu, teinte, finition, bande, fresque, autocollant, lettrage, garniture, revetement, roue, carrosserie, forme. L'essai échoue si une pièce du jeu n'est nulle part.
- **Qui garde** : le joueur, pour toujours, sur tous ses véhicules et tenues ; roues et carrosserie avec le véhicule (`ModuleEnt.acquis`) ; formes et fenêtres, rien à acquérir, la matière se paie à chaque fois.
- **Teintes** : un pot, acheté ou trouvé, s'ouvre au garage et apprend sa couleur, qui sert ensuite partout sans compter. Le nuancier ouvre toutes les couleurs.
- **Libre** : corps, visage, peau, coiffure, barbe, maquillage, tatouages (à confirmer par l'utilisateur), le retour à l'origine, et l'essai en direct de ce qui est affiché.
- **Départ** : `DEPART`, tenue simple et fourgon usé. Ni vendu, ni placé.
- **Objets** : `ItemEnt` avec `acquis: cle`, porté par cinq objets de catalogue : `acquis_habit`, `acquis_pot` (teinte, finition), `acquis_planche` (autocollant, bande, fresque, lettres), `acquis_rouleau` (garniture, revêtement, tissu), `acquis_piece` (roue, carrosserie). Sièges, volants et pommeaux restent les objets du catalogue. Le nom ne part qu'avec un objet visible du joueur.

**Rareté** (`packages/content/src/raretes.ts`)
| | commun | peu commun | rare | épique | légendaire |
|---|---|---|---|---|---|
| Part des trouvailles | 60 % | 26 % | 10 % | 3,4 % | 0,6 % |
| Places sur 20 en rayon | 9 | 6 | 4 | 0,8 | 0,2 |
| Prix neuf, crédits | moins de 35 | 35 à 69 | 70 à 149 | 150 à 399 | 400 et plus |
- `rareteObjet(cle)` pour un objet du catalogue, `rarete` dans le registre et les skins. L'essai échoue si une chose n'en a pas.
- On tire d'abord la rareté (`tirerRarete`), puis la chose : ajouter dix objets communs ne change pas la chance d'un rare. Le serveur tire ; aucun tirage ne se paie.
- Fréquence, prix et rotation seulement : jamais de puissance, ni moteur, ni sac, ni paie.

**Skins** (`packages/content/src/skins.ts` ; à trouver, `SKINS_SEULS` côté serveur)
- Ensemble nommé : tenue complète, ou peinture, bandes et jantes d'un véhicule. Posé d'un coup, en cabine ou au garage ; chaque pièce sert aussi à part.
- Acheté entier (15 % de moins que ses pièces, celles qu'on a déjà ne se repaient pas), trouvé entier, ou complété pièce par pièce.
- En vente et incomplet : on montre les pièces possédées et le prix du reste. À trouver : rien, ni nom, ni rareté, ni compte, tant qu'il n'est pas complet ; ses pièces trouvées se portent normalement (`skinsVus`).

**Rayons** (`apps/server/src/rayons.ts`, abe6190af96bf4672)
- Tirés de la graine, selon le village, sa région, son climat et son activité : port, cirés et pulls marins ; montagne, grosses vestes ; campagne, tenues de travail. En plus, un petit fond commun.
- Habits, 14 à 20 articles : environ 4 communs, la moitié stable (l'identité du village), le reste change tous les 3 jours réels. Auto, 16 à 24 articles, moitié communs : la région pèse moins.
- Le rayon est le même pour tous ; le stock est par joueur, un exemplaire de chaque article par rotation. Personne ne trouve un magasin vidé par un autre.
- `rayonDe(magasin, t): { cle, prix }[]`. Le serveur l'envoie à moins de 40 m : `{ k: 'rayon', magasin, l }`.
- Essai : villages voisins différents, aucun rayon vide, rien de `SEULS`, chaque article à vendre se trouve à moins de 60 km.

**Lieux** (emplacements a5a933f38eca16e4b, bâtiments af544ad05b7672f47, mobilier acc687d70a5f50f93)
- `Magasin { id, sorte: 'auto' | 'habits', village, biome, activite: 'port' | 'montagne' | 'campagne' | 'ville' | 'route' | 'desert', x, y, z, yaw, comptoir, cabines[], etals[], quai }`. Stable d'une version du monde à l'autre.
- Par la route depuis le départ : auto à moins de 2 km, habits à moins de 2 km. Partout ailleurs : habits dans chaque bourg ; auto dans presque chaque bourg, sinon à moins de 17 km à vol d'oiseau. Mesuré le 29/12 sur 51 bourgs : un seul sans magasin auto, Loumochamp (dunes), le plus proche à 16,5 km. Accepté : on ne réduit pas la cour, le convoi le plus long doit y tourner.
- Sur la carte une fois découverts, et sur les panneaux de route. Le convoi le plus long entre et sort du magasin auto ; un quai pour charger.

**Actes**, jugés par le serveur
- `obtenir` (magasin, cles[], avatar?, offrir?) : achat groupé, tout est payé, ou rien. Auto : objets au comptoir. Habits : acquis et enfilés, ou objets si `offrir`.
- `acquerir` (item, module?) : garage pour le véhicule, cabine pour l'habit. L'objet disparaît ; déjà acquis : « Vous l'avez déjà : vendez-le ou offrez-le ».
- `reprendre` (magasin, item). `avatar` : tenue refusée hors d'une cabine, sauf création ; corps et visage permis partout.
- `avatar`, `plan`, `fresque`, `teindre`, `garnir`, `revetir` refusent toute clé ni acquise ni déjà portée ou montée, avec la même phrase (`REFUS`) pour une clé inconnue et une chose non trouvée, sans la nommer.
- Le serveur envoie `me.acquis: string[]` et, à chaque gain, `{ k: 'acquis', cle, nom, rarete }`. Jamais ce qui manque, ni un total.

**Sauvegardes** : à la première connexion, une seule fois (`acquisReprise`), ce qui est porté, peint ou monté entre dans les acquis du joueur, couleurs hors liste comprises (`teinte:#rrggbb`). Rien n'est retiré.
**Interrupteur** : `ACQUIS=1`, coupé tant qu'il n'y a pas un magasin de chaque sorte près du départ, des rayons et des trouvailles.

## Départs et affaires laissées loin (demande de l'utilisateur, 28/12/2026)
En place : `apps/server/src/departs.ts`. Essais : `tests/departs.test.ts`, `tests/departs-bac.test.ts`, coût dans `tests/departs-mesure.test.ts`. La rubrique « Laissé dehors » attend son écran (ac2c9374177f84365). Règle : **rien ne se perd, rien ne se double, personne ne reste bloqué par un absent.** Les délais sont comptés en temps réel par le serveur et survivent à son redémarrage.

**Quand quelqu'un est coupé**
| Cas | Avant | Règle en place |
|---|---|---|
| Coupure courte | Siège gardé 15 s | Inchangé : on revient exactement où l'on était |
| Conducteur coupé en roulant | Commandes à zéro : le convoi ralentit et s'arrête où il est | Freinage doux, feux de détresse, il serre à droite si l'accotement est libre, moteur coupé à l'arrêt. Jamais de virage forcé en courbe, sur un pont ou un bac |
| Convoi arrêté sur la chaussée | Y reste 2 min, puis se retire | Plus personne à bord : décalé hors chaussée au bout de 15 s, place libre la plus proche |
| Ami à bord, autorisé à conduire | Peut prendre le volant une fois le siège libre | Inchangé, dès 15 s ; le convoi reste tant qu'un ami s'en sert, puis suit la ligne « Convoi privé » |
| Passagers sans droit de conduire | Le convoi reste tant qu'ils sont à bord, sans limite | Prévenus à 1 min 30 ; à 2 min, déposés debout sur un sol sec, hors chaussée ; puis le convoi se retire |
| Convoi privé, plus personne | Présent 2 min, puis retiré avec son contenu ; bien garé hors route, reste 3 jours, 24 au plus | Inchangé |
| Remorque dételée, ou véhicule ouvert à tous | Reste dehors sans limite | Retiré du monde après 3 jours sans que le propriétaire ou quelqu'un d'autorisé s'en serve ou y reste ; chaque usage remet le compte à zéro. Jamais avec quelqu'un à bord ou à moins de 60 m : une halte de groupe garde sa cuisine. Il garde sa place et revient avec le propriétaire |
| Objet à soi, en main | Reste en main, invisible pour les autres | Inchangé |
| Objet emprunté, en main | À 15 s, retourne d'où il vient, sinon au dépôt du propriétaire | Inchangé, et le propriétaire est prévenu |
| Objet emprunté, posé ailleurs ou dans un véhicule | Y reste | Le propriétaire le fait revenir quand il veut ; sinon, retour à son dépôt après 7 jours |
| Troc ouvert | Annulé après un court délai ; chacun garde ses affaires | Inchangé. Troc confirmé des deux côtés : écrit d'un seul tenant, reçu montré au retour |
| Véhicule sur le pont élévateur | Le pont redescend si un autre en a besoin | Inchangé ; retiré, le véhicule est rendu au sol, jamais en l'air |
| Traversée du bac | Le retrait ne regarde pas la traversée | Aucun retrait avant l'accostage. Convoi déposé à quai, jamais sur l'eau |
| Mission en cours | Le délai s'arrête ; charge et remorque confiées restent réservées sans limite | 24 h, puis l'annonce est rendue, sauf tant qu'un équipier présent la poursuit : le compte repart quand il s'arrête. Rendue sans paie ni pénalité ; la charge confiée disparaît, le reste revient à chacun |
| Charge portée à plusieurs | La charge reste dans les bras de l'absent | À 15 s, posée à ses pieds ; un compagnon peut la reprendre et livrer. La paie va à qui a pris l'annonce, les compagnons ont leur part |
| Récolte en cours | Geste interrompu, rien de gagné, rien d'ôté | Inchangé |
| Arrêt du serveur | Chaque action durable est enregistrée avant sa réponse | Inchangé. Au démarrage : objets sans meuble et emprunts en main rendus, ponts baissés, convoi en traversée remis à quai |

**« Laissé dehors »** : rubrique au dépôt et au garage
- Mes remorques, mes véhicules et mes objets qui sont dans le monde, à plus de 400 m de moi, ou dans le véhicule d'un autre. Chaque ligne : image, lieu, place sur la carte, depuis quand, ou chez qui.
- Actes : `dehors` rend `Dehors[]` ; `ramener { biens, payer }`. Un bien rangé dans le véhicule d'un autre a `chez`, sans `p` ni `lieu`. `refus` : phrase à montrer à la place du bouton. `arrive` : heure d'arrivée d'un retour demandé.
- **Faire ramener** : objets au dépôt, véhicules et remorques dans la cour où l'on est.

| | Tout de suite, payé | Sans payer |
|---|---|---|
| Objet | 2 crédits, plus 1 par 10 km, 15 au plus | Arrive en 30 min |
| Véhicule ou remorque, contenu compris | 10 crédits, plus 1 par 2 km, 60 au plus | Arrive en 30 min |

- Aller le chercher reste gratuit et immédiat. Le dépannage du convoi reste gratuit.
- Refusé, avec la raison : quelqu'un est à bord ou s'en sert, il roule, il est sur un bac ou un pont levé, objet en main d'un autre, charge confiée.
- **Dans le véhicule d'un absent** : possible dès que le convoi est retiré (2 min), sans attendre son retour. Seul ce qui m'appartient sort ; un objet posé sur le mien reste à bord, au sol. Payer évite l'attente, jamais plus cher parce que le propriétaire est absent.
- Le serveur ne liste que mes biens. Il ne dit pas où est l'absent.

**Retour automatique au dépôt**, sans dépendre de la récolte
- Objet à moi, dehors, 7 jours sans que je passe à moins de 400 m : au dépôt, avec ce qu'il contient.
- Le compte repart si un ami s'en sert, ou si quelqu'un passe à moins de 60 m d'un objet posé dans une halte ou un campement.
- **Nombre borné** : 60 objets posés dehors par secteur de 1 km. Au-delà, le plus anciennement oublié d'un absent rentre d'abord ; jamais celui d'un joueur présent, jamais ce qui est à bord d'un véhicule ou d'une remorque, ni sous les yeux de quelqu'un. S'il n'y a que des biens de présents, la limite est dépassée sans rien retirer.
- **25 par joueur et par secteur** : prévenu à 20, puis à la 25e pose ; la suivante est refusée, avec le moyen de faire de la place.
- Au dépôt, tout reste sans limite de temps ni de nombre. Le dépôt n'est lu qu'à l'ouverture, pour ne rien coûter aux autres.

**Au retour** : un seul message court, « Pendant votre absence : 3 objets au dépôt, La Bosselée dans la cour. Lou vous a rendu la lampe. » Le détail est dans le carnet.

**Actes** : `dehors` (liste, à la demande), `ramener` (`biens[]`, `payer`). Fiche : `retours: { bien, arrive }[]`, `bilan`. Un bien en route n'est plus dans le monde : il ne peut être ni pris, ni compté deux fois. Écran : ac2c9374177f84365.
**Essais** : une ligne du tableau, un essai ; coupure du serveur au milieu de chaque retour ; total des biens identique avant et après ; mesure du temps de calcul, de la mémoire et de l'accueil d'un joueur avec 500 joueurs passés.

### Ajouts après relecture (28/12/2026)
- **Route libre** : un convoi arrêté sur la chaussée, dont tous les propriétaires sont absents depuis plus de 2 min, passe au bord. Exceptions : quelqu'un qui peut le conduire est à moins de 60 m ; une personne à moins de 12 m fait attendre trois minutes au plus. Il ne se pose jamais sur quelqu'un.
- **Usage** : seuls le propriétaire, ses amis ou quelqu'un à bord prolongent un bien partagé. Un inconnu à côté ne le retient qu'un jour de plus.
- **Amis descendus** du véhicule d'un absent : il les attend tant que l'un d'eux reste à moins de 60 m, puis 5 min. Les emprunts survivent à un arrêt du serveur (`departs.emprunts`, une minute pour revenir). Ils sont prévenus 30 s avant le retrait, et la charge d'un travail qu'un autre joueur poursuit est posée au sol.
- **Rapatriement** refusé si une charge confiée ou du fret du bac est à bord.
- **Charge en main à l'arrêt du serveur** : elle attend son porteur 15 s, puis est posée là où il était.
- **Livraison** : payée si la charge elle-même a fait au moins la moitié du vol d'oiseau (`trajet`), qui que ce soit qui la porte.

## Objets envoyés : les environs seulement (`apps/server/src/portee.ts`)
Le client ne connaît pas toute la carte. Un objet lui arrive à 280 m et repart à 360 m ; le plus grand du catalogue se voit à 191 m.
- **Toujours connus** : mes biens où qu'ils soient, ce que je tiens, mon dépôt, la charge de mes travaux, les biens d'un échange en cours, les pièces du site du bac.
- **Un convoi compte d'un bloc**, à la distance de son élément le plus proche. Ce qui porte est envoyé avant ce qui est porté, et retiré après.
- **Messages** : `lot { plus, moins }`, par paquets, en plus de `item`. Côté client, `game.ts` étale l'arrivée (2 ms par image), sauf au-delà de 120 objets ou pour un objet en main.
- **Trouvailles** (`butin`) : distances plus courtes, inchangées (90 et 135 m).
- **Pour les écrans** : ne pas chercher un bien lointain d'autrui dans les objets connus. `Dehors` porte `nom`, `def`, `color`, `spec` et `parts` pour dessiner sa vignette.
- Essais : `tests/portee.test.ts`, taille de l'accueil dans `tests/departs-mesure.test.ts`.

## Coffres déjà ouverts
Le contenu est tiré à la première ouverture puis gardé dans la fiche (`butin[place].c`) jusqu'au regarnissage. Une nouvelle version du catalogue ou des chances n'y change rien. Une fiche d'avant cet enregistrement est fixée à la réouverture, sans ce qui a déjà été pris (`tests/coffre-ancien.test.ts`, partie enregistrée par la version a8901ca).

- **Passages libres** : rien ne se pose devant une porte ou un portail, ni sur un pont élévateur (`genePassage`, `packages/world/src/passages.ts`). Jusqu'à 20 cm au-dessus du seuil, on l'enjambe ; empilé plus haut, c'est refusé. Le serveur seul refuse, l'aperçu du client ne le prévoit pas encore.
- **Part de l'équipier** : la route faite avec la charge loin du preneur compte pour sa prime (`relais`), sans double compte quand ils roulent ensemble.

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

## Convoi posé par le serveur

- `poserConvoi` passe par `chocs.menager` : pendant 1,5 s simulée au plus, toucher le décor ne laisse pas de marque. Fini dès que le convoi dort, dépasse 1,5 m/s (tracté ou poussé compris), que son conducteur accélère, ou qu'un autre véhicule le touche.
- `ranger` (départs) évite les solides connus et, là où les collisions sont chargées, tout ce que `partie.heurte` touche, troncs compris.
- `ranger` ne pose rien tout de suite : un convoi à la fois, 2 ms de recherche par tour au plus. Il abandonne si le convoi est repris, dételé ou a bougé d'un mètre, et après sept places refusées.
- Le sol d'arrivée s'attend par `partie.pret`. Juste avant la pose, `caler` remesure la hauteur sur ce sol et lève le convoi d'un bloc : jamais chaque véhicule à sa hauteur, l'attelage les lancerait en l'air. Plus de 50 cm de vide sous un point : place refusée.
- Un véhicule laissé devant une porte est annoncé à son propriétaire, puis poussé à côté quand il s'en va. Les abords d'un pont élévateur sont exclus, et un convoi sur un plateau ne bouge jamais.
- Un convoi trop penché n'est déplacé que si personne n'est tout près et si la nouvelle place est meilleure.
- Essai à garder : `tests/envol.test.ts`.

## Retour d'un convoi dont la place est prise (`apps/server/src/revenir.ts`)

- Place libre : le convoi reprend sa place exacte, tout de suite. Sinon il reste absent un instant et `revenirs` lui cherche une place : 24 m autour, puis l'aire où il était, puis `placeProche`. Deux millisecondes par tour pour tous, trois recherches de front.
- La personne entre toujours sans attendre, à pied. Elle retrouve son siège ou l'intérieur quand le convoi reparaît, si elle n'a pas marché ou si elle se tient là où il reparaît. C'est vrai aussi pour un passager revenu avant le propriétaire. Pas de siège avec une charge confiée en main, ni de volant avec un gros objet dans les bras.
- Un convoi ne reparaît jamais sur quelqu'un à pied. Le message dit si c'est un véhicule ou une personne qui occupait la place, et où aller.
- Convoi séparé pendant l'attente : chaque morceau encore absent cherche sa place. Propriétaire reparti : la recherche s'arrête, la charge suivie par un équipier est posée au bord.
- Entrer un convoi enregistré : passer par `revenirs.demander(c)`, pas par `activer(c)`, dont le repli peut être lointain.
- Essai à garder : `tests/retour.test.ts`.

## Passer sous la carte

- Juge : `partie.remontee.dessous(p)` (`apps/server/src/dessous.ts`). Vrai à plus de 2,5 m sous le relief, sans chaussée à cette hauteur (tunnel, tranchée), et pas un creux ouvert sur le ciel avec un sol dessous. Jamais une hauteur fixe.
- Sol pas encore chargé : rien n'est jugé avant 12 m de profondeur ou cinq secondes d'attente. Un convoi garé, vide et sans tuile attend que quelqu'un approche.
- Contrôle trois fois par seconde, reprise à la deuxième vue de suite. À pied : dernière place au jour (ou chaussée du tunnel), puis bord de route, puis aires. Convoi entier : dernière position, puis route, puis aire. Jamais deux fois de suite au même endroit à moins de 90 s.
- `placeLibre`, la connexion et `deplacer` (objet mis au monde) refusent ou corrigent une place sous le relief.
- À l'écran : `apps/client/src/game/fondu.ts`, noir puis retour en une demi-seconde quand le serveur change la place d'un coup. Aucun message nouveau.
