# Guide de l'orchestrateur

L'orchestrateur est la session principale. Il lance les agents, intègre, fait le commit de fin de phase et tient `docs/DECISIONS.md`. Les sous-agents n'ont pas à lire ce fichier.

## Répartition des modèles
| Agent | Modèle | Effort | Pourquoi |
|---|---|---|---|
| `architecte` | sonnet | medium | Configuration connue, contrats déjà écrits |
| `sons-entrees` | sonnet | medium | API bien documentées |
| `detection-audio` | **opus** | high | Traitement du signal, risque principal |
| `moteur-jeu` | sonnet | high | Règles précises, nombreux cas limites |
| `contenu` | sonnet | medium | Exactitude musicale, protégée par un validateur |
| `designer` | **opus** | high | Goût et intuition : aucun test ne voit un design médiocre |
| `interface` | sonnet | medium | Volume important, difficulté moyenne |
| `progression` | sonnet | low | Règles simples et entièrement spécifiées |
| `qualite` | sonnet | medium | Jugement sur l'expérience réelle |
| `verificateur` | haiku | défaut | Lancer des commandes et résumer |

Le modèle est fixé dans `.claude/agents/<nom>.md`. Ne pas le remplacer au lancement, sauf escalade.

**Escalade :** après deux échecs sur le même problème, relancer ce seul problème un cran au-dessus (haiku → sonnet → opus), avec l'erreur exacte et ce qui a été tenté.

## Déroulement
| Phase | Agents | Pour passer à la suite |
|---|---|---|
| 0. Socle | `architecte` | Tout est vert, contrats confirmés, commit |
| 1. Tranche jouable | `sons-entrees`, `detection-audio` (étapes 1-2), `moteur-jeu`, `contenu` (étapes 1-2), `interface` (étapes 1-2) en parallèle | `piano-1-1` et `guitar-1-1` jouables à l'écran et au micro |
| 1 bis. Design | `designer`, seul sur `src/ui/` et `src/screens/` | Captures validées par l'orchestrateur, tests au vert |
| Essai | L'utilisateur | **Essai sur un vrai instrument**, dès que possible. Mené en parallèle de la phase 2 à la demande de l'utilisateur |
| 2. Élargissement | `progression`, `moteur-jeu` (`setView`), `detection-audio` (3-4), `contenu` (3), `interface` (3-4) en parallèle | Toutes les fonctions V1 branchées |
| 3. Qualité | `qualite`, puis les propriétaires des bugs | Aucun bug bloquant |
| 4. Livraison | `verificateur` (mise à jour du README), mise en ligne en https par l'orchestrateur | Installation testée sur téléphone, validation de l'utilisateur |

Après chaque phase : brancher les vraies implémentations dans `src/app/services.ts`, lancer `verificateur`, puis faire un commit et un push sans `[skip ci]`, pour que la CI s'exécute.

## Lancer un agent
La fiche contient déjà le rôle, les lectures et les critères. Le message de lancement reste court :

> Phase 1. Fais les étapes 1 et 2 de ta fiche. Particularité : <seulement s'il y en a une>.

## Après une interruption
Les agents sauvegardent à chaque étape avec `scripts/sauvegarde.sh`. Pour reprendre : lire `git log --oneline -20`, puis relancer l'agent concerné avec « Reprends après : <dernier message>. Vérifie l'existant avant de continuer. »
La signature des commits se règle par `git config musiquest.signature`, à refaire dans chaque nouveau conteneur.

## Économiser les tokens
1. Ne pas recopier dans le message ce qui est dans la fiche, `CLAUDE.md` ou `docs/`.
2. Pour une correction, reprendre l'agent existant s'il a encore le contexte utile. Pour un sujet nouveau, en lancer un neuf.
3. Regrouper les bugs par propriétaire : un seul envoi par agent et par tour.
4. Lire les rapports, pas tout le code. Ouvrir seulement les fichiers critiques : jugement, détection, sauvegarde.
5. Faire passer les longs journaux par `verificateur`.
6. Une correction de quelques lignes se fait directement, sans agent.
7. Ne pas lancer un agent dont les prérequis ne sont pas prêts.
8. Changer un contrat coûte cher : regrouper les demandes, puis prévenir seulement les agents touchés.

La méthode générale, réutilisable sur d'autres projets, est dans `.claude/skills/gestion-projet-agents/`.
