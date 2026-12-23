# Qualité

Vérification de la phase 3, sur le build de production, dans Chromium sous Linux, avec un piano MIDI et un micro simulés.
**Aucun bug bloquant.** Aucune erreur console sur les parcours joués.

## Bugs
**Les bugs 1 à 7 sont corrigés**, comme le point à arbitrer (les notes en trop baissent la précision, sauf au micro). Bugs 3 et 6 : corrigés sans test ni nouvel essai.

### 1. Piano allumé après l'ouverture de la page : l'app ne l'écoute pas
- **Gravité :** gênant
- **Étapes :** choisir « Piano numérique (USB) », piano éteint ; ouvrir Jeu libre (ou l'étape « On découvre » d'une leçon) ; allumer le piano ; jouer.
- **Attendu :** le piano est trouvé tout seul, comme après un débranchement en cours de route.
- **Obtenu :**
  - Jeu libre : le message « Aucun piano branché » reste affiché ; Enregistrer puis jouer donne « Je n'ai rien entendu : la prise n'est pas gardée ». « Réessayer » règle le problème.
  - « On découvre » : aucun message et aucune réaction aux touches. Il faut recharger la page ou passer l'étape.
  - Leçon et chanson : le message reste jusqu'à « Réessayer » ou « Commencer », qui fonctionnent.
  - « Trouve la note » : lu dans le code, pas essayé : l'erreur d'entrée n'est jamais affichée.
- **Cause probable :** `src/screens/play/useNotes.ts` ne guette le retour de l'appareil que pour `device-lost`, pas pour `no-device`. `ExploreStage.tsx` ignore `error`.
- **Propriétaire :** interface

### 2. « Reprendre » relance la partie alors que le câble est débranché
- **Gravité :** gênant
- **Étapes :** lancer une chanson au piano ; débrancher le câble ; cliquer sur « Reprendre » (le bouton principal, qui a le focus).
- **Attendu :** la partie reste en pause tant que le piano n'est pas revenu.
- **Obtenu :** la musique repart, les notes passent et sont comptées ratées, alors que le message « Câble débranché. La partie est en pause » reste affiché.
- **Propriétaire :** interface (`src/screens/play/PlayStage.tsx`)

### 3. Le réglage système « réduire les animations » est ignoré sur la scène de jeu
- **Gravité :** mineur
- **Étapes :** activer la réduction des animations dans Windows ; laisser « Moins d'animations » décoché ; jouer.
- **Attendu :** les signes de jugement ne montent pas et ne s'effacent pas progressivement.
- **Obtenu :** ils sont animés. Le réglage vaut `false` par défaut et il est transmis au rendu, qui ne consulte donc jamais `prefers-reduced-motion` (`src/render/base.ts`, `??`). Constaté par lecture du code et par la valeur du réglage ; l'animation n'a pas été filmée. Le CSS, lui, respecte le réglage système.
- **Propriétaire :** interface (`StageCanvas.tsx`), avec progression si le réglage par défaut doit suivre le système

### 4. Une note hors du clavier affiché ne se voit pas
- **Gravité :** mineur
- **Étapes :** Jeu libre au piano, écran de 1920 px ; jouer la note MIDI 24 (grave) ou 100 (aiguë).
- **Attendu :** un repère « plus bas » ou « plus haut », ou le clavier qui suit.
- **Obtenu :** rien ne change à l'écran (22 touches blanches, environ 3 octaves). En jeu, l'élève qui se trompe de beaucoup d'octaves ne voit pas pourquoi sa note ne compte pas.
- **Propriétaire :** moteur-jeu (`src/render/piano.ts`)

### 5. Jeu libre : le message de débranchement parle d'une partie en pause
- **Gravité :** mineur
- **Étapes :** Jeu libre, Enregistrer, débrancher le piano.
- **Attendu :** un message adapté au jeu libre, et l'état de l'enregistrement.
- **Obtenu :** « La partie est en pause », alors que l'enregistrement continue.
- **Propriétaire :** interface

### 6. Micro débranché : le message demande de réessayer sans bouton « Réessayer »
- **Gravité :** mineur
- **Étapes :** jouer au micro ; débrancher le micro.
- **Attendu :** un texte en accord avec les boutons (le micro est en fait retrouvé tout seul).
- **Obtenu :** « Rebranche-le, puis réessaie », avec le seul bouton « Jouer à l'écran ».
- **Propriétaire :** interface

### 7. Au clavier, le focus est perdu après la suppression d'une prise
- **Gravité :** mineur
- **Étapes :** Jeu libre, sans souris : « Supprimer », puis « Oui, supprimer ».
- **Attendu :** le focus va à la prise suivante ou au titre « Tes prises ».
- **Obtenu :** il revient au début du document.
- **Propriétaire :** interface

## À arbitrer (conforme aux documents, mais surprenant)
- Les notes en trop ne baissent pas la précision (`docs/JEU_AUDIO.md`) : en tapant toutes les touches en rythme, on peut obtenir 3 étoiles. Lu dans le code, non joué. Sur un vrai piano, cela récompense le jeu au hasard.

## Vérifié sans problème
| Sujet | Résultat |
|---|---|
| 40 leçons et 10 chansons, chaque exercice joué (MIDI simulé) | 3 étoiles, leçon suivante ouverte, progression et badges « Concert » conservés après rechargement |
| Premier lancement, piano absent puis branché | Message clair ; « Chercher mon piano » le trouve |
| Débranchement avant le départ, pendant le décompte, en mode attente | Pause, message, reprise après rebranchement (sauf bug 2) |
| Accords et mains ensemble au MIDI ; accords de guitare aux chiffres | Jugés correctement |
| Jeu libre, export, import, fichier invalide | Conforme |
| Boucle, demi-vitesse, mode attente, mini-jeux, révision | Conforme |
| Latence MIDI avec 80 ms de retard simulé | 92 ms mesurés et conservés (gigue des minuteries du test) ; silence et frappes irrégulières expliqués |
| Micro refusé (premier lancement, jeu libre, accordeur, latence, chanson, mini-jeu) | Explication et autre entrée |
| Clavier seul | Premier lancement, leçon, pause, jeu libre ; focus visible |
| Contrastes du texte HTML et taille des cibles HTML, à 360 et 1920 px | Aucun écart relevé ; le texte dessiné dans le canvas n'est pas mesuré |
| 360 px | Aucun débordement horizontal ; les touches du clavier dessiné font environ 25 px sur les morceaux les plus larges |
| 1536 × 730 (Windows à 125 %) | Leçon et chanson sans défilement, même avec le message de débranchement |
| Hors ligne (build de production) | Toutes les routes se rechargent ; accordeur utilisable |
| Manifeste et icônes | 192 et 512 px conformes. L'icône `maskable` réutilise l'icône normale : à regarder à l'installation |

## Tests automatiques
`npm run e2e` : `parcours-complet.spec.ts` (contenu entier), `modes.spec.ts`, `premiere-lecon.spec.ts`, `routes.spec.ts`. Aides communes dans `e2e/aides.ts`.
Les étoiles y sont obtenues avec une horloge `AudioContext` pilotée : ils prouvent les enchaînements, pas la précision du rythme en temps réel (couverte par `premiere-lecon.spec.ts` pour la première leçon).
Les bugs 1, 2, 5 et 7 ont leur test dans `debranchement.spec.ts` ; le bug 4 est couvert par les tests du rendu.

## À essayer par un humain sur un vrai instrument

### Piano numérique, Chrome sous Windows (priorité)
1. Premier lancement : autorisation MIDI, nom du piano reconnu, les 3 notes affichées sont les bonnes (bonne octave).
2. Le son de l'app et celui du piano : aucune note doublée ; métronome audible par-dessus le piano.
3. Jouer juste et en rythme : les jugements semblent-ils justes, ou toujours « en retard » ? Mesurer la latence, rejouer, comparer (haut-parleurs, casque, Bluetooth).
4. Éteindre le piano en plein morceau, le rallumer, débrancher puis rebrancher l'USB : retrouvé tout seul ?
5. Allumer le piano après avoir ouvert la page (bug 1).
6. Un logiciel de musique ouvert en même temps (port MIDI occupé sous Windows) : quel message ?
7. Accords à deux mains (monde 4, « Jingle Bells ») : attaque pas tout à fait simultanée acceptée ? Pédale de sustain enfoncée : rien de bloqué ?
8. Lire les notes et les doigtés à la distance du piano ; lancer et mettre en pause sans lâcher trop souvent le piano pour la souris.
9. Un enfant de 8 ans joue une mélodie reconnaissable en moins de 5 minutes.
10. Après le monde 4 : jouer 3 morceaux sans l'app.

### Guitare et micro
1. Accordeur sur les 6 cordes, comparé à un accordeur de référence.
2. Notes seules et accords au micro, au calme puis avec du bruit ; faux positifs avec le métronome sur haut-parleurs ; au casque.
3. Interface audio USB ; débranchement ; autorisation refusée puis rétablie dans Chrome.
4. Affichage gaucher, guitare en main : le manche est-il dans le bon sens ?

### Appareils
1. Installation en PWA sur Windows et sur un téléphone (icône, plein écran), puis lancement en mode avion.
2. Jeu tactile sur un vrai téléphone et une tablette ; iPhone ou iPad avec le micro (Web MIDI absent).
