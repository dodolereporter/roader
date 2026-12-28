# Générateur du monde

Un continent fini d'environ 1 800 km de côté, entouré d'océan, entièrement tiré d'une graine. Personne n'a posé un bourg, une route ou une mission à la main. Le module est autonome : rien, hors de `gen/`, n'en dépend encore.

```ts
const monde = new MondeGen({ atlas: decoderAtlas(octets) }); // ou new MondeGen({ graine: 11 }), 2 s de calcul
const s = monde.premiereSoiree();                            // bourg de départ choisi par la graine
const vue = vueLocale(monde, x, z, 2600);                    // ROADS, BOXES, HOUSES, ... en coordonnées locales
monde.liberer([[x, z]], 12000);                              // rend la mémoire de tout ce qui est loin
```

## Pourquoi une carte grossière puis du détail paresseux

| | Bruit pur, sans carte | Atlas puis détail (retenu) |
|---|---|---|
| Taille | infinie | finie, très loin |
| Rivières | locales, sans amont ni mer | descendent toutes jusqu'à l'océan |
| Routes | connexité locale seulement | réseau entier connexe, grands axes à l'échelle du continent |
| Climats | taches de bruit | pluie arrêtée par les chaînes, provinces de 50 à 370 km |
| Coût | nul au départ | environ 2 s, ou la lecture d'un fichier de 0,53 Mo |

Le monde est unique et partagé, et une limite lointaine est admise : la carte finie apporte la cohérence sans rien coûter en jeu.

## Couches et portée

« Portée » : jusqu'où une couche lit autour d'elle. Le détail ne dépend jamais de l'ordre de chargement.

| Couche | Fichier | Portée |
|---|---|---|
| 1. Continent, climats, biomes | `continent.ts`, `biomes.ts` | tout le continent, calculé une fois |
| 2. Eau, réseau, classes, bourgs | `atlas.ts` | tout le continent, calculé une fois |
| 3. Relief d'un canton (4,1 km) | `relief.ts`, `treillis.ts` | nœuds voisins |
| 4. Pôle et routes principales | `canton.ts`, `chemin.ts` | le canton et son voisin ; tracé confiné au quadrilatère pôle, coin, pôle, coin |
| 5. Rues, lieux, bacs, dessertes | `canton.ts` | le canton seul |
| 6. Signatures des bourgs | `signature.ts` | 3 cantons ; le plus prioritaire choisit d'abord |
| 7. Bâti, ouvrages, panneaux | `decor.ts`, `ouvrages.ts` | le canton, et les voisins où tombent des piles |
| 8. Trouvailles, missions, cachettes | `quetes.ts` | le canton seul |

Seuls `+ - * /`, `Math.sqrt` et `Math.floor` sont utilisés : le résultat est le même sur tous les moteurs JavaScript. Un test l'interdit autrement.

## Biomes

Quinze : haute montagne, montagne, bocage (avec les collines), plaine, forêt, dunes, canyon (avec regs et mesas), saline, steppe (avec la savane), méditerranée, falaises, plages (avec les îles), delta, volcan, toundra. `FICHES[biome]` porte la teinte, le sol, le relief, les routes, la densité des bourgs, la végétation et la météo. `poidsBiomes` donne le mélange en un point, `ambiance` le résultat prêt à l'emploi pour le rendu, la météo et le son.

## Routes et ouvrages

Autoroutes d'abord, entre métropoles ; puis une route s'ouvre entre deux lieux quand le détour par l'existant dépasse ce que le pays tolère. Il n'y a donc ni grille ni maillage régulier. `voirie(route)` donne classe, numéro, voies, largeur, revêtement, marquage, vitesse. `Canton.carrefour` décrit le croisement du pôle. `itineraire(a, b, 'court' | 'rapide' | 'tranquille')` rend les tronçons et, aux échangeurs, les bretelles dans l'ordre.

`ouvrages(i, j)` liste ponts, tunnels, galeries, murs, lacets, gués et passages : tracé, piles, culées, têtes, éclairage, gabarit, tirant, matériau. `ground` reste le terrain ; `surfacesEn` et `nearestRoad(x, z, max, y)` distinguent les chaussées superposées.

## Bâti et habillage

`PROPORTIONS` fixe les tailles réelles. `Maison` : façade côté -z local, seuil à `y + socle`, puis `hRdc` et `etages - 1` fois `hEtage`. `mitoyen` signale un mur commun, à ne pas percer.

`sites(i, j)` décrit chaque bourg, lieu et jalon sans rien poser :

| Champ | Contenu |
|---|---|
| `role`, `label`, `biome`, `graine` | identité stable |
| `emprise`, `axe` | disque plat, axe principal et côté bâti |
| `acces`, `routes` | entrées orientées ; chaussées à garder libres |
| `places` | stationnement, avec la longueur de convoi admise |
| `batiments` | rectangles orientés, usage et hauteur |
| `eau` | point de rive, normale vers l'eau, niveau, si à moins de 60 m |

Correspondance avec `Lieu3` de `habillage.ts` : `emprise` donne x, y, z, r ; `routes` donne `voies` ; `batiments` donne `pleins` et, par leurs quatre côtés, `murs` ; `places` donne `reserves` ; `acces` donne `acces` ; `eau.niveau` donne `eau`. Les jalons et le rôle `bourg` se traduisent en `campagne` et `rue`.

## Surfaces, cases et budget

`chaussees(i, j, pas)` donne la surface de chaussée d'un canton. Aux croisements, la route la plus forte garde son ruban et les autres sont découpées à son bord : une seule surface par endroit, sans aucun décalage vertical. La même géométrie doit servir au rendu et à la physique ; elle remplace `roadMesh` et ses rubans superposés.

**Règle pour tout shader : un tirage au hasard part d'une valeur arrondie, `floor(v + .5)`, jamais d'une valeur interpolée.** `tirage` est déjà le même entier aux trois sommets de chaque triangle. `marque` vaut 0 près d'un croisement : pas de marquage peint à cet endroit. `sous` vaut 1 en tunnel.

`construireCase(monde, cx, cz, niveau)` prépare une case prête à dessiner, en coordonnées locales à la case. `casesAutour(x, z, 'bureau' | 'mobile')` donne la liste à afficher, jusqu'à 4 km :

| Niveau | Côté | Maille du sol | Arbre | Maison | Boîtes, lampes, glissières |
|---|---|---|---|---|---|
| 0 | 256 m | 4 m | 60 triangles | 160 | oui |
| 1 | 512 m | 16 m | 8 | 44 | oui |
| 2 | 1 024 m | 32 m | 2, un sur deux | 20 | non |
| 3 | 2 048 m | 64 m | aucun | 12, les plus hautes | non |

`BUDGET` fixe les plafonds d'une vue entière, avant tri par le champ de vision ; les essais les vérifient en comptant `TRIANGLES_MODELE` par objet. Les modèles du rendu doivent donc tenir dans ces nombres. L'habillage (`habillage.ts`) et les véhicules ne sont pas comptés.

`ouvrier.ts` est l'entrée du Web Worker : il reçoit l'atlas, puis rend des cases dont les tampons sont transférés sans copie. Entre deux niveaux, prévoir une jupe au bord des cases : les mailles diffèrent.

`herbier` donne la densité d'herbe admise (nulle sur chaussée, pavés, roche, eau et murs ; déjà rangée dans `sol.herbe`). `solidesDans` donne tout ce qui arrête un véhicule, lampadaires et glissières compris (déjà rangé dans `solides`).

## Noms

Un nom de lieu n'est qu'une donnée pour la carte et le GPS. Seuls s'affichent les panneaux routiers (entrée de bourg, direction) et les enseignes génériques. Chaque bourg et hameau a un nom unique sur le continent.

## Brancher le jeu, fichier par fichier

À faire dans cet ordre. **Point dur : l'origine locale.** À 500 km du centre, les nombres sur 32 bits de Rapier et de la carte graphique n'ont plus que 3 cm de finesse, et un véhicule n'avance plus. La physique et le rendu travaillent donc autour d'une origine (`vueLocale`, multiple de 1 024 m), et le réseau transmet origine et décalage.

1. `packages/world/src/index.ts` : exporter `./gen/index.ts` sous un espace de noms (`export * as gen`) ; `BIOMES`, `FICHES` ou `R` sont trop généraux pour l'espace commun.
2. `packages/protocol` : ajouter l'origine aux positions, et `VERSION_GEN` avec l'empreinte de l'atlas à la poignée de main ; refuser un client d'une autre version.
3. `packages/physics/src/sim.ts` : recevoir une zone au lieu d'importer `ROADS`, `BOXES`, `RAILS`, `PONTS`, `FERRY` ; créer et retirer ses collisions par canton ; changer d'origine quand le convoi s'en éloigne de 4 km. Les tabliers viennent des routes : poser une surface roulable là où `sample.pont` est vrai, laisser `ground` sous les tunnels.
4. `packages/physics/src/regles.ts`, `apps/server/src/bac.ts`, `apps/client/src/render/world/lac.ts`, `apps/client/src/ui/topo.ts` : plusieurs bacs, d'axe quelconque (`Bac.dx, dz, yaw`), au lieu d'un `FERRY` d'est en ouest.
5. `apps/server/src/lieux.ts`, `partie.ts` : `quetes(i, j)`, `sites(i, j)`, `premiereSoiree()` et `arriveesPossibles()` au lieu de `FLATS`, `PARKING`, `SAFE`. Les identifiants sont stables pour une version : ils servent de clés en base.
6. `apps/client/src/render/world/sol.ts`, `sol.worker.ts`, `vegetation.ts` : `monde.ground`, `treesIn`, `ambiance`, dans le Worker, avec le même atlas.
7. `apps/client/src/render/world/routes.ts`, `bati.ts`, `decor.ts`, `habillage` : `construireCase` pour la géométrie, `voirie`, `decor` et `sites` pour l'aspect. Retirer les `zOffset` et le décalage par `index` des rubans.
8. `apps/client/src/ui/carte.tsx`, `hud.tsx` : l'atlas suffit à dessiner la carte du continent ; `itineraire` pour le guidage.
9. `scripts/bake-world.ts` et `roads.baked.json` deviennent inutiles.

## Version

`VERSION_GEN` et deux empreintes de référence sont figées dans les tests. Tout changement qui déplace quelque chose fait échouer le test : augmenter la version, prévoir la migration des sauvegardes, régénérer le fichier.

```sh
pnpm exec tsx scripts/carte-gen.ts carte.png --atlas packages/world/src/gen/atlas.bin.gz   # fichier compact
pnpm exec tsx scripts/carte-gen.ts bourg.png --x 81.4 --z 341.9 --km 0.8                   # vue de près
pnpm exec tsx scripts/carte-gen.ts monde.png --continent --classes                         # routes par classe
```
