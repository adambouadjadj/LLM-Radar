# État

Mis à jour le 2026-12-31.

## Où on en est

Étapes 1 à 4 de [KICKOFF.md](../KICKOFF.md) finies : l'outil s'installe et s'utilise en local, voir le [README](../README.md). Le parcours complet a été essayé dans un navigateur avec la démo et de faux moteurs locaux, en clair, en sombre, sur mobile et au clavier.

Étape 5 préparée : licence MIT et contrôle automatique GitHub Actions. Trois relectures prises en compte, avec ajout du rang sur le dashboard et de l'évolution face aux concurrents. Étape 6 commencée : l'outil est utilisé avec de vraies clés, voir [les repères de coût](connaissances/api-moteurs.md).

Publié sur `master`, avec les retours d'Adam sur son premier parcours réel : création guidée, mesure en cours et fin annoncée, échecs relançables, concurrents ajoutés par leur site, prompts à date passée signalés, chiffres cliquables et réponses mises en forme, chiffres vérifiés depuis de vraies réponses brutes, phrases trompeuses et accrocs d'affichage corrigés, puis défauts trouvés par un audit de la détection, de la lecture des moteurs et des relances.

La [tenue sur un an de mesures](connaissances/charge.md) a été testée sur des données simulées. Les sauvegardes automatiques et la correction des prompts à date passée sont publiées. Après une coupure, chaque moniteur en retard effectue [au plus un rattrapage](brief.md), même si plusieurs passages ont été manqués.

Il contient enfin le nouveau dashboard, filtrable par moteur, et confirmations d'enregistrement sur l'écran Prompts : essayé avec des données fictives de 1 à 9 moteurs, jamais avec un vrai moteur de plus que les trois actuels.

Il contient aussi une alerte en haut de tous les écrans quand une mesure a échoué, s'est arrêtée en route ou n'est pas partie à l'heure. Essayée avec des échecs simulés, jamais avec un vrai refus de fournisseur.

Et la notation des réponses :

- note sur 100 et quatre cas (nommé, source, les deux, absent) ;
- chaque marque jugée sur toutes les questions qui ne la nomment pas, voir [brief.md](brief.md) ;
- dashboard clarifié : même taux dans l'onglet, la courbe et le classement, moteur presque tout en erreur signalé ;
- alerte corrigée : anciennes mesures, moteur abandonné, clé ajoutée, moniteur réactivé.

Essayé avec des données fictives, sans vraie clé. Restent les lots 2 (marques nommées mais non suivies) et 3 (Claude comme moteur) de la notation, qui attendent l'accord d'Adam.

`master` contient aussi le [travail à deux entre Claude et Codex](relais.md) et son [mémo des commandes](memo.md). `avis` et `duo` utilisent le contexte du projet, ou des sessions neuves en mode œil frais. Relu par Codex, corrigé, essayé dans les deux sens depuis le téléphone. La pause suivie d'une reprise par l'autre agent n'a été testée que sur des dépôts fictifs.

## Publié sur `master` le 31 décembre 2026

Les quatre chantiers et les [corrections après relecture](journal/2026-12-31-adam-corrections-suivi.md) sont intégrés dans `b0aaa0f`. Le [contrôle GitHub sur master](https://github.com/adambouadjadj/LLM-Radar/actions/runs/53017773737) a réussi.

- **[Fiabilité du suivi](journal/2026-12-31-adam-fiabilite-suivi.md)**. Une mesure interrompue reste accessible après rattrapage. La première sauvegarde utile a été restaurée en test. Les courbes relient les mesures espacées, les comparaisons insuffisantes sont signalées et les refus de clé ou de crédit ne rendent plus le coût partiel.
- **[Évaluation hors ligne](evaluation.md)**. GitHub Actions vérifie le détecteur sur 36 exemples fictifs. Sept écarts connus restent visibles sur cinq exemples.
- **[Présentation publique](journal/2026-12-31-adam-vitrine.md)**. Les README [anglais](../README.md) et [français](../README.fr.md) présentent la démo, les indicateurs et les vérifications avec la nouvelle capture du dashboard.
- **[Docker Compose en local](docker.md#français)**. La persistance, l’export, la restauration dans un volume neuf et le refus d’écrasement ont été vérifiés sous Linux. Aucun hébergement public.

Avant de mettre à jour une installation existante, vérifier qu’une copie de la base est restaurable. La mise à jour fait passer le schéma SQLite à la version 7.

## En attente

| Quoi | Qui |
| --- | --- |
| Vérifier les nouvelles corrections en conditions réelles avec les fournisseurs, notamment les refus, quotas et relances. Les essais de ces chantiers ont utilisé des données fictives | Adam |
| Essayer Docker Desktop sous Windows sur la démo et vérifier le fuseau et la programmation sur le poste retenu | Adam |
| Dire oui ou non aux lots 2 et 3 de la notation | Adam |
| Essayer l'écran Sources | Adam |
| Valider les choix marqués « à valider » dans [decisions.md](decisions.md) | Adam |
| Essayer « Ce qui a bougé » (Analytics) et « Qui est cité, prompt par prompt » (Concurrents) | Adam |
