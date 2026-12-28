# Licences des ressources

<!-- textures:debut -->
## Textures du décor (`apps/client/public/textures/`)

Source : Poly Haven. Licence : CC0 1.0 (domaine public, https://polyhaven.com/license). Attribution facultative, donnée ici par courtoisie.
Version 1k JPEG : couleur (`diff`), normale OpenGL (`nor`), occlusion, rugosité et métal (`arm`, absente pour herbe et sous-bois). Fichiers d'origine non modifiés ; le jeu les reteinte à l'affichage.
Récupération : `mise exec -- node scripts/telecharger-textures.ts`.

| Fichiers | Ressource | Auteurs | Page |
|---|---|---|---|
| `herbe_*.jpg` | Leafy Grass | Charlotte Baglioni | https://polyhaven.com/a/leafy_grass |
| `sousbois_*.jpg` | Forest Leaves 03 | Rob Tuytel, Dimitrios Savva | https://polyhaven.com/a/forest_leaves_03 |
| `roche_*.jpg` | Rock Face 03 | Dario Barresi, Rico Cilliers | https://polyhaven.com/a/rock_face_03 |
| `gravier_*.jpg` | Gravel Road | Amal Kumar | https://polyhaven.com/a/gravel_road |
| `neige_*.jpg` | Snow 02 | Rob Tuytel | https://polyhaven.com/a/snow_02 |
| `enrobe_*.jpg` | Asphalt 02 | Rob Tuytel | https://polyhaven.com/a/asphalt_02 |
| `paves_*.jpg` | Cobblestone Floor 08 | Rob Tuytel | https://polyhaven.com/a/cobblestone_floor_08 |
| `enduit_*.jpg` | White Rough Plaster | Rob Tuytel | https://polyhaven.com/a/white_rough_plaster |
| `moellons_*.jpg` | Stone Wall | Dario Barresi, Charlotte Baglioni | https://polyhaven.com/a/stone_wall |
| `tuiles_*.jpg` | Clay Roof Tiles 02 | Amal Kumar | https://polyhaven.com/a/clay_roof_tiles_02 |
| `planches_*.jpg` | Weathered Planks | Dario Barresi, Dimitrios Savva | https://polyhaven.com/a/weathered_planks |
<!-- textures:fin -->

## Logos de connexion (`apps/client/src/ui/marques/`)

Marques déposées de leurs propriétaires, **hors de la licence du projet** : elles servent seulement à désigner leur service sur les boutons de connexion. Fichiers d'origine, ni redessinés ni recolorés, servis par le jeu. Règles lues le 28 décembre 2026.

| Fichier | Source officielle | Conditions suivies |
|---|---|---|
| `apple.svg`, `apple-carre.svg` | « Sign in with Apple Logo », https://developer.apple.com/design/resources/ (fichiers « Left-aligned, White, Medium » et « Logo-only, White ») | Fond et texte noirs ou blancs seulement, image à la hauteur du bouton et sans recadrage, titre limité à « Continuer avec Apple », « Se connecter avec Apple » ou « S'inscrire avec Apple », taille du titre proche de 43 % de la hauteur, au moins 140 × 30 px, jamais plus petit que les autres. https://developer.apple.com/design/human-interface-guidelines/sign-in-with-apple |
| `google.png` | `signin-assets.zip` (thème clair, carré, sans texte, ×4), https://developers.google.com/identity/branding-guidelines | « G » en couleurs sur fond blanc, bord #747775, texte #1F1F1F, titre « Continuer avec Google », aussi visible que les autres connexions. |
| `google-sans.woff2` | Google Sans Medium, réduite aux lettres du bouton, https://fonts.google.com/specimen/Google+Sans | Licence SIL Open Font 1.1, © 2025 The Google Sans Project Authors. |
| `discord.svg` | « Symbol, White », https://discord.com/branding | Blanc sur la couleur #5865F2, sans déformation, avec le nom Discord à côté. Ne doit pas laisser croire que Discord soutient le jeu. |
