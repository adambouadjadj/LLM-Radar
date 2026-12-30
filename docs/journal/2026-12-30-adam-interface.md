---
date: 2026-12-30
auteur: Adam
sujet: Interface et version utilisable en local
---
# Interface et version utilisable en local

Session menée par Claude Code en autonomie.

## Fait

- Les neuf écrans, la création d'un suivi en quatre étapes, la recherche rapide et l'export CSV, branchés sur la base.
- Design de `design/` appliqué, clair et sombre, de 390 à 2200 pixels.
- KPI revus après relecture : moteurs séparés, prompts neutres, évolution à poids égal.
- README réel, licence MIT, contrôle automatique GitHub Actions. Installation depuis zéro vérifiée.
- Essai dans un navigateur avec la démo et de faux moteurs : adresse interne refusée, domaine invalide, clé refusée, erreurs partielles, arrêt, reprise après coupure, programmation, suppression, texte piégé affiché sans être exécuté.
- Contrôle d'accessibilité automatique (axe) sans défaut : dashboard dans les deux thèmes, les autres écrans principaux en clair sur mobile.

## Décidé

Voir [decisions.md](../decisions.md), lignes « à valider » du jour.

## Inconnues

- Aucun appel avec une vraie clé. Format réel des réponses et coûts à confirmer.
- L'assistant qui remplit la fiche et propose des prompts n'a tourné que sur des réponses simulées.
- Le contrôle automatique ne remplace pas un essai avec un lecteur d'écran.

## Suite

Retours d'Adam sur le design, puis essai avec une clé, étape 6 du [KICKOFF](../../KICKOFF.md).
