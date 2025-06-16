# LLM Prompts

Ce dossier contient tous les prompts système au format `.llm` utilisés par l'application PromptWatch FR.

## Contenu

- `prompt-generator.llm` : Prompt pour générer des prompts conversationnels naturels
- `gpt-analysis-prompt.llm` : Prompt pour l'analyse de contenu avec GPT
- `llm-monitor.llm` : Prompt pour l'agent d'analyse SEO IA (visibilité des marques)
- `promptwatch-context.llm` : Contexte général du projet PromptWatch
- `project-guidelines.llm` : Règles d'organisation et bonnes pratiques du projet

## Utilisation

Ces prompts sont chargés dans les modules JS correspondants via `fs.readFileSync()` :

```javascript
const fs = require('fs');
const path = require('path');

const systemPrompt = fs.readFileSync(path.join(__dirname, 'prompt-name.llm'), 'utf8');
```
