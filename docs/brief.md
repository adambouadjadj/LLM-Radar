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

Sauf mention contraire, un KPI porte sur la période choisie et sur les réponses **organiques** : prompts informationnels, transactionnels et concurrents. Les prompts de type marque contiennent déjà le nom suivi, ils sont comptés à part, pour toutes les marques.

**Base d'une marque.** La même partout : chaque marque est jugée sur toutes les questions organiques qui ne la nomment pas, elle. « Une alternative à X ? » compte pour toutes les marques, sauf X. Deux marques peuvent donc avoir deux nombres de réponses différents : le compte est toujours affiché avec le taux.

| KPI | Calcul |
| --- | --- |
| Réponses valides | réponses reçues sans erreur. Une erreur n'est jamais comptée comme une absence |
| Mentions organiques | nombre de réponses organiques où la marque est nommée au moins une fois |
| Taux de présence | réponses qui nomment la marque / réponses valides de sa base |
| Marge d'erreur | intervalle de Wilson à 95 % sur ce taux |
| Part de voix | taux de présence de la marque / somme des taux de présence de toutes les marques suivies. Sur les taux et non sur les nombres de mentions : une marque nommée par beaucoup de questions a moins de réponses où être comptée |
| Position | rang de la première apparition de la marque, moyenne sur les réponses de sa base où elle apparaît. Le rang se compte parmi les marques suivies que la question ne nomme pas : la marque proposée à la place de X est première, même si la réponse redit X avant |
| Note | sur 100, moyenne des points de la place : 1re 100, 2e 75, 3e 50, 4e ou après 25. Seulement sur les réponses de la base qui nomment la marque, toujours à côté de sa présence. Masquée sous 10 réponses nommées, remplacée par le nombre de fois à chaque place. Être pris comme source n'y change rien. Barème dans une seule constante, `BAREME` |
| Nommé, source, ou les deux | sur les réponses de la base avec recherche web, chaque réponse tombe dans un seul cas : nommé et source, nommé seulement, source seulement, absent. Source : le domaine de la marque ou un de ses sous-domaines est cité. Une page seulement consultée ne compte pas. Sans objet pour un moteur sans recherche web ou une marque sans site |
| Rang | place de la marque parmi les marques suivies, par taux de présence, chacune sur sa base. Même taux, même rang. « Derrière » ou « devant » seulement si l'écart est net et va dans le même sens que les taux : test binomial exact à 5 % sur les réponses qui citent l'une sans l'autre, aux questions qui ne nomment aucune des deux, soit au moins 6 contre 0. Sinon « proche de ». Pas de rang si la marque n'est jamais citée, ni sous 10 réponses |
| Évolution face aux autres | présence, part de voix ou position de chaque marque, jour par jour, chacune sur sa base et sur le modèle le plus récent. Prompts de référence : ceux mesurés au moins un jour sur deux, à poids égal. Un jour qui en a moins des deux tiers est écarté. Un prompt sans réponse un jour gardé y prend sa moyenne des autres jours gardés, et l'écran dit combien de prompts ont répondu |
| Domaines cités | nombre de réponses qui citent le domaine comme source, une fois par réponse |
| Sites consultés | nombre de réponses où la recherche du moteur a renvoyé le domaine sans que la réponse le cite, une fois par réponse. Affiché à part, jamais compté dans « Site cité ». Rien pour un moteur qui ne donne pas cette liste |
| Écran Sources, base | réponses organiques valides, avec recherche web, d'un seul moteur. Une source compte une fois par réponse, citée l'emporte sur consultée, au niveau affiché : domaine ou page |
| Vous nommé | parmi les réponses où la source est citée ou consultée, celles qui nomment la marque |
| Concurrent sans vous | même base, celles qui nomment, sans la marque, au moins un concurrent que la question ne nommait pas. « Là où vous manquez » garde les sources où ce nombre vaut au moins 1, hors sites de la marque et des concurrents |
| Page | adresse sans ancre, sans barre finale et sans `gclid`, `fbclid`, `srsltid`, `msclkid`. Regroupement à la lecture, la base garde l'adresse reçue |
| Recherches | requêtes du moteur, regroupées si elles sont identiques une fois en minuscules et les espaces réduits |
| Site cité | part des réponses avec recherche web qui citent le domaine de la marque, hors prompts qui contiennent déjà son nom |
| Évolution | écart en points avec la période précédente de même durée, par moteur. Chaque couple prompt et modèle avec au moins 4 réponses dans chaque période a le même poids. Le dashboard signale combien de couples communs sont écartés et indique « trop peu de réponses » si aucun couple commun ne passe ce seuil. Un écart net exige un intervalle à 95 % qui exclut zéro et, pour un seul couple retenu, la confirmation de Fisher comme dans « Ce qui a bougé » |
| Ce qui a bougé | même écart, pour un seul prompt sur un seul modèle. Listé seulement s'il est net selon la règle de l'évolution et selon un test exact de Fisher à 5 %. Au moins 4 réponses dans chaque période, sinon le couple n'est pas comparé. Le plafond de 5 % de faux écarts suppose des réponses indépendantes. En simulation, avec 30 réponses par période et une présence qui varie d'un jour à l'autre, on en trouve 5 à 12 % |
| Qui est cité, prompt par prompt | pour chaque marque, réponses du moteur choisi qui la nomment, sur toutes ses réponses au prompt. Écart face au concurrent le plus cité, net selon la règle du rang. Une marque nommée par le prompt est signalée et n'entre pas dans l'écart. Pas d'écart si le prompt nomme la marque suivie. « Concurrent sans vous » : même calcul que sur l'écran Sources. Le concurrent le plus cité est choisi après coup : en simulation, si les marques se valent, 3 à 5 % de faux écarts par prompt avec 3 concurrents, 6 à 7 % avec 6. Les prompts « Marque » n'y sont pas |

Le taux de présence se lit **par moteur**. Gemini répond sans recherche web : il n'est jamais fondu avec OpenAI et Perplexity. Tous les autres KPI se lisent aussi moteur par moteur.

Chaque réponse garde l'indication « avec ou sans recherche web ». La recherche est exigée chez OpenAI et Perplexity. Si une réponse arrive sans, elle est signalée.

## Limites à dire à l'écran

- Un trait fin relie les mesures espacées. Les jours sans taux mesurable restent sans point, sans intervalle et sans lien vers des réponses. Un taux de 0 % exige au moins une réponse valide sur la base de la marque.
- Un refus de clé ou de crédit et les appels non envoyés ne rendent pas le coût partiel. Un appel potentiellement facturé sans coût connu garde cette incertitude après une relance.

- Intervalle de Wilson à 95 %. Pour les prompts suivis, il est plutôt trop large que trop étroit : il traite toutes les réponses comme un seul tirage, alors que chaque prompt a son propre taux. Il ne dit rien des questions non suivies : pour elles, il serait trop étroit.
- Une réponse d'API n'est pas la réponse exacte de l'application grand public (ChatGPT, Perplexity, Gemini).
- Une source présente quand un concurrent est nommé n'est pas forcément la page qui parle de lui.
- Les sources lues par l'API peuvent être très différentes de celles affichées dans l'application du moteur.
- La détection cherche le nom et les alias saisis, au singulier ou au pluriel pour un nom de plusieurs mots. Un domaine en lien compte s'il nomme la marque, pas s'il cite une source. Une expression à ignorer se saisit par marque. Être nommé pour être déconseillé compte aussi. Une marque non saisie n'est pas vue.

## Hors périmètre pour l'instant

Multi-utilisateur, connexion, hébergement, analyse de sentiment, découverte automatique de concurrents dans les réponses.
