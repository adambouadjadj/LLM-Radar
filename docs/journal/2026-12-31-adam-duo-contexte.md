---
date: 2026-12-31
auteur: Adam
sujet: Contexte du projet pour avis et duo
---
# Contexte du projet pour avis et duo

## Fait

- `avis` et `duo` passent par la conversation qui connaît le projet. `--frais` ouvre des sessions neuves, `--joindre` met des fichiers du repo dans le brief. Voir [relais.md](../relais.md).
- Copie de l'épinglée de Codex essayée pour de vrai : elle marche, mais relit 160 000 tokens hors cache. Abandonnée.
- Œil frais essayé en vrai sur [memo.md](../memo.md) : deux avis en 19 secondes, formulations ambiguës corrigées.
- Mode normal essayé en vrai : Codex a relu la branche depuis son épinglée, environ 6 000 tokens hors cache. Ses deux défauts sont corrigés : plafond du brief et double consultation possible.

## Décidé

- Adam : contexte par défaut, œil frais en option. Voir [decisions.md](../decisions.md).

## Inconnues

- Une épinglée restée inactive longtemps perd son cache : le premier message coûte alors autant qu'une copie. Vu après 37 minutes d'arrêt, pas après 24.

## Suite

- Fusion par Adam. Voir au prochain avis long si Codex ouvre bien un fil dédié.
