# Quêtes ensemble : conception

Un papier de plus sur certains tableaux d'annonces, « à plusieurs ». Tiré de la graine et de la période comme les autres, le même pour tout le monde. Aucun personnage, aucune fenêtre : le papier, les caisses, la CB, le carnet, le GPS.

## L'équipe
- On décroche le papier, puis on invite un ami en ligne (où qu'iel soit) ou une personne à moins de 30 m. Rien ne se passe sans réponse : l'invitation tient deux minutes. Un blocage au téléphone la refuse. Six personnes au plus, une quête à la fois par personne.
- Personne ne commande. On rejoint à toute étape, on part quand on veut ; ce qu'on a fait reste acquis et se paie à la fin, même hors ligne. La quête s'arrête quand la dernière personne la quitte, ou après trois jours sans personne de l'équipe en jeu.
- Une seule avancée, tenue par le serveur, gardée dans la base à chaque étape.

## La part de chacun
Des points pour des actes, chacun compté une seule fois : charger une caisse (1), conduire un lot jusqu'à l'arrivée (2 par lot, au prorata du chemin gagné), décharger une caisse à l'arrivée (1), réussir un geste à deux (1 par personne). Six points donnent la prime entière ; en dessous, la part est au prorata ; zéro point, zéro crédit. Le total des points est fini : multiplier les comptes ne multiplie pas la paie. Être assis à côté ne donne rien ; copiloter paie par le geste et le chargement.

## Première quête : « Rallumer la ligne » (jouable)
1. **Charger.** Deux lots de deux caisses au pied du tableau : par exemple isolateurs et fusibles, visibles dans les caisses. Trajet de 4 à 8 km presque toujours autour du départ, plus long ailleurs ; la paie suit la longueur.
2. **Rouler.** Les deux lots ne voyagent pas dans le même convoi : la route d'une caisse ne compte pas si l'autre lot est à bord. À deux véhicules, un trajet. Avec un seul, deux trajets. Route réelle exigée, un saut ne compte pas.
3. **Rebrancher.** Au poste ou au phare, une personne à chaque lot, même geste dans les quatre secondes, trois fois. Toujours deux personnes différentes ; à trois, on se relaie.
4. **Paie** aussitôt, chacun sa part.

Caisse perdue, ou partie avec le véhicule d'une personne absente : des neuves au départ, leur route est à refaire.

## Deuxième quête : « La route effacée »
Sur certains tableaux, à la place de la première. Se fait seul ou à plusieurs.
1. **La feuille.** Un vrai papier, tenu à deux mains, avec un croquis au crayon tiré du monde généré : un repère (moulin, château d'eau, silo, clocher) vu d'un point précis d'une route. Ni nom, ni point au GPS, ni distance affichée. Dans la marge, un bâton par kilomètre à vol d'oiseau. Baisser les yeux rapproche la feuille.
2. **À plusieurs, une feuille chacun** : le croquis, le même repère vu d'une autre route avec la direction fléchée depuis l'étape d'avant, puis un plan des rues où le repère est une croix. Les feuilles se passent de main en main.
3. **« C'est ici ».** À pied, arrêté, la feuille en main, tourné comme le dessin, à moins de 15 m du point : l'endroit est trouvé, une autre feuille était cachée là. Sinon, non, toujours la même réponse. Deux ou trois étapes.
4. **Paie** : chaque étape où l'on était là (moins de 80 m) compte pour sa part, trois primes entières au plus par quête. Et une trouvaille tirée au hasard pour les personnes présentes à la dernière étape.

Jamais bloqué : une feuille de plus après 8, puis 18 minutes de jeu sur la même étape. Feuille perdue ou restée au loin : redessinée depuis le carnet, n'importe où. Le temps ne court que si quelqu'un de l'équipe est en jeu.

Le lieu à trouver ne quitte pas le serveur : le client ne reçoit que le dessin de la feuille qu'il a sous les yeux. Chaque point de vue est prouvé au tirage : le repère y occupe au moins 18 % de la hauteur de l'image, n'est pas caché, et l'on peut se garer à moins de 60 m. Ce calcul prend quelques secondes, dans un fil à part (`FilCroquis`) : les annonces ordinaires ne l'attendent pas. Il n'est fait qu'une fois par annonce. Si ce fil tombe, il se relance et les dessins sont refaits.

Le tirage dépend d'un secret du serveur, pas de la graine publique : connaître la carte ne donne pas la réponse, et le même village ne montre pas toujours le même endroit.

Un petit soleil dans un coin du dessin : l'endroit se reconnaît mal la nuit, mieux vaut y passer de jour.

## Ensuite
| Étape | À deux | Autrement |
|---|---|---|
| Convoi | deux lots, deux véhicules | deux trajets |
| Remorquage | une personne tracte, une dirige | par petits tronçons, calée entre deux |
| Porter lourd (attend le portage à deux) | chacun un bout | diable ou démontage |
| Copilote | le tracé n'est que sur le papier du copilote | arrêts pour lire |
| Relais de pièces | dépôt intermédiaire, un véhicule par tronçon | un tronçon après l'autre |
| Bac | une personne à chaque rive | deux gestes plus lents, avec la CB |

**Suites par région** : trois chapitres, chacun affiché là où finit le précédent, de plus en plus loin, dans le style du pays.

## Fichiers
« La route effacée » : `packages/content/src/route.ts` (types, règles), `packages/world/src/croquis/` (points de vue, dessin), `apps/server/src/route.ts` (règles tenues), `apps/client/src/render/entities/croquis.ts` (la feuille), `tests/route-regles.test.ts`, `tests/route-effacee.test.ts`.

« Rallumer la ligne » et l'équipe.
Nouveaux : `packages/content/src/quetes.ts` (types, points, paie), `packages/world/src/quetes.ts` (tirage), `apps/server/src/quetes.ts` (règles), `tests/quetes.test.ts`.
Modifiés, serveur et partagé : `content/src/index.ts`, `content/src/travaux.ts` (vue), `world/src/index.ts`, `world/src/travaux.ts` (deux fonctions exportées), `world/src/travaux-ailleurs.ts`, `world/src/travaux.fil.ts`, `protocol/src/index.ts`, `server/src/travaux.ts`, `partie.ts`, `actions.ts`, `valide.ts`, `etat.ts`, `departs.ts`, `portee.ts`, `corbeille.ts`.
Modifiés, client : `game/annonces.ts`, `game/game.ts`, `game/communication.ts`, `ui/suivi.ts`, `ui/panneaux.tsx`.
Base : une clé `quetes` dans la table `monde`, sans migration.
