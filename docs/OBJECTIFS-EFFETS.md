# Objectifs d'effets et de simulation

Liste fournie le 27/12/2026, comparée au code le 28/12/2026 au matin. ✅ présent, 🟠 partiel, ⬜ absent. Les couleurs 🟢 🟡 🔴 sont les priorités d'origine.
Bilan : 184 présents, 21 partiels, 124 absents. Priorités 🟢 : 103 présentes, 4 partielles, 1 absentes.

**Ce sont des objectifs de développement à tester**, y compris les distances de vue et les images par seconde. Certains effets avancés n'existent pas dans Babylon.js et demanderont nos propres shaders.
Méthode : mesurer avant et après chaque effet, sur chaque profil. S'il coûte trop de fluidité, il est allégé, réservé aux profils hauts ou abandonné. Tout mouvement de caméra artificiel reste désactivable.

## 1. Éclairage et lumière

- ✅ 🟢 PBR (Physically Based Rendering) — Réaction réaliste des matériaux à la lumière.
- ✅ 🟢 HDR — Gestion des fortes différences de luminosité.
- ✅ 🟢 Image-Based Lighting (IBL) — Éclairage des objets par leur environnement.
- ✅ 🟢 Dynamic Lighting — Éclairage dynamique en temps réel.
- ✅ 🟢 Day/Night Cycle — Cycle jour/nuit progressif.
- ✅ 🟢 Dynamic Sun Position — Déplacement réaliste du soleil.
- ✅ 🟢 Tone Mapping ACES — Rendu cinématographique des couleurs.
- ✅ 🟢 Auto Exposure — Adaptation de la luminosité en entrant dans un tunnel.
- ⬜ 🟡 Global Illumination — Simulation des rebonds de lumière.
- ⬜ 🟡 Light Probes — Échantillonnage de l'éclairage indirect.
- ✅ 🟡 Emissive Materials — Matériaux lumineux pour les écrans et enseignes.
- ⬜ 🟡 God Rays — Rayons du soleil traversant les arbres.
- ⬜ 🟡 Volumetric Lighting — Lumière visible dans la brume et la poussière.
- ⬜ 🔴 Screen Space Global Illumination (SSGI) — Éclairage indirect dynamique calculé depuis l'image.

## 2. Ombres

- ✅ 🟢 Dynamic Shadows — Ombres dynamiques.
- ✅ 🟢 Cascaded Shadow Maps (CSM) — Ombres détaillées sur de grandes distances.
- ✅ 🟢 Soft Shadows — Bords d'ombres adoucis.
- ✅ 🟢 Contact Shadows — Ombres précises entre les objets et le sol. *(une ombre douce sous chaque véhicule, même sans soleil ; rien sous les objets)*
- ✅ 🟢 Ambient Occlusion (AO) — Assombrissement naturel des recoins. *(recoins assombris à l'écran, ailleurs dans les textures et les sommets)*
- ✅ 🟡 SSAO — Occlusion ambiante calculée à l'écran. *(deux passes propres au jeu, rayon de 10 à 34 cm ; coupée avec « Ombres douces sous les véhicules et dans les recoins »)*
- ⬜ 🟡 PCSS — Ombres dont la douceur varie selon la distance.
- ✅ 🟡 Self Shadowing — Ombres des pièces sur leur propre véhicule.
- ⬜ 🟡 Cloud Shadows — Ombres des nuages sur le paysage.
- ⬜ 🔴 GTAO — Occlusion ambiante avancée.

## 3. Reflets

- ✅ 🟢 Environment Mapping — Reflets de l'environnement.
- ⬜ 🟢 Reflection Probes — Reflets adaptés à chaque zone. *(une seule sonde, celle du ciel)*
- ✅ 🟢 Fresnel Effect — Reflets variant selon l'angle de vue.
- ✅ 🟢 Clear Coat — Vernis réaliste des carrosseries.
- ⬜ 🟡 Dynamic Cubemaps — Reflets actualisés autour du véhicule.
- ⬜ 🟡 Screen Space Reflections (SSR) — Reflets sur les routes mouillées et carrosseries.
- ✅ 🟡 Planar Reflections — Reflets précis sur l'eau et les miroirs.
- ✅ 🟡 Roughness-Based Reflections — Reflets flous ou nets selon la matière.
- ✅ 🟡 Real-Time Mirrors — Rétroviseurs réellement fonctionnels.
- ⬜ 🔴 Multi-Bounce Reflections — Simulation de réflexions successives sur certaines surfaces.

## 4. Textures et matériaux

- ✅ 🟢 Normal Mapping — Relief visuel des surfaces.
- ✅ 🟢 Roughness Maps — Rugosité.
- ✅ 🟢 Metallic Maps — Propriétés métalliques.
- ✅ 🟢 Ambient Occlusion Maps — Ombres intégrées aux matériaux.
- 🟠 🟢 Detail Maps — Microdétails visibles de près. *(sols et tôles gardent du détail de près, pas les autres objets)*
- ✅ 🟢 Anisotropic Filtering — Netteté des routes dans la distance.
- ✅ 🟢 Texture Blending — Transitions naturelles entre les matériaux.
- ⬜ 🟡 Parallax Occlusion Mapping — Profondeur simulée des pierres, briques et sols.
- ✅ 🟡 Triplanar Mapping — Textures naturelles sur les montagnes et falaises.
- ✅ 🟡 Procedural Dirt — Salissures procédurales. *(rouille, crasse et poussière des carrosseries)*
- ⬜ 🟡 Edge Wear — Usure des arêtes.
- ⬜ 🟡 Micro Scratches — Microrayures sur les carrosseries et vitres.
- ⬜ 🟡 Anisotropy — Reflets directionnels du métal brossé.
- 🟠 🟡 Sheen — Reflets spécifiques des tissus et velours. *(vêtements seulement)*
- ⬜ 🟡 Subsurface Scattering — Diffusion de lumière dans la peau et les matières translucides.
- ⬜ 🔴 Displacement Mapping — Déformation réelle de certaines surfaces.

## 5. Ciel et atmosphère

- ✅ 🟢 Ciel procédural dynamique.
- ✅ 🟢 Lever et coucher du soleil.
- ✅ 🟢 Brouillard atmosphérique.
- ✅ 🟢 Perspective atmosphérique sur les montagnes éloignées.
- ✅ 🟢 Évolution des couleurs du ciel selon l'heure.
- ✅ 🟢 Ciel étoilé.
- ✅ 🟡 Diffusion de Rayleigh et de Mie.
- ✅ 🟡 Nuages dynamiques multicouches.
- ⬜ 🟡 Brouillard volumétrique.
- ✅ 🟡 Brouillard localisé dans les vallées. *(au petit matin et sous la pluie)*
- ⬜ 🟡 Brume matinale au-dessus des lacs.
- ✅ 🟡 Phases de la lune. *(cycle de huit jours de jeu)*
- 🟠 🟡 Voie lactée dans les régions isolées. *(visible partout la nuit, sans tenir compte des villes)*
- ⬜ 🟡 Pollution lumineuse autour des villes.
- ✅ 🟡 Étoiles filantes occasionnelles. *(les mêmes pour tous les joueurs)*
- ⬜ 🔴 Nuages volumétriques en ray marching.
- ⬜ 🔴 Aurores boréales dans les régions nordiques.

## 6. Météo dynamique

- ✅ 🟢 Pluie légère, moyenne et torrentielle. *(intensité continue, quatre vitesses d'essuie-glaces)*
- ✅ 🟢 Neige dynamique. *(la pluie devient neige là où l'air est froid, et le sol blanchit par plaques)*
- ✅ 🟢 Vent variable. *(des rafales traversent l'herbe, les arbres et la pluie)*
- ✅ 🟢 Orages et éclairs. *(partagés entre joueurs)*
- ✅ 🟢 Routes progressivement mouillées.
- ✅ 🟢 Transition progressive entre les météos.
- ✅ 🟡 Formation de flaques d'eau.
- ✅ 🟡 Évaporation progressive après la pluie.
- 🟠 🟡 Accumulation de neige. *(sol, bas-côtés et chaussée blanchissent avec l'averse ; ni épaisseur, ni objets)*
- 🟠 🟡 Fonte de la neige. *(la neige fraîche s'efface quand le sol sèche ; pas de boue ni de ruissellement)*
- ⬜ 🟡 Formation de verglas.
- ⬜ 🟡 Grêle.
- ⬜ 🟡 Tempêtes de sable.
- ⬜ 🟡 Feuilles transportées par le vent.
- ✅ 🟡 Arc-en-ciel selon la position du soleil. *(à l'opposé du soleil quand l'averse s'en va)*
- ⬜ 🟡 Ondulations thermiques au-dessus du bitume.
- 🟠 🟡 Différences météorologiques entre les régions. *(neige en pays froid, orages locaux ; la pluie reste la même partout)*
- ⬜ 🟡 Fronts météorologiques visibles au loin.
- ⬜ 🔴 Accumulation dynamique de neige sur chaque objet.
- ⬜ 🔴 Simulation locale des écoulements d'eau.

## 7. Eau, lacs et rivières

- ✅ 🟢 Ondulations de surface.
- ✅ 🟢 Reflets du ciel.
- ✅ 🟢 Transparence selon la profondeur.
- ✅ 🟢 Variation naturelle des couleurs.
- ⬜ 🟡 Réfraction sous l'eau.
- 🟠 🟡 Écume sur les berges.
- ⬜ 🟡 Courants visibles dans les rivières.
- 🟠 🟡 Vagues influencées par le vent.
- ✅ 🟡 Impacts des gouttes de pluie.
- ✅ 🟡 Éclaboussures au passage des véhicules.
- ✅ 🟡 Remous derrière les roues.
- ⬜ 🟡 Rochers humides au bord de l'eau.
- ⬜ 🟡 Caustiques lumineuses sous l'eau.
- ⬜ 🔴 Simulation des vagues autour des objets mobiles.

## 8. Végétation et environnement

- ✅ 🟢 Herbe animée par le vent.
- ✅ 🟢 Branches et feuillages animés.
- ✅ 🟢 Variation procédurale des couleurs.
- ✅ 🟢 Variation de taille et d'orientation des arbres.
- ✅ 🟢 Transitions naturelles entre les biomes. *(huit frontières regardées depuis la route ; seule saline et volcan garde trop de feuillus verts)*
- ⬜ 🟡 Herbe qui se couche sous les roues.
- ⬜ 🟡 Végétation réagissant au passage du joueur.
- ⬜ 🟡 Feuilles mortes au sol.
- ⬜ 🟡 Pollen en suspension.
- ⬜ 🟡 Poussière visible dans les rayons lumineux.
- 🟠 🟡 Petits cailloux déplacés par les pneus. *(projetés, mais ceux du décor ne bougent pas)*
- ⬜ 🟡 Branches souples au contact du véhicule.
- ⬜ 🟡 Gouttes d'eau sur les feuilles.
- ⬜ 🟡 Végétation humide après la pluie.
- ⬜ 🟡 Changement progressif des saisons.
- ✅ 🟡 Rafales de vent traversant les champs. *(la pluie penche avec elles)*
- ⬜ 🔴 Déformation persistante de certaines zones de végétation.

## 9. Physique des véhicules

- ✅ 🟢 Suspensions indépendantes.
- ✅ 🟢 Compression et détente des amortisseurs.
- ✅ 🟢 Transfert de masse au freinage.
- ✅ 🟢 Roulis dans les virages.
- ✅ 🟢 Tangage à l'accélération.
- ✅ 🟢 Adhérence différente selon les surfaces.
- ✅ 🟢 Couple moteur et courbe de puissance. *(le diesel pousse tôt, l'essence dans les tours, l'électrique toujours pareil)*
- 🟠 🟢 Boîte automatique et manuelle. *(chaque boîte a ses rapports, passés tout seuls ; pas de passage à la main)*
- ✅ 🟢 Frein moteur. *(plus fort en petit rapport et à haut régime, nul moteur muet)*
- ✅ 🟢 Patinage des roues.
- ✅ 🟢 Sous-virage et survirage.
- ✅ 🟢 Centre de gravité dynamique. *(il suit la place du chargement, dans des bornes sûres)*
- ✅ 🟢 Influence du poids du chargement. *(le poids et sa place)*
- ⬜ 🟡 Déformation visuelle des pneus au contact du sol.
- ⬜ 🟡 Influence de la pression des pneus.
- ⬜ 🟡 Aquaplaning simplifié.
- ⬜ 🟡 Influence du vent latéral.
- ✅ 🟡 Résistance aérodynamique.
- ⬜ 🟡 ABS et antipatinage.
- ⬜ 🟡 Différentiels.
- ⬜ 🟡 Vibrations du moteur au ralenti.
- ✅ 🟡 Influence des modifications mécaniques. *(moteur, boîte, radiateur et organes changent la conduite)*
- ⬜ 🟡 Déformation légère des carrosseries lors des impacts.

## 10. Effets extérieurs des véhicules

- ✅ 🟢 Rotation et braquage des roues.
- ✅ 🟢 Feux de freinage.
- ✅ 🟢 Clignotants et warnings.
- ✅ 🟢 Feux de recul.
- ✅ 🟢 Phares dynamiques projetant sur la route.
- ✅ 🟢 Traces de freinage.
- ✅ 🟢 Nuages de poussière. *(teinte et quantité selon le sol, rien sur sol détrempé)*
- ✅ 🟢 Projections d'eau. *(brume et gouttes derrière les roues dès 30 km/h)*
- ✅ 🟡 Fumée d'échappement selon le moteur. *(noire, bleue ou blanche ; la noire reste discrète ; pot démonté, la fumée part sous le plancher mais la pièce ne disparaît pas à l'image)*
- ✅ 🟡 Vapeur d'échappement par temps froid.
- ⬜ 🟡 Chaleur déformant l'air derrière l'échappement. *(laissé de côté : il faut recopier l'image entière avant de la déformer)*
- 🟠 🟡 Accumulation progressive de boue. *(la caisse se salit en roulant, sans relief ni teinte propre au terrain)*
- ✅ 🟡 Accumulation de poussière.
- ⬜ 🟡 Neige sur le toit.
- ⬜ 🟡 Eau ruisselant sur la carrosserie.
- ✅ 🟡 Traces de pneus dans la neige. *(voies de roues usées sur la chaussée, sans creux)*
- ✅ 🟡 Gravillons projetés.
- ⬜ 🟡 Garde-boue souples.
- ⬜ 🟡 Antennes oscillantes.
- ⬜ 🟡 Sangles de chargement vibrantes.
- ⬜ 🟡 Drapeaux et accessoires soumis au vent.
- 🟠 🟡 Rayures et bosses persistantes après les accidents solo.
- ✅ 🟡 Effets de lavage progressif. *(la pluie rince la caisse, plus vite en roulant)*

## 11. Pare-brise et vitres


Pour ROADER, c'est une des parties les plus importantes puisque le jeu est exclusivement en FPS.
- ✅ 🟢 Transparence réaliste.
- ✅ 🟢 Reflets subtils du tableau de bord. *(de jour, dans le bas du pare-brise)*
- ✅ 🟢 Gouttes de pluie individuelles.
- ✅ 🟢 Essuie-glaces fonctionnels.
- ✅ 🟢 Plusieurs vitesses de balayage.
- ⬜ 🟡 Fusion des gouttes entre elles.
- ✅ 🟡 Gouttes qui remontent avec la vitesse.
- 🟠 🟡 Déplacement de l'eau selon le vent. *(selon la vitesse, pas selon le vent de côté)*
- ✅ 🟡 Zones réellement nettoyées par les essuie-glaces.
- 🟠 🟡 Traces résiduelles après balayage.
- ✅ 🟡 Buée intérieure. *(pare-brise seulement)*
- ✅ 🟡 Désembuage progressif. *(moteur tournant ou vitre ouverte)*
- ⬜ 🟡 Givre matinal.
- ⬜ 🟡 Impacts d'insectes.
- ⬜ 🟡 Projections de boue par les véhicules précédents.
- ⬜ 🟡 Lave-glace fonctionnel.
- ⬜ 🟡 Légères imperfections du verre.
- ⬜ 🟡 Réfraction de la lumière dans les gouttes.
- ⬜ 🟡 Reflets des phares des autres joueurs sur le verre humide.

## 12. Intérieur et habitacle

- ✅ 🟢 Compteurs analogiques animés.
- ✅ 🟢 Écrans numériques fonctionnels. *(navigateur et téléphone)*
- ✅ 🟢 Volant synchronisé avec les roues.
- 🟠 🟢 Pédales et levier de vitesse animés. *(le levier suit les rapports, les pédales sont fixes)*
- 🟠 🟢 Portières et vitres fonctionnelles. *(vitres avant ouvrantes ; les portières ne s'ouvrent pas encore pour monter)*
- ✅ 🟢 Éclairage intérieur.
- ✅ 🟢 Ombres provenant de l'extérieur.
- ⬜ 🟡 Éclairage des boutons de nuit.
- ⬜ 🟡 Voyants de démarrage du véhicule.
- ⬜ 🟡 Boutons et interrupteurs manipulables.
- ⬜ 🟡 Clés qui bougent dans le contact.
- ⬜ 🟡 Porte-clés oscillant dans les virages.
- ⬜ 🟡 Objets suspendus au rétroviseur.
- ⬜ 🟡 Vibrations des plastiques.
- ⬜ 🟡 Balancement des rideaux.
- ⬜ 🟡 Déplacement des objets non attachés.
- ⬜ 🟡 Liquide qui bouge dans les verres.
- ⬜ 🟡 Coussins légèrement déformables.
- ⬜ 🟡 Tiroirs qui s'ouvrent lors d'un freinage s'ils sont mal fermés.
- ⬜ 🟡 Lumière traversant les stores.
- ⬜ 🟡 Poussière dans les faisceaux lumineux.
- ✅ 🟡 Adaptation acoustique selon les matériaux intérieurs.

## 13. Remorques et caravanes

- ✅ 🟢 Articulations physiques indépendantes.
- ✅ 🟢 Inertie de chaque remorque.
- ✅ 🟢 Influence du poids sur le véhicule tracteur.
- ✅ 🟢 Propagation du freinage.
- ✅ 🟢 Balancement latéral.
- ✅ 🟢 Inclinaison indépendante selon le terrain.
- ✅ 🟢 Mise en portefeuille.
- ✅ 🟢 Synchronisation des feux.
- ⬜ 🟡 Câbles électriques souples.
- ⬜ 🟡 Chaînes d'attelage animées.
- ⬜ 🟡 Jeu mécanique dans les articulations.
- ✅ 🟡 Grincement des attaches.
- ⬜ 🟡 Déplacement du chargement.
- ⬜ 🟡 Influence du vent sur les caravanes.
- 🟠 🟡 Stabilisation par les béquilles.
- ⬜ 🟡 Auvents animés par le vent.
- ⬜ 🟡 Mouvement des meubles et objets libres.
- 🟠 🟡 Oscillation de l'ensemble après un arrêt brutal.

## 14. Caméra FPS

- ✅ 🟢 Champ de vision réglable.
- ✅ 🟢 Regard libre.
- ✅ 🟢 Stabilisation de l'horizon.
- ✅ 🟢 Position de conduite ajustable.
- ✅ 🟢 Mouvements naturels de la tête.
- ✅ 🟡 Léger recul lors d'une accélération. *(5 cm au plus, coupé par « Mouvements de caméra »)*
- ✅ 🟡 Projection vers l'avant au freinage. *(7 cm et 1° au plus)*
- ✅ 🟡 Inclinaison dans les virages. *(4,5 cm et 1° au plus)*
- ✅ 🟡 Vibrations dépendantes du revêtement. *(moins de 3 mm sur route, 4 mm sur gravier ou terre)*
- ✅ 🟡 Secousses lors du passage dans un nid-de-poule. *(3 cm au plus)*
- ✅ 🟡 Respiration très légère à pied. *(3 mm, 9 mm après une course)*
- ✅ 🟡 Balancement naturel pendant la marche.
- ✅ 🟡 Regard vers les rétroviseurs.
- ✅ 🟡 Possibilité de se pencher par la fenêtre. *(vitre baissée, tête tournée vers elle)*
- ✅ 🟡 Variation légère du FOV à grande vitesse. *(rien sous 60 km/h, 4° à 150)*
- ⬜ 🟡 Animation de montée et de descente du véhicule.

Tous les mouvements artificiels de caméra devront être réglables ou désactivables pour éviter le mal des transports.

## 15. Personnages et animations

- ✅ 🟢 Corps visible en regardant vers le bas.
- ✅ 🟢 Mains sur le volant.
- ✅ 🟢 Inverse Kinematics (IK). *(mains sur le volant, les poignées et les objets)*
- ✅ 🟢 Synchronisation des mouvements en multijoueur.
- ✅ 🟢 Ragdoll physique.
- ✅ 🟡 Placement automatique des pieds sur le terrain.
- ✅ 🟡 Adaptation des mains aux poignées.
- ⬜ 🟡 Animation de passage des vitesses.
- ✅ 🟡 Mouvement des yeux.
- ✅ 🟡 Clignement des paupières.
- ✅ 🟡 Expressions faciales.
- 🟠 🟡 Synchronisation labiale avec le chat vocal. *(la bouche bouge en parlant, sans suivre la voix)*
- ⬜ 🟡 Vêtements réagissant au vent.
- ⬜ 🟡 Cheveux et accessoires souples.
- ⬜ 🟡 Empreintes de pas.
- ⬜ 🟡 Traces de boue sur les chaussures.
- ✅ 🟡 Animation de récupération après une chute.
- ⬜ 🟡 Physique exagérée des accessoires humoristiques.

## 16. Post-traitement graphique

- ✅ 🟢 Anti-aliasing FXAA ou MSAA selon le moteur de rendu.
- ✅ 🟢 Color Grading. *(heure, pluie, froid et teinte propre à chaque pays, mêlée à la frontière)*
- ✅ 🟢 Tone Mapping.
- ✅ 🟢 Correction gamma.
- ⬜ 🟡 TAA avec gestion des images fantômes.
- ✅ 🟡 Bloom très subtil.
- ⬜ 🟡 Motion Blur par objet, facultatif.
- ⬜ 🟡 Lens Flare discret.
- ⬜ 🟡 Vignettage extrêmement léger.
- ⬜ 🟡 Depth of Field pour le mode photo.
- 🟠 🟡 Netteté adaptative.
- ⬜ 🟡 Balance des blancs dynamique.
- ⬜ 🔴 Reconstruction temporelle de l'image.
- ⬜ 🔴 Upscaling temporel avancé.

J'éviterais l'aberration chromatique prononcée, le grain cinématographique permanent et le flou excessif.

## 17. Immersion sonore

- ✅ 🟢 Audio spatial 3D.
- ✅ 🟢 Effet Doppler.
- ✅ 🟢 Bruit moteur selon le régime et la charge.
- ✅ 🟢 Bruit des pneus selon le revêtement.
- ✅ 🟢 Vent selon la vitesse.
- ✅ 🟢 Bruit différent avec les fenêtres ouvertes.
- ✅ 🟢 Pluie sur le pare-brise.
- ✅ 🟢 Pluie sur le toit métallique de la caravane.
- ✅ 🟡 Réverbération dans les tunnels.
- ✅ 🟡 Échos dans les canyons.
- 🟠 🟡 Atténuation sonore derrière les murs. *(le chat vocal seulement)*
- ✅ 🟡 Isolation acoustique de l'habitacle.
- ✅ 🟡 Grincements de suspension.
- ✅ 🟡 Claquements des attelages.
- ✅ 🟡 Bruit des objets dans les placards.
- ✅ 🟡 Craquements du mobilier.
- ✅ 🟡 Son des gravillons sous le châssis.
- ✅ 🟡 Sifflement du turbo.
- ✅ 🟡 Refroidissement du moteur après l'arrêt.
- ✅ 🟡 Tonnerre décalé selon la distance.
- ✅ 🟡 Ambiances naturelles propres à chaque biome.
- ✅ 🟡 Chat vocal de proximité avec occlusion.
- ✅ 🟡 Radio légèrement perturbée dans certaines zones.

## 18. Monde vivant sans PNJ

- ⬜ Fumée provenant des cheminées automatiques.
- ✅ Éclairage public selon la luminosité.
- ⬜ Enseignes lumineuses défectueuses.
- ⬜ Feux de circulation fonctionnels.
- ⬜ Panneaux routiers réfléchissants.
- ⬜ Drapeaux animés.
- ⬜ Éoliennes fonctionnelles.
- ⬜ Barrages et écluses animés.
- ✅ Bacs automatiques.
- ⬜ Portes de garage fonctionnelles.
- ✅ Flaques qui disparaissent progressivement.
- ⬜ Traces récentes des autres joueurs.
- ⬜ Garages éclairés lorsqu'un joueur les utilise.
- ⬜ Déchets légers emportés par le vent.
- ⬜ Machines industrielles automatisées.
- ⬜ Réaction des installations aux conditions météo.
- ⬜ Traces persistantes des précédentes expéditions.

## 19. Optimisations indispensables


Pour pouvoir faire tourner tout ça dans un navigateur :
- ✅ LOD — Plusieurs niveaux de détail par objet.
- ⬜ HLOD — Regroupement des bâtiments et objets éloignés.
- ✅ Frustum Culling — Élimination des objets hors caméra.
- ⬜ Occlusion Culling — Élimination des objets cachés.
- ✅ GPU Instancing — Affichage optimisé des objets répétitifs.
- ✅ Impostors — Représentations simplifiées des objets très éloignés.
- ⬜ Texture Streaming — Chargement progressif des textures.
- ✅ World Streaming — Chargement progressif du monde.
- ✅ Dynamic Resolution Scaling — Résolution adaptative.
- ⬜ KTX2 / Basis Universal — Compression des textures.
- ⬜ Meshopt — Compression et optimisation des géométries.
- ✅ Web Workers — Calculs en arrière-plan.
- ✅ Object Pooling — Réutilisation des particules et objets.
- ✅ Floating Origin — Précision des coordonnées dans un monde immense.
- ✅ Adaptive Quality — Adaptation automatique de la qualité graphique.
- ✅ GPU Particles — Calcul des particules sur le GPU lorsque disponible. *(poussières, embruns et fumées)*
- ✅ Shader Precompilation — Réduction des saccades liées à la compilation. *(derrière l'écran de chargement)*
- ✅ Physics Sleeping — Mise en veille des objets physiques immobiles.

## 20. Profils graphiques que je prévoirais

| Effet | Mobile | Moyen | Élevé | Ultra |
|---|---|---|---|---|
| PBR | ✓ | ✓ | ✓ | ✓ |
| Ombres dynamiques | Limité | ✓ | ✓ | ✓ |
| Reflets dynamiques | Simplifiés | ✓ | ✓ | ✓ |
| Rétroviseurs | Réduits | ✓ | ✓ | ✓ |
| Pluie sur les vitres | ✓ | ✓ | ✓ | ✓ |
| SSAO | — | ✓ | ✓ | ✓ |
| SSR | — | — | ✓ | ✓ |
| Brouillard volumétrique | — | — | ✓ | ✓ |
| Nuages volumétriques | — | — | — | ✓ |
| SSGI | — | — | — | ✓ |
| Végétation interactive | Limité | ✓ | ✓ | ✓ |
| Distance de vue cible | 1 km | 3 km | 6 km | 12 km |
| FPS ciblés | 30 | 60 | 60 | 60 |

## Mesures du 28/12/2026

Temps d'une image en « haut », 1280 × 720, avec et sans l'effet, dans la même scène arrêtée. Budget : 2 ms par lot. Les écarts sous 0,3 ms sont dans le bruit de mesure.

| Effets | Situation | Avec | Sans | Réglage qui coupe (onglet Image) |
|---|---|---|---|---|
| Poussière, fumées, traces, ombres de contact | piste sèche, 49 km/h | 4,60 ms | 4,57 ms | Poussière, embruns et fumées ; Traces de roues ; Ombres douces sous les véhicules et dans les recoins |
| Embruns, gouttes, ombres de contact | route mouillée, 74 km/h | 10,47 ms | 10,23 ms | les mêmes |
| Gouttes, buée, saleté et reflet du pare-brise | pluie, 51 km/h | 6,60 ms | 6,63 ms | Gouttes, buée et saleté sur le pare-brise |
| Neige qui tombe, rafales | haute montagne | 6,40 ms | 6,07 ms | Météo et ciel détaillés |
| Rafales dans l'herbe | steppe | 4,53 ms | 4,13 ms | Météo et ciel détaillés |
| Lune, voie lactée, étoiles filantes | nuit | 2,77 ms | 2,77 ms | Météo et ciel détaillés |
| Couleurs selon l'heure et la pluie | aire de départ, soir | 14,77 ms | 14,97 ms | Météo et ciel détaillés |
| Ombres dans les recoins | steppe, 15 h | 5,70 ; 5,83 ; 7,10 ; 6,65 ms | 5,10 ; 5,13 ; 6,25 ; 6,20 ms | Ombres douces sous les véhicules et dans les recoins |
| Ombres dans les recoins | garage de départ | 8,93 ; 7,70 ms | 8,60 ; 7,40 ms | Ombres douces sous les véhicules et dans les recoins |
| Neige qui blanchit le sol | montagne, averse | 9,13 ; 9,58 ; 9,35 ; 8,98 ms | 9,03 ; 9,28 ; 9,35 ; 8,85 ms | Météo et ciel détaillés |
| Nouveau ciel de nuit | nuit | 3,30 ; 2,25 ms | 3,28 ; 2,30 ms | Météo et ciel détaillés |

Le calcul de la poussière et des traces prend 0,1 ms par image (médiane), 0,3 ms au pire.
Les mesures de la route mouillée datent d'avant un dernier allègement des embruns.
Images : `docs/captures/effets/`.

Les couleurs par région n'ont pas de mesure à part : elles règlent une passe déjà présente.

Laissée de côté : la chaleur qui déforme l'air derrière l'échappement. Elle demande de recopier l'image entière avant de la déformer.
