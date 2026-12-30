---
date: 2026-12-30
auteur: Adam
sujet: Troisième relecture
---
# Troisième relecture

Session menée par Claude Code en autonomie.

## Fait

- Rang : écart net jugé par un test exact, il faut au moins 6 citations contre 0. La base du calcul est écrite à l'écran.
- Évolution face aux autres : une erreur isolée ou un jour partiel ne réduit plus les prompts comparés.
- Dashboard : liens du relevé hauts de 24 pixels au moins.
- Coûts : sortie de Perplexity plafonnée, réponses tronquées comptées, colonne renommée « Coût connu ».

## Décidé

Voir [decisions.md](../decisions.md), lignes « à valider » du jour.

## Inconnues

- Aucun appel avec une vraie clé.
- Perplexity ne documente pas si le coût est fourni quand le plafond est atteint. Sans lui, l'appel reste hors du coût connu.
- Sortie de Gemini et texte lu pendant les recherches : non plafonnés.

## Suite

Essai avec une vraie clé, à une répétition, puis retours sur le design.
