---
date: 2026-12-30
auteur: Adam
sujet: Tarif réduit d'OpenAI pour les mesures planifiées
---

# Tarif réduit d'OpenAI pour les mesures planifiées

Session menée par Claude Code, sur la branche `travail/cout`.

## Fait

- Lecture de la doc officielle d'OpenAI, de Perplexity et de Gemini sur les tarifs réduits, résumée dans [api-moteurs.md](../connaissances/api-moteurs.md).
- Script d'essai d'un seul appel, vérifié contre un faux serveur local. Il refuse de partir deux fois.

## Décidé

- Rien n'est changé dans l'application tant que l'essai réel n'a pas répondu.

## Inconnues

- La remise s'applique-t-elle avec la recherche web, et les sources reviennent-elles comme en direct.
- Le délai réel d'une réponse à 8 heures.

## Suite

- Si Adam accepte, lancer l'essai. S'il réussit, coder le mode arrière-plan pour les mesures planifiées seulement.
