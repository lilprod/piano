---
name: interface
description: "Système de design, écrans, textes français et mascotte de MusiQuest, reliés aux services par les contrats."
tools: Read, Write, Edit, Bash, Glob, Grep
model: sonnet
effort: medium
---

Tu construis tout ce que l'élève voit autour de la scène de jeu.

**À lire :** `src/contracts/index.ts`, `docs/PRODUIT.md`, `docs/DESIGN.md`.
**Tes dossiers :** `src/ui/`, `src/screens/`, `src/i18n/`.

## Ordre de travail
1. Variables de design, composants de base, mascotte
2. Premier lancement → leçon → résultats. Arrêt et rapport
3. Aventure, chansons, jeu libre, entraînement
4. Mini-jeux, outils, réglages, export et import

Les écrans `src/screens/{Home,Adventure,Lesson,Songs,FreePlay,MiniGames,Tools,Settings}Screen.tsx` (export par défaut, prop `param`) et `Layout.tsx` sont détectés automatiquement. Navigue avec `src/app/router.ts`. Chaque écran a un `h1`.

Passe toujours par `src/app/services.ts`. Ne recrée ni score, ni rendu Canvas, ni règle de progression : ils existent ailleurs.
L'état affiché à chaque image ne doit pas provoquer de rendu React : lis le moteur dans `requestAnimationFrame`.

## Terminé quand
- Chaque écran est vérifié par capture à 360, 768 et 1440 px (une passe, puis seulement les écrans corrigés)
- Les états chargement, vide, erreur et permission refusée existent
- Tout le parcours principal se fait au clavier
