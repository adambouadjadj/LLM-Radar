---
date: 2026-12-30
auteur: Adam
sujet: Vérification du rendu réel
---
# Vérification du rendu réel

Branche `travail/fiabilite`, partie de `travail/onboarding`.

## Fait

- Sur une copie locale d'une vraie base, sans clé, présence, marge, part de voix, position, site cité, sources et coût recalculés par un script séparé depuis le JSON brut des moteurs. Résultat : aucun écart avec la base ni avec les écrans Dashboard, Concurrents, Prompts et Moniteurs. Sources par domaine et Analytics comparés aussi, sauf les vues Pages et Recherches.
- Plus de 20 vraies réponses d'OpenAI et de Perplexity relues : marques, ordre et sources citées conformes.
- Phrases trompeuses corrigées : gagnant désigné entre deux moteurs sans écart net, rang donné à une marque jamais citée ou sur trop peu de réponses, « dans la marge » quand il n'y a pas assez de réponses pour conclure.
- Avec un seul jour de mesure, les traits qui relient les points à leur nom passaient pour des courbes. Le point est maintenant contre les noms, et la marge s'affiche.
- Un nom composé est reconnu au singulier et au pluriel. L'historique est recalculé une fois au démarrage.
- Accrocs : dernière colonne de « Qui est cité » coupée, prompts serrés sur le dashboard, bloc de coût cassé dans Moniteurs, « 2 500 » coupé en fin de ligne, tableaux qui défilent sans le dire, boutons collés sur mobile.
- Parcours complet rejoué avec de faux moteurs : création, prompts, mesure, réponse, classement. Mobile, 1440 et 3440 px, contrôle axe sans défaut, aucune erreur console.

## Décidé

Voir les lignes du jour dans [decisions.md](../decisions.md).

## Inconnues

- Rien n'a été relancé avec une vraie clé. La relance des échecs, la lecture d'un refus de quota et l'arrêt d'un moteur muet restent à voir en vrai.
- Le pluriel n'est pas apparu dans les réponses relues : il est couvert par des tests seulement.
- Évolution et « Ce qui a bougé » demandent deux mesures : vérifiés sur données simulées, pas sur de vraies.

## Suite

- Relire puis fusionner `travail/onboarding`, ensuite `travail/fiabilite`.
- Corriger les prompts à date passée, puis lancer une nouvelle mesure.
