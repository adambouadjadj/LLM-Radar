# État

Mis à jour le 2026-12-30.

## Où on en est

Étapes 1 à 4 de [KICKOFF.md](../KICKOFF.md) finies : l'outil s'installe et s'utilise en local, voir le [README](../README.md). Le parcours complet a été essayé dans un navigateur avec la démo et de faux moteurs locaux, en clair, en sombre, sur mobile et au clavier.

Étape 5 préparée : licence MIT et contrôle automatique GitHub Actions. Trois relectures prises en compte, avec ajout du rang sur le dashboard et de l'évolution face aux concurrents. Étape 6 commencée : l'outil est utilisé avec de vraies clés, voir [les repères de coût](connaissances/api-moteurs.md).

Publié : `master` est à `e1e880b`, avec les retours d'Adam sur son premier parcours réel : création guidée, mesure en cours et fin annoncée, échecs relançables, concurrents ajoutés par leur site, prompts à date passée signalés, chiffres cliquables et réponses mises en forme, chiffres vérifiés depuis de vraies réponses brutes, phrases trompeuses et accrocs d'affichage corrigés, puis défauts trouvés par un audit de la détection, de la lecture des moteurs et des relances.

Il contient aussi : [tenue sur un an de mesures](connaissances/charge.md), planification sans passage perdu, sauvegardes automatiques et correction des prompts à date passée.

Il contient enfin le nouveau dashboard, filtrable par moteur, et confirmations d'enregistrement sur l'écran Prompts : essayé avec des données fictives de 1 à 9 moteurs, jamais avec un vrai moteur de plus que les trois actuels.

Sur `travail/alerte`, pas encore dans `master` : une alerte en haut de tous les écrans quand une mesure a échoué, s'est arrêtée en route ou n'est pas partie à l'heure. Essayée avec des échecs simulés, jamais avec un vrai refus de fournisseur.

Sur `travail/notation`, partie de `travail/alerte` et pas encore dans `master`. Fait :

- note sur 100 et quatre cas (nommé, source, les deux, absent) ;
- chaque marque jugée sur toutes les questions qui ne la nomment pas, voir [brief.md](brief.md) ;
- dashboard clarifié : même taux dans l'onglet, la courbe et le classement, moteur presque tout en erreur signalé ;
- alerte corrigée : anciennes mesures, moteur abandonné, clé ajoutée, moniteur réactivé.

Essayé avec des données fictives, sans vraie clé. Reste : la relecture, puis les lots 2 (marques nommées mais non suivies) et 3 (Claude comme moteur) de la notation, qui attendent l'accord d'Adam.

## En attente

| Quoi | Qui |
| --- | --- |
| Relire, essayer puis fusionner `travail/notation`, qui contient `travail/alerte` | Adam |
| Dire oui ou non aux lots 2 et 3 de la notation | Adam |
| Essayer l'écran Sources | Adam |
| Valider les choix marqués « à valider » dans [decisions.md](decisions.md) | Adam |
| Essayer « Ce qui a bougé » (Analytics) et « Qui est cité, prompt par prompt » (Concurrents) | Adam |
