# LLM Radar

[English](README.md) · **Français** · [Installation](#installation) · [Architecture](#architecture) · [Évaluation](#évaluation) · [Feuille de route](ROADMAP.md#français)

**Quand une IA répond, nomme-t-elle votre marque, cite-t-elle votre site ou fait-elle les deux ?** Reposez les mêmes questions aux API d’OpenAI, de Perplexity et de Gemini au fil du temps. Comparez vos résultats à ceux de vos concurrents, moteur par moteur, puis ouvrez les réponses derrière chaque taux.

L’application tourne sur votre ordinateur, en français. **Essayez la démo sans clé API.**

[![Démo sur 30 jours chez Perplexity, avec les intervalles par jour et le nombre de réponses retenues pour Escale Bleue et Cap Horizon](docs/captures/dashboard.png)](docs/captures/dashboard.png)

*Dans cette simulation, Perplexity nomme Escale Bleue dans 184 réponses sur 293 (63 %). Le total diffère pour Cap Horizon, car on écarte de son calcul les questions qui le nomment déjà.*

## Installation

Récupérez le projet avec Git, puis choisissez Docker Compose ou [Node.js](https://nodejs.org/) 24 ou plus.

```sh
git clone https://github.com/adambouadjadj/LLM-Radar.git
cd LLM-Radar
```

**Docker Compose** avec des conteneurs Linux

```sh
docker compose up --build -d --wait
```

Arrêtez avec `docker compose down`. Le volume nommé conserve son propre historique et ses clés API. Voir le [guide Docker, port, fuseau et restauration](docs/docker.md#français).

**Node.js** sur votre ordinateur

```sh
npm ci
npm run build
npm start
```

Pour arrêter le serveur Node.js, utilisez Ctrl+C.

**Dans les deux cas**, ouvrez [127.0.0.1:3210](http://127.0.0.1:3210) et choisissez **Ouvrir la démo**. L’application crée sur place 60 jours de données fictives. Toutes les captures viennent de cette démo. Vos chiffres peuvent varier.

## Pourquoi la troisième marque arrive-t-elle deuxième ?

1. Dans **Dashboard**, choisissez **Perplexity**, puis **Cap Horizon** sous **Face aux autres** pour comparer les deux courbes ci-dessus.
2. Dans le tableau des prompts, ouvrez le taux de Perplexity pour la question sur les alternatives à Cap Horizon. Parcourez les réponses avec **Suivante**.
3. Dans cet exemple, la question nomme déjà Cap Horizon. On l’écarte du classement des marques suivies. Croisia arrive donc en tête et Escale Bleue en deuxième position.

[![Réponse fictive sur les croisières en Méditerranée. Cap Horizon est écarté du classement, Croisia est première et Escale Bleue deuxième. Trois sites sont cités et une autre page a été consultée.](docs/captures/answer.png)](docs/captures/answer.png)

<details>
<summary><strong>Quels sites apparaissent quand un concurrent est nommé sans vous ?</strong></summary>

Dans **Sources**, choisissez **Perplexity** puis **Là où vous manquez**. Ouvrez un nombre de la colonne **Concurrent sans vous** pour lire les réponses. Ici, `mag-evasion.example` figure dans 83 de ces réponses. Le moteur peut avoir simplement consulté la page. Même une citation ne prouve pas que cette page parle du concurrent.

[![Écran Sources de la démo distinguant citations, simples consultations et réponses qui nomment un concurrent sans Escale Bleue](docs/captures/domains.png)](docs/captures/domains.png)

</details>

## Suivre votre marque

1. Ajoutez une clé de fournisseur dans **Réglages**. Dans **Nouveau suivi**, donnez l’adresse de votre site ou remplissez la fiche à la main. Vérifiez le nom, les variantes, les concurrents et le persona.
2. Dans **Prompts**, rédigez des questions que vos clients pourraient poser. Dans **Moniteurs**, choisissez les moteurs et les répétitions. Vérifiez le nombre d’appels et le coût estimé avant de lancer la mesure.
3. Comparez les périodes dans **Analytics**, relisez chaque réponse dans **Réponses** ou exportez un CSV depuis **Réglages**.

Les relances quotidiennes ou hebdomadaires nécessitent que le serveur local tourne. Au redémarrage, une seule mesure rattrape plusieurs passages manqués. Dans **Moniteurs**, vous pouvez reprendre ou abandonner séparément les mesures interrompues.

**Coût et confidentialité.** Les fournisseurs facturent les appels sur votre compte. Une mesure réelle envoie vos prompts aux API choisies. L’import d’un site contacte ce site. L’assistant facultatif transmet le contenu du site ou des éléments de la fiche à un fournisseur et peut entraîner des frais distincts. Le coût affiché peut être incomplet. Renvoyer un appel après expiration du délai peut entraîner une deuxième facturation. Fixez des plafonds chez chaque fournisseur.

Le serveur écoute sur `127.0.0.1`, sans authentification. Par défaut, le dossier `data/` contient l’historique SQLite et les **clés API en clair**. Gardez-le privé. Voir [données transmises, sauvegarde et restauration](SECURITY.md#français).

## Lire les chiffres

| Indicateur | Calcul |
| --- | --- |
| Présence | Part des réponses retenues qui nomment la marque au moins une fois. Les erreurs sont exclues. Les prompts de type marque sont à part pour tout le monde. Les autres questions excluent uniquement les marques qu’elles nomment. |
| Part de voix | Taux de présence d’une marque divisé par la somme des taux des marques suivies sur ce moteur. |
| Position et note | Classement par ordre d’apparition parmi les marques suivies admissibles. La note est la moyenne des points de chaque place (100, 75, 50 puis 25) sur les réponses qui nomment la marque. Elle reste masquée en dessous de dix de ces réponses. |
| Site cité | Part des réponses retenues avec recherche web qui citent le domaine de la marque ou un sous-domaine. Une simple consultation ne compte pas. |

L’intervalle de Wilson à 95 % décrit l’incertitude sur les questions testées. Il ne dit rien des autres questions que vos clients posent. Une mention négative compte aussi. La détection peut manquer une variante ou confondre deux homonymes.

Les résultats restent séparés par moteur. L’application demande une recherche web à OpenAI et Perplexity. Elle interroge Gemini sans recherche web. Les réponses des API peuvent différer de celles des applications grand public. Voir les [définitions et règles de comparaison entre périodes](docs/brief.md) et les [essais des connecteurs](docs/connaissances/api-moteurs.md).

## Architecture

Un seul processus Next.js sert l’interface React, exécute les mesures programmées et lit SQLite via `node:sqlite`, intégré à Node. Le code est en TypeScript strict et les graphiques en SVG.

```mermaid
flowchart TD
    A["Mesure manuelle ou programmée"] --> B["File SQLite · une ligne par réponse attendue"]
    B --> C["API du moteur ou simulateur local"]
    C --> D["Lecture du format et stockage du brut compressé"]
    D --> E["Détection des mentions et des sources"]
    E --> F["Réponses valides · indicateurs par moteur"]
    F --> G["Dashboard · détail des réponses · CSV"]
    D -.-> H["Relecture de l’historique local"]
    H -.-> E
```

Suivez une réponse dans le code.

1. La [file d’exécution](src/execution/lancements.ts) envoie le prompt tel quel via un [connecteur](src/moteurs/index.ts). Le [simulateur](src/moteurs/demo.ts) utilise les mêmes lecteurs.
2. L’application enregistre la [réponse brute compressée](src/base/brut.ts) avant [l’analyse des marques et des sources](src/analyse/analyser.ts). La transaction valide la réponse avec ses résultats. Si la mesure s’interrompt avant la validation, la reprise peut relire le brut enregistré sans refaire l’appel.
3. Les [requêtes](src/kpi/lignes.ts) et [calculs](src/kpi/calcul.ts) alimentent le dashboard. Le [volet de lecture](src/composants/volet.tsx) ouvre les réponses retenues pour le chiffre choisi.

## Évaluation

Après `npm ci`, lancez l’évaluation hors ligne, en mémoire, sans clé ni serveur.

```sh
npm run eval
npm run --silent eval -- --json
```

Le [corpus annoté à la main](evaluation/corpus.ts) contient 36 cas fictifs en français. Deux erreurs sont exclues. On compte une paire par réponse et par marque admissible.

| Détection | Paires retenues | Précision | Rappel |
| --- | ---: | ---: | ---: |
| Mention de la marque | 128 | 29/31 (93,5 %) | 29/30 (96,7 %) |
| Citation du site | 52 | 16/17 (94,1 %) | 16/17 (94,1 %) |

La place est exacte pour **28 des 30** mentions attendues. Les sept [écarts connus](docs/evaluation.md) sur cinq cas pénalisent les scores. Un contrôle réussi signifie que les tests de non-régression passent. Ce petit corpus choisi à la main ne permet ni d’estimer la qualité en production ni de comparer les fournisseurs.

### Performances locales

Lors d’un [essai documenté sur un PC Windows](docs/connaissances/charge.md), 12 prompts, trois répétitions et trois moteurs simulés sur 365 jours ont donné 39 046 réponses. En version de production, les vues sur 30 jours se sont ouvertes en **0,1 à 0,3 seconde**. La première ouverture de Sources par page sur un an a pris **1,5 seconde**. La base occupait 396 Mo avec le brut compressé. Une seule machine, données simulées, sans délai des fournisseurs. La comparaison de deux années complètes reste à mesurer.

## Projet

[Contribuer et tester](CONTRIBUTING.md#français) · [Sécurité](SECURITY.md#français) · [Feuille de route](ROADMAP.md#français) · [Documentation technique](docs/README.md) · [Contrôle automatique](.github/workflows/controle.yml)

Licence [MIT](LICENSE). Les polices [Martian Grotesk](src/app/polices/LICENCE-martian-grotesk.txt) et [Martian Mono](src/app/polices/LICENCE-martian-mono.txt) ont leurs propres licences.
