#!/usr/bin/env bash
# Sauvegarde le travail d'un agent sur GitHub, sans toucher aux fichiers des autres.
# Usage : scripts/sauvegarde.sh "<agent> : <ce qui est fait>" <dossier> [dossier...]
set -euo pipefail

if [ $# -lt 2 ]; then
  echo "Usage : $0 \"<agent> : <message>\" <dossier> [dossier...]" >&2
  exit 2
fi
message=$1
shift
cd "$(git rev-parse --show-toplevel)"

for chemin in "$@"; do
  case $chemin in
    . | ./ | / | /* | *..* | :* | -*) echo "Chemin refusé : $chemin (donne tes dossiers précis)" >&2; exit 2 ;;
  esac
  [ -e "$chemin" ] || { echo "Chemin introuvable : $chemin" >&2; exit 2; }
done

branche=$(git branch --show-current)
case $branche in
  "" | main | master) echo "Sauvegarde refusée sur la branche « $branche »" >&2; exit 1 ;;
esac

# Un seul agent à la fois ; attente de 3 minutes maximum.
exec 9>"$(git rev-parse --git-dir)/sauvegarde.lock"
flock -w 180 9 || { echo "Une autre sauvegarde est bloquée" >&2; exit 1; }

git add -A -- "$@"
if git diff --cached --quiet -- "$@"; then
  echo "Rien de nouveau à enregistrer"
else
  signature=$(git config --get musiquest.signature || true)
  # [skip ci] : une étape intermédiaire n'a pas à lancer la CI.
  git commit -q -m "$message [skip ci]" ${signature:+-m "$signature"} -- "$@"
  echo "Enregistré : $(git log -1 --format=%h)"
fi

for attente in 2 4 8 16 0; do
  if git push -q -u origin "$branche"; then
    echo "Envoyé sur GitHub"
    exit 0
  fi
  sleep "$attente"
done
echo "Envoi impossible : le travail est enregistré localement seulement. Signale-le." >&2
exit 1
