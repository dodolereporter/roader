#!/bin/bash
# Lance ROADER dans une version figée : construit le client, démarre le serveur et le jeu sur des ports à part.
# Ctrl+C sauvegarde et arrête tout. Partie enregistrée dans data-essai/.
cd "$(dirname "$(readlink -f "$0")")" || exit 1
PJ=${PORT_JEU:-5210}; PS_=${PORT_SERVEUR:-2610}; DONNEES="${DOSSIER_ESSAI:-$PWD/data-essai}"
SORTIE="${DOSSIER_SORTIE:-$PWD/.jouer/client}"
# ./jouer.sh continent : le grand monde généré, avec sa propre sauvegarde. « continent neuf » l'y recommence de zéro
if [ "$1" = continent ]; then shift; export MONDE=continent VITE_MONDE=continent; DONNEES="${DOSSIER_ESSAI:-$PWD/data-continent}"; SORTIE="${DOSSIER_SORTIE:-$PWD/.jouer-continent/client}"; fi
# Deux serveurs sur la même sauvegarde l'abîmeraient : si le jeu tourne déjà, on s'arrête là
if curl -s -o /dev/null "http://127.0.0.1:$PS_/api/etat" || curl -s -o /dev/null "http://127.0.0.1:$PJ/"; then echo "ROADER tourne déjà : http://localhost:$PJ (Ctrl+C dans son terminal pour le relancer à jour)"; exit 0; fi
# ./jouer.sh neuf : recommence de zéro. L'ancienne partie est mise de côté, jamais effacée
if [ "$1" = neuf ] && [ -d "$DONNEES" ]; then VIEUX="$DONNEES-$(date +%Y%m%d-%H%M%S)"; mv "$DONNEES" "$VIEUX" && echo "Nouvelle partie. L'ancienne est gardée dans $VIEUX"; fi
# ./jouer.sh expo : ta partie, avec toutes les pièces et tous les meubles exposés. Une copie de la sauvegarde est gardée avant la première fois
if [ "$1" = expo ]; then export EXPO=1; [ -d "$DONNEES" ] && [ ! -d "$DONNEES-avant-expo" ] && cp -a "$DONNEES" "$DONNEES-avant-expo"; fi
mkdir -p "$DONNEES"
# La dernière version vérifiée (outils/version-stable.sh). DIRECT=1 ./jouer.sh : le chantier tel quel, au risque qu'il ne démarre pas
BASE="$PWD"; STABLE=.jouer/stable; [ "$MONDE" = continent ] && STABLE=.jouer/stable-continent; [ -z "$DIRECT" ] && [ -d $STABLE/client ] && BASE="$(readlink -f $STABLE)"
if [ "$BASE" != "$PWD" ]; then SORTIE="$BASE/client"; echo "Version vérifiée du $(basename "$BASE" | sed -E 's/(....)(..)(..)-(..)(..).*/\3\/\2 à \4 h \5/')"
else mkdir -p "$SORTIE"; echo "Construction du jeu…"; (cd apps/client && mise exec -- pnpm exec vite build --bypass-lock --outDir "$SORTIE" --emptyOutDir --logLevel error) || exit 1; fi
# Avant la première partie sur une nouvelle version, une copie de la sauvegarde (serveur arrêté à cet endroit) ; les trois dernières sont gardées
VER="$(basename "$BASE")"; COPIES="$DONNEES-copies"
if [ -n "$(ls -A "$DONNEES" 2>/dev/null)" ] && [ "$(cat "$COPIES/derniere" 2>/dev/null)" != "$VER" ]; then
  C1="$COPIES/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$COPIES"
  if cp -a --reflink=auto "$DONNEES" "$C1.tmp" && mv "$C1.tmp" "$C1"; then echo "$VER" > "$COPIES/derniere"; echo "Partie copiée avant mise à jour : $C1"; ls -1d "$COPIES"/2*[0-9]/ | head -n -3 | while read -r d; do rm -rf -- "$d"; done
  else rm -rf -- "$C1.tmp"; echo "Copie de la partie impossible (disque plein ?) : rien n'est lancé, ta partie est intacte"; exit 1; fi
fi
S= C=
fin() { trap - EXIT INT TERM; [ -n "$C" ] && kill "$C" 2>/dev/null; [ -n "$S" ] && kill "$S" 2>/dev/null; wait; }
trap fin EXIT INT TERM
# TELEPHONE=1 ./jouer.sh : ouvre aussi le jeu aux appareils du même réseau (à éviter sur un wifi public)
ADRESSE=127.0.0.1; [ -n "$TELEPHONE" ] && ADRESSE=0.0.0.0
NODE="$(mise which node)"
# Toujours 15 h 30 et sans pluie pour essayer ; CIEL_FIXE= ./jouer.sh rend le jour, la nuit et la pluie
(cd "$BASE/apps/server" && VOL="${VOL-1}" CIEL_FIXE="${CIEL_FIXE-15.5}" PORT="$PS_" HOTE=127.0.0.1 DOSSIER_DONNEES="$DONNEES" exec "$NODE" --import tsx src/main.ts) & S=$!
(cd "$BASE/apps/client" && ROADER_SERVEUR=http://127.0.0.1:$PS_ exec "$NODE" ../../node_modules/vite/bin/vite.js preview --outDir "$SORTIE" --port "$PJ" --strictPort --bypass-lock --host "$ADRESSE" --logLevel error) & C=$!
for _ in $(seq 60); do curl -sf -o /dev/null http://127.0.0.1:$PS_/api/etat && curl -sf -o /dev/null http://127.0.0.1:$PJ/ && { echo "Prêt : http://localhost:$PJ"; [ -n "$TELEPHONE" ] && echo "Sur le téléphone, même wifi : http://$(ip -4 route get 192.0.2.1 | grep -oP 'src \K\S+'):$PJ"; [ -z "$SANS_NAVIGATEUR" ] && xdg-open http://localhost:$PJ >/dev/null 2>&1; break; }; sleep 0.5; done
wait -n "$S" "$C"
