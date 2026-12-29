# Serveur : dimensionnement et charge

Hypothèses fournies le 27/12/2026, à confirmer par des tests de charge, comparées au code et à une première mesure.

## Première mesure

`outils/charge.ts` : joueurs qui roulent, 2 modules chacun (fourgon et caravane), répartis sur une route, sans réseau ni base de données. Un seul fil d'exécution, Ryzen 9 5900X, machine déjà chargée par d'autres tâches. Un pas doit tenir sous 16,6 ms pour garder 60 Hz.

| Joueurs | Modules | Pas moyen | Pas p95 | Mémoire | Envoi par joueur, JSON |
|---|---|---|---|---|---|
| 10 | 20 | 2,8 ms | 3,7 ms | 360 Mo | 24 Ko/s |
| 30 | 60 | 5,7 ms | 7,8 ms | 427 Mo | 57 Ko/s |
| 60 | 120 | 8,7 ms | 11,9 ms | 410 Mo | 102 Ko/s |
| 120 | 240 | 14,2 ms | 19,1 ms | 461 Mo | 208 Ko/s |
| 200 | 400 | 26,3 ms | 38,6 ms | 411 Mo | 350 Ko/s |
| 30 en file serrée | 60 | 3,0 ms | 4,2 ms | 265 Mo | 298 Ko/s |

Limites : région provisoire, pas de sérialisation réseau réelle, pas de base, pas de longue durée, convois courts. La taille JSON surestime sans doute ce qui passe sur le réseau (Colyseus envoie du binaire).

Ce qu'on en retient :
- La simulation d'un monde tient dans **un seul fil** : la vitesse d'un cœur compte plus que leur nombre. Au-delà d'environ 60 à 100 joueurs, il faut répartir les secteurs entre plusieurs processus ; ajouter des cœurs seul ne sert à rien.
- La mémoire mesurée est très inférieure aux hypothèses ; elles restent une marge pour le grand monde et la base.

## Hypothèses de départ

| Joueurs simultanés | CPU | RAM | NVMe | Réseau |
|---|---|---|---|---|
| 5 à 10 | 4 vCPU | 8 Go | 50 Go | 500 Mbps |
| 10 à 30 | 6 vCPU | 12 Go | 100 Go | 1 Gbps |
| 30 à 60 | 8 cœurs dédiés | 32 Go | 150 Go | 1 Gbps |
| 60 à 150 | 16 cœurs dédiés | 64 Go | 250 Go | 1 Gbps |
| 150 à 300 | 24 cœurs dédiés | 96 Go | 500 Go | 2 Gbps |
| 300 à 500 | 32 cœurs dédiés | 128 Go | 1 To | 2 Gbps |
| 1 000+ | Cluster | 256 Go+ | 2 To+ | 5 Gbps |

Aucune carte graphique sur le serveur : tout le rendu se fait chez le joueur.

## Répartition des calculs

- Client seul : rendu, ombres, reflets, textures, particules, animations, ragdoll visuel.
- Client et serveur : terrain procédural, physique des véhicules et remorques, collisions, météo.
- Serveur seul : sauvegardes, économie, échanges, inventaires, validation des déplacements.

## Objectif et état

| Sujet | Objectif | Aujourd'hui |
|---|---|---|
| Physique serveur | 60 Hz | 60 Hz |
| Réseau, proche | 20 Hz jusqu'à 150 m | 20 Hz jusqu'à 160 m |
| Réseau, moyen | allégé de 150 à 500 m | 10 Hz de 160 à 450 m |
| Véhicules éloignés | 5 Hz de 500 m à 2 km | 1 Hz au-delà de 450 m, sans limite de distance |
| Au-delà de 2 km | l'essentiel, dont les amis à 1 Hz | 1 Hz pour qui partage sa position ; sinon rien au-delà de 800 à 900 m, ni la personne ni son convoi (`partage.ts`) |
| Secteurs | 512 × 512 m, en veille sans joueur | mise en veille des convois immobiles ; secteurs à faire avec le grand monde |
| Météo | toutes les 10 s | calculée des deux côtés depuis l'horloge, rien à envoyer ; à revoir pour la météo par région |
| Sauvegarde automatique | 30 s | 5 s, seulement ce qui a changé : on perd moins en cas de coupure |
| Transactions | immédiates | immédiates |
| Joueurs maximum | | 24 par défaut (`JOUEURS_MAX`) |
