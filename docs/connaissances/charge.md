---
type: fait
certitude: verifie
verifie_le: 2026-12-30
source: essai local sur des données simulées, un an de mesures quotidiennes, application buildée, un seul PC Windows
---
# Tenue sur un an de mesures

## Conclusion

Un suivi quotidien pendant un an tient. Les écrans sur 30 jours s'ouvrent en moins de 0,3 s. Le poids de la base et des sauvegardes est ce qui grossit le plus.

Essai : 12 prompts, 3 répétitions, une mesure par jour pendant 365 jours, réponses brutes de taille réaliste. Les moteurs au-delà de trois sont des copies d'OpenAI, pour l'essai seulement.

| | 3 moteurs | 6 moteurs |
| --- | --- | --- |
| Réponses | 39 046 | 78 070 |
| Base, réponses brutes en texte | 902 Mo | 1,8 Go |
| Base, réponses brutes compressées | 396 Mo | environ 0,8 Go, estimé |
| Écrans sur 30 jours | 0,1 à 0,3 s | 0,2 s |
| Écrans sur un an, première ouverture | 0,7 à 0,9 s | 1,3 à 1,7 s |
| Sources par page sur un an, première ouverture | 1,5 s | 1,8 s |
| Même écran rouvert, rien de changé en base | 0,2 s au plus, 0,6 s pour les pages | 0,3 s au plus, 0,6 s pour les pages |
| Mémoire au plus haut | 0,8 Go | 1,1 Go |

Avant correction, avec 3 moteurs : 0,9 à 1,2 s par écran, 3,8 à 4,1 s sur Sources, même sur 30 jours, et 2,4 Go de mémoire.

## Autres opérations, un an à 3 moteurs

- Ajouter ou modifier un concurrent : 2 s, contre 5,6 s avant. L'application ne répond pas pendant ce temps.
- Export CSV : 2,8 s, 131 Mo.
- Relecture complète de l'historique, seulement après une mise à jour qui change la détection : 18 s au démarrage, mesurées avant d'accélérer la recherche des noms.

## Limites

- Une mesure est limitée à 500 réponses : 12 prompts, 6 moteurs et 6 répétitions en font 432, 7 répétitions sont refusées.
- La vue sur un an lit deux ans de réponses dès qu'ils existent, pour comparer les deux périodes. Non mesuré.
- Un vrai appel aux moteurs n'a pas été utilisé.
