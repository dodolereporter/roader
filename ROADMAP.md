# ROADER : feuille de route

Cahier des charges : `ROADER-Prompt-Claude-Code.md`. Direction artistique : `docs/references/`.

Légende : [x] fait et vérifié, [~] écrit mais pas encore vérifié, [ ] à faire.

> Relevé du 29/12/2026 à 9 h 44, ligne par ligne dans le code, sans rejouer le jeu : hors doublons, 192 points faits sur 326 (59 %) ; environ 77 % en comptant pour moitié les 91 points commencés et sans les 19 qui se jugent à l'œil. Ces parts comptent des lignes, pas du temps de travail.

## Ordre de travail (28/12/2026, 18 h 45)

1. **Ce qui gêne le joueur aujourd'hui** : ~~petite version (ombres, ports, chargement bloqué, test de fluidité)~~ publiée le 28/12 (`13cf2e5`) ; ~~ancien menu des habits~~ retiré du projet, part avec la grosse version ; restent les rétroviseurs fluides avec l'intérieur et la nuit lente sur portable.
2. **Grosse version** : première arrivée, papier, placement, comptes Discord et Google, rien de perdu à la déconnexion, objets des environs seulement, magasins remplis, rareté et skins, tout se prend, ponts en béton, régions, « Me dégager », GPS.
3. **Le jeu lui-même, à lancer dès qu'un agent se libère, personne dessus aujourd'hui** : récolte et exploration complètes (outils, transformation, revente, indices, collections) ; sac à dos, inventaire et dépôts ; mécanique à la main (moteur sorti, surchauffe, usure visible) ; départ dans la grange avec un véhicule à remonter ; menu filmé en direct ; amis, groupe de route et trajets.
4. **Finitions** : 134 effets sur 329, météo et particules, animations familles 2 à 4, sons jugés à l'oreille, variété des bourgs et des biomes.
5. **À essayer pour de vrai** : parties à 4 puis 8, vrais micros, vrai téléphone, vraie manette, connexions réelles ; puis applications PC, Android et iPhone.
6. Trier cette feuille : beaucoup de lignes plus bas sont en double ou déjà faites.

## Ce qui manque vraiment (revu le 28/12/2026 vers 11 h)

Cette liste fait foi. Les cases des étapes plus bas datent parfois du 27/12 et n'ont pas toutes été recochées.

1. **Fluidité et base technique**
   - [ ] Petit portable en « Légère », processeur freiné 4 fois : 30 images/s stables (mesuré : 16 à 32). Physique allégée et résolution adaptative écrites ; façades, ombres, convoi, visée et matières en cours
   - [ ] Images figées près du garage de départ ; chargement toujours sous 8 s
   - [ ] Entités envoyées par secteurs ; essai sur un vrai téléphone ; mesure en 1080p « haut »
2. **Pas commencé**
   - [ ] Menu filmé en direct dans le vrai monde ; arrivée dans une grange avec un véhicule à remonter
   - [~] Groupe de route, partage de position, rejoindre et ami suivi sur le GPS : posés le 29/12 ; reste : trajets panoramiques ou sans autoroute
   - [ ] Marché, prêts, contrats ; mode photo ; 134 effets sur 329 (21 partiels)
   - [ ] **Récolte** (demande du 28/12) : ressources à ramasser, découper et démonter dans le monde, outils à améliorer, ateliers de transformation, revente ; repousse, et de plus en plus rare en s'éloignant
   - [ ] **Exploration** (demande du 28/12) : lieux cachés, coffres, indices à suivre, points de vue, carte qui se dévoile en roulant, trouvailles propres à chaque région, collections au carnet
   - [ ] **Tout se prend** (demande du 28/12) : chaque objet visible du décor peut être pris ; le lourd à deux, au diable, au treuil ou en remorque ; le scellé se démonte ; vu par tous et sauvegardé
3. **À terminer ou à vérifier**
   - [~] Ancien menu des vêtements (retour du 28/12) : supprimé du projet, tout est dans la cabine en images ; part avec la grosse version. Reste : noms coupés, vignettes toutes rayées, place en téléphone couché, puis le rangement à refaire en images
   - [x] Conduite du débutant (Codex, 28/12) : « Me dégager » replace face à un arbre, première sortie ratée, chargement détruit en quelques minutes
   - [x] Sol qui glitche vers les ports (retour répété du 28/12) : tous les quais, descentes et rampes à contrôler en mouvement, une seule surface par endroit, essai automatique
   - [x] Pose des objets (demande du 28/12) : deux modes, libre ou aligné ; aligné colle à l'objet voisin (bord à bord, dos au mur, centré, même angle, empilé), repères visibles, rotation fine
   - [~] Bouton « Tester la fluidité » : attendait un objet caché, 15 s par réglage ; corrigé, à rejouer en entier, erreurs graphiques pendant la coupure des ombres à comprendre
   - [x] Ombres qui clignotent avec le soleil (retour du 28/12) : à reproduire avec l'heure qui avance, corriger, puis essai automatique ; les séances d'essai figeaient l'heure et ne pouvaient pas le voir
   - [x] Papier du pare-brise : commandes une seule fois, repli après 12 s, relisible au pare-soleil, réglage pour le couper
   - [x] Avant d'activer la connexion en ligne : corbeille de 30 jours pour toute partie effacée, suppression sur liste exacte, clés du navigateur jamais écrasées, compte sans connexion liée, places de marge quand le monde est plein
   - [x] Chargement bloqué pour toujours à 30 % (28/12) : deux étapes se disputaient le message d'accueil du serveur ; corrigé (`game/accueil.ts`). Connexion lente simulée : 4 blocages sur 16 avant, 0 sur 16 après ; publié
   - [x] Réponse perdue d'un fil de calcul au chargement (`fabrique.collisions`) : ni échec ni délai, à protéger
   - [~] Cinquième partie de Codex (28/12) : « Me dégager », mains pleines, GPS, colis, échange de numéros, aide au débutant ; voir docs/retours-codex/rapport-5.md
   - [~] Relecture indépendante (28/12, sixième) : Discord et Google « activer » avec la prochaine grosse version, après une copie de sauvegarde ; Apple « activer » après une connexion réelle et un vrai avis de suppression
   - [x] Déconnexion et affaires laissées loin (demande du 28/12) : rien n'est perdu ; liste « Laissé dehors » et rapatriement au dépôt, retour automatique après une semaine sans dépendre de la récolte, convoi qui s'arrête si le conducteur est coupé, passagers en sûreté, affaires chez un absent récupérables
   - [x] Accueil de la première arrivée (demande du 28/12) : six étapes, chacune peut se passer ; vu aussi une fois par ceux qui ont déjà une partie ; joué du début à la fin sur ordinateur et téléphone, publié le 28/12 (`43ed17c`)
   - [x] Maisons et décor qui clignotent au loin pendant le chargement (retour du 28/12) : 0 disparition au contrôle, de jour, de nuit et en cabine. Reste à voir dans les rétroviseurs
   - [x] Écran vide au changement de netteté et lampes de nuit qui sautaient (retours du 28/12)
   - [x] Au volant, la vue avançait et reculait sans cesse : l’effet d’accélération suit la vraie vitesse, plus les corrections du réseau (retour de joueurs du 28/12)
   - [ ] **Herbe affichée en carrés et lags chez une joueuse** (28/12 au soir)
   - [x] Dossiers des sièges du fourgon de départ penchés vers l'avant de 11° : à incliner vers l'arrière
   - [x] **Carte (M) qui lague** : garder l'image pendant le glissement et le zoom, redessiner net à l'arrêt (retour du 28/12 au soir)
   - [x] **Firefox : feuillages et herbe en carrés pleins** hors qualité « Détaillée » (cause prouvée : réduction de l'atlas qui perd la transparence)
   - [x] **Image floue en « Détaillée » sur petit PC** : réglage « Netteté », plancher de résolution, agrandissement plus propre
   - [x] Klaxon : un son par famille de véhicule, klaxons à trouver et à monter, touche visible sur le pare-soleil
   - [ ] **Quêtes à plusieurs** (demande du 28/12 au soir) : acceptées ensemble, avancée partagée, rôles, récompense pour chacun ; générées depuis la graine, sans personnage, sur la base des annonces
   - [x] Trous vers les tunnels : façades solides, sol continu, versants refermés ; sous la carte, on est reposé au jour en moins d'une seconde (retour du 28/12 au soir)
   - [ ] Qualité d'image jugée insuffisante (retour du 28/12) : herbe et netteté en « Légère », lumière de jour et du soir, bitume, feuillages, peau ; à comparer aux références avant chaque envoi
   - [x] Personnalisation du personnage et des véhicules lente à ouvrir et saccadée sur petit PC (retour du 28/12)
   - [x] Pseudo (demande du 28/12) : demandé à la première partie, modifiable depuis le menu, unique, suivi par le compte ; aujourd'hui caché dans le vestiaire
   - [ ] Skins et rareté (demande du 28/12) : tenues complètes et habillages complets de véhicule, posés d'un coup, pièces utilisables séparément ; rareté sur chaque objet (commun à légendaire), qui règle fréquence et prix sans donner d'avantage ; rien d'affiché pour un secret non trouvé
   - [ ] Autres easter eggs (demande du 28/12) : habits Sherlock (casquette, écharpe, manteau, chaussures), peintures de véhicule et quelques secrets sans rapport ; seulement à trouver, jamais vendus ni annoncés, emplacements écrits nulle part
   - [ ] Magasins (demande du 28/12) : magasins automobiles pour acheter pièces et peintures, magasins d'habits pour acheter et se changer, au rayon différent selon le village (région, climat, activité) ; monter une pièce ou peindre se fait dans un garage, sur le pont ; lieux générés, où l'on entre, sans personnage non joueur
   - [ ] Toute personnalisation s'achète ou se trouve (demande du 28/12) : pièces, peintures, formes, motifs, autocollants, revêtements et habits ; ce qui est à trouver n'apparaît nulle part avant d'être trouvé, essai en direct libre pour le reste, possession jugée par le serveur, ce qui est déjà porté ou monté reste acquis. Aujourd'hui peintures, teintes, formes et habits sont gratuits
   - [x] Pieds des personnages (retour du 28/12) : ils restent sur la pointe des pieds ; semelle à plat debout, en pente, en marche, en course et dans tous les gestes, avec un essai automatique
   - [~] Compte pour reprendre sa partie partout (écrit et essayé avec de faux fournisseurs le 28/12, reste : corrections de la relecture de sécurité, logos Discord, Google et Apple sur les boutons, mise en ligne, vraies connexions Discord, Google et Apple) : Discord et Google d'abord, Apple ensuite ; on joue sans compte, la partie en cours se rattache au compte sans rien perdre ; plusieurs appareils, déconnexion, suppression du compte, page de confidentialité. Aujourd'hui la partie tient à un jeton gardé dans le navigateur
   - [ ] Applications (demande du 28/12, à étudier) : jeu installable depuis le navigateur, puis application PC légère, puis Android et iPhone après essais sur de vrais téléphones ; moteur entier en Rust non retenu pour l'instant
   - [~] WebGPU (accord du 28/12) : prototype mesuré, en pause. Processeur plus chargé qu'en WebGL 2 dans presque tous les cas (+45 % en « Légère » à l'arrêt) ; carte graphique plus rapide en 1440p « Détaillée » (7,8 ms contre 12,4). Reste un essai de nuit sur le petit portable
   - [ ] Alléger le processeur en WebGL 2 : pièces de véhicules réunies par matière, véhicules et tuiles écartés d'un coup, positions figées à l'arrêt
   - [~] Rétroviseurs fluides et moins chers (retour du 28/12, image saccadée) : au moins 25 images/s pour la glace regardée en roulant, 15 à 20 pour les autres ; économies sur la finesse, le décor et l'habitacle gardé en image, plus sur la cadence. Posé le 29/12, pas plus cher que la version en ligne à moins de 3 % près (médiane) : en « Légère », processeur freiné 4 fois, de jour, cinq passages, écart de la moyenne −1,0 / +5,3 / +4,0 / +2,0 / −2,4 %, écart du 95 % −3,2 / +3,5 / −5,0 / +8,4 / −2,9 % (bruit d'une version contre elle-même jusqu'à 10 %). Cadence dans ces conditions : glace centrale 7 → 15 dessins/s, gauche 4 → 7, recalés à chaque image ; les 25 dessins/s ne sont donc pas atteints sur machine freinée. **Si un petit portable rame, premier réglage à essayer : la glace de côté à 6 dessins par seconde.** Restent la glace droite du fourgon, invisible depuis le siège, et le contrôle en image des quatre autres véhicules, des phares d'un suiveur et du téléphone
   - [x] Retour des objets, coffres et ressources (demande du 28/12) : étalé, jamais tout vide d'un coup, part garantie pour chaque joueur, selon le nombre de joueurs
   - [ ] Nuit lente sur petit portable en « Légère », fluide le jour (retour du 28/12) : mesurer jour contre nuit, but +5 % au plus ; toute mesure de vitesse se fait désormais aussi de nuit
   - [ ] Tout interchangeable (demande du 28/12) : les pièces d'origine se démontent aussi et vont sur n'importe quel véhicule, avec adaptation et conséquences
   - [ ] Rien ne se traverse (retour du 28/12) : pièces montées, décor, objets posés, portés et lancés, avec contrôle automatique
   - [ ] Emotes (demande du 28/12) : roue pour les choisir, emotes seul et emotes à deux avec un autre joueur, sur invitation acceptée, vues par tous
   - [x] Ponts réalistes et variés (retour du 28/12 : « juste des blocs ») : pierre à arches, béton, métal, bois, suspendu, avec culées, piles, garde-corps et raccords aux berges
   - [ ] Fins de route coupées net ou qui flottent en arrivant sur une place ; textures qui clignotent ou se chevauchent au sol (retour du 28/12)
   - [ ] Lumières réalistes (retour du 28/12) : lampes, néons, phares, salles, soleil et ombres, avec une table commune des sources et la lumière rebondie
   - [ ] Villes : toits, façades, vraies rues, boutiques utiles, styles par région
   - [ ] Animations du joueur : pas fluides (retour du 28/12), marche, course et arrêts en premier
   - [x] Personnalisation du véhicule et du personnage à refaire : on voit chaque pièce, on l'essaie en direct avant de valider
   - [ ] Optimisation dans tous les modes, sans perte visible en « Équilibrée » et « Détaillée »
   - [ ] Charge lourde, remorque, réparation, photo et convoi joués jusqu'à la paie
   - [x] Sherlock : à trouver dans le monde, plus jamais donné au départ ; objet que l'on pose soi-même, cinq tenues, collection au carnet
   - [x] Meubles, décos et objets à trouver sur la carte : posés dans le décor ou rangés dans des coffres, malles, valises et épaves ; tout le catalogue trouvable
   - [ ] Sac à dos, grille d'inventaire, dépôts ; nuit lisible ; rues vides ; gares, refuges et aires
   - [ ] Sons jugés à l'oreille ; voix avec de vrais micros ; parties à 4 puis 8 joueurs
   - [ ] Écran des crédits : tous les auteurs CC-BY, avec la version de chaque licence
4. **En continu** : meubles, décos, peintures, styles et intérieurs de véhicules

## Cap

Réussir d'abord une soirée à deux aux Rives, puis agrandir le monde. La plus petite aventure se joue de bout en bout dans la région provisoire `rives-01` (parcours `pnpm e2e`, captures dans `docs/captures/`).

## Décisions

- **RENDU RÉALISTE, JAMAIS LOWPOLY** (exigence du 27/12/2026) : véhicules, meubles, personnages, bâtiments, végétation. Référence : `docs/references/`. Le premier lot de personnages est refusé, le premier lot de meubles est à reprendre en plus détaillé.
- **BEAUCOUP PLUS DE CONTENU ET DE PERSONNALISATION** (même retour) : les modèles actuels ne sont qu'un échantillon.
- **UN SEUL MONDE, COMMUN À TOUS** (exigence du 27/12/2026) : pas de partie privée, pas d'instance par groupe. Tout le monde joue sur la même carte et y laisse des traces persistantes. Le lien d'invitation sert à se rejoindre, jamais à ouvrir une partie séparée.
- **TOUT LE MONDE EST PROCÉDURAL** (exigence du 27/12/2026) : relief, lacs, routes, villages, bâtiments, lieux, trouvailles et missions sont générés à partir de la graine. Une limite est acceptée si elle est vraiment très loin : cible, un continent de 1 500 à 2 000 km de côté bordé par l'océan, sans mur invisible. La région `rives-01` posée à la main est un échafaudage provisoire, à remplacer par le générateur `packages/world/src/gen/`. Ne pas ajouter de contenu dépendant de coordonnées fixes.

- **Départ avec un véhicule fatigué** (demande du 27/12/2026) : utilitaire vert sapin et crème, rouillé, pièces dépareillées, à retaper au fil du temps. L'usure seule n'immobilise pas ; un mauvais montage, si.
- **Pièces indépendantes** modélisées par scripts `bpy`, exportées en GLB avec points de fixation. Babylon.js gère les déformations paramétriques et les percements.
- Blender portable : `~/.local/opt/blender/blender`. Node et pnpm : versions fixées dans `mise.toml`.
- Routes tracées par `scripts/bake-world.ts` et figées dans `roads.baked.json`.
- Tuiles de 256 m au lieu des 512 m proposés : la même maille de 4 m sert au rendu proche et aux collisions.

- **Easter eggs Sherlock** (demande du 27/12/2026) : la mascotte de SherlockOS se trouve dans le monde, puis se pose où l'on veut, tableau de bord compris. Droits réservés à son auteur. Détail dans `docs/CONTRATS.md`.

## Étape 0 : socle

- [x] Monorepo pnpm, TypeScript strict
- [x] Région `rives-01` : lac, relief, 5 routes, tunnel, col, piste. Cette case était fausse jusqu'au contrôle du 27/12/2026 : la route du Poste, coupée par le relief, ne se roulait pas. Corrigé, test `tests/routes.test.ts`
- [x] Physique partagée : suspension, attelages, 5 remorques, freinage, recul, dételage (3 tests)
- [x] Bâtiments, glissières, végétation, marche à pied et entrée dans une remorque
- [~] Modèle de données : peinture, état des pièces, meubles, droits d'accès

## Étape 0 bis : monde entièrement procédural

- [x] Générateur par régions : climat, lacs, bourgs, réseau de routes continu, lieux, trouvailles
- [x] Biomes francs (demande du 27/12/2026) : haute montagne, moyenne montagne, collines, plaines plates, forêt profonde, désert de sable, désert de pierre et canyons, salines, steppe, côte, falaises, plages et îles, delta, volcans, grand nord. Grandes provinces, transitions progressives, reliefs de presque nuls à plus de 2 000 m
- [ ] Chaque biome change la route, les bourgs, les plantes, le sol, la lumière, la météo, les lieux, les missions et ce que subit le véhicule
- [ ] Hiérarchie de routes : sentier, chemin, piste, communale, départementale, nationale, voie rapide, autoroute, rues ; tracé, revêtement, marquage, panneaux et numéros propres à chacune ; ronds-points, échangeurs, aires de repos et de service
- [ ] Prochaine version du monde : réseau d'autoroutes en diagonale (le tracé actuel ne change pas d'ici là)
- [ ] Routes affichées et ressenties en jeu selon leur classe : bruit, vibrations, adhérence, poussière, boue, nids-de-poule ; GPS avec choix « éviter autoroutes » ou « éviter pistes »
- [x] Ouvrages d'art générés selon le relief : ponts (pierre, bois, béton, métal, suspendus), viaducs, chaussées vers les îles, tunnels, galeries, corniches, lacets, gués, bacs, routes qui se croisent en hauteur
- [ ] Ponts et ouvrages affichés et solides en jeu (rendu et physique ne connaissent aujourd'hui que le tunnel) ; écho, éclairage, vent sur les grands ponts
- [ ] Brancher rendu, physique, serveur et carte dessus, puis retirer les coordonnées fixes
- [x] Recentrage de l'origine pour les très longues distances
- [x] Traversée de 600 km vérifiée le long du réseau
- [ ] Monde unique : une seule salle logique, départs répartis, état chargé par zone autour du joueur (jamais tout le monde envoyé à la connexion)
- [ ] Au-delà d'un processus : découpage du même monde en secteurs avec transfert d'autorité, sans jamais dupliquer la carte

## Étape 1 : plus petite aventure (section 11)

- [~] Modèles Blender : utilitaire, caravane et mobilier vus en jeu ; personnages refusés, à remplacer
- [~] Serveur Colyseus, profil invité, lien d'invitation et redémarrage vérifiés avec la base embarquée ; jamais essayé avec un vrai PostgreSQL
- [~] Client : rendu, conduite, marche, rétroviseur vérifiés ; commandes tactiles sur téléphone émulé seulement ; son jamais écouté
- [x] Lampe prise, posée, allumée, retrouvée après rechargement et après redémarrage du serveur
- [x] Deux navigateurs : lampe unique, rideau synchronisé

## Étape 1 bis : accueil vivant et premières minutes

Demande du 27/12/2026. Remplace le démarrage direct au volant (section 1 du cahier des charges) pour la toute première partie seulement.

Accueil :
- [ ] Derrière le menu, le vrai monde partagé en direct : même heure, même météo, vrais joueurs et convois en mouvement. Rien de préenregistré, aucun faux joueur
- [ ] Caméra de cinéma automatique : suit une route, longe la côte, survole un col, s'attarde sur un convoi ou un camp ; jamais dans le relief, coupes douces, choix des endroits animés, sinon beaux paysages
- [ ] Accès spectateur sur le serveur : lecture seule, zone limitée autour de la caméra choisie par le serveur, pas de place de joueur occupée, débit réduit
- [ ] Vie privée : pas de pseudo ni de position affichés, pas de vue à l'intérieur des véhicules, option pour ne pas apparaître à l'accueil
- [ ] Menu utilisable tout de suite, image fixe pendant le chargement ou si l'appareil est faible, mouvement réduit respecté
- [ ] « Jouer » : la caméra descend et se fond dans les yeux du joueur, sans écran noir si possible

Première partie, monter son véhicule :
- [ ] Arrivée à pied dans une vieille grange ou casse, propre à la région ; châssis nu sur cales, pièces éparpillées autour
- [ ] Choix de la base et des pièces (moteur, roues, portières, capot, sièges), dépareillées et fatiguées ; tout se monte sur tout
- [ ] Gestes appris en faisant : marcher, porter, poser, visser, lever le moteur, peindre, ouvrir une portière, démarrer. Pas de fenêtre de texte, une aide courte dans le décor
- [ ] Première sortie : ouvrir les portes, découvrir le paysage, trouver et atteler sa première caravane
- [ ] Viser 5 à 8 minutes ; bouton « Monter le reste pour moi » à tout moment ; reprise si on quitte ; un ami peut aider ; jamais imposé une deuxième fois

## Étape 2 : première soirée à deux

- [~] Restauration des pièces (capot vu passer de 34 à 54 %), casse, matériaux
- [~] Garage : changement de forme et fresque continue sur fourgon et caravane vus ; baies pas essayées
- [ ] Banquette du kilomètre 17
- [~] Mission du bac : pose des batteries, bac remis en marche seul et redémarrage vérifiés par clients réseau ; jamais jouée en entier dans un navigateur
- [~] Cinq remorques construites, attelées, prêtées et dételées par clients réseau (`tests/adversaire.test.ts`), montée de la corniche et du Poste vérifiée ; pas fait à la main dans un navigateur
- [~] Collision, mode tranquille, casse légère et réparation gratuite : règles vérifiées par clients réseau ; effet à l'écran pas vu
- [~] Troc entre joueurs : règles vérifiées par clients réseau, table ouverte dans un navigateur ; échange complet à deux écrans pas fait
- [~] Sherlock : départ sans lui, cachette, pose au tableau de bord, caresse et retour en partie vus en jeu ; salut au klaxon pas constaté

## Étape 2 quinquies : amis et GPS

Demande du 27/12/2026. Déjà écrit, pas encore vérifié en jeu : amitié créée par lien d'invitation, amis sur la carte, repère personnel, itinéraire par la route.

Amis :
- [ ] Liste d'amis : en ligne, position si partagée, véhicule du moment ; ajout par lien, code court ou en visant quelqu'un en jeu, toujours avec son accord
- [ ] Retirer, bloquer, signaler ; un joueur bloqué ne me voit plus sur sa carte et ne peut plus m'inviter
- [~] Partage de position : tout le monde, mes amis ou personne, dans le téléphone (29/12). Contrôle fait par le serveur : au loin, une position non partagée n'est jamais envoyée ; de près, on se voit toujours. Reste : partage pour une durée
- [~] Groupe de route : inviter, quitter, trajet commun (29/12). Reste : arrivée estimée de chacun, retardataires signalés
- [x] Rejoindre : tracer la route ou rassemblement rapide sur une aire sûre, avec position de retour

GPS :
- [x] Point sur un ami : l'itinéraire le suit en direct ; s'il coupe le partage, sa dernière position connue reste, avec l'heure
- [ ] Points sur lieu, remorque, véhicule garé, mission ou n'importe où ; nom, couleur et icône ; étapes à réordonner ; favoris
- [ ] Partager un point : privé, groupe ou public temporaire ; pointer un endroit du regard pour le groupe
- [ ] Trajets : rapide, panoramique, tranquille ou piste ; adaptés au convoi réel (pente, longueur, hauteur, chauffe), avec avertissement mais jamais d'interdiction
- [ ] Guidage : ligne sur la mini-carte, prochaine manœuvre, distance, durée, voix facultative, recalcul sans insister
- [x] GPS comme objet du tableau de bord, plus la carte en papier ; carte qui se dévoile en roulant
- [x] Itinéraire sur tout le continent : calcul par niveaux, dans un worker, sans saccade

## Étape 2 sexies : inventaire et stockage

Demande du 27/12/2026. Existe déjà : porter un objet à la main, le poser dans un module, la consigne personnelle. Principe : tout objet rangé reste un objet réel, avec son poids et sa place.

- [ ] Sur soi : mains (un gros objet), poches et sac à dos pour les petits ; sac visible sur le personnage, plusieurs tailles
- [x] Meubles de rangement : placards, tiroirs, frigo, caisses, malle, boîte à outils ; ouverts à la main, contenu visible dedans
- [ ] Véhicule : coffre, boîte à gants, galerie, coffre de toit, plateau, remorques ; objets lourds arrimés
- [x] Volume et poids par rangement ; le chargement compte dans la masse, la consommation d'effort du moteur, les montées, le freinage et l'équilibre
- [ ] Dépôts dans les bourgs : grand stockage personnel et de groupe, véhicules et remorques garés ; livraison d'un dépôt à l'autre par un convoi de joueur
- [ ] Écran d'inventaire : grille avec miniatures 3D, tri, recherche, filtres, favoris, « où est mon… ? » ; glisser, tactile, manette ; déplacement en lot
- [ ] Ranger vite : bouton « tout ranger », piles d'objets identiques, plans de rangement
- [ ] Droits par rangement : moi, groupe, amis, tous ; historique de qui a pris quoi ; coffre privé
- [x] Sûreté : serveur seul juge, transferts en une opération, aucun double ni perte après coupure ; accident, chute ou autre joueur ne fait jamais perdre un objet ; objets abandonnés renvoyés au dépôt
- [x] Tests : deux joueurs prennent le même objet, coupure pendant un transfert, rangement plein, troc d'un coffre rempli

## Étape 2 bis : réalisme et catalogue

Compte du 27/12/2026 : 22 objets, 1 véhicule à moteur, 5 types de remorques. Lancé le même soir :
- [x] Au moins 100 nouveaux meubles et objets réalistes (`models/catalogue/`), puis branchement au jeu
- [x] Citadine, camion, sportive, petit bus, pick-up ; 8 moteurs visibles ; roues ; 8 nouvelles remorques (`models/garage/`), puis branchement au jeu

- [x] Personnages réalistes : corps d'un seul tenant, squelette, visage réglable, cheveux, vêtements en couches
- [ ] Meubles et objets repris : courbes lisses, vraies matières PBR, usure, coutures, niveaux de détail
- [ ] Fourgon et remorques : rouille, poussière, bosses, joints, vis, verre et caoutchouc crédibles
- [ ] Végétation et bâtiments sans aspect lowpoly
- [x] Catalogue élargi de meubles, pièces de carrosserie et bases de véhicules

## Étape 2 quater : atteindre les images de référence

Retour du 27/12/2026 : « pas mal, mais pas encore au stade des images fournies », « encore beaucoup de problèmes ». Priorité dès l'intégration finie, avant d'ajouter du contenu.
Précisé ensuite : ne pas coller à 100 % aux images, privilégier aussi les performances. Les références donnent l'ambiance et la richesse, pas un modèle à copier.
Règle : chaque amélioration est mesurée avant et après ; celle qui coûte trop de fluidité est allégée, réservée à la qualité haute ou abandonnée. Ordre : ce qui se voit le plus pour le moins cher d'abord.
Base appréciée à enrichir sans la dénaturer : la caravane le soir (`docs/captures/en-jeu-1/3-caravane-le-soir.png`).

- [ ] Lumière : ciel et éclairage HDR, ombres de contact (SSAO), reflets sur route mouillée et lac (SSR), antialiasing temporel, brume dans les vallées, soleil bas doré
- [ ] **Objectifs complets : `docs/OBJECTIFS-EFFETS.md`** (20 thèmes, état ligne par ligne). Objectifs à tester, pas des promesses ; chaque effet mesuré avant et après. Ordre :
  1. Socle de performance : précompilation des shaders, textures KTX2, géométries meshopt, élimination des objets cachés, particules GPU, origine flottante ; profils mobile, moyen, élevé et ultra
  2. Priorités vertes absentes : ombres de contact, reflets par zone, microdétails, poussière, projections d'eau, traces de freinage, neige, orages, reflets du tableau de bord, pédales et levier, écrans, Doppler, fenêtres ouvertes
  3. Conduite et remorques : couple, boîte, frein moteur, poids du chargement, vent latéral, objets non attachés, branchés avec `mecanique.ts`
  4. Priorités jaunes, les plus visibles pour leur coût d'abord : SSAO, SSR, ombres des nuages, pare-brise, brume locale, végétation qui réagit, caméra
  5. Priorités rouges : essais séparés, profil ultra, gardées seulement si la mesure le permet
- [ ] Post-traitements : couleurs de cinéma, halo discret, adaptation de l'œil (tunnel, nuit), brume volumétrique et rayons, flou de vitesse léger et désactivable, flou d'arrière-plan en mode photo. Ni grain ni déformation marqués ; mouvement réduit respecté
- [ ] Particules du véhicule : poussière selon le sol, gerbes d'eau, neige, boue, gravillons, échappement, vapeur de surchauffe, étincelles
- [ ] Particules météo et ambiance : gouttes sur le pare-brise chassées par les essuie-glaces, pluie, flocons, tempête de sable, feuilles, pollen, insectes, embruns, feu de camp, vapeur de cuisine ; éclairées par la scène, portées par le vent, bords adoucis au contact du décor
- [ ] Budget des effets : réserve fixe de particules, réglage par niveau de qualité, coût en temps et en mémoire relevé pour chaque effet
- [ ] Végétation : vrais feuillages denses, plusieurs essences, buissons et fleurs au bord des routes, forêt crédible au loin
- [ ] Relief : falaises rocheuses en volume au bord de la route, strates, éboulis, crêtes nettes
- [x] **Monde trop vide** (retour du 27/12/2026 sur `docs/captures/quai.png`) : habillage généré des quais, rues, garages et campagnes par petites scènes ; bourgs plus denses ; quelque chose à voir ou à faire toutes les 30 à 90 s de route ; accès des longs convois toujours libres
- [ ] Village : maisons serrées et variées, clocher, port, lampadaires et fenêtres allumées le soir, bac
- [ ] Raccords : route et pavés, herbe et sol, bords de lac
- [x] Roues des remorques : jante invisible de loin, convoi de démonstration enfoncé dans le sol ; test `tests/roues.test.ts`
- [x] Passages de roue des remorques : plancher, jupe et intérieur découpés autour des pneus
- [ ] Convois rangés d'office au bord d'une route en pente : penché de 3,4° en médiane et 9° au pire sur 53 endroits ; jusqu'à 12° sur des lieux au hasard. Restent à voir : plusieurs convois en file sur un serveur chargé, et les petits objets (chaise, caisse) sous un convoi posé
- [ ] Arrivées : quand l'aire de départ est pleine, les convois se posent sur le bord en pente et glissent une seconde ; prévoir plus de places plates
- [x] Barrières de route : rondins de bois sur les routes de montagne ; acier usé à réserver aux nationales et autoroutes
- [ ] Fourgon : tôles bombées, joints, vis, rouille aux bons endroits, poussière, vitres avec reflets et gouttes, rétroviseurs nets
- [ ] Mains et manches réalistes, doigts vraiment posés sur le volant
- [ ] Caravane : cuisine complète, placards, banquette en U, plaid, carte, photos, plantes ; tissus et inox crédibles
- [x] Livrée : fresque soleil et montagnes nette, sur fourgon, caravane et remorque

## Étape 2 septies : son

Plan complet et règles de licence : `docs/SONS.md`. Première cible : 80 à 120 vrais sons.

- [x] Banque de sons : sélection, nettoyage, boucles, registre des licences, paquets compressés
- [x] Moteurs : boucles par régime, en charge et au lâcher, mélangées selon régime, accélérateur, rapport, pente, poids et pièces montées
- [x] Routes, habitacle, remorques, météo, environnement, pas et outils
- [x] Effets : fenêtre et portière, tunnel, Doppler, ponts, isolation, tonnerre en retard, objets qui s'entrechoquent au freinage
- [x] Budget : mémoire audio, nombre de voix, chargement à la demande par zone et par véhicule
- [x] Chat vocal de proximité, avec accord explicite, coupure et blocage

## Étape 2 ter : mécanique à la main

- **Principe (27/12/2026) : tout se monte sur tout, moteurs, boîtes, roues, radiateurs, attelages.** **Et tout véhicule attelle toutes les remorques.** Chacun roule avec le convoi qu'il veut : jamais de refus, mais les bêtises se paient : petites roues sur un camion = plus d'adhérence, petit radiateur sur gros moteur = surchauffe puis panne.
- [x] Adaptations et limites calculées (`packages/content/src/mecanique.ts`, 10 tests) : 8 moteurs, 6 boîtes, 4 châssis, pneus, freins, attelages, radiateurs. Pas encore branché au jeu.
- [x] Brancher ces règles sur la physique et le serveur, avec les conséquences expliquées au joueur
- [x] Capot qui s'ouvre à la main (loquet, béquille), compartiment moteur visible, chaque moteur modélisé et reconnaissable
- [ ] Changer un moteur à pied : débrancher, dévisser, lever à la chèvre d'atelier, poser, raccorder ; seul ou à deux, avec un mode assisté
- [x] Le moteur est un objet réel : on le trouve, transporte, stocke, vend ou prête ; son poids compte
- [ ] Même principe pour boîte, radiateur, batterie, roues, freins et attelage
- [ ] Usure lisible sous le capot : rouille, fuites, courroie, bruit ; entretien et remise à neuf
- [ ] Adaptations visibles : capot bombé ou découpé, moteur qui dépasse, supports soudés, nez qui s'affaisse
- [ ] Tablette : adaptations nécessaires, pente maximale, vitesse, masse tractable, avant et après le montage
- [x] Surchauffe en jeu : jauge, voyant, vapeur, perte de force, puis arrêt ; repartir en attendant, en versant de l'eau ou avec l'aide d'un ami. Remplace la règle « jamais de panne » du cahier des charges, uniquement quand le joueur l'a provoquée
- [x] Garde-fou : démontage à l'arrêt, sur sa propre voiture ou avec accord ; toujours une solution gratuite pour repartir

## Ensuite

- [ ] Vie locale : marché en consigne, prêts, contrats, haltes itinérantes
- [ ] Long voyage : autres régions, traversée de 600 km, tests de charge

## Risques à mesurer

- Mémoire vive et vidéo du jeu : à relever à l'arrivée, après 30 min de route et après 300 km ; elle doit se stabiliser. Modèles et textures chargés à la demande, zones lointaines libérées

- Charge du serveur : hypothèses, première mesure et écarts dans `docs/SERVEUR.md`. À faire : secteurs de 512 m, envoi coupé au-delà de 2 km sauf amis, répartition entre processus, essais avec réseau, base et longue durée
- Places du monde : avec 24 profils valides, trois adresses différentes peuvent retenir les 24 places, 8 secondes à la fois (8 par adresse). À étudier : ne compter la place qu'une fois le profil réellement entré, ou raccourcir la réservation quand le monde est presque plein
- Images par seconde sur un vrai téléphone
- Relevé du 27/12/2026, 1920 × 1080, qualité haute, corniche au soleil bas, fourgon et caravane, un joueur. Temps d'image médian / 95e centile : 16,7 / 16,8 ms à l'arrêt (12 s) et 16,7 / 16,8 ms en roulant jusqu'à 58 km/h sur 670 m (50 s), soit 58 à 60 images/s, plafonnées à 60 par l'écran ; pointes à 100 ms. Calcul par image : 14 ms de médiane et 19 ms au 95e centile en roulant, donc presque aucune marge. RTX 3060 Ti, Chromium sans fenêtre, WebGL 2, version compilée, d'autres programmes occupant la machine (charge 9 à 13). Un relevé plus chargé avait donné 33 ms au 95e centile à l'arrêt
- Mémoire JavaScript : environ 300 Mo après nettoyage, relevée une seule fois ; stabilité dans la durée non mesurée

## Retours de jeu du 27 décembre 2026 (à dérouler sans attendre)

Fait et vérifié à l'image ou par mesure :
- [x] Téléphone : écran dégagé, commandes discrètes (téléphone simulé seulement)
- [x] Souris capturée dès la première touche ; Échap ouvre le menu
- [x] Herbe visible à 130 m
- [x] Pension du Lac posée hors de la route
- [x] Garniture de porte qui clignotait
- [x] Affichage intégré : GPS sur la planche, mot sur papier à pied
- [x] GPS tourné vers le conducteur, Sherlock à côté sans le cacher
- [x] `./jouer.sh neuf` : recommencer sans perdre l'ancienne partie
- [x] Rétroviseur central : doit montrer l'intérieur du véhicule (sièges, toit, passagers, objets, lunette arrière) puis la route derrière ; il efface aujourd'hui tout le véhicule (retour du 28/12)
- [x] Rétroviseur gauche visible depuis le siège
- [x] Caravane repliée au départ ; marchepied rangé porte fermée
- [x] Arbres aussi touffus de près que de loin (qualité haute)

Écrit, à vérifier en jeu :
- [x] Lampadaires solides ; herbe absente des pierres et des murs
- [ ] Ombres lissées en qualité moyenne et basse
- [ ] Glitchs dans la personnalisation : pas encore reproduits, à chercher onglet par onglet
- [x] Marchepied qui sort à l'ouverture de la porte ; rétroviseur droit
- [ ] Rétroviseurs latéraux fluides, et utiles avec une remorque
- [ ] Fenêtres des maisons, bords des ombres, contours des arbres
- [x] Noms affichés seulement quand on regarde quelqu'un de près ; routes sans nom

En cours :
- [ ] IA testeuse (`outils/ia/`) et retours de Codex sur tout le jeu, puis correction de ces retours
- [x] Casse logique et belle, vrais bâtiments, implantation correcte, maisons à taille réelle
- [x] Pont élévateur : on ne personnalise et ne répare que ce qui est posé dessus
- [x] Meubles : frigo vide, chaise aux barreaux attachés, contrôle de tout le catalogue
- [ ] Personnages réalistes, à mettre en jeu à la place des anciens
- [ ] Véhicules, moteurs, remorques, végétation, habillage des lieux, sons

Trouvé par le contrôle indépendant, à corriger :
- [x] Lampe et banquette du kilomètre 17 : un seul exemplaire pour tout le monde, les joueurs suivants ne les trouvent pas
- [x] Objet laissé dans le véhicule d'un joueur absent : irrécupérable jusqu'à son retour
- [x] Convois et remorques de joueurs partis qui encombrent les aires
- [ ] Réparation gratuite après un choc : possible seulement au pont ou près d'une remorque atelier, à équilibrer
- [ ] Marge de fluidité faible : 14 à 19 ms de calcul par image pour 16,7 ms

Ensuite :
- [x] À-coup d'environ 2 s au démarrage : précompiler les shaders
- [ ] Objets qui se traversent : contrôle automatique du décor et des meubles
- [ ] Mécanique branchée au jeu : capot, moteur changé à la main, surchauffe
- [ ] Grand monde procédural à la place de la région provisoire
- [ ] Départ avec un véhicule en pièces détachées, cinématique en direct derrière le menu
- [ ] Amis, repères sur les amis, GPS complet ; inventaire et stockage
- [ ] Effets (docs/OBJECTIFS-EFFETS.md), profils de qualité, serveur par secteurs
- [ ] Essai sur un vrai téléphone (`TELEPHONE=1 ./jouer.sh`)

Demandes ajoutées le 27 décembre au soir :
- [x] Aire d'exposition `./jouer.sh expo` : tout voir et essayer dans sa partie
- [x] Interface et menus réimaginés par Codex (maquettes), puis refonte dans le jeu
- [ ] Vraies animations des personnages : déplacements, gestes, conduite, fondus
- [ ] Scintillement au sol sur la corniche vers x -451, z 644 : cause à trouver

## Suite du 27 décembre au soir : route, fluidité, critique, interface

- [x] Scintillement de la route : le tirage au sort des plaques d'enrobé variait d'un pixel à l'autre. Mesure en avançant (`fremit`), sur deux endroits : 9,9 → 6,8 et 9,0 → 7,7. Le gros papillonnement des plaques a disparu ; il reste un grain fin tout près, et l'herbe et les sapins frémissent encore.
- [x] `./jouer.sh expo` : les meubles, pièces, moteurs et véhicules livrés, exposés dans la partie. Les objets de la rangée de gauche se prennent ; les autres se regardent seulement.
- [ ] Fluidité : mesure par poste (`budget`). Les plus gros coûts sont le sol et les ombres du soleil. Matières lointaines du sol allégées, gain à confirmer sur machine au repos.
- [ ] L'exposition fait encore 1 850 appels de dessin par image : regrouper les objets avant d'en poser autant dans le vrai monde.
- [ ] Rapport 1 de Codex : 18 problèmes, dans `docs/retours-codex/rapport-1.md`.
- [~] Rapport 2 de Codex, en critique du jeu de l'année : 55 points et 18 écrans comparés à de vrais jeux, dans `docs/retours-codex/rapport-2.md`. Interrompu par son quota ; garage, bâtiments, nuit, personnages et téléphone suivront dans `rapport-3.md` (reprise à 0 h 31).
- [x] Lit livré impossible à ouvrir : il s'ouvre vers la pièce, essai automatique ajouté. Essais du serveur : 22 sur 22.
- [x] Jour visible au bas des murs avant et arrière de la caravane.
- [ ] Feuillage dans la cabine et la caravane, arbre pris dans l'attelage, porte à travers le store, cadrans illisibles : confiés, en cours.
- [x] Vraie 3D dans tous les écrans de personnalisation : véhicules, joueur, pièces et objets.
- [ ] Refonte des menus et du HUD : 18 maquettes dans `docs/retours-codex/interface/`, intégration en cours.
- [x] Nouvelle végétation : modèles livrés, pose dans le jeu en cours.
- [ ] Produire objets et décors sans arrêt jusqu'au stop du joueur, avec un budget de fluidité.

## Se parler dans le monde (demande du 27 décembre au soir)

- [x] Proximité : voix et texte court, environ 25 m, étouffés dans un véhicule.
- [x] CB : poste dans le véhicule, canaux, micro à maintenir, quelques kilomètres, meilleure portée avec antenne et en hauteur.
- [x] Téléphone : contacts, conversations, messages, photos prises dans le jeu, position vers le GPS. Réseau seulement près des bourgs et des grandes routes.
- [x] Micro coupé par défaut, couper, bloquer et signaler partout, voix relayée par le serveur et jamais enregistrée.
- [ ] Essayer la voix avec de vrais micros, à deux, sur ordinateur et téléphone (en `https`). Détails et charge : `docs/COMMUNICATION.md`.
- [ ] Limiter le nombre de voix par auditeur dans une foule.

## Continent généré

- [x] Générateur terminé : 1 802 km de côté, 15 biomes, routes de l'autoroute à la piste, ponts, tunnels, bourgs. Pas encore visible en jeu.
- [x] Branchement dans le jeu, à côté de la région provisoire (`./jouer.sh continent`), en cours.
- [x] Densité d'arbres du continent trop faible : 70 par hectare en forêt profonde (mesuré avec `outils/densite-arbres.ts`), viser 250 à 400 près du joueur, avec haies, bosquets, bords de rivière, vergers et alignements.
- [x] Vue au sol en 3D des 15 biomes, à juger à l'œil avant de remplacer la région provisoire.

## Demandes du 27 décembre, fin de soirée
- [x] Le jeu ne chargeait plus : `outils/version-stable.sh` vérifie qu'un joueur entre sans erreur avant de remplacer la version lancée par `./jouer.sh`
- [x] Catalogue de meubles posable et utilisable, collisions des objets posés dehors, ombres qui touchent les objets
- [x] Première version jouable du continent : `./jouer.sh continent`, sauvegarde à part
- [ ] Continent fluide : 60 images/s à 90 km/h, départ complet en moins de 8 s (le 28 à 0 h 12, en roulant : 60 images/s en médiane, mais 8 à-coups de plus de 40 ms en 9 s, pire 164 ms ; départ 10 à 14 s)
- [x] Écran de chargement réel : pourcentage, attente du décor proche et des premières images (11 à 16 s sur le continent, à réduire)
- [x] Carte : continent entier visible, plis qui suivent le déplacement ; grande feuille, lieux triés par distance (reste : plis trop marqués)
- [x] Eau : éclaboussures, ronds et sillages (vus en image à pied et avec quatre roues simulées)
- [ ] Eau : vérifier avec un vrai véhicule ; nage vue par les autres ; sons
- [x] Nage dans les lacs d'altitude du continent, vue en image à 82 m (reste : noyade en altitude à éprouver)
- [x] Noclip : touche L, vitesse à la molette ; en vol rapide le décor inutile est abandonné (file de 130 à 724 morceaux ramenée à 0 ou 1)
- [x] Bâtiments du continent dessinés en double (scintillement, fenêtres bouchées)
- [x] Intérieur des véhicules : usure façon camouflage et buste du conducteur dans l'œil
- [x] Proximité, CB, téléphone (reste : essai avec un vrai micro, limite de voix par auditeur)
- [x] Tunnels du continent : parois, trottoirs, lampes, plaque, passage de l'ombre au jour (un tunnel vu de bout en bout)
- [ ] Variété : 18 plans d'aires branchés et testés, 12 à voir en image ; 6 silhouettes de bâtiment par usage, mesure de ressemblance entre voisins
- [ ] Lointains : forêts continues faites ; montagnes refaites et vues en image ; reste des points clairs sur les pistes vues de très haut
- [ ] Véhicules et objets envoyés par secteurs au lieu d'un bloc à la connexion
- [ ] Liste des 329 effets : à dérouler par lots, avec le coût de chacun
- [x] 15 paysages à montrer
- [x] Pont élévateur de bout en bout (garage de départ) ; reste un pont par garage
- [ ] Capot ouvert et moteur démonté à la main, tout moteur sur tout véhicule
- [x] Usure des murs un pixel sur deux (textures abîmées des bâtiments) ; garage, motel et village vus en image
- [ ] Troisième critique de Codex : 11/20, UI 6, UX 5, points 56 à 79 (`docs/retours-codex/rapport-3.md`), répartis entre menus, pont et bâtiments
- [ ] À-coup de 230 à 300 ms à chaque choc : le véhicule entier est reconstruit pour une bosse (cause trouvée, confié à l'agent des véhicules). À l'arrêt, aucun à-coup en 9 s
- [x] Catalogue porté à 214 objets ; reste niveau lointain et essai en jeu
- [x] 171 sons réels CC0 et moteur audio, hors ligne ; reste le branchement en jeu, les sons d'eau et l'écoute
- [ ] Précision à très grande distance : herbe à travers la route vers 340 km du départ, distance de début à mesurer
- [x] Bac du premier bourg sur le continent (essai de bout en bout) ; reste la traversée en image et un bac par bourg
- [x] Personnages réalistes : 193 options, 85 vêtements, une cinquantaine d'animations dont la nage, hors du jeu ; reste le branchement
- [ ] Écran de crédits avec les 40 pièces CC-BY des personnages : obligatoire avant toute mise en ligne publique
- [ ] Lac : limite droite entre deux teintes d'eau vue du large
- [x] Vrais bâtiments sur le continent : garage meublé et éclairé, pompes, motel et chambre, poste, épaves, villages (publié 28/12 à 1 h 38)
- [ ] Bâtiments, suite : casse.glb 27 Mo à alléger, rue de 40 maisons au-dessus de 2 ms GPU, trois halles de garage différentes, églises et tours, jardins, vitrine trop blanche
- [x] Empreinte de monde-gen.test.ts à refiger quand le relief est arrêté
- [x] Aires variées : 18 plans, 12 abris, 12 palettes, belvédères avec une vraie vue ; 15 plans vus en image
- [ ] Habillage, suite : essai de choc contre le mobilier, devant des maisons, pic de 855 ms au quai, puits/refuge/pêcheurs à voir, poids des modèles
- [x] Interface : points de Codex traités, atelier, troc, rangement, carte aux plis adoucis, invitation et « Rejoindre » vus à deux joueurs, écran de crédits (publié 28/12 à 1 h 56)
- [ ] Interface, suite : inventaire par meuble, dépôt au doigt, volumes séparés, itinéraire au-delà de la région, vestiaire en 3D, version et lien des licences CC-BY
- [x] Moteur changé à la main : capot et radiateur vus en jeu, palan et moteur sorti pas encore vus
- [x] Citadine et remorque goutte d'eau : jouables dans la copie de l'agent, à fusionner et publier avec la correction du gel
- [x] **BLOQUANT** Physique loin du départ : dès 21 km le déplacement lent est faux, dès 50 km un véhicule qui démarre doucement reste immobile (positions 32 bits). Correction confiée au générateur, avant l'origine flottante de l'image. Tester à moins de 20 km en attendant
- [x] Image loin du départ : feuillage et herbe tremblent entre 21 et 50 km ; origine flottante du client après la physique
- [x] 10 paysages sur 15 dans docs/captures/continent ; restent haute montagne, montagne, toundra, dunes, Méditerranée
- [ ] Routes de corniche et de plage d'où l'on voit la mer ; forêt trop sombre, plaine vide
- [x] Rangement dans les meubles (places, poids, deux joueurs), GPS sur tout le continent, volumes séparés (publié 28/12 à 2 h 43)
- [x] Objets rangés visibles dans les meubles ; objets fixes ni portés ni vendus ; essai de migration 011 sur une ancienne partie
- [x] Neuf vêtements retirés pour licence douteuse : chapeau de paille, gavroche et lunettes à refaire maison
- [ ] Ombres : disparition vue une fois par un agent, non reproduite sur trois allers-retours ; changement automatique de qualité suspecté

## Version de 13 h 14 le 29/12

- [x] Partage de position (tout le monde, mes amis, personne) et groupe de route, dans le téléphone
- [x] Manette Xbox et PlayStation : bons noms de boutons, photo, CB ; la voix elle-même n'a pas été essayée à la manette
- [x] À deux : poignée de main, tape dans la main, accolade
- [x] Compteurs lisibles depuis le siège : minibus, pickup, camion
- [x] Nouvelles lumières et teints de peau ; plein jour recalé pour ne plus brûler les blancs
- [x] Clé rangée à bord reconnue, convoi stable au redémarrage, objet proposé avant la personne

### Commencé, pas dans cette version

- [~] Vente de la récolte et outils des lots 1 et 2 : dans le code du projet, `recolte-rythme`, `farm-equilibre` et `butin` à rejouer
- [~] Tête par la fenêtre : bonne dans le fourgon, reste cinq véhicules
- [~] Magasins : achat et vente marchent ; restent les salles, le comptoir à deux, un seul exemplaire des légendaires
- [~] « Ramener l'épave » : écrite et corrigée ; reste le film à deux joueurs et l'antenne CB montée sur l'épave
- [~] Protection de la sauvegarde contre une référence cassée : écrite ; restent ses derniers essais et la fusion
- [~] Cabine de nuit en « Légère » : 28 dessins de moins, images à vérifier ; ombres de lune redessinées moins souvent, film à juger
- [~] Murs de soutènement : deux couleurs à calmer ; plafonnier des véhicules ; objets lourds au diable ; dépôts sur place ; bandeaux à côté du téléphone

## Version de 10 h 52 le 29/12

- [x] Danse à deux depuis la roue : deux danses tirées au hasard, en boucle, à la souris, au doigt et à la manette
- [x] Quête « La route effacée » : retrouver l'endroit d'un croquis tenu en main
- [x] Cabines : plafonds éclairés la nuit, joints de portes, rideaux en tissu, cadrans nets en « Légère »
- [x] Béton des ponts lissé ; murs et vitrines montrés plus tôt ; tuile de sol qui alternait à 15 h 30
- [ ] Compteurs du minibus cachés par un disque de chrome ; vitesses masquées par le moyeu du volant

## Inventaire, version de 10 h 06 le 29/12

- [x] Quatre poches, sac à dos à trouver ou à fabriquer, boîte à gants, coffre
- [x] Meubles ouverts à soi, aux amis, à tous ou au groupe ; prêts qui reviennent seuls ; « Tout ranger » ; piles
- [x] Copie de la partie avant chaque migration ; retour à la version précédente sans perte
- [ ] Environ 1 à 2 ms de plus par image, processeur ralenti : cause à chercher
- [ ] Dépôts sur la carte (décision en attente)

## Nuit du 27 au 28 décembre : version du continent de 4 h 00
En service (168 essais sur 168, sauvegarde réelle convertie sur une copie, jouée au départ, au garage, à 50 et 204 km).
- [x] Origine flottante : image nette loin du départ (vue de 5 à 1 104 km). Reste à voir : changement de repère au volant, garage à 12 km, sons au loin
- [x] Physique par groupes locaux : conduite juste jusqu'à 204 km avec caravane
- [x] Personnages réalistes, vestiaire, mains au volant, nage ; anciens comptes convertis. Reste : tenues au hasard cohérentes, gestes non vus en jeu, vraie boisson et vrai lit
- [x] Cinq véhicules et huit remorques, tous attelables ; boîtes et radiateurs adaptés
- [x] Changement de moteur à la main, pont élévateur dans les autres garages, descente du pont et du bac sans rester collé
- [x] Six garages différents, jardins, clochers, ruines. Reste : port, plage, oasis et col en boîtes simples
- [x] Qualité automatique : baisse d'abord la finesse, le niveau en dernier recours. Reste : 0,7 à 1,5 s de blocage si le niveau change
- [x] Il ne pleut plus dans les bâtiments. Reste à voir : auvents des pompes et galeries de motel
- [x] Quinze paysages en images (docs/captures/continent/planche-15-paysages.jpg)
- [x] Catalogue : 274 objets. Reste : vraies textures en jeu (pierre trop lisse), pose du lot « villages »
- [ ] Confettis blancs dans les rétroviseurs près des bourgs ; buissons vert vif au loin
- [x] Nouvelles espèces d'arbres (docs/ESPECES.md)
- [ ] À-coups : calcul de canton (123 ms) et pelouse (279 ms) après un long déplacement ; blocages isolés de 0,6 à 2 s non expliqués
- [ ] Chargement sous 8 s (10 à 14 s mesurés) ; envoi des entités par secteurs ; effets de docs/OBJECTIFS-EFFETS.md par lots
- [x] Épaves du continent fouillables (aucune ne l'était) ; un diesel complet coûte 352 crédits et 37 matériaux, une tournée de la cour de départ suffit en matériaux
- [x] Aucun revenu en crédits répétable : boucle d'activités générées à créer (docs/BOUCLE.md), sans personnage non joueur
- [x] Vestiaire, dépôt, établi et carte à viser dans les garages du continent ; boîte de vitesses échangeable
- [ ] Un châssis par véhicule (camion bridé à 340 N·m) ; portes qui s'ouvrent ; goutte, serre, sauna et chambre visitables ; bennes creuses ; garage surexposé la nuit

### Version de 4 h 41 (en service le 28/12 vers 5 h)
- [x] Saccades : cantons calculés dans le Worker, pelouse étalée ; pire image 24 à 30 ms en jeu après un saut à 14 km, en roulant et de retour au départ
- [x] Collisions, 15 sols d'aires variés (docs/captures/habillage/planche-15-aires-sols.jpg), scènes de village posées (à revoir en image)
- [x] Orage partagé, klaxon des autres joueurs, essuie-glaces, clignotants, vrais moteurs de camion et d'électrique (aucun son jugé à l'oreille)
- [x] Objets rangés visibles dans les meubles ouverts ; il ne pleut plus sous les auvents (à revoir en image)
- [ ] Chargement 10,6 à 12,6 s (12,8 à 14,3 avant) ; reste : effets graphiques 2,6 s, zone de départ 0,7 s, images des personnages
- [x] Missions : côté serveur fait et essayé, pas encore visibles ; départ à 150 crédits seulement quand elles se jouent
- [ ] Flaques blanches de loin au quai ; intérieurs de café, épicerie, poste et chapelle

### Candidate de 5 h 27 (construite et essayée, pas en service)
- [x] Chargement bloqué à « 20 sur 43 » : le budget d'envoi ne repartait pas à zéro avant le lancement ; corrigé, refus automatique avant livraison
- [x] Départ calculé dans un Worker : chargement mesuré à 10,8 s puis 9,8 s (objectif : moins de 8 s)
- [x] 60 images/s au garage, à 50 km et au quai ; pire image 28 ms ; aucune erreur
- [x] Une mission jouée jusqu'à la paie dans le navigateur : condition pour mettre en service

### En cours après 5 h 27
- [x] GPS aux carrefours, en simulation : 9,3 km, 10 virages, annonces à 2 m près, nouveau tracé en 6 s
- [x] Dégagement au chargement : véhicules et objets pris dans un nouveau mur replacés (10 essais sur 10)
- [x] Routes de bord de mer (docs/captures/continent/planche-corniches.jpg) : accord donné sous conditions ; 535 cantons touchés, 200 comparés, 239 bâtiments ôtés sur 7 723 ; une image à 70 ms à remesurer ; client et serveur à sortir ensemble (PROTOCOL 3)
- [ ] Effets A et B (vitres, échappement, poussière, pare-brise) codés et mesurés ; vitre baissée, traces de freinage et embruns à voir en image
- [ ] Effets C (rafales, neige, lune, voie lactée, arc-en-ciel) codés, ni vus ni mesurés
- [x] Fenêtres visibles avant les murs après une longue téléportation
- [x] Téléphone : pédales déplacées par le frein à main et refus invisibles, corrigés en copie ; conduite au doigt jusqu'au garage pas encore réussie
- [x] Mémoire du PC saturée à 5 h 59 et 6 h 23 : 3,7 Go d'essais effacés, parties d'essai désormais sur le disque

### Version de 6 h 34 (en service le 28/12 vers 7 h)
- [x] Annonces : première livraison prise, livrée et payée dans le navigateur (docs/captures/missions/premiere-livraison.jpg), par un conducteur automatique avec raccourcis ; départ à 150 crédits pour les nouveaux joueurs
- [x] Vitres, échappement, poussière, pare-brise, neige, arc-en-ciel ; un châssis par véhicule ; bennes creuses et pièces visitables ; boîte de vitesses démontable
- [x] 30 fichiers d'essais verts (trois rejoués sur le code figé : 36 sur 36) ; vraie sauvegarde ouverte sur une copie
- [ ] Charge lourde, remorque, réparation, photo et convoi : à jouer jusqu'à la paie dans le navigateur
- [ ] Nuit non vérifiée sur cette version ; ciel de nuit à refaire ; soleil bas trop brûlé sur la route
- [ ] 195 corrections et un recalage en 97 s pendant la livraison : cause à trouver

### Première heure de jeu : constats du 28/12 au matin
Un seul passage joué par un script, environ 9 minutes : crédits à 0:46, épave à 1:30, objet posé à 2:30, réparation à 3:45, batterie à 8:51.
- [x] Batteries enterrées, joueur collé sur le pont, fantôme rouge, atelier ouvert depuis le volant (F)
- [x] Téléphone : conduite au doigt jusqu'au garage, descente, fouille et pose ; réparation au doigt non vérifiée ; aucun vrai téléphone essayé
- [ ] Premier passage au pont plus simple ; soute de départ et rappel de réatteler ; but propre à chaque nouveau joueur ; épaves près du garage ; dépannage qui sort de la casse
- [x] Traces des autres joueurs : convois garés, appel CB à proximité, mots tout faits
- [ ] Première heure entière rejouée à 150 crédits ; blocage intermittent après la descente, cause inconnue

### Version de 8 h 06 (en service le 28/12 vers 8 h 45)
- [x] Routes de bord de mer (733 cantons), PROTOCOL 3 : page à recharger ; écran « Une nouvelle version est arrivée »
- [x] Pont élévateur plus tolérant (50 cm), recentrage, conseil de laisser la remorque dans le cadre peint
- [x] Bords de piste, forêt plus claire, objets aux faces retournées réparés
- [x] 344 essais sur 344, tests figés avec la version ; comparée à celle de 6 h 34 au bourg de 50 km : même fluidité (deux passages chacune, pire image 32 et 33 ms)
- [ ] Garage de nuit encore trop blanc depuis le volant ; cour de départ noire ; images figées à l'approche du garage de départ (0,15 à 2,3 s sur machine chargée)
- [x] Intérieurs de café, poste, épicerie et chapelle trop vides

### Dans le projet, pas encore en service (28/12, 9 h)
- [x] Objets portés à deux mains, pédales (vues à l'arrêt), boutons du pont, hamac ; chargement 6,9 à 8,8 s sur quatre mesures
- [x] Ciel de nuit, lune, neige au sol, buée, ombres des recoins (0,6 ms au plus en 720p), couleurs par région, frein moteur et place du chargement ; 174 effets présents sur 329
- [ ] Fluidité en 1080p « haut » : jamais mesurée ; le bourg de 50 km prend 13 à 15 ms de carte graphique en 720p. Priorité, avant tout nouvel effet
- [ ] Monter et descendre du véhicule animé ; essai à quatre joueurs puis huit personnages
- [ ] Priorité basse : sol blanc dans Firefox en « Détaillée » quand `privacy.resistFingerprinting` est activé (réglage caché, éteint par défaut) ; le nuanceur du sol dépasse le nombre de varyings annoncé

### Réseau et conduite (28/12, 23 h 54)
- [x] Serveur en retard : la voiture n'est plus tirée en arrière (0 recul au banc de 80 à 500 ms, seule ou avec caravane) ; remorque qui rebondissait par gros délai
- [ ] Après un choc contre une voiture garée, serveur lent et 200 ms de délai : 57 images de recul au banc, 16 cm au plus (130 avant la correction)
- [x] Sol des tuiles neuves monté par morceaux, corps vidés puis resservis (29/12, livré à 8 h 27) : à 24 joueurs, 0,5 % des pas au-dessus de 11 à 14 ms au lieu de 26 à 49 ; aucun corps oublié de 550 à 700 m d'écart, à deux et à quatre joueurs
- [x] Défaut déjà en ligne, corrigé du même coup : une tuile annoncée en service un pas avant que ses derniers volumes ne se voient
- [ ] Un pas isolé de 29 à 61 ms, à chaque passage du serveur vers 131 600 volumes (24 joueurs dispersés) ; soupçon : une table du moteur qui s'agrandit, non prouvé (131 072 = 2^17). Accepté ; à essayer plus tard : réserver la table à la bonne taille au démarrage
- [ ] Remplacement forcé d'une tuile déjà en place : 7 boîtes d'habillage perdues sur 3 tuiles sur 56 (mémoires de `MondeHabille`) ; le serveur ne le fait jamais
- [ ] Convoi d'une ancienne sauvegarde : reste en l'air environ 2 s avant d'être dégagé
- [x] Image figée de 0,2 à 0,9 s au volant : vue dans Chromium, 10 gels sur 10 rattrapés sans recalage, écart d'un mètre au plus
- [x] À pied, un client modifié qui envoie deux fois plus de commandes ne marche plus deux fois plus vite

### Livré le 29/12 à 8 h 27 et 8 h 53
- [x] Ponts en béton : trottoirs, rambardes, piliers ; véhicule gêné rangé tout près, le GPS y mène
- [x] Véhicule refait en roulant : l'ancien reste affiché tant que le nouveau n'est pas complet (cabine qui disparaissait)
- [x] Glaces de côté visibles du siège sur les six véhicules ; objets posés solides, à pied et à bord
- [x] Meuble plein remis à sa place : il garde son contenu ; cheveux et menus de téléphone corrigés
- [x] Vol libre : seulement avec VOL=1, et la page demande au serveur
- [x] Cabine de nuit : la lenteur annoncée venait de la mesure ; à conditions égales, 43,5 contre 43,4 ms
- [ ] Cabine de nuit en « Légère » : environ 60 dessins de moins par image (panneaux, eau, sol lointain, habillage)

### Version de 9 h 06, le 29/12
- [x] Rochers solides : on bute et on glisse à pied, 50 cm se franchissent au pas ; reste à filmer un véhicule contre un très gros rocher
- [x] Convoi dont la place est prise au retour : garé au plus près, chacun retrouve son siège, même le passager revenu en premier
- [x] Page périmée : rechargement seul après un compte à rebours, message en cours gardé, jamais en boucle
- [x] Nez refaits, panneaux GARAGE lisibles la nuit, joint noir des ponts, compteur qui ne tourne plus à l'arrêt

### Prêts ou presque, pas en ligne
- [ ] Inventaire sur soi et à bord : suites en cours, puis pose (deux migrations)
- [ ] Danse à deux (deux danses tirées au hasard, gratuite), puis poignée de main, tape dans la main, accolade
- [ ] Demande du 29/12 : tête articulée au volant (yeux, cou, épaules, buste) et vraie sortie de la tête par la vitre baissée, visible des autres
- [ ] Quête « La route effacée », puis « Ramener l'épave »
- [ ] Lumières : image acceptée ; 10 % trop cher en campagne en « Légère », limite 3 %
- [ ] Magasins de vêtements et de pièces ; ensuite seulement, ACQUIS=1
- [ ] Teints de peau, modèles de véhicules refaits, pièces des bâtiments affichées avec leurs murs, arbres
