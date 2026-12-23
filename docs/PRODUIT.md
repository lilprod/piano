# Produit

**Réussite immédiate :** un débutant joue une mélodie reconnaissable en moins de 5 minutes.
**Réussite finale :** après 4 mondes, il joue 3 morceaux sur un vrai instrument, sans aide à l'écran.

## Principes
1. On joue d'abord ; la théorie tient en une phrase, au moment utile.
2. Une leçon : une seule nouveauté, 2 à 4 minutes.
3. L'erreur n'est jamais punitive : pas de vies ni de blocage ; on propose de ralentir ou de répéter.
4. On récompense la justesse, le rythme et la régularité, pas le temps passé.
5. Tout est jouable à l'écran, mais l'app encourage le passage au vrai instrument.

## Parcours de premier lancement
Choix de l'instrument → « As-tu un instrument ? »
- Oui : branchement ou micro, accordage (guitare), test de 3 notes, première leçon.
- Non : clavier ou manche à l'écran, première leçon.

Si le MIDI ou le micro est absent ou refusé, expliquer pourquoi et proposer une autre entrée.
Web MIDI est absent de Safari (iPhone, iPad) : y proposer le micro.

## Modes
| Mode | Contenu |
|---|---|
| Aventure | Carte de 4 mondes de 5 leçons par instrument, déblocage progressif |
| Chansons | 5 morceaux par instrument |
| Jeu libre | Clavier ou manche sans score ; enregistrer, réécouter, supprimer |
| Entraînement | Tempo de 50 à 100 %, boucle, mode « attente » |
| Mini-jeux | Trouve la note (oreille), Rythme express, Accord éclair (guitare) |
| Outils | Accordeur, métronome, calibration de latence |

## Aides dégressives
`full` → `partial` → `score` → `memory` (voir `AidLevel`). Chaque monde finit par un Concert sans notes défilantes.
Un monde peut être terminé à l'écran, mais le badge « Concert » exige le vrai instrument.

## Progression
- Étoiles : 60 %, 80 %, 95 % de précision. Une leçon est réussie dès 1 étoile.
- Étoiles « écran » et « vrai instrument » comptées séparément. Changer d'instrument de jeu ne fait rien perdre.
- XP d'une partie : `round(100 × précision)`, plus 50 lors de la première réussite d'une leçon. Niveau n atteint à `100 × n × (n − 1)` XP (niveau 1 à 0 XP).
- Série de jours, en date locale, avec un joker par semaine. Défi du jour identique toute la journée.
- Révision : les 5 notes ou accords les plus ratés récemment.

## Limites à dire honnêtement dans l'app
Elle ne voit pas la posture, peut se tromper au micro (surtout sur les accords) et ne remplace pas un professeur.

## Hors V1
Comptes, serveur, paiement, multijoueur, chansons sous droits, app native. Les idées vont dans `docs/BACKLOG.md`.
