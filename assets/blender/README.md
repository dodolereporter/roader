# Modèles Blender de ROADER

Tout est généré par script, sans fichier `.blend` : modifier une cote puis relancer suffit.

```sh
B=~/.local/opt/blender/blender
$B -b --python-exit-code 1 -P assets/blender/vehicules.py    # -> apps/client/public/models/vehicules.glb
$B -b --python-exit-code 1 -P assets/blender/remorques.py    # -> apps/client/public/models/remorques.glb
python3 assets/blender/controle.py                           # noms, pivots, tailles, matériaux, poids de tous les GLB
$B -b -P assets/blender/rendu.py -- /tmp/rendus trois_quarts conduite fatigue caravane
```

- `commun.py` : matériaux du contrat, classe `Piece` (plaque percée courbée, tube, tour, loft, boîte biseautée, texte), emblème, export.
- `vehicules.py` : l'utilitaire, son habitacle, les mains, les roues.
- `remorques.py` : châssis, timon, porte, stores, ridelles, terrasse, baies, canoë.
- `controle.py` : vérifie chaque GLB présent d'après `docs/CONTRATS.md` ; code de sortie 1 en cas d'écart.
- `rendu.py`, `rendu_remorques.py` : images de contrôle à partir des GLB exportés. Avec `ROADER_ENVERS=1`, toute face vue par derrière devient rouge. Les bandes de couleur y sont simulées : dans le jeu, c'est le client qui peint la livrée.

## Règles
- Repère Blender : X à droite, Y devant, Z en haut. Aucun nœud ne porte de rotation ni d'échelle ; la position du nœud est le pivot.
- Les UV sont en mètres (projection selon l'axe dominant), sauf glaces, `pare_brise`, fonds de cadran et rideau : de 0 à 1.
- Budget : 120 000 triangles pour `vehicules.glb` (variantes comprises), 6 Mo par fichier.
- Les surfaces de carrosserie sont des fonctions (`S_flanc`, `S_aile`, `S_capot`, `S_baie`, `S_dos`) : une pièce est un contour plat percé, posé sur sa surface. Changer `FLANC` change tout le galbe d'un coup, portes et vitres comprises.
- Pas de logo de marque réelle : la calandre et le volant portent le soleil sur sommets de ROADER.
- Le pivot, les angles et les emplacements utiles (dont `place_sherlock` et `place_canard` sur la planche de bord) sont dans les `extras` du nœud.
