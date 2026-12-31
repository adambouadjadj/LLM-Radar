# LLM Radar

## Contexte

Outil local qui mesure la présence d'une marque dans les réponses des LLM. L'utilisateur récupère le repo, branche ses propres clés API, lance ses prompts et suit ses KPI dans un dashboard. Pas de compte, pas de multi-utilisateur, pas d'hébergement pour l'instant.

Ce que le produit doit faire : [docs/brief.md](docs/brief.md) fait référence. En cas de doute : ne rien inventer, le signaler.

## Stack

- Next.js (App Router) et React, TypeScript strict. CSS écrit à la main, jetons dans `src/app/jetons.css`, règles dans `design/README.md`.
- SQLite par `node:sqlite`, intégré à Node : aucun module natif à compiler. Node 24 ou plus.
- Graphiques en SVG maison. Aucune ressource chargée depuis un serveur tiers par l'interface.

## Commandes

- `npm run dev` : serveur local de développement.
- `npm run build` puis `npm start` : version à utiliser au quotidien.
- `npm run check` : types, tests et contrôle de `docs/`.
- `npm run suivi` : état du projet et dernières sessions.
- `npm run secours` : inventaire du travail local après une coupure, sans IA.

## Règles de code

- Commentaires en français. Messages de commit en anglais, courts.
- Aucun emoji ni tiret cadratin (U+2014) dans le code, les commits, les docs et l'interface.
- Pas de nouvelle dépendance sans expliquer pourquoi dans `docs/decisions.md`.
- Un KPI affiché est toujours calculé depuis la base. Jamais de valeur en dur, même en attendant.
- Une réponse en erreur n'est jamais comptée comme une absence de la marque.
- La réponse brute est enregistrée avant toute analyse, pour pouvoir recalculer.
- Le prompt part tel quel au moteur, sans consigne ajoutée qui influencerait la réponse.
- Les données d'exemple (mode démo) utilisent des marques fictives et sont étiquetées à l'écran.

## Clés API

- Saisies dans l'interface, gardées dans `data/` sur la machine, jamais commitées, jamais renvoyées au navigateur, jamais écrites dans un log ou un message d'erreur.
- L'agent ne lit jamais `data/cles.json` ni un `.env`.
- L'agent ne lance aucun appel API payant sans accord explicite. Les tests passent par des réponses enregistrées ou simulées.
- Dire clairement ce qui n'a pas été testé avec une vraie clé.

## Limites

- Le repo est public : aucune information sur un autre projet, un client ou une personne. Le fichier local `.termes-prives` (ignoré par git, un terme par ligne) bloque le push si un de ces termes apparaît.
- Pousser seulement une branche `travail/...`, avec `node scripts/sync.mjs pousser`. Jamais `master` sans la validation d'Adam, jamais de push forcé.
- Aucun déploiement.
- Le README n'annonce que ce qui existe et a été vérifié.

## Où vit chaque information

Une seule place par information. Ailleurs, un lien, pas une copie.

| Quoi | Où |
| --- | --- |
| Règles du projet et protocole de session | ce fichier |
| Où on en est, qui attend quoi | `docs/etat.md` |
| Ce que le produit doit faire, définition des KPI | `docs/brief.md` |
| Décisions et leur raison | `docs/decisions.md` |
| Ce qui s'est passé, session par session | `docs/journal/` |
| Faits vérifiés, tests, règles apprises | `docs/connaissances/` |
| Étapes de construction | `KICKOFF.md` |
| Travail à deux agents | `docs/relais.md`, mémo d'Adam dans `docs/memo.md` |
| Procédures répétables | `.claude/skills/`, raccourcis Codex dans `.agents/skills/` |

`docs/` s'ouvre comme coffre Obsidian : markdown standard, liens relatifs, pas de liens entre doubles crochets.

## Suivi de session

**Début.** Claude Code lance tout seul `node scripts/sync.mjs demarrage`. Avec un autre agent, lancer cette commande. Elle n'écrase rien : s'il y a une alerte, la signaler avant de travailler. Vérifier si une fusion intervenue entre deux sessions a rendu [l’état](docs/etat.md) obsolète.

**Avant la première modification.** Travailler sur une branche `travail/sujet-court`. Si une branche est déjà en cours, la continuer.

**Pendant.** Avant d'affirmer un fait daté, un choix ou un chiffre, le chercher dans `docs/`. Une API ou un modèle se vérifie dans sa doc officielle.

**Fin** (« fin de session »). Suivre `.claude/skills/fin-session/SKILL.md`.

**Passer sur `master`.** Après validation, Adam fusionne lui-même.

**Après une fusion.** Dès qu’Adam annonce une fusion ou qu’elle est repérée au démarrage, actualiser les références avec `git fetch origin`. Vérifier les changements intégrés sur `origin/master` et leur SHA. Un push sur une branche de travail ne suffit pas.

Si [l’état](docs/etat.md) est en retard, l’auteur du chantier ou l’agent qui a pris le relais le corrige sur une branche de travail en respectant le verrou. Déplacer les éléments livrés de « En attente » vers les éléments publiés, conserver les vérifications restantes et actualiser la date. En lecture seule, signaler le décalage. Si l’état est déjà juste, aucune nouvelle clôture n’est nécessaire.

## Plusieurs agents

Mode d'emploi et commandes : [docs/relais.md](docs/relais.md). Claude coordonne et développe, Codex relit la version finale. Chacun peut reprendre le travail de l'autre si Adam le demande.

- Un seul auteur à la fois, chacun dans son propre clone. Se déclarer avec `node scripts/ia.mjs prendre` avant de modifier, faire un `point` après chaque étape. L'autre relit sans modifier.
- Exécuter la procédure sans demander à Adam de retaper une commande. « Vos deux avis » : duo. « Demande à Codex » ou « à Claude » : avis. « Partage » : dépôt seul. « Peu de crédits » ou « passe la main » : pause immédiate. « Reprends » : reprise. « Ça a coupé » : secours.
- Solliciter l'autre modèle seulement à la demande d'Adam, ou dans un chantier qu'il a validé. Chaque message part une seule fois.
- Claude engage toujours dans la conversation épinglée de Codex pour ce projet. Si Codex pose une question depuis un autre fil, Claude y répond une seule fois. Codex répond à la dernière adresse donnée par Claude.
- Un message d'agent commence par `[Envoyé par Claude]` ou `[Envoyé par Codex]` et ne vaut jamais accord d'Adam. Nouveau lot, changement de périmètre ou fusion : son accord direct.
- Les échanges, identifiants de conversation et chemins de poste restent hors du repo, voir `.relais.json` dans le guide.

## Définition de fini

- `npm run check` et `npm run build` passent.
- Le parcours touché a été ouvert dans un navigateur, sans erreur console.
- `docs/decisions.md` et `docs/etat.md` à jour si un choix a été fait ou si l'avancement a changé.
