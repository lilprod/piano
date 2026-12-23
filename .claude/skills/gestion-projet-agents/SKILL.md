---
name: gestion-projet-agents
description: "Organise un projet confié à plusieurs sous-agents : cadrage, documents courts par agent, contrats partagés, choix du modèle selon la difficulté, phases avec points de contrôle et économie de tokens. À utiliser dès que l'utilisateur veut démarrer ou structurer un projet de plusieurs modules, répartir le travail entre agents, écrire des prompts ou des fiches de sous-agents, choisir entre haiku, sonnet et opus, réduire le coût en tokens, ou demande « gère ce projet », « prépare le projet pour les agents » ou « applique mes bonnes pratiques de gestion de projet », même sans citer ce skill."
---

# Gestion de projet par sous-agents

Un sous-agent démarre sans rien savoir. La qualité vient donc de ce qu'il lit, et le coût de tout ce qu'il lit inutilement. D'où deux principes : **une information n'est écrite qu'à un seul endroit**, et **chaque agent ne lit que ce qui sert à sa tâche**.

## 0. Faut-il des sous-agents ?
Une tâche qui tient dans une session se fait directement. Les agents se justifient quand plusieurs parties indépendantes avancent en parallèle, ou quand une partie produit de longs journaux à isoler. Sinon, le dire et travailler sans eux.

Préparer les documents n'autorise pas à lancer les agents : attendre que l'utilisateur le demande.

## 1. Cadrer
Regarder d'abord l'existant (dépôt, documents, conventions). Établir ensuite :
- la **finalité**, dans les mots de l'utilisateur, distincte des moyens
- un critère de réussite observable
- le périmètre de la V1 et ce qui en est exclu
- le **risque principal** : ce qui peut faire échouer le projet

Ne poser que les questions dont la réponse change le plan. Pour le reste, choisir et le signaler.

## 2. Découper
- Un agent = une responsabilité, des dossiers à lui seul. Deux agents n'écrivent jamais dans le même fichier.
- Isoler la partie vraiment difficile : elle seule recevra un modèle coûteux.
- Viser le moins d'agents possible. Fusionner ceux qui devraient lire les mêmes choses et s'attendre l'un l'autre.
- Écrire les **contrats** (types, formats, interfaces) avant tout travail parallèle, dans un vrai fichier du projet, et les vérifier. C'est ce qui permet d'avancer avec des données factices et d'assembler sans surprise.

## 3. Choisir le modèle
| Travail | Modèle | Effort |
|---|---|---|
| Mécanique, facile à vérifier : lancer des tests, résumer, reformater | haiku | défaut |
| Spécifié et courant : écrans, API, contenu, tests | sonnet | low à medium |
| Spécifié mais plein de cas limites | sonnet | high |
| Incertain, algorithmique, ou erreur coûteuse et difficile à voir | opus | high |

Se demander : « Si l'agent se trompe, un test le verra-t-il ? » Si oui, descendre d'un cran. Si l'erreur passerait inaperçue, monter d'un cran ou, mieux, ajouter une vérification automatique.

**Escalade :** après deux échecs sur un même problème, relancer ce seul problème un cran au-dessus, avec l'erreur exacte et ce qui a été tenté. Ne pas monter tout l'agent.

Utiliser les alias (`haiku`, `sonnet`, `opus`), qui suivent les nouvelles versions. Vérifier qu'ils sont disponibles.

## 4. Écrire les documents
Lire `references/modeles.md` et en adapter les modèles. Adapter les noms à un projet existant et compléter ses fichiers plutôt que les remplacer.

| Fichier | Contenu | Lecteur |
|---|---|---|
| `CLAUDE.md` | Règles communes, commandes, format du rapport (moins de 300 mots) | Tous, automatiquement |
| `.claude/agents/<nom>.md` | Rôle, lectures, dossiers, livrables, critères de fin (moins de 250 mots) | Cet agent |
| Fichier de contrats | Types et interfaces partagés | Agents concernés |
| `docs/<SUJET>.md` | Une référence par sujet, citée par section | Agents concernés |
| `docs/ORCHESTRATION.md` | Modèles, phases, règles de lancement | Orchestrateur |
| `docs/DECISIONS.md` | Une ligne par décision, avec sa raison | Orchestrateur |

Ne créer que les fichiers utiles au projet.

Les critères de fin doivent être vérifiables : « 95 % des cas du jeu de test » plutôt que « fonctionne bien ». Ajouter les pièges que l'agent ne devinerait pas ; omettre ce qu'il sait déjà.

Avant de livrer, vérifier : en-têtes YAML valides, dossiers sans recouvrement, chaque document cité existe, chaque livrable a un propriétaire, contrats valides.

## 5. Dérouler
1. **Socle**, un seul agent : structure, outils, données factices.
2. **Tranche complète** : la plus petite version utilisable de bout en bout, qui affronte le risque principal.
3. **Pause** : l'utilisateur essaie en conditions réelles. Corriger ici coûte beaucoup moins cher qu'après l'élargissement.
4. **Élargissement** en parallèle.
5. **Qualité** : un agent signale, les propriétaires corrigent.
6. **Livraison**.

Après chaque phase : intégrer, vérifier, enregistrer.

**Sauvegarde continue :** si l'utilisateur autorise les push sur la branche de travail, chaque agent enregistre et envoie ses propres dossiers après chaque étape, pour ne rien perdre en cas d'interruption. Dans un répertoire partagé, passer par `scripts/sauvegarde.sh` (à copier dans le projet) : il met les agents en file, n'enregistre que les dossiers indiqués et refuse `main`. Interdire aux agents les autres commandes Git qui écrivent. Sans cette autorisation, l'orchestrateur seul fait les commits.

## 6. Économiser les tokens
- Message de lancement court : phase, étapes, particularité. Ne pas recopier la fiche.
- Limiter `tools` au nécessaire : chaque définition d'outil occupe le contexte de l'agent.
- Rapports plafonnés (25 lignes), sans code recopié. Longs journaux résumés par un agent haiku.
- Reprendre un agent pour corriger son propre travail ; en lancer un neuf pour un autre sujet.
- Regrouper les corrections par propriétaire.
- Faire soi-même une correction de quelques lignes.
- Lire les rapports, puis ouvrir seulement les fichiers critiques.

L'économie ne porte jamais sur les tests ni sur la vérification du risque principal : un défaut découvert tard coûte plus que les tokens épargnés.

## 7. Rendre compte
Dire ce qui est fait et prouvé, ce qui ne l'est pas, et ce que seul un humain peut valider. Vérifier les affirmations importantes d'un agent avant de les transmettre.
