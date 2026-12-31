---
date: 2026-12-31
auteur: Adam
sujet: Docker Compose et restauration locale
---
# Docker Compose et restauration locale

## Fait

- [Installation et reprise](../docker.md#français), serveur autonome et sonde HTTP avec lecture SQLite. Le lancement natif reste disponible.
- Serveur autonome essayé sur Windows avec Chrome à 1 440 et 375 px. Démo retrouvée après arrêt, console vide, origine étrangère refusée. Copie en ligne de 1 980 réponses fictives, intégrité SQLite vérifiée.
- [Contrôle Linux](../../scripts/verifier-docker.mjs) dans GitHub Actions pour la construction, la démo, la persistance et la restauration dans un volume neuf.
- Au premier essai Linux, la démo persistait mais Compose ne trouvait pas la copie dans le système de fichiers temporaire. Le dernier export manuel vérifié est désormais disponible sur le volume nommé.

## Décidé

Voir le [choix du conteneur local](../decisions.md).

## Inconnues

Docker Desktop absent du poste. Aucune clé réelle, aucun moteur payant, aucune mise en ligne.

## Suite

Après relecture des quatre branches, vérifier les programmations et le fuseau sur le poste retenu.
