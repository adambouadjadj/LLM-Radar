---
date: 2026-12-30
auteur: Adam
sujet: Notation et base commune à toutes les marques
---

# Notation et base commune à toutes les marques

## Fait

- Note sur 100 et quatre cas par réponse, sur le dashboard, Concurrents, Analytics, Réponses et l'export CSV.
- Une seule base par marque : les questions qui ne la nomment pas. Le filtre « prompts neutres » n'existe plus. Tests ajoutés : une question qui nomme un concurrent ne change ni sa présence, ni sa note.
- Dashboard : courbe de la marque seule par défaut, compte exact dans la phrase, moteur presque tout en erreur signalé, infobulle qui ne cache plus la date.
- Alerte : anciennes mesures ignorées, moteur abandonné considéré comme réglé, bouton « Ne plus utiliser ». Base : sixième migration.
- Vérifié sur des suivis fictifs, 320 à 1440 px, clair et sombre : axe sans erreur, console vide, chaque nombre essayé ouvre son compte exact.
- AGENTS.md : règles pour travailler à plusieurs agents.

## Décidé

- Adam : la base par marque, et la note séparée de la source. Le reste est à valider, voir [decisions.md](../decisions.md).

## Inconnues

- Rien n'a été essayé avec une vraie clé.
- Barème et seuil de 10 réponses choisis sans données réelles.

## Suite

- Relecture, puis lots 2 et 3 de la notation si Adam est d'accord.
