# Se parler : proximité, CB, téléphone

## Commandes

| Action | Clavier | Doigt |
|---|---|---|
| Parler aux gens proches (tenir) | B | bouton micro |
| Parler dans la CB, assis dans un véhicule (tenir) | N | bouton CB |
| Écrire à voix haute | Entrée | bouton bulle, à pied |
| Téléphone | T | bouton téléphone |
| Poste de CB, messages tout faits | R, ou viser le poste et E ; molette : canal ; F : allumer, éteindre | pochette, Radio et gestes |

Les touches se changent dans Réglages. Échanger ses numéros : se regarder à moins de 4 m, E des deux côtés. Un numéro se compose aussi dans Contacts ; il n'ajoute la personne que chez soi.

## Règles

- **Proximité** : 25 m, 14 m à travers une cloison, 8 m entre deux véhicules fermés. Même véhicule ou porte ouverte : 25 m.
- **CB** : 40 canaux, canal 17 au départ. 3 km, ×1,5 par antenne, jusqu'à ×2 en hauteur. Une seule voix par canal et par zone, 30 s au plus. L'antenne se fabrique à l'atelier et se fixe à la main sur le véhicule.
- **Téléphone** : sans réseau, le message attend. Il part et arrive dès que chacun capte. La couverture tient dans une fonction, `apps/server/src/reseau.ts`, remplaçable par `brancherCouverture`. Elle suit les bourgs de la région, ou ceux du continent généré quand il est en service.

## Protections

- Le micro est coupé au départ ; le navigateur demande l'autorisation au premier usage. Il faut `https` ou `localhost`, sinon le navigateur refuse le micro.
- Les voix passent par le serveur du jeu, sans liaison directe ni service extérieur. Elles ne sont écrites nulle part.
- Couper vaut dans un sens. Bloquer vaut dans les deux, pour les trois moyens. Signaler bloque aussi et joint les derniers messages écrits, jamais de voix.
- Photos : JPEG de 64 à 1280 px et 300 Ko au plus, structure contrôlée, métadonnées retirées, servies aux seuls destinataires. Limite : le serveur ne peut pas prouver qu'un client modifié envoie une vraie photo du jeu. Le jeu, lui, n'offre aucun choix de fichier.

## Conservation

| Donnée | Durée |
|---|---|
| Messages | 90 jours, 300 par conversation |
| Photos | 30 jours, 60 par joueur |
| Signalements | 180 jours |
| Contacts, blocages | jusqu'à ce qu'on les retire |
| Voix, paroles écrites à voix haute | non enregistrées ; les 30 dernières paroles écrites restent en mémoire pendant la connexion, pour un éventuel signalement |

## Charge mesurée

`outils/charge-voix.ts`, 100 joueurs, 30 s, trames de 60 ms et 180 octets, machine déjà chargée par d'autres tâches. Le temps comprend le choix des auditeurs et la fabrication des trames, **pas l'envoi réseau**.

| Cas | Trames livrées par s | Sortie totale | Un cœur |
|---|---|---|---|
| 10 parlent, tous regroupés | 12 600 | 2,5 Mo/s | 0,4 % |
| 100 parlent, tous regroupés (pire cas) | 146 000 | 29 Mo/s | 3,9 % |
| CB, 1 parle, tous sur le canal | 1 650 | 0,33 Mo/s | 0,5 % |
| CB, 10 essaient ensemble, même canal | 2 150 | 0,43 Mo/s | 2,1 % |

Une personne entendue coûte environ 3,3 Ko/s à celle qui écoute. Pour 100 joueurs, compter 0,3 à 2,5 Mo/s en sortie selon les regroupements. Le pire cas, cent voix dans un rayon de 25 m, demanderait une limite du nombre de voix par auditeur ; elle n'existe pas encore.
