---
date: 2026-12-30
auteur: Adam
sujet: Nouveau dashboard et enregistrements visibles
---

# Nouveau dashboard et enregistrements visibles

Session menée par Claude Code, sur la branche `travail/dashboard`.

## Fait

- Dashboard refait d'après la maquette « Proposition » : une phrase, un sélecteur de moteur, la comparaison des moteurs ou le détail d'un seul, puis les prompts, les pistes et les domaines.
- Choisir un moteur filtre toute la page. La période, le tri et le concurrent comparé restent dans l'adresse.
- Volet de lecture : les réponses derrière un chiffre s'ouvrent à droite, avec les flèches, Échap et le retour du focus.
- Écran Prompts : « Enregistré » visible après chaque changement, alerte avant de partir avec un texte non enregistré. Un refus ne fait plus disparaître le bouton « Enregistrer ».
- Anciens styles du dashboard retirés.
- Vérifié dans un navigateur sur dix projets fictifs, de 320 à 3440 px, en clair et en sombre, sans erreur de console ni défaut d'accessibilité relevé par axe. 500 liens cliqués : chacun ouvre le nombre de réponses annoncé.
- États vides vus à l'écran : période sans mesure, moteur en panne, moteur sans réponse, moins de 10 réponses, une seule mesure, aucun concurrent, treize marques, uniquement des prompts avec la marque.
- Essai avec 9 moteurs simulés, retiré ensuite. Il a montré une grille illisible à 1440 px, corrigée.

## Décidé

- Voir les cinq premières lignes de [decisions.md](../decisions.md).

## Inconnues

- Rien n'a été essayé avec une vraie clé : aucun appel payant pendant ce travail.
- L'alerte du bouton Précédent dépend d'une fonction récente des navigateurs. Essayée dans Chromium seulement. Sans elle, le retour se fait sans question.

## Suite

- Adam essaie le dashboard sur ses mesures.
- Vérifier dans la doc OpenAI si le mode arrière-plan baisse le coût des mesures planifiées.
