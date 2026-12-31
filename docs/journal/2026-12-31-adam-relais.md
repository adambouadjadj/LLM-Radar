---
date: 2026-12-31
auteur: Adam
sujet: Relais entre Claude et Codex
---
# Relais entre Claude et Codex

## Fait

- [Guide et commandes](../relais.md) : partage, avis, duo, messages dans les deux sens, verrou, pause, reprise, secours sans IA. Raccourcis pour les deux agents.
- Push : SHA complet relu sur GitHub, branche tenue par l'autre clone refusée, identifiants et chemins du poste bloqués, stashs signalés.
- Démarrage : une copie en retard affiche l'état de `master`. Les journaux d'un même jour sortent dans l'ordre d'ajout, plus dans l'ordre alphabétique.
- Relecture de Codex : un dossier du clone nommé `..notes`, ou une jonction, pouvait passer pour une boîte externe. Corrigé sur les chemins réels, avec un test. Guide précisé pour la reprise après une coupure.
- [Mémo des commandes](../memo.md) pour Adam, en favori dans Obsidian.
- 21 tests sur des dépôts fictifs, avec les deux agents simulés. Ils font partie de `npm run check`.
- Panne après la fusion : une réponse de Codex refusée. Cause vérifiée : la conversation cloud de Claude avait été remplacée et l'ancienne archivée, alors que son adresse était fixe dans `.relais.json`. Claude donne maintenant son adresse à chaque message, le refus est nommé et le texte reste lisible dans la boîte.
- Destinataire : épinglée de Codex par défaut, ou fil d'origine pour répondre à une question posée ailleurs.

## Décidé

- Voir les deux lignes du jour dans [decisions.md](../decisions.md).

## Inconnues

- Essais depuis le téléphone réussis dans les deux sens, écran du PC non verrouillé. Verrouillé : pas testé.
- Une vraie passation de chantier, `duo` et un avis demandé à Codex n'ont pas encore servi ici.

## Suite

- Fusion demandée par Adam. Premier vrai relais à observer quand le besoin se présente.
