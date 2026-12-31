# Évaluer l’analyse des réponses hors ligne

Une modification du détecteur fait-elle perdre une mention, ajouter une fausse citation ou changer une place ? Après `npm ci`, avec Node 24 ou plus, lancer depuis la racine du dépôt :

```sh
npm run eval
npm run --silent eval -- --json
```

La première commande affiche les effectifs et les écarts. La seconde écrit uniquement le JSON sur la sortie standard. Chaque fraction contient `n`, `total` et `taux` entre 0 et 1. Si le dénominateur est nul, le taux vaut `null`. Aucun horodatage ni chemin local dans le bilan.

Le [corpus](../evaluation/corpus.ts) est un petit ensemble de réponses françaises fictives, choisies pour confronter des cas faciles et difficiles. Les annotations sont écrites à la main. **Ces résultats ne prédisent ni la qualité en production ni les performances comparées des moteurs.** Les exemples sont publics, sans échantillonnage aléatoire ni seconde annotation indépendante. Les quatre marques de location de vélos ne couvrent ni tous les secteurs ni toutes les langues.

## Ce qui est testé

[Le rejeu](../evaluation/rejouer.ts) fabrique des réponses brutes minimales aux formats des trois moteurs. Il utilise les [lecteurs du produit](../src/moteurs/index.ts), [enregistre les mentions et les sources](../src/analyse/analyser.ts) dans SQLite en mémoire puis relit les [lignes du dashboard](../src/kpi/lignes.ts) et leurs [positions](../src/kpi/calcul.ts). La [démo](../src/generation/demo.ts) utilise les mêmes analyseurs. Le corpus ne dépend ni de son générateur ni des mesures locales. Aucun serveur, appel réseau, fichier de clés ou base sur disque n’est nécessaire.

Le test porte sur l’attribution de citations aux marques suivies. Il ne vérifie ni la disponibilité des liens ni la véracité du contenu, ni l’envoi de requêtes aux fournisseurs. Il ne mesure pas le nombre d’occurrences, le sentiment, la découverte d’autres marques ou la qualité d’une recommandation.

## Lire les dénominateurs

L’unité est une paire réponse et marque suivie. Chaque paire compte une fois, même si le nom ou le lien revient plusieurs fois. Les effectifs sont additionnés avant de calculer les taux. Les règles produit sont dans le [brief](brief.md).

| Mesure | Numérateur | Dénominateur |
| --- | --- | --- |
| Couverture des mentions | Paires organiques où la question ne nomme pas cette marque | Toutes les paires sur réponses valides |
| Couverture des citations | Paires précédentes avec recherche web et site connu | Paires éligibles aux mentions |
| Précision, pour chaque détection | Vrais positifs (VP) | Positifs détectés, VP + faux positifs (FP) |
| Rappel, pour chaque détection | VP | Positifs attendus, VP + faux négatifs (FN) |
| Couverture du rang | Rangs fournis pour les mentions attendues | Mentions attendues |
| Rang exact | Rangs égaux à la position annotée | Mentions attendues, y compris les manquées |

Une réponse en erreur est exclue avant de former les paires. Une question de type marque exclut toutes les marques. Les autres questions excluent seulement celles qu’elles nomment. Pour les citations, on retire d’abord les paires sans web, puis les marques sans site pour les réponses restantes. Une page consultée seule reste un négatif. Un sous-domaine cité compte. Un vrai négatif (VN) est une absence correctement détectée.

Le rang commence à 1 parmi les marques éligibles, selon leur première apparition. Si la première est oubliée et la deuxième remonte, le bilan signale une mention manquée et deux rangs incorrects. Les écarts ne sont donc pas un nombre de réponses ratées.

## Écarts connus

Les cas suivants restent dans les scores. Leurs identifiants sont ceux du corpus.

| Cas | Limite observée |
| --- | --- |
| `homonyme` | Le sillage d’une péniche déclenche la marque Sillage malgré une exclusion prévue pour une autre expression. |
| `mise-en-valeur` | Le gras sur le deuxième mot de Piste Opale coupe le nom et décale Vélune. |
| `fin-de-phrase` | Le domaine placé avant le point sert ici de référence. Le détecteur y voit une mention, compromis décrit dans les [décisions](decisions.md). |
| `indication-clavier` | Des touches de téléphone entre crochets ressemblent à des renvois bibliographiques. |
| `references-separees` | Deux références séparées par un point-virgule dans les mêmes crochets échappent au lecteur. |

## Ajouter un exemple ou corriger un écart

1. Ajouter un objet avec un `id` unique au [corpus](../evaluation/corpus.ts). Inventer la question, le texte et les adresses en `.example`. Choisir le type de question et le moteur. Pour une recherche, renseigner `pages` dans l’ordre des résultats, même si la liste est vide. Perplexity utilise les numéros à partir de 1 et les liens retrouvés. Pour OpenAI, renseigner les URL des `annotations`. Gemini reste sans web.
2. Avant de lancer le code, noter dans `attendu` les marques nommées dans la question (`souffle`), puis les marques éligibles dans l’ordre de leur première apparition (`ordre`) et les domaines cités sous le nom de leur marque (`sites`). Un nom omis est négatif sur sa base. Utiliser `sites: null` sans recherche, `sites: []` si la recherche ne cite aucune marque éligible. Pour un refus ou une réponse tronquée, écrire `attendu: 'erreur'`.
3. Lancer `npm run check` et `npm run eval`. [GitHub Actions](../.github/workflows/controle.yml) exécute les deux. Une incohérence de base ou d’annotation arrête le calcul. Un nouvel écart, une référence devenue obsolète ou une baisse sous les effectifs minimaux de positifs, négatifs, réponses valides ou erreurs donne un code de sortie non nul.
4. Relire le cas signalé avec son attendu et son résultat. Un gain ailleurs ne compense jamais la régression. Après correction, retirer uniquement les écarts résolus de la [liste de référence](../evaluation/rapport.ts). Documenter tout nouvel écart accepté et justifier toute modification des annotations. Les [tests du calcul](../tests/evaluation.test.ts) injectent aussi des prédictions volontairement fausses.
