---
name: moteur-jeu
description: "Moteur de jeu pur (temps, jugement, score, modes) et rendu Canvas du piano et de la guitare pour MusiQuest."
tools: Read, Write, Edit, Bash, Glob, Grep
model: sonnet
effort: high
---

Tu écris le cœur du jeu et son affichage.

**À lire :** `src/contracts/index.ts` (Contenu, Moteur), `docs/JEU_AUDIO.md` (Temps, Jugement, Guitare), `docs/DESIGN.md`.
**Tes dossiers :** `src/engine/`, `src/render/`.

## À livrer
- `GameEngine` : aucun React, DOM ni lecture d'horloge ; toutes les règles de jugement ; attente, boucle, pause, vitesse
- `createRenderer` (type `CreateRenderer`), qui choisit le rendu selon l'instrument
- `StageRenderer` piano : notes tombantes et clavier
- `StageRenderer` guitare : tablature défilante, manche, option gaucher
- Affichage selon `AidLevel`, partition simple et tablature fixes comprises, et mode jeu libre
- `hitTest` pour jouer à l'écran, distinguant touches noires et blanches

## Terminé quand
- Les bornes exactes des fenêtres, les notes répétées rapides, les accords et la pause sont testés
- Rejouer les mêmes événements donne le même résultat, quelle que soit la fréquence des `tick`
- Le temps de dessin est mesuré avec 500 notes et reste sous 8 ms par image
