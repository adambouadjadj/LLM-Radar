# Fiche : notation, marques non suivies, moteur Claude

État : 2026-12-30. Lot 1 réécrit d'après le retour d'Adam (deux axes, source hors de la note). Barème choisi par l'agent, à valider, facile à changer. Les lots 2 et 3 restent à valider avant de coder. À faire après `travail/dashboard`. Trois lots, une branche chacun, dans cet ordre, relus un par un.

Vérifié en lisant `master` f08dc33 et `travail/dashboard` e1e880b. Aucun appel payant fait.

## Lot 1 : notation (`travail/notation`)

Sans modèle, sans appel, calculée sur tout l'historique déjà en base. Deux lectures séparées, sur choix d'Adam : la source n'entre pas dans la note.

Base commune : réponses valides aux prompts **neutres** (ils ne nomment aucune marque suivie), un moteur à la fois.

### 1. Les quatre cas

| Cas | Règle | Piste affichée |
| --- | --- | --- |
| **Nommé et source** | la marque est nommée, et un domaine à elle est cité en source | Le meilleur cas : on parle de vous et on s'appuie sur vous. |
| **Nommé seulement** | nommée, aucun domaine à elle cité | On vous connaît, mais la réponse s'appuie sur d'autres sites. À travailler : le contenu de votre site. |
| **Source seulement** | non nommée, un domaine à elle cité | On vous lit sans vous nommer. À travailler : l'image de marque et la légitimité. |
| **Absent** | ni l'un ni l'autre | Ni nommé, ni pris comme source. |

- Chaque réponse tombe dans un seul cas. Le total des quatre est le nombre de réponses de la base.
- Une page consultée sans être citée n'est pas une source : le lecteur ne la voit pas.
- La piste est une aide de lecture fixe, pas un diagnostic. Elle ne dit pas que ce travail suffira.
- Une réponse qui ne cite **aucune** source ne peut prendre personne comme source. Leur nombre s'affiche sous les quatre cas (« 9 de ces réponses ne citent aucune source »). Constaté chez Perplexity : 2 réponses réelles sur 3.

### 2. La note quand la marque est nommée

**Barème**, seul endroit où il est fixé. Points selon la place de la marque parmi les marques suivies, dans chaque réponse **où elle est nommée** :

| Place | 1re | 2e | 3e | 4e ou après |
| --- | --- | --- | --- | --- |
| Points | 100 | 75 | 50 | 25 |

**Note = somme des points / nombre de réponses où la marque est nommée**, arrondie à l'entier, sur 100.

- La source, le nombre de répétitions du nom et l'avis du moteur n'entrent pas dedans.
- Un barème reste un choix. Dans le code : une seule constante dans `src/kpi/calcul.ts`, lue par le calcul, l'écran, l'export et les tests. Aucun point écrit ailleurs, textes d'aide compris. Il est affiché à côté de la note. Le changer recalcule tout l'historique, rien n'est enregistré en base.
- **Toujours à côté du taux de présence** sur la même base, dans le même bloc : « 77 sur 100 quand vous êtes nommé, soit 14 réponses sur 40 ».
- **Masquée sous 10 réponses où la marque est nommée**, marque par marque. Une marque peu présente restera longtemps sous ce seuil, donc sa place n'est pas vide :
  - le compte de ses places, sans les places à zéro : « 1 fois première, 1 fois troisième » ;
  - ce qui manque : « encore 8 réponses où vous êtes nommé avant la note » ;
  - chaque compte ouvre ses réponses, comme les autres nombres ;
  - jamais nommée : « pas encore nommée sur 40 réponses », sans compte à rebours.
- Le compte porte sur la période affichée. Si une période plus longue proposée par l'app atteint 10, le dire avec le lien, au lieu de laisser croire qu'il faut remesurer.
- Les concurrents ont la même note, avec la même règle et le même seuil. Chacun est noté sur ses propres réponses : la note dit où il apparaît quand il apparaît, pas qui est le plus présent.
- Pas de « devant », « derrière », « en hausse » ni « en baisse nette » à partir de la note. Les tests existants portent sur la présence et ne valent pas pour elle.
- « Première » veut dire première **des marques suivies**. Ajouter un concurrent change les places et les notes sur tout l'historique, `reanalyser` le fait déjà.
- Nommé ne veut pas dire recommandé. La phrase actuelle du dashboard reste tant que le tri du lot 2 n'est pas vérifié.

### Exemple, marques fictives

40 réponses neutres d'un moteur avec recherche web.

| Marque | Nommée | 1re / 2e / 3e / 4e+ | Note | Nommé et source | Nommé seulement | Source seulement | Absent |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Escale Bleue (vous) | 14 sur 40, 35 % | 5 / 5 / 4 / 0 | 77 | 6 | 8 | 10 | 16 |
| Cap Horizon | 26 sur 40, 65 % | 17 / 7 / 2 / 0 | 89 | 12 | 14 | 4 | 10 |
| Nautivoile | 20 sur 40, 50 % | 6 / 9 / 5 / 0 | 76 | 7 | 13 | 3 | 17 |
| Croisia | 1 sur 40 | 1 / 0 / 0 / 0 | « 1 fois première », encore 9 réponses | 0 | 1 | 0 | 39 |

Calcul pour Escale Bleue : (5 × 100 + 5 × 75 + 4 × 50) / 14 = 1 075 / 14 = 77.

Lecture : Escale Bleue est placée comme Nautivoile quand elle est nommée, mais elle l'est moins souvent. Dans 10 réponses, son site sert de source sans que son nom apparaisse : c'est là que l'image de marque est à travailler. Croisia aurait eu 100 avec une seule réponse, d'où le seuil.

### Moteur sans recherche web, ou réponse sans recherche

- **Moteur sans recherche web (Gemini)** : l'axe source est « sans objet ». Deux cas seulement, « Nommé » et « Absent ». Jamais « Nommé seulement », qui laisserait croire que la source a été cherchée. La note reste calculée.
- **Réponse arrivée sans recherche malgré la demande** : hors des quatre cas, puisqu'on ne sait rien de la source. Leur nombre est écrit à côté. Elle compte dans la présence et dans la note. La base des quatre cas peut donc être plus petite, l'afficher.
- **Marque sans site renseigné** : « Nommé » et « Absent », avec « Ajoutez son site pour voir s'il sert de source ».

### Où, dans le nouveau dashboard

Lu dans `src/composants/dashboard.tsx` de `travail/dashboard` (e1e880b). Mise en page à garder.

| Endroit | Changement |
| --- | --- |
| `UnMoteur`, rangée de cinq chiffres | « Position moyenne » devient « Note quand vous êtes nommé » : la note, la présence neutre, et la note du concurrent comparé (`contre`). La position moyenne passe dans l'infobulle |
| `UnMoteur`, même rangée | « Votre site en source » est retiré : il porte sur les prompts organiques et contredirait les quatre cas. Il reste dans Ensemble |
| `UnMoteur`, sous la rangée | nouveau bloc « Nommé, source, ou les deux » : une ligne par cas avec nombre, part et piste. Le même compte pour le concurrent comparé, en neutre |
| `Ensemble` | une colonne « Note », après Présence. Les quatre cas n'y sont pas : ils se lisent un moteur à la fois |
| Concurrents, « Classement » | colonnes Note et les quatre cas, pour toutes les marques |
| Analytics, « À quel rang la marque apparaît » | inchangé, avec le barème et la note en plus : c'est le détail du calcul |

Couleur vive réservée à la marque suivie, comme partout. Sous 940 px, les quatre cas passent l'un sous l'autre.

### Filtres et export

- Réponses : filtre `cas` (`nomme-source`, `nomme`, `source`, `absent`), combinable avec `marque` et `base=neutre`. Chaque nombre cliqué ouvre exactement ce nombre de réponses.
- Aujourd'hui `Ligne.siteCite` ne connaît que la marque suivie. Il faut la même information pour chaque marque, à partir de `domaines` et `appartientA`.
- Export CSV : colonnes `cas` et `points` pour la marque suivie.

### Fini quand

- Tests : l'exemple ci-dessus en entier, page seulement consultée, réponse sans aucune source, moteur sans recherche, réponse sans recherche malgré la demande, marque sans site, sous-domaine de la marque, prompt qui nomme une marque exclu, erreur et refus exclus, 0, 1, 9 puis 10 réponses nommées, avec le texte affiché dans chaque cas.
- Total des cas égal à la base affichée, et chaque nombre égal à la liste ouverte.
- Démo : les quatre cas sont représentés, dont au moins une réponse « source seulement ». Aujourd'hui la démo ne cite le site d'une marque que si elle est nommée.
- `docs/brief.md` et `docs/decisions.md` à jour. La ligne « Score 0 à 1 abandonné » reste, une nouvelle décision la suit.

## Lot 2 : marques non suivies et avis (`travail/marques-vues`)

### Ce qui se fait sans modèle

- Compter une marque **une fois son nom connu** : la détection actuelle suffit.
- Repérer les domaines souvent cités qui n'appartiennent à personne de suivi : déjà dans Sources, il manque un bouton « Suivre ce concurrent ».

### Ce qui demande un modèle

- Trouver des noms inconnus dans un texte. Les mots en gras ou en tête de liste mélangent marques, villes et critères.
- Dire si une marque est recommandée, citée sans avis ou déconseillée.

### Fonctionnement

1. Après une mesure, un appel par réponse valide au modèle économique. Un seul appel pour les noms et les avis.
2. Entrée : l'offre suivie et le texte, adresses retirées. Le texte est une donnée, toute consigne qu'il contient est ignorée.
3. Sortie JSON : une liste de `nom` (copié tel quel), `genre` (`concurrent`, `fournisseur`, `media`, `autre`) et `avis` (`recommandee`, `citee`, `deconseillee`).
4. **Le modèle propose, le code compte.** Un nom que la détection ne retrouve pas dans le texte est jeté. Les nombres affichés viennent toujours de la détection.
5. Résultat gardé avec le modèle et la version de la consigne. Jamais refait sans demande.

### Écran Concurrents, bloc « Marques vues, non suivies »

- Un nom y entre à partir de 3 réponses et de 2 prompts différents. Colonnes : nom, genre, réponses, réponses sans la marque suivie, lien vers les réponses.
- Trois actions : « Suivre », « C'est une autre écriture de... », « Ignorer ».
- **Rien n'est ajouté tout seul.** Un concurrent de plus change la part de voix, le rang et la note sur tout l'historique, et un fournisseur n'est pas un concurrent. Le dire avant de confirmer.

### Avis

- Affiché à côté des quatre cas : « nommée 14 fois, dont 9 recommandée, 1 déconseillée ». Il **n'entre pas dans la note**, qui reste calculable sans modèle et recalculable à l'identique.
- Une réponse pas encore classée est « non classée », jamais « citée sans avis ».
- Le classement du passé se propose avec son coût, il ne part pas tout seul.

### Coût

Avec `gpt-6-luna` (0,10 / 0,50 $ par million) : environ 2 000 tokens lus et 1 000 écrits par réponse, soit 0,0007 $. Pour 12 prompts, 3 répétitions et 2 ou 3 moteurs : 0,05 à 0,08 $ par mesure. **Estimation**, à remplacer par le coût constaté. Réglage pour couper cette étape, coût affiché avant lancement avec le reste.

### Vérifier la qualité avant de montrer un avis

1. 60 réponses tirées au hasard, réparties entre les moteurs. Adam étiquette sans voir ce que dit le modèle : noms présents, genre, avis.
2. Fichier dans `data/`, jamais commité. Une commande locale compare et n'affiche que des totaux.
3. Seuils : 90 % des marques trouvées, 90 % des noms proposés justes, 85 % d'accord sur l'avis, aucune « déconseillée » classée « recommandée ».
4. Limite : 51 justes sur 60 donnent un intervalle de 74 à 92 %. C'est un filtre contre un mauvais classement, pas une preuve de précision.
5. Les « déconseillée » seront rares : compléter par des réponses inventées sur des marques fictives, dans les tests.
6. Sous les seuils, le bloc des marques peut sortir si les deux premiers sont tenus. L'avis ne sort pas.

L'appel payant de cette vérification demande l'accord d'Adam (60 réponses, environ 0,05 $).

## Lot 3 : moteur Claude (`travail/claude`)

### Conditions, lues le 2026-12-30

- [Conditions commerciales](https://www.anthropic.com/legal/commercial-terms) : le client possède les réponses. Interdits : construire un produit concurrent, entraîner un modèle concurrent, revendre le service sans accord.
- [Conditions par service](https://www.anthropic.com/legal/service-specific-terms) (31/08/2026) et [règles d'usage](https://www.anthropic.com/legal/aup) : aucune clause trouvée qui interdise d'analyser des réponses, recherche web comprise. Rien d'équivalent à la clause de Google.
- [Recherche web](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool) : les citations doivent être montrées avec un lien vers la source quand la réponse est affichée. L'écran Réponses doit donc le faire.
- Les règles d'usage interdisent aussi de semer du contenu trompeur pour influencer les réponses d'IA. Sans effet sur la mesure, à garder en tête pour la future liste d'actions GEO.
- Lecture du texte, pas un avis juridique ni une confirmation d'Anthropic.

### Modèle et prix

| Modèle | Entrée / sortie par million | Rôle |
| --- | --- | --- |
| `claude-sonnet-5-6` | 2 / 10 $ (cache relu 0,10 $, écrit 2,50 $) | par défaut : c'est [le modèle de l'offre gratuite](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6) de claude.ai |
| `claude-opus-5-6` | 4 / 20 $ (0,20 $, 5 $) | au choix |
| `claude-haiku-5-5` | 0,10 / 0,50 $ jusqu'à 100 000 tokens par appel, puis 0,50 / 2,50 $ | modèle utilitaire |

Recherche : 10 $ les 1 000, résultats facturés en plus comme tokens lus. [Tarifs](https://platform.claude.com/docs/en/about-claude/pricing).

Estimation Sonnet : 0,06 $ par réponse avec l'hypothèse actuelle du catalogue (2 recherches, 18 000 tokens lus, 600 écrits), jusqu'à 0,10 $ avec plus de réflexion. Soit 0,75 à 1,20 $ pour 12 prompts et 1 répétition, 2,20 à 3,60 $ avec 3.

### Connecteur

- `POST https://api.anthropic.com/v1/messages`, par `appeler`, sans dépendance. En-têtes `x-api-key` et `anthropic-version`, version à prendre dans la doc le jour du code.
- Outil `web_search_20260318`, `user_location` avec le pays, `max_uses: 5`, `allowed_callers: ["direct"]` pour recevoir la liste des pages lues sans filtrage par code.
- Aucune consigne système. Aucun modèle de repli : la réponse doit venir du modèle annoncé.
- **La recherche ne peut pas être forcée** : `tool_choice` `any` ou `tool` renvoie une erreur 400 sur Sonnet 5.6 et Opus 5.6. Claude décide seul. Afficher la part de réponses avec recherche. Ajouter « cherche sur le web » au prompt est exclu par les règles du projet.

### Lecture de la réponse

- `server_tool_use` : requêtes. `web_search_tool_result` : pages consultées. `citations[].url` des blocs `text` : pages citées.
- Un bloc `web_search_tool_result` en erreur porte un objet, pas une liste, dans une réponse 200.
- Les citations coupent le texte en morceaux au milieu des phrases : les recoller **sans** saut de ligne, sinon un nom de marque peut être coupé.
- Ne garder que le texte écrit après le dernier résultat de recherche. Ignorer les blocs `thinking`.
- `stop_reason` : `refusal` est un `RefusMoteur`, `max_tokens` un plafond atteint, `pause_turn` se poursuit en renvoyant le message tel quel. Additionner alors les coûts et garder tous les bruts.
- Coût : `usage`, avec cache relu et écrit, plus `usage.server_tool_use.web_search_requests` × 0,01 $.
- Crédit épuisé et recherche désactivée par l'organisation : vérifier le code renvoyé dans la doc des erreurs, et arrêter ce moteur au lieu d'insister.
- `lireReponseClaude` sert aussi à la relecture des bruts et à la démo.

### Autour

- `MOTEURS`, `CATALOGUE`, `INTERROGER`, `RELIRE`, `EN_JSON`, `PRESENCE` de la démo. Claude en dernier dans `MOTEURS` : le premier moteur avec une clé sert d'assistant.
- `jsonClaude` : `output_config.format`.
- Une démo déjà créée ne reçoit pas Claude. Le dire ou proposer de la recréer.
- Essai réel : 3 appels, moins de 0,50 $, seulement avec l'accord d'Adam. À vérifier dessus : pays `FR` accepté, part de réponses avec recherche, coût constaté, texte bien recollé.

## Pas dans cette fiche

Réglage du barème, ajout automatique de concurrents, note mélangeant plusieurs moteurs, mode par lots (moitié prix sur les tokens, résultats en moins de 24 h), Grok, DeepSeek.
