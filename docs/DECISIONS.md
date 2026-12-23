# Décisions

Tenu par l'orchestrateur. Une ligne par décision.

| Décision | Raison |
|---|---|
| Application web PWA, sans serveur ni compte en V1 | Accessible partout, données sur l'appareil |
| Vrai instrument et jeu à l'écran tous deux complets | L'écran fait découvrir, le vrai instrument est la finalité |
| Sons synthétisés | Pas de licence ni de téléchargement |
| Agents dans le même répertoire, dossiers séparés | Évite les worktrees, les installations et les fusions multiples |
| Détection micro séparée des autres entrées | Tâche risquée, confiée seule au modèle le plus coûteux |
| Design confié à un agent dédié, avant les écrans de la phase 2 | Refaire l'apparence de deux écrans coûte moins que celle de dix |
| Chaque agent sauvegarde sur GitHub à chaque étape, par un script commun | Ne rien perdre en cas d'interruption, sans conflit entre agents |
| Routes par ancre (`#/…`), sans bibliothèque de routage | Fonctionne hors ligne et sur tout hébergement statique |
| `Settings.latencyMs` est la valeur conservée, `LatencyCalibrator` la valeur active | Une seule source pour la latence |
| Seul le défi d'une leçon, en flux à vitesse 1, donne des étoiles | En mode attente, la précision est toujours d'au moins 60 % |
| Premier essai réel : piano numérique en USB, sur ordinateur | Matériel de l'utilisateur ; la guitare et le micro restent à essayer |
| La phase 2 commence avant l'essai sur un vrai instrument | Demande de l'utilisateur ; la détection reste isolée et réglable |
| Accords de guitare à l'écran : un bouton par accord joue toutes ses cordes | Six appuis en 160 ms sont impossibles au doigt |
| Les notes en trop baissent la précision au-delà de 10 %, sauf au micro | Sinon, jouer toutes les touches en rythme donne 3 étoiles |
| Projet Vercel `musiquest` sans lien GitHub : la construction télécharge un commit précis du dépôt public | Le compte Vercel n'est pas connecté à GitHub. Un envoi sur GitHub ne publie donc rien : il faut relancer une mise en ligne avec le nouveau commit |
| Monde 5 sur les gammes pour les deux instruments, monde 6 sur les accords au piano seulement | Demande de l'utilisateur ; une seule nouveauté par monde |
| Accord de ré mineur ajouté au contrat, au piano seulement | Nécessaire au monde 6 |
| Au micro, l'app prévient avant un morceau qui mêle accords et mélodie | Sur signaux générés, 40 accords sur 160 seulement sont reconnus si la note de mélodie est étrangère à l'accord |
