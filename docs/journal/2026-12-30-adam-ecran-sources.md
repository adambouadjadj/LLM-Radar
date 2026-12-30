---
date: 2026-12-30
auteur: Adam
sujet: Écran Sources
---
# Écran Sources

Session menée par Claude Code en autonomie, sur la branche `travail/ecran-sources`.

## Fait

- Écran Sources, un moteur à la fois : domaines, pages, recherches, et « Là où vous manquez ».
- Chaque nombre ouvre les réponses comptées. Vérifié par un test sur toute la démo, et dans l'application sur 3 réponses Perplexity réelles déjà enregistrées.
- Export CSV : colonne `domaines_consultes`. Lien « Toutes les sources » sur le dashboard.
- Démo : plusieurs pages par site, et des sites parfois absents. Une démo déjà créée garde ses anciennes sources.
- Barre « qui est nommé » par source, avec repère, à partir de 10 réponses neutres. Sur mobile, toutes les colonnes se lisent sans défilement horizontal.
- « Site cité » exclut lui aussi un prompt qui contient le nom suivi sans être classé « Marque », comme les domaines.

## Décidé

Voir [decisions.md](../decisions.md), les quatre premières lignes.

## Inconnues

- Les sources et recherches d'OpenAI n'ont été testées qu'avec des réponses simulées.
- Aucune vraie réponse ne montre encore un concurrent sans la marque : trois réponses, c'est trop peu.

## Suite

Retour d'Adam, puis fusion.
