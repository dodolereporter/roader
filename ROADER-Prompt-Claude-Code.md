# ROADER — Prompt maître pour Claude Code

*Your vehicle. Your journey. Your world.*

Développe ROADER, un jeu de voyage automobile multijoueur en 3D, persistant, entièrement en vue subjective, jouable directement dans le navigateur sur PC et téléphone. Travaille comme responsable du game design, de la direction artistique et du développement. Tu peux modifier le dépôt pour livrer le jeu. Lis les instructions locales, lance les scripts existants et conserve les travaux utiles. Si le dépôt est vide, initialise un projet exécutable. Écris l’interface et la documentation en français.

Lis le document entier avant de commencer. Les sections 1 à 9 décrivent l’expérience cible. Les nombres proposés servent au réglage initial, sauf le minimum de cinq remorques à accepter. Les sections 10 et 11 te donnent l’architecture et l’ordre de réalisation. Commence à coder dès que tu as repéré les contraintes du dépôt. Garde des étapes jouables et testées. Si le temps d’une session est limité, livre d’abord la plus petite boucle complète décrite en section 11 et note précisément comment poursuivre. Un menu fictif, une vidéo ou une scène avec une voiture immobile ne valident aucune étape.

## 1. La promesse à tenir

Je veux pouvoir envoyer un lien à trois amis un vendredi soir, ouvrir le jeu sur mon téléphone et reprendre le volant exactement sur le parking où je me suis arrêté dimanche dernier. L’un arrive avec une petite sportive cabossée. Un autre a fabriqué un poids lourd qui transporte une serre. Le troisième a accroché cinq remorques dépareillées à sa citadine. Deux heures plus tard, on a franchi un massif, remis en service un bac et laissé une de nos remorques sur l’autre rive pour les prochains voyageurs.

La question que le jeu doit me donner envie de poser est « Qu’est-ce qu’on emmène, et jusqu’où est-ce qu’on peut aller avec ça ? ». Le plaisir tient autant à préparer le départ, bifurquer, bricoler et s’arrêter qu’à conduire. Je peux aussi passer une soirée entière à rouler sous la pluie sans accepter de mission. Aucune course imposée, aucun classement de vitesse, aucune fin de partie liée au temps.

Le monde ne contient aucun PNJ. Chaque véhicule en circulation est piloté par une vraie personne. Aucun faux ami, trafic simulé, marchand, donneur de quête fictif, bot de remplissage ou message inventé pour faire croire à une présence humaine. La météo, les machines, les feux et les installations peuvent fonctionner automatiquement. Une voiture abandonnée est un objet inerte. Le jeu reste intéressant quand je suis seul sur le serveur.

### La signature de ROADER

Un lieu où les joueurs aiment se retrouver peut repartir sur la route. Le soir, six remorques forment une petite place de village sur une digue. Une ouverture latérale devient un comptoir, deux auvents se rejoignent et une guirlande relie les mâts. Un joueur accroche une carte de ses dernières découvertes. À l’aube, quelqu’un replie la cuisine, un autre emporte l’atelier vers le nord et le dernier s’en va avec la piste de danse. Une semaine plus tard, le groupe peut reconstruire la même place dans la neige avec les mêmes meubles et les souvenirs accumulés en chemin.

Appelle ce système **les haltes itinérantes**. Il doit fonctionner à partir des remorques que l’on transporte réellement. Enregistrer un plan des positions relatives, des distances à laisser pour les portes et des branchements. À la prochaine étape, des repères discrets au sol guident les marcheurs et les conducteurs pour retrouver la disposition. Un emplacement manquant reste libre, un nouvel ami peut y proposer son module. Prévoir des emplacements de toutes tailles et un montage à deux avec une seule caravane et un auvent.

Chaque joueur peut ouvrir son module aux visiteurs, l’annoncer pour une durée donnée et décider de repartir. Débrancher proprement les connexions communes sans couper la batterie privée des voisins. Si l’hôte se déconnecte, les autres gardent l’usage de leurs biens. Un visiteur arrivé trop tard voit où et quand aura lieu la prochaine halte seulement si le groupe l’a publié. Un atlas personnel garde un croquis de chaque configuration et une photo prise depuis le sol.

### Ce qui fait revenir

- **Sur la route**, donner au conducteur une décision à prendre à partir du paysage. Un chemin blanc descend vers une enseigne lumineuse. Le détour prend trois minutes et le joueur peut l’ignorer.
- **À l’arrêt**, proposer des choses que l’on peut prendre, ouvrir, déplacer, transformer ou partager. Les plus beaux moments doivent pouvoir se produire sans texte de mission.
- **Au retour**, montrer dans le véhicule une trace concrète de ce qui a changé. Un vieux siège a remplacé la caisse en plastique, une fenêtre donne sur le lac et le camion du voisin peut enfin franchir le bac.
- **Au fil des semaines**, faire progresser le joueur par ses connaissances, ses plans, ses outils, ses relations et ses objets. Une petite voiture reste utile après deux cents heures. Toute pièce intéressante doit offrir une possibilité ou une esthétique identifiable.

## 2. La première soirée, scène par scène

Imagine cette partie et rends chaque interaction possible avec les systèmes ordinaires du jeu. Utilise une graine de démonstration reproductible pour la tester. Dans le monde normal, les lieux, l’heure et les trajets varient.

- **Les trente premières secondes.** Je suis assis au volant, garé dans une aire sûre. Une goutte descend sur le pare-brise et je vois ma caravane dans le rétroviseur. La radio capte trois impulsions en provenance de l’autre rive. Le joueur peut aussitôt démarrer, ouvrir la carte ou inviter quelqu’un. Une pression sur l’accélérateur efface les aides superflues. Il n’y a ni tutoriel obligatoire ni écran de création de compte à franchir.
- **Le premier détour.** Dans le village des Rives, le panneau mécanique du bac affiche « Hors tension ». Au garage, une carte murale montre un poste électrique et deux chemins pour y accéder. Une fissure sur le schéma laisse deviner un ancien tunnel de service. Examiner le panneau inscrit un objectif facultatif dans le carnet. Un joueur qui a découvert le poste en premier peut aussi commencer par là.
- **La décision.** La route principale permet de transporter une lourde batterie sur un plateau. La piste du belvédère, plus courte, traverse un portique bas. Une petite voiture peut y récupérer deux éléments de batterie séparément. Une équipe peut détacher sa caravane, la convertir en atelier et assembler les éléments sur place. Les solutions utilisent les dimensions, le fret et les outils réels des véhicules. Aucun verrou du type « posséder le camion de niveau 4 ».
- **La rencontre.** Un autre voyageur a déjà apporté un élément. Sa contribution apparaît sur le tableau de l’installation, même s’il est déconnecté. Il reste à trouver le second. Le joueur peut lancer un appel limité à la vallée, indiquer un point de rendez-vous, partir seul ou continuer sa route. Si deux équipes terminent simultanément, chaque pièce effectivement acceptée donne droit à une contribution. Les pièces excédentaires restent dans les mains des voyageurs.
- **La conséquence.** Les fenêtres de la gare maritime s’allument une à une. Le câble se tend, le bac revient et un itinéraire jusqu’alors très long devient court. La carte recalcule les trajets. Le premier passage révèle, sous le ponton opposé, une plaque portant les coordonnées d’une carrosserie rare. Le joueur gagne aussi un motif de peinture inspiré de la carte bathymétrique du lac.
- **Le lendemain.** Le bac fonctionne toujours. Si le joueur arrive après sa remise en service, il découvre une activité différente, par exemple cartographier les hauts-fonds pour ouvrir un deuxième embarcadère. Ne casse jamais artificiellement une installation toutes les dix minutes pour recycler une quête.

## 3. Faire du véhicule le personnage du joueur

Construis un **atelier modulaire libre**. Les catégories servent à proposer des plans de départ. Elles ne limitent jamais les transformations futures. Je peux partir d’un véhicule prêt à rouler ou d’un longeron nu. Une miniature urbaine, une sportive de piste, une camionnette, un camion à plusieurs essieux, un camping-car, une dépanneuse et une caravane tractée doivent découler du même modèle de construction.

### De la première roue au convoi

1. Choisir la longueur et la largeur du châssis dans des plages compatibles avec les pièces, placer les essieux, régler empattement, voies, hauteur et suspension. Ajouter transmission, direction, moteur, réservoir ou batterie, freins et poste de conduite. Proposer un assemblage automatique des éléments manquants.
2. Composer la silhouette avec des cabines, capots, ailes, portes, vitres, cellules, plateaux, coffres et galeries. Les panneaux ajustables utilisent des bords et des angles adaptés pour éviter les trous. Pouvoir raccourcir un fourgon, construire un toit relevable, décentrer une cabine ou transformer une caisse en espace habitable.
3. Placer librement les détails sur les surfaces compatibles. Prévoir aimantation désactivable, manipulation sur trois axes, symétrie, duplication, groupes, historique annuler/rétablir, schémas cotés et éclatés sur tablette. Montrer les conflits physiques et expliquer comment les résoudre. Accepter les constructions insolites dès qu’elles peuvent fonctionner.
4. Chaque remorque est un objet persistant avec ses roues, son chargement, sa décoration, son propriétaire et ses attelages. Autoriser au moins cinq remorques en chaîne. Accepter des adaptateurs et des freins auxiliaires. Vérifier les boucles d’attelage, les limites d’angle, la stabilité et les collisions. Dételer, caler, prêter puis réatteler sans dupliquer la cargaison.
5. Simuler les conséquences lisibles des choix. Avec cinq remorques, la petite voiture peine en montée, freine moins vite et coupe l’intérieur du virage. Elle peut avancer sur le plat si elle a assez de motricité. Montrer dans le garage masse par essieu, rayon de braquage, longueur totale, garde au sol, centre de gravité et silhouette de passage sous un pont. Ajouter une aire d’essai gratuite avec pente et marche arrière guidée.

### Sculpter l’extérieur avec autant de liberté que l’intérieur

Accorde la même importance à la carrosserie et à l’aménagement intérieur, sur le véhicule tracteur et sur **chacune des remorques**. Un ami doit pouvoir me reconnaître à la découpe de mon toit sur une crête, à mes feux dans la brume ou au bruit du petit moulin que j’ai vissé sur ma galerie. Pour vérifier ce principe, fais construire trois véhicules à partir de la même base. Même sans peinture, avec les noms masqués et à cinquante mètres de distance, leurs silhouettes doivent être distinctes.

#### Travailler à la main dans le garage

Je descends, je vise l’aile avant et je tire sur son bord pour l’élargir. Une ligne au sol montre où passera la roue braquée à fond. J’active la symétrie pour reporter la forme de l’autre côté, puis la désactive pour ne mettre un marchepied qu’à droite. Je peux déplacer la lampe d’atelier pour suivre un reflet sur la jonction des panneaux. Pour travailler sur le toit, je monte sur une passerelle réglable ou j’abaisse le pont dans la fosse. Je reste à la première personne.

Propose un geste simple pour remplacer une pièce complète et un mode détaillé pour la dessiner. Sur téléphone, sélectionner la pièce du doigt, isoler un axe sur la poignée, glisser pour régler et affiner avec des boutons de précision. Une règle affiche les dimensions réelles. Prévoir pipette, copier-coller entre véhicules, répétition à intervalles réguliers, alignement, aimantation facultative, regroupement et historique. Pouvoir reculer de quelques pas pour examiner une modification avant de la valider. Libérer les pièces déposées vers le garage, sans effacer leur finition.

| Zone | Transformations possibles | Conséquence visible ou utile |
|---|---|---|
| Face avant | Dessiner la calandre, choisir les mailles, régler le nez, associer optiques rondes ou escamotables, capot nervuré, pare-chocs, treuil et crochets | Les phares se lèvent réellement. Un cache articulé donne accès au treuil. Les coins du capot sont visibles depuis le siège |
| Flancs | Façonner ailes élargies, bas de caisse, baguettes, marchepieds et portes coulissantes ou papillon. Percer hublots, vitrages en angle, trappes et comptoirs | Le côté d’ouverture et les débattements changent ce que l’on peut déployer contre un mur ou dans une halte |
| Roues et assiette | Choisir le diamètre de jante, le nombre et le profil des branches, le déport, les flancs peints, le dessin des pneus, la voie et la hauteur des suspensions | Prévisualiser le braquage, la compression, le dégagement sous les ailes, la garde au sol et l’adhérence selon la gomme |
| Toiture | Régler la courbure et la hauteur, ajouter toit panoramique, capucine, toit relevable en toile, panier, panneaux solaires, fanions ou coffre profilé | Une capucine crée du volume utilisable à l’intérieur. Une galerie chargée augmente le gabarit et relève le centre de gravité |
| Arrière | Composer hayon, doubles portes, becquet, diffuseur, échelle, porte-vélos pivotant, roue de secours, rampe et feux intégrés | Le porte-vélos doit pivoter avant l’ouverture des portes. Vérifier la distance au timon pendant les virages |
| Remorques | Façonner une coque goutte d’eau, une cellule à pans coupés ou un plateau surbaissé. Ajouter jupes de roues, vitrines, enseignes, garde-boue, terrasses et auvents | Chaque module possède son identité, ses ouvrants, ses rangements accessibles depuis dehors et sa configuration de bivouac |

Pour les formes libres, permettre de dessiner plusieurs profils transversaux le long du châssis. Déplacer les points de contrôle, ajuster les arrondis, l’inclinaison des montants et la courbe du toit. Relier les profils pour créer des panneaux continus avec une épaisseur, des bords finis et des joints. Sauvegarder les paramètres de forme et les ancrages pour que les autres clients reconstruisent le même résultat. Proposer des poignées simples sur une forme de départ pour les joueurs qui veulent improviser sans apprendre la modélisation 3D.

#### Ce que je modifie dehors change ce que je vois dedans

Une baie vitrée est une seule ouverture dans la paroi. Si je la déplace depuis l’extérieur, la lumière, l’encadrement intérieur, le store et le reflet dans la vitre suivent. Si elle traverse un placard, montrer la zone de conflit depuis les deux côtés. Proposer de déplacer le meuble, de réduire la baie ou de revenir au plan précédent. Rendre l’ajustement réversible en une action. Un lanterneau laisse voir la pluie depuis le lit. Une trappe extérieure peut donner sur le tiroir de la cuisine, avec un seul inventaire et les mêmes droits d’accès.

Faire une distinction entre un ornement léger et un équipement qui transporte réellement du poids. Une moustache en mousse sur la calandre se plie au vent et ne peut pas pousser un joueur. Un coffre de toit chargé compte dans la masse et la hauteur du convoi. Si un pont devient trop bas, le GPS propose un détour, un lieu pour décharger ou une configuration repliée. Faire un essai d’ouverture des portes, de braquage, de débattement des suspensions et d’articulation du timon dans le garage. Indiquer exactement quelle pièce gêne et dans quelle position.

#### Créer une livrée qui traverse tout le convoi

Utiliser des calques de peinture, des formes vectorielles, du texte, des motifs répétables, des pochoirs et un pinceau utilisable au doigt. Pouvoir reprendre la teinte d’un objet trouvé, peindre une jante branche par branche, brosser une bande autour d’un hublot et masquer les joints. Séparer couleur, grain, métal, rugosité et vernis. Proposer peinture nacrée, émail ancien, aluminium brossé, bois teinté, vinyle satiné et film réfléchissant sous les phares. Afficher la finition sous le soleil, sous les néons de l’atelier et sous la pluie.

Dans la cour, garer les éléments en ligne et tendre un trait de peinture virtuel du capot à la cinquième remorque. Un paysage de sommets peut ainsi courir sur trente mètres et se terminer par un soleil sur la dernière porte. Projeter le dessin sur les faces sélectionnées et le découper aux joints. Quand le convoi tourne, le panorama se décompose. Lorsqu’il revient en ligne, il se reconstitue. Si je prête la troisième remorque, son morceau de montagne reste avec elle. Pour changer l’ordre du convoi, proposer une nouvelle répartition avec aperçu, en conservant la version originale. Une variante permet de partager seulement une palette, un écusson ou un liseré avec les amis du groupe.

Les feux de position, l’éclairage du marchepied, les lettres d’une enseigne et les guirlandes peuvent former une signature nocturne. Garder les freins et les clignotants lisibles. Limiter l’éblouissement chez les autres et proposer une option sans clignotement décoratif. En stationnement, alimenter les éléments de bivouac avec la batterie auxiliaire. Au départ, replier les enseignes mobiles et passer à l’éclairage de route.

#### Chiner, bricoler et garder les traces du voyage

À la casse, je trouve une porte vert d’eau, un ancien phare de recherche et le panneau « Chambres libres » d’un motel. Je peux conserver la peinture de la porte, adapter ses charnières à ma caravane, réorienter le phare pour éclairer la table de camping et installer l’enseigne sur un bras repliable. Un ami peut me fabriquer une patte de fixation, me la vendre ou me montrer son plan. Les pièces communes restent faciles à fabriquer. Les pièces rares racontent un lieu et donnent envie de faire un détour.

Permettre de garder la poussière d’un voyage, une aile dépareillée, une réparation apparente, des plaques de cols ou des autocollants de haltes. Conserver séparément le dessin du propriétaire, la saleté lavable et les petites bosses. Un lavage ne supprime jamais une patine peinte à la main. Les collisions entre joueurs ne peuvent laisser aucune marque durable sur la création d’autrui.

#### Construire à plusieurs et partager le résultat

Dans le même atelier, un ami ajuste le toit pendant que je trace les flancs et qu’un troisième installe le lit. Réserver seulement la pièce manipulée et vérifier les dépendances avant validation. Si un changement de volume rend le lit incompatible, présenter la proposition au propriétaire avec les objets touchés. Conserver l’état valide jusqu’à son accord. Sauvegarder des variantes nommées, partager un plan par lien avec attribution et liste des pièces nécessaires. Un aperçu emprunté ne transfère aucun bien. Permettre de masquer et signaler les créations publiques et d’afficher une version neutre des décorations des inconnus.

Trois essais artistiques à partir du même petit utilitaire permettent de vérifier la liberté de création.

- **Le Pollen** a un museau court, des ailes rondes, des jantes crème et un toit relevable en toile jaune. Son coffre arrière se déploie en cuisine. Un moulin à vent fixé au rétroviseur tourne dès qu’il repart.
- **La Raie** est une sportive basse à carrosserie large, phares escamotables, capot plongeant et bande nacrée asymétrique. Elle tracte une minuscule caravane profilée dont les feux prolongent le dessin de la poupe.
- **Le Dernier Étage** a une cabine avancée, une capucine vitrée et une terrasse escamotable. Une échelle mène à une couchette sous les étoiles. Cinq remorques portent un panorama continu que l’on découvre entièrement depuis le quai du bac.

### Une remorque peut devenir un lieu

À l’arrêt, sur une aire autorisée, une remorque se déplie et prend une fonction. Un plateau déploie une rampe de chargement, un fourgon ouvre un atelier, une caravane devient un point de rencontre éclairé, un mât radio étend la portée des appels locaux. Conserver l’identité de l’objet et son inventaire au changement de forme. Montrer les vérins, les pieds et les auvents en mouvement. Un ami peut venir réparer son véhicule pendant que je suis à plusieurs kilomètres.

Permettre de régler l’accès pour moi seul, les amis, le convoi ou tout le monde. Utiliser un service ne donne aucun droit de repartir avec la remorque. Empêcher de bloquer une route, limiter les installations par zone et ranger au dépôt les objets laissés très longtemps sans visite. Prévenir le propriétaire et préserver tout le contenu. Un service collaboratif important doit posséder une solution de secours accessible en solo.

## 4. Habiter le monde à la première personne

**La caméra reste à hauteur des yeux**, au volant, à pied, sur un siège passager, dans l’atelier, pendant la décoration et après une collision. Aucune commande ne bascule en vue extérieure, même en marche arrière, en mode photo, lors des réparations ou dans le garage. Pour admirer la carrosserie, descendre et marcher autour. Pour voir sa tenue, utiliser le miroir du vestiaire, son reflet dans une vitrine ou une photo prise par un ami. Les plans techniques sont consultables sur une tablette tenue en main.

### De la cabine à la rue

- Faire vivre la cabine. Les mains accompagnent le volant, les aiguilles réagissent, la clé tourne, la vitre s’abaisse, la buée s’efface sous la ventilation. Le rétroviseur central et les latéraux sont utilisables pour manœuvrer. Réduire leur résolution et leur fréquence sur mobile, conserver le miroir utile pendant une manœuvre. Régler hauteur du siège, champ de vision, sensibilité et stabilisation de l’horizon.
- À l’arrêt, regarder la poignée ou appuyer sur la touche de sortie. Ouvrir la portière, poser le pied au sol, récupérer le contrôle sans écran de chargement. Si un mur bloque la porte, proposer la sortie opposée. Dans un camping-car, quitter le siège et se retourner pour entrer directement dans la cellule lorsqu’un passage existe.
- Marcher, courir, sauter, s’accroupir, se faufiler sous un auvent, monter des marches, prendre une caisse à deux mains, la poser ou la passer à un ami. Visiter ensemble garages, magasins en libre-service, phares, épaves, maisons aménageables et belvédères. Prévoir des secrets uniquement visibles à pied, comme une plaque sous un pont ou une trappe dans la réserve du garage.
- Autoriser plusieurs passagers humains. Permettre de choisir son siège, passer le volant à l’arrêt avec accord, lire la carte, indiquer un embranchement au conducteur et régler la radio. Dans une grande cellule, un passager peut marcher pendant le trajet. Commencer par les déplacements à l’arrêt et les places assises en mouvement, puis valider la marche en mouvement sur les pentes et aux changements de secteur.
- Sur PC, prévoir à pied la souris, ZQSD ou WASD, E pour interagir, espace pour sauter, touche de course et d’accroupissement, molette pour orienter un objet tenu. Sur téléphone, joystick gauche, regard à droite, bouton contextuel sous le pouce, appui long pour saisir et rotation à deux doigts. Séparer « entrer », « prendre » et « dételer » par la cible regardée et indiquer l’action avant de l’exécuter.

### Construire une maison dans huit mètres carrés

Le premier fourgon se visite vide. On voit la tôle nervurée, les passages de roues et la lumière qui entre par les portes arrière. Je mesure la largeur entre les roues, je découpe visuellement un plan de travail à la bonne longueur et je choisis où dormir. Le lendemain, en ouvrant la porte, je retrouve jusqu’à la tasse posée près de l’évier.

1. **Volumes.** Poser isolant, plancher, tasseaux, cloisons, fenêtres, lanterneaux, rideaux, moustiquaires et rails de plafond. Choisir les revêtements par surface, le sens des lames, les joints, poignées et finitions. Prévoir bois clair, noyer, liège, tôle, faïence, velours, tissus à motifs et vinyle rétro. L’extérieur doit correspondre aux ouvertures réellement pratiquées.
2. **Mobilier sur mesure.** Assembler caissons, portes, tiroirs et étagères. Étirer les dimensions compatibles, épouser un passage de roue, suspendre une tablette ou construire un lit en hauteur avec échelle. Visualiser les débattements des portes et l’espace pour circuler. Une banquette se déplie en lit, une table coulisse sous le meuble, une douche devient un placard étanche. Faire fonctionner chaque transformation à plusieurs.
3. **Placement en FPS.** Attraper un meuble par une poignée, afficher sa silhouette translucide à l’endroit visé, ajuster la distance, pivoter sur trois axes, aligner au mur ou déplacer au centimètre. Proposer niveau à bulle, mètre, duplication et annulation. Autoriser les objets posés sur d’autres objets. Empêcher de sceller la dernière issue ou d’enfermer un ami. Pouvoir réaliser tout l’aménagement sans souris.
4. **Lumière et souvenirs.** Régler séparément couleur, intensité et température des liseuses, guirlandes, rubans sous les meubles et plafonniers. Mémoriser les scènes « nuit », « atelier » et « soirée ». Accrocher des photos prises en jeu, cartes postales, tickets du bac, fanions, plantes qui oscillent et magnets trouvés dans les villes. Entendre le changement d’acoustique en fermant la porte.
5. **Vie à bord.** Brancher panneaux solaires, batterie auxiliaire, prises et éclairage. Remplir un réservoir au camping, ouvrir le robinet, cuisiner et servir à table. Donner des usages ludiques sans imposer de jauge de faim, de sommeil ou de corvée permanente. Un hamac ou un fauteuil est un vrai siège. Dormir à plusieurs ne modifie pas brusquement l’heure du serveur.
6. **Le bazar.** Attacher les objets fragiles, verrouiller les tiroirs ou partir en laissant le petit déjeuner sur la table. Lors d’un freinage, quelques objets libres glissent et une casserole peut traverser l’allée. Un bouton de rangement remet les accessoires égarés à leur dernière place connue. Un objet décoratif ne doit jamais bloquer les commandes.
7. **Coopération.** Inviter un ami à aménager la cuisine pendant que je construis le lit. Distinguer visite, utilisation, modification et retrait d’objets. Réserver temporairement une pièce pendant sa manipulation, synchroniser chaque pose, conserver un historique par auteur et pouvoir restaurer un plan sans créer de doublons. Vendre ou échanger aussi des ensembles de meubles et des remorques entièrement décorées.

### La banquette du kilomètre 17

Fais de la récupération de mobilier en bord de route une aventure complète. Dans la graine de démonstration, une banquette orange en velours est à l’abri sous un auvent, entre un ancien motel et un panneau « Servez-vous ». On l’aperçoit dans les phares en dépassant une épave. Il faut trouver où stationner, descendre et revenir à pied. Le tissu a pâli du côté de la route. Une poignée dépasse sous l’assise.

1. En s’accroupissant, on tire la poignée. La banquette s’ouvre en lit. Sous le sommier, une carte postale montre un belvédère et l’ancienne route du lac. Cet indice mène à une aventure indépendante. On peut le photographier et laisser le meuble au suivant.
2. Mesurer le meuble, visualiser le passage par l’ouverture et décider de démonter les pieds, de basculer le dossier, de sortir une fenêtre amovible ou d’utiliser une galerie. Montrer en surbrillance le point de contact qui empêche le passage. Un ami qui saisit l’autre extrémité peut guider la rotation. En solo, une sangle de manutention ou un diable pliant permet la même opération.
3. Sur un plateau, poser les deux sangles sur des anneaux visibles puis tendre. En cas de freinage, le meuble non fixé se décale ou tombe à proximité d’un endroit récupérable. Prévoir une aide d’arrimage automatique. Aucun meuble ne traverse tout le train routier à la suite d’un retard réseau.
4. À l’atelier, nettoyer le tissu, conserver une couture ancienne ou retapisser chaque coussin. Ajouter des pieds repliables, choisir le côté d’ouverture et visser le meuble aux rails. Sous une fenêtre, vérifier que le dossier se déploie et que le passage reste libre. Le soir, deux amis peuvent s’y asseoir, tirer le rideau et regarder l’orage par la vitre.
5. Le même objet peut plus tard changer de propriétaire. Une petite étiquette sous l’assise conserve sa région d’origine, les restaurations et les kilomètres réellement transportés. Chaque propriétaire choisit de signer ou de rester anonyme. Ne conserve pas de coordonnées privées. L’étiquette évolue pendant le voyage et survit à la revente.

Génère aussi des chaises de cinéma rabattables, des meubles de bateau à fermoirs, des tables de bistrot, des enseignes, des fauteuils de télécabine et des carreaux de cuisine. Répartis-les selon l’activité locale. Un atelier maritime a des placards qui résistent au roulis, une ancienne gare possède des porte-bagages qui s’adaptent au plafond. L’usure raconte où chercher la pièce manquante. Les objets récupérables portent un indice visuel clair, distinct des affaires d’un autre joueur.

### Un intérieur qui tient dans un vrai volume

- Dans une petite voiture, le joueur peut déposer la banquette arrière, construire un couchage en diagonale, suspendre une poche de rangement et faire coulisser un tiroir de cuisine par le coffre. Accepter les petits projets aussi bien que les grandes maisons.
- Dans une caravane étroite, prévoir deux configurations mémorisées. En mode route, la table est verrouillée, le lit relevé et les tasses rangées. Au bivouac, la table devient le support du lit et les lampes s’allument doucement. Chaque transformation suit ses charnières. Si un sac bloque le mouvement, montrer le sac et proposer de le déplacer.
- Dans un camion aménagé, des extensions latérales coulissent à l’arrêt. Tester l’espace à l’extérieur avant tout déploiement. Recalculer le passage, les ombres et l’acoustique. Refuser le départ tant qu’une extension risquerait de heurter un occupant. Proposer une commande de repli qui annonce les obstacles.
- Rendre l’installation électrique compréhensible. Sur la paroi, un petit tableau indique la charge restante et les principaux consommateurs. Débrancher une guirlande libère de la puissance pour une machine. Une panne de la cellule laisse la conduite, les portes et la sortie disponibles.
- Dans les réglages, proposer une manipulation assistée, une grille paramétrable et un placement entièrement libre. Les meubles peuvent se toucher, s’emboîter aux endroits prévus et être orientés de biais. Limiter la complexité par le coût réel de rendu et de simulation. Regrouper les décors fixes avant de limiter la créativité.

### Cinq remorques, cinq usages et une vraie manœuvre

Prévoir timon à boule, sellette, essieu directeur, essieux tandem et adaptateurs. Chaque élément expose ses points avant et arrière, sa charge admissible, son rayon de rotation et ses connecteurs. Pour accrocher à pied, reculer près du timon, descendre, ajuster la roue jockey, fermer le verrou, raccorder les feux et relever les béquilles. Une interaction assistée regroupe ces gestes si désiré. Un ami peut guider depuis le sol avec des gestes visibles dans les rétros.

Construis un convoi de référence. Le premier plateau transporte une microvoiture qui peut descendre par les rampes. La deuxième remorque est une cuisine qui ouvre son flanc en comptoir. La troisième porte des outils et un treuil. La quatrième est une chambre avec une baie vitrée. La cinquième se transforme en terrasse avec parasols et piste de danse. En arrivant au lac, dételer chaque élément, les garer en demi-cercle, déployer les pieds, dérouler les câbles et partager l’électricité. Permettre de repartir avec la microvoiture pendant qu’un ami tient l’atelier.

Pour enlever la remorque du milieu, immobiliser les deux tronçons, séparer physiquement les attaches, dégager la remorque puis reculer pour refermer la chaîne. Proposer une petite motorisation de manœuvre à installer sur les remorques lourdes. Gérer les manœuvres en portefeuille, le louvoiement, les roues sur des surfaces différentes et l’effet d’un chargement mal réparti. Enregistrer chaque sous-ensemble séparément après dételage. Tester le prêt d’une remorque occupée et empêcher sa mise en consigne tant que quelqu’un se trouve à bord.

### La route vue depuis la cinquième remorque

Chaque raccord a une partie mécanique, une alimentation auxiliaire et une liaison de signalisation. Le joueur peut inspecter où s’interrompt la chaîne. Une impulsion lumineuse de test se propage jusqu’au dernier feu. Une roue de secours, un stabilisateur ou une batterie se place sur le module choisi et en modifie la masse. Sur le tableau de bord, une petite silhouette articulée montre les angles qui approchent de la butée. Cliquer sur un élément à l’arrêt permet d’allumer son feu de repérage pour le retrouver à pied.

Prévois trois niveaux d’assistance. En conduite libre, on agit uniquement sur la direction du tracteur. En manœuvre guidée, une ligne au sol dans le rétroviseur indique la trajectoire probable du dernier essieu sur les prochains mètres et disparaît si la prédiction devient incertaine. Avec une motorisation de parc installée, on peut marcher à côté d’une remorque dételée en utilisant une télécommande à vitesse lente. Relâcher la commande actionne le frein.

Donne au passager un rôle pendant le trajet. Depuis la table de navigation, il peut comparer le profil de deux routes, annoter le prochain pont, proposer un arrêt et recevoir une demande de dépannage. Depuis une fenêtre arrière, il peut faire signe au conducteur qui suit. Une sonnette relie les cellules à la cabine. Les passagers gardent une commande de sortie sûre même en cas de perte de connexion du conducteur.

Si un ensemble se met en travers, proposer de bloquer les freins du dernier essieu, redresser doucement en marche avant, délester une articulation ou dételer après avoir posé des cales. En dernier recours, replacer l’ensemble à la dernière aire compatible, occupants et cargaison compris. Un freinage brusque peut faire tomber une pile de chaises, jamais effacer une collection.

### Des humains ridicules dans des paysages crédibles

Autoriser les collisions voiture-piéton entre joueurs sur les routes du monde. On peut réellement renverser et rouler sur un copain. Le résultat est une cascade burlesque sans sang, mort permanente, perte d’inventaire ni frais de réparation pour la victime. Distinguer la petite bousculade, le passage par-dessus le capot et le personnage aplati qui se regonfle comme un matelas. Varier selon vitesse relative, direction, point de contact et surface. Une remorque qui dérape peut aussi faucher un ami.

Les témoins voient le corps articulé en ragdoll, les chaussures qui s’envolent et le chapeau qui adhère un instant au pare-brise. La victime conserve sa perspective à la première personne, aperçoit ses jambes puis le ciel, avec horizon stabilisé, rotation limitée et option de mouvement réduit. Elle peut se relever rapidement ou prolonger volontairement la pose ridicule. Après le choc, restituer immédiatement les accessoires en inventaire, sécuriser le redressement et ignorer temporairement les impacts répétés du même convoi. Prévoir un mode tranquille, des zones protégées à l’apparition et aux comptoirs, ainsi qu’un mode cascade volontaire pour les groupes d’amis.

Le vestiaire propose des corps exagérés, des démarches, coiffures, barbes, sourcils indépendants, dents, expressions, voix de klaxon synthétique, chaussures dépareillées, peignoirs, costumes gonflables, palmes et couvre-chefs improbables. Un bonnet de trois mètres se plie sous le toit. Un casque-aquarium fait des bulles quand on parle. Les yeux mobiles d’un chapeau suivent les virages. Une cravate passe par la fenêtre ouverte. Les accessoires réagissent à la vitesse sans obstruer le regard ni changer la zone de collision. Donner aux autres joueurs des animations visibles pour saluer, pousser un véhicule, guider une marche arrière, jouer la panne et danser ensemble.

Laisser les joueurs organiser du bowling humain avec des quilles géantes en mousse, un concours de la plus petite maison roulante, un défilé de convois absurdes, un cache-cache dans les caravanes ou une exposition de photos des pires stationnements. Aucun classement obligatoire. Une cascade répétée ne rapporte pas de crédits aux dépens d’un autre joueur.

### Un peu de casse, juste assez pour en rire

Le lendemain d’une sortie, je veux reconnaître le poteau contre lequel j’ai rangé mon fourgon à la forme de la bosse sous le feu gauche. Je veux pouvoir la montrer à mes amis, la redresser avec une ventouse ou coller dessus un autocollant « C’était déjà là ». Une personne qui cherche à gâcher ma soirée ne doit jamais pouvoir me forcer à réparer quoi que ce soit.

**Le serveur distingue la cause, la zone touchée et la gravité.** Évalue la vitesse relative perpendiculaire au contact, l’impulsion rapportée à la masse et la pièce touchée. Un frottement rapide le long d’une glissière laisse une trace. Un impact frontal à la même vitesse comprime le pare-chocs. Regroupe les contacts d’un même accident en un seul événement par véhicule, y compris les rebonds et les cinq remorques. Les valeurs suivantes servent de point de départ à ajuster en essai.

| Situation | Ce que tout le monde voit et entend | Ce qui reste après le choc |
|---|---|---|
| Petite touchette en stationnement | Petit couinement, suspension qui oscille, tête du chien en plastique qui hoche | Rien à réparer |
| Frottement contre un mur en manœuvrant seul | Rayure localisée dans la poussière, peinture éraflée | Patine facultative que le joueur peut effacer gratuitement |
| Accident solo plus marqué contre un obstacle fixe | Bosse sur un panneau, enjoliveur qui roule, pare-chocs de travers, bruit de tôle | Défaut visuel réparable. Sur un gros choc seulement, petite vibration sonore ou baisse de reprise plafonnée à 5 % pendant 45 secondes au maximum. Aucun cumul |
| Remorque du propriétaire qui touche une borne | Feu de gabarit de travers, vieux bidon ou coussin qui bascule, sangle qui vibre | Arrimage conservé. Un objet libre du propriétaire reste récupérable. Aucune rupture de l’attelage |
| Deux véhicules de joueurs se percutent | Contact amorti, aile qui se plisse puis reprend sa forme, enjoliveur qui rebondit, coups de klaxon | Effets brefs uniquement. Aucune usure, perte de contrôle imposée, dépense, pénalité de mission ou modification persistante |
| Un joueur à pied passe sous les roues | Chute comique, chapeau sur le pare-brise, animation de redressement | Aucun dégât pour les deux parties. Reprise dans une position libre et protection contre tout le convoi |

**Un choc spectaculaire doit rester jouable.** Limite les déformations aux panneaux non structurels. Prépare deux ou trois formes de bosses par pièce dans Blender, pilote leur intensité par des morph targets et ajoute des traces de surface localisées. Utilise des variantes de maillages légères sur mobile. Conserve les dimensions des collisions, le fonctionnement des portières, les vitres utiles, les rétroviseurs, les freins et la direction. Les accessoires qui s’envolent sont des effets visuels temporaires sans valeur marchande. Réserve les cascades spectaculaires aux éléments qui peuvent être restitués immédiatement. Pas d’explosion, de véhicule détruit, de roue indispensable perdue, de panne immobilisante ou de dételage forcé.

**L’origine du choc prime aussi sur les dégâts indirects.** Si un joueur pousse mon véhicule vers un mur, percute ma dernière remorque, me lance un meuble, se déconnecte au milieu du contact ou provoque un carambolage, considère toute la séquence comme une interaction entre joueurs. Propage ce marquage aux remorques, aux objets déplacés et aux véhicules entraînés. Attends que l’ensemble retrouve un état stable avant de réautoriser la casse solo. En cas de doute, choisir l’effet cosmétique temporaire. Supprimer également les pénalités de fret, de délai et de mission causées par une telle interaction. Appliquer la même protection aux biens prêtés, stationnés, en consigne ou sous contrat.

**Empêche les nuisances sans arbitrer les intentions.** Entre inconnus, plafonne fortement la poussée et préserve le cap du conducteur. Si les volumes se chevauchent ou si l’un bloque l’autre, autorise le passage en transparence. Comme réglage de départ, après deux contacts en dix secondes, neutralise les contacts entre les deux ensembles pendant une minute. Ajouter une protection globale contre les impacts de plusieurs joueurs à la suite et une commande immédiate « Me dégager ». La protection concerne le joueur, le véhicule et chaque remorque, même en cas de changement de siège. Ne réactive jamais une collision tant que les volumes se chevauchent. Le mode tranquille désactive les chocs entre joueurs dans les deux sens. Les aires d’arrivée, garages, marchés et haltes ouvertes sont protégés par défaut. À pied, sortir d’une cascade en une action.

**Le mode cascade demande l’accord de chacun.** Les amis volontaires peuvent accentuer les rebonds, faire du bowling en mousse ou se faire envoyer dans une pile de cartons. Un participant peut quitter le mode à tout instant. Le réglage ne s’étend ni aux passants ni aux biens des autres. Aucune récompense de collision, aucun score de victimes, aucun butin à voler.

**Réparer peut devenir un petit rituel du bivouac.** À pied, examiner la zone touchée, tirer sur une ventouse, reclipser la garniture et retrouver sa peinture exacte. Proposer aussi « Tout redresser » gratuitement à l’arrêt, sans consommable ni délai imposé. Un ami peut donner un coup de main sur invitation. On peut conserver les marques qui nous plaisent, les photographier ou les effacer séparément. Toujours préserver la livrée, les meubles et l’historique de voyage. Prévoir un réglage pour couper les effets mécaniques et les vibrations.

## 5. Un monde où l’on peut réellement rouler des heures

Vise un monde commun, continu, suffisamment vaste pour qu’un voyage de plusieurs soirées soit naturel. Définis comme test de conception une traversée d’au moins 600 km par des routes connectées et variées. À 75 km/h de moyenne, cela représente huit heures de conduite. Vérifie la distance le long du réseau routier. Évite les boucles artificielles et l’étirement uniforme des paysages.

### Apparition et retrouvailles

- Au premier lancement solo, tirer au hasard une aire praticable dans une grande région initiale, par exemple 80 × 80 km. Répartir les arrivées entre littoral, vallée, plaine et contreforts. Pondérer les aires selon leur fréquentation réelle et la proximité d’une première découverte. Éviter les embouteillages, les pentes fortes, l’eau et les lieux fermés.
- Un lien d’invitation permet de démarrer directement sur une place libre près de l’hôte, dans le même groupe et la même instance. Aucune adresse de serveur à saisir. Conserver l’invitation pendant le chargement ou la création du profil. Si l’hôte roule, proposer l’aire sûre devant lui et lui indiquer où attendre.
- Pour une sauvegarde existante, offrir « Reprendre ici », « Rejoindre le convoi » et « Tracer la route vers mes amis ». Le rassemblement rapide mémorise une position de retour personnelle. Transférer le véhicule une seule fois, sans déplacer les ateliers déposés ni permettre de valider une livraison à distance. Mettre le fret de mission en consigne au départ après confirmation.
- Ajouter des amis depuis la carte ou par code court. Partager sa position avec son accord. Poser des repères privés, de groupe ou publics temporaires. Sur une très longue distance, afficher l’itinéraire, le temps estimé et les derniers arrêts connus si le partage est actif. Une invitation expirée ramène à la sauvegarde, sans la modifier.

### Géographie et routes

Génère d’abord les grands reliefs, les bassins versants, les cours d’eau, l’humidité et le climat. Place les villes aux endroits où elles ont une raison d’exister, puis assure la continuité d’un réseau de routes principales avant de dessiner les petites pistes. Une route de montagne suit les courbes de niveau, fait des lacets et franchit une crête à un col. Une autoroute évite une pente excessive par un tunnel ou un viaduc. Les raccords, dévers, marquages et glissières suivent la même courbe que la chaussée physique.

| Région | Ce que l’on reconnaît en arrivant | Ce qui donne envie de s’arrêter |
|---|---|---|
| Lacs alpins | Forêts de sapins, corniches, galeries pare-avalanches, vieux hôtels | Bac à remettre sous tension, lacets à cartographier, voie noyée visible quand le niveau du réservoir baisse |
| Canyon ocre | Falaises stratifiées, plateaux balayés par le vent, ponts métalliques | Ancien funiculaire de fret, épaves à treuiller, piste praticable après décrue |
| Côte atlantique | Dunes, pins courbés, digues, phares dans la brume | Passage submersible, relais lumineux à synchroniser, hangar à bateaux transformable en garage |
| Hautes plaines | Champs, silos, longues lignes droites, orages lointains | Dépôts de pièces, pales à transporter en convoi, rassemblements organisés par les joueurs |
| Massif volcanique | Basalte noir, vapeur, tunnels de lave, lac turquoise | Relever la température des sources, fabriquer une isolation, retrouver une piste sous les cendres |
| Nord enneigé | Crépuscule bleu, lacs gelés, refuges, bourrasques | Installer des balises, adapter les pneus, rouvrir un col ou choisir une vallée abritée |
| Delta | Roseaux, digues, écluses et villages sur pilotis | Manœuvrer les portes, choisir l’ordre des niveaux d’eau, découvrir une ancienne route de halage |

Alterner les passages denses et les étendues silencieuses. Faire apparaître à l’horizon une promesse visible bien avant d’y arriver, comme un barrage, une tour ou une ville en terrasses. Prévoir plusieurs trajets vers une même destination, dont un itinéraire tranquille, un itinéraire panoramique et un passage technique lorsque le terrain le permet. Le GPS tient compte du gabarit et suggère un point où dételer. Ne jamais rendre le hors-piste invisible ou interdit par défaut.

### Quatre façons de se retrouver

1. **On commence ensemble.** Le premier joueur envoie un lien. Le deuxième arrive sur une place libre à portée de vue ou directement dans un siège proposé par l’hôte à l’arrêt. Les deux voient la même destination et peuvent repartir dans la minute suivant leur arrivée en jeu.
2. **On est déjà loin.** Un joueur dans le delta et un autre dans la neige choisissent « Se retrouver à mi-chemin ». Le serveur compare les temps routiers avec leurs convois respectifs et propose trois vraies aires accessibles aux deux. Le groupe peut préférer un trajet plus long passant par un panorama.
3. **On veut juste monter avec les autres.** « Monter comme passager » conserve mon propre convoi garé et me transporte sans cargaison vers un siège libre et accepté. En fin de soirée, je peux reprendre ma position précédente. Une place sur deux clients ne peut jamais avoir deux occupants.
4. **On s’est perdus.** Une radio de convoi permet d’envoyer « Je vous attends », « Prenez à gauche », « Besoin d’un treuil » ou « Regardez ici » avec un repère temporaire. Un joueur à pied peut planter une balise devant un embranchement. Les indications fonctionnent sans micro. Prévoir plus tard la voix de proximité en option avec WebRTC, mise en sourdine, blocage et signalement.

Pour que les grands espaces restent habités, réunir les flux à certains passages naturels. Un bac accepte des convois longs, un marché s’installe près d’une bifurcation, une station de lavage ouvre sur la vue du col. Permettre de consulter les haltes publiques actives et leur fréquentation réelle. Une région vide garde les secrets, les machines et les aventures solo de sa géographie.

## 6. Des mini-villes à habiter sans PNJ

Compose les bourgs à partir d’un plan de rues, de parcelles et d’une activité locale identifiable. Aux Rives, tout converge vers le quai. Dans la ville du canyon, les toits portent des treuils et deux quartiers se regardent par-dessus le vide. Sur la côte, l’eau reprend les rues basses à marée haute. Les façades, matériaux, panneaux et réseaux techniques doivent refléter le lieu. Varie la taille, l’histoire et l’état des bâtiments.

Chaque halte importante offre au moins trois interactions différentes, à découvrir à pied ou au volant. Un hangar permet d’entrer, de tourner autour de sa création et de la modifier. Une casse permet de démonter des épaves inertes. Un dépôt expose les vraies offres locales. Un observatoire révèle une constellation de points de vue. Une station météo annonce l’évolution des conditions sur les cols. Un cinéma de plein air peut projeter les photos autorisées du dernier rassemblement. Les parkings disposent de longues places pour les convois articulés.

Rends la présence humaine lisible même avec peu de monde. Une borne indique le nombre réel de passages récents, un panneau montre les chantiers en cours, une enseigne s’illumine lorsqu’un atelier ouvre. Les traces de pneus récentes dans la neige peuvent mener à un camp. Laisse les joueurs programmer un rendez-vous, créer un itinéraire public et signer un livre de passage. Affiche l’ancienneté des traces. Respecte le mode discret et ne publie jamais l’historique précis d’un trajet à l’insu de son auteur.

### Les Rives, première mini-ville à produire

Dessine une pente habitée entre une route en balcon et le lac. En entrant par l’ouest, le conducteur voit le toit rouillé du garage, puis le mât du bac entre deux façades. Un alignement de lampes descend jusqu’à l’eau. La route des poids lourds contourne le centre. La ruelle du lavoir est praticable en citadine. Un passage couvert, trop étroit pour une voiture, ramène à pied du quai au motel.

- Sur la place haute, un garage traversant accueille un convoi sans marche arrière. Le banc de freinage et le pont de pesée indiquent ce qui se passerait dans la descente. Un râtelier offre une sangle de base réutilisable.
- À mi-pente, une ancienne pension dispose de chambres visitables. Des traces de meubles sur le sol donnent des indices sur la largeur des pièces à récupérer. Depuis le balcon, on distingue le toit du poste électrique.
- Devant le lac, un embarcadère possède une file courte et une file pour les ensembles longs. Un panneau dessine le gabarit accepté. Prévoir des cales, une commande à pied et un espace où les visiteurs peuvent s’asseoir en regardant le chargement.
- Derrière le quai, une cour accueille les premières haltes itinérantes. Proposer des prises et des auvents. L’éclairage d’une caravane doit se voir depuis la route supérieure à la tombée du jour.

Laisse un tronçon de route panoramique de plusieurs minutes sans objectif affiché. Une vue dégagée, le ronronnement du moteur et un ami qui cherche quelque chose dans un placard suffisent.

## 7. Des objectifs qui naissent du monde

Trois horizons doivent coexister. En cinq minutes, déchiffrer un panneau ou récupérer une pièce. En une soirée, restaurer une installation ou organiser un transport. Sur plusieurs semaines, traverser une chaîne de montagnes, compléter un atlas ou construire un véhicule dont les pièces ont été trouvées dans plusieurs régions.

Le carnet consigne les indices tels qu’ils ont été découverts. Une photo, une fréquence, un dessin ou l’inscription d’une borne peuvent suffire. Offrir un indice progressif puis une aide cartographique si le joueur le souhaite. Laisser les détours et les découvertes dans le désordre fonctionner. Éviter la carte saturée d’icônes avant même le premier trajet.

| Activité | Déclencheur et action | Résultat concret |
|---|---|---|
| Les trois échos | Orienter une antenne depuis trois hauteurs ou répartir les relevés entre amis | Triangulation d’un garage enfoui et plan d’un toit télescopique |
| Le poids du silence | Peser le convoi avant un pont fragile, transférer du fret, dételer ou contourner | Nouvelle liaison disponible dans l’atlas avec une limite de masse vérifiée |
| La route sous l’eau | Comparer une vieille photo et le paysage à l’étiage, suivre les bornes dégagées | Accès à une ancienne station-service et à une enseigne à restaurer |
| Le dernier rouleau | Reproduire cinq cadrages à partir de négatifs, à la bonne lumière | Album de voyage à partager et palette de peinture locale |
| Nuit blanche | Poser des balises réfléchissantes sur un trajet soumis au brouillard | Guidage nocturne réellement visible par les joueurs suivants |
| Maison roulante | Transformer un fourgon en refuge autonome puis rejoindre trois bivouacs | Nouvelles possibilités d’aménagement et carnet de bord intérieur |
| Grand démontage | Récupérer une épave au treuil, la déplacer et séparer les éléments sains | Arbitrage entre restauration personnelle, vente et don au chantier du village |
| Besoin d’un coup de main | Accepter l’appel d’un vrai joueur bloqué, le remorquer ou apporter une pièce | Paiement convenu, remerciement et nouvelle relation potentielle |
| La traversée | Faire valider son passage par des bornes éloignées, dans l’ordre choisi | Carte illustrée du trajet réel, profil d’altitude et plaque gravée au kilométrage |

Construis les missions à partir de conditions du monde, d’objets identifiés et d’actions vérifiées. Avant de proposer une aventure, vérifier qu’elle reste réalisable avec les routes, les ressources et la météo actuelles ou indiquer quand la fenêtre revient. Si un autre joueur prend le dernier objet, offrir une autre source. Ne pas protéger une pièce indispensable derrière une offre de marché. Prévoir des missions personnelles, de groupe et publiques avec contributions persistantes. Une erreur de conduite ne doit jamais anéantir des heures de voyage. Offrir un treuil, le redressement et le retour à la dernière aire sûre.

## 8. Le commerce fait partie du voyage

Je veux pouvoir ouvrir le coffre à côté d’un autre joueur et répondre à une proposition concrète, par exemple « Je t’échange mes deux pneus neige et 80 crédits contre ta galerie de toit ». Je veux aussi devenir le garagiste d’une vallée, chiner des pièces, vivre du transport ou donner gratuitement ma vieille caravane à un ami. Les prix et les annonces viennent des joueurs. Une monnaie interne gagnée en jouant permet d’équilibrer les offres. Aucun argent réel.

### De coffre à coffre

- À proximité et à l’arrêt, sélectionner un véhicule et proposer un échange. Le destinataire peut accepter, décliner, bloquer ou limiter les sollicitations à ses amis. Afficher les deux offres côte à côte sur PC et en deux volets consultables sur téléphone, avec un récapitulatif commun toujours accessible.
- Accepter pièces, matériaux, lots, meubles, peintures transférables, remorques, véhicules complets et crédits dans les deux sens. Autoriser troc pur, achat, échange multiple et don explicitement confirmé. Les trophées personnels, l’historique de voyage privé et les objets empruntés restent exclus.
- Examiner l’objet exact à pied ou sa miniature 3D sur la tablette. Montrer usure, masse, compatibilité, état, accessoires inclus et place disponible à réception. Pour un véhicule, présenter la liste des modules transférés, vider les coffres privés en consigne et retirer les données personnelles. Préserver une solution de mobilité gratuite si le joueur cède son dernier véhicule.
- Chacun verrouille son offre puis confirme le même récapitulatif. Toute modification annule les deux validations. Tant que la transaction n’est pas validée par le serveur, chacun peut se retirer. Une déconnexion avant engagement libère les réservations après un court délai. Après engagement, le reçu fait foi et reste consultable après reconnexion.

### Le dépôt, le prêt et le transport

Chaque dépôt présente physiquement quelques biens en exposition et propose une liste filtrable. Consulter à distance les offres de régions déjà visitées, comparer l’état, la distance et le coût du transport. Pouvoir publier « je cherche », « je vends », « je donne » ou « j’échange contre ». Une annonce peut être réservée à un ami. Le vendeur dépose le bien en consigne et peut se déconnecter. Le lot acheté attend au dépôt d’origine. Une annonce expirée rend le bien au propriétaire.

Un acheteur peut venir chercher son lot ou publier un contrat de livraison. Le transporteur reçoit un conteneur scellé qu’il peut charger, dételer et remettre au dépôt prévu. La rémunération est réservée à l’acceptation, versée une seule fois à l’arrivée. En cas d’abandon, le lot revient au dernier dépôt enregistré et le solde réservé retourne au commanditaire. Un trajet rapide ne compte pas comme transport. Les prêts fixent une durée, les usages autorisés et un retour en consigne. Aucune revente, destruction ou dépose définitive de pièce empruntée.

Implémente le scénario suivant de bout en bout. Léa met en dépôt une caravane équipée au bord du lac contre un treuil et 300 crédits. Sam accepte depuis le canyon et confie la livraison à Lou pour 45 crédits. Lou attelle la caravane au milieu de son propre convoi. Arrivée à destination, la caravane rejoint le garage de Sam avec sa décoration intacte. Léa récupère son treuil au dépôt où Sam l’a consigné. L’écran de confirmation doit préciser les deux lieux de retrait avant l’accord.

### Garanties et équilibre

Le serveur attribue un identifiant unique à chaque bien, vérifie propriété, disponibilité, révision, capacité, fonds et permissions. Utilise des montants entiers, des réservations expirables, une transaction PostgreSQL atomique avec verrouillage des lignes dans un ordre stable, une clé d’idempotence et un journal de mouvements. Interdis les soldes négatifs et la double vente. Si la connexion tombe après validation, relire le reçu sans rejouer le transfert. Les annonces, prêts et échanges directs partagent les mêmes règles.

Distribue des crédits via les découvertes et travaux vérifiés. Les réparations spécialisées et fabrications avancées en consomment. L’exploration de base, le dépannage minimal et la réunion entre amis restent accessibles sans argent. Sur un serveur vide, permettre d’acquérir les pièces essentielles par découverte, récupération et fabrication. Suivre la circulation des crédits et les blocages de progression avant de régler les tarifs.

### Les objets qui font le tour du monde

Un joueur peut proposer un objet voyageur à un dépôt, par exemple un fauteuil à fleurs qui doit atteindre la côte en passant par quatre haltes différentes. À chaque remise volontaire, le propriétaire suivant choisit de l’installer, d’y prendre une photo et de le confier à quelqu’un d’autre. La fiche de cet objet raconte son parcours par régions. Les étapes sont validées par de vrais trajets. Le prêt reste limité dans le temps, sa fin entraîne un retour au dépôt convenu. Si personne ne prend le relais, l’initiateur peut terminer seul. La récompense est un album commun et un motif textile inspiré des régions traversées.

Le transport de mobilier et les haltes doivent donner du travail à des joueurs aux goûts très différents. Une personne restaure des meubles au bord du lac, une autre conçoit des cellules pliantes, une troisième fait passer le col à des convois trop longs pour le tunnel. Les trois rôles sont accessibles avec un seul profil. Un joueur absent conserve ses biens sans dette de stationnement.

## 9. Direction artistique, conduite et son

Recherche un réalisme naturel et contemporain. Le joueur, debout sur le bas-côté, voit sa petite voiture bleu pétrole, une caravane ivoire et trois remorques hétéroclites sous le soleil bas, sur une route en balcon. Un glissement de lumière traverse la tôle à chaque virage. La vallée est bleutée dans le lointain, les sommets accrochent encore le soleil, les vitres reflètent les sapins et la poussière retombe après le passage. La route porte reprises d’enrobé, graviers aux accotements et traces d’eau. Préserver des couleurs crédibles, une signalétique originale et des silhouettes lisibles.

- **Rendu.** Babylon.js avec WebGPU lorsque son initialisation et les tests de capacités réussissent, WebGL 2 en repli. Utiliser des matériaux PBR métal/rugosité, normales, occlusion, vernis de carrosserie et éclairage par environnement HDR préfiltré. Adapter l’environnement au ciel et à l’heure. Ajouter des sondes locales pour les garages et la carrosserie, actualisées par étapes. Sur les appareils puissants, tester les reflets en espace écran sur les zones humides avec retour aux sondes pour ce qui sort du cadre. Réserver les reflets plans coûteux à des surfaces choisies.
- **Lumière.** Soleil directionnel avec ombres en cascades sur PC, ombres proches simplifiées sur mobile et ombre de contact sous le véhicule. Phares orientés avec cône, feux de freinage et clignotants, éclairage des tunnels, transition d’exposition progressive. Occlusion ambiante en espace écran, anticrénelage et bloom discret selon budget. Brouillard en fonction de l’altitude, profondeur atmosphérique, nuages à plusieurs couches, pluie localisée, ciel nocturne. Conserver la lisibilité de nuit.
- **Matières vivantes.** Masque d’humidité sur l’asphalte, flaques dans les creux, poussière modulée par la vitesse, projections derrière les roues et boue progressive. Le vent agit sur les herbes et les auvents. L’humidité, le gravier, la neige et la pente modifient l’adhérence selon les mêmes données que le rendu.
- **Conduite.** Inertie, roulis, transfert de charge, amortissement et frein moteur perceptibles. Direction analogique ou progressive, aides de stabilité réglables, assistance à la marche arrière et visualisation de la trajectoire de la dernière remorque. Vue subjective exclusive, regard libre indépendant de la direction, mode photo à travers un appareil tenu en main. Aucun tremblement obligatoire.
- **Commandes.** ZQSD, WASD, flèches et manette remappables. Sur mobile, direction du pouce gauche et pédales à droite, commande de marche arrière distincte, glissement pour la caméra, boutons contextuels au garage. Gérer les appuis simultanés et les zones sûres de l’écran. Tester le jeu en paysage et les interfaces de carte, garage et échange en portrait.
- **Son.** Web Audio API, démarrage après geste utilisateur. Superposer moteur selon charge et régime, pneus selon surface, grincement des attelages, résonance des tunnels, gouttes sur le toit, vent et échos des autres joueurs. Atténuation spatiale, mixage séparé, indicateurs visuels pour les signaux sonores. Utiliser des enregistrements autorisés ou des effets originaux.
- **Interface.** Ouvrir sur le monde à travers les yeux du joueur. Pendant la conduite, limiter l’affichage à la vitesse, une indication de navigation et l’état utile du convoi. Carte topographique avec courbes de niveau, routes découvertes, repères et tracé par étapes. Carnet inspiré d’un atlas routier, garage visitable à pied et comparaison immédiate des pièces. Typographie lisible, contrastes solides, icônes cohérentes. Éviter les écrans de tableaux de bord génériques, les cartes décoratives et les animations qui retardent le départ.

## 10. Architecture à construire

Utilise des versions stables compatibles, vérifie les API disponibles, verrouille les dépendances et explique les écarts nécessaires. Garde une seule base de code PC et mobile.

| Partie | Choix et responsabilités |
|---|---|
| Client | TypeScript strict, Vite, Babylon.js pour la scène et la boucle de jeu. React et CSS pour les menus et le HUD. Ne déclenche pas un rendu React à chaque image. |
| Physique | Rapier 3D en WebAssembly intégré directement. Un corps rigide par châssis, roues à suspension par rayons, joints articulés pour les timons, colliders simples. Exclure le châssis des rayons de ses roues. Un seul moteur physique. |
| Serveur | Node.js, TypeScript, Colyseus sur WebSocket sécurisé pour les sessions et l’état temps réel. API HTTP pour l’identité, les sauvegardes, les plans et les annonces. |
| Données | PostgreSQL avec migrations versionnées et sauvegardes. Stockage objet compatible S3 et CDN pour les ressources lourdes. Redis pour la présence et la coordination entre processus lorsque les mesures le justifient. |
| Organisation | Monorepo pnpm avec apps/client, apps/server, packages/world, packages/physics, packages/protocol et packages/content. Docker Compose pour le développement local. Vitest et Playwright pour les tests. |

### Monde continu et persistance

Une graine mondiale, une version de génération et des coordonnées entières de secteur identifient le terrain. Commence par des tuiles de 512 m à ajuster après profilage. Génère les reliefs à plusieurs échelles avec bruits cohérents, masques climatiques et régions de transition. Planifie les routes sur une grille régionale par recherche de chemin pondérée selon pente, franchissement et coût. Lisse le tracé par splines et terrasse le terrain. Les tuiles voisines partagent les mêmes points de raccord. Les collisions doivent correspondre à la route visible.

Précharge devant le joueur selon vitesse et direction. Utilise des Web Workers, des niveaux de détail, un cache local IndexedDB et une libération explicite des maillages, textures et colliders éloignés. Sépare les coordonnées mondiales des coordonnées locales de rendu et de physique. Recentrer tout le convoi ensemble pour éviter les vibrations à grande distance. Sauvegarder les changements persistants séparément du terrain reproductible. Versionner le monde pour éviter qu’une mise à jour place un garage au fond d’un lac.

Commencer par une simulation serveur commune. À plus grande échelle, diviser le monde en secteurs avec zones de recouvrement, transfert d’autorité unique, préchargement du secteur suivant et passage groupé des véhicules attelés. Synchroniser finement les joueurs proches, transmettre à faible fréquence les positions distantes autorisées et filtrer le reste. Distinguer capacité globale et nombre de véhicules visibles à un carrefour. Mesurer les deux avant toute promesse de capacité.

Le client transmet des commandes numérotées. Le serveur décide des déplacements, collisions, récompenses et échanges. Tester une physique à pas fixe de 60 Hz et des mises à jour réseau de 15 à 20 Hz. Prédiction locale, correction progressive et interpolation distante. À forte latence, conserver ensemble les articulations d’un même convoi. Éviter le blocage volontaire en désactivant les collisions entre inconnus dans les lieux fréquentés. Prévoir un remorquage consenti.

Pour les avatars, utiliser le contrôleur cinématique de Rapier avec capsule, pentes, marches, gravité et transitions debout/accroupi. Le serveur arbitre les sièges et les passages entre marche, conduite, état de passager et chute. Un joueur à bord conserve une pose locale par rapport au module qui le transporte. Synchroniser le même instant pour le module et ses occupants, conserver la vitesse de la plateforme en sortie, vérifier que la sortie est libre. Les meubles fixes contribuent à la masse et aux collisions simplifiées de la cellule. Activer la physique détaillée uniquement pour un petit nombre d’objets mobiles proches.

Pour les chocs, utiliser sur le serveur des volumes de collision simplifiés et une détection continue pour les véhicules rapides. Envoyer un événement d’impact unique avec impulsion bornée, instant, victime et point de reprise validés. Côté client, animer le squelette avec des corps articulés et limites d’angles, puis raccorder la pose à l’animation de redressement. Les articulations décoratives ne déterminent jamais la position réseau. Limiter le nombre de ragdolls détaillés sur mobile. Les personnages éloignés utilisent des animations simplifiées.

Créer un profil invité récupérable sur le même navigateur et proposer de le rattacher à un compte pour reprendre sur un autre appareil. Sauvegarder périodiquement tenue, position à pied ou siège occupé, orientation, mobilier et poses locales, convoi, inventaire, carnet, repères et installations. Enregistrer immédiatement tout changement de propriété. Après une coupure, restaurer le dernier état serveur cohérent, vérifier la place autour des remorques et utiliser le point sûr le plus proche si nécessaire.

### Production graphique et performances

Utilise Blender pour les silhouettes originales, les véhicules et leurs modules. Crée un gabarit métrique, des pivots de roues et d’attelages nommés, des surfaces UV dédiées aux livrées et des collisions simplifiées. Exporte en glTF 2.0 binaire GLB. Utilise des ressources sous licence compatible pour compléter végétation, rochers, matières et mobilier. Consigne source, licence et attribution. Harmonise échelle, palette, densité des textures et niveaux de détail. Si Blender est indisponible, construis des modules procéduraux soignés et documente leur remplacement.

Compresse les textures en KTX2/Basis et les géométries avec Meshopt après validation du chargement. Utilise l’instanciation par cellule pour la végétation et les éléments répétés. Composer les calques de décoration dans une texture mise en cache à chaque modification. Charger d’abord le matériel du véhicule et de la zone proche. Échelonner les effets coûteux. Offrir des réglages manuels et un profil automatique stable.

Viser 60 images/s sur PC en 1080p et 30 images/s sur téléphone intermédiaire en résolution adaptative. Ce sont des objectifs à mesurer. Tester Safari iOS, Chrome Android et plusieurs navigateurs PC. Rapporter matériel, résolution, temps d’image médian et au 95e centile, mémoire, trafic réseau et saccades aux changements de tuiles. Distinguer émulation et matériel réel.

### Contrats de simulation à mettre en place dès le départ

- Stocker chaque entité avec un identifiant durable et une révision. Distinguer sa définition de catalogue, son exemplaire, son propriétaire et la personne qui peut l’utiliser à l’instant présent. Représenter les véhicules attelés par un graphe sans cycle. Une action d’attelage vérifie que les deux points sont libres, compatibles, proches et autorisés.
- Donner à un meuble un seul emplacement à la fois. Il est dans le monde, tenu, arrimé à un support identifié ou consigné. Conserver position et orientation dans le repère du support, relations parent-enfant, état ouvert ou fermé, matériau, usure et révision. Lorsqu’on plie une table, déplacer ce qu’elle porte selon les règles d’arrimage. En cas de conflit, le serveur conserve le dernier état valide et explique pourquoi la seconde action a échoué.
- Modéliser le bac par un état persistant avec deux emplacements de batterie. Une batterie complète occupe les deux, deux demi-modules peuvent être livrés séparément. N’accepter que la capacité restante. Si une équipe arrive trop tard, conserver son matériel et lui proposer le second quai. Enregistrer ensemble consommation des pièces, crédits de contribution et mise en service. Les traversées suivantes utilisent une plateforme mobile avec véhicules et passagers en repère local.
- Prévoir une déconnexion mobile à chaque étape. À la perte de commande, relâcher les gaz et immobiliser progressivement l’ensemble sur le serveur. Conserver brièvement les places, puis proposer une sortie sûre aux autres joueurs. Si l’hôte disparaît, l’univers continue. Un atelier public peut rester déployé selon sa durée de disponibilité. Un véhicule privé garé au même endroit à la reprise cherche une place voisine si nécessaire.
- Mesurer séparément la simulation des véhicules, le rendu des miroirs, le coût des intérieurs et le chargement du monde. Si les temps d’image dépassent le budget, réduire d’abord la fréquence des reflets secondaires, la portée des ombres et la densité de végétation. Garder les obstacles, la lisibilité des instruments, les feux et le rétroviseur de manœuvre. Un profil graphique faible conserve les mêmes règles et le même monde.
- Pour chaque actif 3D, vérifier automatiquement échelle, pivots, orientation avant, plages de débattement, présence des ancrages et géométrie des collisions. Construire en premier un habitacle très soigné, une petite voiture et une caravane cohérentes jusque dans les détails visibles à vingt centimètres. Les textures doivent rester lisibles par beau temps, dans la pénombre et sous la pluie.

## 11. Ordre de réalisation et preuve de fonctionnement

### La plus petite aventure à livrer en premier

Dans le dépôt vide, commence par une boucle courte sur une graine fixe nommée `rives-01`. Pour ce premier test, utilise une portion de route traversant au moins deux tuiles, une aire de départ, un auvent, un lac et une cour. Prépare deux places côte à côte, une citadine déjà attelée et une caravane visitable. Le conducteur voit le rétroviseur fonctionner. Il démarre, stationne à l’auvent, sort, prend une lampe, la pose sur une tablette dans la caravane, l’allume, repart et voit sa lumière depuis la cour. En rechargeant le jeu, il retrouve la lampe au bon endroit.

Branche le serveur dès cette boucle. Dans un second navigateur, un ami rejoint par lien, voit la lampe, monte à bord, descend puis ferme le rideau. Les deux clients voient l’effet sur la lumière. Une seule lampe existe après deux prises simultanées. Vérifie la séquence à la souris puis au tactile. Cette scène est le premier test de la qualité du jeu. Si elle fonctionne, continue directement avec le reste du jalon 1 puis le jalon 2.

### Jalons de production

1. **Première route jouable.** Réaliser les Rives, une route en balcon, un col, un tunnel et une piste. Fournir dès le premier lancement une vue FPS exclusive, un personnage jouable à pied, une portière fonctionnelle, une petite voiture agréable à piloter, des commandes tactiles, des reflets, des ombres, un changement d’heure et une sauvegarde. Pouvoir quitter la route et poursuivre l’exploration.
2. **Première soirée à deux.** Ouvrir deux clients indépendants via invitation. Personnaliser deux personnages, tester une collision burlesque et le redressement. Aménager ensemble une caravane avec un lit dépliant, un placard, une lampe et des objets déplaçables. Modifier la largeur des ailes, poser une baie réellement visible depuis la cellule et peindre une bande continue sur deux panneaux. Construire, peindre et atteler cinq remorques, en laisser une en atelier utilisable par l’autre joueur, résoudre la mission du bac, troquer deux pièces et retrouver le résultat après redémarrage du serveur. Ces deux premières étapes constituent la première version jouable attendue.
3. **Vie locale.** Ajouter le marché en consigne, les prêts, les contrats de transport, les plans partageables, l’atlas et les projets collectifs. Tester la livraison de caravane à trois joueurs.
4. **Long voyage.** Étendre les biomes, les bâtiments et les missions, valider la traversée de 600 km, les changements de secteur et le comportement sous charge. Enrichir les intérieurs, la météo et la conduite après mesure des performances.

Commence par exécuter le projet et code les étapes dans l’ordre. À chaque étape, laisse un jeu lançable. Évite les boutons sans effet. Fournis une commande de démarrage, un fichier de configuration d’exemple, les migrations, une graine de test et un guide pour connecter un téléphone et deux navigateurs. Vérifie au minimum les scénarios suivants.

- Deux clients voient la même route au même endroit et retrouvent les mêmes modifications après reconnexion.
- Deux amis séparés par des centaines de kilomètres se réunissent en quelques actions sans perdre leur sauvegarde ni téléporter un colis sous contrat.
- Du siège à la rue, de la rue à la caravane puis au lit, vérifier que le regard reste à la première personne, y compris au moment d’une chute. Deux joueurs voient leurs gestes et leurs vêtements respectifs.
- Deux amis déplacent le même fauteuil, ferment les rideaux et allument une liseuse. Après redémarrage, la pièce reste identique et il existe un seul fauteuil. Vérifier le refus de dételer ou de modifier sans droit.
- Un ami se fait rouler dessus, se relève hors des roues et garde sa tenue. Les cinq remorques suivantes ne le replongent pas en boucle dans l’animation de chute. Vérifier le mode tranquille et les zones protégées.
- Une citadine et cinq remorques passent une frontière de tuile, freinent en descente, reculent, détellent et reprennent la route sans explosion physique.
- Frotter une glissière seul puis redémarrer. La rayure choisie reste visible. La réparation gratuite retire uniquement cette marque. Vérifier la préservation des motifs de peinture, des meubles, des crédits et du contenu des coffres.
- Un camion pousse une petite voiture contre un mur par le biais de sa dernière remorque. Rejouer avec un troisième véhicule et une déconnexion. Les effets de choc restent temporaires, aucune mission n’échoue et aucun bien ne change d’état ou de propriétaire. Un joueur qui barre le passage peut être traversé. Deux amis en mode cascade n’affectent aucun passant.
- Récupérer la banquette du kilomètre 17 en solo puis dans une partie à deux. La transporter, la transformer en lit, la restaurer et la vendre. Son étiquette et son revêtement suivent l’exemplaire. Le vendeur ne garde aucune copie.
- Former une halte avec trois remorques puis faire repartir le propriétaire de la cuisine. Vérifier la déconnexion des câbles, les droits des visiteurs, le fonctionnement des modules voisins et le remontage du plan sur une autre aire.

- Comparer trois variantes de la même base sans peinture ni pseudonyme. Vérifier la silhouette, la vision depuis le siège, les portes ouvertes et les roues en butée. Modifier le toit depuis un téléphone pendant qu’un autre joueur aménage l’intérieur. Un conflit de volume doit être réversible sans perte de mobilier.
- Peindre un panorama jusqu’à la cinquième remorque, dételer celle du milieu, la prêter et recharger les deux clients. Vérifier les raccords une fois l’ensemble reconstitué, la conservation de la livrée après réparation et le gabarit GPS avant et après ajout d’un coffre de toit.
- Un joueur termine seul une mission commencée à deux. Le bac reste disponible pour un troisième joueur après redémarrage.
- Deux acheteurs tentent de prendre le même lot. Un seul l’obtient. Tester également une offre modifiée après accord, un coffre plein, un abandon, une coupure juste après paiement et une requête répétée. Vérifier la conservation des biens et des crédits.
- Après une longue session, les ressources des régions quittées sont libérées. Vérifier le repli WebGL 2, le retour d’arrière-plan sur mobile et la stabilité sans autre joueur connecté.

À la livraison, indique ce qui est jouable, les commandes réellement exécutées, les résultats observés, les défauts restants et les fonctions encore au stade de conception. Ne présente jamais une cible de performance comme une mesure. Conserve une courte feuille de route dans le dépôt et poursuis les étapes réalisables.

### Consigne de démarrage

Inspecte le dépôt maintenant. Donne un bref diagnostic, indique la première commande que tu vas exécuter et passe au développement. Vérifie les API des versions retenues dans la documentation officielle des outils pendant l’implémentation. Garde les tests reproductibles. Si une ressource manque, termine le comportement avec une pièce provisoire aux dimensions finales et précise ce qui reste à produire. Le repère de réussite sera le moment où deux personnes pourront se dire « Attends, arrête-toi, j’ai vu un truc qui irait trop bien dans la caravane », puis réaliser toute la scène ensemble.
