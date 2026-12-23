# MusiQuest

Apprendre le piano et la guitare en jouant.

MusiQuest est une application web installable, en français, pour débutants dès 8 ans. Elle montre quoi jouer, écoute l'élève et lui répond tout de suite. **Son but : savoir jouer sur un vrai instrument, même sans l'application.**

> **État : en test.** Les 55 leçons, les 12 chansons et tous les écrans sont en place, et la progression est conservée. L’application n’a pas encore été validée sur un vrai piano ni une vraie guitare.
>
> **En ligne :** https://musiquest-omega.vercel.app

## Fonctions prévues

- **Aventure** : 20 leçons courtes par instrument, de la première note aux premiers accords
- **Chansons** : 5 morceaux du domaine public par instrument
- **Jeu libre** : clavier ou manche à l'écran, avec enregistrement et réécoute
- **Entraînement** : tempo ralenti, passage en boucle, attente de la bonne note
- **Mini-jeux** : oreille, rythme, changements d'accords
- **Outils** : accordeur, métronome, calibration
- **Progression** : étoiles, niveaux, badges, défi du jour

## Comment jouer

| Entrée | Piano | Guitare |
|---|---|---|
| Écran tactile ou souris | Oui | Oui |
| Clavier d'ordinateur | Oui | – |
| Câble USB (MIDI) | Oui | – |
| Micro ou interface audio | Notes seules surtout | Notes seules et accords simples |

## Navigateurs

| Appareil | Navigateur conseillé | MIDI |
|---|---|---|
| Windows, macOS, Linux | Chrome ou Edge | Oui |
| Android | Chrome | Oui |
| iPhone, iPad | Safari | Non : utiliser le micro ou l'écran |

Hors `localhost`, le micro, le MIDI et l'installation exigent une adresse en `https`.

## Installation pour développer

Prérequis : Node.js 22 et npm.

```bash
git clone https://github.com/lilprod/piano.git
cd piano
npm install
npm run dev
```

| Commande | Rôle |
|---|---|
| `npm run dev` | Lancer l'application en local |
| `npm run lint` | Vérifier le style du code |
| `npm run typecheck` | Vérifier les types |
| `npm test` | Lancer les tests unitaires |
| `npm run e2e` | Lancer les tests dans un navigateur |
| `npm run build` | Produire la version à mettre en ligne |

## Organisation

| Dossier | Contenu |
|---|---|
| `src/contracts/` | Types partagés, source de vérité |
| `src/app/` | Routes et branchement des services |
| `src/audio/`, `src/input/` | Sons, MIDI, clavier, tactile |
| `src/detection/` | Écoute au micro, accordeur, latence |
| `src/engine/`, `src/render/` | Règles du jeu et affichage |
| `src/content/` | Leçons, chansons, accords |
| `src/progress/` | Progression et sauvegarde |
| `src/ui/`, `src/screens/`, `src/i18n/` | Interface et textes |
| `docs/` | Produit, design, programme, règles audio, décisions |

Le projet est développé avec des sous-agents Claude Code : règles communes dans [`CLAUDE.md`](CLAUDE.md), fiches dans `.claude/agents/`, déroulement dans [`docs/ORCHESTRATION.md`](docs/ORCHESTRATION.md).

## Vie privée

Pas de compte ni de serveur. La progression reste sur l'appareil. Le son du micro est analysé localement, jamais enregistré ni envoyé.

## Limites connues

- L'application ne voit pas les mains et ne corrige pas la posture.
- La détection au micro peut se tromper, surtout sur les accords.
- La progression ne passe d'un appareil à l'autre que par export et import.
- Elle enseigne les bases et ne remplace pas un professeur.
