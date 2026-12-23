# Règles de jeu et d'audio

## Temps
- Une seule horloge : `AudioContext.currentTime`. Interdit de juger avec `Date.now`, `setTimeout` ou le temps d'affichage.
- L'adaptateur d'entrée corrige la latence ; le moteur ne la corrige pas une seconde fois.

## Jugement
| Jugement | Écart maximal | Micro | Poids |
|---|---|---|---|
| perfect | ±50 ms | ±90 ms | 1 |
| good | ±100 ms | ±140 ms | 0,9 |
| ok | ±160 ms | ±200 ms | 0,6 |
| miss | au-delà | au-delà | 0 |

- Bornes incluses. Précision = somme des poids ÷ nombre de notes attendues.
- Une note jouée valide au plus une note attendue : la plus proche dans le temps, de même hauteur, non encore jugée.
- Un accord détecté au micro (`ChordEvent`) valide ensemble toutes les notes du groupe. Il compte alors pour chacune.
- Une note jouée en trop casse le combo. Hors micro, au-delà d'une tolérance de 10 % des notes attendues (arrondie au-dessus), chaque note en trop compte comme une note attendue de poids nul. Au micro, la précision ne baisse pas : la détection peut inventer des notes.
- En attente, rejouer une note déjà validée du groupe en cours est ignoré : on peut reprendre tout l'accord.
- Micro, confiance < 0,6 : ignorer l'événement, sans pénalité.
- Mode attente : le temps s'arrête à la note attendue ; le jugement porte sur la note, pas sur le rythme (`perfect` si juste du premier coup, sinon `ok`).
- Boucle : à chaque tour, les résultats du passage repartent à zéro.
- La vitesse étire le temps du morceau, pas les fenêtres de jugement.

## Guitare
- Accordage standard, MIDI de la corde 6 à la corde 1 : `40, 45, 50, 55, 59, 64`. Toujours `midi = corde à vide + case`.
- Accords, de la corde 6 à la corde 1 (x = non jouée) : Em `022000`, Am `x02210`, C `x32010`, G `320003`, D `xx0232`.

## Détection au micro
- YIN ou MPM dans un AudioWorklet, de 75 à 1100 Hz.
- `getUserMedia` avec `echoCancellation`, `noiseSuppression` et `autoGainControl` à `false`. Permettre le choix de l'entrée (interface USB).
- Une attaque produit un seul événement `on` ; éviter les doublons pendant la résonance et les erreurs d'octave.
- Accords : chromagramme comparé aux seuls accords de `ChordName`.
- Conseiller le casque : le son de l'app peut perturber la détection.
- Le son est traité localement, jamais enregistré ni envoyé.

## Synthèse
Sons générés par Web Audio (aucun échantillon à télécharger). Piano et guitare doivent être clairement distincts. Aucune saturation avec 10 notes simultanées.
