---
name: gefais-story-instagram
description: "Use when asked to create Instagram stories, reels covers, posts or short videos for GE-FAIS (maraude announcements, volunteer recruitment, donation calls). Produces 1080×1920 PNG and MP4 rendered in code with the brand, real data (route, photo, map) and the agency rules that the committee validated."
user-invocable: true
---

# Stories Instagram GE-FAIS

Les stories sont dessinées **en code** (HTML, SVG, canvas) puis rendues image par image avec Playwright et ffmpeg. Aucune image générée par IA, aucune photo de stock. Appliquez aussi `gefais-voix` (textes) et `gefais-faits-charte` (faits, dignité).

## Ce que le comité attend

- **Une idée avant un style.** Chaque pièce a un concept résumable en une phrase (insight, jeu de mots, détournement, donnée mise en scène). Le gabarit typographique « propre » seul a été jugé pas assez créatif.
- **Des vraies données mises en scène.** La pièce préférée du comité : le vrai trajet de la maraude qui se dessine point par point sur la carte de Genève avec un compteur de kilomètres.
- Pour aller plus loin en exigence artistique : écrire d'abord un court manifeste visuel, puis exécuter et faire une passe de finition (méthode de la skill `canvas-design` d'Anthropic).
- Pour une série : plusieurs territoires créatifs, 5 exécutions vraiment différentes par territoire, un catalogue pour que le comité choisisse.

## Marque

- Couleurs : encre `#0e0d0c`, papier `#f3f1ec`, rouge `#d42a20`, rouge logo `#ee1e27`, jaune `#fdc915`.
- Polices (Google Fonts) : Archivo (axe `wdth` 62–125), IBM Plex Mono (annotations), Instrument Serif italique (phrase humaine).
- Signature : mot-symbole `.mot` (masque de `src/gefais-mot.svg`) et/ou anneau du logo `anneau()` ; **le point rouge et le point jaune doivent rester visibles**.
- Pas de date ni d'heure inventée : « ce soir », ou la date donnée par le comité.

## Mise en route

```bash
K=/home/user/gefais/.claude/skills/gefais-story-instagram/kit
W=<scratchpad>/stories-travail            # jamais dans le dépôt
bash $K/preparer.sh $W                   # page.html (gabarit) + src/ (carte, Jet d'eau, mot-symbole, tracé sup.json)
(cd $W && python3 -m http.server 8898 --bind 127.0.0.1 >/dev/null 2>&1 &)
# éditez $W/page.html : une entrée par ID dans DESIGNS (I001… images, V001… vidéos avec duree 6–10 s)
node $K/render.js http://127.0.0.1:8898/page.html I001,V001 $W
bash $K/planche.sh $W/out $W/out/planche.jpg   # planche contact à regarder (outil Read)
```

Données du tracé : `src/sup.json` = `{W,H,route:[[x,y]…],legsKm:[…],arrets:[[x,y]×4],passages:[{n,x,y}]}` en coordonnées de la carte à demi-échelle (`src/carte.png` fait 2×W). Crédit obligatoire si la carte est visible : « © contributeurs OpenStreetMap ». Toujours afficher « le parcours peut varier » quand le trajet est détaillé.

## Règles techniques apprises

- Zone sûre : rien d'important au-dessus de y = 230 ni sous y = 1640 ; marges ≥ 64 px.
- Jambages (g, p, q) : la classe `.ligne` du gabarit a `padding-bottom:.2em;margin-bottom:-.2em` ; la révélation translate à 150 % pour ne rien laisser dépasser au départ. Ne pas réduire ces valeurs.
- Vidéos **déterministes** : même t → même image (pas de `Math.random()` sans graine, pas d'animation CSS, pas de `setTimeout`). Grain : `grain(Math.floor(t*12), opacité)`.
- Mouvement lent, sans rebond ; la dernière seconde tient pour être lisible en pause. Pas de son (la musique s'ajoute dans Instagram).
- La machine de travail a peu de processeurs : rendre les images d'abord, vérifier, puis les vidéos une par une ; vérifier une vidéo en extrayant quelques images (`ffmpeg -ss t -i V.mp4 -frames:v 1 x.jpg`) plutôt qu'en la re-rendant.
- Canva : l'import automatique accepte les PNG mais **refuse les MP4** ; les vidéos s'envoient directement au comité (ou s'importent à la main dans Canva).
- Vérifier visuellement chaque pièce en pleine résolution avant de la montrer : chevauchements, textes coupés, typographie française (espaces insécables).

## Livraison

Envoyer les PNG/MP4 au comité pour validation ; rien n'est publié sans son accord. Proposer le texte de légende et le sticker lien (gefais.ch/adhesion pour le recrutement).
