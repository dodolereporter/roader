#!/bin/bash
# Fige le chantier dans .jouer/versions/, vérifie qu'il compile et qu'un joueur y entre sans erreur, puis seulement en fait la version lancée par ./jouer.sh.
R="$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)"; V="$R/.jouer/versions/$(date +%Y%m%d-%H%M%S)"; NODE="$(cd "$R" && mise which node)"; IA="$V/essai"; L="$V/essai.log"
# outils/version-stable.sh continent : la même chose pour le grand monde
NOM=stable; [ "$1" = continent ] && { export MONDE=continent VITE_MONDE=continent; NOM=stable-continent; V="$V-continent"; IA="$V/essai"; L="$V/essai.log"; }
exec 9> "$R/.jouer/verrou-version"; flock -n 9 || { echo "Une vérification est déjà en cours"; exit 75; }
rate() { echo "VERSION REFUSÉE : $1 (la précédente reste en place)"; tail -25 "$L" 2>/dev/null | cut -c1-400; [ -n "$P" ] && touch "$IA/arret" && sleep 4 && kill "$P" 2>/dev/null; [ -n "$GARDER" ] || rm -rf -- "$V"; exit 1; }
mkdir -p "$V" && cp -a --reflink=auto "$R"/{apps,packages,outils,db,package.json,pnpm-workspace.yaml,tsconfig*.json} "$V/" && mkdir -p "$V/tests" && cp "$R"/tests/*.outils.ts "$V/tests/" && ln -s "$R/node_modules" "$V/node_modules" || rate "copie"
(cd "$V/apps/client" && "$NODE" ../../node_modules/vite/bin/vite.js build --outDir "$V/client" --emptyOutDir --logLevel error) > "$L" 2>&1 || rate "construction"
mkdir -p "$IA"/{demandes,reponses,images}; ln -s "$V/client" "$IA/client"; cp "$V/outils/ia/jeu" "$IA/jeu"; chmod +x "$IA/jeu"
# un essai interrompu peut laisser un serveur sur nos ports : on n'arrête que ceux lancés par ce script, reconnus à leur environnement
restes() { for q in $(pgrep -u "$(id -u)" node); do e=$(tr '\0' '\n' < /proc/$q/environ 2>/dev/null) || continue; grep -qx 'PORT_IA=2795' <<< "$e" && grep -q '^DOSSIER_IA=.*/\.jouer/versions/' <<< "$e" && kill "$q" 2>/dev/null; done; true; }
trap restes EXIT; restes; sleep 0.3
(cd "$V" && DOSSIER_IA="$IA" PORT_IA=2795 exec "$NODE" --import tsx outils/ia/pilote.ts) >> "$L" 2>&1 9>&- & P=$!
for _ in $(seq 140); do [ -f "$IA/pret" ] && break; kill -0 $P 2>/dev/null || rate "le jeu ne démarre pas"; sleep 0.4; done; [ -f "$IA/pret" ] || rate "le jeu ne charge pas"
O="$(timeout 40 "$IA/jeu" "tenir W 1200; touche M; attendre 600; touche M; erreurs" 2>&1)"; echo "$O" >> "$L"; { grep -q "^erreurs → " <<< "$O" && ! grep -qE "EXCEPTION|error " <<< "$O"; } || rate "erreurs en jeu"
touch "$IA/arret"; for _ in $(seq 25); do kill -0 $P 2>/dev/null || break; sleep 0.3; done; kill $P 2>/dev/null
# CANDIDATE=1 : vérifiée mais pas mise en service ; ln -sfn de .jouer/$NOM pour l'adopter
[ -n "$CANDIDATE" ] && { echo "Version candidate : $(basename "$V")"; exit 0; }
ln -sfn "$V" "$R/.jouer/$NOM.nouveau" && mv -T "$R/.jouer/$NOM.nouveau" "$R/.jouer/$NOM"; echo "Version vérifiée : $(basename "$V")"
# on garde les trois dernières ; une version encore utilisée par une partie ouverte reste
ls -1d "$R"/.jouer/versions/*/ | head -n -4 | while read -r d; do [ "${d%/}" = "$(readlink -f "$R/.jouer/stable")" ] || [ "${d%/}" = "$(readlink -f "$R/.jouer/stable-continent")" ] || pgrep -f "$(basename "$d")" > /dev/null || rm -rf -- "$d"; done
