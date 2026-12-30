# Dashboard : ce qu'il faut coder

Version « Proposition » de la [maquette](maquette/index.html), validée par Adam le 2026-12-30. La maquette fixe l'apparence. Cette fiche dit ce qu'elle ne montre pas. **Pour les calculs, [docs/brief.md](../docs/brief.md) et [docs/decisions.md](../docs/decisions.md) font foi** : la maquette les simplifie.

Dans `maquette/app.js` : `proposition`, `phrase`, `ensemble`, `unMoteur`, `croise`, `echogramme`, `grande`, `aRegarder`, `volet`. Dans `maquette/style.css` : la partie « Proposition ».

## La page, de haut en bas

| Bloc | Ensemble (aucun moteur choisi) | Un moteur choisi |
| --- | --- | --- |
| Barre | nom du projet, période | pareil |
| Phrase | compare les moteurs | ne parle que de lui |
| Sélecteur | « Ensemble » actif, puis un onglet par moteur | son onglet actif |
| Haut | tableau, un moteur par ligne, du plus au moins présent | courbe avec un concurrent, classement, rangée de cinq chiffres |
| Bas gauche | tableau prompt par moteur, ou « Chaque réponse » | un trait par réponse, puis taux de la marque et du concurrent comparé |
| Bas droite | « À regarder » tous moteurs, domaines partagés | « À regarder chez X », domaines cités par X, puis sites consultés |

- Recherche et « Lancer une mesure » sont déjà dans le menu de l'app : ne pas les répéter dans la barre.
- Garder sous le tableau Ensemble et sous les cinq chiffres : « Être cité ne veut pas dire être recommandé : une réponse qui vous déconseille compte aussi. »
- Le sélecteur reste collé en haut au défilement, sauf sous 940 px. Les titres nomment donc aussi le moteur.

## Ce que chaque commande change

Tout ce qui filtre est dans l'adresse : la vue se recharge, se garde en favori, et « Précédent » marche.

| Commande | Adresse | Effet |
| --- | --- | --- |
| Période | `jours` | tout, y compris la période d'avant pour l'évolution |
| Moteur, onglet ou ligne du tableau | `moteur` | toute la page. Absent ou inconnu : Ensemble |
| Concurrent, dans le classement | `contre` | la courbe et la dernière colonne des prompts. Par défaut, le concurrent le plus cité chez ce moteur |
| Voir : les taux, chaque réponse | `vue` | le bas gauche d'Ensemble seulement |
| Trier | `tri` | l'ordre des prompts, jamais les chiffres |
| Voir les N autres | aucune | déplie sur place, le focus reste sur le bouton |

Changer de moteur garde la période, le concurrent et le tri. L'écran ne remonte pas en haut.

## Règles de calcul à ne pas perdre

- **Aucun chiffre ne mélange deux moteurs.** Le tableau Ensemble trie les moteurs et les compare, il n'a pas de ligne de total. « Domaines partagés » compte des moteurs (« 4 sur 5 »), pas des réponses.
- **Présence** : réponses organiques. **Part de voix, position et rang** : prompts neutres.
- **Phrase**, jusqu'à 4 moteurs : la fraction la plus proche pour chacun (de une sur dix à neuf sur dix, sinon « presque jamais »). Au-delà : le plus haut et le plus bas, seulement si le test de Fisher les sépare. Sinon : « Vos N moteurs vous citent à peu près autant. » Un moteur de moins de 10 réponses n'y entre pas.
- **Écarts nets** dans la phrase : règle de l'évolution du brief, deux au plus, le reste est compté (« 4 écarts nets, dont »).
- **À regarder**, trois pistes au plus : le plus grand écart de `comparerPeriodes`, le plus grand retard net de `croiser` (prompts neutres seulement), la première source de `manques` si elle a au moins 5 réponses. Une piste absente n'est pas remplacée. Le texte du bas donne le nombre de comparaisons faites et de faux écarts attendus.
- **Prompt trié « Vos points faibles »** : par le meilleur taux obtenu chez un moteur, du plus bas au plus haut. Ce nombre n'est jamais affiché.

## Du chiffre à la preuve

Un clic ouvre le **volet** : la liste des réponses derrière le chiffre, avec le même compte, de la plus récente à la plus ancienne. Le lien garde sa vraie adresse vers Réponses : clic du milieu ou `Ctrl` + clic ouvrent l'écran entier, et le volet a un lien « Ouvrir dans Réponses ».

| Depuis | Filtre de Réponses |
| --- | --- |
| Point de la courbe | `moteur`, `jour`, `base=organique`, `etat=citee` (sans `etat` si zéro) |
| « Réponses qui vous citent » | `moteur`, `base=organique`, `etat=citee` |
| Case prompt par moteur | `moteur`, `prompt`, `base=organique`, `etat=valide` |
| Case de traits | `prompt`, `lancement`, et `moteur` s'il est choisi. Les erreurs y sont |
| Domaine cité, site consulté | `moteur`, `site`, `usage`, `base=organique` |
| Appels en erreur | `moteur`, `etat=erreur` |
| Piste | les réponses du prompt chez ce moteur, ou de la source avec `etat=sans-vous` et `base=neutre` |

Volet : flèches gauche et droite, « Précédente » et « Suivante », Échap ou clic à côté pour fermer, le focus revient d'où il vient. La bande du haut montre jusqu'à 90 traits autour de la réponse lue. Une réponse en erreur s'ouvre aussi, avec sa cause. Ne charger le texte que de la réponse affichée.

## États vides et cas limites

| Cas | À l'écran |
| --- | --- |
| Aucune mesure | l'écran de création actuel, inchangé |
| Première mesure en cours | les chiffres arrivent au fil des réponses, la bande de mesure reste en haut |
| Rien sur la période, mais des mesures avant | barre et période, puis « Aucune réponse sur ces 7 jours. Dernière mesure le 12 déc. » et un bouton vers la plus petite période qui la contient. Rien d'autre |
| Un moteur sans réponse sur la période | son onglet et sa ligne restent, « aucune réponse » à la place du taux. Choisi : la même phrase et la rangée de chiffres sans taux |
| Un moteur dont tous les appels ont échoué | « en erreur » à la place du taux, en ambre. Choisi : le nombre d'erreurs et le lien pour les lire. Jamais 0 % |
| Moins de 10 réponses chez un moteur | « 2 sur 6 » à la place du taux dans l'onglet et la ligne, sans rang, absent de la phrase |
| Moins de 10 réponses dans une case ou une ligne de prompt | « 2 sur 3 » à la place du pourcentage, même teinte |
| Case jamais mesurée | tiret court, sans teinte ni lien. Zéro n'est écrit que si des réponses existent |
| Une seule mesure | un point avec sa bande, pas de ligne, et « La courbe commence à la deuxième mesure. » |
| Pas de période d'avant | évolution : « pas de période d'avant ». La phrase s'arrête après la présence |
| Moins de 5 mesures | la largeur va au texte des prompts, règle déjà dans l'app |
| Aucun concurrent | classement remplacé par « Ajoutez des concurrents pour comparer » avec le lien. Courbe seule, pas de colonne du concurrent, pas de piste de retard |
| Plus de 8 marques | les 8 premières, la vôtre toujours présente, puis un lien vers Concurrents |
| Seulement des prompts « Marque » | « Tous vos prompts contiennent votre nom : la présence ne se mesure pas. » et le lien vers Prompts |
| Aucune piste | « Aucun écart net sur cette période. » |
| Moteur sans recherche web | « sans objet » pour le site cité, et la phrase qui dit pourquoi il n'y a pas de source. Il n'entre pas dans le total des domaines partagés |
| Réponses sans recherche malgré la demande | le dire sous les cinq chiffres, comme aujourd'hui |
| Nom long | coupé par des points de suspension dans le classement et sur la courbe, entier dans l'infobulle. Un prompt passe à la ligne, il n'est jamais coupé |

## De 1 à 10 moteurs

Seuls les moteurs déjà interrogés sont affichés.

- **1** : pas de sélecteur, pas d'Ensemble. La page est celle de ce moteur.
- **2 à 4** : tous dits dans la phrase, lignes hautes dans le tableau.
- **5 à 10** : lignes serrées. Un onglet mesure au moins 100 px. S'il manque de place, l'intervalle passe dans l'infobulle, puis le sélecteur passe à quatre onglets par ligne.
- « Chaque réponse » n'est proposé dans Ensemble que si quatre mesures au moins tiennent à l'écran. C'est la vue par défaut dès 1 800 px. Sinon, les taux.
- Un moteur ne reçoit jamais de couleur ni de logo.

Plus de 20 prompts : 5 par catégorie, ou 15 une fois triés, puis « Voir les 10 autres ». Le nombre caché est toujours écrit.

## Largeurs

| Écran | Ce qui change |
| --- | --- |
| dès 1 800 px | colonne de droite de 440 px, phrase sur une ligne |
| 1 240 à 1 799 | colonne de droite de 372 px |
| 941 à 1 239 | classement de 340 px, pistes et domaines passent sous les prompts, côte à côte. Colonne du premier concurrent masquée. Sous 1 100 px, petites courbes masquées |
| sous 1 024 | sélecteur à quatre onglets par ligne |
| sous 941 | une colonne. Sélecteur à deux onglets par ligne, 48 px de haut, plus collé. Tableau : moteur, présence, intervalle, évolution. Prompt par moteur : quatre cases par ligne, le nom du moteur dans la case. Volet en plein écran |

Aucune largeur ne fait défiler la page de côté, dès 320 px.

## Clavier et lecteur d'écran

- Sélecteur : des boutons ou des liens avec l'état choisi annoncé. Toute la ligne du tableau est cliquable, mais une seule cible par ligne au Tab.
- Traits : une entrée au Tab, puis les flèches. Courbe : son équivalent en tableau est dans Analytics.
- Tableau prompt par moteur : de vrais en-têtes, et chaque case dit prompt, moteur et taux.

## Vérifié sur la maquette

3 et 7 moteurs, 15 et 40 prompts, de 320 à 3 440 px, clair et sombre, axe sans défaut, et chaque nombre cliqué ouvre le bon compte. 1 et 10 moteurs essayés à quelques largeurs. **Les états vides ci-dessus ne sont pas dessinés dans la maquette** : ils sont écrits ici, à vérifier une fois codés.

Claude, Grok, DeepSeek et Mistral n'y servent qu'à éprouver la place. Leur recherche web, leurs tarifs et leurs conditions sont à vérifier avant de les brancher.
