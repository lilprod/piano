# Modèles de documents

Remplacer les `<…>` et supprimer toute ligne sans utilité pour le projet.

## `.claude/agents/<nom>.md`
Garder la description entre guillemets : un « : » sans guillemets rend l'en-tête YAML invalide.

```markdown
---
name: <nom-en-minuscules>
description: "<Ce que fait l'agent, quand le lancer, ce qu'il ne fait pas.>"
tools: Read, Write, Edit, Bash, Glob, Grep
model: <haiku|sonnet|opus>
effort: <low|medium|high>
---

<Mission en une phrase.>

**À lire :** `<fichier>` (<sections>).
**Tes dossiers :** `<dossier>/`.

## À livrer
- <livrable>

## Points délicats
- <piège propre au projet>

## Terminé quand
- <critère mesurable>
```

Pour un agent qui ne doit rien modifier, retirer `Write` et `Edit`. Omettre `effort` pour garder la valeur par défaut.
Si une partie est incertaine, imposer un arrêt et un rapport après la première étape.

## `CLAUDE.md`
```markdown
# <Projet>

<Une phrase.> **Finalité : <…>.**

## Règles communes
- Ne modifie que les dossiers de ta fiche. Problème ailleurs : signale-le.
- `<fichier de contrats>` est gelé : tout changement passe par l'orchestrateur.
- Ne lis que les documents cités dans ta fiche.
- Pile : <…>. Nouvelle dépendance : la demander.
- Détail mineur ambigu : le plus simple, et signale-le. Contrat ou périmètre : arrête-toi et demande.
- Ne désactive jamais un test, n'invente jamais un résultat.
- Après chaque étape : `scripts/sauvegarde.sh "<agent> : <ce qui est fait>" <tes dossiers>`. Aucune autre commande Git qui écrit.

## Commandes
<…>

## Rapport final (25 lignes maximum, sans recopier de code)
1. Livré  2. Preuves : commandes et résultats réels  3. Non fait ou non vérifié  4. Problèmes hors périmètre  5. Décisions prises
```

## `docs/ORCHESTRATION.md`
```markdown
# Guide de l'orchestrateur

| Agent | Modèle | Effort | Pourquoi |
|---|---|---|---|

| Phase | Agents | Pour passer à la suite |
|---|---|---|

**Risque principal :** <…>, affronté en phase <…>.
**Essai humain :** <quoi, quand>.
```

## Message de lancement
> Phase <n>. Fais les étapes <x> et <y> de ta fiche. Particularité : <seulement s'il y en a une>.

## Message de correction
> Problème : <attendu / obtenu>. Pour le reproduire : <commande>. Déjà tenté : <…>. Corrige la cause et ajoute un test.
