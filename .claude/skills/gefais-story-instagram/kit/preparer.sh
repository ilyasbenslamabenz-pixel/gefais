#!/bin/bash
# Prépare un dossier de travail pour les stories : bash preparer.sh <dossier> [chemin du dépôt gefais]
# Copie le gabarit et crée src/ avec les visuels réels du site (carte, Jet d'eau, mot-symbole) et le tracé du parcours.
set -e
W="$1"; R="${2:-/home/user/gefais}"; K="$(cd "$(dirname "$0")" && pwd)"
[ -n "$W" ] || { echo "Usage : bash preparer.sh <dossier> [dépôt]"; exit 2; }
mkdir -p "$W/src"
[ -f "$W/page.html" ] || cp "$K/base.html" "$W/page.html"
cp "$R/images/gefais-mot.svg" "$W/src/"
ffmpeg -loglevel error -y -i "$R/images/carte-geneve.webp" "$W/src/carte.png"
ffmpeg -loglevel error -y -i "$R/images/geneve-jet-deau-3840.webp" -q:v 2 "$W/src/jet.jpg"
grep -o 'const SUP={.*};' "$R/activites.html" | sed 's/^const SUP=//; s/;$//' > "$W/src/sup.json"
echo "Prêt : $W (page.html + src/). Serveur : (cd $W && python3 -m http.server 8898 --bind 127.0.0.1 &)"
