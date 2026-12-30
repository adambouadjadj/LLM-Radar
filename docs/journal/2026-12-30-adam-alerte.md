---
date: 2026-12-30
auteur: Adam
sujet: Alerte quand une mesure se passe mal
---

# Alerte quand une mesure se passe mal

## Fait

- Alerte en haut de tous les écrans, pour tous les suivis sauf la démo : mesure en échec, coupée en route, ou programmée et pas partie. Elle donne la cause, puis le geste : réglages, compte du fournisseur, reprise ou relance.
- Elle est calculée depuis la base (`src/execution/alertes.ts`) et disparaît quand c'est réglé. Un onglet resté ouvert se met à jour quand on y revient.
- Une mesure programmée partie en retard le dit dans l'annonce de fin.
- Base : cinquième migration, avec l'heure prévue d'une mesure et le dernier passage manqué.
- Vérifié avec des données fictives : trois cas d'alerte, disparition, clair et sombre, 320 à 1440 px, axe sans erreur, console vide. Tests ajoutés.

## Décidé

- Pas de tarif lent chez les fournisseurs, choix d'Adam.
- Pas de bouton pour fermer une alerte. Seuil d'un appel sur cinq pour les pannes passagères. À valider.

## Inconnues

- Aucun essai avec un vrai refus de fournisseur : les causes viennent de messages simulés.
- L'alerte se voit en ouvrant l'application. Rien ne prévient quand elle est fermée.

## Suite

- Notation : nommé, source, ou les deux.
