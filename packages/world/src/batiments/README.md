# Bâtiments : plans, implantation, branchement

Données pures et déterministes. Aucun moteur de rendu ici ; le dessin est dans `apps/client/src/render/batiments`, les modèles dans `assets/blender/batiments`.
L'index de `packages/world` n'est pas modifié : importer depuis `packages/world/src/batiments/index.ts`.

## Repère

+z s'éloigne de la voie, z = 0 est la limite sur rue, x va vers la droite quand on regarde le fond. `Cadre { x, y, z, fx, fz, yaw }` : (fx, fz) est l'axe +z local.
Une maison a sa façade du côté -z local, comme `Maison` du générateur.

## Entrées

| Besoin | Fonction |
|---|---|
| Voir le monde | `contexteGen(monde)` (`monde.ts`) ou tout objet `Contexte` : `sol`, `route`, `eau`, `occupe` |
| Points d'une route | `ancres(route, pas)` |
| Casse | `implanterCasse(contexte, ancres, id, graine)` |
| Garage, motel, pension, café, poste, ferme | `implanterLieu(contexte, ancres, genre, id, graine, biome)` |
| Embarcadère | `planEmbarcadere(cadre au bord de l'eau, terrain, id, graine, biome, niveau, cote)` |
| Habiller une maison du générateur | `planMaison(demande, terrain)` : `demande` reprend les champs de `Maison`, plus `biome` et `graine` |

`implanter…` rend `null` si aucune parcelle ne respecte les règles : essayer une autre route, ne jamais forcer.

## Ce que contient un `Plan`

- `terrassement` : plate-forme demandée. Le générateur doit l'appliquer au sol (`terrasser(t, x, z, y)`), chez le serveur comme chez le client, sinon les objets flottent.
- `solides` : boîtes orientées, mêmes champs que `Box`. `genre: 'sol'` : on marche dessus (planchers, marches).
- `epaves` : véhicules à fouiller. `pieces` donne ce qui s'y trouve (slot de `@roader/content`, clé mécanique `technique`, état, point visé). `postes` dit où se tenir.
- `voies` : à garder libres. `portes` : zone dégagée devant. `places`, `lampes`, `ponts` (à verser dans `PONTS`).
- `emprise`, en repère local : à interdire à la végétation et à l'habillage.

## Rendu

```ts
const b = await Batiments.create(scene, air, qualite);
b.surOmbre = (maillage, actif) => { /* liste du générateur d'ombres */ };
b.ajouter(plan, sol, piecesDejaPrises);         // sol : altitude affichée, terrassement compris
b.update(x, y, z);                              // à chaque image ; ne travaille que si l'œil a bougé de 3 m
b.prendre(plan.id, piece.id);                   // la pièce disparaît de l'épave
b.retirer(plan.id);
```

## Règles garanties par `tests/batiments.test.ts`

Rien sur une chaussée ni dans une allée ; portes dégagées ; soubassement sous le terrain partout ; corps disjoints ; 1,15 m libres autour de chaque épave, et chacune atteinte à pied depuis l'entrée ; allée de la casse de 6,4 m, rayon de 13 m, deux portails sur la route.

## Branchement sur le continent

- `site.ts`, `planSite(site, terrain)` : lieux posés sur le replat du générateur (`garage` avec sa casse, `motel`, `poste`, `hangar`, `epave`, `abri`). Six formes chacun ; `varianteDe(i, j)` garantit qu'aucun des huit cantons voisins n'a la même. `gen/decor.ts` (`bati`) les range dans `Decor.plans` et recopie leurs collisions dans `boxes` avec `nu: true` : le serveur les heurte, le client ne les dessine pas.
- Maisons du générateur : `planMaison(demandeDe(maison), terrain)` si `detaillee(maison)`. `silhouettes.ts` choisit la forme ; `Maison.variante` code forme, côté, mur et volets, choisis contre les voisines de moins de 33 m.
- `facades.ts`, `mursDe(plan)` et `murLibre(mur, u, largeur, v0, v1)` : murs et percements réels, pour accrocher un objet sans masquer une porte ou une fenêtre.
- Lampes : `plan.lampes` devient des lueurs dans `render/continent/semis.ts` ; `toujours` les allume aussi le jour.
- Pont élévateur : le lieu ne dessine rien ; il réserve `PONT` (3 × 5,1 m de part et d'autre) et déclare `plan.ponts`.

- Clochers, nefs, beffrois, tours, ouvrages (`repere.ts`) : `Maison.forme` vaut « genre#nombre » ; `genreRepere(nom)` traduit le nom du générateur, `ouvrage(genre)` donne l'emprise et la hauteur d'un objet d'un bloc (phare, silo, château d'eau, ruine, oratoire…).
- Jardins (`jardin.ts`) : `planJardin(demande, terrain, permis, voisins)`. Le générateur dit seulement où l'on a le droit d'aller ; `Decor.jardins` liste les parcelles, interdites aux arbres. Le plan (genre `jardin`) porte clôtures, portillon, potager, abri et leurs collisions.

## Modèles

`assets/blender/batiments/*.py` (Blender) écrit les GLB dans `assets/blender/batiments/export/`, puis `node assets/blender/batiments/compacter.mjs [famille…]` produit `apps/client/public/models/batiments/<famille>.<niveau>.bin` et le manifeste. Seuls ces fichiers partent chez le joueur.
Chaque objet est compressé à part ; un niveau n'est téléchargé que lorsqu'un objet en a besoin (`lecture.ts`), et `envois.ts` étale les envois à la carte graphique, 0,8 Mo par image au plus.
Ombres : les objets posés projettent par des maillages à part (`layerMask = 0`, donc hors image), au niveau de détail 1 ou 2, et seulement s'ils sont assez gros pour que l'ombre se voie.

## Contrôles

- `tests/batiments.test.ts` : implantation, portes, collisions, variété. `tests/batiments-faces.test.ts` : aucune paire de faces à moins de 1 cm, budget de triangles.
- Shader : toute valeur entière portée par les sommets (genre d'usure, dépôt) s'arrondit avant comparaison ; interpolée, elle vaut 2,9999 un pixel sur deux.
- Une toile imprimée se décolle de 2 cm de son support, sinon elle scintille à trente mètres.
