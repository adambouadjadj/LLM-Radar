# Agents

Ce dossier contient les agents LLM réutilisables et la logique intermodulaire du projet.

## Contenu

- `gpt-analyzer.js` : Module d'analyse de contenu avec GPT
  - Fonction principale : `analyzeWithGPT(content)`
  - Analyse le contenu des sites web pour en extraire des informations pertinentes
  - Utilise le prompt système défini dans `../llm/gpt-analysis-prompt.llm`

## Utilisation

```javascript
const { analyzeWithGPT } = require('./agents/gpt-analyzer');

// Analyser du contenu avec GPT
const analysis = await analyzeWithGPT('Contenu à analyser');
```
