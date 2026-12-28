# Ajouter une espèce d'arbre

Le semis (`packages/world/src/gen/flore.ts`) et les modèles sont séparés. Les 29 espèces de `FLORE` ont toutes leur modèle, en une à trois variantes. Pour une espèce de plus : la semer, la fabriquer, la brancher.

Silhouette (`PORT`) : 0 et 1 ont un tronc solide, 2 est un buisson que l'on traverse. Le cactus est un buisson.

## Ce que contient un modèle

Fabrication par graine : `assets/blender/vegetation/` (voir son README). Mètres, Y en haut, origine au pied du tronc. Trois nœuds par variante :

| Nœud | Fichier | Matériaux | Triangles des modèles actuels | Affiché en qualité haute |
|---|---|---|---|---|
| `<nom>_proche` | celui de l'atlas | feuillage, puis écorce | arbre 1 200 à 10 200, jeune 950 à 2 350, buisson 290 à 360 | arbre jusqu'à 21 m, buisson 9 m |
| `<nom>_moyen` | le même | feuillage seul, tronc compris | arbre 160 à 1 250, buisson 48 à 88 | arbre jusqu'à 95 m, buisson 43 m |
| `<nom>_loin` | `lointains.glb` | un seul | 16, deux cartes croisées | au-delà, jusqu'à 2 600 m |

Ne pas dépasser ces nombres. `<nom>` = `<modèle>_<variante>`, par exemple `acacia_a`. Un buisson n'a qu'un matériau, même en `proche`.

- Fichiers d'atlas : `coniferes`, `feuillus`, `sol`, `divers`, `lointains` ; un atlas de 2 048 px en WebP chacun. L'image des écorces n'est que dans `coniferes.glb`. Un sixième fichier demande une entrée dans le type `Fichier`, dans `mats` et dans `charger()`, et dans `fichierDe` de `render/habillage/feuillage.ts` : préférer la place libre des atlas existants, chaque atlas de plus coûte environ 22 Mo de mémoire vidéo.
- Attributs : `POSITION`, `NORMAL` (gonflées vers l'extérieur du houppier), `TEXCOORD_0`, `COLOR_0` (r souplesse au vent, v phase, b occlusion ; ce n'est pas une teinte).
- Dans les atlas des arbres, `u < 0,1425` est réservé à l'écorce : `vegetation.ts` y reconnaît le bois.
- Opacité : seuil 0,36 (alpha enregistré = 0,72 × couverture), 0,5 pour `lointains`.
- Imposteur : deux vues, une par carte. Le cadre et la case de l'atlas sont relus sur la géométrie : la première moitié des sommets est la première carte, comme dans `assembler.py`.

## Brancher

1. `apps/client/src/render/world/vegetation.ts`, `MODELES` : `M(nom, fichier, hauteur du modèle, silhouette, élargissement, modèle qui porte l'ombre)`. Sans dernier argument, il porte sa propre ombre, donc deux maillages de plus ; les variantes b et c prennent celle de a.
2. Même fichier, `ESPECES` : ajouter le nom **à la fin**. Les rangs 6 à 9 sont les buissons tirés au hasard.
3. `apps/client/src/render/continent/semis.ts`, `MODELE` : `espèce: [nom dans ESPECES, référence]`, la référence valant 13,2, 9,3 ou 1,7 selon la silhouette donnée dans `MODELES`. `''` = rien n'est dessiné.

Une exception dans `flore.ts` : `SANS_IMAGE`, voir les pièges. Ne pas toucher à `FLORE`, `PORT` ni `PEUPLEMENTS` : le serveur en tire les troncs solides, et l'empreinte de `tests/monde-gen.test.ts` changerait. La taille affichée se règle seule sur `PORT`, le modèle est mis à l'échelle.

## Pièges

- Les variantes se retrouvent en ôtant les deux derniers caractères du nom : toujours `<espèce>_<une lettre>`.
- Le tronc solide est un cylindre de 3,2 m de haut et de 0,07 à 0,42 m de rayon (0,017 × hauteur de l'arbre) : dessiner un fût proche de cette épaisseur.
- Une espèce semée avant d'avoir son modèle doit figurer dans `SANS_IMAGE` (`flore.ts`), sinon on heurte un arbre invisible. L'en ôter en la branchant dans `MODELE`, sinon on la traverse.

## Vérifier

Lancer le jeu une fois avant de remettre des modèles : un GLB que l'un de ses deux lecteurs ne comprend pas arrête le chargement.

`node essai/captures.mjs` depuis `assets/blender/vegetation/` pour le modèle seul, puis une vue du biome. À contrôler : passages proche → moyen à 21 m et moyen → loin à 95 m, ombre, contre-jour, et le nombre de triangles de l'image.
