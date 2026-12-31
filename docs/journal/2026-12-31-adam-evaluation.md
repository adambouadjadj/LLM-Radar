---
date: 2026-12-31
auteur: Adam
sujet: Évaluation hors ligne
---
# Évaluation hors ligne

## Fait

- 36 exemples fictifs, trois lecteurs, SQLite en mémoire, rapport texte et JSON. Sortie identique dans deux fuseaux horaires.
- Six tests de l’évaluateur. Contrôle ajouté dans GitHub Actions.
- Démo de production dans Chrome sans écran sur une base neuve. Pour chaque moteur, une fiche comparée au brut relu, ordre, rang, recherche web et pages citées ou consultées conformes, aucune erreur console.

## Décidé

Conserver les écarts dans les scores et les suivre individuellement, voir les [décisions](../decisions.md).

## Inconnues

Sept écarts sur cinq exemples, détaillés dans le [guide](../evaluation.md). Aucun test avec une vraie clé ni estimation de qualité en production.

## Suite

Relire la branche après celle de fiabilité. Lier le guide depuis le futur README.
