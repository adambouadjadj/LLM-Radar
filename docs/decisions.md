# Décisions

La plus récente en haut. « Agent, à valider » : choix pris pendant le travail autonome, facile à changer.

| Date | Décision | Raison | Qui |
| --- | --- | --- | --- |
| 2026-12-30 | Les écrans ne lisent que la période affichée et celle d'avant. Les calculs resservent tant que rien n'est écrit en base | Tout l'historique était relu à chaque page : plusieurs secondes et 2,4 Go de mémoire après un an | Agent, à valider |
| 2026-12-30 | Réponses brutes compressées à l'écriture, avec zlib de Node. Les anciennes restent en texte et se lisent toujours | Elles font l'essentiel du poids de la base et des copies. Pas de dépendance | Agent, à valider |
| 2026-12-30 | Copie de la base chaque semaine (4 gardées) et avant chaque changement de schéma (2 gardées), dans `data/sauvegardes`, sans les clés. Si la copie d'avant changement échoue, la base n'est pas modifiée | Un historique payé ne se refait pas. Le nombre limité borne la place prise | Agent, à valider |
| 2026-12-30 | Un passage planifié dû pendant une autre mesure du même suivi reste dû et part après elle | Il était perdu | Agent, à valider |
| 2026-12-30 | Un appel qui n'a jamais pu partir (pas de réseau, adresse introuvable) est réessayé trois fois. Une connexion coupée après l'envoi ne l'est pas | À la sortie de veille, le réseau revient après l'application. Un appel non parti n'est jamais facturé | Agent, à valider |
| 2026-12-30 | Date passée : la même question est proposée avec toutes ses années avancées, sans modèle. Rien n'est enregistré sans validation. L'ancien prompt est archivé avec ses réponses | Mélanger les réponses de deux questions fausserait l'évolution | Agent, à valider |
| 2026-12-30 | Un domaine en lien en fin de phrase, sans parenthèses, compte toujours comme mention. Remplace un premier essai qui en faisait une source selon le mot d'avant. Limite : dans « Les prix varient selon la saison site.fr. », où site.fr est un lien, il compte en trop | Une liste de mots ne couvre pas toutes les tournures : « La meilleure option reste site.fr. » devenait une absence. Une présence perdue à tort est pire que quelques sources comptées en trop | Relecture, à valider |
| 2026-12-30 | Un événement qui n'est pas annuel (Coupe du monde, Jeux olympiques, élections) est signalé comme passé, sans date proposée. La liste est courte et peut manquer un cas | « Coupe du monde 2027 » n'existe pas | Relecture, à valider |
| 2026-12-30 | Dans un nom avec un mot d'une seule lettre, le signe reste exigé, les espaces autour sont libres : « H & M » vaut « H&M ». Un point peut manquer : « E Leclerc » | Ces écritures sont courantes. « hm » et « H M » restent refusés | Agent, à valider |
| 2026-12-30 | Un lien dont le libellé est un domaine compte comme mention quand il nomme la marque au lecteur : tête de liste, titre, phrase, cellule de tableau. Il ne compte pas quand il cite une source : entre parenthèses avec d'autres liens seulement, après la fin d'une phrase en bout de ligne, ou dans une liste « Sources ». Un lien seul entre parenthèses est une source même si son libellé est le nom d'une marque. Un nom suivi de sa source compte. Une adresse brute (https://...) n'est jamais une mention | Une marque citée seulement par son domaine en lien était comptée absente, et une simple adresse la rendait présente | Agent, à valider |
| 2026-12-30 | Expressions à ignorer, saisies par marque : « Costa Rica » pour Costa | Aucune règle générale ne sépare un nom de marque du même mot employé pour autre chose | Agent, à valider |
| 2026-12-30 | Entre deux mots d'un nom : espace, trait d'union, apostrophe ou point collé. Une fin de phrase, un retour à la ligne, un tiret entouré d'espaces ou un « & » absent du nom séparent | « C'est ok. Voile » n'est pas la marque « OK Voile » | Agent, à valider |
| 2026-12-30 | Un refus de répondre d'OpenAI est une erreur, hors calcul. Un message intermédiaire (phase « commentary ») ne fait pas partie de la réponse. L'historique est relu une fois | Un refus passait pour une absence, et ce que le modèle dit en cherchant n'est pas sa réponse | Agent, à valider |
| 2026-12-30 | Une réponse compte à la date de sa mesure, même relancée plusieurs jours après | Une même mesure s'étalait sur deux points de la courbe | Agent, à valider |
| 2026-12-30 | Un moteur encore en limite par minute après ses attentes est arrêté au bout de 3 appels de suite, au lieu de 6 pour une panne | Chaque appel attendait jusqu'à trois minutes pour rien | Agent, à valider |
| 2026-12-30 | Avant une relance, le nombre d'appels sans réponse qui ont pu être facturés est affiché. Les erreurs 408, 504, 520 et 524 ne sont jamais réessayées seules | Le moteur a pu travailler sans que la réponse arrive | Agent, à valider |
| 2026-12-30 | Un taux non nul sous 0,5 % s'écrit « moins de 1 % », un taux incomplet au-dessus de 99,5 % s'écrit « plus de 99 % » | 1 sur 300 affichait 0 % | Agent, à valider |
| 2026-12-30 | Le dashboard et l'écran Réponses disent qu'une marque déconseillée compte comme présente | La présence ne mesure pas l'avis du moteur | Agent, à valider |
| 2026-12-30 | Le dashboard ne dit « le plus » et « le moins » cité que si un test exact de Fisher à 5 % sépare les deux moteurs | Une seule réponse d'écart suffisait à désigner un gagnant | Agent, à valider |
| 2026-12-30 | Pas de rang pour une marque jamais citée, ni sous 10 réponses à des prompts neutres | Une deuxième place avec zéro citation se lisait comme un bon résultat | Agent, à valider |
| 2026-12-30 | « Qui est cité » : sous 6 réponses, l'écart porte « trop peu de réponses » au lieu de « dans la marge » | Le test demande au moins 6 contre 0 : sur si peu de réponses, même un écart total ne peut pas être net | Agent, à valider |
| 2026-12-30 | Un nom de plusieurs mots est reconnu au singulier et au pluriel, un nom d'un seul mot reste exact. Historique recalculé une fois au démarrage | Un moteur accorde parfois un nom composé. « Orange » ne doit pas être trouvé dans « oranges » | Agent, à valider |
| 2026-12-30 | Espaces insécables posées à l'affichage, jamais dans le texte enregistré ou envoyé | « 2 500 » et « ? » passaient seuls à la ligne | Agent, à valider |
| 2026-12-30 | Dashboard : avec moins de 5 mesures, la largeur va au texte des prompts | La colonne des traits était presque vide | Agent, à valider |
| 2026-12-30 | Concurrents ajoutés par leur site : la page d'accueil est lue sans modèle, le nom et ses écritures sont préremplis, plusieurs à la fois | Taper le site suffit, rien n'est facturé, et un site illisible n'empêche pas la saisie à la main | Adam pour le besoin, forme à valider |
| 2026-12-30 | Étape « Votre marque » : ce que la page a donné, ce qui manque et à quoi ça sert, en tête de fiche | On ne voyait pas ce qui restait à remplir | Adam pour le besoin, forme à valider |
| 2026-12-30 | Un prompt qui vise une période passée, ou finie dans moins de 15 jours, est signalé. L'assistant reçoit la date du jour et ses propositions périmées sont retirées | Un moteur répond surtout que la date est passée | Agent, à valider |
| 2026-12-30 | « x sur n » : x ouvre les réponses comptées, n les ouvre toutes. Un taux ouvre les réponses qui citent la marque | Un compte doit ouvrir exactement ce qu'il annonce | Adam |
| 2026-12-30 | Une marque nommée dans la question est signalée dans l'ordre d'apparition | Sa première place vient de la question, pas du moteur. Ces prompts étaient déjà hors position moyenne et part de voix | Adam pour le besoin, forme à valider |
| 2026-12-30 | Tableaux, listes et italique des réponses mis en forme à l'affichage seulement | Le texte enregistré et la détection ne changent pas. Pas de dépendance : un découpage par positions suffit | Agent, à valider |
| 2026-12-30 | Un moteur avec moins de 10 réponses n'est pas comparé en tête de dashboard | Un taux sur quelques réponses pouvait passer pour le meilleur score | Agent, à valider |
| 2026-12-30 | Fin de mesure annoncée sur tous les écrans, jusqu'à l'ouverture des résultats ou la fermeture du message | Une mesure finie pendant une absence passerait inaperçue | Adam pour le besoin, forme à valider |
| 2026-12-30 | Relance des seuls appels en échec de la dernière mesure, avec le modèle choisi au moment de la relance. Le coût des échecs reste compté | Ne pas repayer les réponses déjà reçues | Agent, à valider |
| 2026-12-30 | Un moteur qui ne répond plus à 6 appels de suite est arrêté pour cette mesure. Un refus de quota dit si c'est le crédit, le jour ou la minute | Chaque appel muet attendait 3 minutes, et la cause ne se voyait pas | Agent, à valider |
| 2026-12-30 | Coût OpenAI calculé avec le prix des tokens relus en cache. Estimations relevées, anciens coûts recalculés une fois | Le coût affiché dépassait le coût réel, l'estimation était trop basse | Agent, à valider |
| 2026-12-30 | Création guidée jusqu'à la première mesure : étapes en tête, barre en bas avec un seul gros bouton et la raison du blocage | Retour du premier parcours réel : on ne voyait pas quand passer à la suite | Adam pour le besoin, forme à valider |
| 2026-12-30 | Mesure en cours : un trait par appel, puis la mesure finie reste affichée une heure avec le lien vers les résultats | Montrer que ça travaille avec le signe de l'outil, sans indicateur générique | Adam pour le besoin, forme à valider |
| 2026-12-30 | Temps restant affiché après 3 réponses par moteur, d'après les durées reçues | Avant, ce serait une invention | Agent, à valider |
| 2026-12-30 | Moniteurs reste en dernier de son groupe, suivi d'un bouton « Lancer une mesure » qui montre l'avancement partout | Adam voulait le mettre en dernier et en avant | Adam pour le besoin, forme à valider |
| 2026-12-30 | « Lire le site » propose aussi l'écriture du nom tirée de l'adresse | Une mention écrite autrement ne serait pas comptée | Agent, à valider |
| 2026-12-30 | Démo : chaque réponse simulée attend environ une seconde | Sinon la mesure en cours ne se voit pas | Agent, à valider |
| 2026-12-30 | « Lire le site » essaie aussi www, puis http si rien n'est précisé, seulement après une panne connue. Une page lue en http est signalée. 20 s au total. Un refus du site arrête la lecture | Un site réel ne répondait correctement qu'avec www. Un refus se respecte, on ne le contourne pas | Agent, à valider |
| 2026-12-30 | « Ce qui a bougé » : couples de moins de 4 réponses dans une période écartés | Le test exact laissait passer 2 contre 5 ou 3 contre 5 | Relecture, à valider |
| 2026-12-30 | « Qui est cité » garde une colonne « Concurrent sans vous » | C'était l'information la plus utile du bloc remplacé | Relecture, à valider |
| 2026-12-30 | « Ce qui a bougé » : un test exact de Fisher à 5 % s'ajoute à la règle de l'évolution | Sur un seul prompt et peu de réponses, l'intervalle seul donne jusqu'à 12 % de faux écarts | Agent, à valider |
| 2026-12-30 | « Qui est cité » remplace « Là où un concurrent vous devance » | Même question, avec toutes les marques. Prévu dans la maquette validée | Agent, à valider |
| 2026-12-30 | Démo : un couple prompt et moteur sur quatre monte ou baisse nettement | Sans cela, certains jours aucun écart net n'apparaissait | Agent, à valider |
| 2026-12-30 | Ajouter « Ce qui a bougé » dans Analytics et « Qui est cité, prompt par prompt » dans Concurrents | Proposés dans la maquette | Adam |
| 2026-12-30 | Garder la densité du dashboard | Un outil de suivi montre beaucoup de données | Adam |
| 2026-12-30 | Les emprunts à Peec AI sont dits « observés sur leurs pages publiques » | C'est ce qui a été fait, aucun compte n'a été utilisé | Adam |
| 2026-12-30 | Sources : barre en trois parts avec la présence moyenne en repère, seulement à partir de 10 réponses neutres | Sans repère, les sites les plus fréquents semblent être ceux où la marque manque le plus | Relecture, à valider |
| 2026-12-30 | Écran Sources, un moteur à la fois, en trois vues : domaines, pages, recherches | Voir quels sites nourrissent les réponses et où un concurrent passe sans la marque | Adam pour l'écran, détail à valider |
| 2026-12-30 | « Vous nommé » et « Concurrent sans vous » comptés sur les prompts neutres seulement | Un prompt qui nomme un concurrent le ferait apparaître dans presque toutes les réponses | Relecture, à valider |
| 2026-12-30 | Pages regroupées à la lecture, sans toucher aux adresses enregistrées | La règle peut changer sans recalculer la base | Relecture, à valider |
| 2026-12-30 | Perplexity : un lien écrit ne compte comme cité que si son site figure dans les résultats de recherche de la réponse | Un lien peut être inventé ou servir d'exemple | Relecture, à valider |
| 2026-12-30 | Quand la lecture des sources change, l'historique est recalculé une fois au démarrage, depuis les réponses brutes | Sinon anciennes et nouvelles réponses ne se comparent pas. Aucun appel payant | Agent, à valider |
| 2026-12-30 | Sites consultés affichés sur le dashboard, à part des domaines cités | Pendant l'essai réel, 2 réponses Perplexity sur 3 ne citaient rien malgré 15 et 30 pages consultées. Mélanger les deux gonflerait « Site cité » | Agent, à valider |
| 2026-12-30 | Perplexity : un lien écrit dans la réponse compte comme source citée, une page seulement consultée ne compte pas | Constaté sur 3 vraies réponses : le moteur cite par des liens, sans marqueur `[n]` | Agent, à valider |
| 2026-12-30 | Couleur vive : cyan, `#00708C` en clair et `#3CC8E8` en sombre. Remplace le rose | Préférence d'Adam entre rose, cyan et citron | Adam |
| 2026-12-30 | Évolution face aux autres : un prompt sans réponse un jour y prend sa moyenne des autres jours | Le retirer faisait bouger la courbe sans qu'aucune réponse n'ait changé. Contrepartie : la valeur de ce jour est en partie estimée, et l'écran le dit | Relecture, à valider |
| 2026-12-30 | Rang jugé net par un test binomial exact à 5 %, dans les mêmes réponses | Deux intervalles séparés ignorent que les marques sont lues ensemble. Avec 4 citations contre 0, le hasard suffit une fois sur huit | Relecture, à valider |
| 2026-12-30 | Évolution face aux autres : prompts de référence fixes, jours trop incomplets écartés, sans clic vers les réponses | Ne garder que les prompts présents tous les jours viderait la courbe à force d'erreurs isolées. Chaque prompt pèse autant : la courbe n'est pas un simple compte de réponses | Agent, à valider |
| 2026-12-30 | Appels OpenAI et Perplexity limités à 25 000 tokens écrits | Coût de sortie borné. OpenAI conseille de réserver au moins ce nombre, sinon une réponse peut être coupée et payée pour rien | Relecture, à valider |
| 2026-12-30 | « Coût connu » plutôt que « Coût réel » | Les appels tronqués sont comptés, mais un délai dépassé, un arrêt ou l'assistant de création peuvent être facturés sans que l'outil le sache | Relecture, à valider |
| 2026-12-30 | Écriture refusée si la requête ne vient pas d'une page de l'application | Un autre site ou programme ne doit pas lancer d'appels payants | Relecture, à valider |
| 2026-12-30 | Aucun chiffre ne mélange les moteurs, chaque KPI se lit moteur par moteur | Conditions différentes : une moyenne changerait avec le mélange, pas avec la marque | Agent, à valider |
| 2026-12-30 | Identité : un trait par réponse, une couleur vive réservée à la marque suivie, police Martian Grotesk, thèmes clair et sombre. Palette émeraude abandonnée | Une donnée dense se lit mieux quand une seule couleur porte un sens. Voir [design](../design/README.md) | Agent, à valider |
| 2026-12-30 | CSS écrit à la main. Tailwind, Geist et lucide-react retirés | Le design a ses propres jetons, sa police et presque pas d'icônes. Quatre dépendances restent | Agent, à valider |
| 2026-12-30 | Filtres gardés dans l'adresse | Une vue se recharge, se partage et chaque chiffre ouvre ses réponses | Agent, à valider |
| 2026-12-30 | L'interface vouvoie | Outil destiné à d'autres utilisateurs | Agent, à valider |
| 2026-12-30 | Sans clé, prompts types remplis avec l'offre et les concurrents | On peut préparer un suivi avant de payer un appel | Agent, à valider |
| 2026-12-30 | En-têtes de sécurité stricts, aucune ressource tierce, seuls `localhost` et `127.0.0.1` acceptés | Les réponses affichées viennent d'un tiers, et un site ouvert à côté ne doit pas atteindre l'outil | Relecture et agent, à valider |
| 2026-12-30 | Ajouts automatiques de Next.js dans `AGENTS.md` coupés | Ce fichier est écrit à la main | Agent, à valider |
| 2026-12-30 | Part de voix et position sur les seuls prompts neutres | « Alternatives à X » avantage soit X, soit tous les autres. L'exclusion de X seule ne corrigeait que la moitié du biais | Relecture, à valider |
| 2026-12-30 | Évolution à poids égal par couple prompt et modèle | Changer le nombre de répétitions ou de modèle passait pour une évolution | Relecture, à valider |
| 2026-12-30 | Intervalle de Wilson gardé, sa limite dite à l'écran | Plutôt trop large pour les prompts suivis, donc prudent, et lisible. Il ne dit rien des questions non suivies | Agent, à valider |
| 2026-12-30 | Un lancement donne signe de vie toutes les 10 s. Sans signe depuis 60 s, il est déclaré interrompu | Un numéro de processus peut être réattribué et bloquer le projet pour toujours | Agent, à valider |
| 2026-12-30 | Recherche web forcée aussi chez Perplexity (`tool_choice: required`) | Même condition pour toutes ses réponses | Relecture, à valider |
| 2026-12-30 | Taux de présence lu par moteur, Gemini jamais fondu avec les autres | Il répond de mémoire, les deux autres cherchent sur le web | Relecture, à valider |
| 2026-12-30 | Évolution calculée à périmètre constant | Ajouter un prompt ou un moteur ferait bouger le taux sans que rien n'ait changé | Relecture, à valider |
| 2026-12-30 | Prompt modifié après usage : l'ancien est archivé, le nouveau repart de zéro | Les réponses restent rattachées à la question vraiment posée | Agent, à valider |
| 2026-12-30 | Un lancement coupé ne reprend que sur clic | Relancer au démarrage dépenserait sans prévenir | Agent, à valider |
| 2026-12-30 | Dépendance : zod | Lire les réponses d'API et les formulaires sans supposer leur forme | Agent, à valider |
| 2026-12-30 | Gemini interrogé sans recherche web | Les conditions de l'API interdisent d'analyser les réponses ancrées sur Google Search, voir [la note](connaissances/gemini-recherche-interdite.md) | Agent, à valider |
| 2026-12-30 | Aucune consigne système ajoutée au prompt | L'ancienne demandait de citer des marques, donc faussait la mesure | Agent, à valider |
| 2026-12-30 | Prompts de type marque exclus du taux de présence | Le nom est dans la question, la réponse le reprend presque toujours | Agent, à valider |
| 2026-12-30 | Taux avec intervalle de Wilson et répétitions (3 par défaut) | Les réponses varient d'un lancement à l'autre, un seul essai ne dit rien | Agent, à valider |
| 2026-12-30 | Recherche web forcée chez OpenAI (`tool_choice: required`) | Sans elle, pas de sources ni de domaines cités comparables d'un lancement à l'autre | Agent, à valider |
| 2026-12-30 | Modèle OpenAI par défaut `gpt-6.2-sol`, modifiable | Présenté par OpenAI comme le modèle du quotidien. `gpt-6-luna` coûte 20 fois moins en tokens | Agent, à valider |
| 2026-12-30 | Next.js, `node:sqlite`, graphiques SVG maison | Stack déjà connue d'Adam, installation sans module natif, aucune ressource tierce | Agent, à valider |
| 2026-12-30 | Clés dans `data/cles.json`, en clair, sur la machine | Un chiffrement local avec la clé à côté ne protégerait rien. Dit clairement dans l'interface | Agent, à valider |
| 2026-12-30 | Score 0 à 1 de l'ancienne version abandonné | Barème arbitraire. Remplacé par présence, position et part de voix | Agent, à valider |
| 2026-12-30 | Mode démo avec marques fictives | Montrer l'outil sans clé ni chiffre inventé sur de vraies marques | Agent, à valider |
| 2026-12-30 | Repartir de zéro en gardant le parcours et le visuel | Aucune version plus complète trouvée, voir [ancienne version](connaissances/ancienne-version.md) | Adam |
| 2026-12-30 | Usage local, chacun ses clés, sans compte | Multi-utilisateur et connexion plus tard si besoin | Adam |
| 2026-12-30 | Même méthode de travail sur tous les projets : règles, journal, coffre Obsidian, /reprise, /fin-session | Garder le contexte d'une session à l'autre. Chaque projet garde ses infos chez lui | Adam |
