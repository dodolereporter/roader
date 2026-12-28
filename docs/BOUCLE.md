# Boucle de jeu : gagner sa route

## État des lieux, avant les travaux

Un joueur arrive avec un fourgon fatigué, une caravane, 500 crédits et 3 matériaux. Première heure rejouée par l'agent chargé de l'arrivée ; le reste est lu dans le code.

| Moment | Ce qu'il fait | Ce qu'il gagne |
|---|---|---|
| 0:46 | Découvre le garage | 10 crédits par lieu nouveau, une seule fois |
| 1:36 | Fouille sa première épave | 4 à 6 matériaux et une aile ; 51 matériaux en une tournée des dix carcasses |
| 2:22 à 4:22 | Pose un objet, dételle, monte sur le pont | Rien |
| Ensuite | Panneaux et indices | 5 crédits chacun |
| Première soirée | Répare le bac | 60 crédits par demi-batterie, deux dans tout le monde |
| À plusieurs | Troque | Un transfert, aucune richesse créée |

Première réparation, première rencontre et deuxième heure n'ont pas été mesurées. De toutes les missions générées, seule celle du bac servait.

**Le trou : aucun revenu répétable.** Les 500 crédits achètent aussitôt presque tout sauf le camion (520), puis plus rien ne remplit la bourse. Le bac se répare une fois pour tous : un joueur arrivé plus tard perd ce but et ses 120 crédits.

## La boucle

Lire une annonce, prendre la route, livrer, dépenser au garage, repartir plus loin.

- **Où** : sur le mur du garage qui regarde la route et sur les panneaux d'affichage, sur une note dans une carcasse, ou à la CB (canal 17 ou 19). Personne n'attend au bout.
- **Quoi** : colis fragile, charge lourde, remorque à ramener, coffret à réparer, photo, convoi. Tout vient de la graine et change toutes les 24 minutes.
- **Combien** : la prime suit la durée du vrai tracé, la difficulté et l'état de la charge. Un choc l'abîme, le poids se sent au volant.
- **À deux** : la prime monte pour qui a pris l'annonce, et la personne qui a fait au moins la moitié de la route est payée aussi. Tout se fait seul.
- **Règles** : deux travaux à la fois, dont une seule charge. Rendre une annonce ne coûte rien. Au même endroit, la paie baisse jusqu'à 40 %, puis remonte en 90 minutes.
- **Sans rien** : le premier papier est un colis à porter, sans mise. Les matériaux se trouvent dans les épaves.

Le serveur tire l'annonce, pose la charge, suit la route et paie. Le travail, sa charge et les crédits changent dans la même écriture : pas de double paie, et une coupure ne perd rien.

## Vu dans le vrai jeu

Rejoué au navigateur par un joueur automatique (`scripts/annonces-continent.ts`, scénario `joueur`), sans raccourci : papier décroché 47 secondes après l'arrivée, deux colis portés et posés dans la caravane à 61 et 81 secondes, arrivée à 201 secondes, paie à 210 secondes. 15 crédits, aucune hésitation, aucun recalage de position.

Autres travaux menés jusqu'à la paie, en sautant une partie de la route : charge lourde (25 crédits), photo (20), réparation (25), remorque à ramener (25), convoi à deux (46 et 32).

## Les chiffres

Simulation de dix heures, quatre voyageurs par ligne, vraies annonces et vraies paies (`tests/equilibre.test.ts`), départ à 150 crédits. Les temps de route viennent de trajets roulés par le moteur physique (`tests/trajets.test.ts`), rallongés pour une conduite humaine. Le temps passé à charger ou atteler reste une estimation.

| Façon de jouer | Crédits par heure | Pick-up (240) | Camion (520) |
|---|---|---|---|
| Curieux, prend au hasard | 139 | 0,5 à 0,8 h | 2,5 à 3,1 h |
| Seul, au plus rentable | 156 | 0,5 à 0,7 h | 2,1 à 2,7 h |
| À deux | 236 | 0,4 h | 1,5 à 2,0 h |
| Toujours au même bourg | 67 | 0,9 à 1,1 h | 4,8 à 5,5 h |
| Départ sans crédit ni matériau | 170 | 1,3 à 1,9 h | 2,8 à 3,4 h |

Réglages : `packages/content/src/travaux.ts` (primes, usure, casse), `packages/world/src/travaux.ts` (annonces, distances), `apps/server/src/travaux.ts` (règles).

## Récolte et exploration (demande du 28/12/2026, à construire)

Une seule idée : **ce qu'on trouve loin permet d'aller plus loin.** Explorer → récolter → transformer → améliorer le convoi → atteindre une région plus dure, aux trouvailles plus rares.

**Récolte**
- Quatre matières d'abord : ferraille, bois, cuivre, tissu ; chacune n'entre que si elle sert à fabriquer quelque chose. Ensuite seulement verre, caoutchouc, huile, électronique, puis des matières rares propres à une région. Les « matériaux » actuels des sauvegardes sont conservés et restent utilisables.
- Gestes différents : ramasser, démonter une épave pièce par pièce, scier, couper, siphonner, pêcher, cueillir. Chacun a son outil, son animation, son bruit et sa durée courte.
- Une seule trousse, qui monte de niveau, plutôt qu'un outil par geste : elle va plus vite et ouvre des gisements nouveaux. Jamais de blocage : la première épave fouillée la donne.
- La place dans le véhicule et le poids comptent : c'est la galerie, la remorque ou la caravane qui fait gagner du temps.
- Le gisement repousse sur plusieurs heures, jamais sous les yeux de quelqu'un. Rester au même endroit rapporte moins parce que c'est vidé, et cela se voit : aucun malus caché.
- Transformation au garage ou dans un atelier mobile : pièces, meubles, peintures, outils. La revente attend la simulation de dix heures : sans prix chiffrés, elle pourrait écraser les travaux.

**Exploration**
- La carte se dévoile en roulant ; les lieux importants se devinent de loin (fumée, clocher, pylône, phare, lueur) au lieu d'être marqués.
- Lieux générés à trouver : granges fermées, caves, bunkers, mines, épaves en forêt, cabanes, bateaux échoués, tunnels abandonnés, îles. Chacun a une petite énigme de passage : clé, courant à rétablir, porte à dégager, treuil.
- Pistes en plusieurs étapes : photo ancienne, note, fréquence de CB, demi-carte ; elles mènent à un coffre ou à un véhicule rare à restaurer.
- Chaque région a ses trouvailles introuvables ailleurs (meubles, peintures, pièces, tenues) et sa page de collection au carnet.
- Butin des coffres personnel, pour qu'un monde partagé ne soit pas vidé par le premier passé ; objets posés dans le décor et épaves communs à tous.

**Garde-fous** : pas de personnage non joueur ; tout généré depuis la graine ; serveur seul juge ; aucune corvée obligatoire pour rouler ou rejoindre un ami ; pas de liste de tâches à l'écran ; à deux on gagne du temps, jamais une obligation.

**Mesures attendues** : une trouvaille intéressante toutes les 3 à 5 minutes de route, un premier outil amélioré avant 45 minutes, une nouvelle région utile toutes les 1 h 30 à 2 h, et dix heures simulées sans méthode écrasante.

**Tranche 1, relevés** (`tests/recolte-rythme.test.ts`, vraies routes, conduite et gestes remplacés par des durées ; grappes comptées à moins de 150 m) : sur le trajet d'essai, une grappe toutes les 5,3 minutes de route ; sur vingt trajets de 30 à 56 km, 3,1 à 3,5 minutes en moyenne, 16 au pire. Trousse d'atelier possible après 11 minutes sans compter la route. 43 matériaux par heure en récoltant tout, contre 180 pour la fouille des épaves tant qu'il en reste. `tests/recolte-acces.test.ts` refuse un gisement qu'on n'atteint pas à pied. Règles : `packages/content/src/recolte.ts`, `packages/world/src/gisements.ts`, `apps/server/src/recolte.ts`.
