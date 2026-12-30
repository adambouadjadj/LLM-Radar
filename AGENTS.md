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
| Procédures répétables | `.claude/skills/` |

`docs/` s'ouvre comme coffre Obsidian : markdown standard, liens relatifs, pas de liens entre doubles crochets.

## Suivi de session

**Début.** Claude Code lance tout seul `node scripts/sync.mjs demarrage`. Avec un autre agent, lancer cette commande. Elle n'écrase rien : s'il y a une alerte, la signaler avant de travailler.

**Avant la première modification.** Travailler sur une branche `travail/sujet-court`. Si une branche est déjà en cours, la continuer.

**Pendant.** Avant d'affirmer un fait daté, un choix ou un chiffre, le chercher dans `docs/`. Une API ou un modèle se vérifie dans sa doc officielle.

**Fin** (« fin de session »). Suivre `.claude/skills/fin-session/SKILL.md`.

**Passer sur `master`.** Après validation, Adam fusionne lui-même.

## Plusieurs agents

- Une branche appartient à un seul agent. Celles de Codex commencent par `travail/codex-`.
- Chacun travaille dans son propre dossier, avec son propre clone.
- La branche d'un autre se relit sans la modifier. Les remarques vont dans la conversation, ou dans une branche à soi.
- Le travail se passe par GitHub : pousser, puis dire dans `docs/etat.md` ce qui est fait et ce qui reste, et l'expliquer dans le journal.

## Définition de fini

- `npm run check` et `npm run build` passent.
- Le parcours touché a été ouvert dans un navigateur, sans erreur console.
- `docs/decisions.md` et `docs/etat.md` à jour si un choix a été fait ou si l'avancement a changé.
