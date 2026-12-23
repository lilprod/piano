# Design

- Ambiance : chaleureuse, ludique, lisible par un enfant de 8 ans sans être enfantine. Inspiration bois, laiton et scène de concert.
- À éviter : dégradé violet, cartes toutes identiques, emojis comme icônes.
- Mascotte SVG originale qui réagit au jeu (attente, réussite, encouragement).
- Couleurs, espacements et typographie en variables CSS dans `src/ui/tokens.css`. Aucune valeur isolée ailleurs.
- Le rendu Canvas lit ces mêmes variables.
- Jamais d'information par la couleur seule : ajouter forme, position ou texte. Main gauche et main droite ont des formes différentes.
- Accessibilité : WCAG AA, clavier complet, focus visible, cibles tactiles ≥ 44 px, `prefers-reduced-motion` respecté.
- Mobile dès 360 px. En jeu, conseiller le paysage sans l'imposer. Sur petit écran, afficher seulement les octaves utiles.
- Guitare : prévoir l'affichage pour gaucher (`leftHanded`).
- Notes : do-ré-mi par défaut, option C-D-E. Dans les deux cas, `Chart` et `ChordName` restent inchangés ; seul l'affichage change.
- Textes dans `src/i18n/fr.ts` : tutoiement, phrases courtes, jamais culpabilisants. « Presque ! On ralentit ? » plutôt que « Échec ».
- Chaque écran gère : chargement, vide, erreur, permission refusée.
