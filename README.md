# LLM Radar

Outil local qui mesure si ChatGPT, Perplexity et Gemini parlent de votre marque, à quel rang, avec quelles sources, et comment cela évolue. Vous branchez vos propres clés API. Tout reste sur votre machine : ni compte, ni serveur, ni statistique d'usage envoyée par LLM Radar.

## Installer

Il faut [Node.js](https://nodejs.org) 24 ou plus.

```
git clone https://github.com/adambouadjadj/LLM-Radar.git
cd LLM-Radar
npm install
npm run build
npm start
```

Ouvrir ensuite http://127.0.0.1:3210.

Pour regarder sans clé, choisir « Ouvrir la démo » : marques, sites et réponses y sont inventés, et un bandeau le rappelle.

## Première mesure

1. **Réglages** : coller au moins une clé API, OpenAI, Perplexity ou Gemini.
2. **Nouveau suivi** : donner l'adresse du site, puis corriger la fiche, les concurrents et le persona. Un concurrent s'ajoute aussi par son site.
3. **Prompts** : garder, modifier ou ajouter des questions, réparties en quatre catégories.
4. **Moniteurs** : choisir les moteurs et le nombre de répétitions. La marge attendue et le coût estimé s'affichent avant le lancement.

Les appels sont facturés par chaque fournisseur sur votre compte. Le coût affiché est une estimation. Chez OpenAI et Perplexity, chaque appel est limité à 25 000 tokens écrits, mais le texte lu pendant la recherche ne l'est pas. Le « Coût connu » de l'historique compte les réponses tronquées, pas les appels sans réponse ni l'assistant de création : fixez aussi une limite de dépense chez chaque fournisseur.

## Écrans

| Écran | Ce qu'on y lit |
| --- | --- |
| Dashboard | Présence par moteur, évolution, part de voix, position, site cité, détail prompt par prompt |
| Réponses | Le texte exact de chaque réponse, les marques repérées, les sources, les recherches faites par le moteur |
| Analytics | Courbes, écarts nets avec la période d'avant prompt par prompt, présence par type de prompt, rang d'apparition |
| Concurrents | Classement, évolution face aux autres, et qui est cité prompt par prompt |
| Sources | Sites et pages cités ou consultés, ceux qui reviennent quand un concurrent est nommé sans vous, recherches faites par le moteur |
| Prompts, Moniteurs | Questions suivies, lancements, relances programmées, historique |
| Brand book, Personas | Ce que l'outil cherche, et pour qui les questions sont écrites |

La présence, la part de voix, les rangs et les sources s'ouvrent sur les réponses comptées. L'évolution, la position moyenne et le site cité sont des calculs sans lien direct. L'export CSV donne toutes les réponses.

## Lire les chiffres

- La **présence** est la part des réponses qui citent la marque, hors questions qui la nomment déjà. Même règle pour chaque concurrent, sur ses propres questions.
- Elle vient toujours avec un intervalle à 95 % : une IA ne répond pas deux fois pareil. Pour les prompts suivis, il est plutôt trop large que trop étroit. Il ne dit rien des questions non suivies.
- La **note** sur 100 dit à quelle place la marque apparaît quand elle est nommée. Elle se lit toujours à côté de la présence, et reste masquée sous 10 réponses.
- **Nommé, source, ou les deux** : une IA peut citer votre site sans vous nommer, ou l'inverse.
- Les moteurs ne sont jamais additionnés, car ils ne travaillent pas dans les mêmes conditions.
- Un appel en erreur est exclu des calculs, jamais compté comme une absence.

Définitions complètes : [docs/brief.md](docs/brief.md).

## Limites

- L'outil interroge les API, pas les applications grand public. Les réponses peuvent différer de celles de ChatGPT, de Perplexity ou de Gemini à l'écran.
- Gemini est interrogé sans recherche web, car les conditions de Google interdisent d'analyser ses réponses appuyées sur Search. Il n'a donc pas de sources.
- Les relances programmées partent seulement si l'application est ouverte. Plusieurs passages manqués sont rattrapés par une seule mesure à la réouverture, datée de ce moment. Dans **Moniteurs**, chaque mesure interrompue reste à reprendre ou à abandonner, même après un rattrapage. Les réponses déjà reçues sont conservées. Un appel coupé avant réception peut être facturé deux fois si vous le renvoyez. Un coût partiel ne comprend que les montants connus.
- La détection cherche les noms et les variantes de la fiche. Une écriture non listée n'est pas comptée. Un écran permet de la tester.
- OpenAI, Perplexity et Gemini ont été essayés avec de vraies clés, sur peu de mesures. Une partie des refus et des limites n'a été essayée qu'avec des réponses simulées.
- Perplexity peut consulter des pages sans les citer dans son texte : c'est arrivé dans 2 réponses sur 3 pendant l'essai, trop peu pour en tirer une fréquence. Seules les sources citées comptent dans « Site cité » et « Domaines cités » ; les sites consultés sont comptés à part, sur le dashboard et dans Sources.
- Une source présente quand un concurrent est nommé n'est pas forcément la page qui parle de lui. Les sources de l'API peuvent aussi être très différentes de celles de l'application du moteur.

## Données et sécurité

- Base et clés sont dans le dossier `data/`, ignoré par git. Les clés y sont **en clair** : protégez votre session et ne partagez pas ce dossier.
- L'application n'écoute que sur votre machine et refuse les requêtes adressées à un autre nom d'hôte.
- Une clé enregistrée n'est jamais renvoyée au navigateur.
- Next.js collecte des statistiques techniques anonymes. Pour les couper : `npx next telemetry disable`.
- La base est copiée chaque semaine et avant chaque mise à jour qui la modifie, dans `data/sauvegardes/`, sans les clés. Après les premières réponses hors démo, une copie est faite au prochain contrôle, même si une copie récente existe déjà. Les 4 dernières copies courantes et les 2 dernières d'avant mise à jour sont gardées. Elles sont sur le même disque : copiez-les ailleurs pour vous protéger d'une panne.
- Pour restaurer, fermer l'application, supprimer `radar.sqlite`, `radar.sqlite-wal` et `radar.sqlite-shm` dans `data/`, puis y copier une sauvegarde sous le nom `radar.sqlite`.
- Pour tout effacer, supprimer `data/`.

## Développer

```
npm run dev
npm run check
```

Licence [MIT](LICENSE). La police Martian Grotesk garde sa propre licence, dans `src/app/polices/`.

Règles du projet dans [AGENTS.md](AGENTS.md), avancement dans [docs/etat.md](docs/etat.md), choix et raisons dans [docs/decisions.md](docs/decisions.md).
