# Habillage des lieux

Objets du décor extérieur, générés par script. Sortie : `apps/client/public/models/habillage/` (un GLB par famille, `manifeste.json`)
et `packages/world/src/habillage.fiches.json` (encombrements lus par le moteur de placement).

```sh
python3 textures.py                       # cordage, filet, planche d'affiches (dessins originaux)
blender -b --python-exit-code 1 -P quai.py   # puis rue, garage, campagne, facades, traces, biomes
ROADER_SEUL=barque,ancre blender -b -P quai.py   # essai de quelques objets, hors du dépôt
```

- `socle.py` : matières, usure, occlusion cuite, trois niveaux de détail, écriture du GLB. Les formes de base viennent de `../catalogue/`.
- Ajouter un objet : une fonction `@decor('cle', 'Nom', solide=, mural=, teinte=)`, relancer la famille, puis citer la clé dans une scène de `packages/world/src/habillage.ts`.
- 16 octets par sommet : la matière est un rang de la palette (`extras.palette`), logé dans le 4e mot de la position ; l'occlusion est dans le 4e octet de la normale.
- Repère Blender : X droite, Y devant, Z haut ; origine au sol. Objet mural : dos au plan Y = 0.

Tout est original. Textures partagées : celles du catalogue et du bâti (voir `../catalogue/`), sous leurs licences d'origine.
