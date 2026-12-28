# Sons de ROADER

Plan fourni le 27/12/2026. **Première version : 80 à 120 sons bien choisis** ; objectif à terme, environ 1 070.

## État

Le jeu joue 218 enregistrements réels du domaine public (CC0, tirés de FSD50K), en deux formats : 3,53 Mo en Opus et 3,56 Mo en AAC. Le moteur audio est dans `apps/client/src/audio/` ; les sons calculés de `apps/client/src/game/audio.ts` ne servent plus que de secours, et pour la radio. Chaque fichier a sa ligne dans `assets/sons/registre.json`. Les niveaux, l'absence de saturation et le branchement sont mesurés, mais personne n'a encore écouté le résultat : voir `docs/ECOUTE.md`.

Mesures du 28/12/2026, rendu hors ligne : 49 scènes sans saturation, silence ni raccord audible au relevé ; un trajet de 5 minutes d'un seul tenant sort à −16,9 LUFS, crête à −2,6 dBFS. Le ralenti a été baissé (−18,6 → −21,8 LUFS) : il couvrait l'ambiance à l'arrêt. Les gestes de récolte (ramasser, scier, démonter) et leurs quatre bruits de gain culminent à −2,8 dBFS.

## Règles de licence, lues à la source le 27/12/2026

| Source | Usage dans le jeu | Conditions |
|---|---|---|
| Sonniss GDC, licence 2.0 du 27/08/2026 | oui, commercial compris, sans crédit | interdit de fournir les sons en tant que sons, et d'entraîner une IA |
| BigSoundBank | oui, équivalent CC0 | vérifier la mention « Free and Royalty Free » sur chaque son |
| Freesound | selon le son : CC0 oui, BY avec crédit, **BY-NC refusé** | compte nécessaire pour télécharger |
| Pixabay | oui, sans crédit | pas de distribution du son seul, pas de copie en masse |

- Un jeu dans un navigateur envoie ses fichiers au joueur. Les licences n'en parlent pas directement : par prudence, les sons sont montés, mélangés et regroupés en paquets, jamais proposés un par un ni listés.
- Chaque son a sa ligne dans un registre : fichier, source, auteur, licence, date, modifications. Sans ligne, il n'entre pas dans le jeu.
- Pas d'imitation de marque : klaxons, jingles et signatures sonores sont originaux.

## 1. Où récupérer les sons ?

| Ressource | Utilisation |
|---|---|
| Sonniss | Bruitages professionnels, moteurs, mécanique |
| Freesound | Ambiances naturelles et objets du quotidien |
| Pixabay | Bruitages divers |
| Enregistrements personnels | Portières, interrupteurs, mobilier |
| Génération audio IA | Sons spécifiques et identité sonore |
| Audacity | Découpage, nettoyage et création de boucles |


Sonniss est particulièrement intéressant : plus de 200 Go de bruitages dans ses archives gratuites, utilisables notamment dans des jeux commerciaux. SONNISS


Pour les autres banques, il faudra vérifier les licences de chaque fichier.

## 2. Les sons des moteurs


C'est probablement la partie la plus technique.


Pour chaque motorisation, je prévoirais plusieurs enregistrements :
```
audio/vehicles/diesel_4cyl/
├── startup.ogg
├── shutdown.ogg
├── idle.ogg
├── load_1500.ogg
├── load_2500.ogg
├── load_3500.ogg
├── load_4500.ogg
├── offload_1500.ogg
├── offload_2500.ogg
├── offload_3500.ogg
├── turbo.ogg
├── transmission.ogg
└── exhaust.ogg
```


Le moteur audio mélangera dynamiquement ces pistes selon :
- Le régime moteur.
- La pression sur l'accélérateur.
- Le rapport engagé.
- La charge du véhicule.
- La pente de la route.
- Les modifications mécaniques.
- La position du joueur.

Par exemple, une petite voiture qui tracte cinq caravanes dans une montée devra véritablement donner l'impression de souffrir.

## 3. Tous les sons à prévoir


### 🚗 Véhicules

- Démarrage et arrêt du moteur.
- Passage des vitesses.
- Embrayage.
- Turbo et échappement.
- Frein moteur.
- Frein à main.
- Dérapages et patinages.
- Crissements des freins.
- Suspensions et amortisseurs.
- Klaxons personnalisables.
- Collisions selon les matériaux.
- Refroidissement du moteur après l'arrêt.

### 🛣️ Routes et conduite

- Pneus sur asphalte sec.
- Pneus sur asphalte mouillé.
- Gravier, terre, sable, neige et boue.
- Passage dans les flaques.
- Bandes rugueuses.
- Nids-de-poule.
- Joints de dilatation des ponts.
- Gravillons sous le châssis.
- Vent aérodynamique.
- Résonance dans les tunnels.
- Passage à proximité d'un autre véhicule.

### 🚐 Habitacle et caravanes

- Clignotants.
- Ceinture de sécurité.
- Interrupteurs.
- Ventilation et climatisation.
- Essuie-glaces.
- Ouverture des fenêtres.
- Ouverture et fermeture des portières.
- Vibrations du tableau de bord.
- Grincement des meubles.
- Vaisselle qui s'entrechoque.
- Bouteilles qui roulent.
- Tiroirs mal fermés.
- Rideaux qui bougent.
- Pluie sur le toit métallique.
- Craquement du lit.
- Réfrigérateur et équipements électriques.

### 🔗 Remorques

- Verrouillage de l'attelage.
- Chaînes métalliques.
- Câbles et sangles.
- Grincement des articulations.
- Freinage des remorques.
- Chargement qui se déplace.
- Déploiement des béquilles.
- Ouverture des rampes.
- Auvents qui claquent au vent.

### 🌍 Environnement

- Vent dans les arbres.
- Oiseaux et insectes en ambiance sonore.
- Grillons nocturnes.
- Rivières et cascades.
- Vagues sur les berges.
- Orages et tonnerre distant.
- Pluie sur différentes surfaces.
- Tempêtes de sable.
- Vent dans les canyons.
- Échos en montagne.
- Grésillement des éclairages.
- Bourdonnement des transformateurs.
- Éoliennes et installations mécaniques.

### 🧍 Personnages et interactions

- Pas selon les surfaces.
- Respiration après une course.
- Frottement des vêtements.
- Sauts et réceptions.
- Manipulation des objets.
- Utilisation des outils.
- Montage et démontage des pièces.
- Chutes humoristiques.
- Sons spécifiques aux accessoires.
- Chat vocal de proximité.

## 4. Les technologies audio


Je développerais notre propre système audio autour de Web Audio API, intégré à Babylon.js.
| Technologie | Fonction |
|---|---|
| Web Audio API | Moteur audio |
| PannerNode | Spatialisation 3D |
| GainNode | Volume dynamique |
| BiquadFilterNode | Isolation acoustique |
| ConvolverNode | Réverbération |
| AudioBufferSourceNode | Boucles et variation du régime moteur |
| AudioWorklet | Traitements audio personnalisés |
| WebRTC | Chat vocal de proximité |
| FFmpeg | Conversion et compression |
| WAV | Fichiers sources |
| Opus / Vorbis / AAC | Diffusion selon compatibilité navigateur |


Web Audio permet notamment de modifier la vitesse de lecture, de spatialiser les sources et d'appliquer des filtres pour simuler l'isolation d'un habitacle. MDN

## 5. Les effets audio immersifs


C'est vraiment là que je pousserais le réalisme.
| Situation | Comportement sonore |
|---|---|
| Tu ouvres ta fenêtre | Le vent et les bruits extérieurs deviennent plus présents |
| Tu entres dans un tunnel | Le moteur résonne sur les parois |
| Tu fermes ta portière | Les hautes fréquences extérieures sont atténuées |
| Un ami te dépasse | Effet Doppler et déplacement spatial du son |
| Tu entres dans ta caravane | Le moteur devient sourd et distant |
| Tu ajoutes de l'isolation | L'habitacle devient réellement plus silencieux |
| Tu changes ton échappement | La signature sonore du moteur change |
| Tu traverses un pont | Le roulement des roues résonne différemment |
| Tu entends un orage éloigné | Le tonnerre arrive après l'éclair |
| Tu freines brutalement | Les objets mal rangés s'entrechoquent derrière toi |

## 6. Combien de sons au total ?


Voici le volume que je viserais à terme.
| Catégorie | Nombre estimé |
|---|---|
| Motorisations | 250 |
| Mécanique automobile | 100 |
| Pneus et surfaces | 80 |
| Habitacles | 100 |
| Caravanes et mobilier | 150 |
| Environnement | 150 |
| Météo | 60 |
| Personnages | 80 |
| Interfaces | 40 |
| Effets humoristiques | 60 |
| Total | 1 070 sons |


Pour une première version jouable, 80 à 120 sons bien choisis pourraient déjà produire une ambiance convaincante.
