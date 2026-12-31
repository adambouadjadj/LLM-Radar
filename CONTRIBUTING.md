# Contributing to LLM Radar

[English](#english) · [Français](#français) · [README](README.md)

## English

Start with a small, reproducible example. A good first contribution is a fictional example in the [evaluation corpus](evaluation/corpus.ts) that distinguishes a mention from a citation. For a change to the metrics, discuss the expected result against the [product brief](docs/brief.md) first. Use the [private reporting guidance](SECURITY.md) for security issues.

### Local setup

Use Git and Node.js 24 or newer. From a clean checkout, choose a **new, empty directory outside the repository** for test data. In PowerShell, run

```powershell
$env:LLM_RADAR_DATA = Join-Path ([System.IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
```

In a POSIX shell, run

```sh
export LLM_RADAR_DATA="$(mktemp -d)"
```

Keep the same terminal for the commands below. Tests and the demo need no keys. For interactive work, run `npm run dev` after `npm ci` and choose **Ouvrir la démo** at [127.0.0.1:3210](http://127.0.0.1:3210). Stop it before building.

```sh
npm ci
npm run check
npm run eval
npm run build
npm start
```

`check` runs type checks, Vitest, Git-based tests in temporary repositories and documentation checks. [CI](.github/workflows/controle.yml) also runs the [offline evaluation](docs/evaluation.md) and build. Open the production demo, repeat the affected steps and check the browser console.

### Pull request checklist

- Work on a focused branch. Explain the problem, expected and actual results, test commands and any limitations. For UI changes include a screenshot from the fictional demo.
- Add a regression test in [tests](tests/). For detection changes, label the expected outcome before running the evaluation. Explain any change in denominators or known discrepancies.
- Follow the [project rules](AGENTS.md) and [design guide](design/README.md). Write comments in French and short commit messages in English. Explain new dependencies in [decisions](docs/decisions.md).
- Update both READMEs for user-facing changes. Link to the [canonical documentation](docs/README.md). Check relative paths and anchors, including case.
- Review the diff and run `node scripts/sync.mjs secrets`. Never include keys, exports, personal paths or real measurements. Use fictional names and `.example` domains.

## Français

Partez d’un exemple court et reproductible. Pour une première contribution, ajoutez au [corpus](evaluation/corpus.ts) un cas fictif qui distingue une mention d’une citation. Pour modifier un indicateur, discutez d’abord du résultat attendu au regard du [brief](docs/brief.md). Pour une faille, suivez la [procédure de signalement privé](SECURITY.md#français).

### Installation locale

Utilisez Git et Node.js 24 ou plus. Depuis un dépôt propre, choisissez un **nouveau dossier vide hors du dépôt** pour les données de test. Dans PowerShell, exécutez cette commande.

```powershell
$env:LLM_RADAR_DATA = Join-Path ([System.IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
```

Dans un terminal POSIX, utilisez cette commande.

```sh
export LLM_RADAR_DATA="$(mktemp -d)"
```

Gardez ce terminal pour la suite. Les tests et la démo fonctionnent sans clé. Pour développer, lancez `npm run dev` après l’installation et choisissez **Ouvrir la démo** sur [127.0.0.1:3210](http://127.0.0.1:3210). Arrêtez ce serveur avant de compiler.

```sh
npm ci
npm run check
npm run eval
npm run build
npm start
```

`check` contrôle les types, lance Vitest, les tests Git sur des dépôts temporaires et la vérification de la documentation. Le [contrôle automatique](.github/workflows/controle.yml) lance aussi [l’évaluation hors ligne](docs/evaluation.md) et la compilation. Ouvrez la démo en version de production, rejouez le parcours concerné et vérifiez la console du navigateur.

### Avant de proposer une modification

- Sur une branche dédiée, décrivez le problème, les résultats attendus et obtenus, les commandes de test et les limites. Pour l’interface, joignez une capture de la démo fictive.
- Ajoutez un test de non-régression dans [tests](tests/). Pour la détection, annotez le résultat attendu avant de lancer l’évaluation. Expliquez tout changement de dénominateur ou d’écart connu.
- Suivez les [règles du projet](AGENTS.md) et le [guide graphique](design/README.md). Écrivez les commentaires en français et des messages de commit courts en anglais. Justifiez toute nouvelle dépendance dans les [décisions](docs/decisions.md).
- Mettez à jour les deux README si le parcours change. Renvoyez vers la [documentation de référence](docs/README.md). Vérifiez les chemins relatifs et les ancres, majuscules comprises.
- Relisez les changements et lancez `node scripts/sync.mjs secrets`. Excluez clés, exports, chemins personnels et mesures réelles. Utilisez des noms fictifs et des domaines en `.example`.
