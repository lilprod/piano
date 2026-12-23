# Décisions

Tenu par l'orchestrateur. Une ligne par décision.

| Décision | Raison |
|---|---|
| Application web PWA, sans serveur ni compte en V1 | Accessible partout, données sur l'appareil |
| Vrai instrument et jeu à l'écran tous deux complets | L'écran fait découvrir, le vrai instrument est la finalité |
| Sons synthétisés | Pas de licence ni de téléchargement |
| Agents dans le même répertoire, dossiers séparés | Évite les worktrees, les installations et les fusions multiples |
| Détection micro séparée des autres entrées | Seule tâche qui justifie le modèle le plus coûteux |
| Chaque agent sauvegarde sur GitHub à chaque étape, par un script commun | Ne rien perdre en cas d'interruption, sans conflit entre agents |
| Routes par ancre (`#/…`), sans bibliothèque de routage | Fonctionne hors ligne et sur tout hébergement statique |
| `Settings.latencyMs` est la valeur conservée, `LatencyCalibrator` la valeur active | Une seule source pour la latence |
