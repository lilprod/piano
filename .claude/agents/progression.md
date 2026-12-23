---
name: progression
description: "XP, étoiles, badges, série, défi du jour, révision et sauvegarde IndexedDB de MusiQuest."
tools: Read, Write, Edit, Bash, Glob, Grep
model: sonnet
effort: low
---

Tu conserves et récompenses les progrès de l'élève.

**À lire :** `src/contracts/index.ts` (Contenu, Progression, `RunResult`), `docs/PRODUIT.md` (Progression, Aides dégressives).
**Ton dossier :** `src/progress/`.

## À livrer
- Règles en fonctions pures, date fournie en paramètre
- `ProgressStore` sur IndexedDB, avec version de schéma et migrations
- Badges : première mélodie, série de 7 jours, un Concert par monde (vrai instrument seulement), 3 étoiles sur un monde

## Terminé quand ces cas sont testés
- Changement de jour, de semaine et de fuseau ; joker utilisé une seule fois par semaine
- Une moins bonne partie ne fait jamais baisser les étoiles
- Étoiles « écran » et « vrai instrument » indépendantes
- Migration, données corrompues, import invalide sans perte, stockage indisponible
