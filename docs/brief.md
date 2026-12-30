# Brief produit

## Pour qui

Une personne qui suit la présence de sa marque dans les LLM, sur sa machine, avec ses propres clés API.

## Parcours

1. Donner l'URL du site.
2. Vérifier la fiche de marque, les concurrents et les personas.
3. Obtenir des prompts dans les 4 catégories (informationnel, transactionnel, marque, concurrent), les modifier.
4. Lancer sur un ou plusieurs moteurs, avec répétitions. Le nombre d'appels et le coût estimé s'affichent avant.
5. Lire les résultats par prompt et par réponse, puis suivre l'évolution dans le dashboard.
6. Planifier des relances quotidiennes ou hebdomadaires. Elles tournent tant que l'application est ouverte. Plusieurs passages manqués sont rattrapés par une seule mesure, un passage dû pendant une autre mesure part après elle.

## Écrans

Dashboard, Brand book, Concurrents, Sources, Personas, Prompts, Moniteurs, Réponses, Analytics, Réglages.

## KPI

Sauf mention contraire, un KPI porte sur la période choisie et sur les réponses **organiques** : prompts informationnels, transactionnels et concurrents. Les prompts de type marque contiennent déjà le nom suivi, ils sont comptés à part.

| KPI | Calcul |
| --- | --- |
| Réponses valides | réponses reçues sans erreur. Une erreur n'est jamais comptée comme une absence |
| Mentions organiques | nombre de réponses organiques où la marque est nommée au moins une fois |
| Taux de présence | mentions organiques / réponses organiques valides |
| Marge d'erreur | intervalle de Wilson à 95 % sur ce taux |
| Part de voix | réponses nommant la marque / somme, sur la marque et chaque concurrent suivi, des réponses qui les nomment. Calculée sur les prompts **neutres** : ceux qui ne nomment aucune marque suivie |
| Position | rang de la première apparition de la marque parmi les marques suivies, moyenne sur les réponses à des prompts neutres où elle apparaît |
| Rang | place de la marque parmi les marques suivies, par nombre de réponses à des prompts neutres qui la nomment. Même nombre, même rang. « Derrière » ou « devant » seulement si l'écart est net : test binomial exact à 5 % sur les réponses qui citent l'une des deux marques sans l'autre, soit au moins 6 contre 0. Sinon « proche de ». Pas de rang si la marque n'est jamais citée, ni sous 10 réponses |
| Évolution face aux autres | présence, part de voix ou position de chaque marque, jour par jour, sur les prompts neutres et le modèle le plus récent. Prompts de référence : ceux mesurés au moins un jour sur deux, à poids égal. Un jour qui en a moins des deux tiers est écarté. Un prompt sans réponse un jour gardé y prend sa moyenne des autres jours gardés, et l'écran dit combien de prompts ont répondu |
| Domaines cités | nombre de réponses qui citent le domaine comme source, une fois par réponse |
| Sites consultés | nombre de réponses où la recherche du moteur a renvoyé le domaine sans que la réponse le cite, une fois par réponse. Affiché à part, jamais compté dans « Site cité ». Rien pour un moteur qui ne donne pas cette liste |
| Écran Sources, base | réponses organiques valides, avec recherche web, d'un seul moteur. Une source compte une fois par réponse, citée l'emporte sur consultée, au niveau affiché : domaine ou page |
| Vous nommé | parmi les réponses aux prompts neutres où la source est citée ou consultée, celles qui nomment la marque |
| Concurrent sans vous | même base, celles qui nomment au moins un concurrent suivi et pas la marque. « Là où vous manquez » garde les sources où ce nombre vaut au moins 1, hors sites de la marque et des concurrents |
| Page | adresse sans ancre, sans barre finale et sans `gclid`, `fbclid`, `srsltid`, `msclkid`. Regroupement à la lecture, la base garde l'adresse reçue |
| Recherches | requêtes du moteur, regroupées si elles sont identiques une fois en minuscules et les espaces réduits |
| Site cité | part des réponses avec recherche web qui citent le domaine de la marque, hors prompts qui contiennent déjà son nom |
| Évolution | écart en points avec la période précédente de même durée, par moteur. Seuls comptent les couples prompt et modèle présents dans les deux périodes, chacun avec le même poids. Signalé comme net seulement si son intervalle à 95 % ne contient pas zéro |
| Ce qui a bougé | même écart, pour un seul prompt sur un seul modèle. Listé seulement s'il est net selon la règle de l'évolution et selon un test exact de Fisher à 5 %. Au moins 4 réponses dans chaque période, sinon le couple n'est pas comparé. Le plafond de 5 % de faux écarts suppose des réponses indépendantes. En simulation, avec 30 réponses par période et une présence qui varie d'un jour à l'autre, on en trouve 5 à 12 % |
| Qui est cité, prompt par prompt | pour chaque marque, réponses du moteur choisi qui la nomment, sur toutes ses réponses au prompt. Écart face au concurrent le plus cité, net selon la règle du rang. Un prompt qui nomme une marque est signalé et n'a pas d'écart. « Concurrent sans vous » : réponses qui nomment un concurrent et pas la marque, sur les prompts neutres. Le concurrent le plus cité est choisi après coup : en simulation, si les marques se valent, 3 à 5 % de faux écarts par prompt avec 3 concurrents, 6 à 7 % avec 6. Les prompts « Marque » n'y sont pas |

Le taux de présence se lit **par moteur**. Gemini répond sans recherche web : il n'est jamais fondu avec OpenAI et Perplexity. Tous les autres KPI se lisent aussi moteur par moteur.

Chaque réponse garde l'indication « avec ou sans recherche web ». La recherche est exigée chez OpenAI et Perplexity. Si une réponse arrive sans, elle est signalée.

## Limites à dire à l'écran

- Intervalle de Wilson à 95 %. Pour les prompts suivis, il est plutôt trop large que trop étroit : il traite toutes les réponses comme un seul tirage, alors que chaque prompt a son propre taux. Il ne dit rien des questions non suivies : pour elles, il serait trop étroit.
- Une réponse d'API n'est pas la réponse exacte de l'application grand public (ChatGPT, Perplexity, Gemini).
- Une source présente quand un concurrent est nommé n'est pas forcément la page qui parle de lui.
- Les sources lues par l'API peuvent être très différentes de celles affichées dans l'application du moteur.
- La détection cherche le nom et les alias saisis, au singulier ou au pluriel pour un nom de plusieurs mots. Un domaine en lien compte s'il nomme la marque, pas s'il cite une source. Une expression à ignorer se saisit par marque. Être nommé pour être déconseillé compte aussi. Une marque non saisie n'est pas vue.

## Hors périmètre pour l'instant

Multi-utilisateur, connexion, hébergement, analyse de sentiment, découverte automatique de concurrents dans les réponses.
