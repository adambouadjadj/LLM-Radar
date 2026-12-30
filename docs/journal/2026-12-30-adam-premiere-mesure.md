---
date: 2026-12-30
auteur: Adam
sujet: Retours de la première mesure réelle
---
# Retours de la première mesure réelle

Session menée par Claude Code, sur la branche `travail/onboarding`.

## Fait

- Première mesure lue sans la modifier : réponses complètes chez OpenAI et Perplexity, arrêt de Gemini expliqué, coûts comparés à l'estimation. Voir [les constats](../connaissances/api-moteurs.md).
- Fin de mesure annoncée partout, échecs relançables seuls, moteur muet arrêté, quota expliqué, coût OpenAI corrigé.
- Prompts : date du jour donnée à l'assistant, périodes passées signalées.
- « x sur n » ouvre les réponses comptées. Marque nommée dans la question signalée. Tableaux et listes mis en forme. Pas de comparaison d'un moteur sous 10 réponses.
- Concurrents ajoutés par leur site, un ou plusieurs à la fois. L'étape 2 dit ce qui a été trouvé et ce qui manque.
- Essayé dans un navigateur avec de faux moteurs, en sombre et en clair, à 375, 1440 et 3440 px. Lecture essayée sur quelques sites publics, sans rapport avec un suivi réel.

## Décidé

Voir [decisions.md](../decisions.md), premières lignes du jour.

## Inconnues

- Aucun appel avec une vraie clé dans cette session : la lecture d'un refus de quota, l'arrêt d'un moteur muet, la relance des échecs et la date donnée à l'assistant n'ont été essayés que sur des réponses simulées.
- La cause exacte de l'arrêt de Gemini n'est pas confirmée.
- Un site qui bloque les robots ne donnera pas le nom du concurrent : il se saisit à la main.
- Dans « Ce qui a bougé », le compte de la période d'avant n'est pas cliquable : l'écran Réponses n'ouvre que la période en cours.

## Suite

Relecture de la branche, puis fusion dans `master` par Adam.
