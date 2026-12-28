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

Autres travaux menés jusqu'à la paie, en sautant une partie de la route : charge lourde (25 crédits), photo (20), réparation (25), convoi à deux (46 et 32).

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
