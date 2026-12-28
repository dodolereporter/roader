# Végétation

Arbres, buissons, herbes et plantes accrochées, générés par graine. Sortie : `apps/client/public/models/vegetation/`.

## Refaire

```sh
export VEG_SOURCES=/un/dossier/src VEG_TRAVAIL=/un/dossier/trav   # environ 500 Mo, hors du dépôt
mkdir -p "$VEG_TRAVAIL"
python3 -I telecharger.py "$VEG_SOURCES"                          # Poly Haven, CC0, md5 contrôlés
python3 -I ecorces_dessin.py                                      # écorces calculées, lues par l’atlas divers
B="blender -b --factory-startup -P"
for a in coniferes feuillus sol divers; do $B rameaux.py -- $a 2048 24; done   # rend les atlas de rameaux
python3 -I atlas.py                                               # découpe, étale les couleurs, WebP (Pillow, numpy)
python3 compter.py acacia                                         # facultatif : triangles et tailles, sans Blender
$B assembler.py                                                   # arbres, imposteurs, GLB et manifeste
```

| Script | Rôle |
|---|---|
| `rameaux.py`, `plantes_basses.py` | rameaux en volume, rendus de face avec occlusion cuite |
| `atlas.py` | finition des atlas, contour de chaque rameau pour tailler les cartes, bandes d’écorce |
| `gabarits.py` | cartes, tubes, occlusion, écriture GLB |
| `arbres.py` | épicéa, pin, hêtre, chêne, platane, cyprès |
| `essences.py` | acacia, palmier, bois mort, pin parasol, olivier, bouleau, saule, peuplier, fruitier, cactus, genévrier, garrigue, roseau, vigne ; le mélèze est un épicéa paramétré |
| `especes.py`, `ecorces_dessin.py` | rameaux de l’atlas `divers` ; écorces calculées du bouleau, du palmier, du bois mort et du cactus |
| `assembler.py` | réglages par variante, plantes basses, imposteurs, manifeste |

## Contrat pour le jeu

- Un fichier par atlas. Les images sont en WebP embarqué (`EXT_texture_webp`).
- Nœuds `<nom>_proche`, `_moyen`, `_loin` ; la liste, les triangles, les distances et le milieu sont dans `manifeste.json`.
- `proche` a deux matériaux (feuillage, écorce) ; `moyen` et `loin` n’en ont qu’un.
- Tous les imposteurs partagent `lointains.glb` : deux cartes croisées, 16 triangles.
- `COLOR_0` n’est pas une teinte : r = souplesse au vent, v = phase, b = occlusion.
- Alpha test à 0,36 pour `coniferes`, `feuillus`, `sol` et `divers` (alpha enregistré = 0,72 × couverture), 0,5 pour `lointains`. Sans relèvement d’alpha selon la distance : le seuil est mesuré pour garder la densité dans les mip-maps.
- Ne pas retourner les normales des faces arrière : elles sont gonflées vers l’extérieur du houppier.
- Effacer les cartes vues par la tranche ; `essai/feuillage.ts` montre comment, avec le vent et la lumière au travers.
- Ombres : projeter le niveau `moyen`, seulement à courte portée (arbres 75 m, jeunes 40 m, buissons 22 m) ; herbes et fleurs n’en projettent pas.
- L’image des écorces n’est que dans `coniferes.glb`. Dans `feuillus.glb` et `divers.glb`, le matériau `ecorces` n’a pas d’image : reprendre celle de `coniferes.glb`. Deux lecteurs à tenir à jour ensemble : `render/world/vegetation.ts` et `render/habillage/feuillage.ts`.
- Avant de remettre des modèles, lancer le jeu une fois : un GLB mal formé arrête le chargement.

## Dans le jeu

`apps/client/src/render/world/vegetation.ts` pose les modèles, `glsl.ts` (blocs `RW_FOLIAGE` et `RW_BILLBOARD`) les fond d’un niveau à l’autre.

- Un arbre = six réels : x, y, z, taille, lacet, genre. Genre 0 sapin, 1 feuillu, 2 buisson : l’espèce vient des bosquets. `genreDe('chene')` impose une espèce de `ESPECES`, pour un semis par biome.
- Taille 1 = `HAUTEUR[genre]` mètres (13,2 / 9,3 / 1,7) : c’est la hauteur des collisions, ne pas la changer.
- Avec le lissage matériel, l’image réduite est relevée de 20 % par niveau et passe à une opacité continue : le contour net scintillait.

## Essai

`node essai/captures.mjs <dossier> 'nom|vue=talus' [--mesure]` lance serveur (port 5191) et Chromium, puis les ferme.
Vues : `essence&nom=epicea`, `talus`, `lisiere`, `foret`. Options : `sans=1`, `ombres=0`, `niveau=loin`.
