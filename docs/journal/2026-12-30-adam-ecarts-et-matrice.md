---
date: 2026-12-30
auteur: Adam
sujet: Version pour master, écarts et matrice
---
# Version pour master, écarts et matrice

Session menée par Claude Code en autonomie, après validation des deux blocs par Adam.

## Fait

- Branche `travail/pour-master` : maquette à jour, installation sans branche dans le README, état nettoyé. Sources se lit sans défilement horizontal jusqu'à 1100 px.
- Branche `travail/ecarts-et-matrice` : « Ce qui a bougé » dans Analytics et « Qui est cité, prompt par prompt » dans Concurrents.
- Chaque nombre souligné ouvre les réponses comptées. Vérifié par un test sur toute la démo, et dans l'application, y compris sur les 3 réponses Perplexity réelles.
- Démo : certains prompts montent ou baissent nettement. Une démo déjà créée garde ses anciennes réponses.

## Décidé

Voir [decisions.md](../decisions.md), les six premières lignes.

## Inconnues

- « Ce qui a bougé » n'a été vu qu'avec la démo : les réponses réelles tiennent sur une seule période.
- Les réponses de la période d'avant ne s'ouvrent pas depuis ce bloc, Réponses ne filtre que la période en cours.

## Suite

Relecture, puis essai par Adam.
