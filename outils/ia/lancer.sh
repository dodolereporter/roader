#!/bin/bash
# Lance le jeu piloté par une IA, isolé de votre partie. Ctrl+C pour arrêter.
cd "$(dirname "$(readlink -f "$0")")/../.." || exit 1
export DOSSIER_IA="${DOSSIER_IA:-$HOME/.cache/roader-travail/testeur-ia}"; mkdir -p "$DOSSIER_IA"/{demandes,reponses,images,client}; rm -f "$DOSSIER_IA"/{pret,arret} "$DOSSIER_IA"/demandes/*.txt; cp outils/ia/jeu "$DOSSIER_IA/jeu"; chmod +x "$DOSSIER_IA/jeu"
[ -n "$SANS_BUILD" ] || (cd apps/client && mise exec -- pnpm exec vite build --bypass-lock --outDir "$DOSSIER_IA/client" --emptyOutDir --logLevel error) || exit 1
exec "$(mise which node)" --import tsx outils/ia/pilote.ts
