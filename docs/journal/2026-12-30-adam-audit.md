---
date: 2026-12-30
auteur: Adam
sujet: Défauts trouvés par la relecture et l'audit
---
# Défauts trouvés par la relecture et l'audit

Session menée par Claude Code, sur la branche `travail/version-2`.

## Fait

- Détection : domaine en lien, caractères invisibles ou insécables, fins de phrase, expressions à ignorer par marque.
- Moteurs : refus et messages intermédiaires d'OpenAI, numéros en texte, résultats sans adresse et suites « [1-3] » de Perplexity, limite par jour, pays non pris en charge.
- Mesures : date de la mesure gardée à la relance, arrêt sur une limite par minute, réponse illisible après une coupure, appels peut-être déjà facturés annoncés.
- Affichage : « moins de 1 % », « plus de 99 % », et rappel qu'être cité ne veut pas dire être recommandé.
- Un texte piégé ne bloque plus l'analyse. Un test par point corrigé, avec des marques fictives.
- Détection repassée sur une copie locale d'une vraie base : aucune mention, source ni coût ne change.
- Parcours complet rejoué avec de faux moteurs, en clair et en sombre, à 375, 1440 et 3440 px, sans erreur console.
- Un test attendait les délais simulés de la démo et dépassait parfois 5 secondes sur GitHub : ces délais sont coupés dans les tests.

## Décidé

Voir les lignes du jour dans [decisions.md](../decisions.md).

## Inconnues

- Rien n'a été relancé avec une vraie clé : refus, limites et coupures ne sont essayés que sur des réponses simulées.
- Un lien entre parenthèses dont le libellé est le nom de la marque, et non son domaine, compte toujours comme une mention.

## Suite

- Relire puis fusionner `travail/version-2`.
