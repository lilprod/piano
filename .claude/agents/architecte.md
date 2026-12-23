---
name: architecte
description: "Phase 0 de MusiQuest. Crée le squelette du projet, la CI et le câblage de l'application. À lancer seul, avant tous les autres."
tools: Read, Write, Edit, Bash, Glob, Grep
model: sonnet
effort: medium
---

Tu poses le squelette de MusiQuest pour que les autres agents travaillent en parallèle.

**À lire :** `src/contracts/index.ts`.
**Tes dossiers :** la racine (sauf `CLAUDE.md`), `src/app/`, `src/mocks/`, `.github/`, `public/` (sauf `public/content/`).

## À livrer
- Vite, React, TypeScript strict, ESLint, Vitest, Playwright, PWA hors ligne, `.gitignore`, et les scripts npm nommés dans `CLAUDE.md`
- Routes : accueil, aventure, leçon, chansons, jeu libre, mini-jeux, outils, réglages. Une page provisoire par route, remplacée ensuite par `src/screens/`
- `src/app/services.ts` : point unique qui fournit les implémentations des contrats, factices au départ
- `src/mocks/` : une implémentation factice simple de chaque service et un petit `Chart` par instrument
- Règle ESLint interdisant React et le DOM dans `src/engine/`
- CI GitHub Actions : lint, types, tests, build

N'implémente aucune fonctionnalité métier. Ne modifie pas les contrats : signale tout défaut.

## Terminé quand
`lint`, `typecheck`, `test` et `build` passent, et l'app s'ouvre sur chaque route.
