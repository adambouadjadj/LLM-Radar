---
type: fait
certitude: verifie
verifie_le: 2026-12-30
source: lecture du code au commit f3669df, comparé au dossier local et à deux sauvegardes de juin 2025. Code non lancé.
---
# Ancienne version

## Conclusion

Il n'existe pas de version plus complète ailleurs. Le repo public et le dossier local ont la même base ; les sauvegardes sont plus anciennes. L'ancien outil lançait bien les prompts, stockait les réponses et calculait mention, position et score. Seule la page dashboard était en données codées en dur.

## Pourquoi

Ce qui était cassé ou trompeur :

- un prompt déjà analysé n'était jamais relancé, donc aucun historique possible ;
- à la relance, la vérification renvoyait `true` au lieu du résultat enregistré, affiché ensuite comme un score vide ;
- `gpt-4o-search-preview` est arrêté, et Sonar Chat Completions n'est plus supporté même si ses requêtes synchrones passent encore, converties vers l'Agent API (voir [API des moteurs](api-moteurs.md)) ;
- une consigne système demandait au modèle de citer des marques, ce qui gonflait la visibilité mesurée ;
- le prompt de type marque contient le nom de la marque et comptait comme les autres.

## Comment l'appliquer

Gardé : le parcours URL, fiche, prompts, analyse ; les 4 types de prompts ; la réponse brute stockée avant analyse ; les écrans et la palette du dashboard. L'ancien code reste lisible dans l'historique : `git show f3669df`.

## Révisions
