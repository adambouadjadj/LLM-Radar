---
date: 2026-12-31
auteur: Adam
sujet: Fiabilité du suivi
---
# Fiabilité du suivi

## Fait

- Reproduit les interruptions masquées, la copie vide et la hausse dite nette sur une seule réponse antérieure. Tests de régression dans `execution`, `sauvegarde`, `ecarts`, `kpi` et `interface`.
- Chrome sans écran, 375 et 1440 px, avec une base neuve hors dépôt et un faux moteur local. Après 6 succès sur 72 et un rattrapage de 4 appels, seuls les 66 restants repartent. Les 72 réponses s’ouvrent, même après 400 jours. Autre interruption abandonnée séparément.
- Vérifié les bornes asymétriques, les dates sans mesure, le lien du 0 % et la console. Restauration d’une copie SQLite dans une base séparée, contrôle d’intégrité et relecture du brut.

## Décidé

Voir les [décisions du jour](../decisions.md) et les [règles de comparaison](../brief.md).

## Inconnues

Aucune clé réelle utilisée. Une coupure a été simulée en base. La facturation d’un appel resté sans réponse dépend du fournisseur.

## Suite

Relire et fusionner `travail/codex-fiabilite` après validation.
