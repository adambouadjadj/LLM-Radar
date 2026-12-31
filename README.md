# LLM Radar

**English** · [Français](README.fr.md) · [Quick start](#quick-start) · [Architecture](#architecture) · [Evaluation](#evaluation) · [Roadmap](ROADMAP.md)

**Does an AI answer name your brand, cite your website, or both?** Run the same questions over time with the OpenAI, Perplexity and Gemini APIs. Compare competitors within each engine and open the answers behind a percentage.

Runs on your computer. French interface. **Try the demo without an API key.**

[![Fictional 30-day Perplexity dashboard comparing Escale Bleue with Cap Horizon, including daily intervals and the number of eligible answers per brand](docs/captures/dashboard.png)](docs/captures/dashboard.png)

*In this simulated run, Perplexity names Escale Bleue in 184 of 293 eligible answers (63%). Cap Horizon has a different denominator. Questions that already name it are excluded for that brand.*

## Quick start

Clone with Git, then choose Docker Compose or [Node.js](https://nodejs.org/) 24 or newer.

```sh
git clone https://github.com/adambouadjadj/LLM-Radar.git
cd LLM-Radar
```

**Docker Compose** with Linux containers

```sh
docker compose up --build -d --wait
```

Stop with `docker compose down`. The named volume keeps its own history and API keys. See [Docker setup, port, time zone and recovery](docs/docker.md#english).

**Node.js** on your computer

```sh
npm ci
npm run build
npm start
```

Stop the Node.js server with Ctrl+C.

**For either option**, open [127.0.0.1:3210](http://127.0.0.1:3210) and choose **Ouvrir la démo**. It generates 60 days of fictional data locally. All screenshots here come from that demo. Your results may vary.

## Why is the third brand ranked second?

1. In **Dashboard**, select **Perplexity**, then **Cap Horizon** under **Face aux autres** to compare the two series above.
2. In the prompt table, open the Perplexity percentage for the question asking for alternatives to Cap Horizon. Use **Suivante** to step through individual answers.
3. In the example below, the question already names Cap Horizon. Skip it when ranking the tracked brands. Croisia comes first and Escale Bleue second.

[![Demo answer to a question about Mediterranean cruises. Cap Horizon is excluded, Croisia ranks first and Escale Bleue second. Three sites are cited and one more was consulted.](docs/captures/answer.png)](docs/captures/answer.png)

<details>
<summary><strong>Which sites appear when a competitor gets mentioned and you don't?</strong></summary>

In **Sources**, select **Perplexity** and **Là où vous manquez**. Open a count in **Concurrent sans vous** to inspect the answers. In this example, `mag-evasion.example` appears in 83 such answers. The engine may only have consulted the page. Even a citation does not establish which brand the page discusses.

[![Demo Sources view separating citations from pages only consulted, with answer counts for competitors mentioned without Escale Bleue](docs/captures/domains.png)](docs/captures/domains.png)

</details>

## Track your brand

1. Add one provider key in **Réglages**. In **Nouveau suivi**, enter your site or fill in the profile manually. Review the brand name, aliases, competitors and persona.
2. Edit **Prompts**. Include questions a customer might actually ask. In **Moniteurs**, select engines and repetitions, then review the call count and estimated cost before starting.
3. Compare periods in **Analytics**, inspect individual answers in **Réponses** or export a CSV from **Réglages**.

Daily and weekly schedules require the local server to run. After downtime, several missed runs become one catch-up run. Resume or abandon interrupted runs separately in **Moniteurs**.

**Costs and privacy.** Providers bill your account. Live runs send your prompts to the selected APIs. Importing a site contacts that site. Optional AI assistance sends site content or profile details to a provider and can incur separate charges. The displayed cost can be incomplete. Retrying a timed-out request may incur a second charge. Set spending limits with each provider.

The local server listens on `127.0.0.1` and has no login. SQLite history and **plaintext API keys** live in `data/` by default. Keep this folder private. See [data flows, backup and recovery](SECURITY.md).

## Reading the numbers

| Metric | What counts |
| --- | --- |
| Presence | Eligible answers naming the brand at least once, divided by all eligible answers. Errors are excluded. Brand-type prompts are set aside for everyone. Other prompts exclude only the brands they name. |
| Share of voice | One brand’s presence rate divided by the sum of all tracked brands’ rates for that engine. |
| Position and score | Rank by first appearance among eligible tracked brands. Average the points for first (100), second (75), third (50) or later (25) across answers naming the brand. The score stays hidden until ten answers name it. |
| Site cited | Share of eligible web answers citing the brand’s domain or a subdomain. A page returned by search alone does not count. |

The 95% Wilson interval describes uncertainty for the prompts you tested. It cannot tell you what customers ask. A negative mention still counts, and name matching can miss variants or pick up homonyms.

Each engine has its own results. OpenAI and Perplexity are asked to search the web. Gemini runs without web search here. API answers can differ from consumer apps. See the [full definitions and period comparison rules](docs/brief.md) and [provider test notes](docs/connaissances/api-moteurs.md) (French).

## Architecture

One Next.js process serves the React interface, runs scheduled work and reads SQLite through Node’s built-in `node:sqlite`. The code uses strict TypeScript. Charts are SVG.

```mermaid
flowchart TD
    A["Manual or scheduled run"] --> B["SQLite queue · one row per expected answer"]
    B --> C["Provider API or local simulator"]
    C --> D["Provider reader · save compressed raw response"]
    D --> E["Extract mentions and sources"]
    E --> F["Valid answers · metrics by engine"]
    F --> G["Dashboard · answer detail · CSV"]
    D -.-> H["Replay from local history"]
    H -.-> E
```

Follow one answer through the code.

1. The [queue](src/execution/lancements.ts) sends the prompt unchanged via an [engine adapter](src/moteurs/index.ts). The [simulator](src/moteurs/demo.ts) feeds the same readers.
2. The worker saves the [compressed response](src/base/brut.ts) before [brand and source analysis](src/analyse/analyser.ts). A transaction commits the results and valid status together. If the run stops before validation, it can replay the stored response without a new API call.
3. The [KPI queries](src/kpi/lignes.ts) and [calculations](src/kpi/calcul.ts) feed the dashboard. The [answer panel](src/composants/volet.tsx) opens the records matching a selected figure.

## Evaluation

After `npm ci`, run the offline evaluation in memory. No server or key is needed.

```sh
npm run eval
npm run --silent eval -- --json
```

The [hand-labelled corpus](evaluation/corpus.ts) contains 36 fictional French cases. Two errors are excluded. Each eligible answer and brand form one pair.

| Detection | Eligible pairs | Precision | Recall |
| --- | ---: | ---: | ---: |
| Brand mention | 128 | 29/31 (93.5%) | 29/30 (96.7%) |
| Site citation | 52 | 16/17 (94.1%) | 16/17 (94.1%) |

**28 of 30** expected mentions have the exact rank. The seven [known discrepancies](docs/evaluation.md) across five cases count against the scores. A passing run means the regression checks passed. This small, deliberately selected set cannot estimate production accuracy or compare providers.

### Local performance

In a [documented Windows test](docs/connaissances/charge.md), 12 prompts, three repetitions and three simulated engines over 365 days yielded 39,046 answers. The production build opened 30-day views in **0.1 to 0.3 seconds**. The first full-year Sources view by page took **1.5 seconds**. The database with compressed responses occupied 396 MB. One machine, simulated data, no provider latency. A comparison reading two full years was not measured.

## Project

[Contributing and tests](CONTRIBUTING.md) · [Security](SECURITY.md) · [Roadmap](ROADMAP.md) · [Technical notes in French](docs/README.md) · [CI workflow](.github/workflows/controle.yml)

[MIT](LICENSE). Separate font licenses apply to [Martian Grotesk](src/app/polices/LICENCE-martian-grotesk.txt) and [Martian Mono](src/app/polices/LICENCE-martian-mono.txt).
