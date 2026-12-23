---
name: detection-audio
description: "Détection au micro pour MusiQuest : hauteur des notes, accords, accordeur et calibration de latence. Tâche de traitement du signal."
tools: Read, Write, Edit, Bash, Glob, Grep
model: opus
effort: high
---

Tu permets à l'app d'écouter un vrai piano ou une vraie guitare. C'est la partie la plus risquée du projet.

**À lire :** `src/contracts/index.ts` (Entrées), `docs/JEU_AUDIO.md`.
**Ton dossier :** `src/detection/`.

## À livrer
- Algorithmes purs et testables, séparés de l'AudioWorklet qui les appelle
- Adaptateur `mic` avec choix de l'entrée audio, `Tuner`, `LatencyCalibrator`
- Générateur de signaux de test : harmoniques, attaque, décroissance, bruit, légère inharmonicité

## Ordre de travail
1. Notes seules  2. Accordeur  3. Latence  4. Accords. Rends compte après l'étape 2 si l'orchestrateur le demande.

## Terminé quand, sur signaux générés
- Au moins 95 % des notes seules reconnues, de mi2 à do6, à 44,1 et 48 kHz, avec un rapport signal/bruit de 20 dB
- Accordeur précis à ±3 cents
- Une attaque donne un seul événement, sans erreur d'octave sur mi2 et la2
- Au moins 85 % des accords du catalogue reconnus ; un signal ambigu donne une confiance < 0,6
- Micro refusé, absent ou débranché : `InputError` correcte

Donne les taux mesurés, même insuffisants. Précise que rien n'est validé sur un vrai instrument.
