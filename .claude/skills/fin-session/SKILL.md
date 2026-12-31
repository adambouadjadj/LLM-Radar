---
name: fin-session
description: Clôture une session de travail sur LLM Radar (journal, décisions, connaissances, état, contrôle des secrets, commit, push de la branche de travail). Utiliser quand on dit « fin de session » ou « fais tes actions de fin de session ».
---

# /fin-session

Commun à Claude Code et Codex. Si les crédits manquent, faire plutôt une [pause](../../../docs/relais.md) tout de suite.

1. **Journal** : créer `docs/journal/AAAA-MM-JJ-prenom-sujet.md` selon le modèle de `docs/journal/README.md`. Prénom = la personne qui pilote. Si le fichier existe, préciser le sujet au lieu d'écraser.
2. **Décisions** : chaque choix devient une ligne en haut du tableau de `docs/decisions.md`, avec sa raison et qui a tranché. Un choix pris par l'agent seul est noté « agent, à valider ».
3. **Connaissances** : seulement si la session a appris quelque chose de réutilisable. Compléter la note existante, sinon en créer une et l'ajouter à l'index.
4. **État**. Appliquer le [contrôle après fusion](../../../AGENTS.md#suivi-de-session). Dans `docs/etat.md`, modifier uniquement les lignes concernées et la date. Si la fusion reste à faire, rappeler dans le résumé qui vérifiera l’état après la fusion.
5. **Contrôle** : `npm run check`. Corriger les erreurs.
6. **Branche** : si on est sur `master`, créer `travail/sujet-court` avec `git switch -c`.
7. **Secrets** : `node scripts/sync.mjs secrets`. En cas d'alerte, s'arrêter et prévenir, sans afficher la valeur.
8. **Commit** : relire `git status` et `git diff`, n'ajouter que les fichiers de la session, message court en anglais.
9. **Push** : `node scripts/sync.mjs pousser`. En cas de refus, expliquer pourquoi et s'arrêter : pas de push forcé, pas d'autre moyen de pousser.
10. **Relais** : si le chantier est tenu, `node scripts/ia.mjs point <sujet> <agent>` avec « terminé », puis `liberer <sujet> <agent>`.
11. **Résumé** : donner le SHA confirmé, dire si tout est sur GitHub ou ce qui reste sur ce PC, puis ce qui est fait, ce qui reste, ce qui attend une décision.

Session en lecture seule : ne rien écrire, le dire.
