# Humains réalistes

Module autonome : un corps, un squelette et des vêtements calculés sur l'appareil à partir de données compactes (`DonneesHumain`, environ 2 ko en JSON).

## Utilisation

```ts
import { creerHumains, humainAleatoire, lou } from './humains/index.ts';

const humains = await creerHumains(scene, { qualite: 'haut' });         // 'mobile' | 'bas' | 'moyen' | 'haut'
const h = await humains.creer(donnees, { nom: 'joueur' });              // donnees : DonneesHumain, validées à l'entrée
h.surMaillages = () => h.ombres.forEach((m) => ombres.addShadowCaster(m, false)); h.surMaillages(h.maillages);

h.placer(x, y, z, cap);                    // y : sol ; ou h.racine.parent = véhicule
h.etat.vitesse = 1.4;                      // m/s, négatif pour reculer
h.etat.geste = 'saluer';                   // saluer, guider, pousser, danser, parler, reparer, capot, pont, caresser, dormir, choc, null
await h.modifier(autres);                  // à chaud ; l'ancienne apparence reste affichée jusqu'à ce que la nouvelle soit prête
humains.animer(dt, camera);                // une fois par image : poses, expressions, niveaux de détail
h.dispose(); humains.dispose();
```

### Écran de personnalisation

```ts
const h = await humains.creer(donnees, { detail: true });      // même appel que dans le jeu, peau en 2048
h.etat.socle = true;                                           // les pieds suivent un socle qui tourne
await h.changer({ cheveux: { c: '#7a2f16' }, r: { nezLong: 0.4 }, tenue: { chapeau: null } });
envoyer(h.donnees);                                            // description complète, déjà validée
```

`changer(partiel)` fusionne avec la description courante ; `null` retire une pièce ou une couleur. `modifier(complet)` remplace tout. Les deux gardent l'ancienne apparence à l'écran jusqu'à ce que la nouvelle soit prête, et ne refont que ce qui change. On peut les appeler à chaque mouvement d'un curseur : les demandes en retard sont remplacées par la dernière. Il faut que la boucle appelle `humains.animer(dt, camera)`.

Le visage se cadre sur `h.yeux()` : à 0,95 m, champ de 24°. `h.racine.rotation.y` fait tourner le personnage.

`optionsHumain()` (dans `packages/content/src/humain.ts`) renvoie toutes les options avec groupe, nom français, clé, genre, bornes et choix : l'écran peut se construire tout seul. Les clés sont des chemins, `cheveux.c` se lit `d.cheveux.c`. Les choix numériques (`cils`, `dents`, `sourcils.g.f`) s'écrivent en nombre. Les marques (tatouages, cicatrices) sont une liste ordonnée `marques: [{ id, c, i }]`, huit au plus, prises dans `DECALQUES_HUMAIN`. Bouton hasard : `humainAleatoire()` ou `tenueAleatoire()`.

<!-- OPTIONS -->
### Liste des options

Écrite par `assets/blender/humains/options_readme.ts`.

**Corps**

| Nom | Clé | Valeurs |
|---|---|---|
| Taille (m) | `taille` | 1.45 à 2.1 |
| Corpulence | `poids` | 0 à 1 |
| Musculature | `muscle` | 0 à 1 |
| Traits féminins à masculins | `traits` | 0 à 1 |
| Âge (adulte) | `age` | 0 à 1 |
| Morphologie 1 | `morpho.0` | 0 à 1 |
| Morphologie 2 | `morpho.1` | 0 à 1 |
| Morphologie 3 | `morpho.2` | 0 à 1 |
| Ventre | `r.ventre` | -1 à 1 |
| Fermeté | `r.tonus` | -1 à 1 |
| Largeur des épaules | `r.epaules` | -1 à 1 |
| Carrure | `r.carrure` | -1 à 1 |
| Buste | `r.buste` | -1 à 1 |
| Longueur du torse | `r.torse` | -1 à 1 |
| Hanches | `r.hanches` | -1 à 1 |
| Fessier | `r.fessier` | -1 à 1 |
| Largeur du cou | `r.couLarge` | -1 à 1 |
| Longueur du cou | `r.couLong` | -1 à 1 |
| Bras | `r.bras` | -1 à 1 |
| Avant-bras | `r.avantBras` | -1 à 1 |
| Cuisses | `r.cuisses` | -1 à 1 |
| Mollets | `r.mollets` | -1 à 1 |
| Longueur des jambes | `r.jambes` | -1 à 1 |
| Mains | `r.mains` | -1 à 1 |
| Doigts | `r.doigts` | -1 à 1 |
| Pieds | `r.pieds` | -1 à 1 |
| Démarche | `demarche` | -1 à 1 |
| Humeur | `humeur` | Neutre `neutre`, Souriant `souriant`, Grognon `grognon`, Surpris `surpris`, Rêveur `reveur` |

**Visage**

| Nom | Clé | Valeurs |
|---|---|---|
| Visage ovale | `r.ovale` | -1 à 1 |
| Visage rond | `r.rond` | -1 à 1 |
| Visage carré | `r.carre` | -1 à 1 |
| Visage triangulaire | `r.triangle` | -1 à 1 |
| Largeur de la tête | `r.teteLarge` | -1 à 1 |
| Hauteur de la tête | `r.teteHaute` | -1 à 1 |
| Profondeur de la tête | `r.teteProfonde` | -1 à 1 |
| Rondeur du visage | `r.visageGras` | -1 à 1 |
| Traits marqués | `r.visageAge` | -1 à 1 |
| Hauteur du front | `r.frontHaut` | -1 à 1 |
| Front bombé | `r.frontBombe` | -1 à 1 |
| Tempes | `r.tempes` | -1 à 1 |
| Pommettes | `r.pommettes` | -1 à 1 |
| Joues | `r.joues` | -1 à 1 |
| Joues creuses | `r.jouesCreuses` | -1 à 1 |

**Yeux**

| Nom | Clé | Valeurs |
|---|---|---|
| Hauteur des arcades | `r.arcadeHaute` | -1 à 1 |
| Angle des arcades | `r.arcadeAngle` | -1 à 1 |
| Saillie des arcades | `r.arcadeSaillie` | -1 à 1 |
| Taille des yeux | `r.yeuxTaille` | -1 à 1 |
| Écart des yeux | `r.yeuxEcart` | -1 à 1 |
| Hauteur des yeux | `r.yeuxHauteur` | -1 à 1 |
| Inclinaison des yeux | `r.yeuxInclinaison` | -1 à 1 |
| Ouverture des yeux | `r.yeuxOuverture` | -1 à 1 |
| Paupières | `r.paupiere` | -1 à 1 |
| Poches sous les yeux | `r.poches` | -1 à 1 |
| Pli de la paupière | `r.epicanthus` | -1 à 1 |
| Yeux enfoncés | `r.yeuxEnfonces` | -1 à 1 |
| Œil gauche | `yeux.g` | couleur `#rrggbb` |
| Œil droit | `yeux.d` | couleur `#rrggbb` |
| Cils | `cils` | Cils 1 `1`, Cils 2 `2`, Cils 3 `3`, Cils 4 `4` |

**Nez**

| Nom | Clé | Valeurs |
|---|---|---|
| Longueur du nez | `r.nezLong` | -1 à 1 |
| Largeur du nez | `r.nezLarge` | -1 à 1 |
| Saillie du nez | `r.nezSaillant` | -1 à 1 |
| Bosse du nez | `r.nezBosse` | -1 à 1 |
| Hauteur de la pointe | `r.nezPointe` | -1 à 1 |
| Bout du nez | `r.nezBout` | -1 à 1 |
| Narines | `r.narines` | -1 à 1 |
| Courbure du nez | `r.nezCourbe` | -1 à 1 |
| Arête du nez | `r.nezArete` | -1 à 1 |
| Volume du nez | `r.nezVolume` | -1 à 1 |

**Bouche**

| Nom | Clé | Valeurs |
|---|---|---|
| Largeur de la bouche | `r.boucheLarge` | -1 à 1 |
| Lèvre supérieure | `r.levreHaut` | -1 à 1 |
| Lèvre inférieure | `r.levreBas` | -1 à 1 |
| Hauteur de la bouche | `r.boucheHauteur` | -1 à 1 |
| Avancée de la bouche | `r.boucheAvancee` | -1 à 1 |
| Coins de la bouche | `r.coinsBouche` | -1 à 1 |
| Arc de Cupidon | `r.arcCupidon` | -1 à 1 |
| Sillons du nez | `r.sillons` | -1 à 1 |
| Dents | `dents` | Dentition 1 `0`, Dentition 2 `1`, Dentition 3 `2`, Dentition 4 `3`, Dentition 5 `4`, Dentition 6 `5` |
| Dents jaunies | `dentsTeinte` | 0 à 1 |

**Mâchoire et menton**

| Nom | Clé | Valeurs |
|---|---|---|
| Largeur de la mâchoire | `r.machoire` | -1 à 1 |
| Mâchoire basse | `r.machoireBasse` | -1 à 1 |
| Largeur du menton | `r.mentonLarge` | -1 à 1 |
| Hauteur du menton | `r.mentonHaut` | -1 à 1 |
| Avancée du menton | `r.mentonAvance` | -1 à 1 |
| Fossette au menton | `r.mentonFossette` | -1 à 1 |
| Mâchoire avancée | `r.prognathe` | -1 à 1 |
| Double menton | `r.doubleMenton` | -1 à 1 |

**Oreilles**

| Nom | Clé | Valeurs |
|---|---|---|
| Taille des oreilles | `r.oreilles` | -1 à 1 |
| Oreilles décollées | `r.oreillesDecollees` | -1 à 1 |
| Lobes | `r.lobes` | -1 à 1 |
| Oreilles pointues | `r.oreillesPointues` | -1 à 1 |

**Asymétries**

| Nom | Clé | Valeurs |
|---|---|---|
| Asymétrie de la mâchoire | `r.asymetrieMachoire` | -1 à 1 |
| Asymétrie du nez | `r.asymetrieNez` | -1 à 1 |
| Asymétrie de la bouche | `r.asymetrieBouche` | -1 à 1 |
| Asymétrie des yeux | `r.asymetrieYeux` | -1 à 1 |

**Peau**

| Nom | Clé | Valeurs |
|---|---|---|
| Teint | `peau.teint` | 0 à 1 |
| Sous-ton rosé à doré | `peau.sousTon` | -1 à 1 |
| Rougeurs | `peau.rougeur` | 0 à 1 |
| Taches de rousseur | `peau.taches` | 0 à 1 |
| Grains de beauté | `peau.grains` | 0 à 1 |
| Rides | `peau.rides` | 0 à 1 |
| Grain de peau | `peau.relief` | 0 à 1 |

**Sourcils**

| Nom | Clé | Valeurs |
|---|---|---|
| Forme, sourcil gauche | `sourcils.g.f` | Forme 1 `1`, Forme 2 `2`, Forme 3 `3`, Forme 4 `4`, Forme 5 `5`, Forme 6 `6`, Forme 7 `7`, Forme 8 `8`, Forme 9 `9`, Forme 10 `10`, Forme 11 `11`, Forme 12 `12` |
| Hauteur, sourcil gauche | `sourcils.g.h` | -1 à 1 |
| Angle, sourcil gauche | `sourcils.g.a` | -1 à 1 |
| Forme, sourcil droit | `sourcils.d.f` | Forme 1 `1`, Forme 2 `2`, Forme 3 `3`, Forme 4 `4`, Forme 5 `5`, Forme 6 `6`, Forme 7 `7`, Forme 8 `8`, Forme 9 `9`, Forme 10 `10`, Forme 11 `11`, Forme 12 `12` |
| Hauteur, sourcil droit | `sourcils.d.h` | -1 à 1 |
| Angle, sourcil droit | `sourcils.d.a` | -1 à 1 |
| Couleur des sourcils | `sourcils.c` | couleur `#rrggbb` |

**Cheveux**

| Nom | Clé | Valeurs |
|---|---|---|
| Coiffure | `cheveux.id` | Chauve `chauve`, Rasé de près `ras`, Court classique `court`, Dégradé `degrade`, Brosse `brosse`, Raie sur le côté `raie_cote`, Peigné en arrière `arriere_plaque`, Dégarni `degarni`, Bouclé `boucle`, Bouclé long `boucle_long`, Crépu court `crepu`, Afro `afro`, Ondulé mi-long `ondule`, Long lisse `long_lisse`, Long ondulé `long_ondule`, Carré à frange `carre`, Queue de cheval `queue`, Catogan `catogan`, Chignon `chignon`, Deux tresses `tresses`, Dreadlocks `dreads`, Dreadlocks courtes `dreads_courtes`, Crête `crete` |
| Couleur des cheveux | `cheveux.c` | couleur `#rrggbb` |
| Cheveux gris | `cheveux.gris` | 0 à 1 |

**Pilosité**

| Nom | Clé | Valeurs |
|---|---|---|
| Barbe et moustache | `pilosite.id` | Aucune `aucune`, Moustache `moustache`, Moustache fine `moustache_fine`, Moustache en guidon `guidon`, Barbe de trois jours `barbe_3j`, Barbe courte `barbe_courte`, Barbe `barbe`, Longue barbe `barbe_longue`, Bouc `bouc`, Collier `collier`, Favoris `favoris` |
| Couleur de la barbe | `pilosite.c` | couleur `#rrggbb` |
| Ombre de barbe | `pilosite.ombre` | 0 à 1 |

**Maquillage**

| Nom | Clé | Valeurs |
|---|---|---|
| Rouge à lèvres | `maquillage.levres` | couleur `#rrggbb` (ou `null`) |
| Intensité des lèvres | `maquillage.levresI` | 0 à 1 |
| Fard à paupières | `maquillage.paupieres` | couleur `#rrggbb` (ou `null`) |
| Intensité du fard | `maquillage.paupieresI` | 0 à 1 |
| Trait d'œil | `maquillage.liner` | 0 à 1 |
| Fard à joues | `maquillage.joues` | 0 à 1 |
| Vernis à ongles | `maquillage.ongles` | couleur `#rrggbb` (ou `null`) |

**Haut**

| Nom | Clé | Valeurs |
|---|---|---|
| Haut | `tenue.haut.id` | T-shirt `tshirt`, T-shirt ample `tshirt_salopette`, T-shirt cintré `tshirt_cintre`, T-shirt à manches longues `manches_longues`, Chemise rayée `chemise_rayee`, Chemise cintrée `chemise_cintree`, Polo `polo`, Pull de pêcheur `pull_marin`, Pull torsadé à col montant `col_roule`, Pull à côtes `pull_gris`, Débardeur `debardeur`, Tunique brodée `tunique`, Chemise et cravate `chemise_cravate`, Blouse lacée `blouse_lacee` (ou `null`) |
| Couleur | `tenue.haut.c` | couleur `#rrggbb` (ou `null`) |
| Motif | `tenue.haut.m` | Uni `uni`, Rayures `rayures`, Marin `marin`, Carreaux `carreaux`, Tartan `tartan`, Pois `pois`, Chevrons `chevrons`, Camouflage `camouflage`, Damier `damier` |
| Seconde couleur | `tenue.haut.c2` | couleur `#rrggbb` (ou `null`) |
| Taille du motif | `tenue.haut.em` | 0.4 à 3 |
| Usure et saleté | `tenue.haut.u` | 0 à 1 |

**Veste**

| Nom | Clé | Valeurs |
|---|---|---|
| Veste | `tenue.veste.id` | Parka de travail `parka`, Veston `veston`, Sweat à capuche `sweat_capuche`, Gilet scandinave `gilet_brode`, Peignoir `peignoir`, Ciré `cire` (ou `null`) |
| Couleur | `tenue.veste.c` | couleur `#rrggbb` (ou `null`) |
| Motif | `tenue.veste.m` | Uni `uni`, Rayures `rayures`, Marin `marin`, Carreaux `carreaux`, Tartan `tartan`, Pois `pois`, Chevrons `chevrons`, Camouflage `camouflage`, Damier `damier` |
| Seconde couleur | `tenue.veste.c2` | couleur `#rrggbb` (ou `null`) |
| Taille du motif | `tenue.veste.em` | 0.4 à 3 |
| Usure et saleté | `tenue.veste.u` | 0 à 1 |

**Bas**

| Nom | Clé | Valeurs |
|---|---|---|
| Bas | `tenue.bas.id` | Jean `jean`, Pantalon délavé `jean_use`, Jean droit `jean_droit`, Pantalon ciré `pantalon_cuir`, Pantalon de laine `pantalon_laine`, Pantalon de ville `pantalon_ville`, Sarouel à fleurs `sarouel`, Pantalon pattes d'éléphant `pattes_elephant`, Pantalon disco à volants `pantalon_volants`, Bermuda à ceinture `short_chaine`, Short de bain `short_bain`, Bermuda bleu `bermuda`, Short en jean `short_jean`, Longue jupe à fleurs `jupe_longue`, Jupe à pois `jupe_pois`, Jupe évasée `jupe_evasee`, Jupe à étages `jupe_etages` (ou `null`) |
| Couleur | `tenue.bas.c` | couleur `#rrggbb` (ou `null`) |
| Motif | `tenue.bas.m` | Uni `uni`, Rayures `rayures`, Marin `marin`, Carreaux `carreaux`, Tartan `tartan`, Pois `pois`, Chevrons `chevrons`, Camouflage `camouflage`, Damier `damier` |
| Seconde couleur | `tenue.bas.c2` | couleur `#rrggbb` (ou `null`) |
| Taille du motif | `tenue.bas.em` | 0.4 à 3 |
| Usure et saleté | `tenue.bas.u` | 0 à 1 |

**Salopette ou ensemble**

| Nom | Clé | Valeurs |
|---|---|---|
| Salopette ou ensemble | `tenue.combinaison.id` | Salopette de travail `salopette`, Ensemble en jean `bleu_travail` (ou `null`) |
| Couleur | `tenue.combinaison.c` | couleur `#rrggbb` (ou `null`) |
| Motif | `tenue.combinaison.m` | Uni `uni`, Rayures `rayures`, Marin `marin`, Carreaux `carreaux`, Tartan `tartan`, Pois `pois`, Chevrons `chevrons`, Camouflage `camouflage`, Damier `damier` |
| Seconde couleur | `tenue.combinaison.c2` | couleur `#rrggbb` (ou `null`) |
| Taille du motif | `tenue.combinaison.em` | 0.4 à 3 |
| Usure et saleté | `tenue.combinaison.u` | 0 à 1 |

**Chaussettes**

| Nom | Clé | Valeurs |
|---|---|---|
| Chaussettes | `tenue.chaussettes.id` | Chaussettes `chaussettes`, Chaussettes hautes `chaussettes_hautes`, Jambières en accordéon `jambieres` (ou `null`) |
| Couleur | `tenue.chaussettes.c` | couleur `#rrggbb` (ou `null`) |
| Motif | `tenue.chaussettes.m` | Uni `uni`, Rayures `rayures`, Marin `marin`, Carreaux `carreaux`, Tartan `tartan`, Pois `pois`, Chevrons `chevrons`, Camouflage `camouflage`, Damier `damier` |
| Seconde couleur | `tenue.chaussettes.c2` | couleur `#rrggbb` (ou `null`) |
| Taille du motif | `tenue.chaussettes.em` | 0.4 à 3 |
| Usure et saleté | `tenue.chaussettes.u` | 0 à 1 |

**Chaussure gauche**

| Nom | Clé | Valeurs |
|---|---|---|
| Chaussure gauche | `tenue.chaussureG.id` | Derbies en cuir `derbies`, Chaussures de marche `baskets_marche`, Souliers noirs `souliers_noirs`, Baskets en toile `baskets_toile`, Tennis `tennis`, Bottes de motard `bottes_motard`, Bottes fourrées `bottes_fourrees`, Bottines `bottines`, Chaussons de lutin `chaussons_lutin`, Sandales de plage `tongs`, Palmes `palmes` |
| Couleur | `tenue.chaussureG.c` | couleur `#rrggbb` (ou `null`) |
| Motif | `tenue.chaussureG.m` | Uni `uni`, Rayures `rayures`, Marin `marin`, Carreaux `carreaux`, Tartan `tartan`, Pois `pois`, Chevrons `chevrons`, Camouflage `camouflage`, Damier `damier` |
| Seconde couleur | `tenue.chaussureG.c2` | couleur `#rrggbb` (ou `null`) |
| Taille du motif | `tenue.chaussureG.em` | 0.4 à 3 |
| Usure et saleté | `tenue.chaussureG.u` | 0 à 1 |

**Chaussure droite**

| Nom | Clé | Valeurs |
|---|---|---|
| Chaussure droite | `tenue.chaussureD.id` | Derbies en cuir `derbies`, Chaussures de marche `baskets_marche`, Souliers noirs `souliers_noirs`, Baskets en toile `baskets_toile`, Tennis `tennis`, Bottes de motard `bottes_motard`, Bottes fourrées `bottes_fourrees`, Bottines `bottines`, Chaussons de lutin `chaussons_lutin`, Sandales de plage `tongs`, Palmes `palmes` |
| Couleur | `tenue.chaussureD.c` | couleur `#rrggbb` (ou `null`) |
| Motif | `tenue.chaussureD.m` | Uni `uni`, Rayures `rayures`, Marin `marin`, Carreaux `carreaux`, Tartan `tartan`, Pois `pois`, Chevrons `chevrons`, Camouflage `camouflage`, Damier `damier` |
| Seconde couleur | `tenue.chaussureD.c2` | couleur `#rrggbb` (ou `null`) |
| Taille du motif | `tenue.chaussureD.em` | 0.4 à 3 |
| Usure et saleté | `tenue.chaussureD.u` | 0 à 1 |

**Gants**

| Nom | Clé | Valeurs |
|---|---|---|
| Gants | `tenue.gants.id` | Gants `gants`, Longs gants `gants_longs` (ou `null`) |
| Couleur | `tenue.gants.c` | couleur `#rrggbb` (ou `null`) |
| Motif | `tenue.gants.m` | Uni `uni`, Rayures `rayures`, Marin `marin`, Carreaux `carreaux`, Tartan `tartan`, Pois `pois`, Chevrons `chevrons`, Camouflage `camouflage`, Damier `damier` |
| Seconde couleur | `tenue.gants.c2` | couleur `#rrggbb` (ou `null`) |
| Taille du motif | `tenue.gants.em` | 0.4 à 3 |
| Usure et saleté | `tenue.gants.u` | 0 à 1 |

**Lunettes**

| Nom | Clé | Valeurs |
|---|---|---|
| Lunettes | `tenue.lunettes.id` | Grosses lunettes `lunettes_epaisses`, Lunettes anguleuses `lunettes_anguleuses`, Lunettes rondes `lunettes_rondes`, Lunettes à monture fine `lunettes_metal`, Lunettes d’aviateur `lunettes_soleil` (ou `null`) |
| Couleur | `tenue.lunettes.c` | couleur `#rrggbb` (ou `null`) |
| Motif | `tenue.lunettes.m` | Uni `uni`, Rayures `rayures`, Marin `marin`, Carreaux `carreaux`, Tartan `tartan`, Pois `pois`, Chevrons `chevrons`, Camouflage `camouflage`, Damier `damier` |
| Seconde couleur | `tenue.lunettes.c2` | couleur `#rrggbb` (ou `null`) |
| Taille du motif | `tenue.lunettes.em` | 0.4 à 3 |
| Usure et saleté | `tenue.lunettes.u` | 0 à 1 |

**Couvre-chef**

| Nom | Clé | Valeurs |
|---|---|---|
| Couvre-chef | `tenue.chapeau.id` | Chapeau de feutre `feutre`, Casquette plate `casquette_plate`, Haut-de-forme `haut_de_forme`, Toque de cuisine `toque`, Bonnet en laine `bonnet`, Bonnet péruvien `bonnet_peruvien`, Casquette de toile `casquette_toile`, Chapeau de pêche `chapeau_peche`, Bonnet de bain `bonnet_bain`, Bob grenouille `bob_grenouille`, Très long bonnet `long_bonnet`, Cône de chantier `cone`, Casque-aquarium `aquarium`, Chapeau melon `chapeau_melon`, Casquette gavroche `gavroche`, Chapeau de paille `chapeau_paille` (ou `null`) |
| Couleur | `tenue.chapeau.c` | couleur `#rrggbb` (ou `null`) |
| Motif | `tenue.chapeau.m` | Uni `uni`, Rayures `rayures`, Marin `marin`, Carreaux `carreaux`, Tartan `tartan`, Pois `pois`, Chevrons `chevrons`, Camouflage `camouflage`, Damier `damier` |
| Seconde couleur | `tenue.chapeau.c2` | couleur `#rrggbb` (ou `null`) |
| Taille du motif | `tenue.chapeau.em` | 0.4 à 3 |
| Usure et saleté | `tenue.chapeau.u` | 0 à 1 |

**Montre**

| Nom | Clé | Valeurs |
|---|---|---|
| Montre | `tenue.montre.id` | Montre à aiguilles `montre` (ou `null`) |
| Couleur | `tenue.montre.c` | couleur `#rrggbb` (ou `null`) |
| Motif | `tenue.montre.m` | Uni `uni`, Rayures `rayures`, Marin `marin`, Carreaux `carreaux`, Tartan `tartan`, Pois `pois`, Chevrons `chevrons`, Camouflage `camouflage`, Damier `damier` |
| Seconde couleur | `tenue.montre.c2` | couleur `#rrggbb` (ou `null`) |
| Taille du motif | `tenue.montre.em` | 0.4 à 3 |
| Usure et saleté | `tenue.montre.u` | 0 à 1 |

**Sac**

| Nom | Clé | Valeurs |
|---|---|---|
| Sac | `tenue.sac.id` | Sac à dos et couverture `sac_a_dos`, Sac banane `banane` (ou `null`) |
| Couleur | `tenue.sac.c` | couleur `#rrggbb` (ou `null`) |
| Motif | `tenue.sac.m` | Uni `uni`, Rayures `rayures`, Marin `marin`, Carreaux `carreaux`, Tartan `tartan`, Pois `pois`, Chevrons `chevrons`, Camouflage `camouflage`, Damier `damier` |
| Seconde couleur | `tenue.sac.c2` | couleur `#rrggbb` (ou `null`) |
| Taille du motif | `tenue.sac.em` | 0.4 à 3 |
| Usure et saleté | `tenue.sac.u` | 0 à 1 |

**Tatouages et cicatrices** (`marques`)

Fleurs, avant-bras gauche `bras_fleurs_G`, Vagues, avant-bras gauche `bras_vagues_G`, Bandes, bras gauche `bras_bandes_G`, Montagnes, épaule gauche `bras_montagnes_G`, Boussole, avant-bras gauche `bras_boussole_G`, Ancre, mollet gauche `mollet_ancre_G`, Poisson, mollet gauche `mollet_poisson_G`, Hirondelle, cou gauche `cou_hirondelle_G`, Cicatrice, sourcil gauche `cic_sourcil_G`, Cicatrice, joue gauche `cic_joue_G`, Fleurs, avant-bras droit `bras_fleurs_D`, Vagues, avant-bras droit `bras_vagues_D`, Bandes, bras droit `bras_bandes_D`, Montagnes, épaule droite `bras_montagnes_D`, Boussole, avant-bras droit `bras_boussole_D`, Ancre, mollet droit `mollet_ancre_D`, Poisson, mollet droit `mollet_poisson_D`, Hirondelle, cou droit `cou_hirondelle_D`, Cicatrice, sourcil droit `cic_sourcil_D`, Cicatrice, joue droite `cic_joue_D`, Cicatrice, menton `cic_menton`
<!-- /OPTIONS -->

## Animation

| État | Sens |
|---|---|
| `vitesse`, `lateral` | m/s vers l'avant et vers la droite, négatifs permis ; marche, course, recul, pas de côté et diagonales s'enchaînent |
| `accroupi`, `saut` | `saut` tant qu'il est en l'air ; la réception fléchit les genoux |
| `sol` | `(x, z) => hauteur` dans le monde, marches comprises ; sans elle le sol est plat |
| `assis`, `siege` | hauteur du siège au-dessus de l'origine |
| `volant` | `{ centre, axe (vers le conducteur), rayon, angle }`, repère du personnage : les mains suivent la jante et se relaient |
| `geste`, `cible` | tenus : saluer, guider, pousser, danser, parler, reparer, capot, pont, caresser, dormir, choc |
| `porte`, `largeur` | `'petit'` d'une main, `'gros'` à deux mains |
| `lit` | hauteur de la couchette ; `geste: 'dormir'` allonge, ou assoupit s'il est assis |
| `creux` | couchette en toile (hamac) : le dos et les jambes suivent le creux |
| `pedales` | au volant : talons au plancher, pied droit accélérateur ou frein, pied gauche repose-pied ou débrayage (`PEDALES`, `module.appuis`) |
| `lacet`, `tangage` | regard relatif au corps |
| `socle` | sur un socle tournant |
| `poignee` | `{ p, cote, w, dedans }` : main sur la poignée d'une portière ; `w` : force de 0 à 1, `cote` : main gauche (-1) ou droite (1). La main renonce si la poignée est hors de portée |
| `presse` | la personne insiste : la montée ou la descente va trois fois plus vite |
| `nage`, `eau`, `vy` | `nage` : vrai quand la physique fait nager ; `eau` : profondeur des pieds sous la surface, en mètres, à donner aussi en marchant dans l'eau ; `vy` : vitesse verticale |

- **Une fois** : `h.jouer('porte', { cible: [x, y, z] })` renvoie la durée. Gestes : `porte`, `pousser_porte`, `prendre`, `prendre_gros`, `poser`, `poser_gros`, `boire`, `relever`, `berge`, `bouton` (index sur un bouton, `cible` = le bouton). La cible est dans le repère du personnage : x à droite, z devant.
- **Monter, descendre, s'asseoir** : placer le personnage à sa nouvelle place et changer `assis` dans la même image. Il part de sa position réelle précédente (moins de 2,6 m), un pied après l'autre. `h.anim.enTransit` est vrai pendant ce temps.
- **Nage** : la nage se choisit seule. Sur place sous 0,05 m/s, brasse vers 1,2 m/s, crawl au-dessus de 1,5 m/s. Plus profond que 2 m, le corps s'incline selon `vy`. L'entrée dans l'eau et la sortie sur la berge se jouent quand `nage` change. Avec `eau` entre 0,35 et 1,2 m et `nage` faux, le personnage marche bras levés, buste qui tourne ; la vitesse réduite vient de la physique. Avec `packages/physics/src/walker.ts` : `nage = eau > NAGE`, origine du personnage aux pieds, donc 1,42 m sous la surface au repos.
- **Objet en main** : attacher l'objet à `h.prise('d')` ou `h.prise('g')`.
- **Pieds** : une pointe posée reste fixe dans le monde. Il faut donc que `vitesse` et `lateral` soient la vraie vitesse du personnage, et que `placer` soit appelé avant `humains.animer`.
- **Allures** : `pas_*` (0,8 m/s), `trot_*` (1,5), `jog_av` (3,7) et `course_av` (4,9) se mélangent d'eux-mêmes selon la vitesse et la direction réelles ; un changement d'état (saut, accroupi, demi-tour) se raccorde par inertie, vitesse des articulations comprise. Ne pas ajouter de fondu par-dessus.
- **Essai de fluidité** : `tests/fluidite.test.ts` rejoue 21 trajets, vus de soi et par le réseau, et refuse tout saut de pose. `FLUIDE=fichier` écrit le relevé complet, y compris à 25 images/s.
- `h.chuter([vx, vy, vz], plat, sol)` lance la chute décorative, `h.relever()` y met fin. `h.exprimer({ jawOpen: 0.4 })` force une expression, `null` la rend à l'humeur.

**Première personne** : `humains.creer(d, { premierePersonne: true })` masque la tête et garde corps, manches et mains, avec les mêmes animations. Caméra sur `h.yeux()`.

## Branchement au jeu

- **Données** : `packages/content/src/humain.ts`. Le serveur valide tout avec `validerHumain` ; un ancien compte est converti au chargement par `humainDepuisAvatar`, l'original reste dans la fiche (`ancienne`).
- **Rendu** : `entities/personnage.ts` (un joueur : place, siège, volant, nage, objets, étiquette) et `entities/joueurs.ts` (gestes déclenchés par les vraies actions, module où chacun se trouve, une passe d'animation par image).
- **Première personne** : la tête est un maillage à part, sur un calque vu seulement des rétroviseurs ; `h.taille` met les yeux du corps à la hauteur de la caméra. `h.etat.saisie` pose les mains autour de l'objet tenu.
- **Portières** : `ents.portiere(module, place, qui, entre)` ouvre le battant et prévient le personnage ; `ModuleView.poignee(place, dedans)` donne la poignée, déduite de la boîte du battant ; `rig.porte` fait passer l'œil par l'ouverture. Rien n'attend la fin du geste : les commandes agissent tout de suite.
- **Objets plats** : ajouter leur clé à `PAR_LES_BORDS` (`entities/prises.ts`) si les mains traversent la face.
- **Cabine basse** : `h.etat.plafond` incline le dos et plie la nuque ; le couvre-chef s'enlève s'il ne passe toujours pas (`seats[].plafond` du véhicule).
- **Ombres** : `h.ombres` seulement, le maillage fondu, un appel par cascade ; plus d'ombre au-delà de 45 m.
- **Envois** : `envoi.ts` étale textures et géométries, un mégaoctet par image au plus. Le personnage apparaît quand tout est prêt ; un changement garde l'ancienne apparence jusque-là.
- **Crédits** : l'attribution des pièces CC-BY listées dans `assets/LICENCES-HUMAINS.md` est obligatoire ; l'écran des crédits lit ce fichier.

## Refaire les fichiers

Dans `assets/blender/humains` : `corps.py`, `habits.py`, `cheveux.py`, `creations.py`, `peau.py`, `anims.py` (argument : dossier de sortie), puis `catalogue_ts.py` et `licences.py`. Ajouter une pièce = une ligne dans `garde_robe.py`, puis `habits.py sortie id`. Sources : variable `HUMAINS_SOURCES`.

Planches d'animation : `/essai-humains.html?scenes=1`, puis `await poser('brasse')` et `avancer(0.05)` dans la console ; les scènes sont dans `scenes.ts`.

Page d'essai : `/essai-humains.html?qui=lou|alea|base&vue=corps|visage|px&anim=marche&n=8`.
