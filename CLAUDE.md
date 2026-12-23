# MusiQuest

Application web (PWA) qui apprend le piano et la guitare sous forme de jeu, en français, dès 8 ans.
**Finalité : l'élève sait jouer sur un vrai instrument, même sans l'app.** On peut aussi tout jouer à l'écran, sans instrument.

## Règles communes
- Ne modifie que les dossiers de ta fiche. Problème ailleurs : signale-le, ne le corrige pas.
- `src/contracts/index.ts` est la source de vérité des types. Il est gelé : tout changement passe par l'orchestrateur.
- Ne lis que les documents cités dans ta fiche. Cherche avec Grep avant d'ouvrir un long fichier.
- Pile : React, TypeScript strict, Vite, Zustand, IndexedDB, Canvas 2D, Web Audio, Web MIDI, Vitest, Playwright, npm. Nouvelle dépendance : la demander dans ton rapport.
- Dossiers voisins pas encore prêts : utilise des données factices conformes aux contrats.
- Détail mineur ambigu : prends le plus simple et signale-le. Contrat ou périmètre : arrête-toi et demande.
- Ne désactive jamais un test, n'invente jamais un résultat, ne laisse pas de TODO caché.
- Aucun son, image ou partition sans licence claire. Aucune donnée ni aucun son du micro ne quitte l'appareil.
- Ne fais ni commit ni push : l'orchestrateur s'en charge.

## Commandes (créées en phase 0)
`npm run dev` · `npm run lint` · `npm run typecheck` · `npm test -- <dossier>` · `npm run build` · `npm run e2e`

Pendant le travail en parallèle, teste seulement ton dossier. Une erreur de type dans un dossier voisin n'est pas la tienne.

## Rapport final (25 lignes maximum, sans recopier de code)
1. Livré  2. Preuves : commandes et résultats réels  3. Non fait ou non vérifié  4. Problèmes hors périmètre  5. Décisions prises
