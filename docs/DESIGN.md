# Design

## Direction : le soir du concert
- **Intention** : l'élève entre en scène. Les pages sont un théâtre éclairé (rideau, tringle de laiton, plancher) ; en leçon, la salle s'éteint et il ne reste que l'instrument.
- **Idée signature : tout est une touche.** Un bouton s'enfonce comme une touche de piano, les étapes d'une leçon sont un petit clavier dont les touches restent enfoncées, les notes d'essai allument trois touches.
- **Palette** : velours lie-de-vin (fond), rouge rideau (décor), bois miel, encre brune. Le **laiton** est réservé à l'action principale, au score et à ce qui est gagné. Le bleu lagon ne sert qu'à la main gauche, à la note attendue et à de petits accents. Le papier clair ne sert qu'à lire.
- **Typographie** : Caprasimo (titres, chiffres, gros boutons ; jamais de texte long ni de graisse) et Lexend (tout le reste, Canvas compris). Licence SIL OFL 1.1, servies par l'app via `@fontsource`, sous-ensemble latin.
- **Formes** : presque droites en haut, arrondies en bas, avec une tranche de `--key-travel`. Le papier garde des coins francs.
- **Mouvement** : enfoncement (`--duration-fast`) et entrée en scène (`--duration-slow`). Rien ne tourne en boucle sans fin.
- **Tic**, la mascotte, est un métronome : `idle` écoute, `happy` fête, `cheer` encourage. Un seul Tic par écran.

## Règles
- Ambiance chaleureuse, ludique, lisible par un enfant de 8 ans sans être enfantine. Pas de dégradé violet, de cartes toutes identiques ni d'emojis comme icônes.
- Couleurs, espacements et typographie en variables CSS dans `src/ui/tokens.css`. Le rendu Canvas lit ces mêmes variables : ne pas les renommer.
- Texte sur le fond : `--color-on-bg` et `--color-on-bg-muted`. Texte sur papier : `--color-text` et `--color-text-muted`. Ne pas les croiser.
- Une seule action principale (`btn-primary`) par écran, visible sans défiler ; `default` (ébène) pour les autres, `quiet` pour revenir ou passer.
- Jamais d'information par la couleur seule : ajouter forme, position ou texte. Main gauche et main droite ont des formes différentes.
- Accessibilité : WCAG AA, clavier complet, focus visible, cibles tactiles ≥ 44 px, `prefers-reduced-motion` respecté.
- Mobile dès 360 px. En jeu, conseiller le paysage sans l'imposer. Sur petit écran, afficher seulement les octaves utiles.
- Guitare : prévoir l'affichage pour gaucher (`leftHanded`).
- Notes : do-ré-mi par défaut, option C-D-E. Dans les deux cas, `Chart` et `ChordName` restent inchangés ; seul l'affichage change.
- Textes dans `src/i18n/fr.ts` : tutoiement, phrases courtes, jamais culpabilisants. « Presque ! On ralentit ? » plutôt que « Échec ».
- Chaque écran gère : chargement, vide, erreur, permission refusée.

## Composer un écran
- Structure : `<main id="contenu" tabIndex={-1} className="page">`, puis `<Scene />` en premier si l'écran est éclairé. Un `main` sans classe est traité comme une page provisoire.
- Pièces de `src/ui` : `Scene`, `Art` (piano, guitare, écran, câble, micro), `Mascot`, `StepKeys`, `Stars`, `Fanfare`, `StateMessage`, `Notice`, `Button`, `LinkButton`.
- Leçon : `page page-lesson` occupe exactement la hauteur de la fenêtre ; `.stage-set` prend la place restante. Tout ajout au-dessus de la scène lui prend de la hauteur : vérifier à 1280 × 720. Commencer et Reprendre sont posés sur la scène.

## Écrans à venir
- **Aventure** : un décor par monde, jusqu’à 6 (même `Scene`, lumière différente : `.world-N` dans `adventure.css`). Les 5 leçons d'un monde sont 5 grandes touches : enfoncée en laiton avec ses étoiles, allumée pour la suivante, ivoire avec cadenas si fermée. La 6e, noire et plus haute, est le Concert. Tic se tient sur la leçon en cours.
- **Chansons** : un programme de concert sur papier. Une ligne par morceau : titre en Caprasimo, difficulté en notes, étoiles. Pas de grille de cartes.
- **Jeu libre** : salle éteinte, instrument en pleine largeur ; une barre avec un gros bouton Enregistrer, les prises en liste dessous.
- **Mini-jeux** : trois affiches de tailles différentes, chacune avec son dessin ; le défi du jour est la plus grande.
- **Outils** : accordeur (le cadran existant, en grand), métronome (Tic bat la mesure), calibration en 3 étapes numérotées.
- **Réglages** : une seule feuille de papier, groupes séparés par un filet, effet visible aussitôt.
